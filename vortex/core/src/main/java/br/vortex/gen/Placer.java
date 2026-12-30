package br.vortex.gen;

import br.vortex.item.Container;
import br.vortex.item.Loot;
import br.vortex.util.Hash;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Fruit;
import java.util.ArrayList;
import java.util.List;

/** Escreve em coordenadas globais, recortando tudo o que cai fora do chunk em geracao. */
public class Placer {
    public record Spawn(String kind, double x, double y, double z) {}

    final Chunk c;
    final long seed;
    public final List<Spawn> spawns = new ArrayList<>();

    Placer(Chunk c, long seed) {
        this.c = c;
        this.seed = seed;
    }

    boolean in(int x, int y, int z) {
        return x >> 4 == c.cx && z >> 4 == c.cz && y > 0 && y < Chunk.H;
    }

    int get(int x, int y, int z) {
        return in(x, y, z) ? c.get(x, y, z) : 0;
    }

    void set(int x, int y, int z, int state) {
        if (in(x, y, z)) c.set(x, y, z, state);
    }

    void set(int x, int y, int z, Block b) {
        set(x, y, z, b.id);
    }

    /** So ocupa ar, plantas e liquidos. */
    void soft(int x, int y, int z, int state) {
        if (in(x, y, z) && Blocks.of(get(x, y, z)).replaceable) set(x, y, z, state);
    }

    void soft(int x, int y, int z, Block b) {
        soft(x, y, z, b.id);
    }

    /** Fruta no pe, com a fase tirada so da semente e do lugar; a maioria ja madura. */
    void fruit(int x, int y, int z, Block b) {
        float u = Hash.unit(seed ^ y * 0x9E3779B97F4A7C15L, x, z, 53);
        soft(x, y, z, Blocks.state(b, u < .62f ? Fruit.MADURA : u < .75f ? Fruit.FLOR : u < .88f ? Fruit.VERDE : Fruit.DE_VEZ));
    }

    void box(int x0, int y0, int z0, int x1, int y1, int z1, Block b) {
        for (int y = y0; y <= y1; y++) for (int z = z0; z <= z1; z++) for (int x = x0; x <= x1; x++) set(x, y, z, b.id);
    }

    /** Preenche para baixo ate encontrar chao firme. */
    void found(int x, int y, int z, Block b) {
        for (int i = 0; i < 24 && y - i > 0 && in(x, y - i, z); i++) {
            Block o = Blocks.of(c.get(x, y - i, z));
            if (o.solid && o.opaque) break;
            c.set(x, y - i, z, b.id);
        }
    }

    void chest(int x, int y, int z, String loot) {
        if (!in(x, y, z)) return;
        c.set(x, y, z, Blocks.BAU.id);
        Container k = new Container(27);
        Loot.fill(k, loot, Hash.rng(seed ^ y * 7919L, x, z, 77));
        c.containers.put(Chunk.idx(x, y, z), k);
    }

    void spawn(String kind, double x, double y, double z) {
        if (in((int) Math.floor(x), (int) y, (int) Math.floor(z))) spawns.add(new Spawn(kind, x, y, z));
    }
}
