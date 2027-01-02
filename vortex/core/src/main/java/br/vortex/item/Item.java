package br.vortex.item;

import br.vortex.world.Block;
import br.vortex.world.ToolType;

public final class Item {
    public enum Kind { BLOCO, MATERIAL, FERRAMENTA, ARMA, ARCO, MAGIA, ESCUDO, ARMADURA, COMIDA, BEBIDA, CURA, RENASCIMENTO, ESPECIAL }

    public final int id;
    public final String key, name;
    public Kind kind = Kind.MATERIAL;
    public String desc = "";
    public int maxStack = 64, durability;
    public Block block;
    public ToolType tool = ToolType.NENHUMA;
    public int tier;
    public float damage = 1, reach = 3.4f;
    /** Intervalo entre golpes, em ticks (20 por segundo). */
    public int cooldown = 8;
    public int food, water, heal;
    /** Efeito aplicado ao consumir: "chave:segundos:nivel". */
    public String effect;
    /** 0 cabeca, 1 peito, 2 pernas, 3 pes; -1 nao veste. */
    public int slot = -1;
    public int armor;
    /** Luz emitida na mao (0-15 por canal). */
    public int lr, lg, lb;
    /** Fracao de vida devolvida ao evitar a morte; 0 = nao e item de renascimento. */
    public float reviveHeal;
    public int reviveProtect;
    /** Combustivel para a fornalha, em pontos. */
    public int fuel;

    Item(int id, String key, String name) {
        this.id = id;
        this.key = key;
        this.name = name;
    }

    /** Comer, beber ou se tratar agora muda alguma coisa? Cliente e servidor usam a mesma regra. */
    public boolean helps(float foodNow, float waterNow, float hp, float maxHp) {
        return effect != null || food > 0 && foodNow < 20 || water > 0 && waterNow < 20 || heal > 0 && hp < maxHp;
    }

    Item kind(Kind k) { kind = k; return this; }
    Item desc(String d) { desc = d; return this; }
    Item stack(int n) { maxStack = n; return this; }
    Item dur(int n) { durability = n; maxStack = 1; return this; }
    Item food(int f, int w) { kind = Kind.COMIDA; food = f; water = w; return this; }
    Item heal(int h) { heal = h; return this; }
    Item effect(String e) { effect = e; return this; }
    Item light(int r, int g, int b) { lr = r; lg = g; lb = b; return this; }
    Item weapon(double dmg, int cd, double reach) { damage = (float) dmg; cooldown = cd; this.reach = (float) reach; return this; }
    Item revive(double heal, int protect) { reviveHeal = (float) heal; reviveProtect = protect; return this; }
    Item fuel(int f) { fuel = f; return this; }

    /** Boia na agua: madeira, folhas, comida, couro e panos. Pedra, metal, terra e joias afundam. */
    public boolean floats() {
        if (block != null) return block.mat == br.vortex.world.Mat.MADEIRA || block.mat == br.vortex.world.Mat.FOLHA;
        if (tier > 1 || key.equals("moeda") || key.equals("cabaca_lava")) return false;
        for (String s : new String[]{"cobre", "ferro", "ouro", "vortexita", "turmalina", "rubi", "silex", "argila", "osso", "presa", "pedra", "sentinela", "lanterna", "coracao"}) if (key.contains(s)) return false;
        return true;
    }

    public boolean emitsLight() { return (lr | lg | lb) != 0; }

    /** Velocidade de mineracao da ferramenta contra o tipo certo de bloco. */
    public float speed() { return tool == ToolType.NENHUMA ? 1 : new float[]{1, 2, 3.6f, 4.8f, 6.2f, 8.2f, 11}[tier]; }

    @Override
    public String toString() { return key; }
}
