package br.vortex.client.render;

import br.vortex.client.engine.Mat4;

/** Argila: levanta solidos fechados por codigo (torno, tubo, bola, tijolo) com normais proprias por vertice. */
final class Clay {
    /** Ponto da superficie: a = volta em radianos, v = 0 embaixo a 1 em cima. */
    interface Form { void at(double a, double v, double[] p); }

    /** Cor RGB do ponto, nas medidas da peca antes de ser posta no lugar. */
    interface Tone { int at(double x, double y, double z, double a, double v); }

    interface Curve { double at(double t); }

    /** Peles que as pecas usam; as tres ultimas so mudam o brilho. */
    static final String[] SKIN = {"s_liso", "s_cera", "s_metal", "s_gema", "s_la", "s_casca", "s_pelo"};
    static final int LISO = 0, CERA = 1, METAL = 2, GEMA = 3, LA = 4, CASCA = 5, PELO = 6;

    /** Quadrilateros prontos: 4 vertices seguidos por face, anti-horario visto de fora. */
    static final class Solid {
        final float[] pos, nor, uv;
        final int[] color;
        final byte[] skin;
        final float x0, y0, z0, x1, y1, z1;
        /** Volta em X com que descansa no chao, e se rola como bola. */
        float lay;
        boolean round;
        /** Altura do topo do cabo, por onde a fruta pende. */
        float top;
        /** Quanto da volta de repouso aparece no icone. */
        float tilt = .35f;

        Solid(Clay c) {
            int n = c.n;
            pos = java.util.Arrays.copyOf(c.pos, n * 3);
            nor = java.util.Arrays.copyOf(c.nor, n * 3);
            uv = java.util.Arrays.copyOf(c.uv, n * 2);
            color = java.util.Arrays.copyOf(c.color, n);
            skin = java.util.Arrays.copyOf(c.skin, n / 4);
            float[] b = {9e9f, 9e9f, 9e9f, -9e9f, -9e9f, -9e9f};
            for (int i = 0; i < n * 3; i++) {
                b[i % 3] = Math.min(b[i % 3], pos[i]);
                b[3 + i % 3] = Math.max(b[3 + i % 3], pos[i]);
            }
            x0 = b[0];
            y0 = b[1];
            z0 = b[2];
            x1 = b[3];
            y1 = b[4];
            z1 = b[5];
            top = y1;
        }

        int quads() { return color.length / 4; }
        float span() { return Math.max(x1 - x0, Math.max(y1 - y0, z1 - z0)); }

        /** Quanto o ponto mais baixo fica abaixo da origem depois da volta em m (so a parte 3x3). */
        float foot(Mat4 m) {
            float low = 9e9f, a = m.m[1], b = m.m[5], c = m.m[9];
            for (int i = 0; i < pos.length; i += 3) low = Math.min(low, pos[i] * a + pos[i + 1] * b + pos[i + 2] * c);
            return -low;
        }

        Solid lay(double deg) {
            lay = (float) deg;
            return this;
        }

        Solid round() {
            round = true;
            return this;
        }

        Solid top(double y) {
            top = (float) y;
            return this;
        }
    }

    private float[] pos = new float[3 * 512], nor = new float[3 * 512], uv = new float[2 * 512];
    private int[] color = new int[512];
    private byte[] skin = new byte[128];
    private int n;
    private byte wear;
    private final Mat4 place = new Mat4();
    /** 0 para longe e galho, 1 para a mao, o chao perto e os icones. */
    final int fine;

    Clay(int fine) { this.fine = fine; }

    /** Quantas divisoes: menos nas pecas de longe. */
    int cut(int far, int near) { return fine > 0 ? near : far; }

    Clay skin(int s) {
        wear = (byte) s;
        return this;
    }

    /** Volta a origem; o que vier encadeado posiciona as proximas pecas. */
    Mat4 put(double x, double y, double z) { return place.identity().translate(x, y, z); }

    Clay home() {
        place.identity();
        return this;
    }

    Solid done() { return new Solid(this); }

    private void vert(double[] p, double[] q, int c, double u, double v) {
        if (n * 3 + 3 > pos.length) {
            pos = java.util.Arrays.copyOf(pos, pos.length * 2);
            nor = java.util.Arrays.copyOf(nor, nor.length * 2);
            uv = java.util.Arrays.copyOf(uv, uv.length * 2);
            color = java.util.Arrays.copyOf(color, color.length * 2);
            skin = java.util.Arrays.copyOf(skin, skin.length * 2);
        }
        for (int i = 0; i < 3; i++) {
            pos[n * 3 + i] = (float) p[i];
            nor[n * 3 + i] = (float) q[i];
        }
        uv[n * 2] = (float) u;
        uv[n * 2 + 1] = (float) v;
        color[n] = 0xff000000 | (c & 255) << 16 | c & 0xff00 | c >> 16 & 255;
        skin[n / 4] = wear;
        n++;
    }

    /** Superficie fechada de na gomos por nv aneis; sharp deixa as faces lapidadas. */
    Clay sheet(int na, int nv, Form f, Tone tone, boolean sharp) {
        double[][] p = new double[na * (nv + 1)][3], q = new double[p.length][3];
        int[] c = new int[p.length];
        for (int j = 0; j <= nv; j++)
            for (int i = 0; i < na; i++) {
                double a = Math.PI * 2 * i / na, v = (double) j / nv;
                double[] k = p[j * na + i];
                f.at(a, v, k);
                c[j * na + i] = tone.at(k[0], k[1], k[2], a, v);
                float x = (float) k[0], y = (float) k[1], z = (float) k[2];
                k[0] = place.tx(x, y, z);
                k[1] = place.ty(x, y, z);
                k[2] = place.tz(x, y, z);
            }
        double[][] face = new double[na * nv][];
        for (int j = 0; j < nv; j++)
            for (int i = 0; i < na; i++) {
                int e = (i + 1) % na;
                int[] s = {j * na + i, (j + 1) * na + i, (j + 1) * na + e, j * na + e};
                double[] w = cross(p[s[0]], p[s[2]], p[s[1]], p[s[3]]);
                face[j * na + i] = w;
                for (int k : s) add(q[k], w);
            }
        // polo: todos os vertices do anel no mesmo ponto dividem a normal
        for (int j = 0; j <= nv; j++) {
            double[] a = p[j * na], b = p[j * na + na / 2], d = p[j * na + na / 3], sum = new double[3];
            if (gap(a, b) + gap(a, d) > 1e-6) continue;
            for (int i = 0; i < na; i++) add(sum, q[j * na + i]);
            for (int i = 0; i < na; i++) q[j * na + i] = sum;
        }
        for (double[] w : q) unit(w);
        for (int j = 0; j < nv; j++)
            for (int i = 0; i < na; i++) {
                double[] w = face[j * na + i];
                if (Math.abs(w[0]) + Math.abs(w[1]) + Math.abs(w[2]) < 1e-12) continue;
                if (sharp) unit(w);
                int e = (i + 1) % na, o = 0;
                int[] s = {j * na + i, (j + 1) * na + i, (j + 1) * na + e, j * na + e};
                for (int k = 0; k < 4; k++) {
                    double u = (i + (k > 1 ? 1 : 0)) / (double) na * 2, t = 1 - (j + (k == 1 || k == 2 ? 1 : 0)) / (double) nv;
                    vert(p[s[k]], sharp ? w : q[s[k]], sharp ? c[s[o]] : c[s[k]], u, t);
                }
            }
        return this;
    }

    private static double gap(double[] a, double[] b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); }

    private static void add(double[] a, double[] b) { for (int i = 0; i < 3; i++) a[i] += b[i]; }

    private static void unit(double[] w) {
        double d = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]) + 1e-15;
        for (int i = 0; i < 3; i++) w[i] /= d;
    }

    /** (b - a) x (d - c) */
    private static double[] cross(double[] a, double[] b, double[] c, double[] d) {
        double x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = d[0] - c[0], v = d[1] - c[1], w = d[2] - c[2];
        return new double[]{y * w - z * v, z * u - x * w, x * v - y * u};
    }

    Clay ball(double rx, double ry, double rz, int na, int nv, Tone t) {
        return sheet(na, nv, (a, v, p) -> {
            double s = Math.sin(Math.PI * v);
            p[0] = Math.cos(a) * s * rx;
            p[1] = -Math.cos(Math.PI * v) * ry;
            p[2] = Math.sin(a) * s * rz;
        }, t, false);
    }

    /** Perfil suave que passa pelos pares raio, altura, de baixo para cima. */
    static double[] along(double[] ry, double v) {
        int n = ry.length / 2 - 1, i = Math.min(n - 1, (int) (v * n));
        double t = v * n - i;
        double[] o = new double[2];
        for (int k = 0; k < 2; k++) {
            double b = ry[i * 2 + k], c = ry[i * 2 + 2 + k], a = i > 0 ? ry[i * 2 - 2 + k] : 2 * b - c, d = i + 2 <= n ? ry[i * 2 + 4 + k] : 2 * c - b;
            o[k] = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
        }
        o[0] = Math.max(0, o[0]);
        return o;
    }

    /** Peca torneada; warp entorta o ponto pronto. */
    Clay lathe(int na, int nv, Form warp, Tone t, double... ry) {
        return sheet(na, nv, (a, v, p) -> {
            double[] q = along(ry, v);
            p[0] = Math.cos(a) * q[0];
            p[1] = q[1];
            p[2] = Math.sin(a) * q[0];
            if (warp != null) warp.at(a, v, p);
        }, t, false);
    }

    /** Peca torneada com aneis exatamente nos pontos dados: quinas vivas ficam com dois aneis proximos. */
    Clay turned(int na, Tone t, double... ry) { return turned(na, null, t, ry); }

    Clay turned(int na, Form warp, Tone t, double... ry) {
        int nv = ry.length / 2 - 1;
        return sheet(na, nv, (a, v, p) -> {
            int i = (int) Math.round(v * nv);
            p[0] = Math.cos(a) * ry[i * 2];
            p[1] = ry[i * 2 + 1];
            p[2] = Math.sin(a) * ry[i * 2];
            if (warp != null) warp.at(a, v, p);
        }, t, false);
    }

    interface Path { void at(double t, double[] p); }

    /** Tubo ao longo do caminho, fechado nas pontas. */
    Clay tube(int na, int nt, Path path, Curve radius, Tone t) {
        int rows = nt + 2;
        return sheet(na, rows, (a, v, p) -> {
            int j = (int) Math.round(v * rows);
            double s = Math.clamp((j - 1) / (double) nt, 0, 1), e = .5 / nt;
            double[] c = new double[3], b = new double[3], d = new double[3];
            path.at(s, c);
            path.at(Math.max(0, s - e), b);
            path.at(Math.min(1, s + e), d);
            double[] go = {d[0] - b[0], d[1] - b[1], d[2] - b[2]};
            unit(go);
            double[] ref = Math.abs(go[2]) < .92 ? new double[]{0, 0, 1} : new double[]{1, 0, 0}, z = {0, 0, 0};
            double[] x = cross(z, go, z, ref);
            unit(x);
            double[] y = cross(z, x, z, go);
            double r = j == 0 || j == rows ? 0 : radius.at(s);
            for (int k = 0; k < 3; k++) p[k] = c[k] + (x[k] * Math.cos(a) + y[k] * Math.sin(a)) * r;
        }, t, false);
    }

    /** Vara reta de a ate b. */
    Clay rod(int na, double x0, double y0, double z0, double x1, double y1, double z1, double r0, double r1, int c) {
        return tube(na, 1, (t, p) -> {
            p[0] = x0 + (x1 - x0) * t;
            p[1] = y0 + (y1 - y0) * t;
            p[2] = z0 + (z1 - z0) * t;
        }, t -> r0 + (r1 - r0) * t, (x, y, z, a, v) -> c);
    }

    /** Arco com o raio, girado em torno do centro; from e to em graus no plano XY. */
    Clay hoop(int na, int nt, double big, double thin, double from, double to, Tone t) {
        return tube(na, nt, (s, p) -> {
            double g = Math.toRadians(from + (to - from) * s);
            p[0] = Math.cos(g) * big;
            p[1] = Math.sin(g) * big;
            p[2] = 0;
        }, s -> thin, t);
    }

    /** Tijolo de quinas arredondadas: k perto de 0 e caixa, 1 e bola. */
    Clay brick(double w, double h, double d, double k, int na, int nv, Form warp, Tone t) {
        return sheet(na, nv, (a, v, p) -> {
            double f = Math.PI * v, s = soft(Math.sin(f), k);
            p[0] = soft(Math.cos(a), k) * s * w / 2;
            p[1] = -soft(Math.cos(f), k) * h / 2;
            p[2] = soft(Math.sin(a), k) * s * d / 2;
            if (warp != null) warp.at(a, v, p);
        }, t, false);
    }

    private static double soft(double v, double k) { return Math.abs(v) < 1e-9 ? 0 : Math.signum(v) * Math.pow(Math.abs(v), k); }

    /** Folha ou lasca: contorno edge(a) no plano XZ, com espessura; warp curva. */
    Clay slab(int na, double thick, Curve edge, Form warp, Tone t) {
        return sheet(na, 4, (a, v, p) -> {
            int j = (int) Math.round(v * 4);
            double r = edge.at(a) * (j == 0 || j == 4 ? 0 : j == 2 ? 1 : .82);
            p[0] = Math.cos(a) * r;
            p[1] = (j == 0 ? -1 : j == 1 ? -.8 : j == 2 ? 0 : j == 3 ? .8 : 1) * thick / 2;
            p[2] = Math.sin(a) * r;
            if (warp != null) warp.at(a, v, p);
        }, t, false);
    }

    /** Lamina de meio comprimento lx em X e meia largura lz em Z, com pontas; plump 1 e elipse, menor afina. */
    Clay oval(int na, double thick, double lx, double lz, double plump, Form warp, Tone t) {
        return slab(na, thick, a -> 1, (a, v, p) -> {
            double k = 1 - p[0] * p[0], w = plump >= 1 ? 1 : Math.pow(Math.max(0, k), (1 - plump) * .5);
            p[0] *= lx;
            p[2] *= lz * w;
            if (warp != null) warp.at(a, v, p);
        }, t);
    }

    /** Lapidado: cada anel {raio, altura}, com faces planas. */
    Clay gem(int na, Tone t, double... ry) {
        int nv = ry.length / 2 - 1;
        return sheet(na, nv, (a, v, p) -> {
            int i = (int) Math.round(v * nv);
            p[0] = Math.cos(a) * ry[i * 2];
            p[1] = ry[i * 2 + 1];
            p[2] = Math.sin(a) * ry[i * 2];
        }, t, true);
    }

    /** Pedra bruta: bola amassada com faces planas. */
    Clay rock(double r, int na, int nv, int seed, Tone t) {
        return sheet(na, nv, (a, v, p) -> {
            double s = Math.sin(Math.PI * v), k = r * (.82 + .32 * rand(seed, (int) Math.round(v * nv) * (s < 1e-6 ? 0 : 1) * 31 + (s < 1e-6 ? 0 : (int) Math.round(a * na / 6.2831853))));
            p[0] = Math.cos(a) * s * k;
            p[1] = -Math.cos(Math.PI * v) * k * .86;
            p[2] = Math.sin(a) * s * k;
        }, t, true);
    }

    /** Sorteio fixo de 0 a 1. */
    static double rand(int seed, int i) {
        int h = seed * 374761393 + i * 668265263;
        h = (h ^ h >>> 13) * 1274126177;
        return ((h ^ h >>> 16) & 0xffff) / 65536.0;
    }

    /** Ondulacao suave de -1 a 1, sem costura, para manchas e amassados. */
    static double wave(double x, double y, double z) { return (Math.sin(x * 1.7 + y * 2.3 + 1.1) + Math.sin(y * 1.9 - z * 2.1 + 2.7) + Math.sin(z * 1.5 + x * 2.6 + .4)) / 3; }

    static int mix(int a, int b, double t) { return Px.mix(a, b, t) & 0xffffff; }

    static Tone flat(int c) { return (x, y, z, a, v) -> c; }
}
