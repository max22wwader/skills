package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packets;
import br.vortex.net.TcpConnection;
import br.vortex.server.GameServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Rede lenta: o mundo chega aos poucos, mas o que o jogador faz nao espera atras dele. */
class SlowTest {
    /** Cano entre cliente e servidor com vazao limitada na descida, em bytes por segundo. */
    private static final class Pipe implements AutoCloseable {
        final ServerSocket door = new ServerSocket();
        final int rate, to;

        Pipe(int to, int rate) throws IOException {
            this.to = to;
            this.rate = rate;
            door.setReceiveBufferSize(8192);
            door.bind(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0));
            Thread.ofVirtual().start(() -> {
                try {
                    while (true) {
                        Socket a = door.accept(), b = new Socket();
                        a.setTcpNoDelay(true);
                        a.setSendBufferSize(8192);
                        b.setTcpNoDelay(true);
                        b.setReceiveBufferSize(8192);
                        b.connect(new InetSocketAddress(InetAddress.getLoopbackAddress(), to));
                        copy(a, b, 0);
                        copy(b, a, rate);
                    }
                } catch (IOException e) {
                    // fim do teste
                }
            });
        }

        static void copy(Socket a, Socket b, int rate) {
            Thread.ofVirtual().start(() -> {
                byte[] k = new byte[rate > 0 ? rate / 100 : 8192];
                try (a; b) {
                    long due = System.nanoTime();
                    for (int n; (n = a.getInputStream().read(k)) >= 0; ) {
                        b.getOutputStream().write(k, 0, n);
                        if (rate == 0) continue;
                        due = Math.max(due, System.nanoTime() - 20_000_000) + n * 1_000_000_000L / rate;
                        long w = due - System.nanoTime();
                        if (w > 0) Thread.sleep(w / 1_000_000, (int) (w % 1_000_000));
                    }
                } catch (IOException | InterruptedException e) {
                    // um lado saiu
                }
            });
        }

        @Override
        public void close() throws IOException { door.close(); }
    }

    private static Bot call(GameServer s, int port) throws Exception {
        Bot b = new Bot(s, "Ana", TcpConnection.connect("127.0.0.1", port));
        b.hello("chave-lenta");
        return b;
    }

    private static GameServer host(Path d) throws Exception {
        GameServer s = Bot.server(d);
        s.config.difficulty = 0;
        s.config.viewDistance = 8;
        s.start();
        return s;
    }

    @ParameterizedTest(name = "{displayName} {0} KB/s")
    @ValueSource(ints = {50, 100, 1000})
    void t28_oMundoNaoEntopeARedeLenta(int kb, @TempDir Path d) throws Exception {
        GameServer s = host(d);
        try (Pipe pipe = new Pipe(s.openLan(0), kb * 1000)) {
            Bot b = new Bot(s, "Ana", TcpConnection.connect("127.0.0.1", pipe.door.getLocalPort()));
            b.id = br.vortex.net.Identity.create();
            b.send(new Packets.Hello(Packets.PROTOCOL, "Ana", b.id.open(), 8));
            int behind = 0;
            for (long end = System.nanoTime() + 40_000_000_000L; System.nanoTime() < end && b.count(Packets.ChunkData.class) < 225; Thread.sleep(2)) {
                b.pump();
                var p = s.player("Ana");
                if (p != null) behind = Math.max(behind, p.conn.behind());
            }
            assertEquals(225, b.count(Packets.ChunkData.class), "o mundo inteiro chega");
            assertTrue(behind < 90, "fila de " + behind);
            assertTrue(b.c.open());
        }
        s.stop();
    }

    /** A conexao cai em qualquer ponto da entrada: ninguem fica preso la dentro e a proxima tentativa entra. */
    @ParameterizedTest(name = "{displayName} ate {0} ms")
    @ValueSource(ints = {1, 5, 20, 60, 200})
    void t28_quedaNoMeioDaEntrada(int most, @TempDir Path d) throws Exception {
        GameServer s = host(d);
        int port = s.openLan(0);
        var r = new java.util.Random(most);
        for (int i = 0; i < 25; i++) {
            Bot b = call(s, port);
            long end = System.nanoTime() + r.nextInt(most * 1_000_000);
            while (System.nanoTime() < end) {
                b.pump();
                Thread.sleep(0, 200_000);
            }
            b.c.close("queda");
        }
        for (int i = 0; i < 500 && !s.players().isEmpty(); i++) Thread.sleep(10);
        assertTrue(s.players().isEmpty(), "ficou alguem preso");
        Bot b = call(s, port);
        for (int i = 0; i < 1500 && b.count(Packets.ChunkData.class) < 30; i++) {
            b.pump();
            Thread.sleep(10);
        }
        assertTrue(b.count(Packets.ChunkData.class) >= 30 && b.c.open(), "entrar depois das quedas: " + b.c.reason());
        assertEquals(1, s.players().size());
        s.stop();
    }
}
