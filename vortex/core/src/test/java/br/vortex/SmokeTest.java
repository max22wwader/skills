package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packets;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class SmokeTest {
    @Test
    void sobeEntraERecebeMundo(@TempDir Path d) throws Exception {
        var s = Bot.server(d);
        Bot b = Bot.join(s, "Ana");
        assertNotNull(b.p);
        for (int i = 0; i < 2000 && b.count(Packets.ChunkData.class) < 25; i++) {
            b.tick(1);
            Thread.sleep(5);
        }
        assertTrue(b.count(Packets.ChunkData.class) >= 25, "chunks " + b.count(Packets.ChunkData.class));
        System.out.printf("mspt %.2f spawn %s bioma %s seres %d%n", s.mspt(), java.util.Arrays.toString(s.spawnPoint()), b.p.world.biome(b.bx(), b.bz()), b.p.world.entities().size());
        s.stop();
    }
}
