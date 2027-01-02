package br.vortex.client.render;

import java.util.SplittableRandom;

/** Tela de 32x32 com pinceis para texturas repetiveis. Cores em ARGB. */
final class Px {
    static final int S = 32;
    final int[] p = new int[S * S];
    final SplittableRandom r;
    private final long seed;

    Px(String key) {
        seed = key.hashCode() * 0x9E3779B97F4A7C15L;
        r = new SplittableRandom(seed);
    }

    static int rgb(int c) { return 0xff000000 | c; }

    static int mix(int a, int b, double t) {
        t = Math.clamp(t, 0, 1);
        int o = 0;
        for (int s = 0; s < 32; s += 8) o |= (int) Math.round((a >>> s & 255) * (1 - t) + (b >>> s & 255) * t) << s;
        return o;
    }

    static int shade(int c, double k) {
        int o = c & 0xff000000;
        for (int s = 0; s < 24; s += 8) o |= (int) Math.clamp((c >> s & 255) * k, 0, 255) << s;
        return o;
    }

    /** Cor numa rampa de tons, t em [0,1]. */
    static int ramp(double t, int... c) {
        t = Math.clamp(t, 0, .9999) * (c.length - 1);
        int i = (int) t;
        return mix(rgb(c[i]), rgb(c[i + 1]), t - i);
    }

    /** Rampa sem transicao suave: poucos tons, aparencia de pintura. */
    static int steps(double t, int... c) { return rgb(c[(int) (Math.clamp(t, 0, .9999) * c.length)]); }

    void set(int x, int y, int c) { p[(y & 31) * S + (x & 31)] = c; }
    int get(int x, int y) { return p[(y & 31) * S + (x & 31)]; }

    void put(int x, int y, int c) { if (x >= 0 && y >= 0 && x < S && y < S) p[y * S + x] = c; }

    private double lattice(int x, int y, int f, int salt) {
        long h = seed + salt * 7919L + Math.floorMod(x, f) * 374761393L + Math.floorMod(y, f) * 668265263L;
        h = (h ^ h >>> 13) * 1274126177L;
        h ^= h >>> 16;
        h *= 0x9E3779B97F4A7C15L;
        return (h >>> 40) / (double) (1 << 24);
    }

    /** Ruido suave e repetivel com fx por fy celulas na textura. */
    double noise(double x, double y, int fx, int fy, int salt) {
        double u = x * fx / S, v = y * fy / S;
        int i = (int) Math.floor(u), j = (int) Math.floor(v);
        double a = u - i, b = v - j;
        a = a * a * (3 - 2 * a);
        b = b * b * (3 - 2 * b);
        double q = lat(i, j, fx, fy, salt) * (1 - a) + lat(i + 1, j, fx, fy, salt) * a, w = lat(i, j + 1, fx, fy, salt) * (1 - a) + lat(i + 1, j + 1, fx, fy, salt) * a;
        return q * (1 - b) + w * b;
    }

    private double lat(int i, int j, int fx, int fy, int salt) { return lattice(Math.floorMod(i, fx), Math.floorMod(j, fy), 64, salt); }

    /** Tom fixo por celula inteira. */
    double lat2(int i, int j) { return lattice(i, j, 32, 77); }

    double fbm(double x, double y, int f, int salt) { return noise(x, y, f, f, salt) * .5 + noise(x, y, f * 2, f * 2, salt + 1) * .3 + noise(x, y, f * 4, f * 4, salt + 2) * .2; }

    interface Fn { int at(int x, int y); }

    Px fill(Fn f) {
        for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) p[y * S + x] = f.at(x, y);
        return this;
    }

    Px fill(int c) { return fill((x, y) -> rgb(c)); }

    /** Contraste do ruido esticado para usar a rampa inteira. */
    double grain(int x, int y, int f, int salt) { return Math.clamp((fbm(x, y, f, salt) - .5) * 1.9 + .5, 0, 1); }

    Px rect(int x0, int y0, int x1, int y1, int c) {
        for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) put(x, y, rgb(c));
        return this;
    }

    Px disc(double cx, double cy, double rad, int c) {
        for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) if (Math.hypot(x + .5 - cx, y + .5 - cy) <= rad) p[y * S + x] = rgb(c);
        return this;
    }

    /** Disco com luz vindo de cima e da esquerda. */
    Px ball(double cx, double cy, double rad, int dark, int mid, int lite) {
        for (int y = 0; y < S; y++)
            for (int x = 0; x < S; x++) {
                double dx = (x + .5 - cx) / rad, dy = (y + .5 - cy) / rad, d = Math.hypot(dx, dy);
                if (d <= 1) p[y * S + x] = steps(.62 - (dx + dy) * .38 - d * .12, dark, mid, mid, lite);
            }
        return this;
    }

    Px line(double x0, double y0, double x1, double y1, double w, int c) {
        int n = (int) Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3) + 1;
        for (int i = 0; i <= n; i++) {
            double t = (double) i / n, cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t;
            for (int y = (int) Math.floor(cy - w); y <= cy + w; y++) for (int x = (int) Math.floor(cx - w); x <= cx + w; x++) if (Math.hypot(x + .5 - cx, y + .5 - cy) <= w / 2 + .15) put(x, y, rgb(c));
        }
        return this;
    }

    Px poly(int c, double... xy) {
        int n = xy.length / 2;
        for (int y = 0; y < S; y++)
            for (int x = 0; x < S; x++) {
                boolean in = false;
                for (int i = 0, j = n - 1; i < n; j = i++) {
                    double yi = xy[i * 2 + 1], yj = xy[j * 2 + 1];
                    if (yi > y + .5 != yj > y + .5 && x + .5 < (xy[j * 2] - xy[i * 2]) * (y + .5 - yi) / (yj - yi) + xy[i * 2]) in = !in;
                }
                if (in) p[y * S + x] = rgb(c);
            }
        return this;
    }

    /** Contorno escuro em volta do desenho; da leitura aos icones. */
    Px outline(int c) {
        int[] o = p.clone();
        for (int y = 0; y < S; y++)
            for (int x = 0; x < S; x++) {
                if (o[y * S + x] >>> 24 > 0) continue;
                boolean n = x > 0 && o[y * S + x - 1] >>> 24 > 0 || x < 31 && o[y * S + x + 1] >>> 24 > 0 || y > 0 && o[(y - 1) * S + x] >>> 24 > 0 || y < 31 && o[(y + 1) * S + x] >>> 24 > 0;
                if (n) p[y * S + x] = rgb(c);
            }
        return this;
    }

    /** Volume simples: clareia o lado de cima-esquerda e escurece o de baixo-direita. */
    Px relief() {
        int[] o = p.clone();
        for (int y = 0; y < S; y++)
            for (int x = 0; x < S; x++) {
                if (o[y * S + x] >>> 24 == 0) continue;
                boolean lit = x == 0 || y == 0 || o[(y - 1) * S + x] >>> 24 == 0 || o[y * S + x - 1] >>> 24 == 0, dim = x == 31 || y == 31 || o[(y + 1) * S + x] >>> 24 == 0 || o[y * S + x + 1] >>> 24 == 0;
                if (lit != dim) p[y * S + x] = shade(o[y * S + x], lit ? 1.25 : .72);
            }
        return this;
    }

    Px alpha(double k) {
        for (int i = 0; i < p.length; i++) p[i] = (int) ((p[i] >>> 24) * k) << 24 | p[i] & 0xffffff;
        return this;
    }
}
