package br.vortex.world;

/**
 * Fruta no pe. O estado do bloco guarda a fase, com 0 = madura para que os mundos antigos continuem com fruta madura.
 * A posicao no galho sai so das coordenadas: cliente desenha e servidor solta do mesmo ponto.
 */
public final class Fruit {
    private Fruit() {}

    public static final int MADURA = 0, FLOR = 1, VERDE = 2, DE_VEZ = 3;
    /** Tamanho da fruta pela fase, em relacao a madura. */
    public static final float[] SIZE = {1, .3f, .6f, .85f};

    /** Centro do cabo dentro do bloco, giro em graus e escala. O cabo encosta no teto do bloco, onde esta a folha. */
    public record Pose(float x, float y, float z, float yaw, float scale) {}

    public static boolean is(Block b) { return b.key.startsWith("fruto_"); }
    public static int stage(int state) { return Blocks.meta(state) & 3; }
    public static boolean ripe(int state) { return stage(state) == MADURA; }
    /** Fase seguinte: flor, verde, de vez, madura. */
    public static int next(int stage) { return stage == DE_VEZ ? MADURA : stage + 1; }

    public static Pose pose(int x, int y, int z) {
        int h = x * 374761393 + y * 668265263 + z * 1274126177;
        h = (h ^ h >>> 13) * 1103515245;
        h ^= h >>> 16;
        return new Pose(.5f + ((h & 15) - 7.5f) * .022f, 1, .5f + ((h >> 4 & 15) - 7.5f) * .022f, (h >> 8 & 255) * 360 / 256f, .86f + (h >> 16 & 15) * .02f);
    }
}
