package br.vortex.client;

import br.vortex.save.Migration;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.server.ServerConfig;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.FileTime;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;

/** Copias de mundos em um arquivo so, o mesmo que a versao de navegador guarda e abre. */
public final class Copies {
    /** So estes nomes entram ou saem: o resto da pasta e trava, copia anterior ou sobra. */
    static final Pattern NAMES = Pattern.compile("regras\\.properties|drops\\.properties|mundo\\.dat|dim[01]/(estado\\.dat|c\\.-?\\d{1,8}\\.-?\\d{1,8}\\.vxc)|jogadores/[\\p{L}\\p{N}_-]{1,32}\\.dat|mapa-[\\p{L}\\p{N}_-]{1,32}/d[01]\\.-?\\d{1,8}\\.-?\\d{1,8}\\.map");
    private static final long ONE = 1 << 26, ALL = 1L << 32;
    private static final int COUNT = 1_000_000;
    private final Worlds worlds;
    private final Path home;

    public Copies(Path home, Worlds worlds) {
        this.home = home;
        this.worlds = worlds;
    }

    public Path folder() { return home.resolve("copias"); }

    /** Guarda o mundo inteiro em um arquivo novo da pasta de copias. */
    public Path export(Path dir) throws IOException {
        // quem consegue a trava sabe que ninguem esta gravando neste mundo
        try (SaveStore s = new SaveStore(dir)) {
            s.flush();
            Files.createDirectories(folder());
            Path f = free(folder(), "vortex-" + dir.getFileName() + "-" + LocalDate.now(), ".zip"), t = f.resolveSibling(f.getFileName() + ".tmp");
            try {
                try (ZipOutputStream z = new ZipOutputStream(Files.newOutputStream(t)); Stream<Path> l = Files.walk(dir, 2)) {
                    for (Path p : l.filter(Files::isRegularFile).sorted().toList()) {
                        String n = dir.relativize(p).toString().replace('\\', '/');
                        if (!NAMES.matcher(n).matches()) continue;
                        ZipEntry e = new ZipEntry(n);
                        e.setTime(Files.getLastModifiedTime(p).toMillis());
                        z.putNextEntry(e);
                        Files.copy(p, z);
                        z.closeEntry();
                    }
                }
                Files.move(t, f);
            } finally {
                Files.deleteIfExists(t);
            }
            return f;
        }
    }

    /** Traz a copia como um mundo novo; nenhum mundo existente e tocado. */
    public Path bring(Path zip, String player) throws IOException {
        Path t = Files.createTempDirectory(Files.createDirectories(home), "recebendo-");
        try {
            unpack(zip, t);
            if (!Files.exists(t.resolve("mundo.dat"))) throw new IOException("Este arquivo não é uma cópia de mundo de Vortex.");
            ServerConfig c = ServerConfig.load(t);
            try (SaveStore s = new SaveStore(t)) {
                Tag w = s.read("mundo.dat");
                if (w == null) throw new IOException("A cópia está danificada.");
                if (w.i("versao", 1) > Migration.VERSION) throw new IOException("A cópia veio de uma versão mais nova do Vortex.");
                if (c.seed == 0) c.seed = w.l("semente", 1);
            }
            Files.deleteIfExists(t.resolve("sessao.lock"));
            own(t, player.toLowerCase(Locale.ROOT));
            Path d = worlds.create(c);
            try (Stream<Path> l = Files.list(t)) {
                for (Path p : l.toList()) Files.move(p, d.resolve(p.getFileName()), StandardCopyOption.REPLACE_EXISTING);
            }
            c.save(d);
            return d;
        } finally {
            wipe(t);
        }
    }

    /**
     * O personagem da copia passa a atender pelo nome usado neste computador. So ele perde a chave de quem o criou:
     * a proxima entrada, do dono desta pasta, grava a dele. Os outros continuam protegidos pela sua.
     */
    private static void own(Path t, String player) throws IOException {
        Path dir = t.resolve("jogadores"), mine = t.resolve(SaveStore.playerFile(player));
        if (!Files.isDirectory(dir)) return;
        if (!Files.exists(mine)) adopt(t, dir, mine, player);
        if (!Files.exists(mine)) return;
        try (SaveStore s = new SaveStore(t)) {
            String n = SaveStore.playerFile(player);
            Tag p = s.read(n);
            if (p == null) throw new IOException("A cópia está danificada.");
            s.write(n, p.drop("chave"));
        }
        Files.deleteIfExists(t.resolve("sessao.lock"));
        Files.deleteIfExists(t.resolve(SaveStore.playerFile(player) + ".bak"));
    }

    private static void adopt(Path t, Path dir, Path mine, String player) throws IOException {
        List<Path> l;
        try (Stream<Path> s = Files.list(dir)) {
            l = s.toList();
        }
        Path from = l.size() == 1 ? l.get(0) : dir.resolve("viajante.dat");
        if (!Files.exists(from)) return;
        String was = SaveStore.playerOf(from.getFileName().toString());
        Files.move(from, mine);
        Path map = t.resolve("mapa-" + was);
        if (Files.isDirectory(map) && !Files.exists(t.resolve("mapa-" + player))) Files.move(map, t.resolve("mapa-" + player));
    }

    private static void unpack(Path zip, Path t) throws IOException {
        try (ZipFile z = new ZipFile(zip.toFile())) {
            long all = 0;
            int n = 0;
            for (var i = z.entries(); i.hasMoreElements(); ) {
                ZipEntry e = i.nextElement();
                if (!NAMES.matcher(e.getName()).matches()) continue;
                String to = e.getName();
                if (to.startsWith("jogadores/")) to = SaveStore.playerFile(SaveStore.playerOf(to));
                Path f = t.resolve(to).normalize();
                if (!f.startsWith(t) || ++n > COUNT) throw new IOException("A cópia está danificada.");
                Files.createDirectories(f.getParent());
                try (InputStream in = z.getInputStream(e); OutputStream o = Files.newOutputStream(f)) {
                    byte[] b = new byte[16384];
                    long one = 0;
                    for (int k; (k = in.read(b)) > 0; o.write(b, 0, k)) if ((one += k) > ONE || (all += k) > ALL) throw new IOException("A cópia é grande demais.");
                }
                if (e.getTime() > 0) Files.setLastModifiedTime(f, FileTime.fromMillis(e.getTime()));
            }
        } catch (java.util.zip.ZipException | IllegalArgumentException e) {
            throw new IOException("A cópia está danificada.", e);
        }
    }

    /** Copias achadas na pasta do jogo e nos downloads, da mais nova para a mais antiga. */
    public List<Path> found() { return found(folder(), Path.of(System.getProperty("user.home", "."), "Downloads")); }

    static List<Path> found(Path... dirs) {
        List<Path> l = new ArrayList<>();
        for (Path d : dirs) {
            if (!Files.isDirectory(d)) continue;
            try (Stream<Path> s = Files.list(d)) {
                s.filter(p -> p.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".zip")).filter(Copies::ours).forEach(l::add);
            } catch (IOException | java.io.UncheckedIOException e) {
                System.err.println("Pasta de cópias ilegível: " + e.getMessage());
            }
        }
        l.sort(Comparator.comparingLong((Path p) -> p.toFile().lastModified()).reversed());
        return l;
    }

    private static boolean ours(Path p) {
        try (ZipFile z = new ZipFile(p.toFile())) {
            return z.getEntry("mundo.dat") != null && z.getEntry("regras.properties") != null;
        } catch (IOException | IllegalArgumentException e) {
            return false;
        }
    }

    private static Path free(Path dir, String name, String end) {
        Path f = dir.resolve(name + end);
        for (int i = 2; Files.exists(f); i++) f = dir.resolve(name + "-" + i + end);
        return f;
    }

    private static void wipe(Path t) throws IOException {
        try (Stream<Path> l = Files.walk(t)) {
            for (Path p : l.sorted(Comparator.reverseOrder()).toList()) Files.delete(p);
        }
    }
}
