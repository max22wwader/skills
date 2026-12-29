package br.vortex.item;

import br.vortex.world.Block;

/** Receita por lista de ingredientes. station null = feita na mao. */
public record Recipe(int id, String category, Block station, int level, ItemStack out, ItemStack[] in) {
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
}
