package br.vortex.client.ui;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 97: o nome da regiao no mapa grande nao cobre a seta de quem joga. */
class RegionNameTest {
    /** Em toda altura da seta, inclusive colada nas bordas, e com o nome em qualquer altura. */
    @ParameterizedTest(name = "{displayName} seta em {0}")
    @ValueSource(floats = {0, 6, 20, 24, 40, 90, 150, 240, 270, 285, 294, 300})
    void t97_nomeNaoCobreASeta(float hy) {
        for (float y = 4; y <= 284; y++) for (float x = 0; x <= 200; x += 10) {
            float ty = MapScreen.clear(x, y, 40, 100, hy, 300);
            assertTrue(Math.abs(x - 100) >= 46 || ty >= hy + 6 || ty + 12 <= hy - 6, "cobre em " + x + " " + y + " -> " + ty);
            assertTrue(ty >= 0 && ty <= 288, "sai do mapa em " + y + " -> " + ty);
            if (Math.abs(x - 100) >= 46) assertEquals(y, ty, "longe da seta fica onde estava");
        }
    }

    /** Marcos em volta da seta, com nome curto e comprido: o nome da regiao acha lugar livre. */
    @ParameterizedTest(name = "{displayName} marco em {0}")
    @ValueSource(floats = {40, 90, 118, 140, 150, 163, 190, 250})
    void t97_nomeNaoCobreOMarco(float my) {
        for (float w : new float[]{5, 30, 80}) for (float y = 4; y <= 284; y++) {
            List<float[]> busy = List.of(new float[]{94, 144, 106, 156}, new float[]{100 - w, my - 5, 100 + w, my + 14});
            float ty = MapScreen.dodge(100, y, 40, busy, 300);
            for (float[] b : busy) assertTrue(ty + 12 <= b[1] || ty >= b[3], "cobre em " + y + " -> " + ty);
            assertTrue(ty >= 4 && ty <= 284 && Math.abs(ty - y) <= 48);
        }
    }

    @Test
    void t97_semLugarOuSemMarcoFicaOndeEstava() {
        assertEquals(50, MapScreen.dodge(100, 50, 40, List.of(new float[]{0, 0, 200, 300}), 300));
        assertEquals(50, MapScreen.dodge(100, 50, 40, List.of(new float[]{150, 40, 200, 70}), 300));
        assertEquals(50, MapScreen.dodge(100, 50, 40, List.of(), 300));
    }
}
