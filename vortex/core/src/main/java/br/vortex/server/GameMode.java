package br.vortex.server;

public enum GameMode {
    SOBREVIVENCIA("Sobrevivência"), CRIATIVO("Criativo"), AVENTURA("Aventura"), ESPECTADOR("Espectador");

    public final String nome;

    GameMode(String n) {
        nome = n;
    }

    public static GameMode of(int i) { return values()[Math.floorMod(i, values().length)]; }
}
