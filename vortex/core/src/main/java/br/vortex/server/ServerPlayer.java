package br.vortex.server;

import br.vortex.combat.DamageType;
import br.vortex.combat.Effect;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.Living;
import br.vortex.entity.Mob;
import br.vortex.item.Container;
import br.vortex.item.Inventory;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Connection;
import br.vortex.net.Fx;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Errand;
import br.vortex.rpg.Look;
import br.vortex.rpg.Quest;
import br.vortex.rpg.Skill;
import br.vortex.rpg.Stat;
import br.vortex.save.Tag;
import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Estado completo de um jogador. Toda regra de sobrevivencia e progressao e decidida aqui, no servidor. */
public final class ServerPlayer extends Living {
    public final String name;
    public Connection conn;
    final GameServer server;
    public final Inventory inv = new Inventory();
    public ItemStack cursor;
    public GameMode mode = GameMode.SOBREVIVENCIA;
    public boolean op, invDirty = true;
    /** Abriu o mundo neste computador: ninguem o expulsa, bane ou rebaixa. */
    public boolean local;
    int view = 8;
    final Set<Long> sent = new HashSet<>();
    final Map<Integer, Integer> known = new HashMap<>();

    public float food = 20, water = 20, stamina = 100, temp = 50, breath = 300;
    private float exhaustion, thirstAcc;
    public int xp, level = 1, points;
    public final int[] skills = new int[Skill.values().length];
    public int questIndex, questProgress;
    /** Ponto de renascimento proprio (rede), ou null. */
    public double[] bed;
    public int ping;
    final Pace pace = new Pace();
    String tokenHash = "";
    int chatHeat;
    /** Quem mandou a ultima mensagem particular; e se a lista de companheiros enviada tinha alguem. */
    String whisperer;
    private boolean mated;

    void mates(List<ServerPlayer> all) {
        List<ServerPlayer> l = new ArrayList<>();
        if (server.config.friends) for (ServerPlayer q : all) if (q != this && q.alive() && !q.spectator() && !q.sneaking()) l.add(q);
        if (l.isEmpty() && !mated) return;
        mated = !l.isEmpty();
        int[] at = new int[l.size() * 5];
        int i = 0;
        for (ServerPlayer q : l) {
            at[i++] = q.world.dim;
            at[i++] = MathX.floor(q.x);
            at[i++] = MathX.floor(q.y);
            at[i++] = MathX.floor(q.z);
            at[i++] = MathX.clamp(Math.round(q.hp / q.maxHp * 100), 1, 100);
        }
        send(new Packets.Mates(l.stream().map(q -> q.name).toArray(String[]::new), at));
    }

    int flags, seqTp, waitTp;
    private double budget = 4, lift = 4;
    /** Grade de criacao; o que estiver nela volta para a mochila ao fechar a tela. */
    public final Container grid = new Container(9);
    private final java.util.BitSet seen = new java.util.BitSet();
    private ItemStack[] sentGrid;
    private int sentSeen = -1;
    private int airTicks, portalTicks, lastAttack = -100, lastUse = -100, sleepTicks;
    private double lastGroundX, lastGroundY, lastGroundZ;
    /** Quem chega so volta depois de sair do redemoinho. */
    boolean portalLock;
    /** Ultimo portal usado em cada dimensao, {x, y, z}: quem volta por onde chegou sai por onde entrou. */
    final int[][] gates = new int[2][];
    private boolean sawNight;
    /** Dia do mundo da noite vista por ultimo e da ultima noite em que tombou. */
    private long nightDay, fellDay = -1;
    int breakX, breakY = -1, breakZ, breakAt;
    /** Bau aberto {x,y,z}, ou null. */
    int[] chest;
    /** Embornal: vagas a mais, do jogador e nao do item. Quem perde o item abre com outro. */
    public final Container pack = new Container(18);
    boolean packOpen;
    /** Marcos de viagem ja tocados. */
    public final List<Mark> marks = new ArrayList<>();
    /** O marco aberto agora; null = nenhum. */
    Mark at;

    public record Mark(int dim, int x, int y, int z, String name) {
        boolean is(int d, int px, int py, int pz) { return dim == d && x == px && y == py && z == pz; }
    }
    int screen = -1;
    /** Canoa em que rema, ou null. */
    public br.vortex.entity.Canoe canoe;
    /** Combustivel ja queimado e ainda nao aproveitado na fornalha. */
    int heat;

    public ServerPlayer(GameServer s, ServerWorld w, String name, Connection c) {
        super(w, EntityType.JOGADOR);
        server = s;
        this.name = name;
        look = Look.of(name);
        conn = c;
        recompute();
    }

    public void send(Packet p) { conn.send(p); }
    public void message(String t, int color) { send(new Packets.Chat(t, color)); }
    public void toast(int kind, String title, String text, Item icon) { send(new Packets.Toast(kind, title, text, icon == null ? -1 : icon.id)); }

    @Override
    public String name() { return name; }
    public boolean spectator() { return mode == GameMode.ESPECTADOR; }
    public boolean creative() { return mode == GameMode.CRIATIVO; }
    public boolean vulnerable() { return alive() && (mode == GameMode.SOBREVIVENCIA || mode == GameMode.AVENTURA); }
    public boolean sneaking() { return (flags & 4) != 0; }
    public boolean blocking() { return (flags & 16) != 0 && shieldSlot() >= 0; }
    public int skill(Skill s) { return skills[s.ordinal()]; }

    /** Maior canal de luz dos itens nas maos. */
    public int handLight() {
        int m = 0;
        for (ItemStack s : new ItemStack[]{inv.held(), inv.offhand()}) if (s != null) m = Math.max(m, Math.max(s.item().lr, Math.max(s.item().lg, s.item().lb)));
        return m;
    }

    /** Leva fogo aberto na mao? */
    public boolean torch() {
        for (ItemStack s : new ItemStack[]{inv.held(), inv.offhand()}) if (s != null && s.item().key.startsWith("tocha")) return true;
        return false;
    }

    void recompute() {
        float old = maxHp;
        maxHp = 20 + 2 * skill(Skill.VIGOR);
        if (maxHp > old) hp += maxHp - old;
        hp = Math.min(hp, maxHp);
    }

    public float maxStamina() { return 100 + 12 * skill(Skill.FOLEGO); }

    @Override
    public int flags() {
        return super.flags() | (sneaking() ? F_AGACHADO : 0) | (blocking() ? F_BLOQUEIO : 0) | ((flags & 2) != 0 ? F_CORRENDO : 0) | (canoe != null ? F_SENTADO : 0);
    }

    // ---- movimento

    void board(br.vortex.entity.Canoe c) {
        if (canoe != null || c.rider != null || c.removed || !alive()) return;
        c.rider = this;
        canoe = c;
        pos(c.x, c.y + br.vortex.world.Hull.SEAT, c.z);
        resetFall();
        stateVersion++;
        send(new Packets.Mount(c.id, c.yaw));
    }

    /** Desce para a margem mais proxima; sem margem, fica na agua ao lado. */
    public void leaveCanoe() {
        if (canoe == null) return;
        br.vortex.entity.Canoe c = canoe;
        drift();
        double ox = x, oy = y, oz = z;
        for (int up = 1; up >= 0; up--)
            for (int i = 0; i < 8; i++) {
                double a = Math.toRadians(c.yaw + 90 + i * 45);
                pos(MathX.floor(ox - Math.sin(a) * 1.6) + .5, MathX.floor(oy + .3) + up, MathX.floor(oz + Math.cos(a) * 1.6) + .5);
                boolean fits = !collides(world) && supported();
                double nx = x, ny = y, nz = z;
                pos(ox, oy, oz);
                if (fits) {
                    teleport(world, nx, ny, nz);
                    return;
                }
            }
    }

    /** Solta a canoa sem mudar de lugar. */
    void drift() {
        if (canoe == null) return;
        if (canoe.rider == this) canoe.rider = null;
        // quem remava via a canoa um pouco adiante: manda a posicao mesmo que ela nao saia mais do lugar
        canoe.sentX = Double.MAX_VALUE;
        canoe = null;
        stateVersion++;
        resetFall();
        send(new Packets.Mount(0, 0));
    }

    public void teleport(ServerWorld w, double nx, double ny, double nz) {
        drift();
        standUp();
        if (world != w) {
            for (Entity e : world.entities()) if (e instanceof Mob m && m.trails(this)) {
                Mob n = new Mob(w, m.type);
                n.load(m.save());
                n.arrive(w, nx, ny, nz);
                w.spawn(n);
                m.removed = true;
            }
            world.removePlayer(this);
            w.addPlayer(this);
            sent.clear();
            known.clear();
            chest = null;
            packOpen = false;
            at = null;
        } else if (dist2(nx, ny, nz) > 30 * 30 && Blocks.of(w.get(MathX.floor(nx), MathX.floor(ny - .5), MathX.floor(nz))).solid) {
            // numa viagem longa o pedaco de onde ele saiu descarrega antes de o bicho perceber
            for (Entity e : w.entities()) if (e instanceof Mob m && m.trails(this)) {
                m.arrive(w, nx, ny, nz);
            }
        }
        pos(nx, ny, nz);
        resetFall();
        budget = lift = 6;
        airTicks = 0;
        // o ultimo chao era do lugar de antes, talvez ate de outro mundo
        lastGroundX = x;
        lastGroundY = y;
        lastGroundZ = z;
        waitTp = ++seqTp;
        send(new Packets.Teleport(w.dim, nx, ny, nz, yaw, pitch, seqTp));
    }

    void move(Packets.Move m) {
        if (waitTp != 0 || dead) return;
        if (!Double.isFinite(m.x()) || !Double.isFinite(m.y()) || !Double.isFinite(m.z()) || !Float.isFinite(m.yaw()) || !Float.isFinite(m.pitch()) || Math.abs(m.x()) > 3e7 || Math.abs(m.z()) > 3e7) {
            conn.close("Movimento inválido.");
            return;
        }
        yaw = MathX.wrap(m.yaw());
        pitch = MathX.clamp(m.pitch(), -90, 90);
        if ((flags & 22) != (m.flags() & 22)) stateVersion++;
        flags = m.flags();
        double dx = m.x() - x, dy = m.y() - y, dz = m.z() - z, d = Math.hypot(dx, dz);
        double ox = x, oy = y, oz = z;
        boolean was = collides(world);
        if (d > budget + .1 || dy > lift + .1) {
            double b = budget, l = lift;
            teleport(world, ox, oy, oz);
            // recusar nao pode render folga nova
            budget = b;
            lift = l;
            return;
        }
        budget -= d;
        if (dy > 0) lift -= dy;
        pos(m.x(), m.y(), m.z());
        if (!spectator() && !was && collides(world)) {
            teleport(world, ox, oy, oz);
            return;
        }
        if (canoe != null) {
            if (canoe.wet()) journal.moved(d, true);
            canoe.pos(x, y - br.vortex.world.Hull.SEAT, z);
            canoe.hull.pos(canoe.x, canoe.y, canoe.z);
            exhaustion += (float) d * .004f;
            if (sneaking()) leaveCanoe();
            return;
        }
        if (d > 0 && !creative() && !spectator()) {
            journal.moved(d, false);
            boolean run = (flags & 2) != 0;
            exhaustion += (float) (d * (run ? .018 : .005));
            if (run) stamina = Math.max(0, stamina - (float) d * 1.7f / (1 + .08f * skill(Skill.FOLEGO)));
        }
        if (dy > .3 && (flags & 1) == 0 && airTicks < 3) stamina = Math.max(0, stamina - 1.5f);
        // a rede pode entregar varios passos de uma vez: cada um conta, ou pousos no meio do caminho se perdem
        if (!creative() && !spectator()) {
            sense(world);
            onGround = supported();
            if (stand(false)) airTicks = 0;
            trackFall();
        }
    }

    /** Apoiado em algo? Guarda o lugar, para onde volta quem ficar parado no ar. */
    private boolean stand(boolean afloat) {
        if (!afloat && !onGround && !inWater && !onLadder && !inLava) return false;
        lastGroundX = x;
        lastGroundY = y;
        lastGroundZ = z;
        return true;
    }

    private boolean supported() {
        double keep = y;
        y -= .08;
        boolean s = collides(world);
        y = keep;
        return s;
    }

    // ---- ciclo

    /** Passo medido de um ciclo ao outro: a velocidade do jogador mora na tela dele, nao aqui. */
    private double strideX, strideZ, trackX = Double.NaN, trackZ;

    @Override
    public double strideX() { return strideX; }

    @Override
    public double strideZ() { return strideZ; }

    private void stride() {
        double dx = x - trackX, dz = z - trackZ;
        // transporte nao e passo
        if (!(Math.hypot(dx, dz) < 1.5)) dx = dz = 0;
        strideX += (dx - strideX) * .4;
        strideZ += (dz - strideZ) * .4;
        trackX = x;
        trackZ = z;
    }

    @Override
    public void tick() {
        age++;
        stride();
        budget = Math.min(8, budget + (creative() || spectator() ? 2.2 : .62));
        lift = Math.min(6, lift + (creative() || spectator() ? 2 : .5));
        tickEffects();
        journal.tick();
        dressUp();
        if (!alive()) return;
        if (dist2(stillX, stillY, stillZ) > .04) {
            stillX = x;
            stillY = y;
            stillZ = z;
            stillSince = age;
        }
        sense(world);
        onGround = supported();
        if (canoe != null && (canoe.removed || canoe.world != world)) drift();
        boolean afloat = canoe != null && canoe.wet();
        if (afloat) resetFall();
        // ate a tela responder ao transporte ela nao pode descer: esse tempo no ar nao e voo
        if (stand(afloat) || waitTp != 0) airTicks = 0;
        else airTicks++;
        if (creative() || spectator()) {
            resetFall();
            food = water = 20;
            stamina = maxStamina();
            breath = 300;
            temp = 50;
            if (y < -30) teleport(world, x, 110, z);
        } else {
            // voo sem permissao: parado no ar por tempo demais
            if (airTicks > 60 && y >= fallTop - .5) teleport(world, lastGroundX, lastGroundY, lastGroundZ);
            trackFall();
            if (alive()) survive();
            if (alive()) hazards();
        }
        portal();
        if (sleepTicks > 0) sleep();
        if (age % 20 == 0) explore();
        if (invDirty) sendInv();
        if (age % 4 == 0) sendStats();
    }

    private void survive() {
        boolean run = (flags & 2) != 0;
        if (!run) stamina = Math.min(maxStamina(), stamina + (food < 4 ? .25f : .8f) * (1 + .06f * skill(Skill.FOLEGO)));
        float slow = 1 - .04f * skill(Skill.ROCA);
        exhaustion += .0011f * slow * (world.dim == 1 ? 1.5f : 1);
        if (exhaustion >= 1) {
            exhaustion -= 1;
            food = Math.max(0, food - slow);
        }
        if (server.config.thirst) {
            thirstAcc += .0014f * (world.dim == 1 ? 1.8f : world.biome(MathX.floor(x), MathX.floor(z)).temperature > 32 ? 1.5f : 1) + (run ? .002f : 0);
            if (thirstAcc >= 1) {
                thirstAcc -= 1;
                water = Math.max(0, water - 1);
            }
            if (water <= 0 && age % 80 == 0) hurt(DamageType.SEDE, 1, null, 0);
        } else water = 20;
        if (food <= 0 && age % 80 == 0 && (hp > 1 || server.config.difficulty > 1)) hurt(DamageType.FOME, 1, null, 0);
        if (food > 14 && water > 6 && sinceHurt > 60 && age % 50 == 0 && hp < maxHp) {
            heal(1);
            exhaustion += .25f;
        }
        int ex = MathX.floor(x), ey = MathX.floor(y + 1.6), ez = MathX.floor(z);
        if (world.block(ex, ey, ez) == Blocks.AGUA) {
            breath = Math.max(0, breath - 1);
            if (breath == 0 && age % 20 == 0) hurt(DamageType.AFOGAMENTO, 2, null, 0);
        } else breath = Math.min(300, breath + 6);
        climate(ex, MathX.floor(y), ez);
    }

    /** Temperatura do corpo: 50 e conforto; abaixo de 12 ou acima de 88 machuca. */
    private void climate(int bx, int by, int bz) {
        boolean dim = world.dim == 1;
        if (!server.config.temperature && !dim) {
            temp = 50;
            return;
        }
        if (age % 10 != 0) return;
        double t = world.biome(bx, bz).temperature;
        if (!dim) {
            t -= Math.max(0, by - 84) * .22;
            if (world.night()) t -= 7;
            if (server.weather > 0 && world.skyLight(bx, by + 1, bz) == 15) t -= 5;
            if (by < 54) t = MathX.lerp(t, 20, .7);
        }
        int light = world.light(bx, by, bz);
        t += (light & 15) > 11 ? 8 : 0;
        if (inWater) t -= 9;
        boolean warm = inv.slots[Inventory.ARMOR + 1] != null;
        if (warm && t < 16) t += 7;
        // faixa confortavel larga: so extremos preocupam
        double goal = t < 5 ? 50 + (t - 5) * 4 : t > 38 ? 50 + (t - 38) * 4.5 : 50;
        if (handLight() > 11 && goal < 50) goal += 14;
        if (level(Effect.FRESCOR) > 0) goal = Math.min(goal, 50);
        temp += (float) ((MathX.clamp(goal, 0, 100) - temp) * .012);
        if (age % 60 == 0) {
            if (temp > 88) hurt(DamageType.CALOR, 1.5f, null, 0);
            else if (temp < 12) hurt(DamageType.FRIO, 1.5f, null, 0);
        }
    }

    private void hazards() {
        if (inLava && age % 10 == 0) {
            hurt(DamageType.LAVA, 4, null, 0);
            effect(Effect.FOGO, 120, 1);
        }
        if (y < -10) hurt(DamageType.VAZIO, 1000, null, 0);
        if (age % 10 == 0 && alive()) {
            double r = w / 2 + .06;
            for (int by = MathX.floor(y - .06); by <= MathX.floor(y + 1); by++)
                for (int bz = MathX.floor(z - r); bz <= MathX.floor(z + r); bz++)
                    for (int bx = MathX.floor(x - r); bx <= MathX.floor(x + r); bx++) {
                        Block b = world.block(bx, by, bz);
                        if (b.contact > 0 && b != Blocks.LAVA) {
                            boolean hot = b == Blocks.BRASA_VIVA || b == Blocks.FOGUEIRA;
                            if (hot && (sneaking() || level(Effect.FRESCOR) > 0)) continue;
                            hurt(hot ? DamageType.FOGO : DamageType.ESPINHO, b.contact, null, 0);
                            return;
                        }
                    }
        }
    }

    private void portal() {
        boolean in = world.block(MathX.floor(x), MathX.floor(y), MathX.floor(z)) == Blocks.PORTAL || world.block(MathX.floor(x), MathX.floor(y - .3), MathX.floor(z)) == Blocks.PORTAL;
        if (!in) {
            portalTicks = 0;
            portalLock = false;
        } else if (!portalLock && ++portalTicks >= (creative() ? 10 : 40)) {
            portalTicks = 0;
            portalLock = true;
            // so depois do ciclo: trocar de mundo mexe na lista que esta sendo percorrida
            server.run(() -> {
                if (alive() && conn.open()) server.travel(this);
            });
        } else if (!portalLock && portalTicks % 10 == 1) {
            if (portalTicks == 1) server.prepare(this);
            world.fx(Fx.PORTAL, x, y, z, 0);
        }
    }

    /** Ticks deitado ate a noite passar. */
    private static final int NAP = 70;

    void lieDown(int bx, int by, int bz) {
        double[] was = bed;
        bed = new double[]{world.dim, bx + .5, by + .6, bz + .5};
        boolean mine = java.util.Arrays.equals(was, bed);
        if (!world.night()) {
            if (!mine) message("Rede marcada como sua. Use de novo para cochilar até o anoitecer.", 0xe8d9a0);
            else if (world.dim != 0 || Math.floorMod(server.time, GameServer.DAY) > 12500) message("Agora não dá tempo de cochilar.", 0xe8d9a0);
            else rest(bx, by, bz, true);
            return;
        }
        rest(bx, by, bz, false);
    }

    /** Saco de dormir: so a noite e sem mudar onde se renasce. */
    void camp(int bx, int by, int bz) {
        if (!world.night()) {
            message("O saco de dormir só serve à noite.", 0xe8d9a0);
            return;
        }
        for (ServerPlayer p : world.players()) if (p != this && p.sleepTicks > 0 && p.bag != null && java.util.Arrays.equals(p.bag, new int[]{bx, by, bz})) {
            message("Já tem gente nesse saco de dormir.", 0xe8d9a0);
            return;
        }
        if (rest(bx, by, bz, false)) bag = new int[]{bx, by, bz};
    }

    /** Dormindo num saco de dormir, a casa dele; senao null. */
    private int[] bag;
    /** Cochilo de dia, que acaba ao anoitecer. */
    private boolean nap;

    private boolean rest(int bx, int by, int bz, boolean day) {
        if (sleepTicks > 0) return false;
        for (Entity e : world.entities()) if (e instanceof Mob m && m.type.monster() && m.alive() && dist2(m) < 100) {
            message("Tem coisa rondando. Não dá para dormir.", 0xe0876a);
            return false;
        }
        sleepTicks = 1;
        bag = null;
        nap = day;
        message(day ? "Você se ajeita para um cochilo..." : "Você se ajeita para dormir...", 0xe8d9a0);
        send(new Packets.Rest(1, bx + .5, by, bz + .5));
        return true;
    }

    private void sleep() {
        if (sinceHurt < 20 || world.night() == nap || bag != null && world.block(bag[0], bag[1], bag[2]) != Blocks.SACO_DORMIR) {
            standUp();
            return;
        }
        if (++sleepTicks < NAP) return;
        for (ServerPlayer p : world.players()) if (p.sleepTicks < NAP && p.alive() && !p.spectator()) return;
        if (nap) server.skipDay();
        else server.skipNight();
        for (ServerPlayer p : world.players()) if (p.sleepTicks > 0) p.wake();
    }

    /** Uma noite de sono: folego cheio, parte da vida de volta e o corpo pedindo cafe da manha. */
    private void wake() {
        sleepTicks = 0;
        heal(maxHp * (nap ? .2f : .4f));
        stamina = maxStamina();
        temp = 50;
        // o cochilo nunca devolve comida nem agua a quem ja estava no fim
        food = nap ? Math.min(food, Math.max(4, food - 1)) : Math.max(4, food - 2);
        water = nap ? Math.min(water, Math.max(4, water - 2)) : Math.max(4, water - 3);
        send(new Packets.Rest(2, x, y, z));
        if (!nap) journal.count(Stat.SONOS, 1);
        if (bag == null) return;
        int[] b = bag;
        bag = null;
        if (world.block(b[0], b[1], b[2]) != Blocks.SACO_DORMIR) return;
        world.set(b[0], b[1], b[2], Blocks.AR);
        if (!creative()) give(new ItemStack(Items.of(Blocks.SACO_DORMIR), 1));
    }

    /** Levanta antes da hora. */
    void standUp() {
        if (sleepTicks == 0) return;
        sleepTicks = 0;
        bag = null;
        send(new Packets.Rest(0, x, y, z));
    }

    // ---- fogueira

    /** Ate onde o fogo ajuda: comida de verdade continua fazendo falta. */
    private static final float WARM_HP = .7f, WARM_FOOD = 10, WARM_DAILY = 4;
    private double stillX, stillY, stillZ;
    private int stillSince, warmth;
    private long warmDay = -1;
    private float warmFood;

    /** Uma vez por segundo. Parado e em paz junto do fogo, recupera aos poucos vida e um pouco de fome. */
    void warm(boolean near) {
        boolean calm = near && vulnerable() && (age - stillSince >= 40 || sleepTicks > 0) && sinceHurt >= 100 && age - lastAttack >= 100;
        if (!calm) {
            warmth = 0;
            return;
        }
        long day = server.time / GameServer.DAY;
        if (day != warmDay) {
            warmDay = day;
            warmFood = 0;
        }
        boolean hungry = food < WARM_FOOD && warmFood < WARM_DAILY, weak = hp < maxHp * WARM_HP;
        if ((warmth += 20) == 20 && (hungry || weak)) message("O calor da fogueira ajuda a descansar.", 0xf2c14e);
        if (warmth % 80 != 0) return;
        if (weak) hp = Math.min(maxHp * WARM_HP, hp + 1);
        if (!hungry) return;
        food = Math.min(WARM_FOOD, food + .5f);
        warmFood += .5f;
    }

    private void explore() {
        Biome b = world.biome(MathX.floor(x), MathX.floor(z));
        if (creative() || spectator() ? visited.add(b) && !journal.seen(Stat.BIOMAS).contains(b.name()) : journal.biome(b)) {
            toast(1, b.nome, b.inspiracao + "  ·  perigo " + b.danger, null);
            gainXp(8);
            goal(Quest.Goal.VISITAR, b.name(), 1);
        }
        journal.look();
        if (world.night()) {
            sawNight = true;
            nightDay = server.time / GameServer.DAY;
        } else if (sawNight && world.dim == 0) {
            if (outlasted()) journal.count(Stat.NOITES, 1);
            sawNight = false;
        }
    }

    /** Atravessou esta noite sem tombar? Quem morre e renasce nela nao sobreviveu. */
    boolean outlasted() { return sawNight && nightDay != fellDay; }

    // ---- dano, morte e renascimento

    private int shieldSlot() {
        for (int s : new int[]{Inventory.OFFHAND, inv.selected}) if (inv.slots[s] != null && inv.slots[s].item().kind == Item.Kind.ESCUDO) return s;
        return -1;
    }

    @Override
    public boolean hurt(DamageType t, float amount, Entity src, double knock) {
        if (!vulnerable() || age < 60 && t != DamageType.VAZIO) return false;
        if (src instanceof ServerPlayer && !server.config.pvp) return false;
        if (t == DamageType.FOGO && level(Effect.FRESCOR) > 0) return false;
        if (super.hurt(t, amount, src, knock)) {
            if (knock > 0 && src != null) send(new Packets.Push(vx, vy, vz));
            // quem anda e a tela do jogador: aqui o empurrao so existe para ser enviado, e sobra dele entortaria o seguinte
            vx = vy = vz = 0;
            budget += 2;
            lift += 1;
            if (t.physical()) for (int i = 0; i < 4; i++) if (inv.slots[Inventory.ARMOR + i] != null) {
                inv.wearSlot(Inventory.ARMOR + i, 1);
                invDirty = true;
            }
            return true;
        }
        return false;
    }

    @Override
    protected int armor() { return inv.armor(); }

    @Override
    protected float absorb(DamageType t, float amount, Entity src) {
        if (!blocking() || src == null || stamina < 4) return amount;
        double a = Math.toRadians(yaw), fx = -Math.sin(a), fz = Math.cos(a), dx = src.x - x, dz = src.z - z, d = Math.max(.01, Math.hypot(dx, dz));
        if ((fx * dx + fz * dz) / d < .25) return amount;
        int s = shieldSlot();
        float block = inv.slots[s].item().key.equals("escudo") ? .75f : .9f;
        inv.wearSlot(s, Math.max(1, Math.round(amount)));
        invDirty = true;
        stamina = Math.max(0, stamina - 5 - amount);
        world.fx(Fx.ESCUDO, x + fx * .6, y + 1.2, z + fz * .6, 0);
        if (src instanceof Living l && t == DamageType.CORPO) l.push(dx, dz, .4);
        return amount * (1 - block);
    }

    @Override
    protected void die(DamageType t, Entity src) {
        if (t != DamageType.VAZIO && revive()) return;
        dead = true;
        sawNight = false;
        if (server.world(0).night()) fellDay = server.time / GameServer.DAY;
        standUp();
        journal.died();
        drift();
        String cause = name + " " + (!t.physical() || t == DamageType.ESPINHO ? t.msg : src == null ? "tombou" : t.msg + " " + (src instanceof ServerPlayer p ? p.name : src.type.nome)) + ".";
        server.broadcast(cause, 0xd9806c);
        if (!server.config.keepInventory) {
            for (int i = 0; i < inv.slots.length; i++) {
                spill(inv.slots[i]);
                inv.slots[i] = null;
            }
            spill(cursor);
            cursor = null;
            for (int i = 0; i < pack.slots.length; i++) {
                spill(pack.slots[i]);
                pack.slots[i] = null;
            }
            for (int i = 0; i < 9; i++) {
                spill(grid.slots[i]);
                grid.slots[i] = null;
            }
            xp = xp / 2;
        }
        effects.clear();
        chest = null;
        packOpen = false;
        at = null;
        invDirty = true;
        sendInv();
        sendStats();
        send(new Packets.Dead(cause));
        world.vanish(this, 1);
        world.sound("morte", x, y, z, 1, 1);
    }

    /** O que cai na morte nunca e descartado para abrir espaco. */
    private void spill(ItemStack s) {
        if (s != null) world.drop(s, x, y + .8, z).kept = true;
    }

    /** Tenta gastar um item de renascimento. Maos primeiro, depois a mochila na ordem configurada. */
    private boolean revive() {
        if (effects.containsKey(Effect.CANSACO_ALMA)) return false;
        int slot = -1;
        for (int s : new int[]{inv.selected, Inventory.OFFHAND}) if (slot < 0 && canRevive(inv.slots[s])) slot = s;
        for (String k : server.config.reviveItems) for (int i = 0; i < Inventory.MAIN && slot < 0; i++) if (inv.slots[i] != null && inv.slots[i].item().key.equals(k)) slot = i;
        if (slot < 0) return false;
        Item it = inv.slots[slot].item();
        inv.slots[slot] = inv.slots[slot].withCount(inv.slots[slot].count() - 1);
        invDirty = true;
        hp = Math.max(1, maxHp * (it.reviveHeal > 0 ? it.reviveHeal : .3f));
        effects.clear();
        spare(40);
        effect(Effect.PROTECAO, Math.max(60, it.reviveProtect), 1);
        effect(Effect.REGENERACAO, 100, 1);
        if (inLava) effect(Effect.FRESCOR, 200, 1);
        if (server.config.reviveRest > 0) effect(Effect.CANSACO_ALMA, server.config.reviveRest * 20, 1);
        breath = 300;
        temp = 50;
        world.fx(Fx.TOTEM, x, y + 1, z, it.id);
        world.track(this, new Packets.Event(id, Fx.E_RENASCE));
        toast(3, it.name, it.key.equals("totem_batata") ? "O bebê acordou. Ele te segurou pela mão." : "Ainda não é a sua hora.", it);
        for (Entity e : world.entities()) if (e instanceof Mob m && m.type.monster() && dist2(m) < 36) m.push(m.x - x, m.z - z, 1);
        journal.count(Stat.SALVO, 1);
        if (it.key.equals("totem_batata")) journal.count(Stat.SALVO_BATATA, 1);
        return true;
    }

    private boolean canRevive(ItemStack s) {
        return s != null && server.config.reviveItems.contains(s.item().key);
    }

    // folga depois de renascer: ninguem persegue, ate o tempo acabar ou o jogador atacar
    private int restUntil = -1;
    private final int[] struck = {-100, -100, -100};

    public boolean resting() { return age < restUntil; }

    /** Quantos seres podem acertar no mesmo segundo depende da dificuldade; os demais esperam a vez. */
    public boolean opening() {
        int n = MathX.clamp(server.config.difficulty, 1, 3), old = 0;
        for (int i = 1; i < n; i++) if (struck[i] < struck[old]) old = i;
        if (age - struck[old] < 20) return false;
        struck[old] = age;
        return true;
    }

    void respawn() {
        if (!dead) return;
        dead = false;
        removed = false;
        effects.clear();
        recompute();
        hp = maxHp;
        food = 16;
        water = 16;
        stamina = maxStamina();
        temp = 50;
        breath = 300;
        spare(60);
        double[] s = server.spawnFor(this);
        teleport(server.world((int) s[0]), s[1], s[2], s[3]);
        restUntil = age + 200;
        for (Entity e : world.entities()) if (e instanceof Mob m && dist2(m) < 32 * 32) m.disband();
        stateVersion++;
    }

    // ---- progressao

    public static int xpNext(int level) { return 20 + level * 12; }

    public void gainXp(int n) {
        if (n <= 0 || creative() || spectator()) return;
        xp += server.event == WorldEvent.VAGALUMES ? n * 2 : n;
        while (xp >= xpNext(level)) {
            xp -= xpNext(level);
            level++;
            points++;
            world.fx(Fx.NIVEL, x, y + 1, z, level);
            toast(2, "Nível " + level, "Um ponto de habilidade para gastar.", null);
            goal(Quest.Goal.NIVEL, "", 1);
            journal.reach(Stat.NIVEL, level);
        }
    }

    void skillUp(int i) {
        if (i < 0 || i >= skills.length || points <= 0 || skills[i] >= Skill.MAX) return;
        skills[i]++;
        points--;
        recompute();
        sendStats();
    }

    public Quest quest() { return questIndex < Quest.MAIN.size() ? Quest.MAIN.get(questIndex) : null; }

    /** O que ja foi feito de cada missao que ainda nao chegou a vez, para ninguem ter de repetir. */
    public final int[] ahead = new int[Quest.MAIN.size()];

    public void goal(Quest.Goal g, String key, int n) {
        if (!creative()) for (int i = questIndex + 1; i < ahead.length; i++) if (Quest.MAIN.get(i).counts(g, key)) ahead[i] = Math.min(Quest.MAIN.get(i).amount(), ahead[i] + n);
        Quest q = quest();
        if (q == null || !q.counts(g, key)) return;
        questProgress += n;
        settle();
        sendQuests();
    }

    /** Da por cumprida a missao da vez e as seguintes que ja estavam feitas. */
    void settle() {
        for (Quest q = quest(); q != null && (questProgress = Math.max(questProgress, ahead[questIndex])) >= q.amount(); q = quest()) {
            questIndex++;
            questProgress = 0;
            toast(4, "Missão cumprida: " + q.title(), "+" + q.xp() + " de experiência", q.reward().length > 0 ? q.reward()[0].item() : null);
            for (ItemStack s : q.reward()) give(s);
            gainXp(q.xp());
        }
    }

    /** Mundo de antes desta conta: aproveita o que o diario ja sabia. */
    private void recall() {
        for (int i = 0; i < ahead.length; i++) {
            Stat s = switch (Quest.MAIN.get(i).key()) {
                case "monstro" -> Stat.MONSTROS;
                case "criacao" -> Stat.CRIAS;
                case "guardiao" -> Stat.GUARDIAO;
                case "braseiro" -> Stat.BRASEIRO;
                case "senhor" -> Stat.SENHOR;
                default -> null;
            };
            if (s != null) ahead[i] = Math.min(Quest.MAIN.get(i).amount(), counts[s.ordinal()]);
        }
    }

    /** Encomenda em andamento (indice em Errand.ALL, ou -1), criaturas ja vencidas por ela e total entregue. */
    public int errand = -1, errandDone, favors;
    /** Entregas no dia favorDay: ha um limite, senao dois lavradores viram dinheiro sem fim. */
    public int favorsToday;
    public long favorDay;
    public static final int FAVORS_A_DAY = 5;

    /** Ultimo dia em que o Altar de Rezas atendeu; -1 se nunca. */
    public long blessDay = -1;

    boolean blessed() { return !creative() && blessDay == day(); }

    void bless() { if (!creative()) blessDay = day(); }

    private long day() { return server.time / GameServer.DAY; }

    boolean tired() { return errand < 0 && favorDay == day() && favorsToday >= FAVORS_A_DAY; }

    /** Encomenda que esta na janela aberta: vale a que a pessoa leu, mesmo que suba de nivel ou o dia vire antes de aceitar. */
    private int read = -1;
    /** Ultima encomenda entregue nesta visita. */
    private int delivered = -1;

    /** Mostra ao jogador o que este oficio pede. */
    int show(EntityType giver) { return read = offered(giver); }

    /** Aceita a encomenda lida ou, sem conversa antes, a da vez. */
    void accept(EntityType giver) {
        if (errand < 0) errand(!tired() && read >= 0 && Errand.ALL.get(read).giver() == giver ? read : offered(giver));
        read = -1;
    }

    /** O que o morador deste oficio pede: a encomenda em andamento, se for dele, ou a proxima. */
    private int offered(EntityType giver) {
        if (errand >= 0 && Errand.ALL.get(errand).giver() == giver) return errand;
        if (tired()) return -1;
        int i = Errand.offer(server.config.seed, day(), giver, level, favors);
        // quem subiu de nivel no meio da encomenda poderia ouvir o mesmo pedido outra vez
        return i >= 0 && i == delivered ? Errand.offer(server.config.seed, day(), giver, level, favors + 1) : i;
    }

    void errand(int i) {
        errand = i;
        errandDone = 0;
        sendQuests();
    }

    /** Entrega a encomenda a qualquer morador do mesmo oficio. */
    boolean deliver(EntityType giver) {
        if (errand < 0) return false;
        Errand e = Errand.ALL.get(errand);
        if (e.giver() != giver || (e.item() != null ? inv.count(e.item()) : errandDone) < e.amount()) return false;
        if (e.item() != null) inv.take(e.item(), e.amount());
        favors++;
        if (favorDay != day()) favorsToday = 0;
        favorDay = day();
        favorsToday++;
        delivered = errand;
        errand(-1);
        invDirty = true;
        toast(4, "Encomenda entregue: " + e.title(), "+" + e.xp() + " de experiência", e.reward()[0].item());
        for (ItemStack s : e.reward()) give(s);
        gainXp(e.xp());
        journal.count(Stat.ENCOMENDAS, 1);
        return true;
    }

    /** Quando cada conquista foi obtida, em segundos desde 1970; 0 = ainda nao. */
    public final int[] feats = new int[Achievement.values().length];
    /** Contas do jogador, por Stat. */
    public final int[] counts = new int[Stat.values().length];
    public final Journal journal = new Journal(this);
    /** Biomas ja anunciados a quem so passeia: criativo e espectador nao contam. */
    private final Set<Biome> visited = java.util.EnumSet.noneOf(Biome.class);

    public Look look;
    private Look wanted;
    private int dressed = -100;

    /** Pedido de roupa. Codigo invalido e ignorado; pedidos seguidos valem pelo ultimo. */
    void dress(String code) {
        Look l = Look.parse(code);
        if (l != null) wanted = l;
    }

    private void dressUp() {
        if (wanted == null || age - dressed < 10) return;
        if (!wanted.equals(look)) {
            look = wanted;
            dressed = age;
            world.track(this, looks());
        }
        wanted = null;
    }

    Packets.Looks looks() { return new Packets.Looks(id, look.code()); }

    public void give(ItemStack s) {
        ItemStack rest = inv.add(s);
        invDirty = true;
        if (rest != null) world.drop(rest, x, y + 1, z);
    }

    /** fresh = quantos deles ninguem tinha pegado antes. */
    public void collected(ItemStack s, int fresh) {
        goal(Quest.Goal.COLETAR, s.item().key, s.count());
        if (s.item().key.equals("ovo")) journal.count(Stat.OVOS, fresh);
    }

    void crafted(br.vortex.item.Recipe r) {
        goal(Quest.Goal.FABRICAR, r.out().item().key, r.out().count());
        journal.crafted(r);
    }

    public void killed(Mob m) {
        if (errand >= 0 && errandDone < Errand.ALL.get(errand).amount() && Errand.ALL.get(errand).hunts(m.type)) {
            errandDone++;
            sendQuests();
        }
        gainXp(m.type.cat == EntityType.Cat.CHEFE ? 250 : m.type.monster() ? 6 + Math.round(m.maxHp / 4) : 3);
        if (m.type.monster()) goal(Quest.Goal.DERROTAR, m.type.key, 1);
        journal.killed(m);
    }

    public void bred(EntityType t) {
        gainXp(8);
        goal(Quest.Goal.CRIAR_ANIMAL, t.key, 1);
        journal.count(Stat.CRIAS, 1);
    }

    // ---- combate do jogador

    void attack(Entity e) {
        if (e instanceof br.vortex.entity.Canoe c && alive() && !spectator() && dist2(c) < 25) {
            c.hit(this);
            return;
        }
        if (!alive() || spectator() || !(e instanceof Living l) || !l.alive() || l == this) return;
        restUntil = -1;
        ItemStack held = inv.held();
        double reach = (held == null ? 3.4 : held.item().reach) + 1 + l.w / 2;
        double cy = MathX.clamp(y + 1.62, l.y, l.y + l.h);
        if (Math.sqrt((l.x - x) * (l.x - x) + (l.z - z) * (l.z - z) + (y + 1.62 - cy) * (y + 1.62 - cy)) > reach || !world.sees(x, y + 1.62, z, l.x, l.y + l.h * .6, l.z)) return;
        if (l instanceof Mob m && m.type.cat == EntityType.Cat.NPC && !creative()) {
            message("Aqui ninguém levanta a mão para morador.", 0xe0876a);
            return;
        }
        int cd = held == null ? 8 : held.item().cooldown, since = age - lastAttack;
        lastAttack = age;
        float charge = MathX.clamp((float) since / cd, .1f, 1);
        float dmg = (held == null ? 1.2f : held.damage()) * (.25f + .75f * charge * charge) * (1 + .06f * skill(Skill.FORCA));
        if (level(Effect.FORCA) > 0) dmg *= 1.35f;
        if (level(Effect.FRAQUEZA) > 0) dmg *= .65f;
        if (stamina < 4 && !creative()) dmg *= .6f;
        stamina = Math.max(0, stamina - 3.5f);
        exhaustion += .02f;
        boolean crit = charge > .9f && (!onGround && !inWater && y < fallTop - .05 || world.rng.nextDouble() < .05 + .02 * skill(Skill.PONTARIA));
        if (crit) dmg *= 1.6f;
        if (held != null && held.item().tool == br.vortex.world.ToolType.MACHADO && l.type == EntityType.TOCO_VIVO) dmg *= 1.6f;
        if (creative()) dmg = Math.max(dmg, 12);
        boolean run = (flags & 2) != 0;
        if (l.hurt(DamageType.CORPO, dmg, this, (run ? .62 : .42) * (.4 + .6 * charge))) {
            if (crit) world.fx(Fx.CRITICO, l.x, l.y + l.h * .7, l.z, 0);
            world.sound("golpe", l.x, l.y, l.z, .8f, crit ? 1.3f : 1);
            if (held != null && held.item().tool == br.vortex.world.ToolType.ESPADA && charge > .8f)
                for (Entity o : world.entities())
                    if (o != l && o != this && o instanceof Mob m && m.alive() && m.owner == null && m.type.cat != EntityType.Cat.NPC && m.dist2(l) < 3.2 && m.dist2(this) < reach * reach) m.hurt(DamageType.CORPO, dmg * .4f, this, .25);
            if (held != null && held.item().durability > 0 && !creative()) {
                inv.wearSlot(inv.selected, 1);
                if (inv.held() == null) world.sound("quebra_item", x, y, z, 1, 1);
                invDirty = true;
            }
        }
    }

    boolean useReady(int ticks) {
        if (age - lastUse < ticks) return false;
        lastUse = age;
        return true;
    }

    /** Retira n unidades do item na mao, exceto no criativo. */
    void spendHeld(int n) {
        if (creative()) return;
        ItemStack h = inv.held();
        if (h != null) inv.slots[inv.selected] = h.withCount(h.count() - n);
        invDirty = true;
    }

    void wearHeld(int n) {
        if (creative() || inv.held() == null || inv.held().item().durability == 0) return;
        inv.wearSlot(inv.selected, n);
        if (inv.held() == null) world.sound("quebra_item", x, y, z, 1, 1);
        invDirty = true;
    }

    // ---- envio de estado

    void sendInv() {
        invDirty = false;
        stateVersion++;
        send(new Packets.Inv(inv.slots.clone(), cursor, inv.selected));
        bench();
        if (packOpen) send(new Packets.Slots(pack.slots.clone()));
        else if (chest != null) {
            Container c = world.container(chest[0], chest[1], chest[2]);
            if (c != null) send(new Packets.Slots(c.slots.clone()));
        }
    }

    /** Manda a grade e a lista de descobertas so quando mudam. */
    private void bench() {
        for (ItemStack i : inv.slots) if (i != null) seen.set(i.item().id);
        for (ItemStack i : grid.slots) if (i != null) seen.set(i.item().id);
        if (cursor != null) seen.set(cursor.item().id);
        if (sentGrid != null && sentSeen == seen.cardinality() && java.util.Arrays.equals(sentGrid, grid.slots)) return;
        sentGrid = grid.slots.clone();
        if (sentSeen != seen.cardinality()) journal.recipes(seen);
        sentSeen = seen.cardinality();
        int[] b = new int[(Items.count() + 31) / 32];
        for (int i = seen.nextSetBit(0); i >= 0; i = seen.nextSetBit(i + 1)) b[i >> 5] |= 1 << (i & 31);
        send(new Packets.Bench(sentGrid, b));
    }

    void stowGrid() {
        for (int i = 0; i < 9; i++) {
            if (grid.slots[i] == null) continue;
            ItemStack g = grid.slots[i];
            grid.slots[i] = null;
            give(g);
        }
        invDirty = true;
    }

    void sendStats() {
        int[] fx = new int[effects.size() * 3];
        int i = 0;
        for (var e : effects.entrySet()) {
            fx[i++] = e.getKey().ordinal();
            fx[i++] = e.getValue().ticks;
            fx[i++] = e.getValue().level;
        }
        Packets.Stats s = new Packets.Stats(hp, maxHp, food, water, stamina, maxStamina(), temp, breath / 300, xp, xpNext(level), level, points, inv.armor(), skills.clone(), fx), o = lastStats;
        // nada mudou: repete so a cada 2 segundos
        if (o != null && age - statsAt < 40 && age >= statsAt && o.hp() == s.hp() && o.maxHp() == s.maxHp() && o.food() == s.food() && o.water() == s.water() && o.stamina() == s.stamina() && o.maxStamina() == s.maxStamina()
                && o.temp() == s.temp() && o.breath() == s.breath() && o.xp() == s.xp() && o.xpNext() == s.xpNext() && o.level() == s.level() && o.points() == s.points() && o.armor() == s.armor()
                && java.util.Arrays.equals(o.skills(), s.skills()) && java.util.Arrays.equals(o.effects(), s.effects())) return;
        lastStats = s;
        statsAt = age;
        send(s);
    }

    private Packets.Stats lastStats;
    private int statsAt;

    void sendQuests() { send(new Packets.Quests(questIndex, questProgress, errand, errandDone)); }

    // ---- persistencia

    @Override
    public Tag save() {
        Tag t = super.save().put("formato", br.vortex.save.Migration.VERSION).put("dim", world.dim).put("pitch", pitch).put("nome", name).put("modo", mode.ordinal()).put("food", food).put("water", water).put("stamina", stamina).put("temp", temp)
                .put("xp", xp).put("nivel", level).put("pontos", points).put("hab", skills.clone()).put("missao", questIndex).put("missaoN", questProgress).put("missaoAdiante", ahead.clone())
                .put("encomenda", errand < 0 ? "" : Errand.ALL.get(errand).key()).put("encomendaN", errandDone).put("favores", favors).put("favoresHoje", favorsToday).put("favoresDia", favorDay).put("bencaoDia", blessDay).put("sel", inv.selected).put("itens", Tag.items(inv)).put("morto", dead);
        if (heat > 0) t.put("calor", heat);
        if (breath < 300) t.put("folego", breath);
        if (fellDay >= 0) t.put("tombouDia", fellDay);
        if (warmDay >= 0) t.put("fogoDia", warmDay).put("fogoFome", warmFood);
        if (cursor != null) t.put("cursor", Tag.stack(cursor));
        if (!marks.isEmpty()) {
            List<Tag> l = new ArrayList<>();
            for (Mark m : marks) l.add(new Tag().put("p", new int[]{m.dim, m.x, m.y, m.z}).put("n", m.name));
            t.put("marcos", l);
        }
        if (!pack.isEmpty()) t.put("embornal", Tag.items(pack));
        t.put("grade", Tag.items(grid));
        List<Tag> known = new ArrayList<>();
        for (int i = seen.nextSetBit(0); i >= 0; i = seen.nextSetBit(i + 1)) known.add(new Tag().put("i", Items.of(i).key));
        t.put("vistos", known);
        if (!look.equals(Look.of(name))) t.put("aparencia", look.code());
        journal.save(t);
        if (bed != null) t.put("cama", new int[]{(int) bed[0], MathX.floor(bed[1]), MathX.floor(bed[2]), MathX.floor(bed[3])});
        for (int i = 0; i < 2; i++) if (gates[i] != null) t.put("portal" + i, gates[i]);
        List<Tag> fx = new ArrayList<>();
        for (var e : effects.entrySet()) fx.add(new Tag().put("k", e.getKey().name()).put("t", e.getValue().ticks).put("n", e.getValue().level));
        return t.put("efeitos", fx);
    }

    @Override
    public void load(Tag t) {
        int[] s = t.ints("hab");
        // valores fora do possivel (arquivo editado ou estragado) voltam ao limite em vez de prender o personagem do lado de fora
        for (int i = 0; i < Math.min(s.length, skills.length); i++) skills[i] = MathX.clamp(s[i], 0, Skill.MAX);
        recompute();
        super.load(t);
        pitch = t.f("pitch", 0);
        mode = GameMode.of(t.i("modo", server.config.mode.ordinal()));
        food = MathX.clamp(t.f("food", 20), 0, 20);
        water = MathX.clamp(t.f("water", 20), 0, 20);
        warmDay = t.l("fogoDia", -1);
        warmFood = t.f("fogoFome", 0);
        stamina = MathX.clamp(t.f("stamina", 100), 0, maxStamina());
        heat = Math.max(0, t.i("calor", 0));
        breath = MathX.clamp(t.f("folego", 300), 0, 300);
        fellDay = t.l("tombouDia", -1);
        temp = MathX.clamp(t.f("temp", 50), 0, 100);
        level = MathX.clamp(t.i("nivel", 1), 1, 9999);
        xp = MathX.clamp(t.i("xp", 0), 0, xpNext(level) - 1);
        points = MathX.clamp(t.i("pontos", 0), 0, 99999);
        questIndex = MathX.clamp(t.i("missao", 0), 0, Quest.MAIN.size());
        questProgress = t.i("missaoN", 0);
        errand = Errand.find(t.s("encomenda", ""));
        errandDone = errand < 0 ? 0 : t.i("encomendaN", 0);
        favors = t.i("favores", 0);
        favorsToday = t.i("favoresHoje", 0);
        favorDay = t.l("favoresDia", 0);
        blessDay = t.l("bencaoDia", -1);
        inv.selected = MathX.clamp(t.i("sel", 0), 0, 8);
        Tag.items(inv, t.list("itens"));
        Tag.items(pack, t.list("embornal"));
        marks.clear();
        for (Tag m : t.list("marcos")) {
            int[] q = m.ints("p");
            if (q.length == 4 && marks.size() < Actions.MAX_MARKS) marks.add(new Mark(q[0], q[1], q[2], q[3], m.s("n", "Marco")));
        }
        ItemStack c = Tag.stack(t.tag("cursor"));
        // o que nao couber fica no cursor e cai no chao ao entrar
        if (c != null) cursor = inv.add(c);
        Tag.items(grid, t.list("grade"));
        for (Tag k : t.list("vistos")) if (Items.find(k.s("i", "")) != null) seen.set(Items.find(k.s("i", "")).id);
        Look l = Look.parse(t.s("aparencia", null));
        if (l != null) look = l;
        journal.load(t, seen);
        int[] done = t.ints("missaoAdiante");
        if (done.length == 0) recall();
        else System.arraycopy(done, 0, ahead, 0, Math.min(done.length, ahead.length));
        int[] b = t.ints("cama");
        if (b.length == 4) bed = new double[]{b[0], b[1] + .5, b[2], b[3] + .5};
        for (int i = 0; i < 2; i++) gates[i] = t.ints("portal" + i).length == 3 ? t.ints("portal" + i) : null;
        for (Tag e : t.list("efeitos")) {
            Effect f = Effect.byKey(e.s("k", ""));
            if (f != null) effect(f, e.i("t", 1), e.i("n", 1));
        }
        if (t.b("morto", false)) hp = maxHp;
    }

    boolean bedValid() {
        if (bed == null) return false;
        ServerWorld w = server.world((int) bed[0]);
        int bx = MathX.floor(bed[1]), by = MathX.floor(bed[2]), bz = MathX.floor(bed[3]);
        w.requireAround(bx, bz, 1);
        return w.block(bx, by, bz) == Blocks.REDE || w.block(bx, by - 1, bz) == Blocks.REDE;
    }

    /** Remove o item sob o cursor devolvendo-o ao inventario (ou ao chao). */
    void stowCursor() {
        if (cursor == null) return;
        ItemStack c = cursor;
        cursor = null;
        give(c);
    }
}
