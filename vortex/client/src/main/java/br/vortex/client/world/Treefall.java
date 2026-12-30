package br.vortex.client.world;

import br.vortex.util.MathX;
import br.vortex.world.Blocks;
import br.vortex.world.Timber;
import br.vortex.world.World;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Arvore cortada tombando inteira para longe de quem cortou. So visual: os blocos ja sairam do mundo. */
public final class Treefall {
    /** Um bloco da arvore: posicao em relacao ao corte, estado, faces a mostra (bits de Mesher.DIR) e luz de onde estava. */
    public record Part(int x, int y, int z, int state, int faces, int light) {}

    private static final int[][] SIDE = {{-1, 0, 0}, {1, 0, 0}, {0, -1, 0}, {0, 1, 0}, {0, 0, -1}, {0, 0, 1}};
    private static final int REST = 9;
    public final double x, y, z, dx, dz;
    public final List<Part> parts = new ArrayList<>();
    /** Graus a partir de em pe. */
    public double lean, oLean;
    /** Ticks desde que bateu no chao; -1 enquanto cai. */
    public int down = -1;
    public final int tall;
    private double spin = .5;
    private int age;

    public Treefall(World w, Timber t, int bx, int by, int bz, float yaw) {
        double a = Math.toRadians(yaw);
        dx = -Math.sin(a);
        dz = Math.cos(a);
        // o pe gira sobre a borda do toco do lado da queda
        x = bx + .5 + dx * .5;
        y = by;
        z = bz + .5 + dz * .5;
        Set<Long> all = new HashSet<>();
        int top = 0;
        for (int[] l : t.logs) {
            all.add(Timber.at(l[0], l[1], l[2]));
            top = Math.max(top, l[1] - by);
        }
        for (int[] l : t.leaves) all.add(Timber.at(l[0], l[1], l[2]));
        tall = top + 1;
        for (List<int[]> k : List.of(t.logs, t.leaves)) for (int[] l : k) {
            int faces = 0, light = w.light(l[0], l[1], l[2]) & 0xffff;
            for (int d = 0; d < 6; d++) {
                int nx = l[0] + SIDE[d][0], ny = l[1] + SIDE[d][1], nz = l[2] + SIDE[d][2];
                if (all.contains(Timber.at(nx, ny, nz))) continue;
                faces |= 1 << d;
                // o toro e opaco e nao guarda luz: vale a do ar ao lado
                light = brighter(light, w.light(nx, ny, nz) & 0xffff);
            }
            if (faces != 0) parts.add(new Part(l[0] - bx, l[1] - by, l[2] - bz, l[3], faces, light));
        }
    }

    private static int brighter(int a, int b) {
        int o = 0;
        for (int i = 0; i < 16; i += 4) o |= Math.max(a >> i & 15, b >> i & 15) << i;
        return o;
    }

    /** Onde esta agora um ponto que, com a arvore em pe, ficava em (px, py, pz) a partir do canto do corte. */
    public double[] at(double px, double py, double pz, double deg) {
        double qx = px - .5 - dx * .5, qz = pz - .5 - dz * .5, along = qx * dx + qz * dz, s = Math.sin(Math.toRadians(deg)), c = Math.cos(Math.toRadians(deg)), go = along * (c - 1) + py * s;
        return new double[]{x + qx + dx * go, y + py * c - along * s, z + qz + dz * go};
    }

    /** Devolve true no tick em que bate no chao. */
    public boolean tick(World w) {
        age++;
        oLean = lean;
        if (down >= 0) {
            down++;
            return false;
        }
        spin += .04 + Math.sin(Math.toRadians(lean)) * .95;
        lean = Math.min(96, lean + spin);
        if (lean < 96 && !(lean > 22 && hits(w))) return false;
        down = 0;
        return true;
    }

    /** A metade de cima do tronco encostou em algo firme que nao seja folhagem. */
    private boolean hits(World w) {
        for (Part p : parts) {
            if (p.y * 2 < tall || !Blocks.of(p.state).key.startsWith("tronco")) continue;
            double[] q = at(p.x + .5, p.y + .5, p.z + .5, lean);
            int by = MathX.floor(q[1] - .4);
            if (by >= 0 && !w.block(MathX.floor(q[0]), by, MathX.floor(q[2])).key.startsWith("folha") && Touch.inside(w, q[0], q[1] - .4, q[2])) return true;
        }
        return false;
    }

    public boolean gone() { return down >= REST || age > 200; }

    /** Depois do baque encolhe ate sumir entre as folhas que voaram. */
    public double size(double a) { return down < 0 ? 1 : MathX.clamp(1 - (down + a - 3) / (REST - 3.0), 0, 1); }
}
