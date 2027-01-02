package br.vortex.combat;

public enum Effect {
    VENENO("Veneno", false, 0x7ac74f),
    FOGO("Em chamas", false, 0xff7a2a),
    LENTIDAO("Lentidão", false, 0x6d7f9c),
    FRAQUEZA("Fraqueza", false, 0x8a6f8f),
    REGENERACAO("Regeneração", true, 0xff6f91),
    FORCA("Força", true, 0xe0533d),
    VELOCIDADE("Velocidade", true, 0xf2c14e),
    PROTECAO("Proteção", true, 0xe8d9a0),
    FRESCOR("Frescor", true, 0x63c7d6),
    /** Impede que itens de renascimento disparem em sequencia. */
    CANSACO_ALMA("Cansaço da Alma", false, 0x555066);

    public final String nome;
    public final boolean good;
    public final int color;

    Effect(String nome, boolean good, int color) {
        this.nome = nome;
        this.good = good;
        this.color = color;
    }

    private static final Effect[] ALL = values();

    public static Effect of(int i) { return ALL[i]; }

    public static Effect byKey(String k) {
        for (Effect e : ALL) if (e.name().equalsIgnoreCase(k)) return e;
        return null;
    }
}
