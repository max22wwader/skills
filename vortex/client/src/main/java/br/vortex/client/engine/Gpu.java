package br.vortex.client.engine;

import static org.lwjgl.opengl.GL33C.*;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.file.Files;
import java.nio.file.Path;
import org.lwjgl.stb.STBImageWrite;
import org.lwjgl.system.MemoryUtil;

/** Estado da GPU. Fora do pacote engine ninguem chama OpenGL: e aqui que um porte trocaria a API grafica. */
public final class Gpu {
    private Gpu() {}

    private static int emptyVao, drawCalls, quadCount, lastCalls, lastQuads;

    static void drawn(int quads) {
        drawCalls++;
        quadCount += quads;
    }

    public static void newFrame() {
        lastCalls = drawCalls;
        lastQuads = quadCount;
        drawCalls = quadCount = 0;
    }

    public static int drawCalls() { return lastCalls; }
    public static int quads() { return lastQuads; }

    public static void screen(int w, int h) {
        glBindFramebuffer(GL_FRAMEBUFFER, 0);
        glViewport(0, 0, w, h);
    }

    /** Pedaco do alvo atual em que se vai desenhar, limpo e transparente. */
    public static void cell(int x, int y, int w, int h) {
        glViewport(x, y, w, h);
        scissor(x, y, w, h);
        glDepthMask(true);
        glClearColor(.05f, .1f, .08f, 0);
        glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
        noScissor();
    }

    public static void clear(boolean color, boolean depth) {
        glDepthMask(true);
        glClearColor(0, 0, 0, 1);
        glClear((color ? GL_COLOR_BUFFER_BIT : 0) | (depth ? GL_DEPTH_BUFFER_BIT : 0));
    }

    public static void depth(boolean test, boolean write) {
        if (test) glEnable(GL_DEPTH_TEST);
        else glDisable(GL_DEPTH_TEST);
        glDepthMask(write);
        glDepthFunc(GL_LEQUAL);
    }

    public static void cull(boolean on) {
        if (on) glEnable(GL_CULL_FACE);
        else glDisable(GL_CULL_FACE);
    }

    public enum Blend { NENHUM, ALFA, SOMA }

    public static void blend(Blend b) {
        if (b == Blend.NENHUM) glDisable(GL_BLEND);
        else {
            glEnable(GL_BLEND);
            if (b == Blend.ALFA) glBlendFuncSeparate(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA, GL_ONE, GL_ONE_MINUS_SRC_ALPHA);
            else glBlendFunc(GL_ONE, GL_ONE);
        }
    }

    public static void offset(double factor, double units) {
        if (factor == 0 && units == 0) glDisable(GL_POLYGON_OFFSET_FILL);
        else {
            glEnable(GL_POLYGON_OFFSET_FILL);
            glPolygonOffset((float) factor, (float) units);
        }
    }

    public static void scissor(int x, int y, int w, int h) {
        glEnable(GL_SCISSOR_TEST);
        glScissor(x, y, Math.max(0, w), Math.max(0, h));
    }

    public static void noScissor() { glDisable(GL_SCISSOR_TEST); }

    public static void texture(int unit, int tex) {
        glActiveTexture(GL_TEXTURE0 + unit);
        glBindTexture(GL_TEXTURE_2D, tex);
    }

    public static void array(int unit, int tex) {
        glActiveTexture(GL_TEXTURE0 + unit);
        glBindTexture(GL_TEXTURE_2D_ARRAY, tex);
    }

    /** Triangulo que cobre a tela inteira, gerado no vertex shader. */
    public static void fullscreen() {
        if (emptyVao == 0) emptyVao = glGenVertexArrays();
        glBindVertexArray(emptyVao);
        glDrawArrays(GL_TRIANGLES, 0, 3);
        drawCalls++;
    }

    /** Textura quadrada vazia que o programa pinta durante o jogo. */
    public static int canvas(int side) {
        int t = glGenTextures();
        glBindTexture(GL_TEXTURE_2D, t);
        glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, side, side, 0, GL_BGRA, GL_UNSIGNED_INT_8_8_8_8_REV, 0L);
        for (int p : new int[]{GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, p, GL_NEAREST);
        for (int p : new int[]{GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, p, GL_CLAMP_TO_EDGE);
        return t;
    }

    /** Troca o canto de w por h pontos ARGB da textura. */
    public static void paint(int tex, int w, int h, int[] argb) {
        java.nio.IntBuffer b = MemoryUtil.memAllocInt(w * h);
        b.put(argb, 0, w * h).flip();
        glActiveTexture(GL_TEXTURE0);
        glBindTexture(GL_TEXTURE_2D, tex);
        glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, w, h, GL_BGRA, GL_UNSIGNED_INT_8_8_8_8_REV, b);
        MemoryUtil.memFree(b);
    }

    public static void delete(int tex) { glDeleteTextures(tex); }

    /** Vetor de texturas quadradas ARGB, com mipmaps que preservam a cobertura do recorte. */
    public static int textureArray(int size, java.util.List<int[]> layers) {
        int t = glGenTextures(), max = glGetInteger(GL_MAX_ARRAY_TEXTURE_LAYERS);
        if (layers.size() > max) throw new IllegalStateException("a placa de vídeo aceita só " + max + " camadas de textura; são necessárias " + layers.size());
        glBindTexture(GL_TEXTURE_2D_ARRAY, t);
        int levels = Integer.numberOfTrailingZeros(size);
        for (int l = 0; l <= levels; l++) glTexImage3D(GL_TEXTURE_2D_ARRAY, l, GL_RGBA8, size >> l, size >> l, layers.size(), 0, GL_RGBA, GL_UNSIGNED_BYTE, 0L);
        ByteBuffer b = MemoryUtil.memAlloc(size * size * 4);
        for (int i = 0; i < layers.size(); i++) {
            int[] px = layers.get(i);
            for (int l = 0, s = size; l <= levels; l++, s >>= 1) {
                b.clear();
                for (int c : px) b.put((byte) (c >> 16)).put((byte) (c >> 8)).put((byte) c).put((byte) (c >>> 24));
                b.flip();
                glTexSubImage3D(GL_TEXTURE_2D_ARRAY, l, 0, 0, i, s, s, 1, GL_RGBA, GL_UNSIGNED_BYTE, b);
                if (s > 1) px = half(px, s);
            }
        }
        MemoryUtil.memFree(b);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MIN_FILTER, GL_NEAREST_MIPMAP_LINEAR);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAX_LEVEL, Math.min(levels, 4));
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
        return t;
    }

    /** Vetor de materiais (ver Materials), sem mistura entre niveis porque um dos canais guarda um bit. */
    public static int materialArray(int size, java.util.List<int[]> layers) {
        int t = glGenTextures(), levels = Math.min(4, Integer.numberOfTrailingZeros(size));
        glBindTexture(GL_TEXTURE_2D_ARRAY, t);
        for (int l = 0; l <= levels; l++) glTexImage3D(GL_TEXTURE_2D_ARRAY, l, GL_RGBA8, size >> l, size >> l, layers.size(), 0, GL_RGBA, GL_UNSIGNED_BYTE, 0L);
        ByteBuffer b = MemoryUtil.memAlloc(size * size * 4);
        for (int i = 0; i < layers.size(); i++) {
            int[] px = layers.get(i);
            for (int l = 0, s = size; l <= levels; l++, s >>= 1) {
                b.clear();
                for (int c : px) b.put((byte) (c >> 16)).put((byte) (c >> 8)).put((byte) c).put((byte) (c >>> 24));
                b.flip();
                glTexSubImage3D(GL_TEXTURE_2D_ARRAY, l, 0, 0, i, s, s, 1, GL_RGBA, GL_UNSIGNED_BYTE, b);
                int h = s / 2;
                int[] o = new int[h * h];
                for (int k = 0; k < o.length; k++) {
                    int a = 0, r = 0, g = 0, q = 0, m = 0;
                    for (int j = 0; j < 4; j++) {
                        int c = px[(k / h * 2 + (j >> 1)) * s + k % h * 2 + (j & 1)];
                        a += c >>> 24;
                        r += c >> 16 & 255;
                        g += c >> 8 & 255;
                        q += c & 127;
                        m += c >> 7 & 1;
                    }
                    o[k] = a / 4 << 24 | r / 4 << 16 | g / 4 << 8 | q / 4 | (m > 1 ? 128 : 0);
                }
                px = o;
            }
        }
        MemoryUtil.memFree(b);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MIN_FILTER, GL_NEAREST_MIPMAP_NEAREST);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_MAX_LEVEL, levels);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_WRAP_S, GL_REPEAT);
        glTexParameteri(GL_TEXTURE_2D_ARRAY, GL_TEXTURE_WRAP_T, GL_REPEAT);
        return t;
    }

    /** Quadrilateros sem buffer: o vertex shader inventa tudo a partir do indice. */
    public static void points(int quads) {
        if (emptyVao == 0) emptyVao = glGenVertexArrays();
        glBindVertexArray(emptyVao);
        glDrawArrays(GL_TRIANGLES, 0, quads * 6);
        drawn(quads);
    }

    /** Faixa de profundidade usada; a mao fica numa fatia so dela, a frente do mundo. */
    public static void depthRange(double near, double far) { glDepthRange(near, far); }

    private static int[] half(int[] p, int s) {
        int h = s / 2;
        int[] o = new int[h * h];
        for (int y = 0; y < h; y++)
            for (int x = 0; x < h; x++) {
                int a = 0, r = 0, g = 0, b = 0;
                for (int k = 0; k < 4; k++) {
                    int c = p[(y * 2 + (k >> 1)) * s + x * 2 + (k & 1)], q = c >>> 24;
                    a += q;
                    r += (c >> 16 & 255) * q;
                    g += (c >> 8 & 255) * q;
                    b += (c & 255) * q;
                }
                // recortes: arredonda a cobertura para cima para folhas nao sumirem ao longe
                int al = a == 0 ? 0 : Math.min(255, a / 4 + (a < 1020 ? 28 : 0));
                o[y * h + x] = a == 0 ? 0 : al << 24 | r / a << 16 | g / a << 8 | b / a;
            }
        return o;
    }

    /** Textura de um canal (fontes). */
    public static int alphaTexture(int w, int h, ByteBuffer data) {
        int t = glGenTextures();
        glBindTexture(GL_TEXTURE_2D, t);
        glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
        glTexImage2D(GL_TEXTURE_2D, 0, GL_R8, w, h, 0, GL_RED, GL_UNSIGNED_BYTE, data);
        glPixelStorei(GL_UNPACK_ALIGNMENT, 4);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
        return t;
    }

    /** Escreve um retangulo na textura de um canal. */
    public static void alphaUpdate(int t, int x, int y, int w, int h, ByteBuffer data) {
        glBindTexture(GL_TEXTURE_2D, t);
        glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
        glTexSubImage2D(GL_TEXTURE_2D, 0, x, y, w, h, GL_RED, GL_UNSIGNED_BYTE, data);
        glPixelStorei(GL_UNPACK_ALIGNMENT, 4);
    }

    public static void deleteTexture(int t) { glDeleteTextures(t); }

    public static void screenshot(int w, int h, Path file) throws IOException {
        ByteBuffer b = MemoryUtil.memAlloc(w * h * 3);
        try {
            glBindFramebuffer(GL_FRAMEBUFFER, 0);
            glPixelStorei(GL_PACK_ALIGNMENT, 1);
            glReadPixels(0, 0, w, h, GL_RGB, GL_UNSIGNED_BYTE, b);
            if (file.getParent() != null) Files.createDirectories(file.getParent());
            STBImageWrite.stbi_flip_vertically_on_write(true);
            if (!STBImageWrite.stbi_write_png(file.toString(), w, h, 3, b, w * 3)) throw new IOException("não gravou " + file);
        } finally {
            MemoryUtil.memFree(b);
        }
    }

    /** Media de cor da tela {r,g,b}; usada pelos testes de fumaca graficos. */
    public static double[] average(int w, int h) {
        ByteBuffer b = MemoryUtil.memAlloc(w * h * 3);
        try {
            glBindFramebuffer(GL_FRAMEBUFFER, 0);
            glPixelStorei(GL_PACK_ALIGNMENT, 1);
            glReadPixels(0, 0, w, h, GL_RGB, GL_UNSIGNED_BYTE, b);
            double[] s = new double[3];
            for (int i = 0; i < w * h * 3; i++) s[i % 3] += b.get(i) & 255;
            for (int i = 0; i < 3; i++) s[i] /= w * h;
            return s;
        } finally {
            MemoryUtil.memFree(b);
        }
    }

    public static int error() { return glGetError(); }
    public static String describe() { return glGetString(GL_RENDERER) + " / OpenGL " + glGetString(GL_VERSION); }
}
