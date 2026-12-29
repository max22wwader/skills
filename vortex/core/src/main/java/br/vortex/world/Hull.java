package br.vortex.world;

import br.vortex.util.MathX;

/**
 * Casco que boia: empuxo medido em tres pontos, remada em pulsos, arrasto diferente ao longo e
 * atraves do casco, inercia de giro e inclinacao na curva. O cliente preve com a mesma classe.
 */
public final class Hull extends Body {
    /** Quanto do casco fica abaixo da linha d'agua, e a altura do assento sobre o fundo. */
    public static final double DRAFT = .16, SEAT = .14, LENGTH = 2.6;
    /** Rumo, inclinacao lateral e caturro, em graus. */
    public float yaw, lean, trim;
    public double spin, stroke;
    public boolean afloat;
    /** Velocidade perdida na ultima batida. */
    public double bump;

    public Hull() {
        w = 1.1f;
        h = .55f;
        step = 0;
    }

    /** Altura da agua na coluna, ou NaN se nao houver agua perto de y. */
    static double surface(BlockView v, double x, double y, double z) {
        int bx = MathX.floor(x), bz = MathX.floor(z);
        for (int by = MathX.floor(y) + 1; by >= MathX.floor(y) - 1; by--) {
            if (v.block(bx, by, bz) != Blocks.AGUA) continue;
            return by + (v.block(bx, by + 1, bz) == Blocks.AGUA ? 1 : .89);
        }
        return Double.NaN;
    }

    public boolean wet(BlockView v) { return !Double.isNaN(surface(v, x, y, z)); }

    /** Com gente a bordo, o casco precisa de altura livre para a pessoa. */
    public void crew(boolean aboard) { h = aboard ? 1.95f : .55f; }

    /** ahead e side em [-1,1]; side positivo vira a direita. */
    public void tick(BlockView v, double ahead, double side) {
        double a = Math.toRadians(yaw), fx = -Math.sin(a), fz = Math.cos(a), sum = 0, bow = 0;
        int n = 0;
        for (int i = -1; i <= 1; i++) {
            double s = surface(v, x + fx * i * LENGTH * .4, y, z + fz * i * LENGTH * .4);
            if (Double.isNaN(s)) continue;
            sum += s - y;
            bow += i * (s - y);
            n++;
        }
        double depth = n == 0 ? -1 : sum / n;
        afloat = n > 0 && depth > -.02;
        double f = vx * fx + vz * fz, l = vx * fz - vz * fx, knock = 0;
        // as pontas passam da caixa de colisao: encostadas em algo, freiam e devolvem o casco
        for (int i = -1; i <= 1; i += 2) {
            int bx = MathX.floor(x + fx * i * 1.25), by = MathX.floor(y + .4), bz = MathX.floor(z + fz * i * 1.25);
            boolean in = false;
            for (float[] q : v.collision(bx, by, bz)) in |= y + .4 < by + q[4] && y + .4 > by + q[1];
            if (!in) continue;
            if (f * i > 0) {
                knock = f * i;
                f *= -.2;
            }
            f -= i * .008;
        }
        boolean row = Math.abs(ahead) > .1;
        stroke += row || Math.abs(side) > .1 ? .16 + Math.abs(ahead) * .04 : 0;
        if (afloat) {
            vy = (vy + MathX.clamp((depth - DRAFT) * .13, -.05, .09)) * .78;
            // cada remada empurra e solta
            f += MathX.clamp(ahead, -.55, 1) * .0165 * (.55 + .9 * Math.max(0, Math.sin(stroke)));
            f *= .955;
            l *= .8;
            spin = (spin + MathX.clamp(side, -1, 1) * .62 * (.45 + .55 * Math.min(1, Math.abs(f) / .2))) * .87;
        } else {
            vy = Math.max(-2, (vy - .06) * .98);
            if (onGround) {
                f = (f + ahead * .006) * .6;
                l *= .4;
                spin = (spin + side * .15) * .6;
            }
        }
        yaw = MathX.wrap(yaw + (float) spin);
        lean += (float) ((MathX.clamp(spin * f * 14, -14, 14) + l * 40 - lean) * .14);
        trim += (float) ((MathX.clamp((n == 3 ? bow * 9 : 0) - f * 9, -10, 10) - trim) * .12);
        vx = fx * f + fz * l;
        vz = fz * f - fx * l;
        double before = Math.hypot(vx, vz), px = vx, pz = vz;
        move(v, vx, vy, vz);
        bump = hitWall ? before - Math.hypot(vx, vz) : 0;
        if (bump > .08) {
            // bate e volta um pouco
            if (vx == 0) vx = -px * .25;
            if (vz == 0) vz = -pz * .25;
            spin *= .4;
        }
        bump = Math.max(bump, knock);
    }
}
