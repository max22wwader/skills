package br.vortex.client.engine;

import static org.lwjgl.opengl.GL33C.*;

/** Alvo de renderizacao fora da tela: cor HDR e/ou profundidade como texturas. */
public final class Target {
    public final int w, h, color, depth;
    private final int fbo;
    /** Segunda cor opcional: normal (rgb) e forca do reflexo (a). */
    private int extra;

    public Target(int w, int h, boolean hasColor, boolean hasDepth, boolean shadow) {
        this.w = Math.max(1, w);
        this.h = Math.max(1, h);
        fbo = glGenFramebuffers();
        glBindFramebuffer(GL_FRAMEBUFFER, fbo);
        if (hasColor) {
            color = tex(GL_RGBA16F, GL_RGBA, GL_HALF_FLOAT, GL_LINEAR);
            glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, color, 0);
        } else {
            color = 0;
            glDrawBuffer(GL_NONE);
            glReadBuffer(GL_NONE);
        }
        if (hasDepth) {
            depth = tex(GL_DEPTH_COMPONENT24, GL_DEPTH_COMPONENT, GL_UNSIGNED_INT, shadow ? GL_LINEAR : GL_NEAREST);
            if (shadow) {
                glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_COMPARE_MODE, GL_COMPARE_REF_TO_TEXTURE);
                glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_COMPARE_FUNC, GL_LEQUAL);
                glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_BORDER);
                glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_BORDER);
                glTexParameterfv(GL_TEXTURE_2D, GL_TEXTURE_BORDER_COLOR, new float[]{1, 1, 1, 1});
            }
            glFramebufferTexture2D(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_TEXTURE_2D, depth, 0);
        } else depth = 0;
        int st = glCheckFramebufferStatus(GL_FRAMEBUFFER);
        if (st != GL_FRAMEBUFFER_COMPLETE) throw new IllegalStateException("framebuffer incompleto: 0x" + Integer.toHexString(st));
        glBindFramebuffer(GL_FRAMEBUFFER, 0);
    }

    private int tex(int internal, int format, int type, int filter) {
        int t = glGenTextures();
        glBindTexture(GL_TEXTURE_2D, t);
        glTexImage2D(GL_TEXTURE_2D, 0, internal, w, h, 0, format, type, 0L);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, filter);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, filter);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
        return t;
    }

    public Target withNormals() {
        glBindFramebuffer(GL_FRAMEBUFFER, fbo);
        extra = tex(GL_RGBA8, GL_RGBA, GL_UNSIGNED_BYTE, GL_NEAREST);
        glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT1, GL_TEXTURE_2D, extra, 0);
        glBindFramebuffer(GL_FRAMEBUFFER, 0);
        return this;
    }

    public int normals() { return extra; }

    /** Liga ou desliga a escrita das normais no alvo atual; ao ligar, limpa. */
    public void writeNormals(boolean on) {
        if (extra == 0) return;
        glDrawBuffers(on ? new int[]{GL_COLOR_ATTACHMENT0, GL_COLOR_ATTACHMENT1} : new int[]{GL_COLOR_ATTACHMENT0});
        if (on) glClearBufferfv(GL_COLOR, 1, new float[4]);
    }

    public Target bind() {
        glBindFramebuffer(GL_FRAMEBUFFER, fbo);
        glViewport(0, 0, w, h);
        return this;
    }

    /** Copia cor e profundidade para outro alvo do mesmo tamanho. */
    public void copyTo(Target o) {
        glBindFramebuffer(GL_READ_FRAMEBUFFER, fbo);
        glBindFramebuffer(GL_DRAW_FRAMEBUFFER, o.fbo);
        glBlitFramebuffer(0, 0, w, h, 0, 0, o.w, o.h, GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT, GL_NEAREST);
    }

    public void delete() {
        glDeleteFramebuffers(fbo);
        if (color != 0) glDeleteTextures(color);
        if (depth != 0) glDeleteTextures(depth);
        if (extra != 0) glDeleteTextures(extra);
    }
}
