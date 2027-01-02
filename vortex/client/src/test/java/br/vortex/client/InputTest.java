package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.audio.SoundForge;
import br.vortex.client.input.Action;
import br.vortex.client.input.Input;
import br.vortex.client.input.ScriptInput;
import br.vortex.client.render.Quality;
import br.vortex.net.Packets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Itens 33 a 36 sem janela: atalhos, controle, opcoes, sons e fronteiras entre camadas. */
class InputTest {
    private final ScriptInput script = new ScriptInput();
    private final Input in = new Input(script);

    private void tapped(Action a, int code) {
        script.tap(code);
        in.update();
        assertTrue(in.pressed(a) && in.held(a));
        in.update();
        assertTrue(!in.pressed(a) && !in.held(a) && in.released(a));
        in.update();
        assertFalse(in.released(a));
    }

    @ParameterizedTest
    @EnumSource(Action.class)
    void t33_t34_cadaAcaoRespondeERemapeia(Action a) {
        if (a.key > 0) {
            tapped(a, a.key);
            assertFalse(in.usingPad);
        }
        if (a.pad > 0) {
            tapped(a, a.pad);
            assertTrue(in.usingPad);
            assertEquals(Action.Code.name(a.pad), in.hint(a));
        }
        int novo = 88;
        in.binds.get(a)[0] = novo;
        tapped(a, novo);
        assertFalse(Action.Code.name(novo).startsWith("Tecla"));
    }

    @Test
    void t33_t34_semAtalhosRepetidos() {
        Set<Integer> k = new HashSet<>(), p = new HashSet<>();
        for (Action a : Action.values()) {
            if (a.key > 0) assertTrue(k.add(a.key), "tecla repetida: " + a);
            if (a.pad > 0) assertTrue(p.add(a.pad), "botao repetido: " + a);
        }
    }

    @ParameterizedTest
    @CsvSource({"0,0,0", ".1,.1,0", ".17,0,0", ".19,0,.0122", ".59,0,.5", "1,0,1", "-1,0,1", "0,-1,1", "1,1,1", "-.7,.7,.99", ".5,-.5,.643"})
    void t34_zonaMortaRadial(float x, float y, double size) {
        in.axes[0] = x;
        in.axes[1] = y;
        double[] s = in.stick(0);
        assertEquals(size, Math.hypot(s[0], s[1]), .012);
        double[] m = in.move();
        assertEquals(s[0], m[0], 1e-6);
        assertEquals(-s[1], m[1], 1e-6);
    }

    /** Zona morta em 0% e uma opcao da tela; com o analogico parado, ou sem controle, tudo continua parado. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(doubles = {0, .02, .6})
    void t34_zonaMortaNoLimite(double zone) {
        in.deadZone = zone;
        for (float x : new float[]{0, 0, 1, -1, 0}) {
            in.axes[0] = in.axes[2] = x;
            double[] m = in.move(), l = in.look(.016);
            assertEquals(x, m[0], 1e-6);
            assertEquals(0, m[1], 1e-6);
            assertEquals(Math.signum(x), Math.signum(l[0]), 1e-6);
            assertEquals(0, l[1], 1e-6);
        }
    }

    @Test
    void t33_t34_sensibilidadeEInversao() {
        for (double sens : new double[]{.1, .5, 1, 2, 5}) for (int inv = 0; inv < 4; inv++) {
            in.sensitivity = in.padSensitivity = sens;
            in.invertX = (inv & 1) != 0;
            in.invertY = in.padInvertY = (inv & 2) != 0;
            script.then(i -> {
                i.rawDx = 10;
                i.rawDy = 20;
            });
            in.update();
            double[] l = in.look(.016);
            assertEquals(1.3 * sens * (in.invertX ? -1 : 1), l[0], 1e-9);
            assertEquals(2.6 * sens * (in.invertY ? -1 : 1), l[1], 1e-9);
            in.update();
            in.axes[2] = 1;
            assertEquals(19 * sens * (in.invertX ? -1 : 1), in.look(.1)[0], .01);
            in.axes[2] = 0;
            in.axes[3] = 1;
            assertEquals(14.25 * sens * (in.invertY ? -1 : 1), in.look(.1)[1], .01);
            in.axes[3] = 0;
        }
    }

    @Test
    void t33_diagonalNaoAceleraETecladoSomaComControle() {
        in.set(Action.FRENTE.key, true);
        in.set(Action.DIREITA.key, true);
        assertEquals(1, Math.hypot(in.move()[0], in.move()[1]), 1e-9);
        in.set(Action.TRAS.key, true);
        assertEquals(0, in.move()[1], 1e-9);
        in.axes[1] = -1;
        assertTrue(in.move()[1] > .5);
        for (int bad : new int[]{-5, 0, Input.CODES, 99999}) {
            in.set(bad, true);
            assertFalse(in.code(bad));
        }
    }

    @Test
    void t33_t34_t35_opcoesVoltamIguais(@TempDir Path d) {
        for (int i = 0; i < 10; i++) {
            Settings s = new Settings(d).load(in);
            s.quality.preset(i % 4);
            s.quality.view = 3 + i;
            s.sensitivity = .3 + i * .2;
            s.padInvertY = i % 2 == 0;
            s.master = i * 10;
            s.name = "José_" + i;
            in.binds.get(Action.PULAR)[0] = 65 + i;
            in.binds.get(Action.PULAR)[1] = Action.Code.pad(i);
            s.save(in);
            Input other = new Input(script);
            Settings q = new Settings(d).load(other);
            assertEquals(i % 4, q.quality.preset);
            assertEquals(3 + i, q.quality.view);
            assertEquals(s.sensitivity, other.sensitivity, 1e-9);
            assertEquals(s.padInvertY, other.padInvertY);
            assertEquals(s.master, q.master);
            assertEquals(s.name, q.name);
            assertEquals(s.identity.save(), q.identity.save());
            assertArrayEquals(in.binds.get(Action.PULAR), other.binds.get(Action.PULAR));
        }
    }

    /** Salvar o arquivo de opcoes na codificacao antiga do Windows nao pode trocar a chave de quem joga. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(strings = {"UTF-8", "ISO-8859-1"})
    void t101_opcoesEditadasGuardamAChave(String c, @TempDir Path d) throws Exception {
        Settings s = new Settings(d).load(in);
        s.name = "José";
        s.save(in);
        Path f = d.resolve("opcoes.properties");
        Files.write(f, Files.readString(f).getBytes(java.nio.charset.Charset.forName(c)));
        Settings q = new Settings(d).load(in);
        assertEquals("José", q.name);
        assertEquals(s.identity.save(), q.identity.save());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "alcance=abc", "alcance=-9", "alcance=999999", "sensibilidade=NaN", "sensibilidade=1e99", "tecla.PULAR=-1", "tecla.PULAR=99999", "\\u00zz=1", "qualidade=77\nluzes=-3\nescala=0"})
    void t35_opcoesEstragadasNaoDerrubam(String text, @TempDir Path d) throws Exception {
        Files.writeString(d.resolve("opcoes.properties"), text);
        Settings s = new Settings(d).load(in);
        assertTrue(s.quality.view >= 3 && s.quality.view <= 24);
        assertTrue(s.sensitivity >= .1 && s.sensitivity <= 5);
        assertTrue(s.quality.lights >= 0 && s.quality.scale >= 50);
        in.held(Action.PULAR);
    }

    @Test
    void t35_t36_niveisCrescemEBaixoDesligaOPesado() {
        Quality[] q = IntStream.range(0, 4).mapToObj(i -> new Quality().preset(i)).toArray(Quality[]::new);
        for (int i = 1; i < 4; i++) {
            assertTrue(q[i].view > q[i - 1].view);
            assertTrue(q[i].shadow > q[i - 1].shadow);
            assertTrue(q[i].lights > q[i - 1].lights);
            assertTrue(q[i].particles > q[i - 1].particles);
            assertTrue(q[i].water >= q[i - 1].water && q[i].clouds >= q[i - 1].clouds);
        }
        assertTrue(q[0].shadow == 0 && q[0].water == 0 && !q[0].bloom && !q[0].rays && q[0].scale < 100);
        assertTrue(q[0].lights > 0, "a luz na mao precisa funcionar ate no nivel baixo");
    }

    @Test
    void t28_enderecos() {
        assertArrayEquals(new Object[]{"192.168.0.5", Packets.PORT}, Game.address(" 192.168.0.5 "));
        assertArrayEquals(new Object[]{"casa", 99}, Game.address("casa:99"));
        assertArrayEquals(new Object[]{"::1", 5}, Game.address("[::1]:5"));
        assertArrayEquals(new Object[]{"fe80::1", Packets.PORT}, Game.address("fe80::1"));
        for (String s : List.of("", ":", "a:0", "a:70000", "a:b", "[]", "a:-1")) assertThrows(NumberFormatException.class, () -> Game.address(s), s);
    }

    /** O exemplo que acompanha o jogo precisa abrir na versao atual do formato. */
    @Test
    void t04_mundoDeExemploAbre(@TempDir Path d) throws Exception {
        Worlds w = new Worlds(d);
        w.welcome();
        assertEquals(1, w.list().size());
        assertEquals("Mundo de Exemplo", w.list().get(0).config().name);
        var s = new br.vortex.server.GameServer(w.list().get(0).config(), w.list().get(0).dir());
        double[] q = s.spawnPoint();
        int x = (int) Math.floor(q[1]), y = (int) q[2], z = (int) Math.floor(q[3]);
        s.world(0).requireAround(x, z, 1);
        assertEquals(br.vortex.world.Blocks.BAU, s.world(0).block(x + 4, y, z - 8));
        assertFalse(s.world(0).container(x + 4, y, z - 8).isEmpty());
        s.stop();
        // quem ja tem mundos, ou apagou o exemplo, nao o recebe de novo
        w.discard(w.list().get(0).dir());
        w.welcome();
        assertTrue(w.list().isEmpty());
    }

    // ---- audio

    static Stream<String> keys() { return Stream.concat(SoundForge.keys().stream(), SoundForge.LOOPS.stream()); }

    @ParameterizedTest
    @MethodSource("keys")
    void somSaudavel(String k) {
        for (int v = 0; v < SoundForge.variants(k); v++) {
            float[] a = SoundForge.make(k, v);
            double max = 0, sum = 0, e = 0;
            for (float f : a) {
                assertTrue(Float.isFinite(f));
                max = Math.max(max, Math.abs(f));
                sum += f;
                e += f * f;
            }
            assertTrue(max > .05 && max <= 1, k + " pico " + max);
            assertTrue(Math.abs(sum / a.length) < .05, k + " desvio");
            assertTrue(Math.sqrt(e / a.length) > .002, k + " mudo");
            // chefe domina, passo quase some: cada som fica perto do volume percebido que o papel pede
            assertEquals(SoundForge.level(k), br.vortex.client.audio.Synth.loudness(a), 3, k + " volume percebido");
        }
    }

    /** Todo som pedido pelo servidor ou pelo cliente precisa ter receita. */
    @Test
    void sonsPedidosExistem() throws Exception {
        Set<String> have = new HashSet<>(SoundForge.keys());
        Pattern call = Pattern.compile("(?:\\bsound|\\bplay|sounds\\.ui|\\.ui)\\(([^;]*?);"), lit = Pattern.compile("\"([a-z_]+)\"");
        int n = 0;
        for (Path root : List.of(Path.of("../core/src/main/java"), Path.of("src/main/java"))) try (Stream<Path> w = Files.walk(root)) {
            for (Path f : w.filter(p -> p.toString().endsWith(".java")).toList()) {
                var m = call.matcher(Files.readString(f));
                while (m.find()) {
                    String first = m.group(1).split(",")[0];
                    var q = lit.matcher(first);
                    while (q.find()) if (!q.group(1).endsWith("_") && !q.group(1).equals("fala") && !q.group(1).equals("_")) {
                        assertTrue(have.contains(q.group(1)), f.getFileName() + " pede o som " + q.group(1));
                        n++;
                    }
                }
            }
        }
        assertTrue(n > 40, "poucos: " + n);
    }

    /** So o pacote engine fala com OpenGL: a porta para outra API grafica passa por ele. */
    @Test
    void t35_soOMotorConheceOpenGL() throws Exception {
        try (Stream<Path> w = Files.walk(Path.of("src/main/java"))) {
            for (Path f : w.filter(p -> p.toString().endsWith(".java") && !p.toString().contains("engine")).toList()) assertFalse(Files.readString(f).contains("org.lwjgl.opengl"), f.toString());
        }
        try (Stream<Path> w = Files.walk(Path.of("../core/src/main/java"))) {
            for (Path f : w.filter(p -> p.toString().endsWith(".java")).toList()) assertFalse(Files.readString(f).contains("org.lwjgl"), f.toString());
        }
    }
}
