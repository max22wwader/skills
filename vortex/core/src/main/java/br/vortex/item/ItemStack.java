package br.vortex.item;

/** Pilha imutavel de itens. Vazio e representado por null. */
public record ItemStack(Item item, int count, int wear, int plus) {
    /** Ate onde a forja aprimora. */
    public static final int MAX_PLUS = 5;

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

    private static String num(double v) {
        int n = (int) Math.round(v * 10);
        return n / 10 + (n % 10 == 0 ? "" : "," + n % 10);
    }

    /** O que muda no proximo aprimoramento, em numeros; vazio se nao ha proximo. */
    public String gains() {
        if (item.durability == 0 || plus >= MAX_PLUS) return "";
        ItemStack n = new ItemStack(item, 1, 0, plus + 1);
        StringBuilder b = new StringBuilder();
        if (item.damage > 0 && item.slot < 0) b.append("Dano ").append(num(damage())).append(" → ").append(num(n.damage())).append(" · ");
        if (item.kind == Item.Kind.FERRAMENTA && item.tool != br.vortex.world.ToolType.NENHUMA) b.append("Rapidez +").append(plus * 10).append("% → +").append(plus * 10 + 10).append("% · ");
        if (n.armor() > armor() && item.slot >= 0) b.append("Defesa ").append(armor()).append(" → ").append(n.armor()).append(" · ");
        return b.append("Resistência ").append(maxWear()).append(" → ").append(n.maxWear()).toString();
    }

    public String label() {
        return item.name + (plus > 0 ? " +" + plus : "");
    }
}
