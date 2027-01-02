package br.vortex.client.render;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.world.ClientWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Fruit;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** Fora da vizinhanca do jogador a secao guarda so a fruta simples, e o resto dela nao muda. */
class DetailTest {
    private static final Textures TEX = new Textures();

    static List<Block> kinds() {
        List<Block> l = new ArrayList<>(List.of(Blocks.FOGUEIRA, Blocks.FOGUEIRA_APAGADA, Blocks.SACO_DORMIR));
        for (Block b : Blocks.all()) if (Fruit.is(b)) l.add(b);
        return l;
    }

    @ParameterizedTest
    @MethodSource("kinds")
    void t66_longeGuardaSoAPecaSimples(Block b) {
        ClientWorld w = new ClientWorld(0);
        for (int x = -1; x <= 1; x++) for (int z = -1; z <= 1; z++) {
            Chunk c = new Chunk(x, z);
            c.set(0, 95, 0, Blocks.PEDRA.id);
            for (int s = 0; s < 4; s++) c.set(3 + s * 3, 84, 5, Blocks.state(b, Fruit.is(b) ? s : 0));
            c.set(8, 90, 8, Blocks.FOLHA_MATA.id);
            w.addChunk(c);
        }
        Mesher all = new Mesher(TEX), lean = new Mesher(TEX);
        lean.fine = false;
        assertTrue(all.build(w, 0, 5, 0));
        assertTrue(lean.build(w, 0, 5, 0));
        assertTrue(all.near.n > all.far.n && all.far.n > 0, b.key);
        assertEquals(0, lean.near.n);
        assertArrayEquals(all.far.copy(), lean.far.copy());
        assertArrayEquals(all.solid.copy(), lean.solid.copy());
        assertArrayEquals(all.cut.copy(), lean.cut.copy());
        assertEquals(all.join().length - all.near.n, lean.join().length);
    }
}
