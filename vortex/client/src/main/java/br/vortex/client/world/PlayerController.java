package br.vortex.client.world;

import br.vortex.util.MathX;
import br.vortex.world.Blocks;
import br.vortex.world.Body;
import br.vortex.world.World;

/** Fisica do proprio jogador, prevista no cliente a 20 passos por segundo. O servidor confere cada passo. */
public final class PlayerController extends Body {
    public static final double WALK = .205, RUN = .292, SNEAK = .075, FLY = .55, EYE = 1.62;
    public double ox, oy, oz;
    public float yaw, pitch;
    public boolean flying, sneaking, running, blocking, eating;
    /** Multiplicador vindo de efeitos (velocidade, lentidao). */
    public double boost = 1;
    public float eye = (float) EYE, oEye = eye, fall;
    public double landed, stepped;
    public int air;

    /** Sentado na canoa: a posicao vem do casco. */
    void ride(br.vortex.world.Hull h, boolean sneak) {
        ox = x;
        oy = y;
        oz = z;
        oEye = eye;
        eye += (1.12f - eye) * .3f;
        pos(h.x, h.y + br.vortex.world.Hull.SEAT, h.z);
        vx = h.vx;
        vy = h.vy;
        vz = h.vz;
        landed = fall = 0;
        sneaking = sneak;
        running = inWater = onGround = hitWall = false;
    }

    public void place(double x, double y, double z, float yaw, float pitch) {
        pos(x, y, z);
        ox = x;
        oy = y;
        oz = z;
        this.yaw = yaw;
        this.pitch = pitch;
        vx = vy = vz = 0;
        fall = 0;
    }

    /** Um passo de simulacao. side e ahead em [-1,1]. */
    public void tick(World w, double side, double ahead, boolean jump, boolean sneak, boolean run, boolean ghost, boolean mayFly, boolean canRun, boolean autoJump) {
        ox = x;
        oy = y;
        oz = z;
        oEye = eye;
        landed = 0;
        double a = Math.toRadians(yaw), s = Math.sin(a), c = Math.cos(a), wx = -s * ahead - c * side, wz = c * ahead - s * side;
        boolean moving = Math.hypot(side, ahead) > .1;
        if (!mayFly) flying = false;
        if (ghost) flying = true;
        sneaking = sneak && !flying;
        running = run && moving && ahead > .3 && canRun && !sneaking && !blocking && !eating;
        eye += ((float) (sneaking ? 1.36 : EYE) - eye) * .45f;
        if (flying) {
            double sp = FLY * (run ? 1.9 : 1) * (ghost ? 1.1 : 1);
            vx += (wx * sp - vx) * .32;
            vz += (wz * sp - vz) * .32;
            vy += (((jump ? 1 : 0) - (sneak ? 1 : 0)) * .5 - vy) * .35;
            if (ghost) {
                x += vx;
                y += vy;
                z += vz;
            } else {
                move(w, vx, vy, vz);
                if (onGround && vy <= 0 && !jump) flying = false;
            }
            fall = 0;
            return;
        }
        sense(w);
        double sp = (sneaking ? SNEAK : running ? RUN : WALK) * boost * (blocking || eating ? .45 : 1);
        if (inWater || inLava) {
            sp = (inLava ? .06 : running ? .17 : .115) * Math.min(boost, 1.2);
            vx += (wx * sp - vx) * .22;
            vz += (wz * sp - vz) * .22;
            vy = vy * .82 - .018;
            if (jump) vy = Math.min(vy + .055, .16);
            else if (sneak) vy -= .03;
            // empurrao para sair da agua pela margem; na superficie, o bastante para a borda de um bloco do poco da aldeia
            if (jump && hitWall) vy = w.block(MathX.floor(x), MathX.floor(y + 1), MathX.floor(z)).fluid() ? .3 : .48;
            fall = 0;
        } else {
            double grip = onGround ? .52 : .11;
            vx += (wx * sp - vx) * grip;
            vz += (wz * sp - vz) * grip;
            if (onLadder) {
                vy = jump || hitWall && moving ? .15 : sneak ? 0 : Math.max(vy - .05, -.14);
                fall = 0;
            } else {
                if (onGround && (jump || autoJump && hitWall && moving && !sneaking && clearAbove(w, wx, wz))) {
                    // a gravidade ja age neste passo: sobe ate 1,27 bloco
                    vy = .5;
                    if (running) {
                        vx += wx * .05;
                        vz += wz * .05;
                    }
                }
                vy = Math.max(-3, (vy - .078) * .985);
            }
        }
        double dx = vx, dz = vz;
        if (sneaking && onGround) {
            // agachado nao cai da beirada
            while (dx != 0 && free(w, dx, 0)) dx = Math.abs(dx) < .03 ? 0 : dx - Math.signum(dx) * .03;
            while (dz != 0 && free(w, 0, dz)) dz = Math.abs(dz) < .03 ? 0 : dz - Math.signum(dz) * .03;
            while (dx != 0 && dz != 0 && free(w, dx, dz)) {
                dx = Math.abs(dx) < .03 ? 0 : dx - Math.signum(dx) * .03;
                dz = Math.abs(dz) < .03 ? 0 : dz - Math.signum(dz) * .03;
            }
            vx = dx;
            vz = dz;
        }
        boolean was = onGround;
        double fy = y;
        move(w, dx, vy, dz);
        if (y < fy) fall += (float) (fy - y);
        if (onGround) {
            if (!was) landed = fall;
            fall = 0;
            air = 0;
            stepped += Math.hypot(x - ox, z - oz);
        } else air++;
    }

    private boolean free(World w, double dx, double dz) {
        double kx = x, ky = y, kz = z;
        pos(x + dx, y - .6, z + dz);
        boolean f = !collides(w);
        pos(kx, ky, kz);
        return f;
    }

    private boolean clearAbove(World w, double wx, double wz) {
        double kx = x, ky = y, kz = z;
        pos(x + Math.signum(wx) * .25, y + 1.02, z + Math.signum(wz) * .25);
        boolean f = !collides(w);
        pos(kx, ky, kz);
        return f;
    }

    public double px(double a) { return MathX.lerp(ox, x, a); }
    public double py(double a) { return MathX.lerp(oy, y, a); }
    public double pz(double a) { return MathX.lerp(oz, z, a); }
    public double peye(double a) { return MathX.lerp(oEye, eye, a); }

    /** 0 ar, 1 agua, 2 lava na altura dos olhos. */
    public int submerged(World w, double a) {
        double ey = py(a) + peye(a);
        int s = w.get(MathX.floor(px(a)), MathX.floor(ey), MathX.floor(pz(a)));
        if (!Blocks.of(s).fluid()) return 0;
        boolean top = Blocks.of(w.get(MathX.floor(px(a)), MathX.floor(ey) + 1, MathX.floor(pz(a)))) != Blocks.of(s);
        return top && ey - Math.floor(ey) > .84 ? 0 : Blocks.of(s) == Blocks.AGUA ? 1 : 2;
    }

    public double[] look() {
        double a = Math.toRadians(yaw), p = Math.toRadians(pitch);
        return new double[]{-Math.sin(a) * Math.cos(p), -Math.sin(p), Math.cos(a) * Math.cos(p)};
    }
}
