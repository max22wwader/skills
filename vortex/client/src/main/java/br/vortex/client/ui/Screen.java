package br.vortex.client.ui;

import br.vortex.client.Game;

/** Uma tela. As que deixam o mundo a mostra sao desenhadas por cima do jogo. */
public abstract class Screen {
    protected Game g;

    public Screen in(Game g) {
        this.g = g;
        return this;
    }

    public abstract void draw(Ui ui);

    /** Esc ou B. */
    public void back() { g.close(); }

    public boolean pauses() { return false; }

    /** Tecla de inventario tambem fecha. */
    public boolean container() { return false; }

    /** Chamado quando a tela sai. */
    public void closed() {}

    /** Escurece o fundo. */
    public double dim() { return .45; }
}
