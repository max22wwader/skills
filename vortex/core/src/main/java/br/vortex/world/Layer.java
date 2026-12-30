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

    private static boolean covered(World w, int x, int y, int z) {
        for (int h = y + 1, top = w.top(x, z); h <= top; h++) {
            Block b = Blocks.of(w.get(x, h, z));
            if (b.solid && b.mat != Mat.FOLHA) return true;
        }
        return false;
    }

    /** Nome do lugar em que se esta: praia baixa e fundo do mar ficam na altura do subsolo, mas nao sao subsolo. */
    public static String name(World w, int x, int y, int z) {
        if (w.dim != 0) return "Braseiro";
        Layer l = of(y);
        if (l.max >= SUPERFICIE.min || !w.loaded(x, z) || covered(w, x, y, z)) return l.nome;
        return Blocks.of(w.get(x, y, z)).fluid() ? "Debaixo d'Água" : SUPERFICIE.nome;
    }
}
