package br.vortex.rpg;

/** Habilidades evoluidas com pontos ganhos a cada nivel. */
public enum Skill {
    VIGOR("Vigor", "moqueca", "+2 de vida por ponto"),
    FORCA("Força", "espada_ferro", "+6% de dano corpo a corpo"),
    PONTARIA("Pontaria", "arco", "+7% de dano à distância e +2% de crítico"),
    FOLEGO("Fôlego", "cafe_coado", "+12% de fôlego e gasto menor"),
    GARIMPO("Garimpo", "picareta_ferro", "+8% de velocidade e chance de minério extra"),
    ROCA("Roça", "espiga_milho", "+10% de chance de colheita dobrada; fome mais lenta");

    public static final int MAX = 10;
    /** icon: item que representa a habilidade no diario. */
    public final String nome, icon, desc;

    Skill(String nome, String icon, String desc) {
        this.nome = nome;
        this.icon = icon;
        this.desc = desc;
    }
}
