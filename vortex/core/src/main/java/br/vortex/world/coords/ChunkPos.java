package br.vortex.world.coords;

/** Posicao de um chunk. O espalhamento separa bem vizinhos, inclusive com coordenadas negativas. */
public record ChunkPos(int x, int z) {
    public static ChunkPos ofBlock(long bx, long bz) {
        return new ChunkPos(Math.toIntExact(WorldCoords.worldToChunk(bx)), Math.toIntExact(WorldCoords.worldToChunk(bz)));
    }

    @Override
    public int hashCode() {
        int h = x * 0x9E3779B1 + z * 0x85EBCA77;
        return h ^ h >>> 15;
    }

    @Override
    public boolean equals(Object o) { return o instanceof ChunkPos p && p.x == x && p.z == z; }
}
