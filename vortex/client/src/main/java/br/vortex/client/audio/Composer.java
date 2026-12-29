package br.vortex.client.audio;

import static br.vortex.client.audio.Synth.line;

import java.util.SplittableRandom;

/** Compoe musicas originais nos modos do cancioneiro brasileiro: mixolidio nordestino, dorico, lidio e frigio para o Braseiro. */
public final class Composer {
    public enum Mood { MENU, DIA, NOITE, CAVERNA, BRASEIRO, CHEFE }

    private Composer() {}

    // graus em semitons
    private static final int[] NORDESTE = {0, 2, 4, 6, 7, 9, 10}, DORICO = {0, 2, 3, 5, 7, 9, 10}, MAIOR = {0, 2, 4, 5, 7, 9, 11}, FRIGIO = {0, 1, 4, 5, 7, 8, 10};

    private static double hz(int root, int[] mode, int deg) {
        int o = Math.floorDiv(deg, 7);
        return 440 * Math.pow(2, (root - 69 + o * 12 + mode[Math.floorMod(deg, 7)]) / 12.0);
    }

    /** Peca completa em mono, repetivel. */
    public static float[] compose(Mood m, long seed) {
        SplittableRandom r = new SplittableRandom(seed * 7919 + m.ordinal());
        int[] mode = switch (m) {
            case MENU, DIA -> r.nextInt(2) == 0 ? NORDESTE : MAIOR;
            case NOITE, CAVERNA -> DORICO;
            default -> FRIGIO;
        };
        double bpm = switch (m) {
            case MENU -> 84;
            case DIA -> 76 + r.nextInt(16);
            case NOITE -> 58;
            case CAVERNA -> 46;
            case BRASEIRO -> 66;
            case CHEFE -> 132;
        };
        int root = switch (m) {
            case MENU -> 50;
            case DIA -> 48 + r.nextInt(6);
            case NOITE -> 45 + r.nextInt(5);
            case CAVERNA -> 41;
            case BRASEIRO -> 40;
            case CHEFE -> 43;
        };
        double beat = 60 / bpm;
        int bars = m == Mood.CHEFE ? 24 : 20;
        double len = bars * 4 * beat;
        Synth s = new Synth(len + 3, seed);
        int[][] prog = switch (m) {
            case MENU, DIA -> new int[][]{{0, 3, 0, 4}, {0, 5, 3, 4}, {0, 6, 3, 0}};
            case NOITE, CAVERNA -> new int[][]{{0, 6, 3, 0}, {0, 2, 6, 3}};
            default -> new int[][]{{0, 1, 0, 6}, {0, 1, 3, 1}};
        };
        int[] ch = prog[r.nextInt(prog.length)];
        // motivo de duas frases que volta variado: da memoria a melodia
        int[] motif = motif(r), answer = motif(r);
        for (int b = 0; b < bars; b++) {
            double t0 = b * 4 * beat;
            int c = ch[b % ch.length];
            boolean intro = b < 2, rest = b >= bars - 2;
            pad(s, t0, 4 * beat, root, mode, c, m);
            if (m == Mood.MENU || m == Mood.DIA) {
                viola(s, r, t0, beat, root, mode, c, intro ? .3 : .42);
                if (!intro) bass(s, t0, beat, root, mode, c, .5);
                if (b >= 4 && !rest) baiao(s, r, t0, beat, m == Mood.MENU ? .5 : .34);
                if (b >= 2 && !rest && b % 8 < 6) flute(s, t0, beat, root + 12, mode, c, b % 4 < 2 ? motif : answer, .3);
            } else if (m == Mood.NOITE) {
                if (b % 2 == 0) for (int i = 0; i < 4; i++) s.string(t0 + i * beat * 1.5, hz(root, mode, c + new int[]{0, 4, 7, 9}[i]), 3, .32, .45);
                if (b >= 3 && b % 5 < 3 && !rest) flute(s, t0, beat, root + 12, mode, c, answer, .2);
            } else if (m == Mood.CAVERNA) {
                for (int i = 0; i < 3; i++) if (r.nextInt(3) > 0) marimba(s, t0 + r.nextInt(8) * beat / 2, hz(root + 24, mode, c + r.nextInt(5) * 2), .25);
            } else if (m == Mood.BRASEIRO) {
                berimbau(s, r, t0, beat, hz(root + 12, mode, 0), .4);
                if (b % 4 == 3) s.sine(t0 + 2 * beat, 2 * beat, line(hz(root, mode, 1), hz(root, mode, 0)), t -> .4 * Math.sin(Math.PI * t));
                drum(s, t0, 62, .5);
                drum(s, t0 + 2.5 * beat, 56, .35);
            } else {
                for (int i = 0; i < 16; i++) {
                    double t = t0 + i * beat / 4;
                    if (i % 4 == 0 || i == 6 || i == 11 || i == 14) drum(s, t, i % 8 == 0 ? 58 : 86, i % 4 == 0 ? .8 : .5);
                    s.noise(t, .04, line(i % 2 == 0 ? 6500 : 4800), 2, x -> (i(x)) * .16);
                }
                for (int i = 0; i < 8; i++) s.string(t0 + i * beat / 2, hz(root - 12, mode, c + (i % 4 == 3 ? 1 : 0)), .5, .55, .7);
                if (b >= 2) for (int i = 0; i < 8; i++) if (motif[i] > -90) s.string(t0 + i * beat / 2, hz(root + 12, mode, c + motif[i]), .7, .4, .85);
                if (b % 8 == 7) s.voice(t0, 4 * beat, line(hz(root, mode, 0), hz(root, mode, 1), hz(root, mode, 0)), Synth.swell(1), .1, 0, 0, 420, 3, .7, 900, 4, .5);
            }
        }
        if (m == Mood.CAVERNA || m == Mood.BRASEIRO) s.reverb(.75, .84);
        else if (m == Mood.CHEFE) s.reverb(.2, .5);
        else s.reverb(.42, .68);
        return s.normalize(.62).loop(3);
    }

    private static double i(double x) { return Math.exp(-x * 6); }

    /** Oito colcheias; -99 = pausa. Anda por graus vizinhos, com um salto. */
    private static int[] motif(SplittableRandom r) {
        int[] o = new int[8];
        int d = new int[]{0, 2, 4}[r.nextInt(3)];
        for (int i = 0; i < 8; i++) {
            boolean play = i == 0 || r.nextInt(10) < (i % 2 == 0 ? 8 : 5);
            o[i] = play ? d : -99;
            if (play) d = Math.clamp(d + (r.nextInt(6) == 0 ? 3 : r.nextInt(3) - 1) * (r.nextInt(2) * 2 - 1), -2, 8);
        }
        return o;
    }

    private static void pad(Synth s, double t, double d, int root, int[] mode, int c, Mood m) {
        double g = m == Mood.CHEFE ? .06 : m == Mood.CAVERNA || m == Mood.BRASEIRO ? .16 : .1;
        for (int k : new int[]{0, 2, 4, 7}) {
            double f = hz(root, mode, c + k);
            s.tri(t, d * 1.25, x -> f * (1 + .002 * Math.sin(x * 40)), x -> g * Math.min(1, x * 5) * Math.min(1, (1 - x) * 5));
            if (m != Mood.CAVERNA) s.sine(t, d * 1.25, line(f * 1.004), x -> g * .7 * Math.min(1, x * 5) * Math.min(1, (1 - x) * 5));
        }
    }

    /** Viola caipira: ponteio em tercas com cordas dobradas. */
    private static void viola(Synth s, SplittableRandom r, double t0, double beat, int root, int[] mode, int c, double g) {
        int[] pat = {0, 4, 7, 9, 7, 4, 2, 4};
        for (int i = 0; i < 8; i++) {
            if (r.nextInt(9) == 0) continue;
            double f = hz(root, mode, c + pat[i]), t = t0 + i * beat / 2 + r.nextDouble() * .008, a = g * (i % 4 == 0 ? 1 : .72);
            s.string(t, f, 1.7, a, .62).string(t + .006, f * 2.003, 1.2, a * .45, .75);
        }
    }

    private static void bass(Synth s, double t0, double beat, int root, int[] mode, int c, double g) {
        double f = hz(root - 12, mode, c), q = hz(root - 12, mode, c + 4);
        s.string(t0, f, 1.4, g, .25).string(t0 + 1.5 * beat, f, .8, g * .7, .25).string(t0 + 2.5 * beat, q, 1, g * .75, .25);
    }

    /** Pifano: seno com sopro, portamento curto e vibrato. */
    private static void flute(Synth s, double t0, double beat, int root, int[] mode, int c, int[] motif, double g) {
        for (int i = 0; i < 8; i++) {
            if (motif[i] < -90) continue;
            int n = 1;
            while (i + n < 8 && motif[i + n] < -90) n++;
            double f = hz(root, mode, c + motif[i]), d = n * beat / 2 * .94;
            s.sine(t0 + i * beat / 2, d, x -> f * (1 - .03 * Math.exp(-x * 30) + (x > .35 ? .006 * Math.sin(x * d * 34) : 0)), x -> g * Math.min(1, x * d * 22) * Math.min(1, (1 - x) * 9))
                .sine(t0 + i * beat / 2, d, x -> f * 2, x -> g * .22 * Math.min(1, x * d * 22) * Math.min(1, (1 - x) * 9)).noise(t0 + i * beat / 2, d, line(f * 2), 6, x -> g * .3 * Math.min(1, x * 20) * (1 - x));
        }
    }

    private static void drum(Synth s, double t, double f, double g) { s.sine(t, .34, line(f * 1.9, f, f * .8), x -> g * Math.exp(-x * 5)).noise(t, .03, line(900), 1, x -> g * .5 * Math.exp(-x * 5)); }

    /** Zabumba e triangulo em levada de baiao. */
    private static void baiao(Synth s, SplittableRandom r, double t0, double beat, double g) {
        for (int h = 0; h < 2; h++) {
            double t = t0 + h * 2 * beat;
            drum(s, t, 66, g);
            drum(s, t + 1.5 * beat, 64, g * .8);
            s.noise(t + beat, .07, line(1700), 1.4, x -> g * .5 * Math.exp(-x * 5));
            for (int i = 0; i < 8; i++) {
                double a = g * (i % 4 == 2 ? .3 : .13), d = i % 4 == 2 ? .22 : .05, tt = t + i * beat / 4;
                s.sine(tt, d, line(5230), x -> a * Math.exp(-x * 5)).sine(tt, d, line(7710), x -> a * .6 * Math.exp(-x * 6));
            }
        }
        if (r.nextInt(4) == 0) for (int i = 0; i < 3; i++) drum(s, t0 + 3.25 * beat + i * beat / 4, 90 - i * 8, g * .5);
    }

    private static void marimba(Synth s, double t, double f, double g) { s.sine(t, 1.2, line(f), x -> g * Math.exp(-x * 7)).sine(t, .3, line(f * 3.9), x -> g * .4 * Math.exp(-x * 8)); }

    private static void berimbau(Synth s, SplittableRandom r, double t0, double beat, double f, double g) {
        double[] on = {0, .5, 1, 1.75, 2, 2.5, 3.25};
        for (int i = 0; i < on.length; i++) {
            if (r.nextInt(6) == 0) continue;
            double q = i % 3 == 1 ? f * 1.122 : f;
            s.string(t0 + on[i] * beat, q, .8, g * (i == 0 ? 1 : .7), .9).noise(t0 + on[i] * beat, .02, line(3200), 2, x -> g * .6 * Math.exp(-x * 5));
        }
    }
}
