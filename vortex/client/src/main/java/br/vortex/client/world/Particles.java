package br.vortex.client.world;

import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.World;
import java.util.ArrayList;
import java.util.List;
import java.util.SplittableRandom;

/** Particulas simuladas no cliente; so guardam estado, o desenho fica no pacote render. */
public final class Particles {
    public enum Look { BLOCO, PONTO, BRILHO, FUMACA, CHAMA, CORACAO, ESTRELA, GOTA }

    public static final class P {
        public double x, y, z, px, py, pz, vx, vy, vz;
        public Look look;
        public int color = 0xffffff, texture, age, life = 20;
        public float size = .1f, grow, gravity = .03f, drag = .96f, spin, turn, u, v, alpha = 1;
        public boolean glow, collide;
        /** Caco com volume: gira em dois eixos, quica e repousa. */
        public boolean cube, still;
        public float rx, ry, orx, ory, wx, wy;
    }

    public final List<P> list = new ArrayList<>();
    public final SplittableRandom r = new SplittableRandom(0x766f72746578L);
    /** 0 a 3: escala a quantidade. */
    public int amount = 2;
    private static final int[] MAX = {250, 900, 2500, 6000};

    public double rnd(double a) { return (r.nextDouble() - .5) * 2 * a; }

    /** Nova particula, ou uma descartavel se o limite foi atingido. */
    public P add(Look l, double x, double y, double z) {
        P p = new P();
        p.look = l;
        p.x = p.px = x;
        p.y = p.py = y;
        p.z = p.pz = z;
        if (list.size() < MAX[amount]) list.add(p);
        return p;
    }

    public int count(int n) { return amount == 0 ? Math.max(1, n / 4) : amount == 1 ? Math.max(1, n / 2) : amount == 2 ? n : n * 2; }

    public void tick(World w) {
        for (int i = list.size() - 1; i >= 0; i--) {
            P p = list.get(i);
            if (++p.age >= p.life) {
                list.set(i, list.getLast());
                list.removeLast();
                continue;
            }
            p.px = p.x;
            p.py = p.y;
            p.pz = p.z;
            if (p.cube) {
                rubble(p, w);
                continue;
            }
            p.vy -= p.gravity;
            p.vx *= p.drag;
            p.vy *= p.drag;
            p.vz *= p.drag;
            double nx = p.x + p.vx, ny = p.y + p.vy, nz = p.z + p.vz;
            if (p.collide && w != null && w.block(MathX.floor(nx), MathX.floor(ny), MathX.floor(nz)).opaque) {
                if (w.block(MathX.floor(p.x), MathX.floor(ny), MathX.floor(p.z)).opaque) {
                    p.vy *= -.25;
                    p.vx *= .6;
                    p.vz *= .6;
                    ny = p.y;
                } else {
                    p.vx = p.vz = 0;
                    nx = p.x;
                    nz = p.z;
                }
            }
            p.x = nx;
            p.y = ny;
            p.z = nz;
            p.spin += p.turn;
        }
    }

    /** Quem passa por cima chuta os cacos. */
    public double kx, ky = -1e9, kz, kvx, kvz;

    private void rubble(P p, World w) {
        p.orx = p.rx;
        p.ory = p.ry;
        double dx = p.x - kx, dz = p.z - kz, near = dx * dx + dz * dz;
        if (near < .2 && Math.abs(p.y - ky) < .5 && kvx * kvx + kvz * kvz > .002) {
            p.vx += kvx * 1.1 + rnd(.03);
            p.vz += kvz * 1.1 + rnd(.03);
            p.vy += .07 + r.nextDouble() * .06;
            p.wx = (float) rnd(40);
            p.wy = (float) rnd(40);
            p.still = false;
        }
        if (p.still) {
            // o bloco de baixo pode ter sumido
            if (Touch.inside(w, p.x, p.y - p.size - .03, p.z)) return;
            p.still = false;
        }
        boolean wet = w.block(MathX.floor(p.x), MathX.floor(p.y), MathX.floor(p.z)).fluid();
        p.vy = wet ? p.vy * .8 + .008 : (p.vy - .042) * .985;
        double k = wet ? .85 : .985;
        p.vx *= k;
        p.vz *= k;
        if (Touch.inside(w, p.x + p.vx, p.y, p.z)) {
            p.vx *= -.4;
            p.wy = -p.wy;
        } else p.x += p.vx;
        if (Touch.inside(w, p.x, p.y, p.z + p.vz)) {
            p.vz *= -.4;
            p.wx = -p.wx;
        } else p.z += p.vz;
        double to = p.y + p.vy;
        if (p.vy < 0 && Touch.inside(w, p.x, to - p.size, p.z)) {
            p.y = Math.max(to, Touch.top(w, p.x, to - p.size, p.z) + p.size);
            if (p.vy < -.09) {
                p.vy *= -.36;
                p.wx = p.wx * .6f + (float) rnd(16);
                p.wy *= .6f;
            } else p.vy = 0;
            p.vx *= .68;
            p.vz *= .68;
            if (p.vy == 0) {
                // deita na face mais proxima
                float flat = Math.round(p.rx / 90) * 90f;
                p.rx += (flat - p.rx) * .5f;
                p.wx = p.wy = 0;
                if (Math.abs(p.vx) + Math.abs(p.vz) < .004 && Math.abs(flat - p.rx) < 1) {
                    p.rx = flat;
                    p.still = true;
                }
            }
        } else if (p.vy > 0 && Touch.inside(w, p.x, to + p.size, p.z)) p.vy = 0;
        else p.y = to;
        p.rx += p.wx;
        p.ry += p.wy;
    }

    // ---- receitas

    /** Bloco que se despedaca em cubinhos da propria textura. */
    public void shatter(Block b, double x, double y, double z) {
        for (int i = count(amount == 0 ? 20 : 13); i > 0; i--) {
            P p = add(Look.BLOCO, x + rnd(.36), y + rnd(.36), z + rnd(.36));
            p.cube = true;
            p.texture = b.id;
            double dx = p.x - x, dz = p.z - z;
            p.vx = dx * .22 + rnd(.045);
            p.vz = dz * .22 + rnd(.045);
            p.vy = .06 + r.nextDouble() * .13;
            p.size = .035f + r.nextFloat() * .055f;
            p.u = r.nextFloat() * .75f;
            p.v = r.nextFloat() * .75f;
            p.life = 70 + r.nextInt(70);
            p.rx = p.orx = r.nextFloat() * 360;
            p.ry = p.ory = r.nextFloat() * 360;
            p.wx = (float) rnd(34);
            p.wy = (float) rnd(34);
        }
    }

    public void bits(Block b, double x, double y, double z, int n, double spread, double force) {
        for (int i = count(n); i > 0; i--) {
            P p = add(Look.BLOCO, x + rnd(spread), y + rnd(spread), z + rnd(spread));
            p.texture = b.id;
            p.vx = rnd(force);
            p.vy = r.nextDouble() * force * 1.4;
            p.vz = rnd(force);
            p.size = .045f + r.nextFloat() * .05f;
            p.u = r.nextFloat() * .8f;
            p.v = r.nextFloat() * .8f;
            p.life = 14 + r.nextInt(22);
            p.gravity = .035f;
            p.collide = true;
        }
    }

    public void burst(Look l, int color, double x, double y, double z, int n, double spread, double force, boolean glow) {
        for (int i = count(n); i > 0; i--) {
            P p = add(l, x + rnd(spread), y + rnd(spread), z + rnd(spread));
            p.color = color;
            p.vx = rnd(force);
            p.vy = rnd(force) + force * .5;
            p.vz = rnd(force);
            p.glow = glow;
            p.gravity = l == Look.FUMACA ? -.002f : .008f;
            p.size = l == Look.FUMACA ? .18f : .07f;
            p.grow = l == Look.FUMACA ? .012f : -.002f;
            p.life = 14 + r.nextInt(20);
            p.turn = (float) rnd(.12);
        }
    }

    /** Anel que se abre no chao. */
    public void ring(int color, double x, double y, double z, double speed, int n) {
        n = count(n);
        for (int i = 0; i < n; i++) {
            double a = i * Math.PI * 2 / n;
            P p = add(Look.BRILHO, x, y, z);
            p.color = color;
            p.vx = Math.cos(a) * speed;
            p.vz = Math.sin(a) * speed;
            p.gravity = 0;
            p.drag = .9f;
            p.glow = true;
            p.size = .2f;
            p.life = 22;
        }
    }

    /** Espiral ascendente do renascimento. */
    public void spiral(int color, double x, double y, double z, double radius, double height, int n) {
        n = count(n);
        for (int i = 0; i < n; i++) {
            double t = (double) i / n, a = t * Math.PI * 8;
            P p = add(i % 3 == 0 ? Look.ESTRELA : Look.BRILHO, x + Math.cos(a) * radius, y + t * height, z + Math.sin(a) * radius);
            p.color = color;
            p.vx = -Math.sin(a) * .05;
            p.vz = Math.cos(a) * .05;
            p.vy = .04 + r.nextDouble() * .05;
            p.gravity = -.001f;
            p.glow = true;
            p.size = .11f + r.nextFloat() * .08f;
            p.life = 30 + r.nextInt(26);
            p.turn = .1f;
        }
    }
}
