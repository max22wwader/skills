package br.vortex.gen;

import br.vortex.world.Chunk;
import java.util.List;

/** Gera chunks como funcao pura de (semente, posicao): a ordem de geracao nunca altera o resultado. */
public interface Generator {
    record Result(Chunk chunk, List<Placer.Spawn> spawns) {}

    Result generate(int cx, int cz);

    /** Altura aproximada do solo, sem gerar o chunk. */
    int height(int x, int z);

    static Generator of(int dim, long seed) {
        return dim == 0 ? new OverworldGen(seed) : new BraseiroGen(seed);
    }
}
