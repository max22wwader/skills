package br.vortex.entity;

import br.vortex.combat.DamageType;
import br.vortex.combat.Effect;
import br.vortex.entity.EntityType.Cat;
import br.vortex.entity.EntityType.Move;
import br.vortex.entity.EntityType.Temper;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Loot;
import br.vortex.net.Fx;
import br.vortex.net.Packets;
import br.vortex.save.Tag;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.server.WorldEvent;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.BlockView;
import br.vortex.world.Blocks;
import java.util.Deque;
import java.util.SplittableRandom;

/** Animais, monstros, chefes e moradores. A IA decide um objetivo; o movimento o persegue. */
public final class Mob extends Living {
    public Living target;
    public boolean persistent;
    public int growTicks, loveTicks, breedCooldown;
    /** Quem deu a comida que o deixou querendo par: o merito da cria e dessa pessoa. */
    private String fedBy;
    public String owner;
    /** Fome do predador: 0 = pronto para cacar. */
    public int satiety;
    public double homeX, homeY, homeZ;
    public boolean hasHome;
    /** Pastadas que faltam para a la voltar; 0 = lanuda. */
    public int shorn;
    /** Ticks ate o proximo ovo. */
    public int layIn;
    private int grazing;
    /** Bicho manso a quem o dono pediu para esperar. */
    private boolean stays;
    private int attackCd, skillCd = 60, fleeTicks, idle, feeds, phase, stuckTicks, provoked, searches;
    private Entity fear;
    private double gx, gy, gz;
    private boolean moving;
    private double run = 1;
    private Deque<int[]> path;
    private final SplittableRandom r;

    public Mob(ServerWorld w, EntityType t) {
        super(w, t);
        r = w.rng.split();
        satiety = r.nextInt(1200);
        idle = r.nextInt(60);
        layIn = nextEgg();
        persistent = t.cat == Cat.NPC || t.cat == Cat.CHEFE;
        if (t.monster()) {
            float d = w.server.config.difficulty;
            maxHp = hp = t.hp * (t.cat == Cat.CHEFE ? .7f + .3f * d : .8f + .1f * d);
        }
    }

    public boolean baby() { return growTicks > 0; }
    public boolean angry() { return target != null && alive(); }

    /** Bicho manso machucado e em paz melhora perto do fogo; monstro nunca. */
    public boolean warms() { return type.cat == Cat.ANIMAL && (owner != null || type.temper == Temper.PASSIVO) && alive() && hp < maxHp && target == null && sinceHurt > 100; }

    /** Endurece conforme o perigo do bioma. */
    public void scale(int danger) {
        maxHp = hp = maxHp * (1 + .1f * (danger - 1));
    }

    public void home(double x, double y, double z) {
        homeX = x;
        homeY = y;
        homeZ = z;
        hasHome = true;
    }

    @Override
    public int flags() {
        return super.flags() | (baby() ? F_FILHOTE : 0) | (target != null ? F_BRAVO : 0) | (loveTicks > 0 ? F_AMOR : 0) | (disguised() ? F_DISFARCE : 0) | (owner != null ? F_MANSO : 0) | (shorn > 0 ? F_TOSQUIADA : 0) | (grazing > 0 ? F_PASTANDO : 0);
    }

    private boolean disguised() { return type == EntityType.TOCO_VIVO && target == null; }

    @Override
    public void tick() {
        age++;
        tickEffects();
        if (!alive()) return;
        if (baby() && --growTicks == 0) grown();
        if (loveTicks > 0 && --loveTicks == 0) stateVersion++;
        if (breedCooldown > 0) breedCooldown--;
        if (attackCd > 0) attackCd--;
        if (skillCd > 0) skillCd--;
        if (satiety > 0) satiety--;
        if (provoked > 0) provoked--;
        if (fleeTicks > 0) fleeTicks--;
        if (type == EntityType.GALINHA || type == EntityType.OVELHA) yard();
        boolean had = target != null;
        if ((age + id) % 5 == 0) think();
        if (target != null && (!target.alive() || target.world != world || target instanceof ServerPlayer p && (!p.vulnerable() || p.resting()) || dist2(target) > 40 * 40)) target = null;
        if (had != (target != null)) stateVersion++;
        if (target != null) fight();
        locomote();
        environment();
        if (type.cat == Cat.NPC && hp < maxHp && sinceHurt > 200 && age % 80 == 0) heal(1);
        if (age % 20 == 0) {
            if (r.nextInt(type.cat == Cat.CHEFE ? 8 : 14) == 0) world.track(this, new Packets.Event(id, Fx.E_VOZ));
            despawn();
        }
    }

    // ---- terreiro

    /** De 6 a 12 minutos entre um ovo e outro. */
    private int nextEgg() { return 7200 + r.nextInt(7200); }

    private void yard() {
        if (grazing > 0) {
            moving = false;
            if (fleeTicks > 0) grazing = 1;
            if (--grazing == 0) {
                stateVersion++;
                if (fleeTicks == 0) graze();
            }
        } else if (onGround && !moving && fleeTicks == 0 && loveTicks == 0 && r.nextInt(type == EntityType.GALINHA ? 160 : 400) == 0 && pasture()) {
            grazing = 40;
            stateVersion++;
        }
        if (type != EntityType.GALINHA || baby() || --layIn > 0) return;
        layIn = nextEgg();
        int eggs = 0;
        for (Entity e : world.entities()) if (e instanceof ItemDrop d && !d.removed && d.stack.item().key.equals("ovo") && dist2(d) < 24 * 24) eggs += d.stack.count();
        // o terreiro cheio espera alguem recolher
        if (eggs >= 8) return;
        ItemDrop d = new ItemDrop(world, ItemStack.of("ovo", 1));
        d.pos(x, y, z);
        d.fresh = 1;
        world.spawn(d);
        world.sound("coleta", x, y, z, .5f, .7f);
    }

    private boolean pasture() {
        if (thorn(world.block(MathX.floor(x), MathX.floor(y + .1), MathX.floor(z)))) return false;
        Block b = world.block(MathX.floor(x), MathX.floor(y - .1), MathX.floor(z));
        return b.key.startsWith("grama") || type == EntityType.GALINHA && b.mat == br.vortex.world.Mat.TERRA;
    }

    /** A la volta depois de algumas pastadas. */
    private void graze() {
        if (shorn > 0 && --shorn == 0) stateVersion++;
    }

    /** Tosquia: solta a la, que so volta com pasto. Falso se nao ha o que tosquiar. */
    public boolean shear() {
        if (type != EntityType.OVELHA || !alive() || baby() || shorn > 0) return false;
        shorn = 4;
        persistent = true;
        stateVersion++;
        world.drop(ItemStack.of("la", 2 + r.nextInt(2)), x, y + h * .6, z);
        world.sound("passo_folha", x, y, z, 1, 1.5f);
        return true;
    }

    // ---- decisao

    private void think() {
        if (type.cat == Cat.NPC) {
            thinkNpc();
            return;
        }
        if (owner != null) {
            thinkTame();
            return;
        }
        if (target == null && lastAttacker != null && sinceHurt < 100 && lastAttacker.alive()) {
            if (type.temper == Temper.NEUTRO || type.temper == Temper.PREDADOR || type.temper == Temper.HOSTIL) {
                if (!(lastAttacker instanceof ServerPlayer p) || p.vulnerable()) target = lastAttacker;
                provoked = 600;
            }
        }
        if (type.temper == Temper.PREDADOR && target != null && hp < maxHp * .25f) {
            fear = target;
            fleeTicks = 120;
            target = null;
        }
        if (target instanceof ServerPlayer p && awed(p)) scare(p);
        if (fleeTicks > 0 && fear != null) {
            flee(fear);
            return;
        }
        if (target != null) return;
        if (type.temper == Temper.HOSTIL) {
            if (world.server.config.difficulty > 0) target = seekPlayer(type.cat == Cat.CHEFE ? 28 : (world.night() ? 22 : 16) + (type == EntityType.MARIPOSA_LUME && bright() ? 12 : 0));
            if (target != null) world.track(this, new Packets.Event(id, Fx.E_VOZ));
        } else if (type.temper == Temper.PREDADOR && !baby()) {
            ServerPlayer p = seekPlayer(world.dusk() ? 12 : 8);
            if (p != null && world.server.config.difficulty > 0 && !holdsFood(p) && !awed(p) && r.nextInt(6) == 0) target = p;
            else if (satiety == 0) target = seekPrey();
        }
        if (target != null) return;
        if (type.cat == Cat.ANIMAL) {
            Entity scare = predatorNear();
            if (scare == null && type.temper == Temper.ARISCO) {
                ServerPlayer p = seekPlayer(6);
                if (p != null && !p.sneaking() && !holdsFood(p)) scare = p;
            }
            if (scare != null) {
                fear = scare;
                fleeTicks = 50;
                flee(scare);
                return;
            }
            if (loveTicks > 0 && mate()) return;
            ServerPlayer p = nearest(9);
            if (p != null && holdsFood(p)) {
                if (dist2(p) > 4) go(p.x, p.y, p.z, 1);
                else moving = false;
                idle = 10;
                return;
            }
            if (baby() && follow()) return;
        }
        wander(type.monster() ? 10 : 8);
    }

    private void thinkNpc() {
        if (type == EntityType.NPC_GUARDA && target == null)
            for (int i = 0, n = world.crowd.around(x, z, 14); i < n; i++) if (world.crowd.found[i] instanceof Mob m && m.type.cat == Cat.MONSTRO && m.alive() && dist2(m) < 14 * 14) {
                target = m;
                return;
            }
        if (target != null) return;
        if (type != EntityType.NPC_GUARDA) for (int i = 0, n = world.crowd.around(x, z, 7); i < n; i++)
            if (world.crowd.found[i] instanceof Mob m && m.type.monster() && m.alive() && dist2(m) < 7 * 7) {
                fear = m;
                fleeTicks = 40;
            }
        if (fleeTicks > 0 && fear != null) {
            flee(fear);
            return;
        }
        ServerPlayer p = nearest(4);
        if (p != null) {
            moving = false;
            face(p.x, p.z, 30);
            idle = 20;
            return;
        }
        if (hasHome && dist2(homeX, homeY, homeZ) > (world.night() ? 9 : 100)) go(homeX, homeY, homeZ, .9);
        else wander(world.night() ? 2 : 6);
    }

    private void thinkTame() {
        ServerPlayer p = world.server.player(owner);
        boolean here = p != null && p.world == world && p.alive();
        Living foe = !here || stays ? null : p.lastVictim != null && p.lastVictim.alive() && p.lastVictim != this ? p.lastVictim : p.sinceHurt < 100 ? p.lastAttacker : null;
        // sozinho ou de guarda, so revida
        if (foe == null && sinceHurt < 100) foe = lastAttacker;
        if (foe instanceof Mob m && (owner.equals(m.owner) || m.type.cat == Cat.NPC)) foe = null;
        if (foe instanceof ServerPlayer || baby()) foe = null;
        target = foe != null && foe.alive() && dist2(foe) < 16 * 16 ? foe : null;
        if (target != null || loveTicks > 0 && mate()) return;
        // depois da luta, volta para onde mandaram esperar
        if (stays) {
            if (hasHome && dist2(homeX, homeY, homeZ) > 4) go(homeX, homeY, homeZ, 1);
            else moving = false;
        }
        else if (!here) wander(4);
        else {
            double d = dist2(p);
            // ao lado do dono no ar ou na canoa, o bicho cairia
            // preso num buraco ou do outro lado de um penhasco, dez segundos para tras bastam
            behind = d > 10 * 10 ? behind + 1 : 0;
            if ((d > 30 * 30 || behind > 40) && p.onGround && p.canoe == null) arrive(world, p.x, p.y, p.z);
            else if (d > 16) go(p.x, p.y, p.z, 1.4);
            else wander(3);
        }
    }

    /** Bicho que acompanha esta pessoa e esta perto dela? */
    public boolean trails(ServerPlayer p) { return alive() && !stays && p.name.equals(owner) && dist2(p) < 32 * 32; }

    /** O dono pede, de mao vazia: ficar aqui ou voltar a seguir. */
    public boolean command(ServerPlayer p) {
        if (owner == null || !p.name.equals(owner)) return false;
        stays = !stays;
        moving = false;
        if (stays) home(x, y, z);
        else hasHome = false;
        p.message(type.nome + (stays ? " vai esperar aqui." : " volta a seguir você."), 0x9be08a);
        world.track(this, new Packets.Event(id, Fx.E_VOZ));
        return true;
    }

    private ServerPlayer nearest(double max) {
        ServerPlayer b = null;
        double bd = max * max;
        for (ServerPlayer p : world.players()) {
            double d = dist2(p);
            if (d < bd && p.alive() && !p.spectator()) {
                bd = d;
                b = p;
            }
        }
        return b;
    }

    private ServerPlayer seekPlayer(double max) {
        ServerPlayer p = nearest(max);
        if (p == null || !p.vulnerable() || p.resting()) return null;
        if (p.sneaking() && dist2(p) > max * max / 6) return null;
        return dist2(p) < 9 || canSee(p) ? p : null;
    }

    /** Fera que nao foi provocada respeita tocha na mao e fogueira acesa. */
    private boolean awed(ServerPlayer p) { return type.temper == Temper.PREDADOR && provoked == 0 && (p.torch() || world.byFire(p)); }

    /** Quem esta mais perto leva luz na mao? */
    private boolean bright() {
        ServerPlayer p = nearest(34);
        return p != null && p.handLight() >= 11;
    }

    private Living seekPrey() {
        Living b = null;
        double bd = 20 * 20;
        for (Entity e : world.entities())
            if (e instanceof Mob m && m.alive() && m.owner == null && m.type.preyOf(type)) {
                double d = dist2(m);
                if (d < bd) {
                    bd = d;
                    b = m;
                }
            }
        return b;
    }

    private Entity predatorNear() {
        if (type.temper == Temper.PREDADOR) return null;
        for (int i = 0, n = world.crowd.around(x, z, 9); i < n; i++) if (world.crowd.found[i] instanceof Mob m && m.alive() && m.owner == null && type.preyOf(m.type) && dist2(m) < 81 && m.target != null) return m;
        return null;
    }

    public boolean likes(ItemStack s) {
        if (s != null) for (String f : type.foods) if (f.equals(s.item().key)) return true;
        return false;
    }

    private boolean holdsFood(ServerPlayer p) { return likes(p.inv.held()) || likes(p.inv.offhand()); }

    private boolean canSee(Entity e) { return world.sees(x, eyeY(), z, e.x, e.eyeY(), e.z); }

    private boolean mate() {
        Mob b = null;
        double bd = 100;
        for (int i = 0, n = world.crowd.around(x, z, 10); i < n; i++) if (world.crowd.found[i] instanceof Mob m && m != this && m.type == type && m.loveTicks > 0 && dist2(m) < bd) {
            bd = dist2(m);
            b = m;
        }
        if (b == null) return false;
        if (bd > 2.6) {
            go(b.x, b.y, b.z, 1.1);
            return true;
        }
        Mob c = new Mob(world, type);
        c.makeBaby();
        c.pos((x + b.x) / 2, Math.max(y, b.y), (z + b.z) / 2);
        c.persistent = true;
        c.owner = owner != null ? owner : b.owner;
        world.spawn(c);
        loveTicks = b.loveTicks = 0;
        breedCooldown = b.breedCooldown = 20 * 180;
        stateVersion++;
        b.stateVersion++;
        world.fx(Fx.CORACAO, x, y + h, z, 0);
        for (ServerPlayer p : world.players()) if (p.name.equals(fedBy) || p.name.equals(b.fedBy)) p.bred(type);
        return true;
    }

    public void makeBaby() {
        growTicks = 20 * 300;
        w = type.w * .55f;
        h = type.h * .55f;
    }

    private boolean follow() {
        for (int i = 0, n = world.crowd.around(x, z, 12); i < n; i++) if (world.crowd.found[i] instanceof Mob m && m.type == type && !m.baby() && dist2(m) < 144) {
            if (dist2(m) > 9) go(m.x, m.y, m.z, 1.2);
            else return false;
            return true;
        }
        return false;
    }

    private void flee(Entity from) {
        double dx = x - from.x, dz = z - from.z, d = Math.max(.1, Math.hypot(dx, dz));
        double a = (r.nextDouble() - .5) * 1.2, c = Math.cos(a), s = Math.sin(a);
        go(x + (dx * c - dz * s) / d * 8, type.move == Move.VOO ? y + 3 : y, z + (dx * s + dz * c) / d * 8, 1.55);
        idle = 0;
    }

    private void wander(int radius) {
        if (disguised()) {
            moving = false;
            return;
        }
        if (moving) return;
        if (pricked()) return;
        idle -= 5;
        if (idle > 0) return;
        idle = 40 + r.nextInt(140);
        if (inWater && type.move == Move.CHAO && !(hasHome && owner == null) && ashore()) return;
        // longe demais, nenhum passo sorteado cairia perto de casa: volta direto
        if (hasHome && owner == null && Math.hypot(x - homeX, z - homeZ) > 14) {
            go(homeX, homeY, homeZ, .9);
            return;
        }
        for (int t = 0; t < 6; t++) {
            // num tanque pequeno quase todo sorteio largo cairia na parede: a cada tentativa, mais perto
            int span = type.move == Move.NADO ? Math.max(2, radius * (6 - t) / 6) : radius;
            double nx = x + r.nextInt(span * 2 + 1) - span, nz = z + r.nextInt(span * 2 + 1) - span, ny = y;
            if (hasHome && Math.hypot(nx - homeX, nz - homeZ) > 14) continue;
            int ix = MathX.floor(nx), iz = MathX.floor(nz);
            if (!world.loaded(ix, iz)) continue;
            if (type.move == Move.VOO) {
                int g = world.top(ix, iz);
                ny = MathX.clamp(y + r.nextInt(7) - 3, 2, Math.max(g + 9, 6));
            } else if (type.move == Move.NADO) {
                ny = y + r.nextInt(5) - 2;
                if (world.block(ix, MathX.floor(ny), iz) != Blocks.AGUA) continue;
            } else {
                Block f = world.block(ix, MathX.floor(y), iz);
                if (f == Blocks.LAVA || f == Blocks.AGUA && type.move != Move.ANFIBIO) continue;
            }
            go(nx, ny, nz, type.monster() ? .7 : .75);
            return;
        }
    }

    /** Parado em cima de espinho: sai para a celula livre ao lado, em vez de sangrar ate a hora do proximo passeio. */
    private boolean pricked() {
        int bx = MathX.floor(x), by = MathX.floor(y + .1), bz = MathX.floor(z);
        if (!thorn(world.block(bx, by, bz))) return false;
        // quase sempre o lado mais perto: sortear outro lado a cada vez nao tirava ninguem dali.
        // de vez em quando, outro: um canto de degrau pode barrar justo o mais perto
        boolean other = r.nextInt(4) == 0;
        double near = 1e9, tx = 0, ty = 0, tz = 0;
        for (int k = 0; k < 9; k++) {
            int nx = bx + k % 3 - 1, nz = bz + k / 3 - 1;
            double d = Math.hypot(nx + .5 - x, nz + .5 - z) + (other ? r.nextDouble() * 2 : 0);
            if (k == 4 || d >= near) continue;
            for (int dy = 1; dy >= -1; dy--)
                if (Pathfinder.walkable(world, nx, by + dy, nz, (int) Math.ceil(h))) {
                    near = d;
                    tx = nx + .5;
                    ty = by + dy;
                    tz = nz + .5;
                    break;
                }
        }
        if (near > 1e8) return false;
        go(tx, ty, tz, 1);
        return true;
    }

    /** Espinho ou brasa que fere esta criatura; monstro nao sente. */
    private boolean thorn(Block b) { return b.contact > 0 && b != Blocks.LAVA && !type.monster(); }

    /** Bicho de terra na agua nada para a terra mais perto, em vez de boiar ao acaso. */
    private boolean ashore() {
        int turn = r.nextInt(16);
        for (int d = 2; d <= 42; d += 4)
            for (int a = 0; a < 16; a++) {
                double t = (a + turn) * Math.PI / 8, nx = x + Math.cos(t) * d, nz = z + Math.sin(t) * d;
                int ix = MathX.floor(nx), iz = MathX.floor(nz);
                if (!world.loaded(ix, iz) || world.ground(ix, iz) < 0) continue;
                go(nx, y, nz, 1);
                return true;
            }
        return false;
    }

    private void go(double tx, double ty, double tz, double speed) {
        gx = tx;
        gy = ty;
        gz = tz;
        run = speed;
        moving = true;
        searches = 0;
        nearest = Double.MAX_VALUE;
    }

    /** Ha quantas decisoes o bicho manso esta longe do dono. */
    private int behind;

    /** Quando pode procurar de novo a volta de um perigo. */
    private int detour;

    /** O mais perto que ja chegou do destino, e quando. */
    private double nearest;
    private int nearestAge;

    /** Nadando ou voando nao ha caminho calculado: dois segundos sem chegar mais perto (teto, tona, parede) e melhor escolher outro destino. */
    private boolean gaining(double d) {
        if (d < nearest - .1) {
            nearest = d;
            nearestAge = age;
        }
        return age - nearestAge < 40;
    }

    // ---- combate

    private float damageOut() {
        float d = type.damage * (baby() ? .4f : 1);
        if (effects.containsKey(Effect.FRAQUEZA)) d *= .6f;
        if (type.monster()) d *= .55f + .25f * world.server.config.difficulty;
        return d * (phase > 0 ? 1.15f + phase * .1f : 1);
    }

    /** Quem foi olhado por ultimo na briga, e se dava para ver. */
    private Living watched;
    private boolean sight;

    private void fight() {
        Living t = target;
        double d = Math.sqrt(dist2(t)), reach = (w + t.w) / 2 + (type.cat == Cat.CHEFE ? 1.7 : .95);
        // a conta e cara e so se refaz de 4 em 4 ciclos; nos outros vale a ultima, nao um palpite
        if (watched != t || (age + id) % 4 == 0) {
            watched = t;
            sight = canSee(t);
        }
        boolean see = sight;
        face(t.x, t.z, 25);
        // o Vulto recua da luz na mao, ate perder a paciencia; na Lua de Brasa ninguem do escuro tem medo
        if (type == EntityType.VULTO && world.server.event != WorldEvent.LUA_BRASA && t instanceof ServerPlayer p && p.handLight() >= 11 && provoked == 0 && d < 9) {
            if (d < 6) flee(t);
            else moving = false;
            if (r.nextInt(300) == 0) provoked = 300;
            return;
        }
        double keep = switch (type) {
            case BRASINO, ESPINHACO -> 7;
            case MAE_BREU -> 8;
            default -> 0;
        };
        // de cima de um poste ou galho ninguem vence o Guardiao sem risco: ele recua e la em cima chegam os espinhos do buriti
        boolean perched = type == EntityType.GUARDIAO_BURITI && t.y - y > 2.6 && d < 24;
        if (perched && see && skillCd == 0) ranged(t, d);
        if (perched && (see || Math.hypot(t.x - x, t.z - z) < 6)) {
            if (Math.hypot(t.x - x, t.z - z) < 6) flee(t);
            else moving = false;
        } else if (keep > 0 && see && d < keep + 5 && d > 2.2) {
            if (d < keep - 2) flee(t);
            else moving = false;
            if (skillCd == 0) ranged(t, d);
        } else if (type.move == Move.VOO && moving && age < detour) {
            // desviando de uma parede: segue para o ponto escolhido em sidestep
        } else if (d > reach * .75) go(t.x, type.move == Move.VOO ? t.y + t.h * .5 : t.y, t.z, type.temper == Temper.PREDADOR ? 1.5 : 1.25);
        else moving = false;
        boolean cat = type == EntityType.ONCA || type == EntityType.PANTERA;
        if (cat && onGround && d > 2.5 && d < 5.5 && skillCd == 0 && see) {
            double k = .55 / d;
            vx = (t.x - x) * k;
            vz = (t.z - z) * k;
            vy = .38;
            skillCd = 70;
            world.track(this, new Packets.Event(id, Fx.E_FURIA));
        }
        if (type.cat == Cat.CHEFE) boss(t, d);
        if (d < reach && attackCd == 0 && Math.abs(t.y - y) < h + 1 && see && (type.cat == Cat.CHEFE || !(t instanceof ServerPlayer p) || p.opening())) {
            attackCd = type.cat == Cat.CHEFE ? 26 : 20;
            world.track(this, new Packets.Event(id, Fx.E_ATAQUE));
            boolean hit = t.hurt(DamageType.CORPO, damageOut(), this, type.cat == Cat.CHEFE ? .75 : .42);
            if (hit) inflict(t);
            if (!t.alive() && type.temper == Temper.PREDADOR) {
                satiety = 20 * 120;
                heal(8);
                target = null;
            }
        }
    }

    private void inflict(Living t) {
        switch (type) {
            case ESPINHACO -> t.effect(Effect.VENENO, 80, 1);
            case LAMACENTO -> t.effect(Effect.LENTIDAO, 70, 1);
            case MARIPOSA_LUME -> t.effect(Effect.FRAQUEZA, 120, 1);
            case PEIXE_BREU -> t.effect(Effect.LENTIDAO, 40, 1);
            case BRASINO, CARCARA_CINZA, SENHOR_BRASEIRO -> t.effect(Effect.FOGO, 80, 1);
            case FORNALHEIRO -> t.effect(Effect.FOGO, 60, 2);
            case ALMA_PENADA -> t.effect(Effect.FRAQUEZA, 160, 1);
            case MAE_BREU -> t.effect(Effect.VENENO, 120, 1);
            default -> { }
        }
    }

    private void ranged(Living t, double d) {
        EntityType k = type == EntityType.ESPINHACO || type == EntityType.GUARDIAO_BURITI ? EntityType.ESPINHO : type == EntityType.MAE_BREU ? EntityType.LUME : EntityType.BRASA;
        shot(k, t, d, 0, damageOut() * .85f);
        skillCd = type == EntityType.MAE_BREU ? 28 - phase * 5 : 45;
        world.track(this, new Packets.Event(id, Fx.E_ATAQUE));
        world.sound(k == EntityType.ESPINHO ? "arco" : "magia", x, y + h, z, 1, .8f);
    }

    private void shot(EntityType k, Living t, double d, double side, float dmg) {
        Projectile p = new Projectile(world, k, this, dmg);
        p.pos(x, eyeY(), z);
        double speed = k == EntityType.ESPINHO ? .95 : .62, lead = d / speed * .35;
        double dx = t.x + t.strideX() * lead - x, dz = t.z + t.strideZ() * lead - z, dy = t.y + t.h * .55 - eyeY() + Projectile.weight(k) * d * d / (2 * speed * speed);
        double c = Math.cos(side), s = Math.sin(side);
        p.shoot(dx * c - dz * s, dy, dx * s + dz * c, speed, .04);
        world.spawn(p);
    }

    /** Furia do chefe pela vida que resta. */
    private int fury() { return hp < maxHp * .33f ? 2 : hp < maxHp * .66f ? 1 : 0; }

    private void boss(Living t, double d) {
        int ph = fury();
        if (ph > phase) {
            phase = ph;
            world.track(this, new Packets.Event(id, Fx.E_FURIA));
            world.fx(Fx.ONDA, x, y, z, type.ordinal());
            EntityType minion = type == EntityType.GUARDIAO_BURITI ? EntityType.TOCO_VIVO : type == EntityType.MAE_BREU ? EntityType.VULTO : EntityType.BRASINO;
            for (int i = 0; i < 2 + ph; i++) {
                Mob m = new Mob(world, minion);
                // em salao apertado, nenhum ajudante nasce dentro da parede
                double a = r.nextDouble() * 6.28, far = 3;
                do m.pos(x + Math.cos(a) * far, y + .5, z + Math.sin(a) * far);
                while (m.collides(world) && (far -= .5) >= 0);
                m.target = t;
                m.provoked = 2000;
                world.spawn(m);
            }
        }
        if (skillCd > 0) return;
        if (type == EntityType.GUARDIAO_BURITI && d < 9 && onGround) {
            wave(6.5, damageOut() * .7f);
            skillCd = 110 - phase * 20;
        } else if (type == EntityType.SENHOR_BRASEIRO) {
            if (d < 6 && onGround) wave(7.5, damageOut() * .7f);
            else {
                int n = 1 + phase;
                for (int i = -n; i <= n; i++) shot(EntityType.BRASA, t, d, i * .2, damageOut() * .55f);
                world.sound("magia", x, y + h, z, 1.4f, .6f);
            }
            skillCd = 75 - phase * 15;
        }
    }

    /** Onda de choque: pular ou se afastar evita o dano. */
    private void wave(double radius, float dmg) {
        world.fx(Fx.ONDA, x, y, z, type.ordinal());
        world.track(this, new Packets.Event(id, Fx.E_ATAQUE));
        for (Entity e : world.entities())
            if (e instanceof Living l && l != this && l.alive() && !(l instanceof Mob m && m.type.monster()) && dist2(l) < radius * radius && Math.abs(l.y - y) < 1.2) l.hurt(DamageType.CORPO, dmg, this, .9);
    }

    @Override
    protected float resist(DamageType t) {
        return switch (type) {
            case LAMACENTO -> t == DamageType.CORPO ? .75f : t == DamageType.FOGO ? 1.6f : 1;
            case CASCA_OCA -> t == DamageType.FLECHA ? .4f : 1;
            case FORNALHEIRO -> t == DamageType.CORPO ? .75f : t == DamageType.MAGIA ? 1.4f : 1;
            case ALMA_PENADA -> t == DamageType.FLECHA ? .5f : t == DamageType.MAGIA ? 1.6f : 1;
            case TOCO_VIVO, GUARDIAO_BURITI -> t == DamageType.FOGO ? 2 : t == DamageType.FLECHA ? .7f : 1;
            default -> 1;
        };
    }

    @Override
    protected void onHurt(DamageType t, Entity src) {
        // a picada nao para quem ja esta saindo do espinho
        if (t != DamageType.ESPINHO) moving = false;
        idle = 0;
        provoked = 400;
        if (src != null && (type.temper == Temper.PASSIVO || type.temper == Temper.ARISCO)) {
            fear = src;
            fleeTicks = 100;
        }
        // porcos e vacas da mesma manada tambem correm
        if (src != null && type.cat == Cat.ANIMAL)
            for (Entity e : world.entities()) if (e instanceof Mob m && m != this && m.type == type && dist2(m) < 64 && m.type.temper != Temper.PREDADOR) {
                m.fear = src;
                m.fleeTicks = 60;
            }
    }

    @Override
    protected void die(DamageType t, Entity src) {
        dead = true;
        removed = true;
        world.server.died(this);
        if (type.cat == Cat.NPC && hasHome) world.vacate(this);
        // empurrado para a lava, o fogo ou o abismo, o merito e de quem bateu por ultimo
        Entity by = src == null && lastAttacker != null && age - struckAt < 600 ? lastAttacker : src;
        ServerPlayer killer = by instanceof ServerPlayer p ? p : by instanceof Mob m && m.owner != null ? world.server.player(m.owner) : null;
        if (!baby() && (killer != null || src == null || type.cat == Cat.CHEFE)) {
            for (ItemStack s : Loot.roll(type.key, r)) {
                if (shorn > 0 && s.item().key.equals("la")) continue;
                if (effects.containsKey(Effect.FOGO)) s = cooked(s);
                world.drop(s, x, y + h / 2, z);
            }
        }
        if (killer != null) killer.killed(this);
        world.server.bossDown(this, killer);
    }

    private static ItemStack cooked(ItemStack s) {
        String k = s.item().key;
        Item c = Items.find(k + "_assada");
        if (c == null && k.startsWith("carne_")) c = Items.find(k.substring(6) + "_assada");
        return c == null ? s : new ItemStack(c, s.count());
    }

    /** Adulto sao, ja alimentado e com a la inteira: a comida nao mudaria nada. */
    public boolean sated(ItemStack s) {
        if (!likes(s) || type.cat != Cat.ANIMAL || baby() || hp < maxHp || shorn > 0) return false;
        return (type.temper != Temper.PREDADOR || type == EntityType.JACARE || owner != null) && (loveTicks > 0 || breedCooldown > 0);
    }

    /** Alimentar cura, acasala e, com insistencia, amansa predadores. */
    public boolean feed(ServerPlayer p, ItemStack s) {
        if (!likes(s) || type.cat != Cat.ANIMAL) return false;
        persistent = true;
        world.sound("comer", x, y, z, .7f, 1.2f);
        if (hp < maxHp) heal(6);
        if (type.temper == Temper.PREDADOR && type != EntityType.JACARE && owner == null) {
            satiety = 20 * 120;
            target = null;
            lastAttacker = null;
            if (++feeds >= 3) {
                owner = p.name;
                // a casa agora e com o dono
                hasHome = false;
                world.fx(Fx.CORACAO, x, y + h, z, 0);
                p.message(type.nome + " agora anda com você. De mão vazia, peça para esperar ou seguir.", 0x9be08a);
                stateVersion++;
            }
            return true;
        }
        graze();
        if (baby()) growTicks = Math.max(1, growTicks - 1200);
        else if (breedCooldown == 0) {
            loveTicks = 600;
            fedBy = p.name;
            world.fx(Fx.CORACAO, x, y + h, z, 0);
        }
        stateVersion++;
        return true;
    }

    public void scare(Entity from) {
        fear = from;
        fleeTicks = 120;
        target = null;
    }

    public void call(ServerPlayer p) {
        if (type == EntityType.VACA || type == EntityType.PORCO || type == EntityType.OVELHA) go(p.x, p.y, p.z, 1.3);
    }

    // ---- movimento

    private void face(double tx, double tz, float max) {
        float want = (float) Math.toDegrees(Math.atan2(-(tx - x), tz - z));
        yaw = MathX.wrap(yaw + MathX.clamp(MathX.wrap(want - yaw), -max, max));
    }

    /** A folha da porta aberta ocupa parte do vao: sem isto, vaca e onca nao passam por porta nenhuma. */
    @Override
    protected float[][] solid(BlockView v, int bx, int by, int bz) {
        if (v.block(bx, by, bz) == Blocks.CERCA) return PEN[shuts(v, bx, by, bz - 1, 1) | shuts(v, bx, by, bz + 1, 2) | shuts(v, bx - 1, by, bz, 4) | shuts(v, bx + 1, by, bz, 8)];
        float[][] c = super.solid(v, bx, by, bz);
        return c.length == 1 && c != Block.FULL && v.block(bx, by, bz) == Blocks.PORTA && (Blocks.meta(v.get(bx, by, bz)) & 4) != 0 ? Block.NONE : c;
    }

    /** O vao entre a cerca e a porta, ou qualquer coisa firme ao lado, tambem fica fechado. */
    private static int shuts(BlockView v, int x, int y, int z, int side) {
        Block b = v.block(x, y, z);
        return !b.solid ? 0 : b == Blocks.PORTA ? side * 17 : side;
    }

    private void locomote() {
        double sp = type.speed * run * (baby() ? 1.1 : 1) * (effects.containsKey(Effect.LENTIDAO) ? .5 : 1) * (phase > 0 ? 1.15 : 1);
        switch (type.move) {
            case VOO -> fly(sp);
            case NADO -> swim(sp);
            case ANFIBIO -> {
                if (inWater) swim(sp * 1.3);
                else walk(sp);
            }
            default -> walk(sp);
        }
        if (type == EntityType.GALINHA) resetFall();
        else if (type.move != Move.VOO && type.move != Move.NADO) trackFall();
        separate();
    }

    private void walk(double sp) {
        if (moving) {
            double tx = gx, tz = gz;
            if (path != null) {
                int[] n = path.peek();
                if (n == null) path = null;
                else {
                    tx = n[0] + Pathfinder.middle(this);
                    tz = n[2] + Pathfinder.middle(this);
                    if (Math.hypot(tx - x, tz - z) < .45) path.poll();
                }
            }
            double dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
            if (d < .4 && path == null) moving = false;
            else if (d > 1e-3) {
                if (target == null || path != null) face(tx, tz, 18);
                double ux = dx / d, uz = dz / d;
                boolean bad = onGround && path == null && (prickle(ux, uz) || danger(ux, uz));
                // espinho, lava ou buraco entre ele e o dono ou a presa: da a volta; sem volta possivel, para.
                // quem persegue pergunta de segundo em segundo: com o alvo numa ilha, a busca inteira se repetiria a cada ciclo
                if (bad && (target != null ? age >= detour : owner != null || prickle(ux, uz))) {
                    path = Pathfinder.find(world, this, gx, gy, gz, target != null ? 350 : 120);
                    if (target != null) detour = age + 20;
                }
                if (bad && path == null) {
                    moving = false;
                    path = null;
                    vx *= .3;
                    vz *= .3;
                } else {
                    vx += (ux * sp - vx) * .35;
                    vz += (uz * sp - vz) * .35;
                }
            }
            if (hitWall) {
                // sobe 1,1 bloco: com menos que isto um degrau inteiro prende a criatura
                if (onGround && !fenced()) vy = .48;
                stuckTicks++;
                // destino dentro de uma arvore: o caminho para ao lado e a batida recomecaria sem fim
                if (stuckTicks > 12 && path == null && target == null && ++searches > 2) {
                    moving = false;
                    stuckTicks = 0;
                } else if (stuckTicks > 12 && path == null) {
                    path = Pathfinder.find(world, this, gx, gy, gz, target != null ? 350 : 120);
                    stuckTicks = 0;
                    if (path == null && target == null) moving = false;
                } else if (stuckTicks > 40) {
                    path = null;
                    moving = false;
                    stuckTicks = 0;
                }
            } else if (stuckTicks > 0) stuckTicks--;
        } else {
            vx *= .6;
            vz *= .6;
        }
        if ((inWater || inLava) && type.move != Move.ANFIBIO) vy = Math.min(vy + .075, .14);
        // empurrao para sair pela margem: sem ele, quem caisse no poco da praca nao saia mais
        if (inWater && hitWall && moving && !fenced()) vy = .5;
        double kx = vx, kz = vz;
        // galinha bate as asas e desce devagar
        if (type == EntityType.GALINHA && !onGround) vy = Math.max(vy, -.06);
        physics(.08, 1);
        if (hitWall && moving && !onGround && vy > -.3) ledge(kx, kz);
        // physics amortece; aqui a velocidade horizontal e controlada pela propria criatura
        if (!hitWall) {
            vx = kx * .92;
            vz = kz * .92;
        }
    }

    /** Degrau sob teto baixo: o pulo passa do degrau e a cabeca bate; aqui os pes pousam nele se o corpo couber. */
    private void ledge(double ux, double uz) {
        double ox = x, oy = y, oz = z, step = Math.floor(y), k = Math.max(1e-6, Math.hypot(ux, uz));
        if (y - step > .2) return;
        for (int way = 0; way < 3; way++) {
            pos(ox + (way == 2 ? 0 : ux / k * .1), step + 1e-3, oz + (way == 1 ? 0 : uz / k * .1));
            if ((x != ox || z != oz) && !collides(world) && !overPen()) {
                vy = 0;
                return;
            }
        }
        pos(ox, oy, oz);
    }

    /** A cerca passa meio bloco do proprio lugar: em cima dela nao e degrau. */
    private boolean overPen() {
        int by = MathX.floor(y) - 1;
        for (int bz = MathX.floor(z - w / 2); bz <= MathX.floor(z + w / 2); bz++)
            for (int bx = MathX.floor(x - w / 2); bx <= MathX.floor(x + w / 2); bx++) if (world.block(bx, by, bz) == Blocks.CERCA) return true;
        return false;
    }

    /** Afasta-se ate meio bloco do lugar em que esta para nao ficar dentro de nada; false se nao couber. */
    private boolean squeeze(ServerWorld v) {
        double ox = x, oz = z;
        for (int r = 0; r <= 6; r++)
            for (int dx = -r; dx <= r; dx++)
                for (int dz = -r; dz <= r; dz++) {
                    if (Math.max(Math.abs(dx), Math.abs(dz)) != r) continue;
                    pos(ox + dx * .08, y, oz + dz * .08);
                    if (!collides(v)) return true;
                }
        pos(ox, y, oz);
        return false;
    }

    /** Chega junto do dono, que pode estar encostado numa parede e ser mais estreito. */
    public void arrive(ServerWorld v, double nx, double ny, double nz) {
        pos(nx, ny, nz);
        squeeze(v);
        resetFall();
        vx = vy = vz = 0;
        path = null;
        moving = false;
        behind = 0;
    }

    /** Fica adulto onde couber: crescer encostado na cerca o deixaria metido nela, livre para sair pelo outro lado. */
    private void grown() {
        // no meio do pulo a cerca esta abaixo dele e nao contaria
        if (!onGround && !inWater && type.move != Move.VOO) {
            growTicks = 1;
            return;
        }
        float w0 = w, h0 = h;
        w = type.w;
        h = type.h;
        if (squeeze(world)) {
            stateVersion++;
            return;
        }
        // sem espaco: espera mais um pouco
        w = w0;
        h = h0;
        growTicks = 40;
    }

    /** Para bicho, a cerca fecha do chao a um bloco e meio: nem o filhote pula, nem o sapo passa por baixo da ripa. */
    private static final float[][][] PEN = new float[256][][];

    static {
        for (int c = 0; c < 256; c++) {
            java.util.List<float[]> l = new java.util.ArrayList<>();
            l.add(new float[]{.38f, 0, .38f, .62f, 1.5f, .62f});
            if ((c & 1) != 0) l.add(new float[]{.44f, 0, 0, .56f, 1.5f, .38f});
            if ((c & 2) != 0) l.add(new float[]{.44f, 0, .62f, .56f, 1.5f, 1});
            if ((c & 4) != 0) l.add(new float[]{0, 0, .44f, .38f, 1.5f, .56f});
            if ((c & 8) != 0) l.add(new float[]{.62f, 0, .44f, 1, 1.5f, .56f});
            // a folha da porta fica num canto do bloco dela: junto a ela, fecha de ponta a ponta
            if ((c & 16) != 0) l.add(new float[]{0, 0, 0, 1, 1.5f, .1f});
            if ((c & 32) != 0) l.add(new float[]{0, 0, .9f, 1, 1.5f, 1});
            if ((c & 64) != 0) l.add(new float[]{0, 0, 0, .1f, 1.5f, 1});
            if ((c & 128) != 0) l.add(new float[]{.9f, 0, 0, 1, 1.5f, 1});
            PEN[c] = l.toArray(new float[0][]);
        }
    }

    /** Cerca encostada no lado para onde vai: bicho nenhum pula, senao curral nao serviria. */
    private boolean fenced() {
        double r = w / 2 + .12, dx = Math.signum(gx - x), dz = Math.signum(gz - z);
        int by = MathX.floor(y + .1);
        for (int bz = MathX.floor(z - r); bz <= MathX.floor(z + r); bz++)
            for (int bx = MathX.floor(x - r); bx <= MathX.floor(x + r); bx++)
                if (world.block(bx, by, bz) == Blocks.CERCA && ((bx + .5 - x) * dx > 0 || (bz + .5 - z) * dz > 0)) return true;
        return false;
    }

    /** Espinho entre a criatura e a distancia que ela enxerga, mesmo encostado ou num degrau acima ou abaixo. */
    private boolean prickle(double ux, double uz) {
        int cx = MathX.floor(x), cz = MathX.floor(z), by = MathX.floor(y + .1);
        for (double d = .2; d < w / 2 + .6; d += .2) {
            int px = MathX.floor(x + ux * d), pz = MathX.floor(z + uz * d);
            if (px == cx && pz == cz) continue;
            for (int dy = -1; dy <= 1; dy++) if (thorn(world.block(px, by + dy, pz))) return true;
        }
        return false;
    }

    /** Ha lava, espinho ou abismo logo a frente? */
    private boolean danger(double ux, double uz) {
        int nx = MathX.floor(x + ux * (w / 2 + .6)), nz = MathX.floor(z + uz * (w / 2 + .6)), by = MathX.floor(y + .1);
        Block at = world.block(nx, by, nz);
        // o espinho em que ele ja esta nao e motivo para ficar
        boolean here = nx == MathX.floor(x) && nz == MathX.floor(z);
        if (at == Blocks.LAVA && !type.fireproof() || at.contact > 0 && at != Blocks.LAVA && !here) return true;
        int drop = type.fireproof() ? 6 : target != null ? 5 : 3;
        for (int i = 0; i <= drop; i++) {
            Block b = world.block(nx, by - i, nz);
            if (b == Blocks.LAVA && !type.fireproof()) return true;
            if (b.solid || b == Blocks.AGUA) return false;
        }
        return true;
    }

    private void fly(double sp) {
        if (moving) {
            double dx = gx - x, dy = gy - y, dz = gz - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (d < .7 || !gaining(d)) moving = false;
            else {
                face(gx, gz, 14);
                vx += (dx / d * sp - vx) * .12;
                vy += (dy / d * sp - vy) * .12;
                vz += (dz / d * sp - vz) * .12;
            }
            if (hitWall) vy = Math.max(vy, .16);
            // perseguindo e batendo na mesma parede ou copa: tenta por outro lado
            if (!hitWall && Math.abs(vx) + Math.abs(vz) > .03) stuckTicks = age % 4 == 0 ? Math.max(0, stuckTicks - 1) : stuckTicks;
            else if (target != null && ++stuckTicks > 15) {
                stuckTicks = 0;
                sidestep();
            }
        } else {
            vx *= .88;
            vz *= .88;
            vy = vy * .85 + Math.sin(age * .13 + id) * .006;
        }
        sense(world);
        if (inWater || inLava) vy += .06;
        move(world, vx, vy, vz);
        if (onGround && !moving && type.cat != Cat.ANIMAL) vy = .1;
        pitch = 0;
    }

    /** Voador barrado: um ponto livre por perto, de preferencia um de onde se veja o alvo. */
    private void sidestep() {
        for (int t = 0; t < 64; t++) {
            double nx = x + (r.nextDouble() - .5) * 20, ny = y + (r.nextDouble() - .5) * 8, nz = z + (r.nextDouble() - .5) * 20;
            if (!world.sees(x, eyeY(), z, nx, ny, nz)) continue;
            go(nx, ny, nz, run);
            detour = age + 80;
            if (world.sees(nx, ny, nz, target.x, target.eyeY(), target.z)) return;
        }
    }

    private void swim(double sp) {
        sense(world);
        if (!inWater) {
            // fora d'agua: debate-se e perde vida
            if (onGround && type.move == Move.NADO) {
                vx = (r.nextDouble() - .5) * .3;
                vz = (r.nextDouble() - .5) * .3;
                vy = .22;
                if (age % 30 == 0) hurt(DamageType.AFOGAMENTO, 1, null, 0);
            }
            vy -= .06;
            move(world, vx, vy, vz);
            return;
        }
        if (moving) {
            double dx = gx - x, dy = gy - y, dz = gz - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (d < .6 || !gaining(d)) moving = false;
            else {
                face(gx, gz, 14);
                vx += (dx / d * sp - vx) * .16;
                vy += (dy / d * sp - vy) * .16;
                vz += (dz / d * sp - vz) * .16;
            }
            if (hitWall) {
                if (type.move == Move.ANFIBIO) vy = .3;
                else moving = false;
            }
        } else {
            vx *= .9;
            vy *= .85;
            vz *= .9;
        }
        if (type.move == Move.NADO && world.block(MathX.floor(x), MathX.floor(y + h + .25 + Math.max(0, vy)), MathX.floor(z)) != Blocks.AGUA) vy = Math.min(vy, -.01);
        move(world, vx, vy, vz);
    }

    private void separate() {
        if ((age + id) % 3 != 0) return;
        for (int i = 0, n = world.crowd.around(x, z, 2); i < n; i++)
            if (world.crowd.found[i] instanceof Living l && l != this && l.alive() && Math.abs(l.x - x) < 2 && Math.abs(l.z - z) < 2 && overlaps(l, -.05)) {
                double dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz);
                if (d < 1e-3) dx = d = .01;
                vx += dx / d * .035;
                vz += dz / d * .035;
            }
    }

    private void environment() {
        if (inLava && age % 10 == 0) hurt(DamageType.LAVA, 4, null, 0);
        if (type == EntityType.VULTO && age % 20 == 0 && world.dim == 0 && !world.night() && world.skyLight(MathX.floor(x), MathX.floor(y + 1), MathX.floor(z)) >= 13) {
            world.fx(Fx.FUMACA, x, y + 1, z, 0);
            hurt(DamageType.CALOR, 3, null, 0);
        }
        if (age % 10 == 0) {
            Block b = world.block(MathX.floor(x), MathX.floor(y + .1), MathX.floor(z));
            if (thorn(b)) hurt(DamageType.ESPINHO, b.contact, null, 0);
        }
    }

    /** Monstro comum some em fumaca; chefe, bicho manso e morador de construcao ficam. */
    public boolean disband() {
        if (persistent || owner != null || !type.monster() || type.cat == Cat.CHEFE) return false;
        world.fx(Fx.FUMACA, x, y + h / 2, z, 0);
        return removed = true;
    }

    private void despawn() {
        if (persistent || owner != null) return;
        // no modo tranquilo os monstros que ja existiam se desfazem
        if (world.server.config.difficulty == 0 && disband()) return;
        double bd = 1e18;
        for (ServerPlayer p : world.players()) bd = Math.min(bd, dist2(p));
        if (bd > 96 * 96) removed = true;
        else if (type.monster() && bd > 34 * 34 && r.nextInt(30) == 0) removed = true;
        else if (type.monster() && world.dim == 0 && !world.night() && bd > 18 * 18 && target == null && world.skyLight(MathX.floor(x), MathX.floor(y + 1), MathX.floor(z)) > 12 && r.nextInt(12) == 0) {
            world.fx(Fx.FUMACA, x, y + h / 2, z, 0);
            removed = true;
        }
    }

    @Override
    public Tag save() {
        Tag t = super.save().put("max", maxHp).put("cresce", growTicks).put("cio", breedCooldown).put("dono", owner);
        if (loveTicks > 0) t.put("quer", loveTicks).put("quemDeu", fedBy);
        if (stays) t.put("fica", true);
        if (owner == null && feeds > 0) t.put("comidas", feeds);
        if (shorn > 0) t.put("tosquiada", shorn);
        if (type == EntityType.GALINHA) t.put("ovo", layIn);
        if (hasHome) t.put("hx", homeX).put("hy", homeY).put("hz", homeZ);
        return t;
    }

    @Override
    public void load(Tag t) {
        float top = t.f("max", maxHp);
        if (top > 0) maxHp = top;
        super.load(t);
        if (t.i("cresce", 0) > 0) {
            makeBaby();
            growTicks = t.i("cresce", 0);
        }
        breedCooldown = t.i("cio", 0);
        loveTicks = MathX.clamp(t.i("quer", 0), 0, 600);
        fedBy = t.s("quemDeu", null);
        shorn = type == EntityType.OVELHA ? MathX.clamp(t.i("tosquiada", 0), 0, 4) : 0;
        layIn = MathX.clamp(t.i("ovo", layIn), 1, 14400);
        owner = t.s("dono", null);
        stays = t.b("fica", false);
        feeds = t.i("comidas", 0);
        // reabrir o mundo no meio da luta nao chama os ajudantes outra vez
        if (type.cat == Cat.CHEFE) phase = fury();
        if (t.has("hx")) home(t.d("hx", x), t.d("hy", y), t.d("hz", z));
        persistent = true;
    }

    /** Usado pelos testes para acelerar decisoes. */
    public void hungry() { satiety = 0; }
    public boolean fleeing() { return fleeTicks > 0; }
}
