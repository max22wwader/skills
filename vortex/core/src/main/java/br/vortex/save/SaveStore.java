package br.vortex.save;

import br.vortex.item.Container;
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
public final class SaveStore implements AutoCloseable {
    private static final int DEFLATE = 0x56545831, GZIP = 0x56545832;
    public final Path dir;
    private final FileChannel lockFile;
    private final FileLock lock;
    private volatile int recovered, lost;
    /** Ultima versao de cada arquivo ainda nao gravada em disco. */
    private final ConcurrentHashMap<String, Tag> pending = new ConcurrentHashMap<>();
    private final ExecutorService io = Executors.newSingleThreadExecutor(r -> new Thread(r, "vortex-disco"));
    private volatile IOException failure;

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

    /** Grava em segundo plano. O Tag nao pode ser alterado depois da chamada. */
    public void writeLater(String name, Tag t) {
        pending.put(name, t);
        io.execute(() -> {
            try {
                write(name, t);
                pending.remove(name, t);
            } catch (IOException e) {
                failure = e;
            }
        });
    }

    /** Espera as gravacoes pendentes e relata a primeira falha. */
    public void flush() throws IOException {
        try {
            io.submit(() -> { }).get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (ExecutionException e) {
            throw new IOException(e);
        }
        IOException f = failure;
        failure = null;
        if (f != null) throw f;
    }

    /** Falha de gravacao ainda nao relatada, ou null. */
    public IOException takeFailure() {
        IOException f = failure;
        failure = null;
        return f;
    }

    @Override
    public void close() throws IOException {
        io.close();
        lock.release();
        lockFile.close();
    }

    /** Arquivos restaurados do .bak nesta sessao. */
    public int recovered() { return recovered; }
    /** Arquivos perdidos (principal e .bak ilegiveis). */
    public int lost() { return lost; }

    public void write(String name, Tag t) throws IOException {
        ByteArrayOutputStream raw = new ByteArrayOutputStream();
        try (DataOutputStream o = new DataOutputStream(new GZIPOutputStream(raw, 8192))) {
            t.write(o);
        }
        byte[] b = raw.toByteArray();
        CRC32 crc = new CRC32();
        crc.update(b);
        ByteBuffer buf = ByteBuffer.allocate(b.length + 12).putInt(GZIP).putInt((int) crc.getValue()).putInt(b.length).put(b).flip();
        Path f = dir.resolve(name), tmp = dir.resolve(name + ".tmp"), bak = dir.resolve(name + ".bak");
        Files.createDirectories(f.getParent());
        try (FileChannel c = FileChannel.open(tmp, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING, StandardOpenOption.WRITE)) {
            while (buf.hasRemaining()) c.write(buf);
            c.force(false);
        }
        if (Files.exists(f)) swap(f, bak);
        swap(tmp, f);
    }

    /** Le o arquivo ou, se estiver danificado ou ausente, a copia anterior. null se nada servir. */
    public Tag read(String name) {
        Tag queued = pending.get(name);
        if (queued != null) return queued;
        Path f = dir.resolve(name), bak = dir.resolve(name + ".bak");
        boolean had = Files.exists(f) || Files.exists(bak);
        Tag t = tryRead(f);
        if (t != null || !had) return t;
        t = tryRead(bak);
        if (t != null) recovered++;
        else lost++;
        return t;
    }

    private static Tag tryRead(Path f) {
        if (!Files.exists(f)) return null;
        try {
            ByteBuffer b = ByteBuffer.wrap(Files.readAllBytes(f));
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

    // ---- chunks

    public static String chunkName(int dim, int cx, int cz) {
        return "dim" + dim + "/c." + cx + "." + cz + ".vxc";
    }

    public boolean hasChunk(int dim, int cx, int cz) {
        String n = chunkName(dim, cx, cz);
        return pending.containsKey(n) || Files.exists(dir.resolve(n)) || Files.exists(dir.resolve(n + ".bak"));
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
            Container b = new Container(Math.min(54, Math.max(1, k.i("n", 27))));
            Tag.items(b, k.list("itens"));
            c.containers.put(k.i("p", 0) + (up << 8), b);
        }
        if (up > 0) Migration.floor(c, up);
        c.modified = true;
        return c.trim();
    }

    public Chunk readChunk(int dim, int cx, int cz) {
        Tag t = read(chunkName(dim, cx, cz));
        return t == null ? null : decode(t, dim, cx, cz);
    }
}
