package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.item.ItemStack;
import br.vortex.save.Migration;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 81: guardar e abrir copias de mundos. */
class CopiesTest {
    @TempDir Path home;
    private Worlds worlds;
    private Copies copies;

    @BeforeEach
    void setUp() {
        worlds = new Worlds(home);
        copies = new Copies(home, worlds);
    }

    /** Mundo gravado pelo servidor de verdade, com um personagem. */
    private Path world(String name, String player) throws IOException {
        ServerConfig c = new ServerConfig();
        c.name = name;
        c.seed = 4242;
        c.mode = GameMode.CRIATIVO;
        c.difficulty = 3;
        c.thirst = false;
        Path d = worlds.create(c);
        GameServer s = new GameServer(c, d);
        s.world(0).requireAround(0, 0, 1);
        s.stop();
        try (SaveStore v = new SaveStore(d)) {
            v.write("jogadores/" + player + ".dat", new Tag().put("formato", Migration.VERSION).put("nome", player).put("chave", "outro computador").put("itens", List.of(Tag.stack(ItemStack.of("moeda", 7)).put("s", 0))));
            v.write("dim0/c.0.0.vxc", new Tag().put("marca", 1234567));
        }
        Files.createDirectories(d.resolve("mapa-" + player));
        Files.write(d.resolve("mapa-" + player).resolve("d0.-1.0.map"), new byte[]{1, 2, 3});
        return d;
    }

    private static Map<String, String> tree(Path d) throws IOException {
        Map<String, String> m = new TreeMap<>();
        try (Stream<Path> l = Files.walk(d)) {
            for (Path p : l.filter(Files::isRegularFile).toList()) {
                String n = d.relativize(p).toString().replace('\\', '/');
                if (Copies.NAMES.matcher(n).matches() && !n.equals("regras.properties")) m.put(n, java.util.HexFormat.of().formatHex(Files.readAllBytes(p)));
            }
        }
        return m;
    }

    private Path zip(Map<String, byte[]> files) throws IOException {
        Path f = home.resolve("feito.zip");
        try (ZipOutputStream z = new ZipOutputStream(Files.newOutputStream(f))) {
            for (var e : files.entrySet()) {
                z.putNextEntry(new ZipEntry(e.getKey()));
                z.write(e.getValue());
                z.closeEntry();
            }
        }
        return f;
    }

    private void clean() throws IOException {
        try (Stream<Path> l = Files.list(home)) {
            assertTrue(l.noneMatch(p -> p.getFileName().toString().startsWith("recebendo-")), "sobrou pasta temporária");
        }
    }

    @Test
    void t81_voltaIgual() throws Exception {
        Path d = world("Açaí: a=b #1", "ana"), z = copies.export(d), n = copies.bring(z, "Ana");
        assertNotEquals(d, n);
        Map<String, String> a = tree(d), b = tree(n);
        a.remove("jogadores/ana.dat");
        b.remove("jogadores/ana.dat");
        assertEquals(a, b);
        ServerConfig c = ServerConfig.load(n);
        assertEquals("Açaí: a=b #1", c.name);
        assertEquals(4242, c.seed);
        assertEquals(GameMode.CRIATIVO, c.mode);
        assertEquals(3, c.difficulty);
        assertFalse(c.thirst);
        assertEquals(2, worlds.list().size());
        clean();
    }

    @Test
    void t81_naoLevaTravaNemSobra() throws Exception {
        Path d = world("Um", "ana");
        Files.writeString(d.resolve("anotacao.txt"), "minha");
        Files.writeString(d.resolve("mundo.dat.bak"), "velho");
        try (ZipFile z = new ZipFile(copies.export(d).toFile())) {
            assertTrue(z.stream().allMatch(e -> Copies.NAMES.matcher(e.getName()).matches()));
            assertNotNull(z.getEntry("mundo.dat"));
        }
    }

    @Test
    void t81_duasNoMesmoDiaNaoSeTrocam() throws Exception {
        Path d = world("Um", "ana"), a = copies.export(d), b = copies.export(d);
        assertNotEquals(a, b);
        assertEquals(List.of(a, b).stream().sorted().toList(), Copies.found(copies.folder()).stream().sorted().toList());
    }

    @Test
    void t81_mundoAbertoNaoECopiado() throws Exception {
        Path d = world("Um", "ana");
        try (SaveStore s = new SaveStore(d)) {
            s.flush();
            assertThrows(IOException.class, () -> copies.export(d));
        }
        assertTrue(Copies.found(copies.folder()).isEmpty());
    }

    @Test
    void t81_personagemPassaParaONomeDaqui() throws Exception {
        Path n = copies.bring(copies.export(world("Um", "viajante")), "Bento");
        assertTrue(Files.exists(n.resolve("jogadores/bento.dat")));
        assertTrue(Files.exists(n.resolve("mapa-bento/d0.-1.0.map")));
        assertFalse(Files.exists(n.resolve("jogadores/viajante.dat")));
        try (SaveStore s = new SaveStore(n)) {
            Tag t = s.read("jogadores/bento.dat");
            assertFalse(t.has("chave"), "a chave do outro computador barraria o dono");
            assertEquals(7, t.list("itens").get(0).i("n", 0));
        }
    }

    /** "nul" nao pode ser nome de arquivo no Windows: vai com outro nome e volta. */
    @Test
    void t101_copiaDeQuemTemNomeReservado() throws Exception {
        Path n = copies.bring(copies.export(world("Um", "viajante")), "Nul");
        assertTrue(Files.exists(n.resolve("jogadores/nul-nome-reservado.dat")));
        assertTrue(Files.exists(n.resolve("mapa-nul/d0.-1.0.map")));
        Path m = copies.bring(copies.export(n), "Bento");
        assertTrue(Files.exists(m.resolve("jogadores/bento.dat")));
        assertTrue(Files.exists(m.resolve("mapa-bento/d0.-1.0.map")));
    }

    @Test
    void t81_comVariosPersonagensNinguemPerdeOSeu() throws Exception {
        Path d = world("Um", "ana");
        Files.copy(d.resolve("jogadores/ana.dat"), d.resolve("jogadores/caio.dat"));
        Path n = copies.bring(copies.export(d), "Bento");
        assertTrue(Files.exists(n.resolve("jogadores/ana.dat")) && Files.exists(n.resolve("jogadores/caio.dat")));
        assertFalse(Files.exists(n.resolve("jogadores/bento.dat")));
        try (SaveStore s = new SaveStore(n)) {
            assertEquals("outro computador", s.read("jogadores/caio.dat").s("chave", ""), "os outros continuam protegidos");
        }
    }

    @Test
    void t81_abreACopiaDoNavegador() throws Exception {
        Path f = home.resolve("navegador.zip");
        try (InputStream in = CopiesTest.class.getResourceAsStream("/copia-navegador.zip")) {
            Files.copy(in, f);
        }
        Path n = copies.bring(f, "Ana");
        ServerConfig c = ServerConfig.load(n);
        assertEquals("Quintal", c.name);
        try (SaveStore s = new SaveStore(n)) {
            assertEquals(c.seed, s.read("mundo.dat").l("semente", 0));
            assertTrue(s.read("jogadores/ana.dat").list("itens").stream().anyMatch(t -> t.s("i", "").equals("moeda") && t.i("n", 0) == 12));
            assertEquals(0, s.lost());
        }
        GameServer s = new GameServer(c, n);
        s.world(0).requireAround(0, 0, 1);
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(strings = {"../fora.dat", "/raiz.dat", "dim0/../../fora.dat", "jogadores/../../a.dat", "C:\\fora.dat", "mapa-x/../../a.map", "programa.exe", "dim0/c.0.0.vxc.exe"})
    void t81_nomeForaDaPastaEIgnorado(String name) throws Exception {
        Path d = world("Um", "ana");
        Map<String, byte[]> m = new TreeMap<>(Map.of("mundo.dat", Files.readAllBytes(d.resolve("mundo.dat")), "regras.properties", Files.readAllBytes(d.resolve("regras.properties"))));
        m.put(name, new byte[]{1});
        Path n = copies.bring(zip(m), "Ana");
        try (Stream<Path> l = Files.walk(home)) {
            assertTrue(l.filter(Files::isRegularFile).noneMatch(p -> p.getFileName().toString().matches("fora\\.dat|raiz\\.dat|a\\.dat|a\\.map|.*\\.exe")));
        }
        assertEquals(1, tree(n).size());
    }

    @ParameterizedTest
    @ValueSource(strings = {"vazio", "texto", "cortado", "outro", "mundoRuim", "maisNovo"})
    void t81_arquivoRuimERecusadoSemMexerEmNada(String kind) throws Exception {
        Path d = world("Um", "ana"), z = copies.export(d), f = home.resolve("ruim.zip");
        byte[] good = Files.readAllBytes(z);
        switch (kind) {
            case "vazio" -> Files.write(f, new byte[0]);
            case "texto" -> Files.writeString(f, "não sou uma cópia");
            case "cortado" -> Files.write(f, java.util.Arrays.copyOf(good, good.length / 2));
            case "outro" -> f = zip(Map.of("leia.txt", "oi".getBytes(StandardCharsets.UTF_8)));
            case "mundoRuim" -> f = zip(Map.of("mundo.dat", new byte[40]));
            default -> {
                Path t = home.resolve("novo");
                try (SaveStore s = new SaveStore(t)) {
                    s.write("mundo.dat", new Tag().put("versao", Migration.VERSION + 1));
                }
                f = zip(Map.of("mundo.dat", Files.readAllBytes(t.resolve("mundo.dat"))));
            }
        }
        Map<String, String> was = tree(d);
        Path bad = f;
        String m = assertThrows(IOException.class, () -> copies.bring(bad, "Ana")).getMessage();
        assertTrue(m.contains("cópia"), m);
        assertEquals(1, worlds.list().size());
        assertEquals(was, tree(d));
        clean();
    }

    @Test
    void t81_listaSoCopiasDeVortex() throws Exception {
        Path z = copies.export(world("Um", "ana")), dir = Files.createDirectory(home.resolve("baixados"));
        Files.copy(z, dir.resolve("vortex.ZIP"));
        Files.writeString(dir.resolve("falso.zip"), "nada");
        Files.write(dir.resolve("foto.png"), new ByteArrayOutputStream().toByteArray());
        assertEquals(List.of(dir.resolve("vortex.ZIP")), Copies.found(dir, home.resolve("nao-existe")));
    }
}
