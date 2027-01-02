package br.vortex.client.render;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Item 42: os mapas de material derivados das texturas, sem abrir janela. */
class MaterialsTest {
    private static final Textures TEX = new Textures();
    private static final List<int[]> MAT = TEX.materials();

    private static double rough(String k) {
        double s = 0;
        for (int c : MAT.get(TEX.get(k))) s += (c & 127) / 127.0;
        return s / 1024;
    }

    private static long metal(String k) { return java.util.Arrays.stream(MAT.get(TEX.get(k))).filter(c -> (c & 128) != 0).count(); }

    @Test
    void t42_todaCamadaTemMaterial() {
        assertEquals(TEX.layers.size(), MAT.size());
        for (int[] m : MAT) assertEquals(1024, m.length);
    }

    @Test
    void t42_normaisSaoUnitarias() {
        for (int[] m : MAT)
            for (int c : m) {
                double x = (c >> 16 & 255) / 127.5 - 1, y = (c >> 8 & 255) / 127.5 - 1;
                assertTrue(x * x + y * y <= 1.02);
            }
    }

    @ParameterizedTest
    @CsvSource({"azulejo,taipa", "vidro,tijolo", "lama,areia", "granito,terra", "tabua_ipe,tronco_ipe"})
    void t42_lisoBrilhaMaisQueAspero(String liso, String aspero) { assertTrue(rough(liso) < rough(aspero) - .1, rough(liso) + " " + rough(aspero)); }

    @Test
    void t42_soMetalEMetal() {
        assertTrue(metal("minerio_ferro") > 10 && metal("minerio_ferro") < 900);
        assertEquals(1024, metal("s_escama"));
        for (String k : new String[]{"terra", "areia", "tabua_ipe", "folha_mata", "pedra"}) assertEquals(0, metal(k), k);
    }

    @Test
    void t42_juntaDoTijoloTemRelevo() {
        int[] m = MAT.get(TEX.get("tijolo"));
        int lo = 255, hi = 0;
        for (int c : m) {
            lo = Math.min(lo, c >>> 24);
            hi = Math.max(hi, c >>> 24);
        }
        assertTrue(hi - lo > 40);
    }
}
