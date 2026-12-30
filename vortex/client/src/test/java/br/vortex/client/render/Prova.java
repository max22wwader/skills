package br.vortex.client.render;

/** Abre aos testes do jogo inteiro o interruptor do descarte. */
public final class Prova {
    private Prova() {}

    /** Desenha a mesma cena outra vez, parada no tempo, com ou sem o descarte. Devolve secoes a vista e na sombra. */
    public static int[] again(Renderer r, View v, int w, int h, boolean sift) {
        r.sections.sift = sift;
        // a segunda volta tira o borrao de movimento da troca
        for (int i = 0; i < 2; i++) r.render(v, w, h, 0);
        r.sections.sift = true;
        return new int[]{r.sections.drawn(), r.sections.shadowed};
    }
}
