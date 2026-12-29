package br.vortex.dedicated;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.net.TcpConnection;
import br.vortex.server.ServerConfig;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.RepetitionInfo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Item 40: o programa de servidor em processo separado, como o usuario o executa. */
class DedicatedTest {
    private static Process launch(Path dir) throws Exception {
        return new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(), "-Dstdout.encoding=UTF-8", "-Xmx512m", "-cp", System.getProperty("java.class.path").replace(File.pathSeparator + File.pathSeparator, File.pathSeparator),
            DedicatedServer.class.getName(), dir.toString(), "0").redirectErrorStream(true).start();
    }

    private static int port(BufferedReader r) throws Exception {
        StringBuilder all = new StringBuilder();
        for (String l; (l = r.readLine()) != null; ) {
            if (l.startsWith("Vortex: ")) return Integer.parseInt(l.replaceAll(".* na porta (\\d+).*", "$1"));
            all.append(l).append('\n');
        }
        throw new AssertionError("o servidor nao anunciou a porta:\n" + all);
    }

    private static <T extends Packet> T await(TcpConnection c, Class<T> k) throws Exception {
        long end = System.nanoTime() + 20_000_000_000L;
        while (System.nanoTime() < end) {
            Packet p = c.poll();
            if (k.isInstance(p)) return k.cast(p);
            if (p == null) Thread.sleep(5);
        }
        throw new AssertionError("sem resposta " + k.getSimpleName());
    }

    @RepeatedTest(value = 5, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t40_programaSobeRecebeEFecha(RepetitionInfo r, @TempDir Path d) throws Exception {
        ServerConfig q = new ServerConfig();
        q.seed = r.getCurrentRepetition();
        q.name = "Vila " + q.seed;
        Files.createDirectories(d);
        q.save(d);
        Process p = launch(d);
        try (BufferedReader out = p.inputReader(StandardCharsets.UTF_8); BufferedWriter in = p.outputWriter(StandardCharsets.UTF_8)) {
            TcpConnection c = TcpConnection.connect("127.0.0.1", port(out));
            c.send(new Packets.Hello(Packets.PROTOCOL, "Ana", "k", 3));
            assertEquals("Vila " + q.seed, await(c, Packets.Welcome.class).world());
            assertNotNull(await(c, Packets.ChunkData.class));
            in.write("lista\n");
            in.flush();
            String l = out.readLine();
            while (l != null && !l.startsWith("[Ana]")) l = out.readLine();
            assertNotNull(l, "lista sem Ana");
            in.write(r.getCurrentRepetition() % 2 == 0 ? "salvar\nparar\n" : "parar\n");
            in.flush();
            assertTrue(p.waitFor(20, TimeUnit.SECONDS), "nao fechou");
            assertEquals(0, p.exitValue());
        } finally {
            p.destroyForcibly();
        }
        assertEquals(q.seed, ServerConfig.load(d).seed);
    }

    /** Queda de energia: o processo some sem aviso e o mundo reabre em seguida. */
    @RepeatedTest(value = 4, name = "{displayName} {currentRepetition}/{totalRepetitions}")
    void t38_t40_encerradoAForcaReabre(@TempDir Path d) throws Exception {
        Process p = launch(d);
        try (BufferedReader out = p.inputReader(StandardCharsets.UTF_8)) {
            TcpConnection c = TcpConnection.connect("127.0.0.1", port(out));
            c.send(new Packets.Hello(Packets.PROTOCOL, "Ana", "k", 3));
            await(c, Packets.Teleport.class);
            Thread.sleep(300);
        } finally {
            p.destroyForcibly();
        }
        assertTrue(p.waitFor(20, TimeUnit.SECONDS));
        Process q = launch(d);
        try (BufferedReader out = q.inputReader(StandardCharsets.UTF_8)) {
            TcpConnection c = TcpConnection.connect("127.0.0.1", port(out));
            c.send(new Packets.Hello(Packets.PROTOCOL, "Ana", "outra-chave", 3));
            assertFalse(await(c, Packets.Kick.class).reason().isBlank(), "o nome de Ana ja estava reservado");
        } finally {
            q.destroyForcibly();
        }
    }

    @Test
    void t40_sinalDoSistemaSalvaOMundo(@TempDir Path d) throws Exception {
        Process p = launch(d);
        try (BufferedReader out = p.inputReader(StandardCharsets.UTF_8)) {
            int port = port(out);
            p.getOutputStream().close();
            TcpConnection c = TcpConnection.connect("127.0.0.1", port);
            c.send(new Packets.Hello(Packets.PROTOCOL, "Ana", "k", 3));
            await(c, Packets.Teleport.class);
            Thread.sleep(300);
            p.destroy();
            assertTrue(p.waitFor(20, TimeUnit.SECONDS));
        } finally {
            p.destroyForcibly();
        }
        // a segunda subida encontra o jogador e o mundo
        Process q = launch(d);
        try (BufferedReader out = q.inputReader(StandardCharsets.UTF_8)) {
            TcpConnection c = TcpConnection.connect("127.0.0.1", port(out));
            c.send(new Packets.Hello(Packets.PROTOCOL, "Ana", "outra-chave", 3));
            assertFalse(await(c, Packets.Kick.class).reason().isBlank(), "a chave de Ana precisa ter sido gravada");
        } finally {
            q.destroyForcibly();
        }
    }
}
