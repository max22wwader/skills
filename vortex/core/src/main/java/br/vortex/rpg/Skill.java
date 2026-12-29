package br.vortex.rpg;

/** Habilidades evoluidas com pontos ganhos a cada nivel. */
public enum Skill {
    VIGOR("Vigor", "+2 de vida por ponto"),
    FORCA("Força", "+6% de dano corpo a corpo"),
    PONTARIA("Pontaria", "+7% de dano à distância e +2% de crítico"),
    FOLEGO("Fôlego", "+12% de fôlego e gasto menor"),
    GARIMPO("Garimpo", "+8% de velocidade e chance de minério extra"),
    ROCA("Roça", "+10% de chance de colheita dobrada; fome mais lenta");

    public static final int MAX = 10;
    public final String nome, desc;

    Skill(String nome, String desc) {
        this.nome = nome;
        this.desc = desc;
    }
}
