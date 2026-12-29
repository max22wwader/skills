package br.vortex.world;

import br.vortex.util.MathX;

/** Corpo com caixa alinhada aos eixos. (x,y,z) e o centro da base. */
public class Body {
    public double x, y, z, vx, vy, vz;
    public float w = .6f, h = 1.8f;
    public boolean onGround, hitWall, inWater, inLava, onLadder;
    /** Altura maxima de degrau subida sem pular. */
    public float step = .55f;

    public void pos(double x, double y, double z) {
        this.x = x;
        this.y = y;
        this.z = z;
    }

    public double dist2(double ox, double oy, double oz) {
        double a = ox - x, b = oy - y, c = oz - z;
        return a * a + b * b + c * c;
    }

    public double dist2(Body o) {
        return dist2(o.x, o.y, o.z);
    }

    public boolean overlaps(Body o, double grow) {
        double r = (w + o.w) / 2 + grow;
        return Math.abs(x - o.x) < r && Math.abs(z - o.z) < r && y < o.y + o.h + grow && o.y < y + h + grow;
    }

    /** O bloco com as caixas dadas ocuparia o espaco do corpo? */
    public boolean intersects(int bx, int by, int bz, float[][] boxes) {
        double r = w / 2 - 1e-4;
        for (float[] b : boxes)
            if (x + r > bx + b[0] && x - r < bx + b[3] && y + h - 1e-4 > by + b[1] && y + 1e-4 < by + b[4] && z + r > bz + b[2] && z - r < bz + b[5]) return true;
        return false;
    }

    public boolean collides(BlockView v) {
        double r = w / 2;
        for (int by = MathX.floor(y); by <= MathX.floor(y + h - 1e-4); by++)
            for (int bz = MathX.floor(z - r); bz <= MathX.floor(z + r); bz++)
                for (int bx = MathX.floor(x - r); bx <= MathX.floor(x + r); bx++)
                    if (intersects(bx, by, bz, v.collision(bx, by, bz))) return true;
        return false;
    }

    /** Move resolvendo colisoes eixo a eixo, com subida automatica de degraus baixos. */
    public void move(BlockView v, double dx, double dy, double dz) {
        // limita o passo para nao atravessar paredes em velocidades altas
        int n = Math.max(1, (int) Math.ceil(Math.max(Math.abs(dy), Math.max(Math.abs(dx), Math.abs(dz))) / .8));
        boolean ground = false, wall = false;
        for (int i = 0; i < n; i++) {
            slide(v, dx / n, dy / n, dz / n);
            ground |= onGround;
            wall |= hitWall;
        }
        onGround = ground;
        hitWall = wall;
    }

    private void slide(BlockView v, double dx, double dy, double dz) {
        double my = sweep(v, 1, dy);
        boolean wasGround = onGround;
        onGround = dy < 0 && my > dy + 1e-9;
        y += my;
        if (my != dy) vy = 0;
        double sx = x, sy = y, sz = z;
        double mx = sweep(v, 0, dx);
        x += mx;
        double mz = sweep(v, 2, dz);
        z += mz;
        hitWall = Math.abs(mx - dx) > 1e-9 || Math.abs(mz - dz) > 1e-9;
        if (hitWall && step > 0 && (onGround || wasGround)) {
            double fx = x, fy = y, fz = z;
            x = sx;
            z = sz;
            y = sy + sweep(v, 1, step);
            double ax = sweep(v, 0, dx);
            x += ax;
            double az = sweep(v, 2, dz);
            z += az;
            y += sweep(v, 1, sy - y);
            if (ax * ax + az * az > mx * mx + mz * mz + 1e-9) {
                hitWall = Math.abs(ax - dx) > 1e-9 || Math.abs(az - dz) > 1e-9;
                mx = ax;
                mz = az;
                onGround = true;
            } else pos(fx, fy, fz);
        }
        if (Math.abs(mx - dx) > 1e-9) vx = 0;
        if (Math.abs(mz - dz) > 1e-9) vz = 0;
    }

    private double sweep(BlockView v, int axis, double d) {
        if (d == 0) return 0;
        double r = w / 2, e = 1e-7;
        double[] lo = {x - r, y, z - r}, hi = {x + r, y + h, z + r};
        double[] a = lo.clone(), b = hi.clone();
        if (d > 0) b[axis] += d;
        else a[axis] += d;
        int o1 = (axis + 1) % 3, o2 = (axis + 2) % 3;
        for (int by = MathX.floor(a[1]) - 1; by <= MathX.floor(b[1]); by++)
            for (int bz = MathX.floor(a[2]); bz <= MathX.floor(b[2]); bz++)
                for (int bx = MathX.floor(a[0]); bx <= MathX.floor(b[0]); bx++) {
                    float[][] bs = v.collision(bx, by, bz);
                    if (bs.length == 0) continue;
                    int[] o = {bx, by, bz};
                    for (float[] c : bs) {
                        if (hi[o1] <= o[o1] + c[o1] + e || lo[o1] >= o[o1] + c[o1 + 3] - e || hi[o2] <= o[o2] + c[o2] + e || lo[o2] >= o[o2] + c[o2 + 3] - e) continue;
                        double c0 = o[axis] + c[axis], c1 = o[axis] + c[axis + 3];
                        if (d > 0 && c0 >= hi[axis] - e) d = Math.min(d, Math.max(0, c0 - hi[axis] - 1e-6));
                        else if (d < 0 && c1 <= lo[axis] + e) d = Math.max(d, Math.min(0, c1 - lo[axis] + 1e-6));
                    }
                }
        return d;
    }

    /** Atualiza contato com agua, lava e escadas. */
    public void sense(BlockView v) {
        inWater = inLava = onLadder = false;
        double r = w / 2 - .05;
        for (int by = MathX.floor(y + .1); by <= MathX.floor(y + h * .6); by++)
            for (int bz = MathX.floor(z - r); bz <= MathX.floor(z + r); bz++)
                for (int bx = MathX.floor(x - r); bx <= MathX.floor(x + r); bx++) {
                    Block b = v.block(bx, by, bz);
                    if (b == Blocks.AGUA) inWater = true;
                    else if (b == Blocks.LAVA) inLava = true;
                    else if (b.climb) onLadder = true;
                }
    }
}
