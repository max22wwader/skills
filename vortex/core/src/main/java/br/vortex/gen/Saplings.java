package br.vortex.gen;

import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Fruit;
import br.vortex.world.Mat;
import br.vortex.world.World;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.SplittableRandom;
import java.util.function.Predicate;

/** Muda que vira arvore num mundo ja carregado, pela mesma rotina que planta as do relevo. */
public final class Saplings {
    private Saplings() {}

    /** Rascunho da arvore: le o mundo, mas so anota o que escreveria. */
    private static final class Sketch extends Placer {
        final World w;
        final Map<Long, int[]> plan = new LinkedHashMap<>();
        boolean torn;

        Sketch(World w) {
            super(null, 0);
            this.w = w;
        }

        private static long key(int x, int y, int z) { return (long) (x & 0x3ffffff) << 34 | (long) (z & 0x3ffffff) << 8 | y & 0xff; }

        @Override
        boolean in(int x, int y, int z) {
            boolean ok = y > 0 && y < World.H - 1 && w.loaded(x, z);
            torn |= !ok;
            return ok;
        }

        @Override
        int get(int x, int y, int z) {
            int[] a = plan.get(key(x, y, z));
            return a != null ? a[3] : in(x, y, z) ? w.get(x, y, z) : 0;
        }

        @Override
        void set(int x, int y, int z, int state) { if (in(x, y, z)) plan.put(key(x, y, z), new int[]{x, y, z, state}); }

        @Override
        void fruit(int x, int y, int z, Block b) { soft(x, y, z, Blocks.state(b, Fruit.FLOR)); }
    }

    public static boolean is(Block b) { return b.key.startsWith("muda_"); }

    public static boolean soil(Block muda, Block under) {
        return under.solid && (under.mat == Mat.TERRA && under != Blocks.TAIPA || muda == Blocks.MUDA_COQUEIRO && under == Blocks.AREIA);
    }

    /** Muda da arvore que da esta fruta, ou null. */
    public static Block from(Block fruit) {
        return fruit == Blocks.FR_MANGA ? Blocks.MUDA_MANGUEIRA : fruit == Blocks.FR_LARANJA ? Blocks.MUDA_LARANJEIRA : fruit == Blocks.FR_MACA ? Blocks.MUDA_MACIEIRA
                : fruit == Blocks.FR_PERA ? Blocks.MUDA_PEREIRA : fruit == Blocks.FR_CAJU ? Blocks.MUDA_CAJUEIRO : fruit == Blocks.FR_COCO ? Blocks.MUDA_COQUEIRO : null;
    }

    /**
     * Cresce de uma vez. Falso, sem tocar em nada, se falta terra, se um chunk vizinho nao esta carregado
     * ou se ha algo firme (ou alguem, conforme busy) no caminho do tronco. Copa nunca apaga obra de jogador.
     */
    public static boolean grow(World w, SplittableRandom r, Block muda, int x, int y, int z, Predicate<int[]> busy) {
        if (!soil(muda, w.block(x, y - 1, z))) return false;
        Sketch s = new Sketch(w);
        Trees.grow(s, r, muda.key.substring(5), x, y, z);
        if (s.torn) return false;
        for (int[] a : s.plan.values()) {
            if (Blocks.of(a[3]).mat != Mat.MADEIRA) continue;
            Block b = w.block(a[0], a[1], a[2]);
            boolean self = a[0] == x && a[1] == y && a[2] == z;
            if (!self && !b.replaceable && !b.key.startsWith("folha") || b.fluid() || busy.test(a)) return false;
        }
        // tronco, copa e fruta, nesta ordem: ninguem fica sem apoio no meio do caminho
        for (int pass = 0; pass < 3; pass++)
            for (int[] a : s.plan.values()) {
                Block b = Blocks.of(a[3]);
                if ((b.mat == Mat.MADEIRA ? 0 : Fruit.is(b) ? 2 : 1) != pass || pass > 0 && w.block(a[0], a[1], a[2]).fluid()) continue;
                w.set(a[0], a[1], a[2], a[3]);
            }
        return true;
    }
}
