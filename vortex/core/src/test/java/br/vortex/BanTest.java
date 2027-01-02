package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packets;
import br.vortex.net.TcpConnection;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import java.nio.file.Path;
import java.util.List;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Quem manda no mundo aberto na rede: o anfitriao joga aqui mesmo, os outros chegam por TCP. */
class BanTest {
    @TempDir
    Path dir;
    GameServer s;
    int port;
    Bot host, guest;

    @BeforeEach
    void open() throws Exception {
        s = Bot.server(dir);
        port = s.openLan(0);
        host = Bot.join(s, "Ana");
        guest = enter("Beto");
        assertNotNull(guest.p);
    }

    @AfterEach
    void close() { s.stop(); }

    private void until(BooleanSupplier c, Bot b) throws Exception {
        long end = System.nanoTime() + 10_000_000_000L;
        while (!c.getAsBoolean() && System.nanoTime() < end) {
            s.tick();
            host.pump();
            b.pump();
            Thread.sleep(3);
        }
        assertTrue(c.getAsBoolean(), "esgotou o tempo");
    }

    /** Volta com p nulo se foi recusado. */
    private Bot enter(String name) throws Exception {
        Bot b = new Bot(s, name, TcpConnection.connect("127.0.0.1", port));
        b.hello("chave-" + name);
        until(() -> b.last(Packets.Welcome.class) != null || b.last(Packets.Kick.class) != null, b);
        b.p = s.player(name);
        return b;
    }

    /** Ultima linha que nao seja aviso de chegada ou saida. */
    private static String answer(Bot q) {
        return q.got.stream().filter(m -> m instanceof Packets.Chat c && !c.text().endsWith(" saiu.") && !c.text().endsWith(" entrou no mundo.")).map(m -> ((Packets.Chat) m).text()).reduce((x, y) -> y).orElse(null);
    }

    private String run(Bot q, String text) throws Exception {
        host.got.clear();
        guest.got.clear();
        q.send(new Packets.Say(text));
        until(() -> answer(q) != null, guest);
        return answer(q);
    }

    @Test
    void t88_soQuemAbriuEOperador() {
        assertTrue(host.p.local && host.p.op);
        assertFalse(guest.p.local || guest.p.op);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/expulsar Ana", "/banir ana", "/op ANA"})
    void t88_convidadoOperadorNaoTiraOAnfitriao(String order) throws Exception {
        assertEquals("Beto agora é operador.", run(host, "/op Beto"));
        assertEquals("Não deu certo: Ana abriu este mundo", run(guest, order));
        assertNotNull(s.player("Ana"));
        assertTrue(host.p.op && s.config.banned.isEmpty());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/expulsar Beto", "/banir Beto", "/perdoar Beto", "/banidos"})
    void t88_convidadoComumNaoManda(String order) throws Exception {
        assertEquals("Só operadores podem usar esse comando.", run(guest, order));
        assertNotNull(s.player("Beto"));
    }

    @Test
    void t88_banidoSoVoltaPerdoado() throws Exception {
        run(host, "/op Beto");
        assertEquals("Beto não entra mais neste mundo. Para desfazer: /perdoar Beto", run(host, "/banir Beto"));
        until(() -> s.player("Beto") == null, guest);
        ServerConfig c = ServerConfig.load(dir);
        assertTrue(c.banned.contains("beto") && !c.ops.contains("beto"));
        assertEquals("Banidos: beto", run(host, "/banidos"));
        Bot no = enter("Beto");
        assertNull(no.p);
        assertEquals("Você foi banido deste mundo.", no.last(Packets.Kick.class).reason());
        assertEquals("beto já pode voltar.", run(host, "/perdoar beto"));
        assertTrue(ServerConfig.load(dir).banned.isEmpty());
        assertNotNull(enter("Beto").p);
        assertEquals("Ninguém foi banido.", run(host, "/banidos"));
    }

    @Test
    void t88_baneQuemJaSaiu() throws Exception {
        guest.c.close("tchau");
        until(() -> s.player("Beto") == null, guest);
        s.saveAll();
        assertTrue(run(host, "/banir Beto").startsWith("Beto não entra mais"));
        assertNull(enter("Beto").p);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/banir Ninguem", "/banir ../regras", "/banir Ana", "/perdoar Beto", "/banir"})
    void t88_ordemSemSentidoExplica(String order) throws Exception {
        String m = run(host, order);
        assertTrue(m.startsWith("Não deu certo: ") || m.startsWith("Falta informação"), m);
        assertEquals(List.of(), List.copyOf(s.config.banned));
    }

    /** Mundo em que uma versao antiga deixou banir o dono: ele volta a entrar. */
    @Test
    void t88_donoBanidoPorVersaoAntigaEntra() throws Exception {
        host.c.close("tchau");
        until(() -> s.player("Ana") == null, guest);
        s.config.banned.add("ana");
        host = Bot.join(s, "Ana");
        assertNotNull(host.p);
    }
}
