package br.vortex.client.audio;

import java.util.SplittableRandom;

/** Blocos de sintese: osciladores, ruido, filtros, cordas e envelopes. Tudo em mono, -1 a 1. */
public final class Synth {
    public static final int RATE = 44100;

    /** Curva em funcao do progresso 0 a 1. */
    public interface Curve {
        double at(double t);
    }

    public final float[] a;
    private final SplittableRandom r;

    public Synth(double seconds, long seed) {
        a = new float[(int) (seconds * RATE)];
        r = new SplittableRandom(seed);
    }

    public static Curve line(double... p) {
        return t -> {
            double x = Math.clamp(t, 0, 1) * (p.length - 1);
            int i = Math.min(p.length - 2, (int) x);
            return p.length == 1 ? p[0] : p[i] + (p[i + 1] - p[i]) * (x - i);
        };
    }

    /** Ataque rapido e queda exponencial. */
    public static Curve pluck(double attack, double decay) { return t -> Math.min(1, t / Math.max(1e-6, attack)) * Math.exp(-t * decay); }
    public static Curve swell(double p) { return t -> Math.pow(Math.sin(Math.PI * t), p); }

    private int at(double s) { return (int) (s * RATE); }

    public Synth sine(double start, double dur, Curve f, Curve amp) { return osc(start, dur, f, amp, 0); }
    public Synth saw(double start, double dur, Curve f, Curve amp) { return osc(start, dur, f, amp, 1); }
    public Synth tri(double start, double dur, Curve f, Curve amp) { return osc(start, dur, f, amp, 2); }

    private Synth osc(double start, double dur, Curve f, Curve amp, int kind) {
        int s = at(start), n = at(dur);
        double p = 0;
        for (int i = 0; i < n && s + i < a.length; i++) {
            double t = (double) i / n, q = f.at(t) / RATE;
            p += q;
            p -= Math.floor(p);
            double v = kind == 0 ? Math.sin(p * 2 * Math.PI) : kind == 1 ? 2 * p - 1 - blep(p, q) : 4 * Math.abs(p - .5) - 1;
            if (s + i >= 0) a[s + i] += (float) (v * amp.at(t));
        }
        return this;
    }

    /** Suaviza o degrau da dente de serra para nao gerar serrilhado digital. */
    private static double blep(double p, double q) {
        if (p < q) {
            double t = p / q;
            return t + t - t * t - 1;
        }
        if (p > 1 - q) {
            double t = (p - 1) / q;
            return t * t + t + t + 1;
        }
        return 0;
    }

    /** Ruido passado por um filtro de banda que se move. */
    public Synth noise(double start, double dur, Curve center, double q, Curve amp) {
        int s = at(start), n = at(dur);
        Svf f = new Svf();
        for (int i = 0; i < n && s + i < a.length; i++) {
            double t = (double) i / n;
            a[s + i] += (float) (f.band(r.nextDouble() * 2 - 1, center.at(t), q) * amp.at(t));
        }
        return this;
    }

    /** Filtro de estado variavel; estavel para cortes altos. */
    static final class Svf {
        double z1, z2;

        double band(double x, double fc, double q) {
            double g = Math.tan(Math.PI * Math.clamp(fc, 20, RATE * .45) / RATE), k = 1 / q, h = 1 / (1 + g * (g + k)), v1 = (z1 + g * (x - z2)) * h, v2 = z2 + g * v1;
            z1 = 2 * v1 - z1;
            z2 = 2 * v2 - z2;
            return v1 * k;
        }

        double low(double x, double fc, double q) {
            double g = Math.tan(Math.PI * Math.clamp(fc, 20, RATE * .45) / RATE), k = 1 / q, h = 1 / (1 + g * (g + k)), v1 = (z1 + g * (x - z2)) * h, v2 = z2 + g * v1;
            z1 = 2 * v1 - z1;
            z2 = 2 * v2 - z2;
            return v2;
        }
    }

    /**
     * Garganta: fonte dente de serra com ruido e aspereza, moldada por ressonancias (formantes).
     * rasp = batidas por segundo do ronco; formants = {freq, q, ganho} repetidos.
     */
    public Synth voice(double start, double dur, Curve pitch, Curve amp, double breath, double rasp, double raspDepth, double... formants) {
        int s = at(start), n = at(dur);
        double p = 0, w = 0;
        Svf[] f = new Svf[formants.length / 3];
        for (int i = 0; i < f.length; i++) f[i] = new Svf();
        double drift = 0;
        for (int i = 0; i < n && s + i < a.length; i++) {
            double t = (double) i / n;
            if (i % 64 == 0) drift = drift * .96 + (r.nextDouble() - .5) * .012;
            double q = pitch.at(t) * (1 + drift) / RATE;
            p += q;
            p -= Math.floor(p);
            w += rasp / RATE;
            double src = (2 * p - 1 - blep(p, q)) * (1 - breath) + (r.nextDouble() * 2 - 1) * breath;
            src *= 1 - raspDepth * (.5 + .5 * Math.cos(w * 2 * Math.PI));
            double v = 0;
            for (int k = 0; k < f.length; k++) v += f[k].band(src, formants[k * 3], formants[k * 3 + 1]) * formants[k * 3 + 2];
            a[s + i] += (float) (v * amp.at(t));
        }
        return this;
    }

    /** Corda dedilhada (Karplus-Strong). bright 0 a 1. */
    public Synth string(double start, double hz, double dur, double amp, double bright) {
        int s = at(start), n = at(dur), len = Math.max(2, (int) (RATE / hz));
        double frac = RATE / hz - len;
        double[] d = new double[len];
        double lp = 0;
        for (int i = 0; i < len; i++) {
            lp += (r.nextDouble() * 2 - 1 - lp) * (.25 + bright * .7);
            d[i] = lp;
        }
        double prev = 0, all = 0, damp = Math.pow(.001, 1 / (dur * hz)), keep = .5 + bright * .38;
        for (int i = 0, k = 0; i < n && s + i < a.length; i++, k = (k + 1) % len) {
            double x = d[k], y = (x * keep + prev * (1 - keep)) * damp;
            prev = x;
            // passa-tudo: afina a corda entre amostras
            double c = (1 - frac) / (1 + frac), o = c * y + all;
            all = y - c * o;
            d[k] = o;
            double fade = i > n * .8 ? (n - i) / (n * .2) : 1;
            if (s + i >= 0) a[s + i] += (float) (x * amp * fade);
        }
        return this;
    }

    public Synth lowpass(double hz) {
        Svf f = new Svf();
        for (int i = 0; i < a.length; i++) a[i] = (float) f.low(a[i], hz, .7);
        return this;
    }

    public Synth drive(double k) {
        for (int i = 0; i < a.length; i++) a[i] = (float) Math.tanh(a[i] * k);
        return this;
    }

    /** Sala: quatro ecos com realimentacao, tempos primos entre si. */
    public Synth reverb(double mix, double decay) {
        int[] len = {1557, 1867, 2203, 2671};
        double[][] b = new double[4][];
        double[] lp = new double[4];
        for (int i = 0; i < 4; i++) b[i] = new double[(int) (len[i] * 1.25)];
        for (int i = 0; i < a.length; i++) {
            double x = a[i], o = 0;
            for (int k = 0; k < 4; k++) {
                int p = i % b[k].length;
                double v = b[k][p];
                lp[k] += (v - lp[k]) * .45;
                b[k][p] = x + lp[k] * decay;
                o += v;
            }
            a[i] = (float) (x * (1 - mix * .4) + o * .25 * mix);
        }
        return this;
    }

    public Synth normalize(double peak) {
        float m = 1e-6f;
        for (float v : a) m = Math.max(m, Math.abs(v));
        float k = (float) (peak / m);
        for (int i = 0; i < a.length; i++) a[i] *= k;
        // sem estalo no comeco e no fim
        int e = Math.min(a.length / 2, 90);
        for (int i = 0; i < e; i++) {
            a[i] *= i / (float) e;
            a[a.length - 1 - i] *= i / (float) e;
        }
        return this;
    }

    /** Emenda o fim com o comeco para repetir sem corte. */
    public float[] loop(double seconds) {
        int k = at(seconds);
        float[] o = java.util.Arrays.copyOf(a, a.length - k);
        for (int i = 0; i < k; i++) {
            double t = (double) i / k;
            o[i] = (float) (a[i] * Math.sqrt(t) + a[a.length - k + i] * Math.sqrt(1 - t));
        }
        return o;
    }

    public SplittableRandom random() { return r; }
}
