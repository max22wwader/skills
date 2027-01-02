package br.vortex.client.render;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.util.Arrays;
import org.junit.jupiter.api.Test;

/** Saco de dormir e fogueira tem peca, desenho e icone proprios. */
class CampTest {
    private static final Textures TEX = new Textures();

    @Test
    void t61_acampamentoCabeNoBlocoEPisaNoChao() {
        for (Block b : new Block[]{Blocks.SACO_DORMIR, Blocks.FOGUEIRA, Blocks.FOGUEIRA_APAGADA}) for (int fine = 0; fine < 2; fine++) {
            assertTrue(Solids.camp(b));
            Clay.Solid s = Solids.camp(b.key, fine);
            assertTrue(s.x0 >= -.5 && s.x1 <= .5 && s.z0 >= -.5 && s.z1 <= .5 && s.y1 < .5, b.key + " " + s.x0 + " " + s.x1 + " " + s.z0 + " " + s.z1 + " " + s.y1);
            assertTrue(s.y0 > -.08 && s.y0 < .01 && s.y1 - s.y0 > .1, b.key + " " + s.y0);
        }
        assertFalse(Solids.camp(Blocks.REDE));
    }

    @Test
    void t61_deLongeOAcampamentoPesaMenos() {
        for (String k : new String[]{"saco_dormir", "fogueira", "fogueira_apagada", "brasa"}) assertTrue(Solids.camp(k, 0).quads() * 2 < Solids.camp(k, 1).quads(), k + " " + Solids.camp(k, 0).quads() + " " + Solids.camp(k, 1).quads());
    }

    @Test
    void t61_acampamentoNaoUsaMaisDesenhoEmprestado() {
        int bag = TEX.block[Blocks.SACO_DORMIR.id * 3], dead = TEX.block[Blocks.FOGUEIRA_APAGADA.id * 3];
        assertEquals(TEX.get("saco_dormir"), bag);
        assertEquals(TEX.get("fogueira_apagada"), dead);
        assertFalse(Arrays.equals(TEX.layers.get(bag), TEX.layers.get(TEX.get("rede"))));
        assertFalse(Arrays.equals(TEX.layers.get(dead), TEX.layers.get(TEX.get("tronco_ipe"))));
        assertFalse(Arrays.equals(Solids.icon("fogueira"), Solids.icon("fogueira_apagada")));
    }

    /** Laranja vivo so existe onde ha fogo. */
    private static int hot(Clay.Solid s) {
        int n = 0;
        for (int c : s.color) if ((c & 255) > 190 && (c >> 16 & 255) < 90) n++;
        return n;
    }

    @Test
    void t61_fogueiraApagadaNaoTemBrasa() {
        assertEquals(0, hot(Solids.camp("fogueira_apagada", 1)));
        assertEquals(0, hot(Solids.of("fogueira_apagada", 1)));
        assertTrue(hot(Solids.of("fogueira", 1)) > 20 && hot(Solids.camp("brasa", 1)) > 20);
        assertFalse(Blocks.FOGUEIRA_APAGADA.isLight());
        assertTrue(Blocks.FOGUEIRA.isLight());
    }
}
