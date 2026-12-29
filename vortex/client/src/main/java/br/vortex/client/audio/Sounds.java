package br.vortex.client.audio;

/** O que o jogo precisa do som. A sessao funciona sem placa de audio usando SILENCE. */
public interface Sounds {
    void play(String key, double x, double y, double z, double volume, double pitch);

    /** Som de interface, sem posicao. */
    void ui(String key);

    Sounds SILENCE = new Sounds() {
        @Override
        public void play(String key, double x, double y, double z, double volume, double pitch) {}

        @Override
        public void ui(String key) {}
    };
}
