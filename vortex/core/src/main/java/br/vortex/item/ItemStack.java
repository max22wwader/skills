package br.vortex.item;

/** Pilha imutavel de itens. Vazio e representado por null. */
public record ItemStack(Item item, int count, int wear, int plus) {
    public ItemStack(Item item, int count) {
        this(item, count, 0, 0);
    }

    public static ItemStack of(String key, int count) {
        return new ItemStack(Items.get(key), count);
    }

    public ItemStack withCount(int n) {
        return n <= 0 ? null : new ItemStack(item, n, wear, plus);
    }

    public boolean stacks(ItemStack o) {
        return o != null && o.item == item && o.wear == wear && o.plus == plus && item.maxStack > 1;
    }

    public int maxWear() {
        return item.durability + item.durability * plus / 5;
    }

    /** Desgasta; retorna null quando quebra. */
    public ItemStack wear(int n) {
        if (item.durability == 0) return this;
        return wear + n >= maxWear() ? null : new ItemStack(item, count, wear + n, plus);
    }

    public float damage() {
        return item.damage * (1 + .12f * plus);
    }

    public int armor() {
        return item.armor + (plus + 1) / 2;
    }

    public String label() {
        return item.name + (plus > 0 ? " +" + plus : "");
    }
}
