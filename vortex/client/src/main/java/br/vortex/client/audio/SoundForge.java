package br.vortex.client.audio;

import static br.vortex.client.audio.Synth.line;
import static br.vortex.client.audio.Synth.pluck;
import static br.vortex.client.audio.Synth.swell;

import br.vortex.entity.EntityType;
import java.util.ArrayList;
import java.util.List;
import java.util.SplittableRandom;

/** Receita de cada som do jogo. Nenhum arquivo de audio: tudo nasce destas formulas. */
public final class SoundForge {
    private SoundForge() {}

    private static final String[] MATS = {"pedra", "terra", "areia", "madeira", "folha", "vidro", "metal", "lama"};

    /** Todas as chaves de efeito, para pre-carga e testes. */
    public static List<String> keys() {
        List<String> l = new ArrayList<>(List.of("clique", "passa", "item", "fabrica", "nivel", "lugar", "aviso", "arco", "bau", "berrante", "chefe", "coleta", "comer", "mastiga", "beber", "flecha_bate", "golpe", "magia", "moeda", "morte", "porta",
            "portal", "quebra_item", "vestir", "agua", "lava", "fogo", "jogador_dano", "ataque", "trovao", "totem_batata", "renasce", "critico", "forja", "chia", "falha", "onda", "escudo", "mergulho", "vento", "crepita", "rede", "amanhece", "entardece", "combina", "arvore_range", "arvore_tomba", "feito_0", "feito_1", "feito_2", "feito_3", "feito_4"));
        for (String m : MATS) l.addAll(List.of("quebra_" + m, "coloca_" + m, "bate_" + m, "passo_" + m));
        for (EntityType t : EntityType.values()) if (t.living() && t != EntityType.JOGADOR) l.addAll(List.of("voz_" + t.key, "voz_" + t.key + "_dor", "voz_" + t.key + "_morre"));
        return l;
    }

    public static final List<String> LOOPS = List.of("amb_dia", "amb_noite", "amb_chuva", "amb_rio", "amb_caverna", "amb_vento", "amb_fogo", "amb_braseiro");

    /** Quantas variacoes gerar para que repeticoes nao cansem. */
    public static int variants(String k) { return k.startsWith("passo_") || k.startsWith("bate_") ? 4 : k.startsWith("quebra_") || k.startsWith("voz_") && !k.endsWith("_morre") || k.equals("golpe") || k.equals("mastiga") || k.equals("crepita") ? 3 : 1; }

    /** Volume percebido de cada som, em dB. O papel do som decide: chefe domina, passo quase some. */
    public static double level(String k) {
        if (k.startsWith("voz_")) {
            String t = k.replaceAll("^voz_|_dor$|_morre$", "");
            for (EntityType e : EntityType.values()) if (e.key.equals(t)) return switch (e.cat) {
                case CHEFE -> -12;
                case NPC -> -19;
                case MONSTRO -> e == EntityType.LAMACENTO ? -20 : -17;
                default -> e.temper == EntityType.Temper.PREDADOR ? -16 : e.h < .7 ? -21 : -18;
            };
        }
        int u = k.indexOf('_');
        if (u > 0 && List.of(MATS).contains(k.substring(u + 1))) return (k.endsWith("lama") ? -3 : 0) + switch (k.substring(0, u)) {
            case "quebra" -> -20;
            case "coloca" -> -23;
            case "bate" -> -25;
            default -> -27;
        };
        return switch (k) {
            case "passa" -> -35;
            case "item" -> -32;
            case "clique" -> -28;
            case "coleta" -> -25;
            case "amb_braseiro" -> -24;
            case "comer", "mastiga", "beber", "amb_fogo" -> -23;
            case "vento", "chia", "vestir", "bau", "porta", "fabrica", "lava", "falha", "rede", "amb_caverna" -> -22;
            case "flecha_bate", "crepita", "amb_vento" -> -21;
            case "nivel", "lugar", "aviso", "combina", "quebra_item", "magia", "jogador_dano", "morte", "berrante" -> -17;
            case "feito_0", "feito_1", "feito_2" -> -17;
            case "feito_3" -> -16;
            case "feito_4" -> -15;
            case "critico", "renasce", "escudo" -> -16;
            case "totem_batata", "chefe", "onda" -> -12;
            case "arvore_range" -> -19;
            case "arvore_tomba" -> -13;
            case "trovao" -> -11;
            default -> -20;
        };
    }

    public static float[] make(String k, int variant) {
        long seed = k.hashCode() * 31L + variant;
        if (k.startsWith("voz_")) return Voices.make(k.substring(4), seed, variant);
        int u = k.indexOf('_');
        if (u > 0 && List.of(MATS).contains(k.substring(u + 1))) return material(k.substring(0, u), k.substring(u + 1), seed);
        SplittableRandom r = new SplittableRandom(seed);
        return switch (k) {
            case "clique" -> new Synth(.09, seed).tri(0, .05, line(720, 420), pluck(.02, 7)).noise(0, .02, line(2600), 2, pluck(.05, 5)).loud(level(k)).a;
            case "passa" -> new Synth(.05, seed).tri(0, .04, line(540, 620), pluck(.05, 6)).loud(level(k)).a;
            case "item" -> new Synth(.08, seed).tri(0, .06, line(300, 460), pluck(.05, 6)).noise(0, .05, line(1200), 1.5, pluck(.1, 6)).loud(level(k)).a;
            case "fabrica" -> {
                Synth s = new Synth(.42, seed);
                for (int i = 0; i < 3; i++) s.noise(i * .1, .07, line(900 + i * 300), 3, pluck(.02, 7)).tri(i * .1, .08, line(260 + i * 60, 180), pluck(.02, 6));
                yield s.loud(level(k)).a;
            }
            case "nivel" -> chime(seed, 1.5, .5, 392, 494, 587, 784, 988);
            case "lugar" -> chime(seed, 2.4, .32, 293.7, 440, 587.3);
            case "amanhece" -> chime(seed, 2.6, .34, 293.7, 370, 440, 587.3, 740);
            case "entardece" -> chime(seed, 2.8, .4, 587.3, 440, 349.2, 293.7);
            case "combina" -> chime(seed, .5, .28, 659, 988);
            case "rede" -> new Synth(1.6, seed).voice(0, .7, line(150, 230, 170), swell(.9), .3, 40, .7, 520, 5, 1, 1200, 6, .4).voice(.8, .7, line(140, 200, 150), swell(.9), .3, 38, .7, 480, 5, 1, 1100, 6, .4).noise(0, 1.4, line(500, 900, 400), 1, swell(1)).loud(level(k)).a;
            // conquista: quanto mais rara, mais notas e mais longa
            case "feito_0" -> chime(seed, 1.1, .34, 440, 659.3, 880);
            case "feito_1" -> chime(seed, 1.4, .4, 440, 554.4, 659.3, 880);
            case "feito_2" -> chime(seed, 1.8, .46, 392, 493.9, 587.3, 784, 987.8);
            case "feito_3" -> chime(seed, 2.3, .5, 349.2, 440, 523.3, 698.5, 880, 1046.5);
            case "feito_4" -> chime(seed, 3, .56, 293.7, 440, 587.3, 740, 880, 1174.7, 1480);
            case "aviso" -> chime(seed, 1, .4, 587, 880);
            case "arco" -> new Synth(.35, seed).string(0, 150, .3, .9, .5).noise(0, .2, line(1800, 500), 1.2, pluck(.02, 7)).loud(level(k)).a;
            case "bau" -> new Synth(.6, seed).voice(0, .35, line(90, 160, 120), swell(.7), .25, 34, .8, 420, 5, 1, 900, 6, .6).noise(.32, .1, line(300), 1.5, pluck(.02, 6)).loud(level(k)).a;
            case "berrante" -> new Synth(2.6, seed).voice(0, 2.4, line(110, 147, 146, 148, 147, 196, 194, 140), line(0, .8, 1, 1, 1, 1, .8, 0), .05, 0, 0, 300, 2, 1, 620, 3, .8, 1250, 4, .35).reverb(.6, .7).loud(level(k)).a;
            case "chefe" -> new Synth(2.4, seed).voice(0, 2, line(70, 118, 96, 52), line(0, 1, .9, .7, 0), .3, 27, .6, 260, 2, 1, 520, 3, .8, 1100, 3, .4).sine(0, 2, line(48, 36), swell(.6)).drive(1.6).reverb(.7, .75).loud(level(k)).a;
            case "coleta" -> new Synth(.14, seed).sine(0, .12, line(520, 980), pluck(.05, 4)).loud(level(k)).a;
            case "comer", "mastiga" -> {
                Synth s = new Synth(.24, seed);
                for (int i = 0; i < 3; i++) s.noise(i * .06 + r.nextDouble() * .02, .05, line(1500 + r.nextDouble() * 1400, 700), 1.6, pluck(.05, 5));
                yield s.loud(level(k)).a;
            }
            case "beber" -> {
                Synth s = new Synth(.4, seed);
                for (int i = 0; i < 3; i++) s.sine(i * .12, .09, line(260 + r.nextDouble() * 90, 520), swell(1));
                yield s.loud(level(k)).a;
            }
            case "flecha_bate" -> new Synth(.22, seed).noise(0, .05, line(1400), 1.5, pluck(.01, 7)).tri(0, .18, t -> 210 + Math.sin(t * 90) * 20, pluck(.01, 6)).loud(level(k)).a;
            case "golpe" -> new Synth(.24, seed).noise(0, .16, line(900 + r.nextDouble() * 400, 260), .9, pluck(.02, 7)).sine(0, .14, line(150, 60), pluck(.02, 5)).drive(2).loud(level(k)).a;
            case "critico" -> new Synth(.5, seed).noise(0, .2, line(2400, 500), .9, pluck(.01, 6)).sine(0, .2, line(190, 55), pluck(.01, 4)).tri(.02, .45, line(1320), pluck(.01, 7)).loud(level(k)).a;
            case "magia" -> new Synth(.7, seed).sine(0, .6, t -> 700 + 500 * t + Math.sin(t * 70) * 90, pluck(.08, 4)).noise(0, .6, line(3000, 5200), 5, pluck(.1, 4)).reverb(.5, .6).loud(level(k)).a;
            case "moeda" -> new Synth(.6, seed).tri(0, .5, line(1975), pluck(.004, 9)).tri(.07, .5, line(2637), pluck(.004, 8)).loud(level(k)).a;
            case "morte" -> new Synth(2.4, seed).voice(0, 1.3, line(220, 165, 98), pluck(.05, 2.4), .3, 0, 0, 500, 3, 1, 1100, 4, .4).sine(.1, 2, line(98, 65), swell(.5)).reverb(.8, .8).loud(level(k)).a;
            case "porta" -> new Synth(.45, seed).voice(0, .25, line(140, 230), swell(1), .3, 46, .8, 600, 6, 1, 1300, 6, .5).noise(.24, .12, line(420, 200), 1.2, pluck(.01, 6)).loud(level(k)).a;
            case "portal" -> new Synth(2, seed).sine(0, 2, t -> 130 + 40 * Math.sin(t * 9), swell(1)).sine(0, 2, t -> 196 + 60 * Math.sin(t * 9 + 1), swell(1)).noise(0, 2, t -> 900 + 700 * Math.sin(t * 13), 5, swell(1)).reverb(.7, .75).loud(level(k)).a;
            case "quebra_item" -> new Synth(.5, seed).noise(0, .1, line(2600, 900), 1, pluck(.01, 5)).tri(.02, .4, line(880, 300), pluck(.01, 6)).noise(.12, .2, line(3400), 3, pluck(.02, 6)).loud(level(k)).a;
            case "vestir" -> new Synth(.35, seed).noise(0, .3, line(700, 1600, 900), 1.2, swell(1.4)).loud(level(k)).a;
            case "agua", "mergulho" -> {
                Synth s = new Synth(k.equals("agua") ? .5 : .9, seed).noise(0, k.equals("agua") ? .3 : .7, line(1800, 500), .7, pluck(.03, 5));
                for (int i = 0; i < 7; i++) {
                    double f = 380 + r.nextDouble() * 700;
                    s.sine(.05 + r.nextDouble() * .35, .07, line(f, f * 1.7), swell(1));
                }
                yield s.loud(level(k)).a;
            }
            case "lava" -> {
                Synth s = new Synth(.9, seed).noise(0, .8, line(160, 90), 1, swell(1));
                for (int i = 0; i < 4; i++) s.sine(r.nextDouble() * .6, .16, line(70 + r.nextDouble() * 50, 150), swell(1));
                yield s.loud(level(k)).a;
            }
            case "fogo" -> new Synth(.7, seed).noise(0, .6, line(500, 1400, 700), .8, pluck(.12, 4)).loud(level(k)).a;
            case "crepita" -> {
                Synth s = new Synth(.4, seed);
                for (int i = 0; i < 5; i++) s.noise(r.nextDouble() * .32, .012 + r.nextDouble() * .02, line(1200 + r.nextDouble() * 3500), 2, pluck(.02, 5));
                yield s.loud(level(k)).a;
            }
            case "jogador_dano" -> new Synth(.35, seed).voice(0, .28, line(185, 230, 140), pluck(.06, 4), .3, 0, 0, 640, 4, 1, 1150, 5, .7, 2400, 6, .3).loud(level(k)).a;
            case "ataque" -> new Synth(.35, seed).noise(0, .3, line(300, 1500, 400), 1, swell(1.5)).voice(0, .3, line(110, 80), swell(1), .5, 40, .7, 400, 3, .8).loud(level(k)).a;
            case "trovao" -> {
                Synth s = new Synth(4.5, seed).noise(0, .3, line(3000, 400), .6, pluck(.005, 6));
                for (int i = 0; i < 9; i++) s.noise(i * .32 * r.nextDouble() + i * .18, 1.4, line(110 + r.nextDouble() * 90, 50), .8, pluck(.08, 3.4));
                yield s.drive(1.5).reverb(.5, .8).loud(level(k)).a;
            }
            case "totem_batata" -> {
                // caixinha de ninar, risada de bebe e um acorde que se abre
                Synth s = new Synth(3.2, seed);
                double[] n = {784, 659, 523, 659, 784, 1047};
                for (int i = 0; i < n.length; i++) s.sine(i * .15, 1, line(n[i]), pluck(.004, 7)).sine(i * .15, .6, line(n[i] * 4), t -> .18 * Math.exp(-t * 9));
                for (int i = 0; i < 4; i++) s.voice(1 + i * .16, .13, line(430 + i * 20, 560 + i * 25, 470), t -> .55 * Math.sin(Math.PI * t), .16, 0, 0, 950, 5, 1, 1700, 6, .6, 3200, 7, .3);
                for (double f : new double[]{261.6, 329.6, 392, 523.3}) s.tri(.6, 2.4, line(f), t -> .3 * Math.min(1, t * 6) * Math.exp(-t * 3));
                yield s.reverb(.6, .7).loud(level(k)).a;
            }
            case "renasce" -> {
                Synth s = new Synth(2.8, seed).noise(0, .9, line(400, 5000), 3, swell(1.5));
                double[] n = {293.7, 370, 440, 587.3, 740};
                for (int i = 0; i < n.length; i++) s.tri(.4 + i * .08, 2, line(n[i]), pluck(.03, 4));
                yield s.reverb(.7, .78).loud(level(k)).a;
            }
            case "forja" -> {
                Synth s = new Synth(1.4, seed);
                for (int i = 0; i < 3; i++) for (double f : new double[]{1180, 1873, 2960, 4120}) s.sine(i * .24, .9, line(f), t -> .4 * Math.exp(-t * 11));
                for (int i = 0; i < 3; i++) s.noise(i * .24, .05, line(2400), 1, pluck(.01, 5));
                yield s.loud(level(k)).a;
            }
            case "chia" -> new Synth(.8, seed).noise(0, .8, line(5200, 3000), .7, pluck(.05, 4)).loud(level(k)).a;
            case "falha" -> new Synth(.5, seed).tri(0, .2, line(240, 180), pluck(.03, 4)).tri(.18, .3, line(170, 110), pluck(.03, 4)).loud(level(k)).a;
            // madeira cedendo: estalos que se apressam sobre um gemido grave
            case "arvore_range" -> {
                Synth y = new Synth(1.5, seed).tri(.1, 1.3, line(74, 58, 96), swell(1.2)).noise(.2, 1.3, line(300, 900), 2, swell(1.4));
                for (int i = 0; i < 9; i++) y.noise(1.35 * (1 - Math.pow(1 - i / 9.0, 1.7)), .06, line(1500 + i * 130, 500), 2, pluck(.01, 5));
                yield y.loud(level(k)).a;
            }
            case "arvore_tomba" -> new Synth(1.3, seed).sine(0, .5, line(88, 34), pluck(.01, 5)).noise(0, .35, line(700, 120), 1, pluck(.01, 5)).noise(.03, 1.2, line(3200, 1500), .8, pluck(.04, 4)).loud(level(k)).a;
            case "onda" -> new Synth(1.3, seed).sine(0, 1, line(90, 32), pluck(.01, 4)).noise(0, 1, line(600, 90), .7, pluck(.02, 4)).drive(2).loud(level(k)).a;
            case "escudo" -> new Synth(.4, seed).noise(0, .06, line(900), 1, pluck(.01, 5)).tri(0, .3, line(310, 280), pluck(.01, 7)).tri(0, .3, line(743), t -> .4 * Math.exp(-t * 9)).loud(level(k)).a;
            case "vento" -> new Synth(.25, seed).noise(0, .24, line(500, 1300, 600), 1.6, swell(1.6)).loud(level(k)).a;
            default -> loop(k, seed);
        };
    }

    private static float[] chime(long seed, double dur, double gap, double... f) {
        Synth s = new Synth(dur, seed);
        for (int i = 0; i < f.length; i++) {
            double t = i * gap * .24;
            s.tri(t, dur - t, line(f[i]), pluck(.006, 6)).sine(t, dur - t, line(f[i] * 2.01), x -> .35 * Math.exp(-x * 9));
        }
        return s.reverb(.5, .65).loud(-17).a;
    }

    private static float[] material(String act, String m, long seed) {
        SplittableRandom r = new SplittableRandom(seed);
        double f, q, dec, body, grit, ring = 0;
        switch (m) {
            case "pedra" -> { f = 1500; q = 1.1; dec = 7; body = 170; grit = .5; }
            case "terra" -> { f = 520; q = .8; dec = 6; body = 95; grit = .35; }
            case "areia" -> { f = 2600; q = .7; dec = 5; body = 0; grit = .8; }
            case "madeira" -> { f = 760; q = 2.2; dec = 7; body = 230; grit = .2; }
            case "folha" -> { f = 3600; q = .8; dec = 5; body = 0; grit = .9; }
            case "vidro" -> { f = 4200; q = 2; dec = 8; body = 0; grit = .4; ring = 2300; }
            case "metal" -> { f = 2400; q = 2; dec = 8; body = 280; grit = .15; ring = 1240; }
            default -> { f = 380; q = .9; dec = 5; body = 70; grit = .5; }
        }
        double len = switch (act) {
            case "quebra" -> .42;
            case "passo" -> .16;
            case "bate" -> .13;
            default -> .2;
        };
        double k = .88 + r.nextDouble() * .24;
        Synth s = new Synth(len, seed).noise(0, len * .8, line(f * k, f * k * .55), q, pluck(.02, dec));
        if (body > 0) s.sine(0, len * .7, line(body * k, body * k * .6), t -> .8 * Math.exp(-t * 6));
        if (ring > 0) for (double h : new double[]{1, 1.47, 2.09, 2.71}) s.sine(0, len, line(ring * h * k), t -> .25 * Math.exp(-t * 9));
        int n = act.equals("quebra") ? 9 : act.equals("passo") ? 4 : 2;
        for (int i = 0; i < n; i++) {
            double t0 = r.nextDouble() * len * .6, g = grit * (.4 + r.nextDouble() * .6);
            s.noise(t0, .03 + r.nextDouble() * .03, line(f * (.7 + r.nextDouble() * 1.4)), 2.4, t -> g * Math.exp(-t * 6));
            if (act.equals("quebra") && m.equals("vidro")) s.sine(t0, .2, line(ring * (1 + r.nextDouble() * 1.6)), t -> .3 * Math.exp(-t * 8));
        }
        return s.loud(level(act + "_" + m)).a;
    }

    /** Camas de ambiente que se repetem sem emenda. */
    private static float[] loop(String k, long seed) {
        Synth s = new Synth(14, seed);
        SplittableRandom r = s.random();
        switch (k) {
            case "amb_dia" -> {
                s.noise(0, 14, t -> 2200 + 500 * Math.sin(t * 25), .5, t -> .05);
                // cigarras ao longe
                s.noise(0, 14, line(5400), 14, t -> .16 * (.6 + .4 * Math.sin(t * 14 * 2 * Math.PI * .23)) * (.5 + .5 * Math.sin(t * 14 * 2 * Math.PI * 21)));
                for (int i = 0; i < 15; i++) {
                    double t0 = r.nextDouble() * 12, f = 1700 + r.nextDouble() * 2300, g = .12 + r.nextDouble() * .3;
                    int kind = r.nextInt(4), n = 2 + r.nextInt(5);
                    for (int j = 0; j < n; j++) {
                        double a = f * (1 + j * (kind == 0 ? .06 : kind == 1 ? -.05 : 0));
                        s.sine(t0 + j * (kind == 3 ? .07 : .16), kind == 3 ? .05 : .12, kind == 2 ? t -> a * (1 + .2 * Math.sin(t * 19)) : line(a, a * 1.18, a * .96), t -> g * Math.sin(Math.PI * t));
                    }
                }
            }
            case "amb_noite" -> {
                for (int c = 0; c < 4; c++) {
                    double f = 3300 + c * 520, rate = 1.7 + c * .43, g = .14 - c * .02, ph = r.nextDouble();
                    s.sine(0, 14, line(f), t -> {
                        double x = (t * 14 * rate + ph) % 1;
                        return x < .3 ? g * Math.sin(x / .3 * Math.PI) * (.5 + .5 * Math.sin(x * 14 * 2 * Math.PI)) : 0;
                    });
                }
                for (int i = 0; i < 16; i++) {
                    double t0 = r.nextDouble() * 13, f = 240 + r.nextDouble() * 320, g = .2 + r.nextDouble() * .25;
                    s.voice(t0, .2, line(f, f * 1.15, f * .9), t -> g * Math.sin(Math.PI * t), .1, 48, .8, f * 2.4, 5, 1);
                }
                s.voice(5, 1.1, line(330, 350, 300), t -> .16 * Math.sin(Math.PI * t), .1, 0, 0, 700, 5, 1);
            }
            case "amb_chuva" -> {
                s.noise(0, 14, line(4200), .4, t -> .55).noise(0, 14, line(900), .5, t -> .4);
                for (int i = 0; i < 500; i++) {
                    double g = .1 + r.nextDouble() * .3;
                    s.noise(r.nextDouble() * 13.9, .012, line(1800 + r.nextDouble() * 4000), 3, t -> g * Math.exp(-t * 5));
                }
            }
            case "amb_rio" -> {
                s.noise(0, 14, t -> 800 + 200 * Math.sin(t * 60), .6, t -> .5).noise(0, 14, t -> 2400 + 500 * Math.sin(t * 41), .8, t -> .25);
                for (int i = 0; i < 90; i++) {
                    double f = 350 + r.nextDouble() * 800, g = .08 + r.nextDouble() * .14;
                    s.sine(r.nextDouble() * 13.8, .08, line(f, f * 1.6), t -> g * Math.sin(Math.PI * t));
                }
            }
            case "amb_caverna" -> {
                s.sine(0, 14, t -> 55 + Math.sin(t * 30) * 1.5, t -> .35).noise(0, 14, t -> 190 + 60 * Math.sin(t * 22), 3, t -> .5);
                for (int i = 0; i < 9; i++) {
                    double f = 900 + r.nextDouble() * 900;
                    s.sine(r.nextDouble() * 12, .16, line(f, f * .8), pluck(.01, 7));
                }
                s.reverb(.8, .85);
            }
            case "amb_vento" -> s.noise(0, 14, t -> 420 + 220 * Math.sin(t * 19) + 90 * Math.sin(t * 47), 1.6, t -> .6 + .35 * Math.sin(t * 25)).noise(0, 14, t -> 1100 + 300 * Math.sin(t * 31), 4, t -> .2 + .15 * Math.sin(t * 38));
            case "amb_fogo" -> {
                s.noise(0, 14, line(320), .7, t -> .4 + .08 * Math.sin(t * 90));
                for (int i = 0; i < 90; i++) {
                    double g = .3 + r.nextDouble() * .7;
                    s.noise(r.nextDouble() * 13.9, .012 + r.nextDouble() * .02, line(1000 + r.nextDouble() * 3600), 2, t -> g * Math.exp(-t * 5));
                }
            }
            case "amb_braseiro" -> {
                s.sine(0, 14, t -> 41 + Math.sin(t * 25), t -> .5).saw(0, 14, t -> 61.7 + Math.sin(t * 31) * .8, t -> .05).noise(0, 14, t -> 260 + 120 * Math.sin(t * 25), 2, t -> .4).noise(0, 14, t -> 900 + 350 * Math.sin(t * 17), .8, t -> .16 + .08 * Math.sin(t * 37));
                for (int i = 0; i < 6; i++) {
                    double f = 120 + r.nextDouble() * 90;
                    s.voice(r.nextDouble() * 11, 2, line(f, f * 1.3, f * .8), t -> .22 * Math.sin(Math.PI * t), .4, 0, 0, 500, 5, 1);
                }
                s.reverb(.7, .85);
            }
            default -> throw new IllegalArgumentException("som desconhecido: " + k);
        }
        return s.loud(level(k)).loop(1.5);
    }
}
