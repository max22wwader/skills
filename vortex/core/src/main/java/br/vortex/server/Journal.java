package br.vortex.server;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.gen.BraseiroGen;
import br.vortex.gen.OverworldGen;
import br.vortex.gen.Sites;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Stat;
import br.vortex.save.Tag;
import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Shape;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.EnumMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** O que o jogador ja fez neste mundo: contas, coisas ja vistas, casas e conquistas. Toda conta sobe por aqui. */
public final class Journal {
    /** Data gravada quando a conquista e mais velha que o registro de datas. */
    static final int LONG_AGO = 1;
    private static final Achievement[] ALL = Achievement.values();
    private static final Stat[] STATS = Stat.values();
    private static final Map<Stat, List<Achievement>> BY = new EnumMap<>(Stat.class);

    static {
        for (Achievement a : ALL) BY.computeIfAbsent(a.stat, k -> new ArrayList<>()).add(a);
    }

    private final ServerPlayer p;
    private final int[] feats, counts;
    private final Map<Stat, Set<String>> sets = new EnumMap<>(Stat.class);
    private final Houses houses;
    private boolean dirty;
    private double walked, rowed;
    /** Noite (dia do mundo) a que MONSTROS_NOITE se refere. */
    private long night = -1;

    Journal(ServerPlayer p) {
        this.p = p;
        feats = p.feats;
        counts = p.counts;
        houses = new Houses(p);
    }

    private boolean real() { return !p.creative() && !p.spectator(); }

    public Set<String> seen(Stat s) { return sets.computeIfAbsent(s, k -> new LinkedHashSet<>()); }

    // ---- caminho unico das contas

    public void count(Stat s, int n) {
        if (n > 0 && real()) set(s, (int) Math.min(Integer.MAX_VALUE, (long) counts[s.ordinal()] + n));
    }

    /** Guarda o maior valor alcancado. */
    public void reach(Stat s, int v) {
        if (v > counts[s.ordinal()] && real()) set(s, v);
    }

    /** Conta cada chave uma vez so. Devolve se era novidade. */
    public boolean mark(Stat s, String key) {
        if (!real() || !seen(s).add(key)) return false;
        reach(s, seen(s).size());
        return true;
    }

    private void set(Stat s, int v) {
        int old = counts[s.ordinal()];
        counts[s.ordinal()] = v;
        for (Achievement a : BY.getOrDefault(s, List.of())) {
            if (feats[a.ordinal()] != 0) continue;
            dirty |= old < a.goal;
            if (v >= a.goal) earn(a);
        }
    }

    private void restart(Stat s) {
        if (counts[s.ordinal()] != 0) dirty = true;
        counts[s.ordinal()] = 0;
        sets.remove(s);
    }

    private static int now() { return (int) (System.currentTimeMillis() / 1000); }

    private void earn(Achievement a) {
        feats[a.ordinal()] = now();
        p.toast(5, a.nome, a.desc, Items.find(a.icon));
        p.gainXp(a.rarity.xp);
        send();
    }

    void send() {
        dirty = false;
        int[] have = new int[ALL.length];
        for (Achievement a : ALL) have[a.ordinal()] = feats[a.ordinal()] != 0 ? a.goal : Math.min(a.goal, counts[a.stat.ordinal()]);
        p.send(new Packets.Feats(feats.clone(), have));
    }

    void tick() {
        if (p.age % 4 == 0) houses.tick();
        if (p.age % 20 == 0 && counts[Stat.MONSTROS_NOITE.ordinal()] > 0 && !p.server.world(0).night()) restart(Stat.MONSTROS_NOITE);
        if (p.age % 20 == 0 && dirty) send();
    }

    // ---- acontecimentos

    /** Uma vez por segundo: lugar, altura e bichos em volta. */
    void look() {
        ServerWorld w = p.world;
        if (w.dim == 0) {
            if (p.y < 6) reach(Stat.FUNDO, 1);
            if (p.y > 150 && p.onGround) reach(Stat.CUME, 1);
        }
        Sites sites = w.gen instanceof OverworldGen o ? o.sites() : ((BraseiroGen) w.gen).sites();
        for (Sites.Site s : sites.near(MathX.floor(p.x) >> 4, MathX.floor(p.z) >> 4, 48)) {
            boolean village = s.kind().equals("aldeia");
            double r = village ? 32 : 16;
            if (Math.hypot(s.x() - p.x, s.z() - p.z) < r && Math.abs(s.y() - p.y) < 40) mark(village ? Stat.ALDEIAS : Stat.LUGARES, s.kind() + "@" + s.x() + "," + s.z());
        }
        for (Entity e : w.entities())
            if (e instanceof Mob m && m.type.cat == EntityType.Cat.ANIMAL && m.alive() && m.dist2(p) < 81 && !seen(Stat.ESPECIES).contains(m.type.key) && w.sees(p.x, p.y + 1.62, p.z, m.x, m.eyeY(), m.z)) mark(Stat.ESPECIES, m.type.key);
    }

    boolean biome(Biome b) { return mark(Stat.BIOMAS, b.name()); }

    /** Deslocamento aceito pelo servidor; teleporte nao passa por aqui. */
    void moved(double d, boolean canoe) {
        double t = (canoe ? rowed : walked) + d;
        int n = (int) t;
        if (canoe) rowed = t - n;
        else walked = t - n;
        count(canoe ? Stat.CANOA : Stat.CAMINHADA, n);
    }

    void placed(int x, int y, int z, Block b) {
        if (!real()) return;
        count(Stat.BLOCOS_POSTOS, 1);
        if (b.key.startsWith("muda_")) count(Stat.MUDAS, 1);
        if (b.shape == Shape.CROSS) return;
        mark(Stat.MATERIAIS_POSTOS, b.key);
        if (b.solid) houses.placed(x, y, z, b);
    }

    void gone(ServerWorld w, int x, int y, int z) { houses.gone(w, x, y, z); }

    void crafted(Recipe r) {
        Item i = r.out().item();
        count(Stat.FABRICADOS, 1);
        if (i.kind == Item.Kind.FERRAMENTA) mark(Stat.FERRAMENTAS, i.key.indexOf('_') < 0 ? i.key : i.key.substring(0, i.key.indexOf('_')));
        if (i.kind == Item.Kind.ARMADURA) mark(Stat.EQUIPAMENTOS, i.key);
        boolean v = i.key.contains("vortexita");
        for (ItemStack s : r.in()) v |= s.item().key.contains("vortexita");
        if (v) count(Stat.VORTEXITA, 1);
    }

    /** Receitas cujos ingredientes, ou o resultado, o jogador ja teve: a mesma regra do livro no cliente. */
    void recipes(java.util.BitSet met) { reach(Stat.RECEITAS, known(met)); }

    private static int known(java.util.BitSet met) {
        int n = 0;
        for (Recipe r : Recipes.all()) {
            boolean all = true;
            for (ItemStack i : r.in()) all &= met.get(i.item().id);
            if (all || met.get(r.out().item().id)) n++;
        }
        return n;
    }

    void picked(Block fruit) {
        count(Stat.FRUTAS, 1);
        mark(Stat.TIPOS_FRUTA, fruit.key);
    }

    void killed(Mob m) {
        if (m.type.monster()) {
            count(Stat.MONSTROS, 1);
            mark(Stat.TIPOS_MONSTRO, m.type.key);
            if (p.world.night()) {
                long d = p.server.time / GameServer.DAY;
                if (d != night) restart(Stat.MONSTROS_NOITE);
                night = d;
                count(Stat.MONSTROS_NOITE, 1);
            }
        }
        if (m.type.cat == EntityType.Cat.CHEFE) mark(Stat.CHEFES_SEM_CAIR, m.type.key);
        switch (m.type) {
            case ONCA -> count(Stat.ONCAS, 1);
            case GUARDIAO_BURITI -> count(Stat.GUARDIAO, 1);
            case MAE_BREU -> count(Stat.MAE_BREU, 1);
            case SENHOR_BRASEIRO -> count(Stat.SENHOR, 1);
            default -> { }
        }
    }

    void died() { restart(Stat.CHEFES_SEM_CAIR); }

    // ---- persistencia

    void save(Tag t) {
        Tag f = new Tag(), c = new Tag(), v = new Tag();
        for (Achievement a : ALL) if (feats[a.ordinal()] != 0) f.put(a.name(), feats[a.ordinal()]);
        for (Stat s : STATS) if (counts[s.ordinal()] != 0) c.put(s.name(), counts[s.ordinal()]);
        for (var e : sets.entrySet()) {
            List<Tag> l = new ArrayList<>();
            for (String k : e.getValue()) l.add(new Tag().put("k", k));
            v.put(e.getKey().name(), l);
        }
        t.put("conquistas", f).put("contas", c).put("conjuntos", v).put("noite", night);
        houses.save(t);
    }

    void load(Tag t, java.util.BitSet met) {
        Tag f = t.tag("conquistas"), c = t.tag("contas"), v = t.tag("conjuntos");
        if (f == null && c == null) old(t, met);
        // valor ausente, negativo ou de outro tipo vale zero
        if (f != null) for (Achievement a : ALL) feats[a.ordinal()] = Math.max(0, f.i(a.name(), 0));
        if (c != null) for (Stat s : STATS) counts[s.ordinal()] = Math.max(0, c.i(s.name(), 0));
        if (v != null) for (Stat s : STATS) for (Tag k : v.list(s.name())) if (!k.s("k", "").isEmpty()) seen(s).add(k.s("k", ""));
        night = t.l("noite", -1);
        houses.load(t);
        // conta e conquista sempre de acordo, sem premio: quem ja ganhou nao ganha de novo
        for (Achievement a : ALL) {
            int s = a.stat.ordinal();
            boolean resets = a.stat == Stat.MONSTROS_NOITE || a.stat == Stat.CHEFES_SEM_CAIR;
            if (feats[a.ordinal()] != 0 && !resets) counts[s] = Math.max(counts[s], a.goal);
            else if (feats[a.ordinal()] == 0 && counts[s] >= a.goal) feats[a.ordinal()] = LONG_AGO;
        }
    }

    /** Mundos ate a 0.17: conquistas em bits e contas soltas. */
    private void old(Tag t, java.util.BitSet met) {
        int bits = t.i("conq", 0), land = t.i("biomas", 0);
        for (int i = 0; i < 21; i++) if ((bits >> i & 1) != 0) feats[i] = LONG_AGO;
        for (Biome b : Biome.values()) if ((land >> b.ordinal() & 1) != 0) seen(Stat.BIOMAS).add(b.name());
        old(Stat.BIOMAS, seen(Stat.BIOMAS).size());
        old(Stat.COLHEITAS, t.i("colheitas", 0));
        old(Stat.CRIAS, t.i("crias", 0));
        old(Stat.TROCAS, t.i("trocas", 0));
        old(Stat.ENCOMENDAS, t.i("favores", 0));
        old(Stat.NIVEL, t.i("nivel", 1));
        old(Stat.RECEITAS, known(met));
    }

    private void old(Stat s, int v) { counts[s.ordinal()] = Math.max(0, v); }

    /** Lugares por onde uma casa foi reconhecida. */
    static final class Houses {
        private static final int CELLS = 2048, ROOMS = 8, MEMORY = 4096, LEAST = 8;
        private static final int[][] SIDES = {{1, 0, 0}, {-1, 0, 0}, {0, 0, 1}, {0, 0, -1}, {0, 1, 0}, {0, -1, 0}};

        private final ServerPlayer p;
        /** Blocos firmes postos por ele, do mais antigo ao mais novo. */
        private final Set<Long> mine = new LinkedHashSet<>();
        /** Casas ja contadas: dim, x0, y0, z0, x1, y1, z1. */
        private final List<int[]> built = new ArrayList<>();
        private final Deque<int[]> ask = new ArrayDeque<>();

        /** A busca passou do limite: e gruta ou galpao, nao vale tentar os outros lados. */
        private boolean full;

        Houses(ServerPlayer p) { this.p = p; }

        private static long key(int dim, int x, int y, int z) { return (long) dim << 60 | (long) (x & 0x3ffffff) << 34 | (long) (z & 0x3ffffff) << 8 | y & 0xff; }

        void placed(int x, int y, int z, Block b) {
            int dim = p.world.dim;
            for (int up = 0; up < (b == br.vortex.world.Blocks.PORTA ? 2 : 1); up++) {
                mine.remove(key(dim, x, y + up, z));
                mine.add(key(dim, x, y + up, z));
            }
            while (mine.size() > MEMORY) mine.remove(mine.iterator().next());
            ask.add(new int[]{dim, x, y, z});
            if (ask.size() > 8) ask.poll();
        }

        void gone(ServerWorld w, int x, int y, int z) { mine.remove(key(w.dim, x, y, z)); }

        void tick() {
            int[] a = ask.poll();
            if (a == null || a[0] != p.world.dim || !p.alive()) return;
            Set<Long> tried = new java.util.HashSet<>();
            full = false;
            for (int[] d : SIDES) if (!full && check(a[1] + d[0], a[2] + d[1], a[3] + d[2], tried)) return;
        }

        /** Um comodo fechado; null se vaza para o ceu ou passa do limite. */
        private List<int[]> room(int x, int y, int z, Set<Long> in, Set<Long> walls, Set<Long> roof, Set<Long> doors, int most) {
            ServerWorld w = p.world;
            if (y < 1 || blocks(w.block(x, y, z)) || !in.add(key(0, x, y, z))) return null;
            List<int[]> l = new ArrayList<>();
            l.add(new int[]{x, y, z});
            for (int i = 0; i < l.size(); i++) {
                int[] c = l.get(i);
                full |= l.size() > most;
                if (l.size() > most || !w.loaded(c[0], c[2]) || c[1] > w.top(c[0], c[2])) return null;
                for (int k = 0; k < 6; k++) {
                    int nx = c[0] + SIDES[k][0], ny = c[1] + SIDES[k][1], nz = c[2] + SIDES[k][2];
                    long at = key(0, nx, ny, nz);
                    Block b = w.block(nx, ny, nz);
                    if (!blocks(b)) {
                        if (in.add(at)) l.add(new int[]{nx, ny, nz});
                    } else if (b == br.vortex.world.Blocks.PORTA) {
                        if (k < 4) doors.add(at);
                    } else if (k < 4) walls.add(at);
                    else if (k == 4) roof.add(at);
                }
            }
            return l;
        }

        /** Cerca nao fecha comodo. */
        private static boolean blocks(Block b) { return b.solid && b != br.vortex.world.Blocks.CERCA; }

        private boolean own(Set<Long> l) {
            int n = 0;
            for (long k : l) if (mine.contains(k | (long) p.world.dim << 60)) n++;
            return n * 2 > l.size();
        }

        private boolean check(int x, int y, int z, Set<Long> tried) {
            if (tried.contains(key(0, x, y, z))) return false;
            Set<Long> in = new java.util.HashSet<>();
            boolean ok = house(x, y, z, in);
            tried.addAll(in);
            return ok;
        }

        private boolean house(int x, int y, int z, Set<Long> in) {
            Set<Long> walls = new java.util.HashSet<>(), roof = new java.util.HashSet<>(), doors = new LinkedHashSet<>();
            List<int[]> all = room(x, y, z, in, walls, roof, doors, CELLS);
            if (all == null || doors.isEmpty()) return false;
            // comodos ligados por porta somam; ao menos uma porta tem de dar para fora
            boolean out = false;
            Deque<Long> next = new ArrayDeque<>(doors);
            Set<Long> passed = new java.util.HashSet<>(doors);
            for (int rooms = 1; !next.isEmpty(); ) {
                long d = next.poll();
                int dx = (int) (d << 4 >> 38), dz = (int) (d << 30 >> 38), dy = (int) (d & 0xff);
                for (int k = 0; k < 4; k++) {
                    int nx = dx + SIDES[k][0], nz = dz + SIDES[k][2];
                    if (blocks(p.world.block(nx, dy, nz)) || in.contains(key(0, nx, dy, nz))) continue;
                    Set<Long> w = new java.util.HashSet<>(), r = new java.util.HashSet<>(), q = new java.util.HashSet<>();
                    List<int[]> more = rooms < ROOMS ? room(nx, dy, nz, in, w, r, q, CELLS - all.size()) : null;
                    if (more == null) {
                        out = true;
                        continue;
                    }
                    rooms++;
                    all.addAll(more);
                    walls.addAll(w);
                    roof.addAll(r);
                    for (long e : q) if (passed.add(e)) next.add(e);
                }
            }
            if (!out || all.size() < LEAST || !own(walls) || !own(roof)) return false;
            int[] h = {p.world.dim, 1 << 30, 1 << 30, 1 << 30, -(1 << 30), -(1 << 30), -(1 << 30)};
            for (int[] c : all) for (int i = 0; i < 3; i++) {
                h[1 + i] = Math.min(h[1 + i], c[i]);
                h[4 + i] = Math.max(h[4 + i], c[i]);
            }
            remember(h);
            p.journal.reach(Stat.MAIOR_CASA, all.size());
            return true;
        }

        /** Reforma ou ampliacao, parede com parede, continua sendo a mesma casa. */
        private void remember(int[] h) {
            for (int[] o : built) {
                boolean same = o[0] == h[0];
                for (int i = 1; i <= 3; i++) same &= h[i] <= o[i + 3] + 2 && o[i] <= h[i + 3] + 2;
                if (!same) continue;
                for (int i = 1; i <= 3; i++) {
                    o[i] = Math.min(o[i], h[i]);
                    o[i + 3] = Math.max(o[i + 3], h[i + 3]);
                }
                return;
            }
            built.add(h);
            p.journal.count(Stat.CASAS, 1);
        }

        void save(Tag t) {
            int[] a = new int[mine.size() * 2], b = new int[built.size() * 7];
            int i = 0;
            for (long k : mine) {
                a[i++] = (int) (k >> 32);
                a[i++] = (int) k;
            }
            for (int j = 0; j < b.length; j++) b[j] = built.get(j / 7)[j % 7];
            t.put("obra", a).put("casas", b);
        }

        void load(Tag t) {
            int[] a = t.ints("obra"), b = t.ints("casas");
            for (int i = 0; i + 1 < a.length && mine.size() < MEMORY; i += 2) mine.add((long) a[i] << 32 | a[i + 1] & 0xffffffffL);
            for (int i = 0; i + 6 < b.length; i += 7) built.add(java.util.Arrays.copyOfRange(b, i, i + 7));
        }
    }
}
