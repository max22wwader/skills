package br.vortex.client.world;

import br.vortex.util.MathX;
import br.vortex.world.World;

/** Contato de pontos com as caixas de colisao do mundo, para a fisica que e so visual. */
final class Touch {
    private Touch() {}

    static boolean inside(World w, double x, double y, double z) { return top(w, x, y, z) > -1e8; }

    /** Topo da caixa que contem o ponto, ou -1e9. */
    static double top(World w, double x, double y, double z) {
        int bx = MathX.floor(x), by = MathX.floor(y), bz = MathX.floor(z);
        double fx = x - bx, fy = y - by, fz = z - bz, t = -1e9;
        if (!w.loaded(bx, bz)) return by + 1;
        for (float[] q : w.collision(bx, by, bz)) if (fx >= q[0] && fx <= q[3] && fy >= q[1] && fy <= q[4] && fz >= q[2] && fz <= q[5]) t = Math.max(t, by + q[4]);
        return t;
    }
}
