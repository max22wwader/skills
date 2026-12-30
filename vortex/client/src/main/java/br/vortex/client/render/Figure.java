package br.vortex.client.render;

import br.vortex.client.engine.Mat4;
import br.vortex.client.world.ClientEntity;
import br.vortex.entity.EntityType;
import br.vortex.item.Items;
import br.vortex.rpg.Look;

/**
 * O boneco da vitrine, fora de qualquer mundo: quem desenha poe a camera na origem, olhando para +Z,
 * com campo de visao FOV na vertical.
 */
public final class Figure {
    public static final double FOV = .72;
    /** Roupa do corpo por baixo, o equipamento de agora, ou um conjunto de armadura inteiro. */
    public static final int NADA = 0, ATUAL = 1, CONJUNTO = 2;

    private static final String[] PIECE = {"elmo", "peitoral", "calca", "bota"};
    private final EntityRenderer ents;
    private final Batch batch = new Batch();
    private ClientEntity e;

    Figure(EntityRenderer r) { ents = r; }

    public static int kits() { return CONJUNTO + Items.ARMOR_KEY.length; }

    /** Nome da opcao de equipamento, para o botao. */
    public static String kit(int i) {
        if (i == NADA) return "Sem equipamento";
        if (i == ATUAL) return "Equipamento atual";
        String n = Items.get("peitoral_" + Items.ARMOR_KEY[i - CONJUNTO]).name;
        return "Conjunto" + n.substring(n.indexOf(' '));
    }

    /** De onde se ve melhor cada parte: giro em graus, aproximacao e altura do meio. */
    public static double[] aim(Look.Slot s) {
        return switch (s) {
            case PELE, ROSTO, OLHOS -> new double[]{-14, 3.1, 1.6};
            case CABELO, COR_CABELO -> new double[]{-142, 2.6, 1.56};
            case CHAPEU, COR_CHAPEU -> new double[]{-24, 2.5, 1.68};
            case ROUPA, COR_ROUPA, COR_DETALHE -> new double[]{-18, 2, 1.12};
            case CALCA, COR_CALCA -> new double[]{-18, 2.2, .5};
            case CALCADO, COR_CALCADO -> new double[]{-34, 3.6, .2};
            case LUVA, COR_LUVA -> new double[]{-48, 3.2, .82};
            case CAPA, COR_CAPA -> new double[]{152, 1.5, 1.05};
            case ACESSORIO -> new double[]{140, 1.5, 1.2};
            default -> new double[]{-18, 1, .98};
        };
    }

    /** Acessorios de rosto e pescoco se veem pela frente. */
    public static double[] aim(Look.Slot s, int option) {
        if (s == Look.Slot.ACESSORIO && (option == 2 || option == 3 || option == 5)) return new double[]{-20, 2.5, 1.5};
        if (s == Look.Slot.ACESSORIO && option < 2) return new double[]{-60, 1.6, .95};
        return aim(s);
    }

    /** self traz o equipamento de agora; pode ser null. */
    public Batch doll(Look l, ClientEntity self, int kit, double turn, double zoom, double focus, double time) {
        if (e == null) e = new ClientEntity(1, EntityType.JOGADOR, 0, 0, 0, 0, "", 0, 20, 20);
        e.look = l;
        e.held = e.off = -1;
        for (int i = 0; i < 4; i++) e.armor[i] = kit == ATUAL && self != null ? self.armor[i] : kit >= CONJUNTO ? Items.get(PIECE[i] + "_" + Items.ARMOR_KEY[kit - CONJUNTO]).id : -1;
        if (kit == ATUAL && self != null) {
            e.held = self.held;
            e.off = self.off;
        }
        e.yaw = e.oyaw = e.bodyYaw = e.oBodyYaw = (float) (180 + turn);
        batch.clear();
        ents.show(batch, e, new Mat4().translate(0, -focus, 3 / zoom), time);
        for (int i = 8; i < batch.data().n; i += 9) batch.data().a[i] = 0xff000000;
        return batch;
    }
}
