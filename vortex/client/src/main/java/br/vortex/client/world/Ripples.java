package br.vortex.client.world;

import br.vortex.util.MathX;
import br.vortex.world.World;

/** Aneis que se abrem na agua por onde alguem passa. O desenho e feito no shader da agua. */
public final class Ripples {
    public static final int MAX = 14, LIFE = 50;
    /** x, y da superficie, z, forca; idade em ticks a parte. */
    private final double[][] list = new double[MAX][4];
    private final int[] age = new int[MAX];
    private int next;

    public Ripples() { java.util.Arrays.fill(age, LIFE); }

    public void add(double x, double z, double y, double force) {
        list[next] = new double[]{x, y, z, Math.min(1.6, force)};
        age[next] = 0;
        next = (next + 1) % MAX;
    }

    public void tick() { for (int i = 0; i < MAX; i++) if (age[i] < LIFE) age[i]++; }

    public int alive() {
        int n = 0;
        for (int a : age) if (a < LIFE) n++;
        return n;
    }

    /** Quatro numeros por anel: posicao relativa a camera no plano, idade em segundos e forca. */
    public float[] pack(double cx, double cz, double a) {
        float[] o = new float[MAX * 4];
        for (int i = 0; i < MAX; i++) if (age[i] < LIFE) {
            double t = (age[i] + a) / LIFE;
            o[i * 4] = (float) (list[i][0] - cx);
            o[i * 4 + 1] = (float) (list[i][2] - cz);
            o[i * 4 + 2] = (float) ((age[i] + a) / 20);
            o[i * 4 + 3] = (float) (list[i][3] * (1 - t) * (1 - t));
        }
        return o;
    }

    /** Altura da superficie se o corpo entre y e y+h corta a agua; NaN se esta todo fora ou todo dentro. */
    public static double surface(World w, double x, double y, double z, double h) {
        int bx = MathX.floor(x), bz = MathX.floor(z), y0 = MathX.floor(y), y1 = MathX.floor(y + h);
        if (!w.block(bx, y0, bz).fluid() || !w.loaded(bx, bz)) return Double.NaN;
        for (int k = y0; k <= y1 + 1; k++) if (!w.block(bx, k, bz).fluid()) return k <= y + h ? k - .1 : Double.NaN;
        return Double.NaN;
    }
}
