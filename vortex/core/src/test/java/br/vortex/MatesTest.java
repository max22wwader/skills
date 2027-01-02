package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Companheiros no mapa, lugares mostrados ao grupo e mensagem particular. */
class MatesTest {
    @TempDir Path dir;
    GameServer s;
    Bot a, b;

    @BeforeEach
    void open() throws Exception {
        s = Bot.server(dir);
        a = Bot.join(s, "Ana").arena();
        b = Bot.join(s, "Beto");
        b.p.pos(a.p.x + 2, a.p.y, a.p.z);
        b.p.invuln = 0;
        a.pump();
    }

    @AfterEach
    void close() { s.stop(); }

    private Packets.Mates mates(Bot q) {
        q.got.clear();
        for (int i = 0; i < 25; i++) {
            s.tick();
            a.pump();
            b.pump();
        }
        return (Packets.Mates) q.got.stream().filter(m -> m instanceof Packets.Mates).reduce((x, y) -> y).orElse(null);
    }

    private static List<String> chat(Bot q) { return q.got.stream().filter(m -> m instanceof Packets.Chat).map(m -> ((Packets.Chat) m).text()).toList(); }

    private void run(Bot q, String text) {
        a.got.clear();
        b.got.clear();
        q.send(new Packets.Say(text));
        s.tick();
        a.pump();
        b.pump();
    }

    @Test
    void t75_cadaUmVeOOutro() {
        b.p.hp = b.p.maxHp / 2;
        Packets.Mates m = mates(a);
        assertArrayEquals(new String[]{"Beto"}, m.names());
        assertEquals(5, m.at().length);
        assertEquals(0, m.at()[0]);
        assertEquals((int) Math.floor(b.p.x), m.at()[1]);
        assertEquals((int) Math.floor(b.p.z), m.at()[3]);
        assertTrue(m.at()[4] >= 50 && m.at()[4] < 70, "vida " + m.at()[4]);
        assertArrayEquals(new String[]{"Ana"}, mates(b).names());
    }

    @Test
    void t75_veDeLongeForaDoAlcanceDosSeres() {
        b.tp(b.p.world, a.p.x + 900, 120, a.p.z);
        b.p.mode = GameMode.CRIATIVO;
        Packets.Mates m = mates(a);
        assertEquals(900, m.at()[1] - Math.floor(a.p.x), 3);
        assertTrue(a.p.world.entities().contains(b.p));
    }

    @ParameterizedTest
    @ValueSource(strings = {"agachado", "espectador", "morto", "regra"})
    void t75_quemSeEscondeSome(String how) {
        assertEquals(1, mates(a).names().length);
        switch (how) {
            case "agachado" -> b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 0, 5));
            case "espectador" -> b.p.mode = GameMode.ESPECTADOR;
            case "morto" -> {
                // passa a protecao de quem acaba de entrar
                mates(a);
                mates(a);
                b.p.invuln = 0;
                b.p.hurt(DamageType.QUEDA, 1000, null, 0);
                assertFalse(b.p.alive());
            }
            default -> s.config.friends = false;
        }
        assertEquals(0, mates(a).names().length, how);
        assertNull(mates(a), "sem novidade, sem mensagem");
    }

    @Test
    void t75_quemSaiSomeDaLista() {
        assertEquals(1, mates(a).names().length);
        b.c.close("saiu");
        assertEquals(0, mates(a).names().length);
        assertNull(mates(a), "sozinho nao recebe nada");
    }

    @Test
    void t75_regraGuardada() throws Exception {
        ServerConfig c = Bot.config(1);
        assertTrue(c.friends);
        c.friends = false;
        c.save(dir.resolve("outro"));
        assertFalse(ServerConfig.load(dir.resolve("outro")).friends);
    }

    @Test
    void t75_mostraLugarATodos() {
        a.got.clear();
        a.send(new Packets.Show(120, 64, -30, "  Mina de cobre "));
        s.tick();
        a.pump();
        b.pump();
        for (Bot q : new Bot[]{a, b}) assertTrue(q.got.contains(new Packets.Shown("Ana", 0, 120, 64, -30, "Mina de cobre")), q.name);
    }

    @ParameterizedTest
    @CsvSource({"0,-1,0,Casa", "0,256,0,Casa", "2147483647,64,0,Casa", "0,64,-2147483648,Casa", "0,64,0,'   '", "0,64,0,umnomegrandedemaisparacaber"})
    void t75_lugarInvalidoNaoPassa(int x, int y, int z, String name) {
        b.got.clear();
        a.send(new Packets.Show(x, y, z, name));
        s.tick();
        b.pump();
        assertTrue(b.got.stream().noneMatch(m -> m instanceof Packets.Shown));
        assertTrue(a.c.open());
    }

    @Test
    void t75_mostrarTemLimite() {
        b.got.clear();
        for (int i = 0; i < 50; i++) a.send(new Packets.Show(i, 64, 0, "Lugar"));
        s.tick();
        b.pump();
        long n = b.got.stream().filter(m -> m instanceof Packets.Shown).count();
        assertTrue(n > 0 && n <= 6, "passaram " + n);
    }

    @Test
    void t75_sussurroSoChegaAoDestino() {
        Bot c = Bot.join(s, "Caio");
        run(a, "/sussurro Beto venha  aqui");
        c.pump();
        assertTrue(chat(b).contains("Ana sussurra: venha  aqui"), chat(b).toString());
        assertTrue(chat(a).contains("Para Beto: venha  aqui"));
        assertTrue(chat(c).stream().noneMatch(t -> t.contains("venha")));
        run(b, "/r ja vou");
        assertTrue(chat(a).contains("Beto sussurra: ja vou"), chat(a).toString());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/sussurro", "/sussurro Beto", "/sussurro Ninguem oi", "/sussurro Ana oi", "/r", "/r oi"})
    void t75_sussurroErradoExplica(String text) {
        run(a, text);
        assertEquals(1, chat(a).size(), chat(a).toString());
        assertTrue(chat(b).isEmpty());
        assertTrue(a.c.open());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/tp NaN 80 0", "/tp 1e300 80 0", "/tp 0 Infinity 0", "/tp 0 80 -40000000"})
    void t75_viagemParaForaDoMundoRecusada(String text) {
        a.p.op = true;
        double x = a.p.x;
        run(a, text);
        assertEquals(x, a.p.x);
        assertTrue(chat(a).get(0).contains("fora do mundo"), chat(a).toString());
    }

    // ---- item 82: comandos

    @ParameterizedTest
    @ValueSource(strings = {"/clima frio", "/hora tarde", "/modo voar", "/tp aqui 80 0", "/dar pedra muitas", "/evento festa", "/xp mil", "/dificuldade alta", "/clima 1.5", "/xp 99999999999"})
    void t82_numeroErradoExplicaEmPortugues(String text) {
        a.p.op = true;
        run(a, text);
        String m = String.join(" ", chat(a)), bad = text.substring(text.lastIndexOf(' ') + 1);
        if (text.startsWith("/tp")) bad = "aqui";
        assertTrue(m.startsWith("Não deu certo: \"" + bad + "\" não é um número"), m);
        assertTrue(chat(b).isEmpty());
    }

    @ParameterizedTest
    @org.junit.jupiter.params.provider.CsvSource({"limpo,0", "sol,0", "Chuva,1", "tempestade,2", "0,0", "1,1", "2,2", "9,2"})
    void t82_climaPorNomeOuNumero(String word, int want) {
        a.p.op = true;
        run(a, "/clima " + word);
        assertEquals(want, s.weather);
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 1, 3})
    void t82_dificuldadeFicaGravada(int n) throws Exception {
        a.p.op = true;
        run(a, "/dificuldade " + n);
        assertEquals(n, s.config.difficulty);
        assertEquals(n, br.vortex.server.ServerConfig.load(((br.vortex.save.SaveStore) s.store).dir).difficulty);
    }
}
