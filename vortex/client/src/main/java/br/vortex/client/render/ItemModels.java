package br.vortex.client.render;

import br.vortex.client.engine.Mat4;
import br.vortex.item.Item;
import br.vortex.world.Block;
import br.vortex.world.Shape;

/** Item como objeto 3D: modelo proprio (Solids), bloco em miniatura ou icone com espessura. Centrado na origem, tamanho 1. */
final class ItemModels {
    private final Textures tex;
    private final float[][] sides;
    /** Camada de cada pele de Clay. */
    final int[] skins = new int[Clay.SKIN.length];

    ItemModels(Textures t) {
        tex = t;
        sides = new float[t.icon.length][];
        for (int i = 0; i < skins.length; i++) skins[i] = t.get(Clay.SKIN[i]);
    }

    /** So chama e vidro aceso brilham sozinhos; o totem ilumina, mas e feito de pano e batata. */
    static boolean hot(Item i) { return i.emitsLight() && i.kind != Item.Kind.ESCUDO && !i.key.equals("totem_batata"); }

    boolean flat(Item i) { return tex.icon[i.id] >= 0; }

    void draw(Batch b, Mat4 m, Item i) {
        if (Solids.has(i)) {
            Clay.Solid q = Solids.of(i.key, 1);
            double s = .92 / q.span();
            b.solid(new Mat4().set(m).scale(s, s, s).translate(-(q.x0 + q.x1) / 2, -(q.y0 + q.y1) / 2, -(q.z0 + q.z1) / 2), q, skins);
        } else if (tex.icon[i.id] < 0) block(b, m, i.block, 0);
        else plate(b, m, i.id, tex.icon[i.id]);
    }

    void block(Batch b, Mat4 m, Block k, int meta) {
        Mat4 c = new Mat4().set(m).translate(-.5, -.5, -.5);
        int top = tex.block[k.id * 3], bottom = tex.block[k.id * 3 + 1], side = tex.block[k.id * 3 + 2], color = b.color;
        boolean grass = k.key.startsWith("grama"), tint = grass || k.key.equals("folha_mata");
        int green = 0x5fa540;
        if (tint && !grass) b.color = tint(color, green);
        for (float[] x : k.shape == Shape.BOXES ? k.model.boxes(meta, 0) : Block.FULL) b.box(c, x[0], x[1], x[2], x[3], x[4], x[5], top, bottom, side, true);
        if (grass) {
            b.color = tint(color, k.key.equals("grama_seca") ? 0xa49c4c : green);
            b.quad(c, new float[]{0, 1.002f, 1, 1, 1.002f, 1, 1, 1.002f, 0, 0, 1.002f, 0}, top, 0, 0, 1, 1);
            for (int d = 0; d < 6; d++) {
                if (d == 2 || d == 3) continue;
                float[] p = new float[12];
                for (int q = 0; q < 4; q++) for (int a = 0; a < 3; a++) p[q * 3 + a] = Mesher.CORNER[d][q][a] + Mesher.DIR[d][a] * .002f;
                b.quad(c, p, tex.get("franja"), 0, 0, 1, 1);
            }
        }
        b.color = color;
    }

    private static int tint(int abgr, int rgb) {
        int r = (abgr & 255) * (rgb >> 16) / 255, g = (abgr >> 8 & 255) * (rgb >> 8 & 255) / 255, bl = (abgr >> 16 & 255) * (rgb & 255) / 255;
        return abgr & 0xff000000 | bl << 16 | g << 8 | r;
    }

    private void plate(Batch b, Mat4 m, int id, int layer) {
        float h = .5f, d = 1 / 32f;
        b.quad(m, new float[]{-h, -h, d, h, -h, d, h, h, d, -h, h, d}, layer, 0, 0, 1, 1);
        b.quad(m, new float[]{h, -h, -d, -h, -h, -d, -h, h, -d, h, h, -d}, layer, 1, 0, 0, 1);
        if (sides[id] == null) sides[id] = edges(tex.layers.get(layer), d);
        float[] s = sides[id], p = new float[12];
        for (int i = 0; i < s.length; i += 14) {
            System.arraycopy(s, i, p, 0, 12);
            b.quad(m, p, layer, s[i + 12], s[i + 13], s[i + 12], s[i + 13]);
        }
    }

    /** Bordas do recorte, unindo pixels vizinhos na mesma linha com a mesma cor de borda. */
    private static float[] edges(int[] px, float d) {
        java.util.List<float[]> l = new java.util.ArrayList<>();
        for (int y = 0; y < 32; y++)
            for (int x = 0; x < 32; x++) {
                if (px[y * 32 + x] >>> 24 < 128) continue;
                float x0 = x / 32f - .5f, x1 = x0 + 1 / 32f, y1 = .5f - y / 32f, y0 = y1 - 1 / 32f, u = (x + .5f) / 32, v = (y + .5f) / 32;
                if (x == 0 || px[y * 32 + x - 1] >>> 24 < 128) l.add(new float[]{x0, y0, -d, x0, y0, d, x0, y1, d, x0, y1, -d, u, v});
                if (x == 31 || px[y * 32 + x + 1] >>> 24 < 128) l.add(new float[]{x1, y0, d, x1, y0, -d, x1, y1, -d, x1, y1, d, u, v});
                if (y == 0 || px[y * 32 - 32 + x] >>> 24 < 128) l.add(new float[]{x0, y1, d, x1, y1, d, x1, y1, -d, x0, y1, -d, u, v});
                if (y == 31 || px[y * 32 + 32 + x] >>> 24 < 128) l.add(new float[]{x0, y0, -d, x1, y0, -d, x1, y0, d, x0, y0, d, u, v});
            }
        float[] o = new float[l.size() * 14];
        for (int i = 0; i < l.size(); i++) System.arraycopy(l.get(i), 0, o, i * 14, 14);
        return o;
    }
}
