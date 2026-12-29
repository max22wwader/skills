package br.vortex.client.world;

import br.vortex.util.MathX;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.util.HashSet;
import java.util.Set;

/** Copia local do mundo. Anota quais secoes 16x16x16 precisam de malha nova. */
public final class ClientWorld extends World {
    /** Chave da coluna -> bits das 16 secoes sujas. */
    public final java.util.HashMap<Long, Integer> dirty = new java.util.HashMap<>();
    /** Secoes alteradas por jogador: refeitas no mesmo quadro. */
    public final Set<Long> urgent = new HashSet<>();

    /** Chunks novos ou alterados que o mapa ainda nao desenhou. */
    public final Set<Long> mapped = new java.util.LinkedHashSet<>();

    public ClientWorld(int dim) { super(dim); }

    /** Bits das secoes que podem ter algo. */
    public static int sections(Chunk c) { return (1 << (c.height() >> 4)) - 1; }

    private void mark(int cx, int cz, int s) {
        if (s >= 0 && s < Chunk.SECTIONS) dirty.merge(MathX.key(cx, cz), 1 << s, (a, b) -> a | b);
    }

    /** Marca a secao do bloco e as vizinhas que o tocam. */
    private void touch(int x, int y, int z) {
        int cx = x >> 4, cz = z >> 4, s = y >> 4, lx = x & 15, ly = y & 15, lz = z & 15;
        int x0 = lx == 0 ? -1 : 0, x1 = lx == 15 ? 1 : 0, y0 = ly == 0 ? -1 : 0, y1 = ly == 15 ? 1 : 0, z0 = lz == 0 ? -1 : 0, z1 = lz == 15 ? 1 : 0;
        for (int c = z0; c <= z1; c++) for (int a = x0; a <= x1; a++) for (int b = y0; b <= y1; b++) mark(cx + a, cz + c, s + b);
    }

    @Override
    protected void lightChanged(int x, int y, int z) { touch(x, y, z); }

    @Override
    protected void changed(int x, int y, int z, int old, int state) {
        touch(x, y, z);
        urgent.add(MathX.key(x >> 4, z >> 4));
        mapped.add(MathX.key(x >> 4, z >> 4));
    }

    @Override
    public void addChunk(Chunk c) {
        super.addChunk(c);
        mapped.add(MathX.key(c.cx, c.cz));
        // o sombreado da primeira fileira depende do vizinho do norte
        if (chunk(c.cx, c.cz + 1) != null) mapped.add(MathX.key(c.cx, c.cz + 1));
        for (int dz = -1; dz <= 1; dz++) for (int dx = -1; dx <= 1; dx++) if (chunk(c.cx + dx, c.cz + dz) != null) dirty.put(MathX.key(c.cx + dx, c.cz + dz), sections(chunk(c.cx + dx, c.cz + dz)));
    }

    @Override
    public Chunk removeChunk(int cx, int cz) {
        mapped.remove(MathX.key(cx, cz));
        return super.removeChunk(cx, cz);
    }

    /** So ha malha quando os oito vizinhos existem: luz e bordas ja saem certas. */
    public boolean ready(int cx, int cz) {
        for (int dz = -1; dz <= 1; dz++) for (int dx = -1; dx <= 1; dx++) if (chunk(cx + dx, cz + dz) == null) return false;
        return true;
    }
}
