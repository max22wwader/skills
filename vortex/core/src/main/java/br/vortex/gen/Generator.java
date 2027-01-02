package br.vortex.gen;

import br.vortex.world.Chunk;
import java.util.List;

/** Gera chunks como funcao pura de (semente, posicao): a ordem de geracao nunca altera o resultado. */
public interface Generator {
    record Result(Chunk chunk, List<Placer.Spawn> spawns) {}

    Result generate(int cx, int cz);

    /** Altura aproximada do solo, sem gerar o chunk. */
    int height(int x, int z);

    /**
     * Regras de geracao, gravadas em cada mundo: quem ja existe continua com as suas, para o terreno novo encaixar no ja explorado.
     * 1: ate a 0.21.0. 2: nao nasce arvore onde uma construcao abriria espaco.
     * 3 (0.22.1): o mesmo no Braseiro; ruina e engenho sem pedras soltas no ar.
     * 4 (0.25.50): o mesmo em volta de templo, poco do breu, ruina e mina; um pe de arvore por lugar.
     * 5 (0.25.51): rampa na entrada de templo, engenho e forte; a escada do porao da ruina chega a superficie.
     */
    int RULES = 5;

    static Generator of(int dim, long seed) { return of(dim, seed, RULES); }

    static Generator of(int dim, long seed, int rules) {
        return dim == 0 ? new OverworldGen(seed, rules) : new BraseiroGen(seed, rules);
    }
}
