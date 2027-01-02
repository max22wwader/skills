package br.vortex.save;

import br.vortex.item.Container;
import br.vortex.server.ServerConfig;
import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.channels.OverlappingFileLockException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.CRC32;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;
import java.util.zip.InflaterInputStream;

/**
 * Pasta de um mundo. Cada arquivo tem CRC, e gravado em temporario e trocado de forma atomica,
 * guardando a versao anterior em .bak. Arquivo danificado e isolado como .corrompido.
 */
public final class SaveStore implements Vault, AutoCloseable {
    private static final int DEFLATE = 0x56545831, GZIP = 0x56545832;
    public final Path dir;
    private final FileChannel lockFile;
    private final FileLock lock;
    private volatile int recovered, lost;
    /** Ultima versao de cada arquivo ainda nao gravada em disco. */
    private final ConcurrentHashMap<String, Tag> pending = new ConcurrentHashMap<>();
    private final ExecutorService io = Executors.newSingleThreadExecutor(r -> new Thread(r, "vortex-disco"));
    private volatile IOException failure;
    /** Nomes que o disco recusou; o conteudo continua em pending. */
    private final java.util.Set<String> refused = ConcurrentHashMap.newKeySet();

    public SaveStore(Path dir) throws IOException {
        this.dir = dir;
        Files.createDirectories(dir);
        lockFile = FileChannel.open(dir.resolve("sessao.lock"), StandardOpenOption.CREATE, StandardOpenOption.WRITE);
        FileLock l = null;
        // o Windows demora a soltar a trava de um programa que acabou de ser encerrado
        for (int i = 0; i < 20 && l == null; i++) {
            try {
                l = lockFile.tryLock();
            } catch (OverlappingFileLockException e) {
                break; // aberto neste mesmo programa: esperar nao adianta
            }
            if (l == null) pause(150);
        }
        if (l == null) {
            lockFile.close();
            throw new IOException("Este mundo já está aberto em outro lugar.");
        }
        lock = l;
        finish();
    }

    private static void pause(int ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** Troca atomica. No Windows um antivirus pode segurar o arquivo por um instante. */
    private static void swap(Path from, Path to) throws IOException {
        for (int i = 0; ; i++) {
            try {
                Files.move(from, to, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                return;
            } catch (java.nio.file.FileSystemException e) {
                if (i == 8 || !Files.exists(from)) throw e;
                pause(10 << Math.min(i, 5));
            }
        }
    }

    /** Troca o conteudo inteiro de um arquivo. Vai ao disco antes da troca: uma queda de energia deixa o antigo ou o novo, nunca um vazio. */
    public static void replace(Path f, byte[] b) throws IOException {
        Path tmp = f.resolveSibling(f.getFileName() + ".tmp");
        Files.createDirectories(f.toAbsolutePath().getParent());
        ByteBuffer buf = ByteBuffer.wrap(b);
        try (FileChannel c = FileChannel.open(tmp, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING, StandardOpenOption.WRITE)) {
            while (buf.hasRemaining()) c.write(buf);
            c.force(false);
        }
        swap(tmp, f);
    }

    @Override
    public void rules(ServerConfig c) throws IOException { c.save(dir); }

    @Override
    public void writeLater(String name, Tag t) {
        pending.put(name, t);
        if (batch != null && Thread.currentThread() == batcher) {
            batch.put(name, t);
            return;
        }
        io.execute(() -> {
            // o disco voltou a aceitar: vai tambem o que tinha sido recusado
            if (put(name, t)) retry();
        });
    }

    /** Gravacao conjunta em montagem e quem a monta. */
    private java.util.LinkedHashMap<String, Tag> batch;
    private Thread batcher;
    /** Lista do que esta sendo trocado. Existe so durante a troca; se o programa cair ali, a proxima abertura termina. */
    private static final String SWAPPING = "troca.dat";

    @Override
    public void together(Runnable f) {
        java.util.LinkedHashMap<String, Tag> l = new java.util.LinkedHashMap<>();
        batcher = Thread.currentThread();
        batch = l;
        try {
            f.run();
        } finally {
            batch = null;
            batcher = null;
            io.execute(() -> putAll(l));
        }
    }

    private void putAll(Map<String, Tag> l) {
        List<String> ok = new ArrayList<>();
        l.forEach((n, t) -> {
            try {
                prepare(n, t);
                ok.add(n);
            } catch (IOException e) {
                refused.add(n);
                failure = e;
            }
        });
        boolean listed = false;
        try {
            write(SWAPPING, new Tag().put("nomes", ok.stream().map(n -> new Tag().put("n", n)).toList()));
            listed = true;
        } catch (IOException e) {
            failure = e;
        }
        boolean all = true;
        for (String n : ok) {
            try {
                install(n);
                refused.remove(n);
                pending.remove(n, l.get(n));
            } catch (IOException e) {
                refused.add(n);
                failure = e;
                all = false;
            }
        }
        if (listed) clear();
        if (all && ok.size() == l.size()) retry();
    }

    private void clear() {
        for (String n : List.of(SWAPPING + ".bak", SWAPPING)) try {
            Files.deleteIfExists(at(dir, n));
        } catch (IOException ignored) {
            // sem os .tmp, a lista que sobrar nao faz nada
        }
    }

    /** Termina a troca que uma queda interrompeu. */
    private void finish() {
        if (!Files.exists(at(dir, SWAPPING))) return;
        Tag l = tryRead(at(dir, SWAPPING));
        if (l != null) for (Tag q : l.list("nomes")) {
            String n = q.s("n", "");
            if (n.isEmpty() || tryRead(at(dir, n + ".tmp")) == null) continue;
            try {
                install(n);
            } catch (IOException e) {
                failure = e;
            }
        }
        clear();
    }

    private boolean put(String name, Tag t) {
        try {
            write(name, t);
            refused.remove(name);
            pending.remove(name, t);
            return true;
        } catch (IOException e) {
            refused.add(name);
            failure = e;
            return false;
        }
    }

    /** Tenta de novo os arquivos recusados, ate o primeiro que falhar. So no fio do disco. */
    private void retry() {
        for (String n : List.copyOf(refused)) {
            Tag t = pending.get(n);
            if (t == null) refused.remove(n);
            else if (!put(n, t)) return;
        }
        failure = null;
    }

    @Override
    public void flush() throws IOException {
        try {
            io.submit(this::retry).get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (ExecutionException e) {
            throw new IOException(e);
        }
        IOException f = failure;
        failure = null;
        if (f != null) throw f;
    }

    @Override
    public IOException takeFailure() {
        IOException f = failure;
        failure = null;
        return f;
    }

    @Override
    public void close() throws IOException {
        io.execute(this::retry);
        io.close();
        lock.release();
        lockFile.close();
    }

    /** Arquivos restaurados do .bak nesta sessao. */
    public int recovered() { return recovered; }
    /** Arquivos perdidos (principal e .bak ilegiveis). */
    public int lost() { return lost; }

    public void write(String name, Tag t) throws IOException {
        prepare(name, t);
        install(name);
    }

    /** Poe o conteudo novo ao lado do atual, ja no disco. */
    private void prepare(String name, Tag t) throws IOException {
        ByteArrayOutputStream raw = new ByteArrayOutputStream();
        try (DataOutputStream o = new DataOutputStream(new GZIPOutputStream(raw, 8192))) {
            t.write(o);
        }
        byte[] b = raw.toByteArray();
        CRC32 crc = new CRC32();
        crc.update(b);
        ByteBuffer buf = ByteBuffer.allocate(b.length + 12).putInt(GZIP).putInt((int) crc.getValue()).putInt(b.length).put(b).flip();
        Path tmp = at(dir, name + ".tmp");
        Files.createDirectories(tmp.getParent());
        try (FileChannel c = FileChannel.open(tmp, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING, StandardOpenOption.WRITE)) {
            while (buf.hasRemaining()) c.write(buf);
            c.force(false);
        }
    }

    private void install(String name) throws IOException {
        Path f = at(dir, name);
        if (Files.exists(f)) swap(f, at(dir, name + ".bak"));
        swap(at(dir, name + ".tmp"), f);
    }

    /** Le o arquivo ou, se estiver danificado ou ausente, a copia anterior. */
    @Override
    public Tag read(String name) {
        Tag queued = pending.get(name);
        if (queued != null) return queued;
        Path f = at(dir, name), bak = at(dir, name + ".bak");
        boolean had = Files.exists(f) || Files.exists(bak);
        Tag t = tryRead(f);
        if (t != null || !had) return t;
        t = tryRead(bak);
        if (t != null) recovered++;
        else lost++;
        return t;
    }

    /** Le os bytes. Um antivirus pode segurar o arquivo por um instante, e isso nao e dano. */
    private static byte[] bytes(Path f) throws IOException {
        for (int i = 0; ; i++) {
            try {
                return Files.readAllBytes(f);
            } catch (IOException e) {
                if (i == 6) throw e;
                pause(10 << Math.min(i, 5));
            }
        }
    }

    private static Tag tryRead(Path f) {
        if (!Files.exists(f)) return null;
        try {
            ByteBuffer b = ByteBuffer.wrap(bytes(f));
            int magic = b.remaining() < 12 ? 0 : b.getInt();
            if (magic != GZIP && magic != DEFLATE) throw new IOException("cabecalho invalido");
            int crc = b.getInt(), n = b.getInt();
            if (n != b.remaining()) throw new IOException("arquivo truncado");
            CRC32 c = new CRC32();
            c.update(b.array(), 12, n);
            if ((int) c.getValue() != crc) throw new IOException("CRC nao confere");
            ByteArrayInputStream body = new ByteArrayInputStream(b.array(), 12, n);
            // mundos antigos usavam deflate puro
            try (DataInputStream in = new DataInputStream(magic == GZIP ? new GZIPInputStream(body) : new InflaterInputStream(body))) {
                return Tag.read(in);
            }
        } catch (IOException | RuntimeException e) {
            System.err.println("[save] " + f.getFileName() + " danificado: " + e.getMessage());
            try {
                Files.move(f, f.resolveSibling(f.getFileName() + ".corrompido"), StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException ignored) {
                // sem permissao para mover: segue com a copia
            }
            return null;
        }
    }

    // ---- jogadores

    private static final String TAKEN = "-nome-reservado";
    private static final java.util.regex.Pattern CODE = java.util.regex.Pattern.compile("=([0-9a-f]{4})");

    /** Arquivo de um personagem. O Windows guarda nomes como "con" e "nul" para aparelhos; o sufixo passa do tamanho de um nome de jogador. */
    public static String playerFile(String name) {
        String n = name.toLowerCase(java.util.Locale.ROOT);
        return "jogadores/" + n + (n.matches("con|prn|aux|nul|(com|lpt)[0-9¹²³]") ? TAKEN : "") + ".dat";
    }

    /** Nome do personagem de um arquivo de {@link #playerFile}. */
    public static String playerOf(String file) {
        String n = file.replaceAll("^jogadores/|\\.dat$", "").replace(TAKEN, "");
        return CODE.matcher(n).replaceAll(m -> java.util.regex.Matcher.quoteReplacement(String.valueOf((char) Integer.parseInt(m.group(1), 16))));
    }

    /** Caminho de um arquivo do mundo. Onde o sistema nao aceita acento em nome de arquivo, a letra vira =codigo. */
    public static Path at(Path dir, String name) {
        try {
            return dir.resolve(name);
        } catch (java.nio.file.InvalidPathException e) {
            StringBuilder b = new StringBuilder();
            for (char c : name.toCharArray()) b.append(c < 128 ? String.valueOf(c) : String.format("=%04x", (int) c));
            return dir.resolve(b.toString());
        }
    }

    /** Personagens gravados antes desse cuidado passam para o arquivo novo. */
    public void rename() throws IOException {
        Path d = dir.resolve("jogadores");
        if (!Files.isDirectory(d)) return;
        List<Path> all;
        try (java.util.stream.Stream<Path> s = Files.list(d)) {
            all = s.filter(f -> f.toString().endsWith(".dat")).toList();
        }
        for (Path f : all) {
            Path to = at(dir, playerFile(playerOf(f.getFileName().toString())));
            if (!Files.exists(to)) Files.move(f, to);
        }
    }

    // ---- chunks

    public static String chunkName(int dim, int cx, int cz) {
        return "dim" + dim + "/c." + cx + "." + cz + ".vxc";
    }

    @Override
    public boolean has(String n) {
        return pending.containsKey(n) || Files.exists(at(dir, n)) || Files.exists(at(dir, n + ".bak"));
    }

    public static Tag encode(Chunk c) {
        int[] map = new int[1024];
        List<String> pal = new ArrayList<>();
        short[] blocks = c.blocks;
        int size = blocks.length;
        byte[] data = new byte[size * 2];
        for (int i = 0; i < size; i++) {
            int s = blocks[i] & 0xffff, id = Blocks.id(s);
            if (map[id] == 0) {
                pal.add(Blocks.of(id).key);
                map[id] = pal.size();
            }
            int v = map[id] - 1 | Blocks.meta(s) << 10;
            data[i] = (byte) v;
            data[size + i] = (byte) (v >> 8);
        }
        Tag t = new Tag().put("v", Migration.VERSION).put("x", c.cx).put("z", c.cz).put("pal", String.join(",", pal)).put("blocos", data).put("biomas", c.biomes.clone());
        List<Tag> k = new ArrayList<>();
        for (Map.Entry<Integer, Container> e : c.containers.entrySet()) k.add(new Tag().put("p", e.getKey()).put("n", e.getValue().slots.length).put("itens", Tag.items(e.getValue())));
        return t.put("baus", k);
    }

    public static Chunk decode(Tag t, int dim, int cx, int cz) {
        byte[] data = t.bytes("blocos"), bio = t.bytes("biomas");
        if (data == null || data.length == 0 || data.length % 8192 != 0 || data.length > Chunk.H * 512 || bio == null || bio.length != 256) return null;
        // regiao que o jogo nao conhece vira a primeira: pedir o nome dela derrubaria quem passasse por ali
        for (int i = 0; i < bio.length; i++) if ((bio[i] & 0xff) >= Biome.values().length) bio[i] = 0;
        String[] pal = t.s("pal", "ar").split(",");
        int[] ids = new int[pal.length];
        for (int i = 0; i < pal.length; i++) {
            Block b = Blocks.byKey(pal[i]);
            ids[i] = b == null ? Blocks.PEDRA.id : b.id;
        }
        int size = data.length / 2, up = t.i("v", 1) < 2 ? Migration.lift(dim) : 0;
        Chunk c = new Chunk(cx, cz, new short[Math.min(Chunk.H << 8, size + (up + 15 >> 4 << 12))], bio);
        for (int i = 0; i < size; i++) {
            int v = data[i] & 0xff | (data[size + i] & 0xff) << 8, p = v & 1023;
            c.blocks[i + (up << 8)] = (short) ((p < ids.length ? ids[p] : 0) | v & 0xfc00);
        }
        for (Tag k : t.list("baus")) {
            int at = k.i("p", -1);
            if (at < 0 || at >= size) continue;
            Container b = new Container(MathX.clamp(k.i("n", 27), 27, 54));
            Tag.items(b, k.list("itens"));
            c.containers.put(at + (up << 8), b);
        }
        if (up > 0) Migration.floor(c, up);
        // so quem veio de formato antigo precisa ser regravado
        c.modified = t.i("v", 1) < Migration.VERSION;
        return c.trim();
    }
}
