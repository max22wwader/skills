package br.vortex.world;

import br.vortex.item.Container;
import java.util.HashMap;
import java.util.Map;

/** Coluna de 16x128x16 blocos. Indice: y<<8 | z<<4 | x. */
public final class Chunk {
    public static final int H = 128, SIZE = 16 * 16 * H;
    public final int cx, cz;
    public final short[] blocks;
    /** 4 bits por canal: R, G, B, ceu. */
    public final short[] light = new short[SIZE];
    public final byte[] biomes;
    public final Map<Integer, Container> containers = new HashMap<>();
    /** Alterado pelo jogador: precisa ser salvo. */
    public boolean modified;
    public boolean lit;

    public Chunk(int cx, int cz) {
        this(cx, cz, new short[SIZE], new byte[256]);
    }

    public Chunk(int cx, int cz, short[] blocks, byte[] biomes) {
        this.cx = cx;
        this.cz = cz;
        this.blocks = blocks;
        this.biomes = biomes;
    }

    public static int idx(int x, int y, int z) {
        return y << 8 | (z & 15) << 4 | (x & 15);
    }

    public int get(int x, int y, int z) {
        return blocks[idx(x, y, z)] & 0xffff;
    }

    public void set(int x, int y, int z, int state) {
        blocks[idx(x, y, z)] = (short) state;
    }

    public Biome biome(int x, int z) {
        return Biome.of(biomes[(z & 15) << 4 | (x & 15)]);
    }

    /** Altura do bloco nao-ar mais alto da coluna, ou -1. */
    public int top(int x, int z) {
        for (int y = H - 1; y >= 0; y--) if (blocks[idx(x, y, z)] != 0) return y;
        return -1;
    }
}
