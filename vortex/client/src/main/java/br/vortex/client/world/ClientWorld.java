package br.vortex.client.world;

import br.vortex.util.MathX;
import br.vortex.world.Chunk;
import br.vortex.world.Dirty;
import br.vortex.world.World;
import java.util.HashSet;
import java.util.Set;

/** Copia local do mundo. Anota quais secoes 16x16x16 precisam de malha nova. */
public final class ClientWorld extends World {
    private final Dirty marks = new Dirty();
    /** Chave da coluna -> bits das 16 secoes sujas. */
    public final java.util.HashMap<Long, Integer> dirty = marks.columns;
    /** Secoes alteradas por jogador: refeitas no mesmo quadro. */
    public final Set<Long> urgent = new HashSet<>();

    /** Chunks novos ou alterados que o mapa ainda nao desenhou. */
    public final Set<Long> mapped = new java.util.LinkedHashSet<>();

    private final boolean lit;

    public ClientWorld(int dim) { this(dim, true); }

    /** lit falso: a luz chega pronta de fora, dentro do chunk, e nao e recalculada. */
    public ClientWorld(int dim, boolean lit) {
        super(dim);
        this.lit = lit;
    }

    @Override
    protected boolean lights() { return lit; }

    @Override
    protected void lightChanged(int x, int y, int z) { marks.touch(x, y, z); }

    @Override
    protected void changed(int x, int y, int z, int old, int state) {
        marks.touch(x, y, z);
        urgent.add(MathX.key(x >> 4, z >> 4));
        mapped.add(MathX.key(x >> 4, z >> 4));
    }

    @Override
    public void addChunk(Chunk c) {
        super.addChunk(c);
        mapped.add(MathX.key(c.cx, c.cz));
        // o sombreado da primeira fileira depende do vizinho do norte
        if (chunk(c.cx, c.cz + 1) != null) mapped.add(MathX.key(c.cx, c.cz + 1));
        marks.added(this, c);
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
