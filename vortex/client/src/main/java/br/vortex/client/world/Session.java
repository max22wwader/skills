package br.vortex.client.world;

import br.vortex.client.audio.Sounds;
import br.vortex.client.world.Particles.Look;
import br.vortex.client.world.Particles.P;
import br.vortex.combat.Effect;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.item.Inventory;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Mining;
import br.vortex.net.ChunkCodec;
import br.vortex.net.Connection;
import br.vortex.net.Fx;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.rpg.Skill;
import br.vortex.server.GameMode;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Fruit;
import br.vortex.world.Mat;
import br.vortex.world.World;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Uma partida em andamento vista pelo cliente: recebe o estado do servidor e envia intencoes. */
public final class Session {
    public record Line(String text, int color, long at) {}
    public record Mate(String name, int dim, double x, double y, double z, int hp) {}
    public record Place(String who, int dim, int x, int y, int z, String name, long until) {}
    /** Quanto tempo, em ticks, um lugar mostrado fica a vista. */
    private static final int PLACE_TIME = 2400;
    public record Toast(int kind, String title, String text, int item, long at) {}

    /** Botoes de um tick, ja traduzidos da entrada. */
    public static final class Controls {
        public double side, ahead;
        public boolean jump, sneak, run, attack, attackHit, use, useHit, pick;
    }

    public final Connection conn;
    public final Sounds sounds;
    public final Particles particles = new Particles();
    public final PlayerController me = new PlayerController();
    /** Canoa em que se rema (0 = a pe) e o casco previsto aqui. */
    public int mount;
    public final br.vortex.world.Hull hull = new br.vortex.world.Hull();
    /** Solavanco da camera: coice do arco, golpe, batida. Cai como mola amortecida. */
    public double jolt, oJolt, joltSpeed;
    public ClientWorld world = new ClientWorld(0);
    /** Muda a cada mundo novo; o renderizador recria as malhas. */
    public int worldSerial;
    /** Cacos, tombos, itens que rolam e aneis na agua. */
    public boolean physics = true;
    public final Ripples ripples = new Ripples();
    public final java.util.List<Treefall> falls = new java.util.ArrayList<>();
    public final Map<Integer, ClientEntity> entities = new HashMap<>();
    public int id = -1;
    public String worldName = "";
    public final Inventory inv = new Inventory();
    public ItemStack cursor;
    public ItemStack[] chest = {};
    /** Grade de criacao, com o que ela forma, e os itens que o jogador ja teve. */
    public final br.vortex.item.Container grid = new br.vortex.item.Container(9);
    public br.vortex.item.Recipes.Match match;
    public int[] seen = {};
    public final Cine cine = new Cine();
    public Packets.Stats stats = new Packets.Stats(20, 20, 20, 20, 100, 100, 50, 1, 0, 32, 1, 0, 0, new int[Skill.values().length], new int[0]);
    public GameMode mode = GameMode.SOBREVIVENCIA;
    public boolean op, joined, spawned, dead;
    public String deathCause = "", kick;
    public Packets.Open open;
    /** Nome do que esta aberto, para o alto da janela. */
    public String title = "";
    public Packets.Trades trades;
    public Packets.Marks marks;
    /** Marco de viagem recem-guardado, a espera de ir para o mapa. */
    public Packets.Marks charted;

    /** Quanto da encomenda ja esta em maos ou vencido. */
    public int errandHave() {
        var e = br.vortex.rpg.Errand.ALL.get(quests.errand());
        return Math.min(e.amount(), e.item() != null ? inv.count(e.item()) : quests.done());
    }
    public Packets.Env env = new Packets.Env(1000, 0, 0);
    public double time = 1000, rain, flash;
    public Packets.Quests quests = new Packets.Quests(0, 0, -1, 0);
    public Packets.Feats feats = new Packets.Feats(new int[0], new int[0]);
    /** Quando a conquista saiu, em segundos desde 1970; 0 = ainda nao. */
    public int when(br.vortex.rpg.Achievement a) { return a.ordinal() < feats.when().length ? feats.when()[a.ordinal()] : 0; }
    public int have(br.vortex.rpg.Achievement a) { return a.ordinal() < feats.have().length ? feats.have()[a.ordinal()] : 0; }
    public Packets.Roster roster = new Packets.Roster(new String[0], new int[0]);
    /** Os outros jogadores, mesmo longe; quem esta por perto usa a posicao exata. */
    public final List<Mate> mates = new ArrayList<>();
    /** Lugares que alguem mostrou ha pouco, o mais novo primeiro. */
    public final List<Place> places = new ArrayList<>();
    public final Deque<Line> chat = new ArrayDeque<>();
    public final List<Toast> toasts = new ArrayList<>();
    public long ticks;

    // mira e acao
    public World.Hit aim;
    public ClientEntity aimEntity;
    public double breaking, charge, eat;
    public int breakCooldown, swing, attackAge = 100, useCooldown;
    private int bx, by = -1, bz;
    public double hurtTime, shake, portal, reviveTime;
    public int reviveItem = -1;
    private int lastFlags = -1;
    private float hpBefore = 20;
    private long lastJump;
    private boolean jumpHeld;
    /** Acabou de atravessar: o redemoinho so volta a girar depois que o jogador sair dele. */
    private boolean crossed;
    public boolean autoJump;
    /** Outros jogadores e o proprio, para a camera em terceira pessoa. */
    public ClientEntity self;

    /** Assina o desafio do servidor; ausente quando ele ja conhece o jogador. */
    private final java.util.function.UnaryOperator<byte[]> sign;
    private boolean lit = true;

    public Session(Connection c, Sounds s, String name, br.vortex.net.Identity who, int view) {
        conn = c;
        sign = who::sign;
        sounds = s;
        c.send(new Packets.Hello(Packets.PROTOCOL, name, who.open(), view));
    }

    /** Partida cujo servidor ja conhece o jogador e manda a luz pronta: a do navegador. */
    public Session(Connection c, Sounds s) {
        conn = c;
        sign = null;
        sounds = s;
        lit = false;
        world = new ClientWorld(0, false);
    }

    /** So cai depois de lido tudo o que chegou: o motivo vem por ultimo. */
    public boolean open() { return !over; }
    public ItemStack held() { return inv.held(); }
    public int skill(Skill s) { return s.ordinal() < stats.skills().length ? stats.skills()[s.ordinal()] : 0; }
    public boolean creative() { return mode == GameMode.CRIATIVO; }
    public boolean ghost() { return mode == GameMode.ESPECTADOR; }
    public boolean survival() { return mode == GameMode.SOBREVIVENCIA || mode == GameMode.AVENTURA; }

    public int effect(Effect e) {
        int[] f = stats.effects();
        for (int i = 0; i + 2 < f.length; i += 3) if (f[i] == e.ordinal()) return Math.max(1, f[i + 2]);
        return 0;
    }

    // ---- recepcao

    private boolean over;

    /** Processa o que chegou, com teto de tempo para nao travar o quadro. */
    public void receive(double budgetMs) {
        long end = System.nanoTime() + (long) (budgetMs * 1e6);
        boolean live = conn.open();
        for (Packet p; (p = conn.poll()) != null; ) {
            // caiu: o terreno que ficou na fila nao serve mais, e a despedida pode estar depois dele
            if (!live && p instanceof Packets.ChunkData) continue;
            handle(p);
            if (System.nanoTime() > end) return;
        }
        over = !live;
    }

    private void newWorld(int dim) {
        crossed = portal > 0 || spawned;
        world = new ClientWorld(dim, lit);
        worldSerial++;
        entities.clear();
        falls.clear();
        particles.list.clear();
        spawned = false;
    }

    public void chunk(int dim, Chunk c) {
        if (dim != world.dim) newWorld(dim);
        world.addChunk(c);
    }

    private void handle(Packet m) {
        switch (m) {
            case Packets.Challenge p -> conn.send(new Packets.Proof(sign.apply(p.nonce())));
            case Packets.Welcome p -> {
                id = p.id();
                worldName = p.world();
                self = new ClientEntity(id, EntityType.JOGADOR, 0, 0, 0, 0, "", 0, 20, 20);
                self.local = true;
                joined = true;
            }
            case Packets.Feats p -> feats = p;
            case Packets.Looks p -> {
                ClientEntity e = p.id() == id ? self : entities.get(p.id());
                br.vortex.rpg.Look l = br.vortex.rpg.Look.parse(p.look());
                if (e != null && l != null) e.look = l;
            }
            case Packets.Kick p -> kick = p.reason();
            case Packets.ChunkData p -> {
                try {
                    chunk(p.dim(), ChunkCodec.decode(p.cx(), p.cz(), p.data()));
                } catch (IOException e) {
                    conn.close("Dados do mundo ilegíveis: " + e.getMessage());
                }
            }
            case Packets.ChunkDrop p -> world.removeChunk(p.cx(), p.cz());
            case Packets.BlockSet p -> world.set(p.x(), p.y(), p.z(), p.state());
            case Packets.Teleport p -> {
                if (p.dim() != world.dim) newWorld(p.dim());
                me.place(p.x(), p.y(), p.z(), p.yaw(), p.pitch());
                mount = 0;
                dead = false;
                if (cine.kind == Cine.Kind.MORTE) cine.stop();
                conn.send(new Packets.TpAck(p.seq()));
            }
            case Packets.Mount p -> {
                mount = p.id();
                me.flying = false;
                hull.crew(mount != 0);
                me.fall = 0;
                ClientEntity e = entities.get(mount);
                if (e != null) {
                    hull.pos(e.x, e.y, e.z);
                    hull.yaw = p.yaw();
                    hull.vx = hull.vy = hull.vz = hull.spin = 0;
                    me.place(e.x, e.y + br.vortex.world.Hull.SEAT, e.z, me.yaw, me.pitch);
                }
            }
            case Packets.Spawn p -> entities.put(p.id(), new ClientEntity(p.id(), EntityType.of(p.type()), p.x(), p.y(), p.z(), p.yaw(), p.name(), p.data(), p.hp(), p.maxHp()));
            case Packets.Despawn p -> {
                ClientEntity e = entities.get(p.id());
                if (e == null) break;
                if (p.kind() == 1 && e.type.living()) {
                    // monstros se desfazem no ar; os outros tombam
                    if (physics && e.dead == 0 && !e.type.monster()) e.corpse = new Corpse(e);
                    e.dead = Math.max(e.dead, 1);
                    voice(e, "morre");
                } else entities.remove(p.id());
            }
            case Packets.Moves p -> {
                for (int i = 0; i < p.ids().length; i++) {
                    ClientEntity e = entities.get(p.ids()[i]);
                    double[] x = p.xs();
                    if (e != null) e.target(x[i * 5], x[i * 5 + 1], x[i * 5 + 2], (float) x[i * 5 + 3], (float) x[i * 5 + 4]);
                }
            }
            case Packets.State p -> {
                ClientEntity e = entities.get(p.id());
                if (e == null) break;
                e.flags = p.flags();
                e.held = p.held();
                e.off = p.off();
                e.armor = p.armor();
                e.hp = p.hp();
                // quem sobe de nivel perto daqui passa do maximo que tinha ao aparecer
                e.maxHp = Math.max(e.maxHp, e.hp);
            }
            case Packets.Event p -> event(p);
            case Packets.Stats p -> {
                if (p.hp() < hpBefore - .01 && survival()) {
                    hurtTime = 1;
                    shake = Math.min(1, .25 + (hpBefore - p.hp()) / 14);
                    sounds.play("jogador_dano", me.x, me.y + 1.5, me.z, .9, 1);
                }
                hpBefore = p.hp();
                stats = p;
                int v = effect(Effect.VELOCIDADE), l = effect(Effect.LENTIDAO);
                me.boost = (1 + .18 * v) * (l > 0 ? Math.max(.4, 1 - .25 * l) : 1);
            }
            case Packets.Inv p -> {
                System.arraycopy(p.slots(), 0, inv.slots, 0, Math.min(p.slots().length, inv.slots.length));
                cursor = p.cursor();
                // com a rede atrasada, a mao do servidor pode ser mais velha que a escolha feita aqui
                if (ticks - lastSelect > 100) inv.selected = MathX.clamp(p.selected(), 0, 8);
            }
            case Packets.Open p -> {
                open = p;
                title = p.title();
                chest = p.slots();
            }
            case Packets.Bench p -> {
                System.arraycopy(p.slots(), 0, grid.slots, 0, Math.min(9, p.slots().length));
                match = br.vortex.item.Recipes.match(grid);
                seen = p.seen();
            }
            case Packets.Rest p -> {
                if (p.state() == 1) {
                    cine.sleep(p.x(), p.y(), p.z(), (long) time);
                    sounds.ui("rede");
                } else if (cine.kind == Cine.Kind.SONO) {
                    cine.start(Cine.Kind.DESPERTA);
                    if (p.state() == 2) sounds.ui("amanhece");
                }
            }
            case Packets.Slots p -> chest = p.slots();
            case Packets.Trades p -> trades = p;
            case Packets.Marks p -> {
                marks = p;
                if (p.fresh()) charted = p;
            }
            case Packets.Chat p -> say(p.text(), p.color());
            case Packets.Toast p -> {
                // um letreiro de lugar por vez: quem cruza duas regioes depressa ve so a ultima
                if (p.kind() == 1) toasts.removeIf(t -> t.kind() == 1);
                toasts.add(new Toast(p.kind(), p.title(), p.text(), p.item(), System.nanoTime()));
                sounds.ui(p.kind() == 2 ? "nivel" : p.kind() == 1 ? "lugar" : "aviso");
            }
            case Packets.Env p -> {
                env = p;
                if (Math.abs(p.time() - time) > 40) time = p.time();
            }
            case Packets.Fx p -> fx(p);
            case Packets.Sound p -> sounds.play(p.key(), p.x(), p.y(), p.z(), p.volume(), p.pitch());
            case Packets.Push p -> {
                me.vx = p.vx();
                me.vy = p.vy();
                me.vz = p.vz();
            }
            case Packets.Roster p -> roster = p;
            case Packets.Mates p -> {
                mates.clear();
                int[] a = p.at();
                for (int i = 0; i < p.names().length; i++) mates.add(new Mate(p.names()[i], a[i * 5], a[i * 5 + 1] + .5, a[i * 5 + 2], a[i * 5 + 3] + .5, a[i * 5 + 4]));
            }
            case Packets.Shown p -> {
                places.removeIf(q -> q.dim() == p.dim() && q.x() == p.x() && q.z() == p.z());
                places.add(0, new Place(p.who(), p.dim(), p.x(), p.y(), p.z(), p.name(), ticks + PLACE_TIME));
                if (places.size() > 6) places.remove(6);
                say(p.who() + " mostrou no mapa: " + p.name() + " (" + p.x() + ", " + p.y() + ", " + p.z() + ")", 0x8fd8e8);
                sounds.ui("aviso");
            }
            case Packets.Quests p -> quests = p;
            case Packets.Mode p -> {
                mode = GameMode.of(p.mode());
                op = p.op();
                hpBefore = 0;
            }
            case Packets.Dead p -> {
                dead = true;
                deathCause = p.cause();
                cine.start(Cine.Kind.MORTE);
                breaking = charge = eat = 0;
            }
            case Packets.Ping p -> conn.send(new Packets.Pong(p.stamp()));
            default -> conn.close("Mensagem desconhecida do servidor.");
        }
    }

    /** O jogador ja teve este item alguma vez? */
    public boolean met(br.vortex.item.Item i) { return (i.id >> 5) < seen.length && (seen[i.id >> 5] >> (i.id & 31) & 1) != 0; }

    /** Receita descoberta: ja teve todos os ingredientes, ou o proprio resultado. */
    public boolean knows(br.vortex.item.Recipe r) {
        if (creative() || met(r.out().item())) return true;
        for (ItemStack i : r.in()) if (!met(i.item())) return false;
        return true;
    }

    /** Onde o companheiro esta agora; null se noutra dimensao. */
    public double[] where(Mate m) {
        for (ClientEntity e : entities.values()) if (e.type == EntityType.JOGADOR && e.name.equals(m.name)) return e == self || e.dead > 0 ? null : new double[]{e.x, e.y, e.z};
        return m.dim == world.dim ? new double[]{m.x, m.y, m.z} : null;
    }

    public void say(String text, int color) {
        chat.addFirst(new Line(text, color, System.nanoTime()));
        while (chat.size() > 100) chat.removeLast();
    }

    private void voice(ClientEntity e, String mood) {
        double p = e.baby() ? 1.45 : 1;
        if (e.type == EntityType.JOGADOR) sounds.play("jogador_dano", e.x, e.y + 1.4, e.z, .8, 1);
        else if (e.type.living()) sounds.play("voz_" + e.type.key + (mood.equals("fala") ? "" : "_" + mood), e.x, e.y + e.type.h * .8, e.z, e.type.cat == EntityType.Cat.CHEFE ? 1.8 : 1, p * (.93 + particles.r.nextDouble() * .14));
    }

    private void event(Packets.Event p) {
        ClientEntity e = p.id() == id ? self : entities.get(p.id());
        if (e == null) return;
        switch (p.kind()) {
            case Fx.E_DANO -> {
                e.hurt = 9;
                if (e != self) voice(e, "dor");
            }
            case Fx.E_ATAQUE -> {
                e.swing = 8;
                if (e.type.monster() && e != self) sounds.play("ataque", e.x, e.y + 1, e.z, .6, e.type.h > 2 ? .7 : 1.1);
            }
            case Fx.E_AMOR -> particles.burst(Look.CORACAO, 0xffffff, e.x, e.y + e.type.h, e.z, 6, .35, .05, false);
            case Fx.E_VOZ -> voice(e, "fala");
            case Fx.E_RENASCE -> e.revive = 60;
            case Fx.E_FURIA -> {
                e.roar = 40;
                sounds.play("chefe", e.x, e.y + 2, e.z, 2, .85);
                particles.ring(0xff5a2a, e.x, e.y + .2, e.z, .8, 40);
            }
            default -> { }
        }
    }

    private static String matKey(Mat m) {
        return switch (m) {
            case TERRA -> "terra";
            case AREIA -> "areia";
            case MADEIRA -> "madeira";
            case FOLHA -> "folha";
            case VIDRO -> "vidro";
            case METAL -> "metal";
            case LAMA, AGUA -> "lama";
            default -> "pedra";
        };
    }

    private void fx(Packets.Fx f) {
        double x = f.x(), y = f.y(), z = f.z();
        Particles q = particles;
        switch (f.kind()) {
            case Fx.QUEBRA -> {
                Block b = Blocks.of(f.arg());
                if (physics && b.solid) {
                    q.shatter(b, x, y, z);
                    q.bits(b, x, y, z, 10, .42, .06);
                } else q.bits(b, x, y, z, 26, .42, .07);
                sounds.play("quebra_" + matKey(b.mat), x, y, z, .9, .95 + q.r.nextDouble() * .12);
            }
            case Fx.COLOCA -> sounds.play("coloca_" + matKey(Blocks.of(f.arg()).mat), x, y, z, .8, .95 + q.r.nextDouble() * .12);
            case Fx.FUMACA -> q.burst(Look.FUMACA, 0x9a948c, x, y, z, 10, .35, .03, false);
            case Fx.RAIO -> {
                flash = 1;
                lightning(x, y, z);
                sounds.play("trovao", x, y + 10, z, 3, .9 + q.r.nextDouble() * .2);
            }
            case Fx.NIVEL -> {
                q.spiral(0xffd84a, x, y - 1, z, .8, 2.2, 40);
                sounds.play("nivel", x, y, z, .7, 1);
            }
            case Fx.TOTEM -> {
                boolean baby = f.arg() >= 0 && f.arg() < Items.count() && Items.of(f.arg()).key.equals("totem_batata");
                q.spiral(baby ? 0xffd27a : 0x9affd8, x, y - 1, z, 1.1, 3, 110);
                q.ring(baby ? 0xffc04a : 0x6fe8c8, x, y - .8, z, .55, 48);
                if (baby) q.bits(Blocks.PALHA, x, y, z, 30, .3, .16);
                sounds.play(baby ? "totem_batata" : "renasce", x, y, z, 1.4, 1);
                if (me.dist2(x, y - 1, z) < 1.5) {
                    reviveTime = 1;
                    reviveItem = f.arg();
                }
            }
            case Fx.CORACAO -> q.burst(Look.CORACAO, 0xffffff, x, y, z, 5, .4, .04, false);
            case Fx.CHAMA -> flames(x, y, z, 6, .3);
            case Fx.VENENO -> q.burst(Look.BRILHO, 0x7ac74f, x, y, z, 14, .4, .05, true);
            case Fx.LUME -> q.burst(Look.BRILHO, 0x8df3f2, x, y, z, 14, .3, .09, true);
            case Fx.PORTAL -> {
                q.spiral(0xa07aff, x, y, z, 1.2, 2, 24);
                sounds.play("portal", x, y, z, .6, 1.2);
            }
            case Fx.CRITICO -> {
                q.burst(Look.ESTRELA, 0xfff0a0, x, y, z, 14, .3, .13, true);
                sounds.play("critico", x, y, z, .7, 1);
            }
            case Fx.IMPACTO -> q.burst(Look.PONTO, 0xe8d9a0, x, y, z, 8, .1, .08, false);
            case Fx.APRIMORA -> {
                q.burst(Look.ESTRELA, 0xffc04a, x, y, z, 24, .3, .12, true);
                sounds.play("forja", x, y, z, 1, 1);
            }
            case Fx.VAPOR -> {
                q.burst(Look.FUMACA, 0xe8f0f0, x, y, z, 16, .4, .05, false);
                sounds.play("chia", x, y, z, .8, 1);
            }
            case Fx.COLETA -> q.burst(Look.BRILHO, 0xfff2b0, x, y, z, 3, .15, .03, true);
            case Fx.FALHA -> {
                q.burst(Look.FUMACA, 0x4a4448, x, y, z, 14, .3, .04, false);
                sounds.play("falha", x, y, z, .8, 1);
            }
            case Fx.ONDA -> {
                q.ring(0xffa04a, x, y + .15, z, .9, 60);
                shake = Math.max(shake, 1 - Math.sqrt(me.dist2(x, y, z)) / 20);
                sounds.play("onda", x, y, z, 1.4, 1);
            }
            case Fx.ESCUDO -> {
                q.burst(Look.ESTRELA, 0xcfe8ff, x, y, z, 10, .15, .1, true);
                sounds.play("escudo", x, y, z, .9, .95 + q.r.nextDouble() * .1);
            }
            case Fx.TOMBA -> {
                int bx = MathX.floor(x), by = MathX.floor(y), bz = MathX.floor(z);
                sounds.play("arvore_range", x, y + 2, z, 1.3, .92 + q.r.nextDouble() * .16);
                Treefall t = new Treefall(world, br.vortex.world.Timber.of(world, bx, by, bz, br.vortex.world.Timber.log(f.arg())), bx, by, bz, br.vortex.world.Timber.yaw(f.arg()));
                if (t.parts.isEmpty()) return;
                if (physics) falls.add(t);
                else thud(t);
            }
            default -> { }
        }
    }

    /** Baque da arvore: estilhacos e folhas ao longo de onde ela deitou. */
    private void thud(Treefall t) {
        int step = Math.max(1, t.parts.size() / 40);
        for (int i = particles.r.nextInt(step); i < t.parts.size(); i += step) {
            Treefall.Part p = t.parts.get(i);
            double[] c = t.at(p.x() + .5, p.y() + .5, p.z() + .5, t.lean);
            particles.bits(Blocks.of(p.state()), c[0], c[1], c[2], 6, .5, .07);
        }
        double[] c = t.at(.5, t.tall * .6, .5, t.lean);
        sounds.play("arvore_tomba", c[0], c[1], c[2], 1.5, 1.15 - Math.min(.4, t.tall * .025));
        shake = Math.max(shake, Math.min(.7, t.tall * .06) - Math.sqrt(me.dist2(c[0], c[1], c[2])) / 24);
    }

    private void lightning(double x, double y, double z) {
        double px = x, pz = z;
        for (int i = 0; i < 70; i++) {
            px += particles.rnd(.7);
            pz += particles.rnd(.7);
            P p = particles.add(Look.BRILHO, px, y + i * .8, pz);
            p.color = 0xdfe8ff;
            p.size = .55f;
            p.gravity = 0;
            p.life = 6 + particles.r.nextInt(5);
            p.glow = true;
        }
    }

    public void flames(double x, double y, double z, int n, double spread) {
        for (int i = particles.count(n); i > 0; i--) {
            P p = particles.add(Look.CHAMA, x + particles.rnd(spread), y + particles.rnd(spread * .5), z + particles.rnd(spread));
            p.color = particles.r.nextBoolean() ? 0xffa02a : 0xff6a1a;
            p.vy = .02 + particles.r.nextDouble() * .03;
            p.gravity = -.001f;
            p.size = .06f + particles.r.nextFloat() * .05f;
            p.grow = -.003f;
            p.glow = true;
            p.life = 10 + particles.r.nextInt(12);
        }
    }

    // ---- tick de 50 ms

    private long lastSelect = -1000;

    /** Distancia e rumo de um marco, a partir do que esta aberto. */
    public static String way(Packets.Marks m, int i) {
        int[] a = m.at();
        double dx = a[i * 3] - a[m.here() * 3], dz = a[i * 3 + 2] - a[m.here() * 3 + 2];
        // norte = -Z, leste = +X
        String[] n = {"norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"};
        return MathX.blocks(Math.hypot(dx, dz)) + ", " + n[Math.floorMod((int) Math.round(Math.toDegrees(Math.atan2(dx, -dz)) / 45), 8)];
    }

    /** Os outros marcos, do mais perto ao mais longe. */
    public static List<Integer> others(Packets.Marks m) {
        int[] a = m.at();
        List<Integer> l = new ArrayList<>();
        for (int i = 0; i < m.names().length; i++) if (i != m.here()) l.add(i);
        l.sort(java.util.Comparator.comparingDouble(i -> Math.hypot(a[i * 3] - a[m.here() * 3], a[i * 3 + 2] - a[m.here() * 3 + 2])));
        return l;
    }

    public void select(int slot) {
        slot = Math.floorMod(slot, Inventory.HOTBAR);
        if (slot == inv.selected) return;
        inv.selected = slot;
        lastSelect = ticks;
        breaking = charge = eat = 0;
        attackAge = 0;
        conn.send(new Packets.Select(slot));
    }

    public void tick(Controls c) {
        ticks++;
        time++;
        if (!places.isEmpty()) places.removeIf(p -> p.until() < ticks);
        cine.tick();
        if (cine.holds()) c = new Controls();
        double wet = env.weather() == 0 || world.dim == 1 ? 0 : env.weather() == 1 ? .7 : 1;
        rain += MathX.clamp(wet - rain, -.012, .012);
        flash = Math.max(0, flash - .12);
        hurtTime = Math.max(0, hurtTime - .08);
        shake = Math.max(0, shake - .09);
        oJolt = jolt;
        joltSpeed = (joltSpeed - jolt * .34) * .62;
        jolt += joltSpeed;
        reviveTime = Math.max(0, reviveTime - .014);
        if (swing > 0) swing--;
        if (breakCooldown > 0) breakCooldown--;
        if (useCooldown > 0) useCooldown--;
        attackAge++;
        entities.values().removeIf(e -> {
            e.tick();
            if (e.corpse != null) e.corpse.tick(world);
            else stir(e);
            boolean gone = e.dead > e.linger();
            if (gone && e.corpse != null) particles.burst(Look.FUMACA, 0xd8d2c4, e.corpse.x, e.corpse.y + .3, e.corpse.z, 8, .3, .02, false);
            return gone;
        });
        if (self != null && spawned && !ghost()) stir(self);
        ripples.tick();
        for (Treefall t : falls) if (t.tick(world)) thud(t);
        falls.removeIf(Treefall::gone);
        particles.kx = me.x;
        particles.ky = ghost() ? -1e9 : me.y;
        particles.kz = me.z;
        particles.kvx = me.x - me.ox;
        particles.kvz = me.z - me.oz;
        particles.tick(world);
        if (!joined) return;
        int cx = MathX.floor(me.x) >> 4, cz = MathX.floor(me.z) >> 4;
        if (!spawned) {
            // so solta o jogador quando o chao em volta chegou
            spawned = world.ready(cx, cz);
            if (!spawned) return;
        }
        if (world.chunk(cx, cz) == null) return;
        move(dead ? new Controls() : c);
        look();
        act(dead ? new Controls() : c);
        boolean in = world.block(MathX.floor(me.x), MathX.floor(me.y), MathX.floor(me.z)) == Blocks.PORTAL || world.block(MathX.floor(me.x), MathX.floor(me.y - .3), MathX.floor(me.z)) == Blocks.PORTAL;
        if (!in) crossed = false;
        portal = MathX.clamp(portal + (in && !crossed ? .025 : -.06), 0, 1);
        self.x = me.x;
        self.y = me.y;
        self.z = me.z;
        self.yaw = me.yaw;
        self.pitch = me.pitch;
        self.held = held() == null ? -1 : held().item().id;
        self.off = inv.offhand() == null ? -1 : inv.offhand().item().id;
        for (int i = 0; i < 4; i++) self.armor[i] = inv.slots[Inventory.ARMOR + i] == null ? -1 : inv.slots[Inventory.ARMOR + i].item().id;
        self.flags = (me.sneaking ? Entity.F_AGACHADO : 0) | (me.blocking ? Entity.F_BLOQUEIO : 0) | (me.running ? Entity.F_CORRENDO : 0) | (effect(Effect.FOGO) > 0 ? Entity.F_FOGO : 0) | (mount != 0 ? Entity.F_SENTADO : 0);
        self.swing = swing;
        self.tick();
        self.owns(i -> inv.count(Items.of(i)) > 0);
    }

    private void move(Controls c) {
        boolean may = creative() || ghost();
        if (c.jump && !jumpHeld) {
            if (may && !ghost() && ticks - lastJump < 7) {
                me.flying = !me.flying;
                lastJump = -100;
            } else lastJump = ticks;
        }
        jumpHeld = c.jump;
        ItemStack h = held(), o = inv.offhand();
        boolean shield = h != null && h.item().kind == Item.Kind.ESCUDO || o != null && o.item().kind == Item.Kind.ESCUDO && (h == null || !consumes(h) && h.item().kind != Item.Kind.ARCO && h.item().block == null);
        me.blocking = c.use && shield && aimUsable() == null;
        me.eating = eat > 0 || charge > 0;
        double before = me.stepped;
        boolean wasWater = me.inWater;
        double vy = me.vy;
        if (mount != 0 && entities.get(mount) != null) row(c);
        else me.tick(world, c.side, c.ahead, c.jump, c.sneak, c.run, ghost(), may, may || stats.stamina() > 1 && stats.food() > 2, autoJump);
        int below = world.get(MathX.floor(me.x), MathX.floor(me.y - .1), MathX.floor(me.z));
        String mat = matKey(Blocks.of(below).mat);
        if (!ghost()) {
            if (Math.floor(before / 1.9) != Math.floor(me.stepped / 1.9) && !me.sneaking) sounds.play("passo_" + mat, me.x, me.y, me.z, me.running ? .55 : .38, .9 + particles.r.nextDouble() * .2);
            if (me.landed > 1) {
                sounds.play("passo_" + mat, me.x, me.y, me.z, Math.min(1, .4 + me.landed * .1), .75);
                if (me.landed > 3) {
                    shake = Math.max(shake, Math.min(.8, me.landed * .06));
                    particles.bits(Blocks.of(below == 0 ? Blocks.TERRA.id : below), me.x, me.y + .1, me.z, 12, .3, .06);
                }
            }
            if (me.running && me.onGround && ticks % 4 == 0 && below != 0) particles.bits(Blocks.of(below), me.x, me.y + .1, me.z, 1, .2, .04);
            if (me.inWater && !wasWater && vy < -.2) {
                sounds.play("mergulho", me.x, me.y, me.z, Math.min(1, -vy * 1.4), 1);
                for (int i = particles.count(22); i > 0; i--) {
                    P p = particles.add(Look.GOTA, me.x + particles.rnd(.4), me.y + .9, me.z + particles.rnd(.4));
                    p.color = 0xbfe6f0;
                    p.vx = particles.rnd(.1);
                    p.vy = .1 + particles.r.nextDouble() * .16;
                    p.vz = particles.rnd(.1);
                    p.size = .05f;
                }
            }
        }
        int f = (me.onGround ? 1 : 0) | (me.running ? 2 : 0) | (me.sneaking ? 4 : 0) | (me.flying ? 8 : 0) | (me.blocking ? 16 : 0);
        if (!dead && (Math.abs(me.x - me.ox) + Math.abs(me.y - me.oy) + Math.abs(me.z - me.oz) > 1e-5 || me.yaw != sentYaw || me.pitch != sentPitch || f != lastFlags || ticks % 20 == 0)) {
            lastFlags = f;
            sentYaw = me.yaw;
            sentPitch = me.pitch;
            conn.send(new Packets.Move(me.x, me.y, me.z, MathX.wrap(me.yaw), me.pitch, f));
        }
    }

    private float sentYaw, sentPitch;

    private void row(Controls c) {
        ClientEntity e = entities.get(mount);
        double turn = hull.yaw, was = Math.sin(hull.stroke);
        hull.tick(world, c.ahead, c.side);
        me.ride(hull, c.sneak);
        // o olhar acompanha o giro do casco
        me.yaw += MathX.wrap((float) (hull.yaw - turn));
        conn.send(new Packets.Row(hull.yaw, hull.lean));
        e.carry(hull);
        if (was <= 0 && Math.sin(hull.stroke) > 0) {
            sounds.play("agua", me.x, me.y, me.z, .3, 1.25 + particles.r.nextDouble() * .2);
            spray(e.stroke > 0 ? 1 : -1, 5, .05);
        }
        double v = Math.hypot(hull.vx, hull.vz);
        if (hull.afloat && v > .12 && ticks % 2 == 0) spray(0, 2, v * .3);
        if (hull.bump > .08) {
            shake = Math.max(shake, Math.min(.7, hull.bump * 2));
            jolt(hull.bump * 8);
            sounds.play("passo_madeira", me.x, me.y, me.z, Math.min(1, hull.bump * 4), .7);
        }
    }

    /** Aneis na agua por onde o corpo corta a superficie. */
    private void stir(ClientEntity e) {
        if (!physics || e.type == EntityType.BLOCO) return;
        double y = Ripples.surface(world, e.x, e.y, e.z, Math.max(.3, e.type.h));
        boolean in = !Double.isNaN(y), entered = in && !e.wet;
        double v = Math.hypot(e.x - e.ox, e.z - e.oz), d = me.dist2(e.x, e.y, e.z);
        e.wet = in;
        if (!in || d > 40 * 40) return;
        if (entered && e.age > 2) {
            double f = Math.min(1.5, .5 + (e.oy - e.y) * 2 + e.type.w * .3);
            ripples.add(e.x, e.z, y, f);
            if (e != self) for (int i = particles.count((int) (f * 8)); i > 0; i--) {
                P p = particles.add(Look.GOTA, e.x + particles.rnd(.3), y + .1, e.z + particles.rnd(.3));
                p.color = 0xcfeaf2;
                p.vx = particles.rnd(.07);
                p.vy = .07 + particles.r.nextDouble() * .12;
                p.vz = particles.rnd(.07);
                p.size = .04f;
            }
        } else if (v > .025 && (e.age + e.id) % 6 == 0) ripples.add(e.x, e.z, y, Math.min(1.1, .3 + v * 2.4 + e.type.w * .15));
    }

    /** Respingo do remo (lado -1 ou 1) ou da proa (0). */
    private void spray(int side, int n, double force) {
        double a = Math.toRadians(hull.yaw), fx = -Math.sin(a), fz = Math.cos(a), x = side == 0 ? hull.x + fx * 1.35 : hull.x - fz * side * .75 + fx * .3, z = side == 0 ? hull.z + fz * 1.35 : hull.z + fx * side * .75 + fz * .3;
        for (int i = particles.count(n); i > 0; i--) {
            P p = particles.add(Look.GOTA, x + particles.rnd(.25), hull.y + .2, z + particles.rnd(.25));
            p.color = 0xcfeaf2;
            p.vx = particles.rnd(force) + hull.vx * .5;
            p.vy = .04 + particles.r.nextDouble() * (force + .03);
            p.vz = particles.rnd(force) + hull.vz * .5;
            p.size = .04f;
        }
    }

    /** Empurra a camera para cima, em graus. */
    public void jolt(double force) { joltSpeed += force; }

    public double reach() { return held() == null ? 3.4 : held().item().reach; }

    /** Atualiza o que esta sob a mira. */
    public void look() {
        aim = null;
        aimEntity = null;
        if (dead || ghost()) return;
        double[] d = me.look();
        double ex = me.x, ey = me.y + me.eye, ez = me.z;
        aim = world.raycast(ex, ey, ez, d[0], d[1], d[2], creative() ? 6 : 5, false);
        // capim e flores nao protegem quem esta atras deles; o servidor julga do mesmo modo
        World.Hit wall = aim == null ? null : world.raycast(ex, ey, ez, d[0], d[1], d[2], creative() ? 6 : 5, true);
        double best = Math.min(wall == null ? 1e9 : wall.dist(), Math.max(reach(), 3.4) + .6);
        for (ClientEntity e : entities.values()) {
            if (!e.type.living() && e.type != EntityType.CANOA || e.dead > 0 || e.id == mount) continue;
            double t = hit(e, ex, ey, ez, d);
            if (t >= 0 && t < best) {
                best = t;
                aimEntity = e;
            }
        }
    }

    static double hit(ClientEntity e, double ox, double oy, double oz, double[] d) {
        double k = e.baby() ? .55 : 1, r = e.type.w * k / 2 + .1, lo = 0, hi = 1e9;
        double[] o = {ox, oy, oz}, a = {e.x - r, e.y - .05, e.z - r}, b = {e.x + r, e.y + e.type.h * k + .1, e.z + r};
        for (int i = 0; i < 3; i++) {
            if (Math.abs(d[i]) < 1e-9) {
                if (o[i] < a[i] || o[i] > b[i]) return -1;
                continue;
            }
            double p = (a[i] - o[i]) / d[i], q = (b[i] - o[i]) / d[i];
            lo = Math.max(lo, Math.min(p, q));
            hi = Math.min(hi, Math.max(p, q));
        }
        return lo <= hi ? lo : -1;
    }

    /** Fruta ou lavoura madura: um toque colhe, com qualquer coisa na mao. */
    public static boolean picks(int s) { return Blocks.ripe(s) || Fruit.is(Blocks.of(s)) && Fruit.ripe(s); }

    private Block aimUsable() {
        if (aim == null || aimEntity != null || me.sneaking) return null;
        int s = world.get(aim.x(), aim.y(), aim.z());
        return Blocks.of(s).usable || picks(s) ? Blocks.of(s) : null;
    }

    public static boolean consumes(ItemStack s) {
        Item i = s.item();
        return i.kind == Item.Kind.COMIDA || i.kind == Item.Kind.BEBIDA || i.kind == Item.Kind.CURA || i.food > 0;
    }

    private void punch() {
        if (swing == 0 || swing < 5) swing = 8;
        conn.send(new Packets.Swing());
    }

    /** Troca a aparencia: vale na hora aqui e segue para o servidor, que a guarda no mundo. */
    public void dress(br.vortex.rpg.Look l) {
        if (self != null) self.look = l;
        conn.send(new Packets.Dress(l.code()));
    }

    private void act(Controls c) {
        if (ghost()) return;
        ItemStack h = held();
        // ---- atacar e minerar
        if (c.attackHit && aimEntity != null) {
            punch();
            conn.send(new Packets.Attack(aimEntity.id));
            jolt(attackAge > 6 ? 1.1 : .5);
            attackAge = 0;
            breaking = 0;
            breakCooldown = 5;
        } else if (c.attackHit && aim == null) {
            punch();
            attackAge = 0;
            sounds.play("vento", me.x, me.y + 1.4, me.z, .3, 1);
        }
        if (c.attack && aim != null && aimEntity == null && mode != GameMode.AVENTURA) mine(h);
        else {
            breaking = 0;
            by = -1;
        }
        // ---- usar
        if (c.pick && aim != null) {
            Item i = Items.of(world.block(aim.x(), aim.y(), aim.z()));
            for (int s = 0; s < Inventory.HOTBAR; s++) if (inv.slots[s] != null && inv.slots[s].item() == i) {
                select(s);
                return;
            }
            if (creative()) conn.send(new Packets.CreativeTake(i.id));
        }
        if (h != null && h.item().kind == Item.Kind.ARCO) {
            if (c.use) charge = Math.min(1, charge + .055);
            else if (charge > 0) {
                conn.send(new Packets.Release((float) charge));
                jolt(1 + charge * 2.6);
                charge = 0;
            }
            return;
        }
        charge = 0;
        if (!c.use) {
            eat = 0;
            return;
        }
        if (c.useHit && aimEntity != null) {
            conn.send(new Packets.Interact(aimEntity.id));
            punch();
            useCooldown = 6;
            return;
        }
        boolean usable = aimUsable() != null, food = h != null && consumes(h) && !plants(h) && !pours(h);
        if (food && !usable) {
            if (!creative() && !h.item().helps(stats.food(), stats.water(), stats.hp(), stats.maxHp())) return;
            eat += 1 / 26.0;
            if (ticks % 5 == 0) {
                sounds.play(h.item().kind == Item.Kind.COMIDA ? "mastiga" : "beber", me.x, me.y + 1.5, me.z, .5, .95 + particles.r.nextDouble() * .1);
            }
            if (eat >= 1) {
                eat = 0;
                conn.send(new Packets.UseItem());
                useCooldown = 8;
            }
            return;
        }
        eat = 0;
        if ((useCooldown > 0 || once(h)) && !c.useHit) return;
        if (aim != null && aimEntity == null) {
            double hy = me.y + me.eye + me.look()[1] * aim.dist() - aim.y();
            conn.send(new Packets.UseBlock(aim.x(), aim.y(), aim.z(), aim.nx(), aim.ny(), aim.nz(), (float) hy));
            boolean acts = usable || h != null && (h.item().block != null || h.item().tool != br.vortex.world.ToolType.NENHUMA);
            if (acts || c.useHit) punch();
            useCooldown = usable ? 8 : 5;
        } else if (h != null && c.useHit || h != null && h.item().kind == Item.Kind.MAGIA) {
            conn.send(new Packets.UseItem());
            if (h.item().kind == Item.Kind.MAGIA) {
                punch();
                jolt(2.2);
            }
            useCooldown = Math.max(6, h.item().kind == Item.Kind.MAGIA ? h.item().cooldown : 6);
        }
    }

    /** Um uso por aperto: segurando, a porta bateria, a armadura voltaria e a cabaca encheria e derramaria sem parar. */
    private boolean once(ItemStack h) {
        Block b = aimUsable();
        if (b != null) return b.usable;
        return h != null && (h.item().kind == Item.Kind.ESPECIAL || h.item().kind == Item.Kind.ARMADURA || h.item().key.equals("cabaca_agua"));
    }

    /** Agachado, a agua da cabaca vai para o chao em vez da boca. */
    private boolean pours(ItemStack h) { return me.sneaking && aim != null && aimEntity == null && h.item().key.equals("cabaca_agua"); }

    /** Sementes comestiveis viram plantio quando se mira terra arada. */
    private boolean plants(ItemStack h) {
        return aim != null && world.block(aim.x(), aim.y(), aim.z()) == Blocks.TERRA_ARADA && List.of("batata", "raiz_mandioca", "espiga_milho", "grao_cafe").contains(h.item().key);
    }

    private void mine(ItemStack h) {
        if (breakCooldown > 0) return;
        int x = aim.x(), y = aim.y(), z = aim.z();
        Block b = world.block(x, y, z);
        if (x != bx || y != by || z != bz) {
            bx = x;
            by = y;
            bz = z;
            breaking = 0;
            conn.send(new Packets.BreakStart(x, y, z));
        }
        if (swing == 0) punch();
        if (creative()) {
            if (b != Blocks.ROCHA_RAIZ && !b.fluid()) finish(x, y, z);
            breakCooldown = 5;
            return;
        }
        double need = Mining.ticks(b, h, skill(Skill.GARIMPO));
        if (Double.isInfinite(need)) return;
        breaking += 1 / Math.max(1, need);
        if (ticks % 5 == 0) {
            sounds.play("bate_" + matKey(b.mat), x + .5, y + .5, z + .5, .5, .9 + breaking * .3);
            particles.bits(b, x + .5 + aim.nx() * .52, y + .5 + aim.ny() * .52, z + .5 + aim.nz() * .52, 3, .25, .04);
        }
        if (breaking >= 1) finish(x, y, z);
    }

    private void finish(int x, int y, int z) {
        conn.send(new Packets.BreakEnd(x, y, z));
        // previsao: o servidor devolve o bloco se recusar
        world.set(x, y, z, 0);
        breaking = 0;
        by = -1;
        breakCooldown = creative() ? 5 : 3;
    }

    /** Bloco em quebra {x,y,z} ou null. */
    public int[] cracking() { return breaking > 0 && by >= 0 ? new int[]{bx, by, bz} : null; }
}
