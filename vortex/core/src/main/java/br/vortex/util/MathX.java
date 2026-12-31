package br.vortex.util;

public final class MathX {
    private MathX() {}

    public static int floor(double v) {
        int i = (int) v;
        return v < i ? i - 1 : i;
    }

    public static double clamp(double v, double a, double b) {
        return v < a ? a : Math.min(v, b);
    }

    public static float clamp(float v, float a, float b) {
        return v < a ? a : Math.min(v, b);
    }

    public static int clamp(int v, int a, int b) {
        return v < a ? a : Math.min(v, b);
    }

    public static double lerp(double a, double b, double t) {
        return a + (b - a) * t;
    }

    public static double smooth(double e0, double e1, double v) {
        double t = clamp((v - e0) / (e1 - e0), 0.0, 1.0);
        return t * t * (3 - 2 * t);
    }

    /** Diferenca angular em graus, em [-180,180]. */
    public static float wrap(float deg) {
        deg %= 360;
        if (deg > 180) deg -= 360;
        if (deg < -180) deg += 360;
        return deg;
    }

    public static float lerpAngle(float a, float b, float t) {
        return a + wrap(b - a) * t;
    }

    public static long key(int x, int z) {
        return ((long) x << 32) ^ (z & 0xffffffffL);
    }

    public static int keyX(long k) {
        return (int) (k >> 32);
    }

    public static int keyZ(long k) {
        return (int) k;
    }

    /** Distancia por extenso: "1 bloco", "2 blocos". */
    public static String blocks(double d) { return Math.round(d) + (Math.round(d) == 1 ? " bloco" : " blocos"); }
}
