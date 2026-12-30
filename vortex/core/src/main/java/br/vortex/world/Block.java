package br.vortex.world;

import br.vortex.util.MathX;

/** Definicao imutavel (apos o registro) de um tipo de bloco. */
public final class Block {
    /** Caixas {x0,y0,z0,x1,y1,z1}; conn: bits de vizinhos conectados (N,S,O,L). */
    public interface BoxModel {
        float[][] boxes(int meta, int conn);
    }

    public static final float[][] FULL = {{0, 0, 0, 1, 1, 1}};
    public static final float[][] NONE = {};

    public final int id;
    public final String key, name;
    /** Fruta no pe; folha ou tronco, que a seguram. */
    public final boolean fruit, branch;
    public Shape shape = Shape.CUBE;
    public boolean solid = true, opaque = true, translucent, falls, climb, connects, sway, replaceable, needsGround, usable;
    /** Emissao de luz por canal, 0 a 15. */
    public int lr, lg, lb;
    public int opacity = 15;
    public float hardness = 1f;
    public ToolType tool = ToolType.NENHUMA;
    /** Nivel minimo de ferramenta para soltar o item. */
    public int tier;
    public Mat mat = Mat.PEDRA;
    public String top, bottom, side;
    /** Item solto; null = o proprio bloco; "" = nada. */
    public String drop;
    public int dropMin = 1, dropMax = 1;
    public String bonus;
    public float bonusChance;
    /** Dano por contato a cada meio segundo. */
    public float contact;
    public int xp;
    public int stages;
    public BoxModel model;

    Block(int id, String key, String name) {
        this.id = id;
        this.key = key;
        fruit = key.startsWith("fruto_");
        branch = key.startsWith("folha") || key.startsWith("tronco");
        this.name = name;
        top = bottom = side = key;
    }

    Block tex(String all) { top = bottom = side = all; return this; }
    Block tex(String t, String b, String s) { top = t; bottom = b; side = s; return this; }
    Block hard(double h, ToolType t, int tier) { hardness = (float) h; tool = t; this.tier = tier; return this; }
    Block mat(Mat m) { mat = m; return this; }
    Block light(int r, int g, int b) { lr = r; lg = g; lb = b; return this; }
    Block falls() { falls = true; return this; }
    Block use() { usable = true; return this; }
    Block drop(String item, int min, int max) { drop = item; dropMin = min; dropMax = max; return this; }
    Block drop(String item) { return drop(item, 1, 1); }
    Block bonus(String item, double chance) { bonus = item; bonusChance = (float) chance; return this; }
    Block xp(int v) { xp = v; return this; }
    Block contact(double v) { contact = (float) v; return this; }

    /** Vidro e folhas: cubo que nao esconde os vizinhos. */
    Block cutout(int op) { opaque = false; opacity = op; return this; }

    Block plant() {
        shape = Shape.CROSS;
        solid = opaque = false;
        opacity = 0;
        hardness = 0;
        mat = Mat.FOLHA;
        sway = replaceable = needsGround = true;
        return this;
    }

    Block boxes(BoxModel m) {
        shape = Shape.BOXES;
        opaque = false;
        opacity = 0;
        model = m;
        return this;
    }

    Block boxes(double... b) {
        float[] f = new float[6];
        for (int i = 0; i < 6; i++) f[i] = (float) b[i];
        float[][] a = {f};
        return boxes((m, c) -> a);
    }

    Block ghost() { solid = false; return this; }
    Block ground() { needsGround = true; return this; }

    public boolean isLight() { return (lr | lg | lb) != 0; }
    public boolean fluid() { return shape == Shape.FLUID; }

    public float[][] collision(int meta, int conn) {
        if (!solid) return NONE;
        return shape == Shape.BOXES ? model.boxes(meta, conn) : FULL;
    }

    public float[][] outline(int meta, int conn) {
        return switch (shape) {
            case AIR, FLUID -> NONE;
            case CUBE -> FULL;
            case CROSS -> new float[][]{{0.15f, 0, 0.15f, 0.85f, 0.85f, 0.85f}};
            case BOXES -> model.boxes(meta, conn);
        };
    }

    static float[][] rot(float[][] in, int quarter) {
        float[][] o = new float[in.length][];
        for (int i = 0; i < in.length; i++) {
            float[] b = in[i].clone();
            for (int q = 0; q < (quarter & 3); q++) b = new float[]{1 - b[5], b[1], b[0], 1 - b[2], b[4], b[3]};
            o[i] = b;
        }
        return o;
    }

    @Override
    public String toString() { return key + "#" + MathX.clamp(id, 0, 1023); }
}
