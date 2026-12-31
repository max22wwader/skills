package br.vortex.server;

import br.vortex.entity.EntityType;
import br.vortex.item.ItemStack;
import java.util.List;

/** Trocas fixas por oficio. Quem compra de um morador e revende sempre perde um pouco. */
public final class Trades {
    private Trades() {}

    public record Offer(ItemStack a, ItemStack b, ItemStack out) {}

    private static Offer o(String a, int na, String out, int n) { return new Offer(ItemStack.of(a, na), null, ItemStack.of(out, n)); }
    private static Offer o(String a, int na, String b, int nb, String out, int n) { return new Offer(ItemStack.of(a, na), ItemStack.of(b, nb), ItemStack.of(out, n)); }

    private static final List<Offer> MASCATE = List.of(o("couro", 3, "moeda", 4), o("pena", 6, "moeda", 3), o("presa", 1, "moeda", 8), o("moeda", 6, "lanterna", 1), o("moeda", 8, "berrante", 1),
            o("moeda", 12, "po_lume", 6), o("moeda", 30, "figa_guine", 1), o("moeda", 60, "turmalina", 2, "totem_batata", 1), o("moeda", 40, "essencia_breu", 2, "lanterna_almas", 1));
    private static final List<Offer> FERREIRA = List.of(o("ferro_bruto", 4, "moeda", 5), o("turfa", 12, "moeda", 3), o("moeda", 14, "picareta_ferro", 1), o("moeda", 14, "machado_ferro", 1),
            o("moeda", 16, "espada_ferro", 1), o("moeda", 18, "escudo_ferro", 1), o("moeda", 26, "peitoral_ferro", 1), o("moeda", 40, "marreta", 1));
    private static final List<Offer> CURANDEIRA = List.of(o("arruda", 4, "moeda", 3), o("boldo", 4, "moeda", 3), o("glandula", 1, "moeda", 5), o("moeda", 3, "atadura", 3), o("moeda", 6, "unguento", 1),
            o("moeda", 14, "garrafada", 1), o("moeda", 5, "cha_boldo", 2), o("moeda", 12, "unguento_jenipapo", 2), o("moeda", 45, "doce_cacau", 4, "lamparina_vo", 1));
    private static final List<Offer> LAVRADOR = List.of(o("espiga_milho", 14, "moeda", 3), o("raiz_mandioca", 14, "moeda", 3), o("batata", 14, "moeda", 3), o("grao_cafe", 10, "moeda", 4),
            o("moeda", 1, "espiga_milho", 4), o("moeda", 1, "batata", 4), o("moeda", 1, "raiz_mandioca", 4), o("moeda", 2, "grao_cafe", 4), o("moeda", 4, "moqueca", 1));

    /** Quem conta causo tambem guarda semente: compra do terreiro, faz colar de escama e vende muda de pomar. */
    private static final List<Offer> CONTADOR = List.of(o("ovo", 6, "moeda", 2), o("la", 4, "moeda", 3), o("escama", 3, "moeda", 3), o("laranja", 10, "moeda", 2), o("maca", 10, "moeda", 2),
            o("moeda", 6, "muda_laranjeira", 1), o("moeda", 6, "muda_macieira", 1), o("moeda", 6, "muda_pereira", 1));

    public static List<Offer> of(EntityType t) {
        return switch (t) {
            case NPC_MASCATE -> MASCATE;
            case NPC_FERREIRA -> FERREIRA;
            case NPC_CURANDEIRA -> CURANDEIRA;
            case NPC_LAVRADOR -> LAVRADOR;
            case NPC_CONTADOR -> CONTADOR;
            default -> List.of();
        };
    }

    private static final String[] CAUSOS = {
            "Dizem que o Vulto não aguenta luz na mão. Segura uma tocha e ele recua. Por um tempo.",
            "Minha avó enterrou uma batata enrolada num pano. Trinta anos depois, a batata chorou. Eu tenho ela aqui? Não. Mas a mascate tem.",
            "No topo do templo da mata dorme um Guardião. Encoste no altar e ele abre o olho.",
            "Pedra-Vórtice se arruma num anel, cinco por cinco, deitada no chão. No meio, chama. Depois é só cair.",
            "No Braseiro a água some antes de tocar o chão. Leve unguento de jenipapo.",
            "Se a lua ficar vermelha, tranque a porta. Se não tiver porta, corra.",
            "Toco no meio da mata nem sempre é toco. Bata com o machado antes de sentar.",
            "Alimente a onça três vezes. Se ela não te comer, é sua.",
            "Quem fecha a cerca dorme. Bicho nenhum pula cerca, nem os que não são bicho.",
            "A luz do farol não é para barco. É para você achar o caminho de volta.",
            "Pararam a mina no meio do turno. Deixaram o baú, a lamparina e quem estava lá embaixo.",
            "Morador de aldeia sempre precisa de alguma coisa. Pergunte, leve, e ele paga."};

    public static String line(EntityType t, int salt) {
        return switch (t) {
            case NPC_MASCATE -> "Tenho de tudo. O que não tenho, invento.";
            case NPC_FERREIRA -> "Metal bom canta quando bate. Traga o seu que eu escuto.";
            case NPC_CURANDEIRA -> "Mostra a língua. É, precisa de boldo.";
            case NPC_LAVRADOR -> "Terra boa, água perto e paciência. Só isso.";
            case NPC_GUARDA -> "Fique perto da fogueira quando escurecer.";
            default -> CAUSOS[Math.floorMod(salt, CAUSOS.length)];
        };
    }
}
