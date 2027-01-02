package br.vortex.client.world;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Timber;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class TreefallTest {
    private static ClientWorld world(int wall) {
        ClientWorld w = new ClientWorld(0);
        for (int cx = -2; cx <= 2; cx++) for (int cz = -2; cz <= 2; cz++) {
            Chunk c = new Chunk(cx, cz);
            for (int i = 0; i < 256; i++) for (int y = 0; y < 60; y++) c.set(i & 15, y, i >> 4, Blocks.PEDRA.id);
            w.addChunk(c);
        }
        for (int y = 60; y < 66; y++) put(w, 0, y, 0, Blocks.TRONCO_IPE);
        for (int x = -2; x <= 2; x++) for (int z = -2; z <= 2; z++) for (int y = 65; y < 68; y++) if (w.block(x, y, z) == Blocks.AR) put(w, x, y, z, Blocks.FOLHA_IPE_ROXO);
        if (wall > 0) for (int y = 60; y < 70; y++) for (int z = -8; z <= 8; z++) put(w, wall, y, z, Blocks.PEDRA);
        return w;
    }

    private static void put(ClientWorld w, int x, int y, int z, Block b) { w.chunk(x >> 4, z >> 4).set(x & 15, y, z & 15, b.id); }

    private static Treefall fall(ClientWorld w, float yaw) { return new Treefall(w, Timber.of(w, 0, 60, 0, Blocks.TRONCO_IPE), 0, 60, 0, yaw); }

    /** O topo deita para onde o jogador olhava. */
    @ParameterizedTest
    @CsvSource({"0,0,1", "90,-1,0", "180,0,-1", "270,1,0", "315,.707,.707"})
    void t68_deitaParaLongeDeQuemCortou(float yaw, double ex, double ez) {
        Treefall t = fall(world(0), yaw);
        double[] up = t.at(.5, 6, .5, 0), flat = t.at(.5, 6, .5, 90);
        assertArrayEquals(new double[]{.5, 66, .5}, up, 1e-6);
        assertEquals(.5 + ex * .5 + ex * 6, flat[0], .01);
        assertEquals(.5 + ez * .5 + ez * 6, flat[2], .01);
        assertEquals(60.5, flat[1], .01);
    }

    @Test
    void t68_caiBateESome() {
        ClientWorld w = world(0);
        Treefall t = fall(w, 270);
        int hit = 0, n = 0;
        double was = 0;
        while (!t.gone() && n++ < 300) {
            if (t.tick(w)) hit++;
            assertTrue(t.lean >= was, "nunca volta");
            was = t.lean;
        }
        assertEquals(1, hit);
        assertTrue(t.lean > 70 && t.lean <= 96, "angulo " + t.lean);
        assertTrue(n > 18 && n < 70, "ticks " + n);
    }

    @Test
    void t68_paredeSeguraNoMeio() {
        ClientWorld w = world(4);
        Treefall t = fall(w, 270);
        for (int i = 0; i < 200 && t.down < 0; i++) t.tick(w);
        assertTrue(t.lean > 22 && t.lean < 65, "encostou na parede com " + t.lean);
    }

    @Test
    void t68_soAsFacesDeFora() {
        Treefall t = fall(world(0), 0);
        int faces = t.parts.stream().mapToInt(p -> Integer.bitCount(p.faces())).sum();
        // quatro toros a mostra e a base do primeiro; copa por cima, por baixo (menos o tronco) e em volta
        assertEquals(4 * 4 + 1 + 25 + 24 + 4 * 15, faces);
        assertEquals(6, t.tall);
    }

    @Test
    void t68_encolheSoDepoisDoBaque() {
        ClientWorld w = world(0);
        Treefall t = fall(w, 0);
        assertEquals(1, t.size(.5));
        while (t.down < 0) t.tick(w);
        assertEquals(1, t.size(0));
        for (int i = 0; i < 9; i++) t.tick(w);
        assertEquals(0, t.size(0));
        assertTrue(t.gone());
    }
}
