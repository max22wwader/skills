package br.vortex.client.audio;

import static br.vortex.client.audio.Synth.line;
import static br.vortex.client.audio.Synth.pluck;
import static br.vortex.client.audio.Synth.swell;

import br.vortex.client.audio.Synth.Curve;
import br.vortex.entity.EntityType;
import java.util.SplittableRandom;

/** Voz de cada criatura, inspirada no canto e no ronco dos bichos de verdade. */
final class Voices {
    private Voices() {}

    static float[] make(String k, long seed, int variant) {
        boolean hurt = k.endsWith("_dor"), die = k.endsWith("_morre");
        String key = hurt ? k.substring(0, k.length() - 4) : die ? k.substring(0, k.length() - 6) : k;
        EntityType t = null;
        for (EntityType e : EntityType.values()) if (e.key.equals(key)) t = e;
        if (t == null) throw new IllegalArgumentException("voz desconhecida: " + k);
        // dor: mais curta e aguda; morte: mais longa e cadente
        double d = hurt ? .55 : die ? 1.35 : 1, fall = die ? .55 : 1;
        SplittableRandom r = new SplittableRandom(seed);
        double p = (hurt ? 1.28 : die ? .92 : 1) * (.95 + r.nextDouble() * .1);
        Synth s = new Synth(3.4 * Math.max(.6, d), seed);
        switch (t) {
            case PORCO -> {
                int n = hurt ? 1 : 2 + variant % 2;
                for (int i = 0; i < n; i++) s.voice(i * .22 * d, (hurt ? .35 : .18) * d, line(95 * p, (hurt ? 420 : 150) * p, 90 * p * fall), swell(.8), .35, 38, .75, 480, 3, 1, 1150, 4, .8, 2300, 5, .3);
            }
            case VACA -> s.voice(0, 1.5 * d, line(98 * p, 138 * p, 142 * p, 128 * p, 92 * p * fall), line(0, .8, 1, .9, 0), .08, 0, 0, 260, 3, 1, 640, 4, .8, 1700, 5, .2);
            case GALINHA -> {
                // cacarejo: notas curtas e uma longa que sobe
                int n = hurt ? 1 : die ? 2 : 3 + variant % 2;
                for (int i = 0; i < n; i++) {
                    boolean last = i == n - 1 && (hurt || variant % 2 == 0);
                    s.voice(i * .17 * d, (last ? .34 : .085) * d, last ? line(480 * p, 930 * p, 760 * p * fall) : line(540 * p, 450 * p), swell(.55), .22, last ? 60 : 0, .45, 1150, 4, 1, 2350, 5, .9, 3600, 5, .3);
                }
            }
            case OVELHA -> s.voice(0, .95 * d, t0 -> p * (1 - (1 - fall) * t0) * (300 + 60 * Math.sin(Math.PI * Math.min(1, t0 * 1.4)) + 16 * Math.sin(t0 * d * 62)), t0 -> Math.sin(Math.PI * Math.pow(t0, .6)) * (.72 + .28 * Math.sin(t0 * d * 62)), .2, 24, .55, 720, 3, 1, 1650, 4, .9, 2700, 5, .35);
            case CAPIVARA -> {
                for (int i = 0; i < (hurt ? 2 : 4); i++) s.voice(i * .13 * d, .09 * d, line(620 * p, 940 * p, 780 * p * fall), swell(1), .12, 0, 0, 1000, 5, 1, 2200, 5, .5);
            }
            case ANTA -> {
                s.sine(0, .6 * d, line(1150 * p, 2100 * p, 1700 * p, 1350 * p * fall), t0 -> .7 * Math.sin(Math.PI * t0)).noise(0, .5 * d, line(2600), 4, t0 -> .15 * Math.sin(Math.PI * t0));
            }
            case TAMANDUA -> s.noise(0, .5 * d, line(700 * p, 1300 * p, 500 * p * fall), 1.5, swell(1.2)).voice(0, .4 * d, line(80 * p, 60 * p), swell(1), .5, 30, .6, 350, 3, .8);
            case MACACO -> {
                int n = hurt || die ? 1 : 4;
                for (int i = 0; i < n; i++) s.voice(i * .24, (n == 1 ? .5 * d : .17), line(380 * p, (520 + i * 70) * p, 420 * p * fall), swell(.8), .1, 0, 0, 760, 5, 1, 1450, 5, .7);
            }
            case ARARA -> {
                for (int i = 0; i < (hurt ? 1 : 2); i++) s.voice(i * .42, .34 * d, line(760 * p, 1120 * p, 980 * p, 700 * p * fall), swell(.6), .35, 88, .7, 1700, 3, 1, 3100, 4, .8);
            }
            case TUCANO -> {
                for (int i = 0; i < (hurt ? 2 : 5); i++) s.voice(i * .19, .12 * d, line(330 * p, 290 * p * fall), swell(.7), .15, 70, .8, 900, 4, 1, 1900, 5, .5);
            }
            case LOBO_GUARA -> s.voice(0, .55 * d, line(210 * p, 330 * p, 270 * p, 190 * p * fall), pluck(.1, 2.6), .25, 0, 0, 520, 3, 1, 1100, 4, .7, 2500, 5, .2).reverb(.35, .6);
            case ONCA -> {
                // esturro: serie de roncos que acelera e cai
                int n = hurt ? 1 : 5;
                for (int i = 0; i < n; i++) {
                    double g = 1 - Math.abs(i - 2) * .18;
                    s.voice(i * .3 * d, .24 * d, line(82 * p, 118 * p, 74 * p * fall), t0 -> g * Math.sin(Math.PI * Math.pow(t0, .7)), .38, 31, .65, 300, 2.5, 1, 720, 3, .8, 1500, 4, .3);
                }
            }
            case PANTERA -> s.voice(0, 1.3 * d, line(70 * p, 128 * p, 112 * p, 60 * p * fall), line(0, .7, 1, .6, 0), .42, 27, .6, 260, 2.5, 1, 640, 3, .9, 1900, 4, .35);
            case JACARE -> s.voice(0, 1.4 * d, line(42 * p, 52 * p, 40 * p * fall), swell(.7), .2, 19, .8, 130, 2, 1, 320, 3, .6).noise(0, 1.2 * d, line(2600, 1800), .8, t0 -> .22 * Math.sin(Math.PI * t0));
            case PEIXE -> {
                for (int i = 0; i < 4; i++) s.sine(i * .06, .07, line((420 + r.nextDouble() * 300) * p, 900 * p), swell(1));
            }
            case SAPO -> {
                for (int i = 0; i < (hurt ? 1 : 3); i++) s.voice(i * .26, .17 * d, line(190 * p, 240 * p, 180 * p * fall), swell(.6), .1, 55, .85, 620, 4, 1, 1400, 5, .5);
            }
            case TARTARUGA -> {
                s.noise(0, .5 * d, line(1500 * p, 2600 * p, 1200 * p * fall), 1.2, swell(1.2));
            }
            case TOCO_VIVO -> s.voice(0, .9 * d, line(64 * p, 88 * p, 50 * p * fall), swell(.7), .3, 13, .9, 210, 4, 1, 540, 6, .9, 980, 7, .5).noise(.1, .5, line(700, 300), 3, t0 -> .5 * Math.sin(Math.PI * t0));
            case VULTO -> s.voice(0, 1.7 * d, line(150 * p, 210 * p, 180 * p, 120 * p * fall), swell(1), .72, 0, 0, 620, 7, 1, 1230, 9, .9, 2900, 9, .4).reverb(.8, .8);
            case ESPINHACO -> {
                for (int i = 0; i < 9; i++) s.noise(i * .045 * d, .03, line((1900 + i * 120) * p), 4, pluck(.03, 5));
                s.voice(0, .5 * d, line(120 * p, 150 * p, 90 * p * fall), swell(1), .4, 42, .7, 500, 4, .8);
            }
            case LAMACENTO -> {
                for (int i = 0; i < 4; i++) s.sine(i * .12 * d, .2, line(70 * p, 160 * p, 60 * p * fall), swell(1));
                s.noise(0, .7 * d, line(320, 180), 1, swell(1));
            }
            case MARIPOSA_LUME -> {
                s.saw(0, .8 * d, t0 -> (92 + 12 * Math.sin(t0 * 21)) * p, t0 -> .25 * Math.sin(Math.PI * t0)).sine(0, .8 * d, t0 -> (1560 + 200 * Math.sin(t0 * 33)) * p, t0 -> .3 * Math.sin(Math.PI * t0));
            }
            case PEIXE_BREU -> s.voice(0, .9 * d, line(76 * p, 130 * p, 60 * p * fall), swell(.8), .3, 22, .7, 300, 3, 1).lowpass(700).reverb(.6, .7);
            case CASCA_OCA -> {
                for (int i = 0; i < 5; i++) {
                    double f = (420 + r.nextInt(4) * 130) * p;
                    s.tri(i * .1 * d, .12, line(f, f * .8), pluck(.01, 6)).noise(i * .1 * d, .03, line(1500), 3, pluck(.02, 5));
                }
                s.voice(0, .7 * d, line(110 * p, 90 * p * fall), swell(1), .75, 0, 0, 700, 6, 1);
            }
            case BRASINO -> {
                for (int i = 0; i < (hurt ? 1 : 3); i++) s.voice(i * .13, .12 * d, line(520 * p, 760 * p, 560 * p * fall), swell(.7), .25, 60, .5, 1300, 4, 1, 2600, 5, .6);
                s.noise(0, .5 * d, line(3000, 1400), 1, t0 -> .3 * Math.sin(Math.PI * t0));
            }
            case CARCARA_CINZA -> s.voice(0, .7 * d, line(1250 * p, 1500 * p, 1150 * p, 900 * p * fall), swell(.6), .3, 64, .6, 2100, 3, 1, 3600, 4, .6);
            case FORNALHEIRO -> s.voice(0, 1.3 * d, line(50 * p, 68 * p, 44 * p * fall), swell(.6), .4, 16, .8, 170, 2, 1, 420, 3, .8).noise(0, 1.1 * d, line(600, 1500, 400), .9, t0 -> .4 * Math.sin(Math.PI * t0));
            case ALMA_PENADA -> s.voice(0, 1.9 * d, t0 -> (300 + 60 * Math.sin(t0 * 5) + 14 * Math.sin(t0 * 60)) * p * (1 - (1 - fall) * t0), swell(.9), .35, 0, 0, 700, 7, 1, 1150, 8, .8).reverb(.85, .82);
            case GUARDIAO_BURITI -> big(s, p, d, fall, 44, .3, 12, 180, 460, 900);
            case MAE_BREU -> s.voice(0, 2 * d, line(180 * p, 330 * p, 260 * p, 140 * p * fall), swell(.7), .45, 24, .35, 640, 5, 1, 1350, 6, .9, 2800, 7, .5).voice(0, 2 * d, line(90 * p, 120 * p, 70 * p * fall), swell(.7), .3, 0, 0, 260, 3, .8).reverb(.85, .82);
            case SENHOR_BRASEIRO -> big(s, p, d, fall, 38, .42, 23, 160, 390, 1200);
            default -> person(s, t, p, d, r, hurt || die, fall);
        }
        float[] a = s.loud(SoundForge.level("voz_" + k)).a;
        int end = a.length;
        while (end > 2000 && Math.abs(a[end - 1]) < .002f) end--;
        return java.util.Arrays.copyOf(a, end);
    }

    private static void big(Synth s, double p, double d, double fall, double f, double breath, double rasp, double f1, double f2, double f3) {
        Curve c = line(f * p, f * 1.7 * p, f * 1.5 * p, f * .9 * p * fall);
        s.voice(0, 2 * d, c, line(0, 1, .9, .7, 0), breath, rasp, .6, f1, 2, 1, f2, 3, .8, f3, 4, .35).sine(0, 1.8 * d, line(f, f * .7), swell(.6))
                // caixa pequena nao toca 40 Hz: o rosnado medio carrega a voz
                .voice(0, 1.9 * d, t -> 2.5 * c.at(t), line(0, .8, 1, .6, 0), breath + .2, rasp * 1.5, .7, f2 * 1.5, 3, 1, f3 * 1.4, 4, .8, 2300, 5, .4).drive(1.5).reverb(.6, .75);
    }

    /** Morador: resmungo com silabas e melodia de pergunta. */
    private static void person(Synth s, EntityType t, double p, double d, SplittableRandom r, boolean cry, double fall) {
        double base = switch (t) {
            case NPC_FERREIRA, NPC_CONTADOR -> 185;
            case NPC_CURANDEIRA -> 205;
            case NPC_GUARDA -> 98;
            default -> 120;
        } * p;
        double[][] vowels = {{700, 1200}, {450, 1900}, {320, 2300}, {480, 900}, {340, 760}};
        int n = cry ? 1 : 3 + r.nextInt(3);
        double at = 0;
        for (int i = 0; i < n; i++) {
            double[] v = vowels[cry ? 0 : r.nextInt(5)];
            double len = cry ? .4 * d : .11 + r.nextDouble() * .09, f = base * (.92 + r.nextDouble() * .22 + (i == n - 1 ? .12 : 0));
            s.voice(at, len, line(f, f * 1.08, f * .94 * fall), swell(.5), .07, 0, 0, v[0], 5, 1, v[1], 7, .6, 2700, 8, .22);
            at += len * .92 + (r.nextInt(3) == 0 ? .05 : 0);
        }
    }
}
