package br.vortex.net;

/** Codigos de efeitos visuais e sonoros enviados pelo servidor. */
public final class Fx {
    private Fx() {}

    public static final int QUEBRA = 0, COLOCA = 1, FUMACA = 2, RAIO = 3, NIVEL = 4, TOTEM = 5, CORACAO = 6, CHAMA = 7, VENENO = 8, LUME = 9, PORTAL = 10, CRITICO = 11, IMPACTO = 12,
            APRIMORA = 13, VAPOR = 14, COLETA = 15, FALHA = 16, ONDA = 17, ESCUDO = 18, TOMBA = 19;

    /** Eventos ligados a uma entidade. */
    public static final int E_DANO = 0, E_ATAQUE = 1, E_AMOR = 2, E_VOZ = 3, E_RENASCE = 4, E_FURIA = 5;
}
