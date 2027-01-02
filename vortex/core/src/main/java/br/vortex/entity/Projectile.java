package br.vortex.entity;

import br.vortex.combat.DamageType;
import br.vortex.combat.Effect;
import br.vortex.item.ItemStack;
import br.vortex.net.Fx;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import br.vortex.world.Fruit;
import br.vortex.world.World;

public final class Projectile extends Entity {
    public final Entity owner;
    public float damage;
    public boolean crit;
    private boolean stuck;

    public Projectile(ServerWorld w, EntityType t, Entity owner, float damage) {
        super(w, t);
        this.owner = owner;
        this.damage = damage;
        step = 0;
    }

    /** Flecha que alguem ainda pode apanhar: ao gravar, fica como item no lugar. */
    public boolean mine() { return type == EntityType.FLECHA && owner instanceof ServerPlayer p && !p.creative(); }

    public ItemDrop asDrop() {
        ItemDrop d = new ItemDrop(world, ItemStack.of("flecha", 1));
        // a ponta esta na parede; o item nasce um pouco antes dela
        double a = Math.toRadians(yaw), b = Math.toRadians(pitch), k = stuck ? .3 : 0;
        d.pos(x + Math.sin(a) * Math.cos(b) * k, y + Math.sin(b) * k, z - Math.cos(a) * Math.cos(b) * k);
        return d;
    }

    /** Lanca na direcao dada (nao precisa ser unitaria). */
    public void shoot(double dx, double dy, double dz, double speed, double spread) {
        double l = Math.sqrt(dx * dx + dy * dy + dz * dz);
        vx = dx / l * speed + (world.rng.nextDouble() - .5) * spread;
        vy = dy / l * speed + (world.rng.nextDouble() - .5) * spread;
        vz = dz / l * speed + (world.rng.nextDouble() - .5) * spread;
        aim();
    }

    private void aim() {
        yaw = (float) Math.toDegrees(Math.atan2(-vx, vz));
        pitch = (float) Math.toDegrees(Math.atan2(-vy, Math.hypot(vx, vz)));
    }

    /** Quanto cai por ciclo. */
    public static double weight(EntityType t) { return t == EntityType.FLECHA ? .035 : t == EntityType.ESPINHO ? .025 : t == EntityType.BRASA ? .008 : 0; }

    @Override
    public void tick() {
        age++;
        boolean arrow = type == EntityType.FLECHA;
        if (stuck) {
            if (age > 600) removed = true;
            // o bloco saiu: a flecha de jogador cai como item, sem ferir ninguem de novo
            else if (age % 4 == 0 && !held()) {
                removed = true;
                if (mine()) world.spawn(asDrop());
                return;
            }
            if (arrow && age % 4 == 0) for (ServerPlayer p : world.players())
                if (owner instanceof ServerPlayer o && p.name.equals(o.name) && p.alive() && p.dist2(this) < 2.5 && p.inv.add(ItemStack.of("flecha", 1)) == null) {
                    p.invDirty = true;
                    removed = true;
                    world.sound("coleta", x, y, z, .5f, 1);
                    return;
                }
            return;
        }
        double sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
        if (age > 200 || sp < .01) {
            removed = true;
            return;
        }
        World.Hit hit = world.raycast(x, y, z, vx, vy, vz, sp, true);
        double reach = hit == null ? sp : hit.dist();
        Living victim = null;
        double best = reach;
        for (Entity e : world.entities()) {
            if (!(e instanceof Living l) || !l.alive() || e == owner && age < 8 || l instanceof ServerPlayer p && p.spectator() || spares(l)) continue;
            if (owner instanceof Mob a && l instanceof Mob b && a.type.monster() && b.type.monster()) continue;
            double t = rayBox(l, vx / sp, vy / sp, vz / sp);
            if (t >= 0 && t <= best) {
                best = t;
                victim = l;
            }
        }
        if (arrow) knock(vx / sp, vy / sp, vz / sp, best);
        x += vx / sp * best;
        y += vy / sp * best;
        z += vz / sp * best;
        if (victim != null) {
            impact(victim);
            return;
        }
        if (hit != null) {
            if (arrow) {
                stuck = true;
                vx = vy = vz = 0;
                world.sound("flecha_bate", x, y, z, .6f, 1);
            } else burst();
            return;
        }
        sense(world);
        if (inWater && type == EntityType.BRASA) {
            world.fx(Fx.VAPOR, x, y, z, 0);
            removed = true;
            return;
        }
        double drag = inWater ? .7 : .995;
        vx *= drag;
        vy = vy * drag - weight(type);
        vz *= drag;
        aim();
    }

    /** A ponta ainda esta em algo firme? */
    private boolean held() {
        double a = Math.toRadians(yaw), b = Math.toRadians(pitch), dx = -Math.sin(a) * Math.cos(b), dy = -Math.sin(b), dz = Math.cos(a) * Math.cos(b);
        return world.raycast(x - dx * .1, y - dy * .1, z - dz * .1, dx, dy, dz, .25, true) != null;
    }

    /** Como no corpo a corpo, tiro de jogador nao fere morador; e o proprio bicho manso sai da frente. */
    private boolean spares(Living l) {
        return owner instanceof ServerPlayer p && !p.creative() && l instanceof Mob m && (m.type.cat == EntityType.Cat.NPC || p.name.equals(m.owner));
    }

    /** A flecha solta a fruta madura que encontra e segue viagem. */
    private void knock(double dx, double dy, double dz, double far) {
        for (double t = 0; t <= far; t += .08) {
            double px = x + dx * t, py = y + dy * t, pz = z + dz * t;
            int bx = (int) Math.floor(px), by = (int) Math.floor(py), bz = (int) Math.floor(pz);
            if (Fruit.is(world.block(bx, by, bz)) && Math.abs(px - bx - .5) < .32 && Math.abs(pz - bz - .5) < .32 && py - by > .25) world.pick(bx, by, bz, owner instanceof ServerPlayer p ? p : null);
        }
    }

    private double rayBox(Living l, double dx, double dy, double dz) {
        double g = .12, r = l.w / 2 + g;
        double near = 0, far = 1e9;
        for (int i = 0; i < 3; i++) {
            double d = i == 0 ? dx : i == 1 ? dy : dz, o = i == 0 ? x : i == 1 ? y : z;
            double a = i == 0 ? l.x - r : i == 1 ? l.y - g : l.z - r, b = i == 0 ? l.x + r : i == 1 ? l.y + l.h + g : l.z + r;
            if (Math.abs(d) < 1e-9) {
                if (o < a || o > b) return -1;
                continue;
            }
            double p = (a - o) / d, q = (b - o) / d;
            near = Math.max(near, Math.min(p, q));
            far = Math.min(far, Math.max(p, q));
        }
        return near <= far ? near : -1;
    }

    private void impact(Living v) {
        DamageType t = type == EntityType.LUME ? DamageType.MAGIA : type == EntityType.BRASA ? DamageType.MAGIA : DamageType.FLECHA;
        boolean ok = v.hurt(t, damage, owner == null ? this : owner, .35);
        if (ok) {
            if (crit) world.fx(Fx.CRITICO, x, y, z, 0);
            if (type == EntityType.BRASA) v.effect(Effect.FOGO, 80, 1);
            if (type == EntityType.ESPINHO) v.effect(Effect.VENENO, 80, 1);
        }
        if (type == EntityType.FLECHA) removed = true;
        else burst();
    }

    private void burst() {
        removed = true;
        world.fx(type == EntityType.LUME ? Fx.LUME : type == EntityType.BRASA ? Fx.CHAMA : Fx.IMPACTO, x, y, z, 0);
        if (type == EntityType.BRASA && world.block((int) Math.floor(x), (int) Math.floor(y), (int) Math.floor(z)) == Blocks.CAPIM) world.set((int) Math.floor(x), (int) Math.floor(y), (int) Math.floor(z), Blocks.AR);
    }
}
