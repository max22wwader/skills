package br.vortex.world;

import br.vortex.util.MathX;
import java.util.HashMap;

/** Anota quais secoes 16x16x16 precisam de malha nova. */
public final class Dirty {
    /** Chave da coluna -> bits das 16 secoes sujas. */
    public final HashMap<Long, Integer> columns = new HashMap<>();

    /** Bits das secoes que podem ter algo. */
    public static int sections(Chunk c) { return (1 << (c.height() >> 4)) - 1; }

    private void mark(int cx, int cz, int s) {
        if (s >= 0 && s < Chunk.SECTIONS) columns.merge(MathX.key(cx, cz), 1 << s, (a, b) -> a | b);
    }

    /** Marca a secao do bloco e as vizinhas que o tocam. */
    public void touch(int x, int y, int z) {
        int cx = x >> 4, cz = z >> 4, s = y >> 4, lx = x & 15, ly = y & 15, lz = z & 15;
        int x0 = lx == 0 ? -1 : 0, x1 = lx == 15 ? 1 : 0, y0 = ly == 0 ? -1 : 0, y1 = ly == 15 ? 1 : 0, z0 = lz == 0 ? -1 : 0, z1 = lz == 15 ? 1 : 0;
        for (int c = z0; c <= z1; c++) for (int a = x0; a <= x1; a++) for (int b = y0; b <= y1; b++) mark(cx + a, cz + c, s + b);
    }

    /** A coluna inteira. */
    public void column(Chunk c) { columns.put(MathX.key(c.cx, c.cz), sections(c)); }

    /** Chunk novo: ele e os vizinhos, cujas bordas mudam. */
    public void added(World w, Chunk c) {
        for (int dz = -1; dz <= 1; dz++) for (int dx = -1; dx <= 1; dx++) {
            Chunk n = w.chunk(c.cx + dx, c.cz + dz);
            if (n != null) column(n);
        }
    }
}
