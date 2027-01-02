package br.vortex.world;

/** Biomas de Vortex: paisagens brasileiras com nomes proprios do universo do jogo. */
public enum Biome {
    //        nome                      inspiracao               perigo  temp   grama     neblina
    MATA_YBYRA("Mata de Ybyrá", "Floresta Amazônica", 3, 30, 0x5a8a3a, 0xa9cdb4),
    CHAPADA("Chapada Dourada", "Cerrado", 1, 29, 0xa49c4c, 0xe2d3a8),
    ALAGADOS("Alagados do Tuiuiú", "Pantanal", 2, 28, 0x759a4a, 0xb9d6d0),
    SERTAO("Sertão de Prata", "Caatinga", 3, 37, 0xa89a62, 0xe9d2ad),
    MATA_NEBLINA("Mata da Neblina", "Mata Atlântica", 2, 23, 0x4e7c48, 0xbcd4d2),
    COXILHAS("Coxilhas do Minuano", "Campos Sulinos", 1, 14, 0x86a852, 0xc4dcec),
    MANGUE("Mangue das Raízes", "Manguezal", 3, 27, 0x66803a, 0xa9b89d),
    COSTA("Costa dos Coqueirais", "Região costeira", 1, 28, 0x8fb553, 0xbfe3ef),
    SERRA("Serra dos Ventos", "Montanhas tropicais", 3, 9, 0x6f9a55, 0xc6d8e6),
    VALE("Vale das Quedas", "Rios e cachoeiras", 2, 22, 0x639247, 0xb4dbe0),
    MAR("Mar de Dentro", "Litoral atlântico", 2, 24, 0x6e985a, 0xa8d4ea),
    // Submundo do Braseiro
    CAATINGA_CINZAS("Caatinga de Cinzas", "Submundo do Braseiro", 4, 46, 0x5a4a44, 0x5a2318),
    MATA_CARVAO("Mata de Carvão", "Submundo do Braseiro", 5, 50, 0x4a3530, 0x431410),
    CAMPOS_RUBROS("Campos Rubros", "Submundo do Braseiro", 5, 44, 0x6a2f3a, 0x571a30),
    MAR_BRASA("Mar de Brasa", "Submundo do Braseiro", 6, 60, 0x5a2a18, 0x7a2c0c);

    public final String nome, inspiracao;
    /** Nivel de perigo: escala vida, dano e quantidade de monstros. */
    public final int danger;
    public final int temperature, grass, fog;

    Biome(String nome, String inspiracao, int danger, int temperature, int grass, int fog) {
        this.nome = nome;
        this.inspiracao = inspiracao;
        this.danger = danger;
        this.temperature = temperature;
        this.grass = grass;
        this.fog = fog;
    }

    private static final Biome[] ALL = values();

    public static Biome of(int i) {
        return ALL[i & 0xff];
    }

    public boolean braseiro() {
        return ordinal() >= CAATINGA_CINZAS.ordinal();
    }
}
