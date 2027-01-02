package br.vortex.client.input;

/** Fonte de entrada. GLFW no computador, roteiro nos testes; um console traria a sua. */
public interface InputBackend {
    /** Atualiza o estado bruto uma vez por quadro. */
    void poll(Input in);

    void captureMouse(boolean on);

    /** Leva o ponteiro ate (x,y) em pixels do framebuffer. */
    void warp(double x, double y);

    String clipboard();
}
