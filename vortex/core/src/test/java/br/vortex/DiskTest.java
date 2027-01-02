package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 83: o disco recusa por um tempo e nada se perde. */
class DiskTest {
    private static Tag tag(int v) { return new Tag().put("v", v); }

    /** Uma pasta no lugar do temporario faz a gravacao falhar em qualquer sistema. */
    private static Path block(Path d, String name) throws IOException { return Files.createDirectories(d.resolve(name + ".tmp")); }

    private static int onDisk(Path d, String name) throws IOException {
        try (SaveStore s = new SaveStore(d)) {
            Tag t = s.read(name);
            assertEquals(0, s.lost() + s.recovered());
            return t == null ? -1 : t.i("v", -1);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"mundo.dat", "dim0/estado.dat", "dim0/c.3.-7.vxc", "jogadores/ana.dat"})
    void t83_recusadoVaiComAProximaGravacao(String name, @TempDir Path d) throws Exception {
        SaveStore s = new SaveStore(d);
        s.writeLater(name, tag(1));
        s.flush();
        Path wall = block(d, name);
        s.writeLater(name, tag(2));
        assertThrows(IOException.class, s::flush);
        assertEquals(2, s.read(name).i("v", 0), "na memoria vale o novo");
        Files.delete(wall);
        s.writeLater("outro.dat", tag(9));
        s.close();
        assertEquals(2, onDisk(d, name));
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 3, 40})
    void t83_recusadosVaoAoSair(int n, @TempDir Path d) throws Exception {
        SaveStore s = new SaveStore(d);
        for (int i = 0; i < n; i++) block(d, "dim0/c." + i + ".0.vxc");
        for (int i = 0; i < n; i++) s.writeLater("dim0/c." + i + ".0.vxc", tag(i));
        assertThrows(IOException.class, s::flush);
        for (int i = 0; i < n; i++) Files.delete(d.resolve("dim0/c." + i + ".0.vxc.tmp"));
        s.close();
        for (int i = 0; i < n; i++) assertEquals(i, onDisk(d, "dim0/c." + i + ".0.vxc"));
    }

    @ParameterizedTest
    @ValueSource(ints = {2, 5})
    void t83_valeAUltimaVersaoRecusada(int n, @TempDir Path d) throws Exception {
        SaveStore s = new SaveStore(d);
        Path wall = block(d, "mundo.dat");
        for (int i = 1; i <= n; i++) s.writeLater("mundo.dat", tag(i));
        assertThrows(IOException.class, s::flush);
        Files.delete(wall);
        s.flush();
        assertNull(s.takeFailure(), "resolvido, nao avisa mais");
        s.close();
        assertEquals(n, onDisk(d, "mundo.dat"));
    }

    @ParameterizedTest
    @ValueSource(ints = {60, 120, 200})
    void t83_leituraPresaPorUmInstanteNaoEDano(int ms, @TempDir Path d) throws Exception {
        try (SaveStore s = new SaveStore(d)) {
            s.write("mundo.dat", tag(1));
            s.write("mundo.dat", tag(2));
        }
        Path f = d.resolve("mundo.dat"), away = d.resolve("guardado");
        Files.move(f, away);
        Files.createDirectory(f);
        Thread t = new Thread(() -> {
            try {
                Thread.sleep(ms);
                Files.delete(f);
                Files.move(away, f);
            } catch (IOException | InterruptedException e) {
                throw new IllegalStateException(e);
            }
        });
        try (SaveStore s = new SaveStore(d)) {
            t.start();
            Tag r = s.read("mundo.dat");
            assertEquals(2, r.i("v", 0), "a versao nova, nao a copia anterior");
            assertEquals(0, s.recovered());
        }
        t.join();
        assertFalse(Files.exists(d.resolve("mundo.dat.corrompido")));
    }
}
