package br.vortex.client.render;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.engine.Mat4;
import br.vortex.item.Items;
import br.vortex.world.Fruit;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;

/** Frutas e itens soltos sao pecas com volume, nunca imagens. */
class SolidsTest {
    static Stream<String> keys() { return Arrays.stream(Solids.KEYS); }
    static Stream<String> fruits() { return Arrays.stream(Solids.FRUITS); }

    /** Seis vezes o volume cercado; positivo so com as faces viradas para fora. */
    private static double volume(Clay.Solid s) {
        double v = 0;
        for (int q = 0; q < s.quads(); q++) for (int t = 1; t < 3; t++) {
            int a = q * 12, b = a + t * 3, c = b + 3;
            float[] p = s.pos;
            v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
        }
        return v;
    }

    /** Fracao de faces cuja ordem dos vertices concorda com a normal gravada. */
    private static double facing(Clay.Solid s) {
        int good = 0, all = 0;
        for (int q = 0; q < s.quads(); q++) {
            int a = q * 12;
            double[] u = new double[3], w = new double[3];
            for (int k = 0; k < 3; k++) {
                u[k] = s.pos[a + 6 + k] - s.pos[a + k];
                w[k] = s.pos[a + 9 + k] - s.pos[a + 3 + k];
            }
            double[] n = {u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]};
            double len = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]), d = 0;
            if (len < 1e-9) continue;
            for (int i = 0; i < 4; i++) for (int k = 0; k < 3; k++) d += n[k] * s.nor[a + i * 3 + k];
            all++;
            if (d > 0) good++;
        }
        return good / (double) Math.max(1, all);
    }

    private static double[] size(Clay.Solid s) { return new double[]{s.x1 - s.x0, s.y1 - s.y0, s.z1 - s.z0}; }

    @ParameterizedTest
    @MethodSource("keys")
    void t61_todoItemTemVolumeNosTresEixos(String k) {
        for (int fine = 0; fine < 2; fine++) {
            Clay.Solid s = Solids.of(k, fine);
            double[] d = size(s);
            double big = Math.max(d[0], Math.max(d[1], d[2])), small = Math.min(d[0], Math.min(d[1], d[2]));
            assertTrue(small > .02 && small > big * .06, k + " " + Arrays.toString(d));
            assertTrue(volume(s) > 1e-5, k + " volume " + volume(s));
        }
    }

    @ParameterizedTest
    @MethodSource("keys")
    void t61_normaisParaFora(String k) {
        // a ponta torcida das barbas da pena deixa duas faces finas em duvida; o resto e exato
        for (int fine = 0; fine < 2; fine++) assertTrue(facing(Solids.of(k, fine)) > (k.equals("pena") ? .95 : .99), k + " " + facing(Solids.of(k, fine)));
    }

    @ParameterizedTest
    @MethodSource("keys")
    void t61_tamanhoDeItemENumerosSaos(String k) {
        Clay.Solid s = Solids.of(k, 1);
        assertTrue(s.span() > .08 && s.span() < .95, k + " " + s.span());
        for (float f : s.pos) assertTrue(Float.isFinite(f));
        for (int i = 0; i < s.nor.length; i += 3) assertEquals(1, Math.sqrt(s.nor[i] * s.nor[i] + s.nor[i + 1] * s.nor[i + 1] + s.nor[i + 2] * s.nor[i + 2]), .02, k);
        for (byte b : s.skin) assertTrue(b >= 0 && b < Clay.SKIN.length);
        assertTrue(s.quads() >= Solids.of(k, 0).quads(), k);
    }

    @ParameterizedTest
    @MethodSource("keys")
    void t61_descansaApoiadoNoChao(String k) {
        Clay.Solid s = Solids.of(k, 1);
        for (int yaw = 0; yaw < 360; yaw += 45) {
            Mat4 m = new Mat4().rotY(yaw).rotX(s.lay);
            float up = s.foot(m), low = 9;
            for (int i = 0; i < s.pos.length; i += 3) low = Math.min(low, m.m[1] * s.pos[i] + m.m[5] * s.pos[i + 1] + m.m[9] * s.pos[i + 2] + up);
            assertEquals(0, low, 1e-4, k);
        }
    }

    @ParameterizedTest
    @MethodSource("keys")
    void t61_iconeSaiDoMesmoModelo(String k) {
        int[] p = Solids.icon(k);
        Set<Integer> c = new HashSet<>();
        int n = 0;
        for (int v : p) if (v >>> 24 != 0) {
            n++;
            c.add(v);
        }
        assertTrue(n > p.length / 12 && n < p.length, k + " " + n);
        assertTrue(c.size() > 8, k + " tons " + c.size());
    }

    @Test
    void t61_todaChaveEUmItemEAsFrutasEstaoNaLista() {
        for (String k : Solids.KEYS) assertNotNull(Items.find(k), k);
        for (String f : Solids.FRUITS) {
            assertTrue(Solids.has(f) && Solids.has("fruto_" + f), f);
            assertTrue(keys().anyMatch(f::equals), f);
        }
        for (String k : new String[]{"ovo", "la", "galinha_crua", "frango_assado"}) if (Items.find(k) != null) assertTrue(Solids.has(k), k);
        assertFalse(Solids.has("espada_ferro"));
    }

    @Test
    void t61_nenhumModeloRepetido() {
        Set<Integer> seen = new HashSet<>();
        for (String k : Solids.KEYS) assertTrue(seen.add(Arrays.hashCode(Solids.of(k, 1).pos) * 31 + Arrays.hashCode(Solids.of(k, 1).color)), k);
    }

    @ParameterizedTest
    @MethodSource("fruits")
    void t61_cadaFaseNoGalhoEUmaPecaDiferente(String f) {
        Set<Integer> seen = new HashSet<>();
        for (int stage = 0; stage < 4; stage++) {
            Clay.Solid s = Solids.hung(f, stage);
            double[] d = size(s);
            assertTrue(Math.min(d[0], Math.min(d[1], d[2])) > .02 && volume(s) > 0, f + stage);
            assertTrue(facing(s) > .99, f + stage + " " + facing(s));
            assertTrue(seen.add(Arrays.hashCode(s.color) * 31 + Arrays.hashCode(s.pos)), f + stage);
        }
    }

    @ParameterizedTest
    @MethodSource("fruits")
    void t61_deLongeMenosFacesMesmoContorno(String f) {
        for (int stage = 0; stage < 4; stage++) {
            Clay.Solid a = Solids.hung(f, stage), b = Solids.distant(f, stage);
            assertTrue(b.quads() * 3 < a.quads(), f + stage + " " + a.quads() + " " + b.quads());
            double[] p = size(a), q = size(b);
            // a flor de longe perde a haste fina, que ali nao daria um pixel
            for (int k = 0; k < 3; k++) if (k != 1 || stage != Fruit.FLOR || Solids.palm(f)) assertEquals(1, q[k] / p[k], .45, f + stage + " eixo " + k);
            assertTrue(volume(b) > 0 && facing(b) > .99, f + stage);
        }
    }

    @ParameterizedTest
    @CsvSource({"maca,manga", "laranja,pera", "banana,coco", "caju,cacau", "acai,coco"})
    void t61_frutasMadurasTemCoresProprias(String a, String b) {
        int[] c = mean(Solids.hung(a, Fruit.MADURA)), d = mean(Solids.hung(b, Fruit.MADURA));
        assertTrue(Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) + Math.abs(c[2] - d[2]) > 25, Arrays.toString(c) + Arrays.toString(d));
    }

    private static int[] mean(Clay.Solid s) {
        long[] t = new long[3];
        for (int c : s.color) for (int k = 0; k < 3; k++) t[k] += c >> k * 8 & 255;
        return new int[]{(int) (t[0] / s.color.length), (int) (t[1] / s.color.length), (int) (t[2] / s.color.length)};
    }

    @Test
    void t61_caboEGalhoTambemSaoSolidos() {
        for (Clay.Solid s : new Clay.Solid[]{Solids.stalk(0), Solids.stalk(1), Solids.twig()}) {
            double[] d = size(s);
            assertTrue(Math.min(d[0], Math.min(d[1], d[2])) > .01, Arrays.toString(d));
        }
        assertTrue(Solids.stalk(0).quads() < Solids.stalk(1).quads());
    }
}
