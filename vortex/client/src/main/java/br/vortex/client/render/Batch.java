package br.vortex.client.render;

import br.vortex.client.engine.IntList;
import br.vortex.client.engine.Mat4;

/** Acumula quadrilateros com normal, cor e luz; ja transformados para o espaco da camera. */
public final class Batch {
    public static final int SOFT = 64, HOT = 90, GLOW = 127;
    private final IntList l = new IntList(1 << 14);
    /** Estado aplicado aos proximos quads. */
    public int color = -1, light = 0xff000000, glow;

    public static int rgba(int rgb, double a) { return (int) (Math.clamp(a, 0, 1) * 255) << 24 | (rgb & 255) << 16 | rgb & 0xff00 | rgb >> 16 & 255; }
    public static int rgb(int rgb) { return rgba(rgb, 1); }

    public Batch clear() {
        l.clear();
        return this;
    }

    public boolean empty() { return l.n == 0; }

    private void vert(float x, float y, float z, float u, float v, int layer, int n) {
        l.f(x);
        l.f(y);
        l.f(z);
        l.f(u);
        l.f(v);
        l.f(layer);
        l.i(n);
        l.i(color);
        l.i(light);
    }

    private int normal(float x, float y, float z) {
        float d = (float) Math.sqrt(x * x + y * y + z * z) + 1e-9f;
        return Math.round(x / d * 127) & 255 | (Math.round(y / d * 127) & 255) << 8 | (Math.round(z / d * 127) & 255) << 16 | glow << 24;
    }

    /** Quad com cantos p (12 valores, anti-horario) e retangulo de textura em 0..1. */
    public void quad(Mat4 m, float[] p, int layer, float u0, float v0, float u1, float v1) {
        l.need(36);
        float[] q = new float[12];
        for (int i = 0; i < 12; i += 3) {
            q[i] = m.tx(p[i], p[i + 1], p[i + 2]);
            q[i + 1] = m.ty(p[i], p[i + 1], p[i + 2]);
            q[i + 2] = m.tz(p[i], p[i + 1], p[i + 2]);
        }
        float ax = q[3] - q[0], ay = q[4] - q[1], az = q[5] - q[2], bx = q[9] - q[0], by = q[10] - q[1], bz = q[11] - q[2];
        int n = normal(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
        vert(q[0], q[1], q[2], u0, v1, layer, n);
        vert(q[3], q[4], q[5], u1, v1, layer, n);
        vert(q[6], q[7], q[8], u1, v0, layer, n);
        vert(q[9], q[10], q[11], u0, v0, layer, n);
    }

    /** Modelo solido: cada vertice leva a propria normal e cor, vezes a cor do estado. */
    void solid(Mat4 m, Clay.Solid s, int[] skins) {
        int n = s.color.length, keep = color;
        l.need(n * 9);
        float[] p = s.pos, q = s.nor;
        float size = (float) Math.sqrt(m.m[4] * m.m[4] + m.m[5] * m.m[5] + m.m[6] * m.m[6]) + 1e-9f;
        for (int i = 0, k = 0; i < n; i++, k += 3) {
            float a = q[k], b = q[k + 1], c = q[k + 2];
            // a parte de baixo recebe menos ceu, como nas frutas do pe
            float up = Math.clamp((m.m[1] * a + m.m[5] * b + m.m[9] * c) / size * .62f + .56f, 0, 1);
            int k8 = Math.round(170 + 65 * up), shade = 0xff000000 | k8 << 16 | k8 << 8 | k8;
            color = tint(keep == -1 ? shade : tint(keep, shade), s.color[i]);
            vert(m.tx(p[k], p[k + 1], p[k + 2]), m.ty(p[k], p[k + 1], p[k + 2]), m.tz(p[k], p[k + 1], p[k + 2]), s.uv[i * 2], s.uv[i * 2 + 1], skins[s.skin[i >> 2]],
                normal(m.m[0] * a + m.m[4] * b + m.m[8] * c, m.m[1] * a + m.m[5] * b + m.m[9] * c, m.m[2] * a + m.m[6] * b + m.m[10] * c));
        }
        color = keep;
    }

    private static int tint(int a, int b) {
        int c = 0;
        for (int i = 0; i < 32; i += 8) c |= (a >>> i & 255) * (b >>> i & 255) / 255 << i;
        return c;
    }

    /** Caixa com uma camada por grupo de faces {topo, base, lados}; uv em blocos, repetindo por face. */
    public void box(Mat4 m, float x0, float y0, float z0, float x1, float y1, float z1, int top, int bottom, int side, boolean unitUv) { box(m, x0, y0, z0, x1, y1, z1, top, bottom, side, unitUv, 63); }

    /** faces: bits das que se desenham, na ordem de Mesher.DIR. */
    void box(Mat4 m, float x0, float y0, float z0, float x1, float y1, float z1, int top, int bottom, int side, boolean unitUv, int faces) {
        float[] b = {x0, y0, z0, x1, y1, z1};
        float[] p = new float[12];
        for (int d = 0; d < 6; d++) {
            if ((faces >> d & 1) == 0) continue;
            for (int c = 0; c < 4; c++) for (int k = 0; k < 3; k++) p[c * 3 + k] = b[k + 3 * Mesher.CORNER[d][c][k]];
            int layer = d == 3 ? top : d == 2 ? bottom : side;
            if (unitUv) {
                float u0 = d == 0 ? z0 : d == 1 ? 1 - z1 : d == 4 ? 1 - x1 : x0, u1 = d == 0 ? z1 : d == 1 ? 1 - z0 : d == 4 ? 1 - x0 : x1;
                float v0 = d == 3 ? z0 : d == 2 ? 1 - z1 : 1 - y1, v1 = d == 3 ? z1 : d == 2 ? 1 - z0 : 1 - y0;
                quad(m, p, layer, u0, v0, u1, v1);
            } else {
                // peles: 1 bloco = textura inteira, sem esticar em partes pequenas
                float w = d < 2 ? z1 - z0 : x1 - x0, h = d == 2 || d == 3 ? z1 - z0 : y1 - y0;
                quad(m, p, layer, 0, 0, Math.min(1, w), Math.min(1, h));
            }
        }
    }

    /** Quadrado sempre de frente para a camera; r e u sao os eixos dela. */
    public void sprite(float x, float y, float z, float size, float spin, float[] r, float[] u, int layer) {
        l.need(36);
        float c = (float) Math.cos(spin) * size, s = (float) Math.sin(spin) * size;
        float ax = r[0] * c + u[0] * s, ay = r[1] * c + u[1] * s, az = r[2] * c + u[2] * s, bx = u[0] * c - r[0] * s, by = u[1] * c - r[1] * s, bz = u[2] * c - r[2] * s;
        int n = normal(0, 1, 0);
        vert(x - ax - bx, y - ay - by, z - az - bz, 0, 1, layer, n);
        vert(x + ax - bx, y + ay - by, z + az - bz, 1, 1, layer, n);
        vert(x + ax + bx, y + ay + by, z + az + bz, 1, 0, layer, n);
        vert(x - ax + bx, y - ay + by, z - az + bz, 0, 0, layer, n);
    }

    /** Vertices acumulados, 9 inteiros cada. Valem ate o proximo clear(). */
    public IntList data() { return l; }

    public int quads() { return l.n / 36; }
}
