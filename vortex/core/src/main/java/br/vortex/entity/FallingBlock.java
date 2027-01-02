package br.vortex.entity;

import br.vortex.combat.DamageType;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.server.ServerWorld;
import br.vortex.util.MathX;
import br.vortex.world.Blocks;

public final class FallingBlock extends Entity {
    private final int state;

    public FallingBlock(ServerWorld w, int state) {
        super(w, EntityType.BLOCO);
        this.state = state;
    }

    /** No disco vira o item: o bloco em queda ja saiu do mundo e nao pode sumir. */
    public ItemDrop asDrop() {
        ItemDrop d = new ItemDrop(world, new ItemStack(Items.of(Blocks.of(state)), 1));
        d.pos(x, y, z);
        return d;
    }

    @Override
    public int data() { return state; }

    @Override
    public void tick() {
        age++;
        double before = vy;
        physics(.04, .98);
        if (!onGround && age < 600) return;
        removed = true;
        int bx = MathX.floor(x), by = MathX.floor(y + .1), bz = MathX.floor(z);
        for (Entity e : world.entities())
            if (e instanceof Living l && before < -.5 && l.overlaps(this, 0)) l.hurt(DamageType.QUEDA, (float) (-before * 5), null, 0);
        if (world.block(bx, by, bz).replaceable) world.set(bx, by, bz, state);
        else world.drop(new ItemStack(Items.of(Blocks.of(state)), 1), x, y + .5, z);
    }
}
