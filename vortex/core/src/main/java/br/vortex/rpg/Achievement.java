package br.vortex.rpg;

public enum Achievement {
    PRIMEIRO_BLOCO("Pé no Chão", "Quebre o primeiro bloco."),
    PRIMEIRA_NOITE("Vi o Sol Nascer", "Sobreviva a uma noite."),
    FERREIRO("Bigorna Cantando", "Aprimore um item na forja."),
    MESTRE("Mais Cinco", "Leve um item até +5."),
    DE_VOLTA("Ainda Não", "Seja salvo da morte por um item."),
    BATATA("Boa Noite, Batata", "Seja salvo pelo Totem do Bebê de Batata."),
    CRIADOR("Curral Cheio", "Faça nascer 5 filhotes."),
    CACADOR("Onça Pintada", "Vença uma onça."),
    ANDARILHO("Dez Paisagens", "Visite dez biomas."),
    BRASEIRO("Do Avesso", "Pise no Submundo do Braseiro."),
    RETORNO("Ida e Volta", "Volte vivo do Braseiro."),
    GUARDIAO("Raiz Quebrada", "Vença o Guardião do Buriti."),
    BREU("Fim do Breu", "Vença a Mãe do Breu."),
    SENHOR("Cinza Fria", "Vença o Senhor do Braseiro."),
    LAVRADOR("Mão Verde", "Colha 50 plantações."),
    MASCATE("Freguês", "Negocie 10 vezes."),
    PROFUNDEZA("Fundo do Poço", "Chegue perto da Rocha-Raiz."),
    CUME("Vento na Cara", "Suba acima de 150 blocos."),
    NIVEL_10("Calejado", "Alcance o nível 10."),
    LUA_BRASA("Lua de Brasa", "Sobreviva a uma Lua de Brasa."),
    MAO_AMIGA("Mão Amiga", "Entregue 10 encomendas.");

    public final String nome, desc;

    Achievement(String nome, String desc) {
        this.nome = nome;
        this.desc = desc;
    }
}
