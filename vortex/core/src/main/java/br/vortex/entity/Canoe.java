package br.vortex.entity;

import br.vortex.item.ItemStack;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.util.MathX;
import br.vortex.world.Hull;

/** Canoa de um tronco. Vazia, o servidor simula; ocupada, segue quem rema e o servidor confere. */
public final class Canoe extends Entity {
    public final Hull hull = new Hull();
    public ServerPlayer rider;
    private int hits, hitAge;

    public Canoe(ServerWorld w) {
        super(w, EntityType.CANOA);
        persist();
    }

    private void persist() { hull.pos(x, y, z); }

    public void place(double x, double y, double z, float yaw) {
        pos(x, y, z);
        this.yaw = hull.yaw = yaw;
        hull.vx = hull.vy = hull.vz = hull.spin = 0;
        persist();
    }

    @Override
    public void tick() {
        age++;
        if (rider != null && (rider.canoe != this || !rider.alive() || rider.world != world)) rider = null;
        if (rider != null) {
            pos(rider.x, rider.y - Hull.SEAT, rider.z);
            persist();
            return;
        }
        hull.tick(world, 0, 0);
        pos(hull.x, hull.y, hull.z);
        yaw = hull.yaw;
        pitch = hull.lean;
        if (y < -20) removed = true;
    }

    /** Ha agua sob o casco ou em volta dele? So assim a canoa sustenta alguem. */
    public boolean wet() { return hull.wet(world); }

    /** Rumo e inclinacao que o remador informa. */
    public void steer(float yaw, float lean) {
        this.yaw = hull.yaw = MathX.wrap(yaw);
        pitch = MathX.clamp(lean, -25, 25);
    }

    /** Tres golpes desmontam; no Criativo, um. */
    public void hit(ServerPlayer p) {
        if (removed) return;
        if (age - hitAge > 60) hits = 0;
        hitAge = age;
        world.sound("quebra_madeira", x, y, z, .7f, 1 + hits * .1f);
        if (++hits < 3 && !p.creative()) return;
        if (rider != null) rider.leaveCanoe();
        removed = true;
        if (!p.creative()) world.drop(ItemStack.of("canoa", 1), x, y + .4, z);
    }

    @Override
    public void load(br.vortex.save.Tag t) {
        super.load(t);
        place(x, y, z, yaw);
    }
}
