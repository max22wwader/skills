package br.vortex.client;

import br.vortex.server.ServerConfig;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/** Mundos guardados neste computador. */
public final class Worlds {
    public record Entry(Path dir, ServerConfig config, long modified, String problem) {}

    private final Path root, trash;

    public Worlds(Path home) {
        root = home.resolve("mundos");
        trash = home.resolve("lixeira");
    }

    /** Na primeira vez que o jogo roda, entrega o mundo de exemplo. */
    public void welcome() {
        if (Files.exists(root)) return;
        Path d = root.resolve("mundo-de-exemplo").normalize();
        try (var in = Worlds.class.getResourceAsStream("/exemplo.zip")) {
            if (in == null) return;
            var z = new java.util.zip.ZipInputStream(in);
            for (var e = z.getNextEntry(); e != null; e = z.getNextEntry()) {
                Path f = d.resolve(e.getName()).normalize();
                if (!f.startsWith(d)) throw new IOException("caminho inválido no exemplo");
                if (e.isDirectory()) continue;
                Files.createDirectories(f.getParent());
                Files.copy(z, f);
            }
        } catch (IOException e) {
            System.err.println("Mundo de exemplo não instalado: " + e.getMessage());
        }
    }

    public List<Entry> list() {
        List<Entry> l = new ArrayList<>();
        if (!Files.isDirectory(root)) return l;
        try (Stream<Path> s = Files.list(root)) {
            for (Path d : s.filter(Files::isDirectory).toList()) {
                Path f = d.resolve("regras.properties");
                if (!Files.exists(f)) continue;
                Path m = d.resolve("mundo.dat");
                long t = Files.getLastModifiedTime(Files.exists(m) ? m : f).toMillis();
                try {
                    l.add(new Entry(d, ServerConfig.load(d), t, null));
                } catch (IOException e) {
                    l.add(new Entry(d, null, t, e.getMessage()));
                }
            }
        } catch (IOException e) {
            System.err.println("Não foi possível listar os mundos: " + e.getMessage());
        }
        l.sort(Comparator.comparingLong(Entry::modified).reversed());
        return l;
    }

    /** Pasta nova com nome derivado do mundo, sem caracteres que algum sistema recuse. */
    public Path create(ServerConfig c) throws IOException {
        String s = Normalizer.normalize(c.name, Normalizer.Form.NFD).replaceAll("\\p{M}", "").replaceAll("[^A-Za-z0-9]+", "-").replaceAll("^-|-$", "").toLowerCase(java.util.Locale.ROOT);
        if (s.isEmpty() || s.matches("con|prn|aux|nul|com\\d|lpt\\d")) s = "mundo-" + s;
        if (s.length() > 40) s = s.substring(0, 40);
        Path d = root.resolve(s);
        for (int i = 2; Files.exists(d); i++) d = root.resolve(s + "-" + i);
        Files.createDirectories(d);
        c.save(d);
        return d;
    }

    /** Move para a lixeira do jogo; nada e apagado de verdade. */
    public void discard(Path d) throws IOException {
        Files.createDirectories(trash);
        Files.move(d, trash.resolve(d.getFileName() + "-" + System.currentTimeMillis()));
    }

    /** Numero digitado vale como semente; texto vira uma semente estavel. */
    public static long seed(String s) {
        s = s.trim();
        if (s.isEmpty()) return new java.security.SecureRandom().nextLong() >>> 16;
        try {
            return Long.parseLong(s);
        } catch (NumberFormatException e) {
            long h = 1125899906842597L;
            for (char c : s.toCharArray()) h = 31 * h + c;
            return h;
        }
    }
}
