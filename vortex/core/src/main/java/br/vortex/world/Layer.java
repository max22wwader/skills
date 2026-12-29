package br.vortex.world;

/** Faixas de altura do mundo, de baixo para cima. */
public enum Layer {
    BASE("Rocha-Raiz", 0, 4), PROFUNDO("Subsolo Profundo", 5, 39), INTERMEDIARIO("Subsolo Intermediário", 40, 63),
    SUPERFICIE("Superfície", 64, 140), PICOS("Picos e Montanhas", 141, 200), CEU("Céu", 201, 255);

    public final String nome;
    public final int min, max;

    Layer(String nome, int min, int max) {
        this.nome = nome;
        this.min = min;
        this.max = max;
    }

    public static Layer of(int y) {
        for (Layer l : values()) if (y <= l.max) return l;
        return CEU;
    }
}
