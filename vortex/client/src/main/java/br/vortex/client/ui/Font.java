package br.vortex.client.ui;

import br.vortex.client.engine.Gpu;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.util.HashMap;
import java.util.Map;
import org.lwjgl.stb.STBTTFontinfo;
import org.lwjgl.stb.STBTruetype;
import org.lwjgl.system.MemoryStack;
import org.lwjgl.system.MemoryUtil;

/** Letras desenhadas sob demanda num atlas compartilhado, no tamanho exato da tela. */
final class Font {
    static final int SIZE = 1024;

    record Glyph(float u0, float v0, float u1, float v1, int w, int h, int ox, int oy, float adv) {}

    /** Atlas unico para todas as fontes; esvaziado quando lota. */
    static final class Atlas {
        final int tex = Gpu.alphaTexture(SIZE, SIZE, null);
        final Map<Long, Glyph> glyphs = new HashMap<>();
        int x = 1, y = 1, row;
        boolean full;

        void reset() {
            glyphs.clear();
            x = y = 1;
            row = 0;
            full = false;
        }
    }

    private final ByteBuffer data;
    private final STBTTFontinfo info = STBTTFontinfo.create();
    private final Atlas atlas;
    private final int id;
    final float ascent;

    Font(Atlas a, int id, String res) {
        atlas = a;
        this.id = id;
        try (InputStream in = Font.class.getResourceAsStream("/fonts/" + res)) {
            byte[] b = in.readAllBytes();
            data = MemoryUtil.memAlloc(b.length).put(b).flip();
        } catch (IOException e) {
            throw new IllegalStateException("Fonte ausente: " + res, e);
        }
        if (!STBTruetype.stbtt_InitFont(info, data)) throw new IllegalStateException("Fonte inválida: " + res);
        try (MemoryStack s = MemoryStack.stackPush()) {
            var up = s.mallocInt(1);
            var dn = s.mallocInt(1);
            var gap = s.mallocInt(1);
            STBTruetype.stbtt_GetFontVMetrics(info, up, dn, gap);
            ascent = up.get(0) / (float) (up.get(0) - dn.get(0));
        }
    }

    Glyph glyph(int c, int px) {
        long k = (long) id << 48 | (long) px << 24 | c;
        Glyph g = atlas.glyphs.get(k);
        if (g != null) return g;
        try (MemoryStack s = MemoryStack.stackPush()) {
            float sc = STBTruetype.stbtt_ScaleForPixelHeight(info, px);
            var x0 = s.mallocInt(1);
            var y0 = s.mallocInt(1);
            var x1 = s.mallocInt(1);
            var y1 = s.mallocInt(1);
            var adv = s.mallocInt(1);
            var lsb = s.mallocInt(1);
            STBTruetype.stbtt_GetCodepointHMetrics(info, c, adv, lsb);
            STBTruetype.stbtt_GetCodepointBitmapBox(info, c, sc, sc, x0, y0, x1, y1);
            int w = x1.get(0) - x0.get(0), h = y1.get(0) - y0.get(0);
            if (w > 0 && h > 0) {
                if (atlas.x + w + 1 > SIZE) {
                    atlas.x = 1;
                    atlas.y += atlas.row + 1;
                    atlas.row = 0;
                }
                if (atlas.y + h + 1 > SIZE) {
                    atlas.full = true;
                    return new Glyph(0, 0, 0, 0, 0, 0, 0, 0, adv.get(0) * sc);
                }
                ByteBuffer b = MemoryUtil.memAlloc(w * h);
                STBTruetype.stbtt_MakeCodepointBitmap(info, b, w, h, w, sc, sc, c);
                Gpu.alphaUpdate(atlas.tex, atlas.x, atlas.y, w, h, b);
                MemoryUtil.memFree(b);
                g = new Glyph(atlas.x / (float) SIZE, atlas.y / (float) SIZE, (atlas.x + w) / (float) SIZE, (atlas.y + h) / (float) SIZE, w, h, x0.get(0), y0.get(0), adv.get(0) * sc);
                atlas.x += w + 1;
                atlas.row = Math.max(atlas.row, h);
            } else g = new Glyph(0, 0, 0, 0, 0, 0, 0, 0, adv.get(0) * sc);
            atlas.glyphs.put(k, g);
            return g;
        }
    }
}
