package br.vortex.world;

public interface BlockView {
    int get(int x, int y, int z);

    default Block block(int x, int y, int z) {
        return Blocks.of(get(x, y, z));
    }

    /** Bits de vizinhos conectaveis: N(z-1), S(z+1), O(x-1), L(x+1). */
    default int connections(int x, int y, int z) {
        return (joins(x, y, z - 1) ? 1 : 0) | (joins(x, y, z + 1) ? 2 : 0) | (joins(x - 1, y, z) ? 4 : 0) | (joins(x + 1, y, z) ? 8 : 0);
    }

    private boolean joins(int x, int y, int z) {
        Block b = block(x, y, z);
        return b.connects || b.opaque;
    }

    default float[][] collision(int x, int y, int z) {
        int s = get(x, y, z);
        Block b = Blocks.of(s);
        if (!b.solid) return Block.NONE;
        return b.shape == Shape.CUBE ? Block.FULL : b.collision(Blocks.meta(s), b.connects ? connections(x, y, z) : 0);
    }
}
