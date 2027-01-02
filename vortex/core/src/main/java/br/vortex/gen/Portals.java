package br.vortex.gen;

import br.vortex.world.Blocks;
import br.vortex.world.World;

/** Reconhecimento, ativacao e construcao dos aneis de Redemoinho. */
public final class Portals {
    private Portals() {}

    /** Procura um anel completo e apagado de Pedra-Vortice em volta do ponto e o acende. */
    public static boolean ignite(World w, int x, int y, int z) {
        for (int cx = x - 2; cx <= x + 2; cx++)
            for (int cz = z - 2; cz <= z + 2; cz++)
                for (int cy = y; cy >= y - 1; cy--)
                    if (ring(w, cx, cy, cz) && !lit(w, cx, cy, cz)) {
                        for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) w.set(cx + dx, cy, cz + dz, Blocks.PORTAL);
                        return true;
                    }
        return false;
    }

    /** Aceso por inteiro: nada a fazer, nem chama a gastar. */
    private static boolean lit(World w, int cx, int cy, int cz) {
        for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) if (w.block(cx + dx, cy, cz + dz) != Blocks.PORTAL) return false;
        return true;
    }

    private static boolean ring(World w, int cx, int cy, int cz) {
        for (int dx = -2; dx <= 2; dx++)
            for (int dz = -2; dz <= 2; dz++) {
                boolean edge = Math.abs(dx) == 2 || Math.abs(dz) == 2;
                var b = w.block(cx + dx, cy, cz + dz);
                if (edge ? b != Blocks.PEDRA_VORTICE : !(b.replaceable || b == Blocks.PORTAL)) return false;
            }
        return true;
    }

    /** Anel incompleto: apaga o redemoinho que perdeu a borda. */
    public static void check(World w, int x, int y, int z) {
        for (int dx = -3; dx <= 3; dx++)
            for (int dz = -3; dz <= 3; dz++)
                if (w.block(x + dx, y, z + dz) == Blocks.PORTAL) {
                    boolean ok = false;
                    for (int cx = -1; cx <= 1 && !ok; cx++) for (int cz = -1; cz <= 1 && !ok; cz++) ok = ring(w, x + dx + cx, y, z + dz + cz);
                    if (!ok) w.set(x + dx, y, z + dz, Blocks.AR);
                }
    }

    public static void build(World w, int x, int y, int z) {
        Structures.portal(w::set, x, y, z);
    }

    /** Portal mais proximo nos chunks carregados em volta, como {x,y,z}, ou null. */
    public static int[] find(World w, int x, int z, int radius) {
        int[] best = null;
        long bd = Long.MAX_VALUE;
        for (int bx = x - radius; bx <= x + radius; bx++)
            for (int bz = z - radius; bz <= z + radius; bz++) {
                if (!w.loaded(bx, bz)) continue;
                for (int y = w.chunk(bx >> 4, bz >> 4).height() - 1; y > 0; y--)
                    if (Blocks.id(w.get(bx, y, bz)) == Blocks.PORTAL.id) {
                        long d = (long) (bx - x) * (bx - x) + (long) (bz - z) * (bz - z);
                        if (d < bd) {
                            bd = d;
                            best = new int[]{bx, y, bz};
                        }
                        break;
                    }
            }
        return best;
    }
}
