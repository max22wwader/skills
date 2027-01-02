package br.vortex.item;

import br.vortex.item.Item.Kind;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.ToolType;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class Items {
    private Items() {}

    /** Materiais de ferramenta, do mais fraco ao mais forte. */
    public static final String[] TIER_KEY = {"", "madeira", "pedra", "cobre", "ferro", "turmalina", "vortexita"};
    public static final String[] TIER_NAME = {"", "de Madeira", "de Pedra", "de Cobre", "de Ferro", "de Turmalina", "de Vortexita"};
    private static final int[] TIER_DUR = {0, 70, 150, 260, 480, 1100, 2100};
    private static final float[] TIER_DMG = {0, 3, 4, 5, 6.5f, 8.5f, 11};
    public static final String[] ARMOR_KEY = {"couro", "cobre", "ferro", "turmalina", "vortexita"};
    private static final String[] ARMOR_NAME = {"de Couro", "de Cobre", "de Ferro", "de Turmalina", "de Vortexita"};
    public static final String[] PIECE_KEY = {"elmo", "peitoral", "calca", "bota"};
    private static final String[] PIECE_NAME = {"Chapéu", "Gibão", "Perneira", "Bota"};

    private static final List<Item> LIST = new ArrayList<>();
    private static final Map<String, Item> BY_KEY = new HashMap<>();

    static {
        for (Block b : Blocks.all()) {
            Item i = item(b.key, b.name).kind(Kind.BLOCO).light(b.lr, b.lg, b.lb);
            i.block = b;
            if (b.key.startsWith("tronco")) i.fuel(3);
            else if (b.key.startsWith("tabua")) i.fuel(2);
        }
        get("tocha").desc("Ilumina na mão ou presa a um bloco.");
        get("lanterna").desc("Luz branca e forte. Funciona na mão.").stack(16);
        get("lamparina").desc("Luz quente de pavio. Funciona na mão.").stack(16);
        get("marco").desc("Toque para guardar o lugar. De um marco você viaja a qualquer outro que já tocou, por um pouco de fome e sede.");
        get("saco_dormir").desc("Dorme em qualquer chão firme, sem mudar onde você renasce. Ao amanhecer volta para a mochila.").stack(1);
        get("fogueira").desc("Descansar perto dela recupera devagar vida e fome. A chuva apaga a que fica a céu aberto.");
        get("altar").desc("Agachado, use nele uma oferenda da mão: arruda, café, essência do breu ou pó de lume. Atende um pedido por dia.");
        get("samambaia").desc("Só sai inteira com a foice; sem ela, às vezes rende fibra.");
        get("capim_dourado").desc("Só sai inteiro com a foice. Vaca e ovelha adoram.");
        get("arruda").desc("Seis no Altar de Rezas dão Proteção.");
        get("tocha_ritual").desc("Quem a carrega pode ser devolvido da morte. A chama se apaga.").revive(.35, 80).stack(4);

        item("galho", "Galho").fuel(1);
        item("fibra", "Fibra Vegetal");
        item("corda", "Corda de Tucum");
        item("silex", "Sílex");
        item("bola_argila", "Bola de Argila");
        item("turfa", "Turfa").fuel(8);
        item("cobre_bruto", "Cobre Bruto");
        item("ferro_bruto", "Ferro Bruto");
        item("ouro_bruto", "Ouro Bruto");
        item("barra_cobre", "Barra de Cobre");
        item("barra_ferro", "Barra de Ferro");
        item("barra_ouro", "Barra de Ouro");
        item("po_lume", "Pó de Lume").light(2, 5, 6).desc("Brilha sozinho no escuro. Seis no Altar de Rezas dão Regeneração.");
        item("turmalina", "Turmalina Melancia").light(4, 1, 3);
        item("rubi_brasa", "Rubi-Brasa").light(7, 2, 2);
        item("vortexita", "Vortexita Bruta").light(4, 2, 8);
        item("barra_vortexita", "Barra de Vortexita").light(4, 2, 8);
        item("couro", "Couro Cru");
        item("pena", "Pena Colorida");
        item("osso", "Osso");
        item("escama", "Escama");
        item("presa", "Presa de Felino");
        item("gosma", "Gosma do Brejo");
        item("glandula", "Glândula de Peçonha");
        item("essencia_breu", "Essência do Breu").light(3, 1, 6).desc("Duas no Altar de Rezas dão Força.");
        item("seiva_guardia", "Seiva do Guardião").light(3, 9, 4).desc("Pulsa como um coração. Abre o caminho do Redemoinho.");
        item("coracao_brasa", "Coração de Brasa").light(12, 5, 2).desc("Ainda bate, ainda queima.");
        item("moeda", "Réis de Cobre").stack(99);

        item("acai", "Açaí").food(3, 1);
        item("coco", "Coco Verde").food(2, 6);
        item("cacau", "Cacau").food(1, 0);
        item("caju", "Caju").food(3, 3);
        item("manga", "Manga").food(4, 3);
        item("banana", "Banana").food(4, 0);
        item("laranja", "Laranja").food(3, 5);
        item("maca", "Maçã").food(4, 2);
        item("pera", "Pera").food(3, 4);
        item("pinhao", "Pinhão").food(2, 0);
        item("guarana_fruta", "Guaraná em Fruto").food(1, 1).effect("velocidade:20:1");
        item("espiga_milho", "Espiga de Milho").food(2, 0);
        item("raiz_mandioca", "Mandioca Brava").food(1, 0).effect("veneno:4:1").desc("Crua faz mal. Vire farinha.");
        item("batata", "Batata").food(1, 0);
        item("batata_assada", "Batata Assada").food(6, 0);
        item("grao_cafe", "Grão de Café").desc("Oito no Altar de Rezas dão Velocidade.");
        item("cana_colmo", "Colmo de Cana").food(1, 2);
        item("acucar", "Açúcar Mascavo");
        item("farinha", "Farinha de Mandioca").food(3, 0);
        item("milho_assado", "Milho na Brasa").food(6, 0);
        item("tapioca", "Tapioca").food(7, 0);
        item("rapadura", "Rapadura").food(4, 0).effect("velocidade:15:1");
        item("doce_cacau", "Docinho de Cacau").food(5, 0).effect("regeneracao:6:1");
        item("carne_porco", "Carne de Porco Crua").food(2, 0);
        item("carne_porco_assada", "Leitão Assado").food(8, 0);
        item("carne_boi", "Carne de Boi Crua").food(2, 0);
        item("carne_boi_assada", "Carne de Sol").food(9, 0);
        item("carne_caca", "Carne de Caça").food(2, 0).effect("fraqueza:5:1");
        item("carne_caca_assada", "Caça Assada").food(6, 0);
        item("peixe_cru", "Peixe Cru").food(2, 0);
        item("peixe_assado", "Peixe na Folha").food(7, 1);
        item("moqueca", "Moqueca").food(12, 4).stack(8).effect("regeneracao:12:1");
        item("feijoada_brasa", "Panelada da Brasa").food(14, 2).stack(8).effect("forca:60:1");

        item("ovo", "Ovo").food(1, 0).stack(16);
        item("ovo_frito", "Ovo Frito").food(5, 0);
        item("la", "Lã");
        item("carne_galinha", "Galinha Crua").food(2, 0).effect("fraqueza:5:1");
        item("galinha_assada", "Galinha Assada").food(7, 0);
        item("carne_ovelha", "Carne de Ovelha Crua").food(2, 0);
        item("ovelha_assada", "Carneiro na Brasa").food(8, 0);

        item("cabaca", "Cabaça").kind(Kind.ESPECIAL).stack(1).desc("Recolhe água ou lava.");
        item("cabaca_agua", "Cabaça com Água").kind(Kind.BEBIDA).stack(1).desc("Beba, ou agachado derrame.").water = 9;
        item("cabaca_lava", "Cabaça com Lava").kind(Kind.ESPECIAL).stack(1).light(14, 7, 2).fuel(40).desc("Derrame, ou deixe a fornalha queimar: rende 40 fornadas e a cabaça volta vazia.");
        item("cafe_coado", "Café Coado").kind(Kind.BEBIDA).stack(8).effect("velocidade:90:1").water = 4;
        item("caldo_cana", "Caldo de Cana").kind(Kind.BEBIDA).stack(8).effect("velocidade:30:1").water = 7;
        item("cha_boldo", "Chá de Boldo").kind(Kind.BEBIDA).stack(8).effect("limpar:1:1").desc("Corta veneno e fraqueza.").water = 5;
        item("atadura", "Atadura de Fibra").kind(Kind.CURA).stack(16).heal(5);
        item("unguento", "Unguento de Arruda").kind(Kind.CURA).stack(8).heal(9).effect("regeneracao:8:1");
        item("garrafada", "Garrafada Forte").kind(Kind.CURA).stack(4).heal(16).effect("regeneracao:15:2");
        item("unguento_jenipapo", "Unguento de Jenipapo").kind(Kind.CURA).stack(8).effect("frescor:240:1").desc("Protege do calor do Braseiro.");

        for (int t = 1; t <= 6; t++) {
            tool("machado", "Machado", ToolType.MACHADO, t, 1.25, 15, 3.4, "Derruba a árvore inteira se você agachar.");
            tool("picareta", "Picareta", ToolType.PICARETA, t, .7, 11, 3.4, "");
            tool("pa", "Pá", ToolType.PA, t, .6, 11, 3.4, "Agachado, abre trilhas na relva.");
            tool("enxada", "Enxada", ToolType.ENXADA, t, .5, 9, 3.4, "Prepara a terra para o plantio.");
            tool("foice", "Foice", ToolType.FOICE, t, .8, 10, 3.6, "Colhe e replanta uma área. Tira folhas e samambaias inteiras.");
            tool("espada", "Facão", ToolType.ESPADA, t, 1.05, 9, 3.6, "Golpe em arco.");
            tool("lanca", "Lança", ToolType.LANCA, t, .95, 13, 5, "Alcance longo.");
        }
        item("marreta", "Marreta do Ferreiro").kind(Kind.FERRAMENTA).weapon(9, 22, 3.4).desc("Quebra 3x3 blocos de uma vez.").dur(900);
        BY_KEY.get("marreta").tool = ToolType.PICARETA;
        BY_KEY.get("marreta").tier = 4;
        item("arco", "Arco de Pindoba").kind(Kind.ARCO).weapon(6, 14, 3).dur(320).desc("Segure para tensionar.");
        item("arco_vortice", "Arco do Vórtice").kind(Kind.ARCO).weapon(11, 11, 3).dur(900).light(4, 2, 8);
        item("flecha", "Flecha");
        item("cajado_lume", "Cajado de Lume").kind(Kind.MAGIA).weapon(7, 12, 3).dur(240).light(6, 12, 14).desc("Dispara lume. Gasta fôlego.");
        item("berrante", "Berrante").kind(Kind.ESPECIAL).stack(1).desc("Chama o gado e espanta feras por um instante.");
        item("canoa", "Canoa").kind(Kind.ESPECIAL).stack(1).desc("Ponha na água, use para embarcar e agache para descer.");
        item("chama_redemoinho", "Chama do Redemoinho").kind(Kind.ESPECIAL).dur(16).light(9, 5, 13).desc("Acende um anel de Pedra-Vórtice.");

        for (int m = 0; m < 5; m++)
            for (int p = 0; p < 4; p++) {
                Item i = item(PIECE_KEY[p] + "_" + ARMOR_KEY[m], PIECE_NAME[p] + " " + ARMOR_NAME[m]).kind(Kind.ARMADURA).dur(new int[]{90, 170, 300, 620, 1100}[m]);
                i.slot = p;
                i.armor = new int[][]{{1, 2, 2, 1}, {2, 3, 2, 1}, {2, 5, 4, 2}, {3, 7, 5, 3}, {4, 8, 6, 4}}[m][p];
            }
        item("escudo", "Escudo de Couro").kind(Kind.ESCUDO).dur(260).desc("Segure para bloquear.");
        item("escudo_ferro", "Escudo de Ferro").kind(Kind.ESCUDO).dur(620).desc("Segure para bloquear.");
        item("escudo_sentinela", "Escudo da Sentinela").kind(Kind.ESCUDO).dur(500).revive(.4, 100).light(4, 6, 8).desc("Racha no lugar do dono quando a morte chega.");
        item("lanterna_almas", "Lanterna das Almas").kind(Kind.RENASCIMENTO).stack(1).light(6, 14, 13).revive(.5, 120).desc("Guia de volta quem se perdeu.");
        item("lamparina_vo", "Lamparina da Vó").kind(Kind.RENASCIMENTO).stack(1).light(15, 11, 6).revive(.6, 140).desc("Enquanto ela estiver acesa, alguém te espera em casa.");
        item("totem_batata", "Totem do Bebê de Batata").kind(Kind.RENASCIMENTO).stack(1).light(8, 6, 3).revive(1, 200).desc("Ele dorme. Se você cair, ele acorda.");
        item("figa_guine", "Figa de Guiné").kind(Kind.RENASCIMENTO).stack(1).revive(.25, 60).desc("Um azar a menos.");

        item("embornal", "Embornal").kind(Kind.ESPECIAL).stack(1).desc("Use para abrir 18 vagas a mais. O que está dentro é seu: qualquer embornal abre as mesmas vagas.");
    }

    private static final Item[] ARR = LIST.toArray(new Item[0]);

    private static Item item(String key, String name) {
        Item i = new Item(LIST.size(), key, name);
        LIST.add(i);
        if (BY_KEY.put(key, i) != null && i.block == null && Blocks.byKey(key) != null)
            throw new IllegalStateException("item repetido: " + key);
        return i;
    }

    private static void tool(String k, String n, ToolType t, int tier, double mul, int cd, double reach, String desc) {
        Item i = item(k + "_" + TIER_KEY[tier], n + " " + TIER_NAME[tier]).dur(TIER_DUR[tier]).weapon(TIER_DMG[tier] * mul, cd, reach).desc(desc);
        i.kind(t == ToolType.ESPADA || t == ToolType.LANCA ? Kind.ARMA : Kind.FERRAMENTA);
        i.tool = t;
        i.tier = tier;
        if (tier == 1) i.fuel(1);
        if (tier == 6) i.light(3, 2, 6);
    }

    public static Item get(String key) {
        Item i = BY_KEY.get(key);
        if (i == null) throw new IllegalArgumentException("item desconhecido: " + key);
        return i;
    }

    /** Busca tolerante, usada ao ler salvamentos e configuracao. */
    public static Item find(String key) { return BY_KEY.get(key); }
    public static Item of(int id) { return ARR[id]; }
    public static Item of(Block b) { return ARR[b.id]; }
    public static int count() { return ARR.length; }
    public static List<Item> all() { return List.of(ARR); }
}
