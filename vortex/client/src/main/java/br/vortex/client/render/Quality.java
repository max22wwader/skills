package br.vortex.client.render;

/** Niveis graficos. Cada campo tambem pode ser mudado sozinho nas opcoes. */
public final class Quality {
    public static final String[] NAMES = {"Baixo", "Médio", "Alto", "Ultra", "Personalizado"};

    public int preset = 2;
    /** Alcance de visao em chunks. */
    public int view = 9;
    /** 0 desligada; senao resolucao do mapa. */
    public int shadow = 2048;
    /** 0 simples, 1 ondas e ceu refletido, 2 reflexo da cena e refracao. */
    public int water = 2;
    /** 0 sem nuvens, 1 planas, 2 com volume. */
    public int clouds = 2;
    public boolean bloom = true, rays = true, sway = true, lush = true, fxaa = true;
    /** Luzes dinamicas por quadro (0 desliga). */
    public int lights = 10;
    /** 0 poucas a 3 muitas. */
    public int particles = 2;
    /** Resolucao interna em porcento. */
    public int scale = 100;

    public Quality preset(int p) {
        preset = p;
        switch (p) {
            case 0 -> set(5, 0, 0, 0, false, false, false, false, false, 2, 0, 75);
            case 1 -> set(7, 1024, 1, 1, false, false, true, false, true, 6, 1, 100);
            case 2 -> set(9, 2048, 2, 2, true, true, true, true, true, 10, 2, 100);
            case 3 -> set(14, 4096, 2, 2, true, true, true, true, true, 16, 3, 100);
            default -> { }
        }
        return this;
    }

    private void set(int v, int s, int w, int c, boolean b, boolean r, boolean y, boolean l, boolean f, int li, int pa, int sc) {
        view = v;
        shadow = s;
        water = w;
        clouds = c;
        bloom = b;
        rays = r;
        sway = y;
        lush = l;
        fxaa = f;
        lights = li;
        particles = pa;
        scale = sc;
    }
}
