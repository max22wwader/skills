package br.vortex.client.render;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class HollowTest {
    private static Chunk rock() {
        Chunk c = new Chunk(0, 0);
        for (int i = 0; i < 4096; i++) c.set(i & 15, i >> 8, i >> 4 & 15, Blocks.PEDRA.id);
        return c;
    }

    @Test
    void t66_vazioCheioEAcima() {
        Hollow h = new Hollow();
        assertEquals(Hollow.ALL, h.of(new Chunk(0, 0), 0));
        assertEquals(0, h.of(rock(), 0));
        assertEquals(Hollow.ALL, h.of(rock(), 9), "acima do topo do chunk e ceu");
    }

    @Test
    void t66_tunelLigaSoAsPontas() {
        Chunk c = rock();
        for (int x = 0; x < 16; x++) c.set(x, 7, 7, 0);
        Hollow h = new Hollow();
        assertEquals(Hollow.pair(0, 1), h.of(c, 0));
        c.set(9, 7, 7, Blocks.PEDRA.id);
        assertEquals(0, h.of(c, 0), "tapado, nada se liga");
        c.set(9, 7, 7, Blocks.VIDRO.id);
        assertEquals(Hollow.pair(0, 1), h.of(c, 0), "vidro deixa ver");
        for (int y = 0; y < 8; y++) c.set(7, y, 7, 0);
        assertEquals(Hollow.pair(0, 1) | Hollow.pair(0, 3) | Hollow.pair(1, 3), h.of(c, 0));
    }

    /** Dois lados so podem faltar na lista se nenhum caminho aberto os une: confere com uma busca escrita de outro jeito. */
    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10})
    void t66_igualABuscaPorOndas(long seed) {
        Random r = new Random(seed);
        Chunk c = new Chunk(0, 0);
        double full = .35 + r.nextDouble() * .4;
        for (int i = 0; i < 4096; i++) if (r.nextDouble() < full) c.set(i & 15, i >> 8, i >> 4 & 15, Blocks.PEDRA.id);
        int want = 0;
        for (int f = 0; f < 6; f++) {
            boolean[][][] on = new boolean[16][16][16];
            for (int i = 0; i < 4096; i++) {
                int x = i & 15, y = i >> 8, z = i >> 4 & 15;
                on[x][y][z] = c.get(x, y, z) == 0 && side(x, y, z, f);
            }
            for (boolean more = true; more;) {
                more = false;
                for (int i = 0; i < 4096; i++) {
                    int x = i & 15, y = i >> 8, z = i >> 4 & 15;
                    if (on[x][y][z] || c.get(x, y, z) != 0) continue;
                    if (x > 0 && on[x - 1][y][z] || x < 15 && on[x + 1][y][z] || y > 0 && on[x][y - 1][z] || y < 15 && on[x][y + 1][z] || z > 0 && on[x][y][z - 1] || z < 15 && on[x][y][z + 1]) more = on[x][y][z] = true;
                }
            }
            for (int g = 0; g < f; g++) for (int i = 0; i < 4096; i++) if (on[i & 15][i >> 8][i >> 4 & 15] && side(i & 15, i >> 8, i >> 4 & 15, g)) want |= Hollow.pair(f, g);
        }
        assertEquals(want, new Hollow().of(c, 0));
    }

    private static boolean side(int x, int y, int z, int f) {
        return switch (f) { case 0 -> x == 15; case 1 -> x == 0; case 2 -> y == 15; case 3 -> y == 0; case 4 -> z == 15; default -> z == 0; };
    }
}
