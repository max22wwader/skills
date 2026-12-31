package br.vortex.client.ui;

import static org.junit.jupiter.api.Assertions.*;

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
}
