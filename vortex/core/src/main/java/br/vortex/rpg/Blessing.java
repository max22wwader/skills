package br.vortex.rpg;

import br.vortex.combat.Effect;
import br.vortex.item.Item;

/** Bencaos do Altar de Rezas: cada oferenda pede uma, e o altar atende um pedido por dia. */
public enum Blessing {
    FECHA_CORPO("Corpo Fechado", "arruda", 6, Effect.PROTECAO, 120),
    MADRUGADA("Pés de Madrugada", "grao_cafe", 8, Effect.VELOCIDADE, 480),
    CORAGEM("Coragem do Breu", "essencia_breu", 2, Effect.FORCA, 300),
    LUME("Lume de Dentro", "po_lume", 6, Effect.REGENERACAO, 90);

    public final String nome, offer;
    public final int amount, secs;
    public final Effect effect;

    Blessing(String nome, String offer, int amount, Effect effect, int secs) {
        this.nome = nome;
        this.offer = offer;
        this.amount = amount;
        this.effect = effect;
        this.secs = secs;
    }

    /** O que o altar da por esse item, ou nulo se ele nao e oferenda. */
    public static Blessing of(Item i) {
        for (Blessing b : values()) if (i != null && b.offer.equals(i.key)) return b;
        return null;
    }

    public String time() { return secs % 60 == 0 ? secs / 60 + " min" : secs + " s"; }
}
