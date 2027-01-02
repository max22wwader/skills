package br.vortex.item;

import br.vortex.world.Block;
import br.vortex.world.ToolType;

/** Tempo de quebra, compartilhado por cliente (previsao) e servidor (validacao). */
public final class Mining {
    private Mining() {}

    public static boolean suits(Block b, ItemStack tool) {
        return tool != null && tool.item().tool != ToolType.NENHUMA && tool.item().tool == b.tool;
    }

    /** Ticks para quebrar; infinito quando nao pode. */
    public static double ticks(Block b, ItemStack tool, int garimpo) {
        if (b.hardness < 0) return Double.POSITIVE_INFINITY;
        boolean ok = suits(b, tool);
        double speed = ok ? tool.item().speed() * (1 + .08 * garimpo) * (1 + .1 * tool.plus()) : 1;
        boolean harvest = b.tier == 0 || ok && tool.item().tier >= b.tier;
        return b.hardness * (harvest ? 30 : 90) / speed;
    }
}
