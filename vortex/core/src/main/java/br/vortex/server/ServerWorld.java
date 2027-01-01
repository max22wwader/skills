package br.vortex.server;

import br.vortex.entity.Crowd;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.FallingBlock;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.entity.Projectile;
import br.vortex.gen.Generator;
import br.vortex.gen.Placer;
import br.vortex.gen.Portals;
import br.vortex.gen.Saplings;
import br.vortex.item.Container;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Fx;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.save.Migration;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Dirty;
import br.vortex.world.Fruit;
import br.vortex.world.Mat;
import br.vortex.world.World;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.concurrent.ConcurrentLinkedQueue;

/** Uma dimensao simulada: chunks, entidades, fluidos, plantas e quedas. Usada so pela thread do servidor. */
public final class ServerWorld extends World {
    private record Due(long tick, long seq, int x, int y, int z) {}
    private record Ready(Chunk chunk, List<Placer.Spawn> spawns, boolean saved) {}

    public final GameServer server;
    public final Generator gen;
    public final SplittableRandom rng;
    private final List<Entity> entities = new ArrayList<>();
    private final List<Entity> incoming = new ArrayList<>();
    private final Map<Long, List<Tag>> dormant = new HashMap<>();
    private final Set<Long> populated = new HashSet<>();
    private final Set<Long> requested = new HashSet<>();
    private final ConcurrentLinkedQueue<Ready> ready = new ConcurrentLinkedQueue<>();
    private final Map<Long, Integer> idleChunks = new HashMap<>();
    private final PriorityQueue<Due> due = new PriorityQueue<>((a, b) -> a.tick != b.tick ? Long.compare(a.tick, b.tick) : Long.compare(a.seq, b.seq));
    private final Set<Long> dueSet = new HashSet<>();
    /** Blocos a reavaliar cujo chunk saiu da memoria, {x, y, z, ciclos que faltam}: esperam ele voltar. */
    private final Map<Long, List<int[]>> waiting = new HashMap<>();
    private long seq, ticks;
    final Spawner spawner = new Spawner(this);

    ServerWorld(GameServer s, int dim) {
        super(dim);
        server = s;
        gen = Generator.of(dim, s.config.seed, s.rules);
        rng = Hash.rng(s.config.seed, dim, (int) s.time, 77);
    }

    // ---- entidades

    public List<Entity> entities() { return entities; }

    public br.vortex.gen.Sites sites() { return gen instanceof br.vortex.gen.OverworldGen o ? o.sites() : ((br.vortex.gen.BraseiroGen) gen).sites(); }

    public List<ServerPlayer> players() {
        if (here == null) {
            List<ServerPlayer> l = new ArrayList<>();
            for (ServerPlayer p : server.players()) if (p.world == this) l.add(p);
            here = List.copyOf(l);
        }
        return here;
    }

    /** Lista pronta de quem esta aqui; null = refazer. */
    private List<ServerPlayer> here;

    /** Alguem entrou, saiu ou trocou de mundo. */
    void recount() { here = null; }

    public final Crowd crowd = new Crowd();

    public void spawn(Entity e) {
        incoming.add(e);
    }

    public Entity entity(int id) {
        for (Entity e : entities) if (e.id == id && !e.removed) return e;
        return null;
    }

    public ItemDrop drop(ItemStack s, double x, double y, double z) {
        if (s == null) return null;
        ItemDrop d = new ItemDrop(this, s);
        d.pos(x, y, z);
        d.vx = (rng.nextDouble() - .5) * .14;
        d.vz = (rng.nextDouble() - .5) * .14;
        d.vy = .16;
        spawn(d);
        return d;
    }

    /** Do entardecer ao fim da noite, quando as feras procuram mais longe. */
    public boolean dusk() { return dim == 0 && Math.floorMod(server.time, GameServer.DAY) > 11000 && Math.floorMod(server.time, GameServer.DAY) < 23200; }

    public boolean night() {
        long t = Math.floorMod(server.time, GameServer.DAY);
        return dim == 0 && t > 13000 && t < 23200;
    }

    // ---- mensagens

    /** Envia a quem ve a entidade. */
    public void track(Entity e, Packet p) {
        for (ServerPlayer q : players()) if (q == e || q.known.containsKey(e.id)) q.send(p);
    }

    /** Quem o via deixa de ver, uma vez so; se ele voltar, aparece de novo. */
    void vanish(ServerPlayer p, int kind) {
        for (ServerPlayer q : players()) if (q.known.remove(p.id) != null) q.send(new Packets.Despawn(p.id, kind));
    }

    public void near(double x, double y, double z, double radius, Packet p) {
        for (ServerPlayer q : players()) if (q.dist2(x, y, z) < radius * radius) q.send(p);
    }

    public void fx(int kind, double x, double y, double z, int arg) {
        near(x, y, z, 64, new Packets.Fx(kind, x, y, z, arg));
    }

    public void sound(String key, double x, double y, double z, float vol, float pitch) {
        near(x, y, z, 32 * Math.max(1, vol), new Packets.Sound(key, x, y, z, vol, pitch));
    }

    // ---- chunks

    /** Pede o chunk em segundo plano, do disco ou do gerador. */
    void requestAround(int x, int z, int radius) {
        for (int dx = -radius; dx <= radius; dx++) for (int dz = -radius; dz <= radius; dz++) request((x >> 4) + dx, (z >> 4) + dz);
    }

    void request(int cx, int cz) {
        long k = MathX.key(cx, cz);
        if (chunk(cx, cz) != null || !requested.add(k)) return;
        server.workers.execute(() -> ready.add(produce(cx, cz)));
    }

    /**
     * Pedacos alterados que sairam da memoria depois da ultima gravacao. So vao ao disco junto com os
     * seres e as mochilas: se o programa cair antes, tudo volta ao mesmo instante.
     */
    private final Map<Long, Tag> held = new java.util.concurrent.ConcurrentHashMap<>();

    private Ready produce(int cx, int cz) {
        Tag h = held.get(MathX.key(cx, cz));
        if (h != null) {
            Chunk c = SaveStore.decode(h, dim, cx, cz);
            if (c != null) return new Ready(c, List.of(), true);
        }
        if (server.store.hasChunk(dim, cx, cz)) {
            Chunk c = server.store.readChunk(dim, cx, cz);
            if (c != null) return new Ready(c, List.of(), true);
        }
        Generator.Result g = gen.generate(cx, cz);
        return new Ready(g.chunk(), g.spawns(), false);
    }

    /** Carrega na hora; usado no ponto de renascimento, em portais e nos testes. */
    public Chunk require(int cx, int cz) {
        Chunk c = chunk(cx, cz);
        if (c == null) install(produce(cx, cz));
        return chunk(cx, cz);
    }

    public void requireAround(int x, int z, int radius) {
        for (int dx = -radius; dx <= radius; dx++) for (int dz = -radius; dz <= radius; dz++) require((x >> 4) + dx, (z >> 4) + dz);
    }

    private void install(Ready r) {
        Chunk c = r.chunk;
        long k = MathX.key(c.cx, c.cz);
        requested.remove(k);
        if (chunk(c.cx, c.cz) != null) return;
        addChunk(c);
        // so lembra de quem tinha moradores: explorar longe nao pode inchar o arquivo do mundo
        if (!r.saved && !r.spawns.isEmpty() && populated.add(k)) {
            for (Placer.Spawn s : r.spawns) {
                Mob m = new Mob(this, EntityType.byKey(s.kind()));
                m.pos(s.x(), s.y() + .05, s.z());
                m.persistent = true;
                m.home(s.x(), s.y(), s.z());
                spawn(m);
            }
        }
        resume(c, r.saved);
        List<int[]> late = waiting.remove(k);
        if (late != null) for (int[] q : late) scheduleIn(q[0], q[1], q[2], q[3]);
        embers(c);
        List<Tag> l = dormant.remove(k);
        if (l != null) for (Tag t : l) wake(t);
    }

    /** A agua que corria quando o chunk saiu da memoria, ou parou na borda dele, volta a correr. */
    private void resume(Chunk c, boolean saved) {
        int bx = c.cx << 4, bz = c.cz << 4;
        if (saved) for (int i = 0, n = c.height() << 8; i < n; i++) {
            int s = c.at(i);
            if (Blocks.meta(s) != 0 && Blocks.of(s).fluid()) schedule(bx + (i & 15), i >> 8, bz + (i >> 4 & 15));
        }
        for (int d = 0; d < 4; d++) {
            Chunk n = chunk(c.cx + DX[d], c.cz + DZ[d]);
            if (n == null) continue;
            for (int y = 0, h = n.height(); y < h; y++) for (int i = 0; i < 16; i++) {
                int x = DX[d] == 0 ? i : DX[d] > 0 ? 0 : 15, z = DZ[d] == 0 ? i : DZ[d] > 0 ? 0 : 15, s = n.get(x, y, z);
                if (Blocks.meta(s) != 0 && Blocks.of(s).fluid()) schedule((n.cx << 4) + x, y, (n.cz << 4) + z);
            }
        }
    }

    private void wake(Tag t) {
        EntityType type = EntityType.byKey(t.s("t", ""));
        if (type == null) return;
        Entity e;
        if (type == EntityType.ITEM) {
            ItemStack s = Tag.stack(t.tag("item"));
            if (s == null) return;
            e = new ItemDrop(this, s);
        } else if (type == EntityType.CANOA) e = new br.vortex.entity.Canoe(this);
        else if (type.cat == EntityType.Cat.COISA || type == EntityType.JOGADOR) return;
        else e = new Mob(this, type);
        try {
            e.load(t);
        } catch (RuntimeException x) {
            server.fault("leitura de " + type, x);
            return;
        }
        spawn(e);
    }

    private static boolean keeps(Entity e) {
        return !e.removed && (e instanceof ItemDrop || e instanceof FallingBlock || e instanceof Projectile a && a.mine() || e instanceof br.vortex.entity.Canoe || e instanceof Mob m && (m.persistent || m.owner != null));
    }

    private static Tag kept(Entity e) { return (e instanceof FallingBlock f ? f.asDrop() : e instanceof Projectile a ? a.asDrop() : e).save(); }

    void loadState(Tag t) {
        if (t == null) return;
        vacant.addAll(t.list("vagas"));
        int[] p = t.ints("povoados");
        for (int i = 0; i + 1 < p.length; i += 2) populated.add(MathX.key(p[i], p[i + 1]));
        int[] q = t.ints("espera");
        for (int i = 0; i + 3 < q.length; i += 4) if (q[i + 1] >= 0 && q[i + 1] < H)
            waiting.computeIfAbsent(MathX.key(q[i] >> 4, q[i + 2] >> 4), k -> new ArrayList<>()).add(new int[]{q[i], q[i + 1], q[i + 2], MathX.clamp(q[i + 3], 1, 1200)});
        boolean old = t.i("formato", 1) < Migration.VERSION;
        if (old) for (Tag e : t.list("seres")) Migration.entity(e, dim);
        for (Tag e : t.list("seres")) dormant.computeIfAbsent(MathX.key(MathX.floor(e.d("x", 0)) >> 4, MathX.floor(e.d("z", 0)) >> 4), k -> new ArrayList<>()).add(e);
    }

    void save() {
        List<Tag> l = new ArrayList<>();
        for (Entity e : entities) if (keeps(e)) l.add(kept(e));
        for (Entity e : incoming) if (keeps(e)) l.add(kept(e));
        for (List<Tag> d : dormant.values()) l.addAll(d);
        int[] p = new int[populated.size() * 2];
        int i = 0;
        for (long k : populated) {
            p[i++] = MathX.keyX(k);
            p[i++] = MathX.keyZ(k);
        }
        server.store.writeLater("dim" + dim + "/estado.dat", new Tag().put("formato", Migration.VERSION).put("seres", l).put("vagas", new ArrayList<>(vacant)).put("povoados", p).put("espera", pending()));
        // primeiro os que sairam: um deles pode ter voltado e mudado de novo
        held.forEach((k, t) -> server.store.writeLater(SaveStore.chunkName(dim, MathX.keyX(k), MathX.keyZ(k)), t));
        held.clear();
        for (Chunk c : chunks()) if (c.modified) saveChunk(c);
    }

    /** O que ainda ia mudar sozinho: copa sem tronco, areia sem apoio, agua que ia correr. */
    private int[] pending() {
        thin();
        List<int[]> l = new ArrayList<>();
        for (Due d : due) {
            int s = loaded(d.x, d.z) ? get(d.x, d.y, d.z) : 0;
            // a agua corrente ja e reconhecida ao voltar (ver resume)
            if (Blocks.meta(s) != 0 && Blocks.of(s).fluid()) continue;
            l.add(new int[]{d.x, d.y, d.z, (int) Math.max(1, d.tick - ticks)});
        }
        for (List<int[]> w : waiting.values()) l.addAll(w);
        int[] o = new int[l.size() * 4];
        for (int i = 0; i < l.size(); i++) System.arraycopy(l.get(i), 0, o, i * 4, 4);
        return o;
    }

    private void saveChunk(Chunk c) {
        server.store.writeLater(SaveStore.chunkName(dim, c.cx, c.cz), SaveStore.encode(c));
        c.modified = false;
    }

    private boolean used(Chunk c) {
        for (ServerPlayer p : players()) {
            int r = p.view + 2;
            if (Math.abs(c.cx - (MathX.floor(p.x) >> 4)) <= r && Math.abs(c.cz - (MathX.floor(p.z) >> 4)) <= r) return true;
        }
        return false;
    }

    /** Descarrega chunks que ninguem usa ha alguns segundos. */
    private void unload() {
        // copia: no navegador o mapa nao aceita perder chunks durante a volta
        for (Chunk c : new ArrayList<>(chunks())) {
            if (used(c)) {
                if (!idleChunks.isEmpty()) idleChunks.remove(MathX.key(c.cx, c.cz));
                continue;
            }
            long k = MathX.key(c.cx, c.cz);
            if (idleChunks.merge(k, 1, Integer::sum) < 8) continue;
            idleChunks.remove(k);
            if (c.modified) held.put(k, SaveStore.encode(c));
            for (Entity e : entities) if (!(e instanceof ServerPlayer) && MathX.floor(e.x) >> 4 == c.cx && MathX.floor(e.z) >> 4 == c.cz) {
                if (keeps(e)) dormant.computeIfAbsent(k, q -> new ArrayList<>()).add(kept(e));
                e.removed = true;
            }
            removeChunk(c.cx, c.cz);
            if (!fires.isEmpty()) fires.values().removeIf(f -> f[0] >> 4 == c.cx && f[2] >> 4 == c.cz);
        }
    }

    // ---- simulacao

    void tick(long deadline) {
        ticks++;
        // ao menos um por tick, o resto conforme sobrar tempo
        for (Ready r = ready.poll(); r != null; r = ready.poll()) {
            install(r);
            if (System.nanoTime() > deadline) break;
        }
        thin();
        while (!due.isEmpty() && due.peek().tick <= ticks) {
            Due d = due.poll();
            dueSet.remove(pack(d.x, d.y, d.z));
            if (loaded(d.x, d.z)) update(d.x, d.y, d.z);
            else waiting.computeIfAbsent(MathX.key(d.x >> 4, d.z >> 4), k -> new ArrayList<>()).add(new int[]{d.x, d.y, d.z, 1});
        }
        randomTicks();
        entities.addAll(incoming);
        incoming.clear();
        crowd.begin(entities);
        for (Entity e : entities) {
            if (e.removed) continue;
            if (e instanceof ServerPlayer || loaded(MathX.floor(e.x), MathX.floor(e.z))) {
                try {
                    e.tick();
                } catch (RuntimeException x) {
                    server.fault(e.type + " em " + e.x + " " + e.y + " " + e.z, x);
                    if (e instanceof ServerPlayer p) p.conn.close("Algo deu errado com o seu personagem. Entre de novo no mundo.");
                    else {
                        e.removed = true;
                        continue;
                    }
                }
                crowd.moved(e);
            }
        }
        crowd.end();
        entities.removeIf(e -> e.removed && !(e instanceof ServerPlayer));
        if (ticks % 10 == 3) tidy();
        if (ticks % 20 == 7) spawner.run();
        if (ticks % 20 == 13) camp();
        if (ticks % 40 == 11) unload();
    }

    // ---- fogueiras

    /** Alcance do calor, em blocos. */
    public static final int WARM = 5;
    /** Fogueiras carregadas, acesas ou nao, para nao procurar bloco a bloco. */
    private final Map<Long, int[]> fires = new java.util.LinkedHashMap<>();

    /** As acesas, vistas uma vez por segundo. */
    private List<int[]> lit = List.of();

    /** Esta junto de uma fogueira acesa? */
    public boolean byFire(Entity e) { return heated(e, lit); }

    private static boolean campfire(Block b) { return b == Blocks.FOGUEIRA || b == Blocks.FOGUEIRA_APAGADA; }

    private void embers(Chunk c) {
        short[] bs = c.blocks;
        for (int i = 0; i < bs.length; i++) {
            int id = bs[i] & 1023;
            if (id != Blocks.FOGUEIRA.id && id != Blocks.FOGUEIRA_APAGADA.id) continue;
            int x = (c.cx << 4) + (i & 15), z = (c.cz << 4) + (i >> 4 & 15);
            fires.put(pack(x, i >> 8, z), new int[]{x, i >> 8, z});
        }
    }

    /** Chove em cima deste bloco? */
    public boolean rained(int x, int y, int z) { return dim == 0 && server.weather > 0 && skyLight(x, y + 1, z) == 15; }

    /** Uma vez por segundo: chuva apaga, morador reacende no tempo seco e quem descansa se aquece. */
    private void camp() {
        settle();
        if (fires.isEmpty()) {
            lit = List.of();
            for (ServerPlayer p : players()) p.warm(false);
            return;
        }
        // copia: trocar o bloco mexe no mapa
        lit = new ArrayList<>();
        for (int[] f : new ArrayList<>(fires.values())) {
            int x = f[0], y = f[1], z = f[2];
            boolean on = block(x, y, z) == Blocks.FOGUEIRA, turn = Math.floorMod(ticks / 20 + x + z, 4) == 0;
            if (on && rained(x, y, z)) {
                if (turn) {
                    set(x, y, z, Blocks.FOGUEIRA_APAGADA);
                    fx(Fx.VAPOR, x + .5, y + .5, z + .5, 0);
                    continue;
                }
            } else if (!on && turn && server.weather == 0 && tended(x, y, z)) {
                set(x, y, z, Blocks.FOGUEIRA);
                fx(Fx.CHAMA, x + .5, y + .4, z + .5, 0);
                on = true;
            }
            if (on) lit.add(f);
        }
        for (ServerPlayer p : players()) p.warm(heated(p, lit));
        if (!lit.isEmpty() && ticks % 80 == 13) for (Entity e : entities) if (e instanceof Mob m && m.warms() && heated(m, lit)) m.heal(1);
    }

    private static boolean heated(Entity e, List<int[]> lit) {
        for (int[] f : lit) if (e.dist2(f[0] + .5, f[1], f[2] + .5) <= WARM * WARM) return true;
        return false;
    }

    /** Casas cujo morador morreu, e quando chega o proximo. */
    private final List<Tag> vacant = new ArrayList<>();

    public void vacate(Mob m) { vacant.add(new Tag().put("t", m.type.key).put("x", m.homeX).put("y", m.homeY).put("z", m.homeZ).put("quando", server.time + GameServer.DAY)); }

    /** De dia, um dia depois, gente nova assume o oficio: a aldeia nao perde as trocas para sempre. */
    private void settle() {
        if (vacant.isEmpty() || night()) return;
        for (int i = vacant.size() - 1; i >= 0; i--) {
            Tag t = vacant.get(i);
            long due = t.l("quando", 0);
            // o relogio pode ter sido atrasado por comando
            if (due > server.time + GameServer.DAY) t.put("quando", server.time + GameServer.DAY);
            double x = t.d("x", 0), y = t.d("y", 0), z = t.d("z", 0);
            if (due > server.time || !loaded(MathX.floor(x), MathX.floor(z))) continue;
            EntityType k = EntityType.byKey(t.s("t", ""));
            if (k == null || k.cat != EntityType.Cat.NPC) {
                vacant.remove(i);
                continue;
            }
            Mob m = new Mob(this, k);
            m.pos(x, y + .05, z);
            // casa entulhada: espera abrirem lugar
            if (m.collides(this) || block(MathX.floor(x), MathX.floor(y), MathX.floor(z)).fluid()) continue;
            m.home(x, y, z);
            spawn(m);
            vacant.remove(i);
            for (ServerPlayer p : players()) if (p.dist2(m) < 48 * 48) p.message("Chegou gente nova na vizinhança: " + k.nome + ".", 0x8fe3b0);
        }
    }

    /** Ha morador por perto para cuidar do fogo? */
    private boolean tended(int x, int y, int z) {
        for (Entity e : entities) if (e instanceof Mob m && m.type.cat == EntityType.Cat.NPC && m.alive() && m.dist2(x + .5, y, z + .5) < 100) return true;
        return false;
    }

    // ---- itens demais no chao

    /** Teto de itens vivos no mundo e por chunk. */
    public static final int MAX_DROPS = 800, MAX_NEAR = 96;

    /** Passou do teto: junta os iguais do mesmo chunk e so entao descarta, do mais comum e velho ao mais novo. */
    private void tidy() {
        int all = 0;
        for (int i = 0; i < entities.size(); i++) if (entities.get(i) instanceof ItemDrop d && !d.removed) all++;
        if (all <= MAX_NEAR) return;
        Map<Long, List<ItemDrop>> at = new HashMap<>();
        all = 0;
        for (Entity e : entities) if (e instanceof ItemDrop d && !d.removed) {
            at.computeIfAbsent(MathX.key(MathX.floor(d.x) >> 4, MathX.floor(d.z) >> 4), k -> new ArrayList<>()).add(d);
            all++;
        }
        List<ItemDrop> left = new ArrayList<>();
        for (List<ItemDrop> l : at.values()) {
            if (l.size() > MAX_NEAR || all > MAX_DROPS) {
                for (int i = 0; i < l.size(); i++) for (int j = i + 1; j < l.size() && !l.get(i).removed; j++) l.get(i).absorb(l.get(j));
                l.removeIf(d -> d.removed);
                discard(l, l.size() - MAX_NEAR);
            }
            left.addAll(l);
        }
        discard(left, left.size() - MAX_DROPS);
    }

    private static void discard(List<ItemDrop> l, int n) {
        if (n <= 0) return;
        List<ItemDrop> q = new ArrayList<>();
        for (ItemDrop d : l) if (!d.precious()) q.add(d);
        q.sort((a, b) -> a.plain() != b.plain() ? a.plain() ? -1 : 1 : Integer.compare(b.age, a.age));
        for (int i = 0; i < Math.min(n, q.size()); i++) q.get(i).removed = true;
        l.removeIf(d -> d.removed);
    }

    void addPlayer(ServerPlayer p) {
        p.world = this;
        server.recount();
        p.removed = false;
        if (!entities.contains(p) && !incoming.contains(p)) incoming.add(p);
    }

    void removePlayer(ServerPlayer p) {
        entities.remove(p);
        incoming.remove(p);
    }

    public Container container(int x, int y, int z) {
        Chunk c = chunkAt(x, z);
        if (c == null || block(x, y, z) != Blocks.BAU) return null;
        return c.containers.computeIfAbsent(Chunk.idx(x, y, z), k -> new Container(27));
    }

    public void touch(int x, int z) {
        Chunk c = chunkAt(x, z);
        if (c != null) c.modified = true;
    }

    /** Quem monta as malhas direto deste mundo anota aqui o que mudou. */
    public Dirty watch;

    @Override
    public void addChunk(Chunk c) {
        super.addChunk(c);
        if (watch != null) watch.added(this, c);
    }

    @Override
    protected void lightChanged(int x, int y, int z) { if (watch != null) watch.touch(x, y, z); }

    @Override
    protected void changed(int x, int y, int z, int old, int state) {
        touch(x, z);
        if (watch != null) watch.touch(x, y, z);
        Packets.BlockSet p = new Packets.BlockSet(x, y, z, state);
        long k = MathX.key(x >> 4, z >> 4);
        for (ServerPlayer q : players()) if (q.sent.contains(k)) q.send(p);
        if (Blocks.of(old) == Blocks.BAU && Blocks.of(state) != Blocks.BAU) {
            Container c = chunkAt(x, z).containers.remove(Chunk.idx(x, y, z));
            if (c != null) for (ItemStack s : c.slots) drop(s, x + .5, y + .5, z + .5);
        }
        if (campfire(Blocks.of(state))) fires.put(pack(x, y, z), new int[]{x, y, z});
        else if (campfire(Blocks.of(old))) fires.remove(pack(x, y, z));
        // a escada cai quando a parede dela sai; as de palafita nascem soltas e ficam
        if (Blocks.of(old).solid && !Blocks.of(state).solid) for (int d = 0; d < 4; d++) {
            int s = get(x + DX[d], y, z + DZ[d]);
            if (Blocks.of(s) == Blocks.ESCADA_MAO && Blocks.meta(s) == LADDER[d]) breakNaturally(x + DX[d], y, z + DZ[d]);
        }
        if (Blocks.of(old) == Blocks.PEDRA_VORTICE) Portals.check(this, x, y, z);
        schedule(x, y, z);
        schedule(x + 1, y, z);
        schedule(x - 1, y, z);
        schedule(x, y + 1, z);
        schedule(x, y - 1, z);
        schedule(x, y, z + 1);
        schedule(x, y, z - 1);
    }

    private static long pack(int x, int y, int z) {
        return (long) (x & 0x3ffffff) << 34 | (long) (z & 0x3ffffff) << 8 | y & 0xff;
    }

    private void schedule(int x, int y, int z) {
        if (y < 0 || y >= H) return;
        Block b = block(x, y, z);
        int delay = b == Blocks.AGUA ? 4 : b == Blocks.LAVA ? dim == 1 ? 8 : 16 : b.falls ? 2 : b.needsGround || b == Blocks.TOCHA || b == Blocks.TOCHA_RITUAL || b == Blocks.PORTA ? 1 : Fruit.is(b) ? 2 : 0;
        if (delay > 0) scheduleIn(x, y, z, delay);
    }

    private void scheduleIn(int x, int y, int z, int delay) {
        if (dueSet.add(pack(x, y, z))) due.add(new Due(ticks + delay, seq++, x, y, z));
    }

    /** Reavalia um bloco apos mudanca nele ou no vizinho. */
    private void update(int x, int y, int z) {
        int s = get(x, y, z);
        Block b = Blocks.of(s);
        if (b.fluid()) flow(x, y, z, b, Blocks.meta(s));
        else if (b.falls) {
            Block u = block(x, y - 1, z);
            if (y > 0 && u.replaceable) {
                set(x, y, z, Blocks.AR);
                FallingBlock f = new FallingBlock(this, s);
                f.pos(x + .5, y, z + .5);
                spawn(f);
            }
        } else if (b == Blocks.TOCHA || b == Blocks.TOCHA_RITUAL) {
            int m = Blocks.meta(s);
            Block h = m == 1 ? block(x, y, z - 1) : m == 2 ? block(x, y, z + 1) : m == 3 ? block(x - 1, y, z) : m == 4 ? block(x + 1, y, z) : block(x, y - 1, z);
            if (!h.solid) breakNaturally(x, y, z);
        } else if (b == Blocks.PORTA) {
            boolean up = (Blocks.meta(s) & 8) != 0;
            if (block(x, up ? y - 1 : y + 1, z) != Blocks.PORTA || !up && !block(x, y - 1, z).solid) {
                if (up) set(x, y, z, Blocks.AR);
                else breakNaturally(x, y, z);
            }
        } else if (b.needsGround) {
            Block u = block(x, y - 1, z);
            if (!u.solid && !(b == Blocks.CANA && u == Blocks.CANA)) breakNaturally(x, y, z);
        } else if (Fruit.is(b)) {
            if (!Fruit.held(this, x, y, z)) breakNaturally(x, y, z);
        } else if (b.key.startsWith("folha") && !Blocks.placed(s) && !supported(x, y, z)) breakNaturally(x, y, z);
    }

    /** Folha que desceu com a arvore: solta o que soltaria, sem estalo proprio. */
    void fallen(int x, int y, int z) {
        Block b = block(x, y, z);
        if (!b.key.startsWith("folha")) return;
        for (ItemStack s : drops(b, Blocks.meta(get(x, y, z)), null, 0)) drop(s, x + .5, y + .3, z + .5);
        drop(seedling(x, y, z), x + .5, y + .3, z + .5);
        set(x, y, z, Blocks.AR);
    }

    public void breakNaturally(int x, int y, int z) {
        Block b = block(x, y, z);
        if (Fruit.is(b)) shed(x, y, z, 0);
        else for (ItemStack s : drops(b, Blocks.meta(get(x, y, z)), null, 0)) drop(s, x + .5, y + .3, z + .5);
        drop(seedling(x, y, z), x + .5, y + .3, z + .5);
        fx(Fx.QUEBRA, x + .5, y + .5, z + .5, b.id);
        set(x, y, z, Blocks.AR);
    }

    /** Fruta madura se solta do ponto exato em que esta desenhada e cai a prumo. */
    private void shed(int x, int y, int z, double extra) {
        int s = get(x, y, z);
        Fruit.Pose at = Fruit.pose(x, y, z);
        for (ItemStack i : drops(Blocks.of(s), Blocks.meta(s), null, extra)) {
            ItemDrop d = new ItemDrop(this, i);
            d.pos(x + at.x(), y + at.y() - d.h, z + at.z());
            d.yaw = at.yaw();
            // tempo de ver a queda antes de poder pegar
            d.pickDelay = 20;
            spawn(d);
        }
    }

    /** Colhe a fruta madura, que volta a ser flor. p = quem colheu, ou null. */
    public boolean pick(int x, int y, int z, ServerPlayer p) {
        int s = get(x, y, z);
        Block b = Blocks.of(s);
        if (!Fruit.is(b) || !Fruit.ripe(s)) return false;
        shed(x, y, z, p == null ? 0 : .1 * p.skill(br.vortex.rpg.Skill.ROCA));
        set(x, y, z, Blocks.state(b, Fruit.FLOR));
        sound("passo_folha", x + .5, y + .5, z + .5, .8f, 1.3f);
        if (p != null) p.journal.picked(b);
        return true;
    }

    /** Folha as vezes solta a muda da sua arvore: o ipe pela flor, as outras pela fruta mais perto. */
    ItemStack seedling(int x, int y, int z) {
        Block leaf = block(x, y, z);
        if (!leaf.key.startsWith("folha") || Blocks.placed(get(x, y, z)) || rng.nextDouble() >= .05) return null;
        if (leaf.key.startsWith("folha_ipe")) return new ItemStack(Items.of(Blocks.MUDA_IPE), 1);
        Block best = null;
        int bd = 99;
        for (int dy = -4; dy <= 4; dy++) for (int dz = -5; dz <= 5; dz++) for (int dx = -5; dx <= 5; dx++) {
            int d = dx * dx + dy * dy + dz * dz;
            Block m = d < bd ? Saplings.from(block(x + dx, y + dy, z + dz)) : null;
            if (m == null) continue;
            bd = d;
            best = m;
        }
        return best == null ? null : new ItemStack(Items.of(best), 1);
    }

    /** Ate onde a copa se estende do tronco, de folha em folha: a araucaria e a samauma passam dos 4 blocos. */
    private static final int CROWN = 6, NEAR = 4;
    /** Toros tirados neste ciclo, {x, y, z}. */
    private final List<int[]> stumps = new ArrayList<>();
    /** Os tirados ha pouco, {x, y, z, tick}: quem corta toro a toro ainda esta na mesma arvore. */
    private final List<int[]> felled = new ArrayList<>();

    /** Ao cair um tronco, as folhas em volta sao verificadas aos poucos. */
    public void logRemoved(int x, int y, int z) { stumps.add(new int[]{x, y, z}); }

    /** Uma conta so para todos os toros de uma arvore: derruba-la inteira tira dezenas no mesmo ciclo. */
    void thin() {
        if (stumps.isEmpty()) return;
        felled.removeIf(c -> (int) ticks - c[3] > 600);
        for (int[] c : stumps) felled.add(new int[]{c[0], c[1], c[2], (int) ticks});
        while (!stumps.isEmpty()) {
            int[] a = stumps.get(0);
            List<int[]> cut = new ArrayList<>();
            stumps.removeIf(c -> Math.abs(c[0] - a[0]) <= 16 && Math.abs(c[2] - a[2]) <= 16 && cut.add(c));
            List<int[]> all = new ArrayList<>();
            for (int[] c : felled) if (Math.abs(c[0] - a[0]) <= 16 && Math.abs(c[2] - a[2]) <= 16 && c[1] >= 0) all.add(c);
            thin(cut, all);
        }
    }

    /**
     * A ponta de copa larga, longe de qualquer tronco, so cai se era de um destes: cortar uma arvore nao desfolha a
     * vizinha em pe.
     */
    private void thin(List<int[]> cut, List<int[]> all) {
        int pad = 2 * CROWN, x0 = Integer.MAX_VALUE, y0 = x0, z0 = x0, x1 = Integer.MIN_VALUE, y1 = x1, z1 = x1;
        for (int[] c : all) {
            x0 = Math.min(x0, c[0] - pad);
            x1 = Math.max(x1, c[0] + pad);
            y0 = Math.min(y0, c[1] - pad);
            y1 = Math.max(y1, c[1] + pad);
            z0 = Math.min(z0, c[2] - pad);
            z1 = Math.max(z1, c[2] + pad);
        }
        y0 = Math.max(0, y0);
        y1 = Math.min(H - 1, y1);
        // uma moldura vazia dispensa conferir as bordas
        int w = x1 - x0 + 3, d = z1 - z0 + 3, layer = w * d;
        boolean[] leaf = new boolean[layer * (y1 - y0 + 3)];
        List<int[]> logs = new ArrayList<>();
        for (int y = y0; y <= y1; y++) for (int z = z0; z <= z1; z++) for (int x = x0; x <= x1; x++) {
            int s = get(x, y, z);
            if (s == 0) continue;
            Block b = Blocks.of(s);
            if (isLog(b)) logs.add(new int[]{x, y, z});
            else leaf[(y - y0 + 1) * layer + (z - z0 + 1) * w + x - x0 + 1] = b.key.startsWith("folha") && !Blocks.placed(s);
        }
        int[] mine = crown(leaf, all, x0, y0, z0, w, layer), other = crown(leaf, logs, x0, y0, z0, w, layer);
        for (int y = Math.max(1, y0); y <= y1; y++) for (int z = z0; z <= z1; z++) for (int x = x0; x <= x1; x++) {
            int i = (y - y0 + 1) * layer + (z - z0 + 1) * w + x - x0 + 1;
            if (!leaf[i] || !within(cut, x, y, z, CROWN)) continue;
            // com o miolo da copa ja caido, a ponta nao tem mais caminho: vale a distancia em linha reta
            boolean keep = mine[i] == 0 ? other[i] > 0 && gap(logs, x, y, z) <= gap(all, x, y, z) : other[i] > 0 && other[i] <= mine[i];
            if (keep && !within(logs, x, y, z, NEAR)) continue;
            scheduleIn(x, y, z, 20 + rng.nextInt(180));
        }
    }

    private static int gap(List<int[]> l, int x, int y, int z) {
        int best = Integer.MAX_VALUE;
        for (int[] c : l) best = Math.min(best, Math.max(Math.abs(c[1] - y), Math.max(Math.abs(c[0] - x), Math.abs(c[2] - z))));
        return best;
    }

    private static boolean within(List<int[]> l, int x, int y, int z, int r) {
        for (int[] c : l) if (Math.abs(c[0] - x) <= r && Math.abs(c[1] - y) <= r && Math.abs(c[2] - z) <= r) return true;
        return false;
    }

    /** Passos de folha em folha desde o toro mais perto, mais 1; 0 = passa de CROWN. */
    private static int[] crown(boolean[] leaf, List<int[]> from, int x0, int y0, int z0, int w, int layer) {
        int[] o = new int[leaf.length], q = new int[leaf.length];
        int head = 0, tail = 0;
        for (int[] c : from) {
            int i = (c[1] - y0 + 1) * layer + (c[2] - z0 + 1) * w + c[0] - x0 + 1;
            if (o[i] == 0) q[tail++] = i;
            o[i] = 1;
        }
        while (head < tail) {
            int i = q[head++];
            if (o[i] > CROWN) break;
            for (int dy = -layer; dy <= layer; dy += layer) for (int dz = -w; dz <= w; dz += w) for (int dx = -1; dx <= 1; dx++) {
                int n = i + dy + dz + dx;
                if (!leaf[n] || o[n] != 0) continue;
                o[n] = o[i] + 1;
                q[tail++] = n;
            }
        }
        return o;
    }

    private boolean supported(int x, int y, int z) {
        for (int dy = -4; dy <= 4; dy++)
            for (int dz = -4; dz <= 4; dz++)
                for (int dx = -4; dx <= 4; dx++) if (block(x + dx, y + dy, z + dz).key.startsWith("tronco")) return true;
        return false;
    }

    /** Itens que um bloco solta com a ferramenta dada. */
    public List<ItemStack> drops(Block b, int meta, ItemStack tool, double extra) {
        List<ItemStack> l = new ArrayList<>();
        if (b.tier > 0 && (tool == null || tool.item().tool != b.tool || tool.item().tier < b.tier)) return l;
        if (Fruit.is(b) && !Fruit.ripe(Blocks.state(b, meta))) return l;
        boolean whole = (b.key.startsWith("folha") || b == Blocks.SAMAMBAIA || b == Blocks.CAPIM_DOURADO) && tool != null && tool.item().tool == br.vortex.world.ToolType.FOICE;
        // recolher o que se pos devolve so ele: com o extra, por e quebrar renderia fibra, galho e silex sem fim
        if (Blocks.placed(Blocks.state(b, meta)) && (whole || b == Blocks.CASCALHO)) {
            l.add(ItemStack.of(b.key, 1));
            return l;
        }
        if (b.stages > 0) {
            boolean ripe = meta >= b.stages - 1;
            l.add(ItemStack.of(b.drop, ripe ? 2 + rng.nextInt(2) + (rng.nextDouble() < extra ? 2 : 0) : 1));
            return l;
        }
        String k = b.drop == null ? b.key : b.drop;
        if (!k.isEmpty()) {
            int n = b.dropMin + rng.nextInt(b.dropMax - b.dropMin + 1);
            if ((b.xp > 0 || Fruit.is(b)) && rng.nextDouble() < extra) n++;
            if (n > 0) l.add(ItemStack.of(k, n));
        }
        if (b.bonus != null && rng.nextDouble() < b.bonusChance) l.add(ItemStack.of(b.bonus, 1));
        if (whole) l.add(ItemStack.of(b.key, 1));
        return l;
    }

    // ---- fluidos: meta 0 nascente, 1-7 corrente cada vez mais rasa, 8 coluna em queda

    private void flow(int x, int y, int z, Block f, int m) {
        int step = f == Blocks.LAVA && dim == 0 ? 2 : 1;
        if (dim == 1 && f == Blocks.AGUA) {
            fx(Fx.VAPOR, x + .5, y + .5, z + .5, 0);
            set(x, y, z, Blocks.AR);
            return;
        }
        if (react(x, y, z, f, m)) return;
        if (m != 0) {
            int want = 99, springs = 0;
            if (block(x, y + 1, z) == f) want = 8;
            else for (int d = 0; d < 4; d++) {
                int n = get(x + DX[d], y, z + DZ[d]);
                if (Blocks.of(n) != f) continue;
                int l = Blocks.meta(n);
                if (l == 0) springs++;
                want = Math.min(want, (l == 8 ? 0 : l) + step);
            }
            Block under = block(x, y - 1, z);
            if (f == Blocks.AGUA && springs >= 2 && (under.solid || under == f && Blocks.meta(get(x, y - 1, z)) == 0)) want = 0;
            if (want > 8 || want == 8 && block(x, y + 1, z) != f) want = -1;
            if (want != m) {
                set(x, y, z, want < 0 ? 0 : Blocks.state(f, want));
                if (want < 0) return;
                m = want;
            }
        }
        int us = get(x, y - 1, z);
        Block u = Blocks.of(us);
        if (y > 0 && u.replaceable && !u.fluid()) {
            wash(x, y - 1, z, f, 8);
            if (m != 0) return;
        } else if (u.fluid() && u != f) {
            if (!react(x, y - 1, z, u, Blocks.meta(us))) {
                // lava que cai na agua endurece a agua debaixo dela
                set(x, y - 1, z, Blocks.PEDRA_SOLTA);
                fx(Fx.VAPOR, x + .5, y, z + .5, 0);
            }
            return;
        } else if (u == f && m != 0) return;
        int next = (m == 8 ? 0 : m) + step;
        if (next > 7) return;
        for (int d = 0; d < 4; d++) {
            int nx = x + DX[d], nz = z + DZ[d];
            if (!loaded(nx, nz)) continue;
            int n = get(nx, y, nz);
            Block b = Blocks.of(n);
            if (b.fluid() ? b == f && Blocks.meta(n) != 8 && Blocks.meta(n) > next : b.replaceable) wash(nx, y, nz, f, next);
        }
    }

    private static final int[] DX = {1, -1, 0, 0}, DZ = {0, 0, 1, -1};
    /** Lado da escada que se apoia no bloco, para cada vizinho de DX e DZ. */
    private static final int[] LADDER = {3, 4, 1, 2};

    private void wash(int x, int y, int z, Block f, int meta) {
        Block b = block(x, y, z);
        if (b != Blocks.AR && !b.fluid()) breakNaturally(x, y, z);
        set(x, y, z, Blocks.state(f, meta));
    }

    /** Agua encontra lava: endurece. */
    private boolean react(int x, int y, int z, Block f, int m) {
        if (f != Blocks.LAVA) return false;
        for (int d = 0; d < 5; d++) {
            Block n = d == 4 ? block(x, y + 1, z) : block(x + DX[d], y, z + DZ[d]);
            if (n != Blocks.AGUA) continue;
            set(x, y, z, m == 0 ? Blocks.BASALTO : Blocks.PEDRA_SOLTA);
            fx(Fx.VAPOR, x + .5, y + 1, z + .5, 0);
            return true;
        }
        return false;
    }

    // ---- crescimento

    private static final boolean[] GROWS = new boolean[Blocks.count()];

    static {
        for (Block b : Blocks.all()) GROWS[b.id] = b.stages > 0 || b == Blocks.CANA || b == Blocks.TERRA || Fruit.is(b) || Saplings.is(b);
    }

    private void randomTicks() {
        for (Chunk c : chunks()) {
            short[] bs = c.blocks;
            for (int i = (bs.length >> 8) * 12 / 128; i > 0; i--) {
                int n = rng.nextInt(bs.length), s = bs[n];
                if (s == 0 || !GROWS[s & 1023]) continue;
                grow((c.cx << 4) + (n & 15), n >> 8, (c.cz << 4) + (n >> 4 & 15), Blocks.of(s & 0xffff));
                // a planta pode ter feito a coluna crescer
                bs = c.blocks;
            }
        }
    }

    /** Uma chance de crescimento para a planta. */
    public void grow(int x, int y, int z, Block b) {
        if (Fruit.is(b)) {
            // cada bloco e sorteado a cada 2700 ticks em media: 3 fases de 16000 dao uns 2 dias do botao a madura
            int f = Fruit.stage(get(x, y, z));
            if (!Fruit.held(this, x, y, z)) breakNaturally(x, y, z);
            else if (f != Fruit.MADURA && rng.nextInt(6) == 0 && supported(x, y, z)) set(x, y, z, Blocks.state(b, Fruit.next(f)));
            return;
        }
        int l = light(x, y + 1, z), lum = Math.max(l >> 12, Math.max(l & 15, l >> 4 & 15));
        if (lum < 8 || y >= H - 2) return;
        if (b == Blocks.TERRA) {
            if (!block(x, y + 1, z).opaque && block(x, y + 1, z).opacity == 0 && rng.nextInt(6) == 0)
                for (int d = 0; d < 4; d++) {
                    Block g = block(x + DX[d], y, z + DZ[d]);
                    if (g == Blocks.GRAMA || g == Blocks.GRAMA_MATA) {
                        set(x, y, z, g);
                        return;
                    }
                }
            return;
        }
        if (Saplings.is(b)) {
            if (rng.nextInt(4) == 0 && Saplings.grow(this, rng.split(), b, x, y, z, a -> living(a[0], a[1], a[2]))) {
                fx(Fx.COLOCA, x + .5, y + .5, z + .5, b.id);
                sound("passo_folha", x + .5, y + 2, z + .5, 1, .7f);
            }
            return;
        }
        if (b == Blocks.CANA) {
            if (block(x, y + 1, z) == Blocks.AR && !(block(x, y - 1, z) == Blocks.CANA && block(x, y - 2, z) == Blocks.CANA)) set(x, y + 1, z, Blocks.CANA);
            return;
        }
        int m = Blocks.meta(get(x, y, z));
        if (m >= b.stages - 1 || block(x, y - 1, z) != Blocks.TERRA_ARADA) return;
        if (watered(x, y - 1, z) || rng.nextInt(3) == 0) set(x, y, z, Blocks.state(b, m + 1));
    }

    private boolean living(int x, int y, int z) {
        for (Entity e : entities) if (e instanceof br.vortex.entity.Living l && l.alive() && e.intersects(x, y, z, Block.FULL)) return true;
        return false;
    }

    private boolean watered(int x, int y, int z) {
        for (int dx = -4; dx <= 4; dx++) for (int dz = -4; dz <= 4; dz++) if (block(x + dx, y, z + dz) == Blocks.AGUA) return true;
        return server.weather > 0;
    }

    public static boolean isLog(Block b) { return b.key.startsWith("tronco"); }

    public ItemStack asItem(Block b) { return new ItemStack(Items.of(b), 1); }
}
