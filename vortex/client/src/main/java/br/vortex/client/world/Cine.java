package br.vortex.client.world;

import br.vortex.util.MathX;

/** Cenas curtas do proprio jogador: tombar, dormir, cochilar e acordar. So imagem; quem decide tudo e o servidor. */
public final class Cine {
    public enum Kind { NADA, MORTE, SONO, DESPERTA }

    /** Ticks ate a tela de morte aparecer, e do despertar. */
    public static final int FALL = 52, WAKE = 44, NAP = 70;
    /** Hora em que o servidor acorda quem cochilou. */
    private static final int DUSK = 12900;

    public Kind kind = Kind.NADA;
    /** Sem passeio de camera, para quem prefere a interface parada. */
    public boolean calm;
    public double bedX, bedY, bedZ;
    private int age;
    /** Cochilo de dia, que acaba no entardecer. */
    public boolean nap;
    private long from;

    void start(Kind k) {
        if (kind == k) return;
        kind = k;
        age = 0;
    }

    void sleep(double x, double y, double z, long time) {
        bedX = x;
        bedY = y;
        bedZ = z;
        from = time;
        nap = Math.floorMod(time, 24000L) < DUSK;
        start(Kind.SONO);
    }

    void stop() { start(Kind.NADA); }

    void tick() {
        if (kind == Kind.NADA) return;
        age++;
        if (kind == Kind.DESPERTA && age > WAKE) stop();
    }

    public double t(double a) { return kind == Kind.NADA ? 0 : age + a; }
    /** O jogador nao anda nem age enquanto a cena corre. */
    public boolean holds() { return kind == Kind.SONO || kind == Kind.MORTE || kind == Kind.DESPERTA && age < WAKE * .6; }
    /** A tela de morte ja pode aparecer. */
    public boolean over() { return kind != Kind.MORTE || age >= (calm ? 12 : FALL); }
    /** Pula o resto da cena de morte. */
    public void skip() { if (kind == Kind.MORTE && age > 14) age = Math.max(age, FALL); }

    static double ease(double k) {
        k = MathX.clamp(k, 0, 1);
        return k * k * (3 - 2 * k);
    }

    /** Quanto o corpo ja deitou: cai devagar, acelera e assenta com um pequeno repique. */
    public double lean(double a) {
        double t = t(a);
        if (kind == Kind.SONO) return ease((t - 6) / 16);
        if (kind != Kind.MORTE) return 0;
        double k = MathX.clamp((t - 5) / 13, 0, 1), r = MathX.clamp((t - 18) / 9, 0, 1);
        return k * k * (1 - Math.sin(r * Math.PI) * .07);
    }

    /** Distancia da camera ao corpo, de 0 (olhos) a 1. */
    public double away(double a) { return calm || kind != Kind.MORTE && kind != Kind.SONO ? 0 : ease(t(a) / (kind == Kind.MORTE ? 30 : 24)); }
    public double orbit(double a) { return kind == Kind.MORTE ? t(a) * .55 : t(a) * .4; }

    /** Escuro sobre a tela, de 0 a 1. */
    public double dark(double a) {
        double t = t(a);
        return switch (kind) {
            case SONO -> ease((t - NAP * .72) / (NAP * .26));
            case DESPERTA -> 1 - ease(t / (WAKE * .7));
            case MORTE -> ease((t - 24) / 40) * .35;
            default -> 0;
        };
    }

    /** Faixas de cinema, de 0 a 1. */
    public double bars(double a) {
        if (calm) return 0;
        return switch (kind) {
            case SONO, MORTE -> ease(t(a) / 14);
            case DESPERTA -> 1 - ease((t(a) - WAKE * .5) / (WAKE * .4));
            default -> 0;
        };
    }

    /** Horas que o ceu ja correu durante o sono, ate a hora em que o servidor vai acordar. */
    public double lapse(double a) {
        if (kind != Kind.SONO) return 0;
        long now = Math.floorMod(from, 24000L), left = nap ? DUSK - now : 24200 - now;
        return left * ease((t(a) - 18) / (NAP - 20));
    }

    /** Ao acordar, os olhos sobem da rede ate a altura normal. */
    public double low(double a) { return kind != Kind.DESPERTA || calm ? 0 : 1 - ease((t(a) - WAKE * .3) / (WAKE * .65)); }
}
