package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.net.TcpConnection;
import br.vortex.server.GameServer;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** O motivo da despedida chega a quem sai, mesmo com fila cheia e com o outro lado ainda mandando mensagens. */
class GoodbyeTest {
    @ParameterizedTest(name = "{displayName} fila {0}")
    @ValueSource(ints = {0, 1, 5, 20, 50, 100, 200, 400, 800, 1600})
    void t32_oMotivoDaDespedidaSempreChega(int queued) throws Exception {
        int lost = 0;
        for (int i = 0; i < 20; i++)
            try (ServerSocket l = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
                TcpConnection a = TcpConnection.connect("127.0.0.1", l.getLocalPort()), b = new TcpConnection(l.accept());
                byte[] big = new byte[8000];
                Thread t = Thread.ofVirtual().start(() -> {
                    while (a.open()) {
                        a.send(new Packets.Pong(1));
                        Thread.onSpinWait();
                        java.util.concurrent.locks.LockSupport.parkNanos(200_000);
                    }
                });
                Thread.sleep(5);
                for (int k = 0; k < queued; k++) b.send(new Packets.ChunkData(0, k, 0, big));
                b.send(new Packets.Kick("Até logo."));
                b.close("Até logo.");
                boolean got = false;
                int chunks = 0;
                long end = System.nanoTime() + 5_000_000_000L;
                while (!got && System.nanoTime() < end) {
                    boolean over = !a.open();
                    for (Packet p; (p = a.poll()) != null; ) {
                        if (p instanceof Packets.ChunkData) chunks++;
                        got |= p instanceof Packets.Kick;
                    }
                    if (over) break;
                    Thread.sleep(1);
                }
                a.close("fim");
                t.join();
                if (!got || chunks != queued) lost++;
            }
        assertEquals(0, lost, "despedidas perdidas em 20");
    }

    private static Bot enter(GameServer s, int port) throws Exception {
        Bot b = new Bot(s, "Beto", TcpConnection.connect("127.0.0.1", port));
        b.hello("chave-Beto");
        for (int i = 0; i < 1500 && b.last(Packets.Welcome.class) == null; i++) {
            b.pump();
            Thread.sleep(10);
        }
        assertNotNull(b.last(Packets.Welcome.class), "entrar");
        return b;
    }

    /** Joga sem parar ate a conexao cair e devolve o motivo recebido. */
    private static String farewell(Bot b) throws Exception {
        for (int i = 0; i < 10_000 && b.c.open(); i++) {
            b.send(new Packets.Swing());
            b.pump();
            Thread.sleep(1);
        }
        b.pump();
        var k = b.last(Packets.Kick.class);
        return k == null ? null : k.reason();
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(strings = {"/expulsar Beto", "/banir Beto", "fim", "outro"})
    void t32_quemJogaFicaSabendoPorQueSaiu(String how, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        s.config.difficulty = 0;
        s.start();
        int port = s.openLan(0);
        Bot b = enter(s, port), again = null;
        switch (how) {
            case "fim" -> s.stop();
            case "outro" -> again = enter(s, port);
            default -> {
                Bot a = new Bot(s, "Ana", TcpConnection.connect("127.0.0.1", port));
                a.hello("chave-Ana");
                for (int i = 0; i < 1500 && a.last(Packets.Welcome.class) == null; i++) {
                    a.pump();
                    Thread.sleep(10);
                }
                var ready = new java.util.concurrent.CompletableFuture<Void>();
                s.run(() -> {
                    s.player("Ana").op = true;
                    ready.complete(null);
                });
                ready.get(20, java.util.concurrent.TimeUnit.SECONDS);
                a.send(new Packets.Say(how));
            }
        }
        String why = farewell(b);
        assertNotNull(why, "sem motivo; a conexao disse " + b.c.reason());
        assertTrue(why.contains(how.equals("fim") ? "encerrou" : how.equals("outro") ? "outro lugar" : how.startsWith("/b") ? "banido" : "expulso"), why);
        if (again != null) for (int i = 0; i < 50; i++) {
            again.pump();
            assertTrue(again.c.open(), "quem chegou por ultimo fica");
            Thread.sleep(5);
        }
        s.stop();
    }
}
