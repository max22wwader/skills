package br.vortex.client.engine;

import static org.lwjgl.opengl.GL33C.*;

import java.nio.IntBuffer;
import org.lwjgl.system.MemoryUtil;

/** Malha de quadrilateros na GPU. Todas usam o mesmo buffer de indices. */
public final class Mesh {
    /** Formatos de vertice, sempre em palavras de 32 bits. */
    public enum Format {
        /** pos(3f) material(1i) luz(4ub) tinta(4ub) */
        BLOCO(6),
        /** pos(3f) uv(2f) camada(1f) normal(4b) cor(4ub) luz(4ub) */
        SER(9),
        /** pos(2f) uv(2f) camada(1f) cor(4ub) */
        TELA(6);

        final int words;

        Format(int w) {
            words = w;
        }
    }

    private static int indices;
    private static int indexQuads;
    private final int vao, vbo;
    private final Format format;
    private final boolean dynamic;
    private int quads, capacity;

    public Mesh(Format f, boolean dynamic) {
        format = f;
        this.dynamic = dynamic;
        vao = glGenVertexArrays();
        vbo = glGenBuffers();
        glBindVertexArray(vao);
        glBindBuffer(GL_ARRAY_BUFFER, vbo);
        if (indices == 0) {
            indices = glGenBuffers();
            grow(1 << 14);
        }
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, indices);
        int s = f.words * 4;
        switch (f) {
            case BLOCO -> {
                fl(0, 3, s, 0);
                glEnableVertexAttribArray(1);
                glVertexAttribIPointer(1, 1, GL_UNSIGNED_INT, s, 12);
                ub(2, s, 16);
                ub(3, s, 20);
            }
            case SER -> {
                fl(0, 3, s, 0);
                fl(1, 3, s, 12);
                glEnableVertexAttribArray(2);
                glVertexAttribPointer(2, 4, GL_BYTE, true, s, 24);
                ub(3, s, 28);
                ub(4, s, 32);
            }
            case TELA -> {
                fl(0, 2, s, 0);
                fl(1, 3, s, 8);
                ub(2, s, 20);
            }
        }
        glBindVertexArray(0);
    }

    private static void fl(int i, int n, int s, long o) {
        glEnableVertexAttribArray(i);
        glVertexAttribPointer(i, n, GL_FLOAT, false, s, o);
    }

    private static void ub(int i, int s, long o) {
        glEnableVertexAttribArray(i);
        glVertexAttribPointer(i, 4, GL_UNSIGNED_BYTE, true, s, o);
    }

    private static void grow(int q) {
        IntBuffer b = MemoryUtil.memAllocInt(q * 6);
        for (int i = 0; i < q; i++) b.put(i * 4).put(i * 4 + 1).put(i * 4 + 2).put(i * 4 + 2).put(i * 4 + 3).put(i * 4);
        b.flip();
        // GL_COPY_WRITE_BUFFER nao interfere no VAO atual
        glBindBuffer(GL_COPY_WRITE_BUFFER, indices);
        glBufferData(GL_COPY_WRITE_BUFFER, b, GL_STATIC_DRAW);
        MemoryUtil.memFree(b);
        indexQuads = q;
    }

    public Mesh upload(int[] data, int len) {
        quads = len / (format.words * 4);
        if (quads > indexQuads) grow(Integer.highestOneBit(quads) * 2);
        IntBuffer b = MemoryUtil.memAllocInt(len);
        b.put(data, 0, len).flip();
        glBindBuffer(GL_ARRAY_BUFFER, vbo);
        if (dynamic && len <= capacity) {
            glBufferData(GL_ARRAY_BUFFER, capacity * 4L, GL_STREAM_DRAW);
            glBufferSubData(GL_ARRAY_BUFFER, 0, b);
        } else {
            capacity = len;
            glBufferData(GL_ARRAY_BUFFER, b, dynamic ? GL_STREAM_DRAW : GL_STATIC_DRAW);
        }
        MemoryUtil.memFree(b);
        return this;
    }

    public Mesh upload(IntList l) { return upload(l.a, l.n); }

    public void draw() { draw(0, quads); }

    public void draw(int first, int count) {
        if (count <= 0) return;
        glBindVertexArray(vao);
        glDrawElements(GL_TRIANGLES, count * 6, GL_UNSIGNED_INT, first * 24L);
        Gpu.drawn(count);
    }

    public int quads() { return quads; }

    public void delete() {
        glDeleteVertexArrays(vao);
        glDeleteBuffers(vbo);
    }
}
