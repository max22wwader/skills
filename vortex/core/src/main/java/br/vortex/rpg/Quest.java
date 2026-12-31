package br.vortex.rpg;

import br.vortex.item.ItemStack;
import java.util.List;

/** Missao: ao concluir, a proxima da lista e liberada. */
public record Quest(String key, String title, String text, Goal goal, String target, int amount, int xp, ItemStack[] reward) {
    public enum Goal { COLETAR, FABRICAR, DERROTAR, VISITAR, DIMENSAO, CONVERSAR, CRIAR_ANIMAL, NIVEL }

    private static Quest q(String k, String t, String txt, Goal g, String target, int n, int xp, Object... rw) {
        ItemStack[] a = new ItemStack[rw.length / 2];
        for (int i = 0; i < a.length; i++) a[i] = ItemStack.of((String) rw[i * 2], (Integer) rw[i * 2 + 1]);
        return new Quest(k, t, txt, g, target, n, xp, a);
    }

    /** Item que representa a missao no diario. */
    public String icon() {
        return switch (key) {
            case "tronco" -> "tronco_ipe";
            case "picareta" -> "picareta_madeira";
            case "monstro" -> "espada_ferro";
            case "criacao" -> "espiga_milho";
            case "aldeia" -> "cafe_coado";
            case "guardiao" -> "altar_buriti";
            case "braseiro" -> "chama_redemoinho";
            case "senhor" -> "altar_braseiro";
            default -> goal == Goal.FABRICAR ? target : "moeda";
        };
    }

    /** Alvo com prefixo terminado em * aceita qualquer sufixo. */
    public boolean matches(String k) {
        return target.isEmpty() || (target.endsWith("*") ? k.startsWith(target.substring(0, target.length() - 1)) : target.equals(k));
    }

    /** O feito conta para esta missao? "monstro" aceita qualquer um deles. */
    public boolean counts(Goal g, String k) { return g == goal && (matches(k) || g == Goal.DERROTAR && target.equals("monstro")); }

    public static final List<Quest> MAIN = List.of(
            q("tronco", "Mão na Madeira", "Derrube árvores e junte 4 troncos.", Goal.COLETAR, "tronco_*", 4, 10, "manga", 3),
            q("bancada", "Ofício", "Faça uma Bancada de Ofício e coloque no chão.", Goal.FABRICAR, "bancada", 1, 10, "atadura", 2),
            q("picareta", "Bater Pedra", "Fabrique uma picareta de madeira ou melhor.", Goal.FABRICAR, "picareta_*", 1, 12, "tocha", 4),
            q("luz", "Uma Luz na Mão", "Fabrique tochas. Segure uma e veja o escuro recuar.", Goal.FABRICAR, "tocha", 1, 12, "lamparina", 1),
            q("fornalha", "Barro e Fogo", "Construa uma Fornalha de Barro.", Goal.FABRICAR, "fornalha", 1, 16, "turfa", 6),
            q("cobre", "Primeiro Metal", "Funda 5 barras de cobre.", Goal.FABRICAR, "barra_cobre", 5, 25, "batata", 6),
            q("monstro", "Coisa da Noite", "Vença 5 monstros.", Goal.DERROTAR, "monstro", 5, 40, "escudo", 1),
            q("criacao", "Curral", "Alimente dois animais da mesma espécie e veja a cria nascer.", Goal.CRIAR_ANIMAL, "", 1, 30, "espiga_milho", 8),
            q("aldeia", "Gente", "Encontre uma aldeia e converse com alguém.", Goal.CONVERSAR, "", 1, 30, "moeda", 15),
            q("ferro", "Ferro na Brasa", "Funda 8 barras de ferro.", Goal.FABRICAR, "barra_ferro", 8, 50, "figa_guine", 1),
            q("altar", "Rezas Antigas", "Construa um Altar de Rezas.", Goal.FABRICAR, "altar", 1, 60, "totem_batata", 1),
            q("guardiao", "O Guardião do Buriti", "Ache um templo na mata, desperte e vença o Guardião.", Goal.DERROTAR, "guardiao_buriti", 1, 200, "turmalina", 4),
            q("braseiro", "Redemoinho", "Monte um anel 5x5 de Pedra-Vórtice, acenda com a Chama e desça ao Braseiro.", Goal.DIMENSAO, "1", 1, 120, "unguento_jenipapo", 4),
            q("vortexita", "Metal do Avesso", "Forje uma Barra de Vortexita.", Goal.FABRICAR, "barra_vortexita", 1, 150, "garrafada", 3),
            q("senhor", "O Senhor do Braseiro", "Encontre o forte de cinzas e apague a brasa mais antiga.", Goal.DERROTAR, "senhor_braseiro", 1, 600, "barra_vortexita", 6));
}
