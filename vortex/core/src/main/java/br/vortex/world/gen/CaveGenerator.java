package br.vortex.world.gen;

import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.util.Noise;

/**
 * Cavernas por ruido 3D em coordenadas globais. O ruido e amostrado numa malha 4x4x4 alinhada ao mundo
 * e interpolado, entao dois chunks vizinhos calculam exatamente o mesmo valor na borda comum.
 */
public final class CaveGenerator {
    /** Conteudo de uma celula. */
    public static final byte ROCHA = 0, AR = 1, AGUA = 2, LAVA = 3;
    /** Lava ate aqui; agua dos aquiferos ate aqui; tampa de rocha sob os aquiferos. */
    public static final int LAVA_TOP = 18, WATER_TOP = 56, SEAL_LO = 36, SEAL_HI = 39, FLOOR = 5;
    /** Lado da grade devolvida: o chunk e um bloco de borda de cada lado. */
    public static final int SIDE = 18;

    private final Noise a, b, hall, rift, mask, aquifer;
    private final int sea;

    public CaveGenerator(long seed, int sea) {
        this.sea = sea;
        a = new Noise(Hash.of(seed, 1, 0, 3100));
        b = new Noise(Hash.of(seed, 2, 0, 3100));
        hall = new Noise(Hash.of(seed, 3, 0, 3100));
        rift = new Noise(Hash.of(seed, 4, 0, 3100));
        mask = new Noise(Hash.of(seed, 5, 0, 3100));
        aquifer = new Noise(Hash.of(seed, 6, 0, 3100));
    }

    /** Solo de uma coluna: altura e se ha construcao por perto (nesse caso nada se abre na superficie). */
    public interface Surface {
        int height(long x, long z);
        boolean calm(long x, long z);
    }

    private double tunnelA(double x, double y, double z) { return a.n3(x / 46, y / 26, z / 46); }
    private double tunnelB(double x, double y, double z) { return b.n3(x / 46, y / 26, z / 46); }
    private double hallAt(double x, double y, double z) { return hall.n3(x / 64, y / 30, z / 64); }

    /** Regras que dependem so da coluna. */
    private final class Column {
        final int h;
        final boolean calm, open;
        final double slit, wet;

        Column(long x, long z, Surface s) {
            h = s.height(x, z);
            calm = s.calm(x, z);
            open = !calm && mask.fbm2(x / 110.0 + 700, z / 110.0, 2) > .2;
            double m = mask.fbm2(x / 240.0 - 300, z / 240.0, 2) * 2;
            slit = calm || h < sea + 8 ? 9 : Math.abs(rift.fbm2(x / 210.0, z / 210.0, 2)) + Math.max(0, .3 - m) * .2;
            wet = aquifer.fbm2(x / 150.0, z / 150.0, 2) * 2;
        }

        /** Rocha com certeza, sem precisar olhar o ruido. */
        boolean sealed(int y) {
            if (y < FLOOR || y > h) return true;
            // longe do fundo de rios e do mar, e da margem ao lado deles
            if (h <= sea + 1 && y > h - 9 || h <= sea + 7 && y > sea - 14) return true;
            if (y > h - 8 && !open && slit > .1) return true;
            // paredes e fundo que seguram a agua
            return wet > .24 && y <= WATER_TOP + 1 && y >= SEAL_LO && (wet < .36 || y <= SEAL_HI);
        }

        /** Conteudo pelo ruido; so para o que nao e sealed. */
        byte at(int y, double ta, double tb, double th) {
            boolean aquifer = wet > .24;
            boolean cut = (y <= h - 8 || open) && (ta * ta + tb * tb < (y < 40 ? .011 : .0085)
                    || th > .43 + Math.max(0, (y - 38) / 60.0));
            if (!cut) cut = y > 42 && slit < .02 * MathX.smooth(36, 74, y);
            if (!cut) return ROCHA;
            return y <= LAVA_TOP ? LAVA : aquifer && y > SEAL_HI && y <= WATER_TOP ? AGUA : AR;
        }
    }

    public static int index(int x, int y, int z) { return (y * SIDE + z + 1) * SIDE + x + 1; }

    /** Celulas do chunk e da borda; x e z vao de -1 a 16. A altura e length / SIDE². */
    public byte[] carve(long cx, long cz, Surface s) {
        long bx = cx * 16, bz = cz * 16;
        Column[] cols = new Column[SIDE * SIDE];
        int top = 0;
        for (int z = -1; z <= 16; z++)
            for (int x = -1; x <= 16; x++) {
                Column c = cols[(z + 1) * SIDE + x + 1] = new Column(bx + x, bz + z, s);
                top = Math.max(top, c.h);
            }
        int rows = (top >> 2) + 2;
        double[] na = new double[49 * rows], nb = new double[49 * rows], nh = new double[49 * rows];
        for (int j = 0, n = 0; j < rows; j++)
            for (int k = 0; k < 7; k++)
                for (int i = 0; i < 7; i++, n++) {
                    double x = bx + (i - 1) * 4, z = bz + (k - 1) * 4;
                    na[n] = tunnelA(x, j * 4, z);
                    nb[n] = tunnelB(x, j * 4, z);
                    nh[n] = hallAt(x, j * 4, z);
                }
        byte[] out = new byte[(top + 1) * SIDE * SIDE];
        double[] la = new double[rows], lb = new double[rows], lh = new double[rows];
        for (int z = -1; z <= 16; z++)
            for (int x = -1; x <= 16; x++) {
                Column c = cols[(z + 1) * SIDE + x + 1];
                // a parte plana da interpolacao vale para a coluna toda: uma conta por nivel da malha, e nao por bloco
                int n = (z + 4 >> 2) * 7 + (x + 4 >> 2), last = (c.h >> 2) + 1;
                double u = (x + 4 & 3) / 4.0, w = (z + 4 & 3) / 4.0;
                for (int j = 0; j <= last; j++, n += 49) {
                    la[j] = flat(na, n, u, w);
                    lb[j] = flat(nb, n, u, w);
                    lh[j] = flat(nh, n, u, w);
                }
                for (int y = FLOOR; y <= c.h; y++) {
                    if (c.sealed(y)) continue;
                    int j = y >> 2;
                    double v = (y & 3) / 4.0;
                    out[index(x, y, z)] = c.at(y, MathX.lerp(la[j], la[j + 1], v), MathX.lerp(lb[j], lb[j + 1], v), MathX.lerp(lh[j], lh[j + 1], v));
                }
            }
        return out;
    }

    private static double flat(double[] g, int n, double u, double w) {
        return MathX.lerp(MathX.lerp(g[n], g[n + 1], u), MathX.lerp(g[n + 7], g[n + 8], u), w);
    }

    private static double mix(double[] g, int x, int y, int z) {
        int n = ((y >> 2) * 7 + (z >> 2)) * 7 + (x >> 2);
        double u = (x & 3) / 4.0, v = (y & 3) / 4.0, w = (z & 3) / 4.0;
        double lo = MathX.lerp(MathX.lerp(g[n], g[n + 1], u), MathX.lerp(g[n + 7], g[n + 8], u), w);
        double hi = MathX.lerp(MathX.lerp(g[n + 49], g[n + 50], u), MathX.lerp(g[n + 56], g[n + 57], u), w);
        return MathX.lerp(lo, hi, v);
    }

    /** Uma celula isolada, igual a que carve devolve. */
    public byte cell(long x, int y, long z, Surface s) {
        Column c = new Column(x, z, s);
        if (c.sealed(y)) return ROCHA;
        double[][] k = new double[8][];
        long gx = Math.floorDiv(x, 4L) * 4, gz = Math.floorDiv(z, 4L) * 4;
        int gy = Math.floorDiv(y, 4) * 4;
        for (int i = 0; i < 8; i++) {
            double px = gx + (i & 1) * 4, py = gy + (i >> 1 & 1) * 4, pz = gz + (i >> 2) * 4;
            k[i] = new double[]{tunnelA(px, py, pz), tunnelB(px, py, pz), hallAt(px, py, pz)};
        }
        double u = (x - gx) / 4.0, v = (y - gy) / 4.0, w = (z - gz) / 4.0;
        double[] r = new double[3];
        for (int q = 0; q < 3; q++) {
            double lo = MathX.lerp(MathX.lerp(k[0][q], k[1][q], u), MathX.lerp(k[4][q], k[5][q], u), w);
            double hi = MathX.lerp(MathX.lerp(k[2][q], k[3][q], u), MathX.lerp(k[6][q], k[7][q], u), w);
            r[q] = MathX.lerp(lo, hi, v);
        }
        return c.at(y, r[0], r[1], r[2]);
    }
}
