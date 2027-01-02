package br.vortex.client.world;

import static org.junit.jupiter.api.Assertions.assertEquals;

import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Quem cai num poco com borda de um bloco sai nadando contra ela; parede de dois continua sendo parede. */
class WellTest {
    @ParameterizedTest
    @CsvSource({"0,1", "0,3", "0,5", "1,1", "1,2", "1,3", "1,5", "2,1", "2,3", "2,5", "3,1", "3,3"})
    void t106_jogadorSaiDoPoco(int rim, int width) {
        World w = new World(0);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) w.addChunk(new Chunk(i, j));
        int a = -(width / 2), b = a + width - 1;
        for (int x = -9; x <= 9; x++) for (int z = -9; z <= 9; z++) {
            boolean in = x >= a && x <= b && z >= a && z <= b, edge = !in && x >= a - 1 && x <= b + 1 && z >= a - 1 && z <= b + 1;
            for (int y = 50; y < 60; y++) w.set(x, y, z, in && y > 55 ? Blocks.AGUA : Blocks.PEDRA);
            if (edge) for (int h = 0; h < rim; h++) w.set(x, 60 + h, z, Blocks.PEDRA);
        }
        for (int yaw = 0; yaw < 360; yaw += 30) {
            PlayerController c = new PlayerController();
            c.place(.5, 57, .5, yaw, 0);
            boolean out = false;
            for (int t = 0; t < 120 && !out; t++) {
                c.tick(w, 0, 1, true, false, false, false, false, true, false);
                out = c.x < a - 1 || c.x > b + 2 || c.z < a - 1 || c.z > b + 2;
            }
            assertEquals(rim < 2, out, "giro " + yaw + " y " + c.y);
        }
    }
}
