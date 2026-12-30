package br.vortex.world;

import br.vortex.item.Container;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

/**
 * Coluna de 16x256x16 blocos. Indice: y<<8 | z<<4 | x.
 * So as faixas de 16 blocos ate a mais alta ocupada ficam na memoria; acima delas e ar em pleno ceu.
 */
public final class Chunk {
    public static final int H = 256, SECTIONS = H / 16, ALL = (1 << SECTIONS) - 1;
    /** Blocos em uma faixa. */
    private static final int BAND = 16 * 256;
    private static final int OPEN = 0xf000;
    public final int cx, cz;
    /** Trocados inteiros quando a coluna cresce; quem le de outra thread deve guardar a referencia. */
    public volatile short[] blocks;
    /** 4 bits por canal: R, G, B, ceu. */
    public volatile short[] light;
    /** Lados por onde pode ter ficado luz de um chunk que saiu (um bit por lado, visto do que saiu). */
    int stale;
    public final byte[] biomes;
    public final Map<Integer, Container> containers = new HashMap<>();
    /** Alterado pelo jogador: precisa ser salvo. */
    public boolean modified;
    public boolean lit;

    public Chunk(int cx, int cz) {
        this(cx, cz, new short[BAND], new byte[256]);
    }

    public Chunk(int cx, int cz, short[] blocks, byte[] biomes) {
        if (blocks.length == 0 || blocks.length % BAND != 0 || blocks.length > H << 8) throw new IllegalArgumentException("altura de chunk invalida: " + blocks.length);
        this.cx = cx;
        this.cz = cz;
        this.blocks = blocks;
        this.light = new short[blocks.length];
        this.biomes = biomes;
    }

    public static int idx(int x, int y, int z) {
        return y << 8 | (z & 15) << 4 | (x & 15);
    }

    /** Altura guardada em memoria, multipla de 16. */
    public int height() { return blocks.length >> 8; }

    public int at(int i) {
        short[] b = blocks;
        return i < b.length ? b[i] & 0xffff : 0;
    }

    public int get(int x, int y, int z) { return at(idx(x, y, z)); }

    public void set(int x, int y, int z, int state) {
        int i = idx(x, y, z);
        if (i >= blocks.length) {
            if (state == 0) return;
            resize((y >> 4) + 1);
        }
        blocks[i] = (short) state;
    }

    public int lightAt(int i) {
        short[] l = light;
        return i < l.length ? l[i] & 0xffff : OPEN;
    }

    void setLight(int i, int v) {
        if (i >= light.length) {
            if (v == OPEN) return;
            resize((i >> 12) + 1);
        }
        light[i] = (short) v;
    }

    private void resize(int bands) {
        int old = light.length, n = bands * BAND;
        short[] l = Arrays.copyOf(light, n);
        if (n > old) Arrays.fill(l, old, n, (short) OPEN);
        light = l;
        blocks = Arrays.copyOf(blocks, n);
    }

    /** Reserva espaco ate a altura dada, para preencher sem crescer varias vezes. */
    public void reserve(int y) {
        if (y >= height()) resize((Math.min(y, H - 1) >> 4) + 1);
    }

    /** Solta as faixas vazias do topo. So antes de calcular a luz. */
    public Chunk trim() {
        int n = Math.max(1, (highest() >> 4) + 1);
        if (n * BAND < blocks.length) resize(n);
        return this;
    }

    /** Altura do bloco nao-ar mais alto do chunk, ou -1. */
    public int highest() {
        short[] b = blocks;
        for (int i = b.length - 1; i >= 0; i--) if (b[i] != 0) return i >> 8;
        return -1;
    }

    public Biome biome(int x, int z) {
        return Biome.of(biomes[(z & 15) << 4 | (x & 15)]);
    }

    /** Altura do bloco nao-ar mais alto da coluna, ou -1. */
    public int top(int x, int z) {
        for (int y = height() - 1; y >= 0; y--) if (blocks[idx(x, y, z)] != 0) return y;
        return -1;
    }
}
