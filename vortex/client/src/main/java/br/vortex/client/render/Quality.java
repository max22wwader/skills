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
    /** Materiais: 0 cor pura, 1 relevo, aspereza e metal, 2 com profundidade nas texturas. */
    public int materials = 1;
    /** Oclusao, luz rebatida, sombra de contato e reflexos no molhado: 0 sem, 1 normal, 2 fina. */
    public int indirect = 1;
    /** Feixes de luz pelo mapa de sombras; exige sombras e raios ligados. */
    public boolean volume = true;
    public boolean blur = true;
    /** Luzes dinamicas por quadro (0 desliga). */
    public int lights = 10;
    /** 0 poucas a 3 muitas. */
    public int particles = 2;
    /** Resolucao interna em porcento. */
    public int scale = 100;

    /** Copia solta: o desenho usa a sua ate que os recursos da nova escolha estejam prontos. */
    public Quality copy() {
        Quality q = new Quality();
        q.set(view, shadow, water, clouds, bloom, rays, sway, lush, fxaa, lights, particles, scale, materials, indirect, volume, blur);
        q.preset = preset;
        return q;
    }

    public Quality preset(int p) {
        preset = p;
        switch (p) {
            case 0 -> set(5, 0, 0, 0, false, false, false, false, false, 2, 0, 75, 0, 0, false, false);
            case 1 -> set(7, 1024, 1, 1, false, false, true, false, true, 6, 1, 100, 1, 0, false, false);
            case 2 -> set(9, 2048, 2, 2, true, true, true, true, true, 10, 2, 100, 1, 1, true, true);
            case 3 -> set(14, 4096, 2, 2, true, true, true, true, true, 16, 3, 100, 2, 2, true, true);
            default -> { }
        }
        return this;
    }

    private void set(int v, int s, int w, int c, boolean b, boolean r, boolean y, boolean l, boolean f, int li, int pa, int sc, int m, int in, boolean vo, boolean bl) {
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
        materials = m;
        indirect = in;
        volume = vo;
        blur = bl;
    }
}
