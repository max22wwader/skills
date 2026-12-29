package br.vortex.entity;

import br.vortex.item.ItemStack;
import br.vortex.net.Fx;
import br.vortex.save.Tag;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;

public final class ItemDrop extends Entity {
    public ItemStack stack;
    public int pickDelay = 8;

    public ItemDrop(ServerWorld w, ItemStack s) {
        super(w, EntityType.ITEM);
        stack = s;
    }

    @Override
    public int data() { return stack.item().id; }
    @Override
    public String name() { return String.valueOf(stack.count()); }

    @Override
    public void tick() {
        age++;
        if (pickDelay > 0) pickDelay--;
        physics(.04, .98);
        unstick();
        if (inLava && !stack.item().key.contains("brasa") && !stack.item().key.contains("vortexita")) {
            world.fx(Fx.FUMACA, x, y, z, 0);
            removed = true;
            return;
        }
        if (age > 20 * 300) {
            removed = true;
            return;
        }
        if (age % 20 == 0) merge();
        if (pickDelay > 0) return;
        for (ServerPlayer p : world.players()) {
            if (!p.alive() || p.spectator()) continue;
            double d = p.dist2(x, y - .6, z);
            if (d < 1.7) {
                ItemStack rest = p.inv.add(stack);
                int got = stack.count() - (rest == null ? 0 : rest.count());
                if (got == 0) continue;
                p.collected(stack.withCount(got));
                p.invDirty = true;
                world.sound("coleta", x, y, z, .5f, 1);
                if (rest == null) {
                    stack = stack.withCount(1);
                    removed = true;
                    return;
                }
                stack = rest;
                stateVersion++;
            } else if (d < 7) {
                double s = .05 / Math.sqrt(d);
                vx += (p.x - x) * s;
                vz += (p.z - z) * s;
            }
        }
    }

    private void merge() {
        for (Entity e : world.entities())
            if (e != this && e instanceof ItemDrop o && !o.removed && o.stack.stacks(stack) && o.stack.count() + stack.count() <= stack.item().maxStack && dist2(o) < 1.5) {
                stack = stack.withCount(stack.count() + o.stack.count());
                o.removed = true;
                stateVersion++;
            }
    }

    @Override
    public Tag save() {
        return super.save().put("item", Tag.stack(stack)).put("age", age);
    }
}
