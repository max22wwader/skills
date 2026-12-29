package br.vortex.util;

import java.util.SplittableRandom;

/** Ruido de gradiente em 2D e 3D, saida aproximada em [-1,1]. */
public final class Noise {
    private final int[] p = new int[512];

    public Noise(long seed) {
        SplittableRandom r = new SplittableRandom(Hash.mix(seed));
        int[] t = new int[256];
        for (int i = 0; i < 256; i++) t[i] = i;
        for (int i = 255; i > 0; i--) {
            int j = r.nextInt(i + 1);
            int x = t[i];
            t[i] = t[j];
            t[j] = x;
        }
        for (int i = 0; i < 512; i++) p[i] = t[i & 255];
    }

    private static double fade(double t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }

    private static double lerp(double t, double a, double b) {
        return a + t * (b - a);
    }

    private static int floor(double v) {
        int i = (int) v;
        return v < i ? i - 1 : i;
    }

    private static double g2(int h, double x, double y) {
        return switch (h & 7) {
            case 0 -> x + y;
            case 1 -> x - y;
            case 2 -> -x + y;
            case 3 -> -x - y;
            case 4 -> 1.414 * x;
            case 5 -> -1.414 * x;
            case 6 -> 1.414 * y;
            default -> -1.414 * y;
        };
    }

    private static double g3(int h, double x, double y, double z) {
        return switch (h & 15) {
            case 0, 12 -> x + y;
            case 1, 13 -> -x + y;
            case 2 -> x - y;
            case 3 -> -x - y;
            case 4 -> x + z;
            case 5 -> -x + z;
            case 6 -> x - z;
            case 7 -> -x - z;
            case 8 -> y + z;
            case 9, 14 -> -y + z;
            case 10 -> y - z;
            default -> -y - z;
        };
    }

    public double n2(double x, double y) {
        int xi = floor(x), yi = floor(y);
        double xf = x - xi, yf = y - yi, u = fade(xf), v = fade(yf);
        int a = p[xi & 255] + (yi & 255), b = p[(xi + 1) & 255] + (yi & 255);
        return lerp(v, lerp(u, g2(p[a & 511], xf, yf), g2(p[b & 511], xf - 1, yf)),
                lerp(u, g2(p[(a + 1) & 511], xf, yf - 1), g2(p[(b + 1) & 511], xf - 1, yf - 1)));
    }

    public double n3(double x, double y, double z) {
        int xi = floor(x), yi = floor(y), zi = floor(z);
        double xf = x - xi, yf = y - yi, zf = z - zi, u = fade(xf), v = fade(yf), w = fade(zf);
        int a = p[xi & 255], b = p[(xi + 1) & 255], y0 = yi & 255, y1 = (yi + 1) & 255, z0 = zi & 255, z1 = (zi + 1) & 255;
        int aa = p[a + y0], ab = p[a + y1], ba = p[b + y0], bb = p[b + y1];
        return lerp(w,
                lerp(v, lerp(u, g3(p[aa + z0], xf, yf, zf), g3(p[ba + z0], xf - 1, yf, zf)),
                        lerp(u, g3(p[ab + z0], xf, yf - 1, zf), g3(p[bb + z0], xf - 1, yf - 1, zf))),
                lerp(v, lerp(u, g3(p[aa + z1], xf, yf, zf - 1), g3(p[ba + z1], xf - 1, yf, zf - 1)),
                        lerp(u, g3(p[ab + z1], xf, yf - 1, zf - 1), g3(p[bb + z1], xf - 1, yf - 1, zf - 1))));
    }

    public double fbm2(double x, double y, int oct) {
        double s = 0, a = 1, n = 0;
        for (int i = 0; i < oct; i++) {
            s += a * n2(x + i * 17.3, y - i * 9.7);
            n += a;
            a *= 0.5;
            x *= 2.03;
            y *= 2.03;
        }
        return s / n;
    }

    /** Cristas de montanha em [0,1]. */
    public double ridge2(double x, double y, int oct) {
        double s = 0, a = 1, n = 0;
        for (int i = 0; i < oct; i++) {
            double v = 1 - Math.abs(n2(x + i * 31.1, y + i * 5.9));
            s += a * v * v;
            n += a;
            a *= 0.5;
            x *= 2.1;
            y *= 2.1;
        }
        return s / n;
    }
}
