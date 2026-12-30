package br.vortex.item;

import br.vortex.world.Block;

/**
 * Receita. station null = feita na mao.
 * cells: 3x3 encostado no canto, indice do ingrediente em cada casa ou -1; null = mistura (qualquer lugar) ou forno, que nao usa grade.
 */
public record Recipe(int id, String category, Block station, int level, ItemStack out, ItemStack[] in, int[] cells) {
    public boolean canCraft(Container inv) {
        for (ItemStack s : in) if (inv.count(s.item()) < s.count()) return false;
        return true;
    }

    /** Quantas vezes a receita pode ser repetida com o que ha no inventario. */
    public int times(Container inv) {
        int n = 64;
        for (ItemStack s : in) n = Math.min(n, inv.count(s.item()) / s.count());
        return n;
    }

    /** Forno e coisa de fogo e lenha: nao passa pela grade. */
    public boolean grid() { return station != br.vortex.world.Blocks.FORNALHA; }

    /** Onde a grade de sugestao poe cada ingrediente; a mistura vai em fila. */
    public int[] plan() {
        if (cells != null) return cells;
        int[] p = new int[9];
        for (int i = 0; i < 9; i++) p[i] = i < in.length ? i : -1;
        return p;
    }

    /** Unidades pedidas em cada casa do plano: a conta da receita repartida, com a sobra nas primeiras. */
    public int[] need() {
        int[] p = plan(), n = new int[9];
        for (int k = 0; k < in.length; k++) {
            int cells = 0, seen = 0;
            for (int c : p) if (c == k) cells++;
            for (int i = 0; i < 9; i++) if (p[i] == k) n[i] = in[k].count() / cells + (seen++ < in[k].count() % cells ? 1 : 0);
        }
        return n;
    }
}
