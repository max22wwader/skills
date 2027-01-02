package br.vortex.client.render;

import br.vortex.util.MathX;
import br.vortex.world.Biome;

/** Cores do ceu, do sol, da lua e da neblina para o instante atual. Tudo em luz linear. */
public final class Sky {
    public final float[] sunDir = new float[3], lightDir = new float[3], sun = new float[3], amb = new float[3], top = new float[3], hor = new float[3], glow = new float[3], fog = new float[3],
            moon = new float[3], cloudLit = new float[3], cloudDark = new float[3];
    public float stars, moonK, day, density = .003f, phase, sunDisc;
    private final float[] biomeFog = {.6f, .8f, .9f};
    private float biomeDensity = .003f;
    public boolean braseiro;

    private static float lin(int c) { return (float) Math.pow((c & 255) / 255.0, 2.2); }

    private static void set(float[] o, double r, double g, double b) {
        o[0] = (float) r;
        o[1] = (float) g;
        o[2] = (float) b;
    }

    private static void mix(float[] o, double r, double g, double b, double k) {
        o[0] += (float) ((r - o[0]) * k);
        o[1] += (float) ((g - o[1]) * k);
        o[2] += (float) ((b - o[2]) * k);
    }

    private static double base(Biome b) {
        return switch (b) {
            case MATA_NEBLINA -> .013;
            case MANGUE -> .0085;
            case MATA_YBYRA -> .006;
            case ALAGADOS, VALE -> .0055;
            case SERRA -> .0045;
            case CAATINGA_CINZAS, CAMPOS_RUBROS -> .006;
            case MATA_CARVAO -> .009;
            case MAR_BRASA -> .007;
            default -> .0032;
        };
    }

    /** rain de 0 a 1; dt em segundos suaviza a troca de bioma. */
    public void update(double time, double rain, Biome b, boolean bloodMoon, double dt) {
        double k = 1 - Math.exp(-dt * .8);
        mix(biomeFog, lin(b.fog >> 16), lin(b.fog >> 8), lin(b.fog), k);
        biomeDensity += (float) ((base(b) - biomeDensity) * k);
        braseiro = b.braseiro();
        if (braseiro) {
            set(sunDir, .25, .85, .3);
            set(lightDir, .29, .9, .33);
            set(sun, .32, .1, .04);
            set(amb, .42, .2, .15);
            set(top, .06, .018, .014);
            set(hor, .42, .1, .03);
            mix(hor, biomeFog[0], biomeFog[1], biomeFog[2], .5);
            set(glow, 0, 0, 0);
            fog[0] = hor[0];
            fog[1] = hor[1];
            fog[2] = hor[2];
            stars = moonK = sunDisc = 0;
            day = .3f;
            density = biomeDensity;
            return;
        }
        double t = MathX.clamp(Math.floorMod((long) (time * 16), 24000L * 16) / 16.0, 0, 24000), a = t / 24000 * Math.PI * 2;
        double sx = Math.cos(a), sy = Math.sin(a), sz = .32, n = Math.sqrt(1 + sz * sz);
        set(sunDir, sx / n, sy / n, sz / n);
        double s = sy, up = MathX.smooth(-.1, .28, s), dusk = Math.exp(-Math.pow(s * 2.9, 2)), clear = 1 - rain;
        day = (float) up;
        boolean isSun = s > -.05;
        set(lightDir, isSun ? sunDir[0] : -sunDir[0], isSun ? sunDir[1] : -sunDir[1], isSun ? sunDir[2] : -sunDir[2]);
        if (isSun) {
            double p = MathX.smooth(-.05, .18, s);
            set(sun, 3.0 * p, (1.35 + 1.4 * up) * p, (.5 + 1.75 * up) * p);
        } else {
            double p = MathX.smooth(.05, .25, -s);
            set(sun, (bloodMoon ? .3 : .1) * p, (bloodMoon ? .05 : .15) * p, (bloodMoon ? .05 : .28) * p);
        }
        for (int i = 0; i < 3; i++) sun[i] *= (float) (.1 + .9 * clear * clear);
        set(amb, .035, .05, .1);
        if (bloodMoon) mix(amb, .11, .03, .045, 1 - up);
        mix(amb, .5, .66, .92, up);
        mix(amb, .5, .36, .42, dusk * .45);
        for (int i = 0; i < 3; i++) amb[i] *= (float) (1 - .32 * rain);
        set(top, .004, .008, .024);
        mix(top, .085, .27, .72, up);
        mix(top, .13, .13, .36, dusk * .55);
        set(hor, .012, .021, .048);
        mix(hor, .4 * .68 + biomeFog[0] * .24, .66 * .68 + biomeFog[1] * .24, 1.0 * .68 + biomeFog[2] * .24, up);
        mix(hor, .95, .38, .16, dusk * .7 * clear);
        if (bloodMoon) {
            mix(top, .035, .004, .012, 1 - up);
            mix(hor, .13, .018, .022, 1 - up);
        }
        double g = .1 + .28 * up;
        mix(top, g * .55, g * .62, g * .72, rain * .85);
        mix(hor, g * .85, g * .92, g, rain * .85);
        set(glow, 1.3 * dusk + .5 * up, .5 * dusk + .42 * up, .16 * dusk + .3 * up);
        for (int i = 0; i < 3; i++) glow[i] *= (float) (clear * MathX.smooth(-.2, 0, s));
        for (int i = 0; i < 3; i++) fog[i] = (float) (hor[i] * .8 + biomeFog[i] * .2 * up * (1 - rain * .6));
        set(moon, bloodMoon ? 1.6 : .85, bloodMoon ? .3 : .95, bloodMoon ? .22 : 1.15);
        moonK = (float) (MathX.smooth(-.1, .1, -s) * clear + up * .08 * clear);
        stars = (float) (MathX.clamp((.06 - s) / .26, 0.0, 1.0) * clear * (bloodMoon ? .4 : 1));
        sunDisc = (float) (clear * MathX.smooth(-.12, 0, s));
        for (int i = 0; i < 3; i++) {
            cloudLit[i] = (float) (sun[i] * .34 + amb[i] * .7);
            cloudDark[i] = (float) (amb[i] * .52 + hor[i] * .22);
        }
        phase = (float) (Math.floorMod((long) time / 24000, 8) / 8.0);
        // a neblina da manha engrossa perto do nascer do sol
        double morning = Math.exp(-Math.pow((t > 12000 ? t - 24000 : t) / 1500, 2));
        density = (float) (biomeDensity * (1 + morning * 1.1 + rain * 1.5 + (1 - up) * .25));
    }
}
