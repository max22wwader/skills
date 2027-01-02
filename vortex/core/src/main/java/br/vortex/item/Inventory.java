package br.vortex.item;

/** 0-8 barra rapida, 9-35 mochila, 36-39 armadura (cabeca, peito, pernas, pes), 40 mao esquerda. */
public final class Inventory extends Container {
    public static final int HOTBAR = 9, MAIN = 36, ARMOR = 36, OFFHAND = 40, SIZE = 41;
    public int selected;

    public Inventory() {
        super(SIZE);
    }

    public ItemStack held() {
        return slots[selected];
    }

    public ItemStack offhand() {
        return slots[OFFHAND];
    }

    @Override
    public ItemStack add(ItemStack s) {
        return add(s, 0, MAIN);
    }

    /** Cabe ao menos uma unidade? */
    public boolean fits(ItemStack s) {
        for (int i = 0; i < MAIN; i++) if (slots[i] == null || slots[i].stacks(s) && slots[i].count() < s.item().maxStack) return true;
        return false;
    }

    public int armor() {
        int a = 0;
        for (int i = ARMOR; i < ARMOR + 4; i++) if (slots[i] != null) a += slots[i].armor();
        return a;
    }

    public static boolean accepts(int slot, ItemStack s) {
        return s == null || slot < ARMOR || slot == OFFHAND || s.item().slot == slot - ARMOR;
    }

    public void wearSlot(int slot, int n) {
        if (slots[slot] != null) slots[slot] = slots[slot].wear(n);
    }
}
