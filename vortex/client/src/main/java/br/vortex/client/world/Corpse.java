package br.vortex.client.world;

import br.vortex.entity.EntityType;
import br.vortex.util.MathX;
import br.vortex.world.World;

/** Queda de quem morreu: o corpo tomba com o impulso que tinha, quica no chao e os membros balancam soltos. So visual. */
public final class Corpse {
    public static final int LIFE = 64;
    public double x, y, z, ox, oy, oz;
    private double vx, vy, vz, spin, v1, v2;
    /** Inclinacao em graus, ate 90, na direcao local (sx,sz) de quem cai. */
    public double lean, oLean;
    public final double sx, sz;
    /** Balanco dos membros, em graus, com dois ritmos. */
    public double swing, oSwing, sway, oSway;
    public boolean grounded;

    /** De pe sobre duas pernas: caem para onde foram empurrados. Os outros tombam de lado. */
    static boolean upright(EntityType t) { return t == EntityType.JOGADOR || t.cat == EntityType.Cat.NPC || t.h > t.w * 1.65; }

    public Corpse(ClientEntity e) {
        x = ox = e.x;
        y = oy = e.y;
        z = oz = e.z;
        vx = MathX.clamp(e.x - e.ox, -.3, .3) * .9;
        vz = MathX.clamp(e.z - e.oz, -.3, .3) * .9;
        vy = MathX.clamp(e.y - e.oy, -.5, .1) + .08;
        double a = Math.toRadians(e.bodyYaw), c = Math.cos(a), s = Math.sin(a), side = vx * c + vz * s, ahead = vz * c - vx * s, l = Math.hypot(side, ahead);
        if (!upright(e.type) || l < .02) {
            // quadrupedes sempre tombam de lado
            sx = Math.abs(side) > .02 ? Math.signum(side) : (e.id & 1) * 2 - 1;
            sz = 0;
        } else {
            sx = side / l;
            sz = ahead / l;
        }
        spin = 1.5 + l * 12;
        v1 = 6 + l * 40;
        v2 = 4 - (e.id & 3) * 2.5;
    }

    public void tick(World w) {
        ox = x;
        oy = y;
        oz = z;
        oLean = lean;
        oSwing = swing;
        oSway = sway;
        boolean wet = w.block(MathX.floor(x), MathX.floor(y + .35), MathX.floor(z)).fluid();
        vy = wet ? vy * .8 + .012 : vy - .065;
        if (wet) {
            vx *= .86;
            vz *= .86;
        }
        double was = vy;
        if (Touch.inside(w, x + vx, y + .15, z)) vx *= -.3;
        x += vx;
        if (Touch.inside(w, x, y + .15, z + vz)) vz *= -.3;
        z += vz;
        // passos curtos para nao atravessar o chao
        int n = Math.max(1, (int) Math.ceil(Math.abs(vy) / .2));
        grounded = false;
        for (int i = 0; i < n && !grounded; i++) {
            if (vy < 0 && Touch.inside(w, x, y + vy / n, z)) {
                double t = Touch.top(w, x, y + vy / n, z);
                y = Math.max(t, y + vy / n);
                grounded = true;
            } else y += vy / n;
        }
        if (grounded) {
            vy = was < -.16 ? -was * .28 : 0;
            vx *= .62;
            vz *= .62;
        }
        double before = spin;
        if (lean < 90 || spin < 0) {
            spin += .35 + Math.sin(Math.toRadians(lean)) * (wet ? .5 : 2.1);
            lean += spin;
            if (lean >= 90) {
                lean = 90;
                spin = spin > 3 ? -spin * .24 : 0;
            }
        }
        double jerk = before - spin + (grounded ? -was * 26 : 0);
        v1 += -.17 * swing - .16 * v1 + jerk * .9;
        v2 += -.11 * sway - .13 * v2 - jerk * .55;
        swing = MathX.clamp(swing + v1, -75, 75);
        sway = MathX.clamp(sway + v2, -60, 60);
    }

    /** 1 inteiro, 0 ja sumiu. */
    public static double fade(double age) { return MathX.clamp((LIFE - age) / 10, 0, 1); }
}
