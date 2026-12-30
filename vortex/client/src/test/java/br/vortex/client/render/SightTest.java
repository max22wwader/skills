package br.vortex.client.render;

import static org.junit.jupiter.api.Assertions.*;

import java.util.HashSet;
import java.util.Random;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SightTest {
    private static final int R = 5;

    /** Mundo de secoes sorteadas: cada uma liga alguns pares de lados. */
    private static short[][] world(Random r, double open) {
        short[][] w = new short[(2 * R + 1) * (2 * R + 1)][16];
        for (short[] c : w) for (int s = 0; s < 16; s++) for (int b = 0; b < 15; b++) if (r.nextDouble() < open) c[s] |= (short) (1 << b);
        return w;
    }

    private static short[] at(short[][] w, int x, int z) { return Math.abs(x) > R || Math.abs(z) > R ? null : w[(x + R) * (2 * R + 1) + z + R]; }

    /** Uma reta que so atravessa pares abertos nunca chega a uma secao que a conta deixou de fora. */
    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8})
    void t66_nenhumaRetaChegaAoQueFoiDescartado(long seed) {
        Random r = new Random(seed);
        short[][] w = world(r, .25 + seed * .07);
        int cs = r.nextInt(16);
        Set<String> seen = new HashSet<>(), lit = new HashSet<>();
        Sight sight = new Sight();
        sight.eye(0, cs, 0, R, (x, z) -> at(w, x, z), (x, s, z) -> seen.add(x + "," + s + "," + z));
        double[] sun = {r.nextDouble() - .5, -r.nextDouble() - .1, r.nextDouble() - .5};
        sight.light(0, 0, R, sun[0], sun[1], sun[2], (x, z) -> at(w, x, z), (x, s, z) -> lit.add(x + "," + s + "," + z));
        int hits = 0;
        for (int i = 0; i < 20000; i++) {
            double a = r.nextDouble() * Math.PI * 2, b = Math.asin(r.nextDouble() * 2 - 1);
            hits += walk(w, seen, -1, r.nextDouble(), cs + r.nextDouble(), r.nextDouble(), Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
            walk(w, lit, 2, (r.nextDouble() * 2 - 1) * R, 15.999, (r.nextDouble() * 2 - 1) * R, sun[0], sun[1], sun[2]);
        }
        assertTrue(hits > 20000, "retas que andaram: " + hits);
        assertTrue(seen.size() < 11 * 11 * 16 || seed > 6, "algo foi descartado");
    }

    private static int walk(short[][] w, Set<String> seen, int from, double px, double py, double pz, double dx, double dy, double dz) {
        int x = (int) Math.floor(px), y = (int) Math.floor(py), z = (int) Math.floor(pz), n = 0;
        double[] d = {dx, dy, dz}, p = {px, py, pz};
        while (true) {
            assertTrue(seen.contains(x + "," + y + "," + z), "reta chegou a " + x + "," + y + "," + z);
            n++;
            int[] c = {x, y, z};
            int ax = 0;
            double best = 1e9;
            for (int i = 0; i < 3; i++) {
                double t = Math.abs(d[i]) < 1e-9 ? 1e9 : (c[i] + (d[i] > 0 ? 1 : 0) - p[i]) / d[i];
                if (t < best) {
                    best = t;
                    ax = i;
                }
            }
            // leste 0, oeste 1, cima 2, baixo 3, sul 4, norte 5
            int out = ax * 2 + (d[ax] > 0 ? 0 : 1);
            if (from >= 0 && (at(w, x, z)[y] & Hollow.pair(from, out)) == 0) return n;
            if (ax == 0) x += d[0] > 0 ? 1 : -1;
            else if (ax == 1) y += d[1] > 0 ? 1 : -1;
            else z += d[2] > 0 ? 1 : -1;
            if (Math.abs(x) > R || Math.abs(z) > R || y < 0 || y > 15) return n;
            from = out ^ 1;
        }
    }

    @Test
    void t66_salaFechadaMostraSoOsVizinhos() {
        Set<String> seen = new HashSet<>();
        new Sight().eye(3, 4, -7, 6, (x, z) -> new short[16], (x, s, z) -> seen.add(x + "," + s + "," + z));
        assertEquals(Set.of("3,4,-7", "4,4,-7", "2,4,-7", "3,5,-7", "3,3,-7", "3,4,-6", "3,4,-8"), seen);
    }

    @Test
    void t66_semNadaMontadoTudoConta() {
        int[] n = new int[2];
        Sight s = new Sight();
        s.eye(0, 0, 0, 2, (x, z) -> null, (x, y, z) -> n[0]++);
        s.light(0, 0, 2, .3, -1, .2, (x, z) -> null, (x, y, z) -> n[1]++);
        assertEquals(25 * 16, n[0]);
        assertEquals(25 * 16, n[1]);
    }
}
