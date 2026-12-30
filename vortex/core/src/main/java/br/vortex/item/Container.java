package br.vortex.item;

/** Conjunto de espacos de itens. Base do inventario e dos baus. */
public class Container {
    public final ItemStack[] slots;

    public Container(int n) {
        slots = new ItemStack[n];
    }

    /** Guarda o que couber entre [from,to) e devolve a sobra (ou null). */
    public ItemStack add(ItemStack s, int from, int to) {
        if (s == null) return null;
        for (int i = from; i < to && s != null; i++)
            if (slots[i] != null && slots[i].stacks(s)) {
                int n = Math.min(s.count(), s.item().maxStack - slots[i].count());
                if (n <= 0) continue;
                slots[i] = slots[i].withCount(slots[i].count() + n);
                s = s.withCount(s.count() - n);
            }
        for (int i = from; i < to && s != null; i++)
            if (slots[i] == null) {
                int n = Math.min(s.count(), s.item().maxStack);
                slots[i] = s.withCount(n);
                s = s.withCount(s.count() - n);
            }
        return s;
    }

    public ItemStack add(ItemStack s) {
        return add(s, 0, slots.length);
    }

    public int count(Item it) {
        int n = 0;
        for (ItemStack s : slots) if (s != null && s.item() == it) n += s.count();
        return n;
    }

    /** Remove exatamente n unidades ou nada. */
    public boolean take(Item it, int n) {
        if (count(it) < n) return false;
        while (n > 0) {
            int i = worst(it), k = Math.min(n, slots[i].count());
            slots[i] = slots[i].withCount(slots[i].count() - k);
            n -= k;
        }
        return true;
    }

    /** Espaco da unidade menos valiosa: sem melhoria e mais gasta; empate fica com o ultimo. -1 se nao ha. */
    public int worst(Item it) {
        int b = -1;
        for (int i = slots.length - 1; i >= 0; i--) {
            ItemStack s = slots[i];
            if (s != null && s.item() == it && (b < 0 || s.plus() < slots[b].plus() || s.plus() == slots[b].plus() && s.wear() > slots[b].wear())) b = i;
        }
        return b;
    }

    public boolean isEmpty() {
        for (ItemStack s : slots) if (s != null) return false;
        return true;
    }

    public int total() {
        int n = 0;
        for (ItemStack s : slots) if (s != null) n += s.count();
        return n;
    }
}
