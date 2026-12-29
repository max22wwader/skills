package br.vortex.client.engine;

/** Matriz 4x4 em ordem de colunas, com o minimo de operacoes que o renderizador usa. */
public final class Mat4 {
    public final float[] m = new float[16];

    public Mat4() { identity(); }

    public Mat4 set(Mat4 o) {
        System.arraycopy(o.m, 0, m, 0, 16);
        return this;
    }

    public Mat4 identity() {
        java.util.Arrays.fill(m, 0);
        m[0] = m[5] = m[10] = m[15] = 1;
        return this;
    }

    public static Mat4 mul(Mat4 a, Mat4 b) {
        Mat4 r = new Mat4();
        for (int c = 0; c < 4; c++)
            for (int l = 0; l < 4; l++) {
                float s = 0;
                for (int k = 0; k < 4; k++) s += a.m[k * 4 + l] * b.m[c * 4 + k];
                r.m[c * 4 + l] = s;
            }
        return r;
    }

    public static Mat4 perspective(double fovY, double aspect, double near, double far) {
        Mat4 r = new Mat4();
        double f = 1 / Math.tan(fovY / 2);
        r.m[0] = (float) (f / aspect);
        r.m[5] = (float) f;
        r.m[10] = (float) ((far + near) / (near - far));
        r.m[11] = -1;
        r.m[14] = (float) (2 * far * near / (near - far));
        r.m[15] = 0;
        return r;
    }

    public static Mat4 ortho(double l, double r, double b, double t, double n, double f) {
        Mat4 o = new Mat4();
        o.m[0] = (float) (2 / (r - l));
        o.m[5] = (float) (2 / (t - b));
        o.m[10] = (float) (-2 / (f - n));
        o.m[12] = (float) (-(r + l) / (r - l));
        o.m[13] = (float) (-(t + b) / (t - b));
        o.m[14] = (float) (-(f + n) / (f - n));
        return o;
    }

    /** Vista a partir da origem olhando para (x,y,z). */
    public static Mat4 look(double x, double y, double z, double ux, double uy, double uz) {
        double l = Math.sqrt(x * x + y * y + z * z);
        x /= l;
        y /= l;
        z /= l;
        double sx = y * uz - z * uy, sy = z * ux - x * uz, sz = x * uy - y * ux, sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
        sx /= sl;
        sy /= sl;
        sz /= sl;
        double vx = sy * z - sz * y, vy = sz * x - sx * z, vz = sx * y - sy * x;
        Mat4 r = new Mat4();
        r.m[0] = (float) sx;
        r.m[4] = (float) sy;
        r.m[8] = (float) sz;
        r.m[1] = (float) vx;
        r.m[5] = (float) vy;
        r.m[9] = (float) vz;
        r.m[2] = (float) -x;
        r.m[6] = (float) -y;
        r.m[10] = (float) -z;
        return r;
    }

    public Mat4 translate(double x, double y, double z) {
        for (int i = 0; i < 4; i++) m[12 + i] += (float) (m[i] * x + m[4 + i] * y + m[8 + i] * z);
        return this;
    }

    public Mat4 scale(double x, double y, double z) {
        for (int i = 0; i < 4; i++) {
            m[i] *= (float) x;
            m[4 + i] *= (float) y;
            m[8 + i] *= (float) z;
        }
        return this;
    }

    private Mat4 rot(int a, int b, double deg) {
        float s = (float) Math.sin(Math.toRadians(deg)), c = (float) Math.cos(Math.toRadians(deg));
        for (int i = 0; i < 4; i++) {
            float p = m[a * 4 + i], q = m[b * 4 + i];
            m[a * 4 + i] = p * c + q * s;
            m[b * 4 + i] = q * c - p * s;
        }
        return this;
    }

    public Mat4 rotX(double d) { return rot(1, 2, d); }
    public Mat4 rotY(double d) { return rot(2, 0, d); }
    public Mat4 rotZ(double d) { return rot(0, 1, d); }

    public float tx(float x, float y, float z) { return m[0] * x + m[4] * y + m[8] * z + m[12]; }
    public float ty(float x, float y, float z) { return m[1] * x + m[5] * y + m[9] * z + m[13]; }
    public float tz(float x, float y, float z) { return m[2] * x + m[6] * y + m[10] * z + m[14]; }

    public Mat4 inverse() {
        double[] a = new double[16], inv = new double[16];
        for (int i = 0; i < 16; i++) {
            a[i] = m[i];
            inv[i] = i % 5 == 0 ? 1 : 0;
        }
        for (int c = 0; c < 4; c++) {
            int p = c;
            for (int r = c + 1; r < 4; r++) if (Math.abs(a[c * 4 + r]) > Math.abs(a[c * 4 + p])) p = r;
            for (int k = 0; k < 4 && p != c; k++) {
                double t = a[k * 4 + c];
                a[k * 4 + c] = a[k * 4 + p];
                a[k * 4 + p] = t;
                t = inv[k * 4 + c];
                inv[k * 4 + c] = inv[k * 4 + p];
                inv[k * 4 + p] = t;
            }
            double d = a[c * 4 + c];
            for (int k = 0; k < 4; k++) {
                a[k * 4 + c] /= d;
                inv[k * 4 + c] /= d;
            }
            for (int r = 0; r < 4; r++) {
                if (r == c) continue;
                double f = a[c * 4 + r];
                for (int k = 0; k < 4; k++) {
                    a[k * 4 + r] -= f * a[k * 4 + c];
                    inv[k * 4 + r] -= f * inv[k * 4 + c];
                }
            }
        }
        Mat4 o = new Mat4();
        for (int i = 0; i < 16; i++) o.m[i] = (float) inv[i];
        return o;
    }

    /** Planos do frustum {a,b,c,d} normalizados, apontando para dentro. */
    public float[][] planes() {
        float[][] p = new float[6][4];
        for (int i = 0; i < 6; i++) {
            int ax = i / 2;
            float s = (i & 1) == 0 ? 1 : -1;
            for (int c = 0; c < 4; c++) p[i][c] = m[c * 4 + 3] + s * m[c * 4 + ax];
            float l = (float) Math.sqrt(p[i][0] * p[i][0] + p[i][1] * p[i][1] + p[i][2] * p[i][2]);
            for (int c = 0; c < 4; c++) p[i][c] /= l;
        }
        return p;
    }

    public static boolean visible(float[][] pl, float x0, float y0, float z0, float x1, float y1, float z1) {
        for (float[] p : pl) if (p[0] * (p[0] > 0 ? x1 : x0) + p[1] * (p[1] > 0 ? y1 : y0) + p[2] * (p[2] > 0 ? z1 : z0) + p[3] < 0) return false;
        return true;
    }
}
