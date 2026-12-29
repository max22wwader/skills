package br.vortex.world.coords;

/**
 * Contas de coordenadas do mundo, em long para nao estourar longe da origem.
 * Bloco -> chunk e sempre divisao para baixo: -1 fica no chunk -1, posicao local 15.
 */
public final class WorldCoords {
    public static final int CHUNK = 16;
    /** Ate onde se pode andar. Alem disso nada e gerado; a distancia leva semanas a pe. */
    public static final long LIMIT = 30_000_000L;

    private WorldCoords() {}

    public static long worldToChunk(long block) { return Math.floorDiv(block, (long) CHUNK); }

    public static int worldToLocal(long block) { return (int) Math.floorMod(block, (long) CHUNK); }

    public static long chunkToWorld(long chunk, int local) { return Math.addExact(Math.multiplyExact(chunk, (long) CHUNK), local); }

    /** Bloco que contem a posicao continua. */
    public static long block(double pos) { return (long) Math.floor(pos); }

    public static boolean inside(double x, double z) { return Math.abs(x) <= LIMIT && Math.abs(z) <= LIMIT; }

    /** Letra do ponto cardeal para o giro em graus (0 = sul, 90 = oeste). */
    public static String cardinal(double yaw) {
        return new String[]{"S", "SO", "O", "NO", "N", "NE", "L", "SE"}[(int) Math.floorMod(Math.round(yaw / 45), 8L)];
    }
}
