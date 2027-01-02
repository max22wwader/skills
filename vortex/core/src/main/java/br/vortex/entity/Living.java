package br.vortex.entity;

import br.vortex.combat.DamageType;
import br.vortex.combat.Effect;
import br.vortex.net.Fx;
import br.vortex.net.Packets;
import br.vortex.server.ServerWorld;
import br.vortex.save.Tag;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Mat;
import java.util.EnumMap;
import java.util.Map;

/** Criatura com vida, efeitos e regras de dano comuns a jogadores e seres do mundo. */
public abstract class Living extends Entity {
    public static final int INVULN = 10;

    public static final class Active {
        public int ticks, level;

        Active(int t, int l) {
            ticks = t;
            level = l;
        }
    }

    public float hp, maxHp;
    public int invuln;
    /** Golpe que abriu esta folga, antes de escudo e armadura. */
    private float taken;
    public Living lastAttacker, lastVictim;
    public int sinceHurt = 1000;
    protected boolean dead;
    protected double fallTop = Double.NaN;
    public final Map<Effect, Active> effects = new EnumMap<>(Effect.class);

    protected Living(ServerWorld w, EntityType t) {
        super(w, t);
        hp = maxHp = t.hp;
    }

    public boolean alive() { return !dead && !removed; }

    public void effect(Effect e, int ticks, int level) {
        if (e == Effect.FOGO && (type.fireproof() || inWater)) return;
        if (e == Effect.FRESCOR && effects.remove(Effect.FOGO) != null) stateVersion++;
        Active a = effects.get(e);
        if (a == null || a.level < level || a.level == level && a.ticks < ticks) effects.put(e, new Active(ticks, level));
        stateVersion++;
    }

    public int level(Effect e) {
        Active a = effects.get(e);
        return a == null ? 0 : a.level;
    }

    protected void tickEffects() {
        if (invuln > 0) invuln--;
        sinceHurt++;
        if (effects.isEmpty()) return;
        if (inWater && effects.remove(Effect.FOGO) != null) stateVersion++;
        for (var it = effects.entrySet().iterator(); it.hasNext(); ) {
            var e = it.next();
            Active a = e.getValue();
            if (--a.ticks <= 0) {
                it.remove();
                stateVersion++;
            }
        }
        // copia: o dano pode matar e limpar o mapa
        Active f = effects.get(Effect.FOGO), v = effects.get(Effect.VENENO), r = effects.get(Effect.REGENERACAO);
        if (r != null && r.ticks % Math.max(5, 40 / r.level) == 0) heal(1);
        if (f != null && f.ticks % 20 == 0) hurt(DamageType.FOGO, f.level, null, 0);
        if (v != null && v.ticks % 25 == 0 && hp > 1) hurt(DamageType.VENENO, Math.min(v.level, hp - .5f), null, 0);
    }

    public void heal(float n) {
        if (alive()) hp = Math.min(maxHp, hp + n);
    }

    /** Quando lastAttacker acertou. */
    protected int struckAt;

    protected float resist(DamageType t) { return 1; }
    protected int armor() { return 0; }

    /** Reduz com a armadura: 4% por ponto, no maximo 80%. */
    public static float mitigate(float dmg, int armor) {
        return dmg * (1 - Math.min(.8f, armor * .04f));
    }

    /** Folga total, sem excecao: quem acaba de chegar ou renascer. */
    protected void spare(int ticks) {
        invuln = ticks;
        taken = Float.MAX_VALUE;
    }

    /** Aplica dano. Retorna false se foi evitado. */
    public boolean hurt(DamageType t, float amount, Entity src, double knock) {
        if (!alive() || amount <= 0) return false;
        boolean status = t == DamageType.FOGO || t == DamageType.VENENO || t == DamageType.FOME || t == DamageType.SEDE || t == DamageType.CALOR || t == DamageType.FRIO;
        if ((t == DamageType.FOGO || t == DamageType.LAVA) && type.fireproof()) return false;
        amount *= resist(t);
        if (!status) {
            // na folga, um golpe mais forte vale pela diferenca: senao um espinho blindaria contra um chefe
            float full = amount;
            if (invuln > 0) {
                amount -= taken;
                if (amount < .05f) return false;
            } else invuln = INVULN;
            taken = full;
        }
        if (t.physical()) {
            amount = absorb(t, amount, src);
            if (amount <= 0) return false;
            amount = mitigate(amount, armor());
        }
        if (effects.containsKey(Effect.PROTECAO)) amount *= .4f;
        hp -= amount;
        sinceHurt = 0;
        if (src instanceof Living l && l != this) {
            lastAttacker = l;
            struckAt = age;
            l.lastVictim = this;
        }
        if (src != null && knock > 0) push(x - src.x, z - src.z, knock);
        world.track(this, new Packets.Event(id, Fx.E_DANO));
        stateVersion++;
        onHurt(t, src);
        if (hp <= 0 && !dead) {
            hp = 0;
            die(t, src);
        }
        return true;
    }

    /** Quanto anda por ciclo, para quem mira adiantado nesta criatura. */
    public double strideX() { return vx; }
    public double strideZ() { return vz; }

    public void push(double dx, double dz, double k) {
        double d = Math.hypot(dx, dz);
        if (d < 1e-3) return;
        k /= Math.max(1, w * h / 1.2);
        vx = vx * .5 + dx / d * k;
        vz = vz * .5 + dz / d * k;
        vy = Math.max(vy, Math.min(.36, k * .8));
    }

    /** Chance de escudo ou similar absorver o golpe. */
    protected float absorb(DamageType t, float amount, Entity src) { return amount; }
    protected void onHurt(DamageType t, Entity src) {}
    protected abstract void die(DamageType t, Entity src);

    /** Dano de queda a partir da altura maxima desde o ultimo apoio. */
    protected void trackFall() {
        if (Double.isNaN(fallTop) || inWater || inLava || onLadder || y > fallTop) fallTop = y;
        if (onGround) {
            double f = fallTop - y;
            fallTop = y;
            if (f > 3.6) {
                boolean soft = onLeaves();
                if (soft) world.fx(Fx.QUEBRA, x, y, z, world.block(MathX.floor(x), MathX.floor(y - .1), MathX.floor(z)).id);
                // folhagem e palha seguram boa parte do tombo
                hurt(DamageType.QUEDA, (float) (f - 3) * (soft ? .4f : 1), null, 0);
            }
        }
    }

    private boolean onLeaves() {
        int by = MathX.floor(y - .1);
        Block b = world.block(MathX.floor(x), by, MathX.floor(z));
        if (b.solid) return b.mat == Mat.FOLHA;
        // na beirada, o centro fica no ar: vale o que segura os lados
        boolean leaf = false;
        double r = w / 2 - 1e-3;
        for (int bx = MathX.floor(x - r); bx <= MathX.floor(x + r); bx++)
            for (int bz = MathX.floor(z - r); bz <= MathX.floor(z + r); bz++) {
                Block q = world.block(bx, by, bz);
                if (!q.solid) continue;
                if (q.mat != Mat.FOLHA) return false;
                leaf = true;
            }
        return leaf;
    }

    public void resetFall() { fallTop = Double.NaN; }

    @Override
    public int flags() {
        return (effects.containsKey(Effect.FOGO) ? F_FOGO : 0) | (effects.containsKey(Effect.PROTECAO) ? F_PROTEGIDO : 0);
    }

    @Override
    public Tag save() {
        return super.save().put("hp", hp);
    }

    @Override
    public void load(Tag t) {
        super.load(t);
        hp = Math.min(maxHp, t.f("hp", maxHp));
        if (hp <= 0) hp = maxHp;
    }
}
