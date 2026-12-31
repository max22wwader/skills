package br.vortex.web;

import br.vortex.client.Settings;
import br.vortex.client.audio.Sounds;
import br.vortex.client.map.MapFrame;
import br.vortex.client.map.Shelf;
import br.vortex.client.map.WorldMap;
import br.vortex.client.render.Figure;
import br.vortex.client.render.Batch;
import br.vortex.client.render.Renderer;
import br.vortex.client.render.Scene;
import br.vortex.client.render.Textures;
import br.vortex.client.render.View;
import br.vortex.client.world.Wardrobe;
import br.vortex.client.world.Ambience;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.Session;
import br.vortex.combat.Effect;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.item.Inventory;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Connection;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Look;
import br.vortex.rpg.Errand;
import br.vortex.rpg.Quest;
import br.vortex.rpg.Skill;
import br.vortex.server.Actions;
import br.vortex.server.WorldEvent;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Layer;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/** O jogador na pagina: a mesma sessao e a mesma cena do programa, ligadas a oficina por mensagens. */
final class Guest {
    /** Fio ate a oficina. */
    private static final class Line implements Connection {
        final ArrayDeque<Packet> in = new ArrayDeque<>();
        private final ByteArrayOutputStream raw = new ByteArrayOutputStream(256);
        private final DataOutputStream buf = new DataOutputStream(raw);
        private String why;

        @Override
        public void send(Packet p) {
            try {
                Pacotes.write(buf, p);
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        }

        byte[] take() {
            if (raw.size() == 0) return null;
            byte[] b = raw.toByteArray();
            raw.reset();
            return b;
        }

        @Override
        public Packet poll() { return in.poll(); }

        @Override
        public boolean open() { return why == null; }

        @Override
        public void close(String r) { if (why == null) why = r; }

        @Override
        public String reason() { return why; }

        @Override
        public String address() { return "oficina"; }
    }

    /** Mapa guardado: a pagina poe aqui o que leu do banco e leva embora o que mudou. */
    static final class Sheets implements Shelf {
        final Map<String, byte[]> all = new HashMap<>();
        final LinkedHashSet<String> changed = new LinkedHashSet<>();

        @Override
        public boolean has(String name) { return all.containsKey(name); }

        @Override
        public byte[] get(String name) { return all.get(name); }

        @Override
        public void put(String name, byte[] b) {
            all.put(name, b);
            changed.add(name);
        }
    }

    final Scene scene;
    Sheets sheets = new Sheets();
    MapFrame map;
    private final Textures tex;
    final Settings settings = new Settings();
    final Session.Controls keys = new Session.Controls();
    private final Sounds sounds;
    private Line line;
    Session s;
    Ambience ambience = new Ambience();
    final Batch figure = new Batch();
    boolean calm;

    /** Aparencias e conquistas deste navegador; a pagina guarda o texto. */
    Wardrobe wardrobe = new Wardrobe();
    /** Opcao trancada que o editor esta so experimentando. */
    Look trial;
    private Look worn;
    private Packets.Feats seen;
    /** Sobe a cada remessa de conquistas do servidor. */
    private int feats;

    /** Veste o boneco no mundo aberto e recolhe conquistas novas. */
    private void dress() {
        if (!s.spawned) return;
        if (s.feats != seen) {
            seen = s.feats;
            feats++;
            for (Achievement a : Achievement.values()) if (s.when(a) != 0) wardrobe.earn(a);
        }
        if (!wardrobe.look().equals(worn)) s.dress(worn = wardrobe.look());
    }

    /** Aparencias guardadas e o que ja foi liberado. */
    String closet() {
        Json j = new Json().raw("{").put("cur", wardrobe.current()).key("l").raw("[");
        for (Wardrobe.Outfit o : wardrobe.saved) j.next().raw("{").put("n", o.name()).put("c", o.look().code()).put("v", picks(o.look())).raw("}");
        j.raw("]").key("tem").raw("[");
        for (Achievement a : wardrobe.earned) j.next().raw("" + a.ordinal());
        j.raw("]");
        if (trial != null) j.put("prova", picks(trial));
        return j.raw("}").b.toString();
    }

    private static int[] picks(Look l) {
        int[] v = new int[Look.Slot.values().length];
        for (Look.Slot k : Look.Slot.values()) v[k.ordinal()] = l.get(k);
        return v;
    }

    /** Quando cada conquista saiu e quanto ja se tem de cada uma. */
    String feats() { return new Json().raw("{").put("q", s.feats.when()).put("h", s.feats.have()).raw("}").b.toString(); }

    /** Nomes sobre itens e jogadores: x, y e z a partir do olho, nome e titulo, uma linha cada. */
    String tags() {
        StringBuilder b = new StringBuilder();
        View v = scene.view;
        ClientEntity d = scene.near(s);
        if (d != null) tag(b, v, d, .62, Scene.label(d), "");
        for (ClientEntity e : s.entities.values()) if (e.type == EntityType.JOGADOR && e.dead == 0 && s.me.dist2(e.x, e.y, e.z) < (e.flag(Entity.F_AGACHADO) ? 100 : 48 * 48))
            tag(b, v, e, e.type.h + .35, e.name, e.look == null || e.look.get(Look.Slot.TITULO) == 0 ? "" : e.look.option(Look.Slot.TITULO).nome());
        return b.toString();
    }

    private static void tag(StringBuilder b, View v, ClientEntity e, double up, String name, String title) {
        b.append((float) (e.x - v.x)).append('|').append((float) (e.y + up - v.y)).append('|').append((float) (e.z - v.z)).append('|').append(name.replace('|', ' ')).append('|').append(title).append('\n');
    }

    Guest(Textures t, Sounds sounds) {
        tex = t;
        scene = new Scene(new Renderer(t));
        this.sounds = sounds;
    }

    void enter() {
        line = new Line();
        worn = null;
        seen = null;
        s = new Session(line, new Sounds() {
            @Override
            public void play(String key, double x, double y, double z, double volume, double pitch) { sounds.play(key, x, y, z, volume, pitch); }

            @Override
            public void ui(String key) { sounds.ui(Wardrobe.chime(s, key)); }
        });
        ambience = new Ambience();
        map = new MapFrame(sheets, tex);
        scene.forget();
    }

    void receive(byte[] b) throws IOException {
        DataInputStream in = new DataInputStream(new ByteArrayInputStream(b));
        while (in.available() > 0) line.in.add(Pacotes.read(in));
        s.receive(1e9);
    }

    void light(int cx, int cz, short[] l) {
        Chunk c = s.world.chunk(cx, cz);
        if (c != null) c.light = l;
    }

    byte[] sent() { return line.take(); }

    void tick(boolean act) {
        s.tick(act ? keys : new Session.Controls());
        dress();
        if (s.spawned) ambience.tick(s);
        keys.attackHit = keys.useHit = keys.pick = false;
        // so o renderizador do programa consome estas listas
        s.world.dirty.clear();
        s.world.urgent.clear();
    }

    // ---- quadro

    private final double[] cam = new double[40];

    /** Monta o quadro e devolve camera, clima e olhos na ordem lida por jogo.js. */
    double[] frame(double a, double dt, int w, int h) {
        scene.render(s, settings, a, dt, w, h);
        View v = scene.view;
        Renderer r = scene.renderer;
        int n = 0;
        for (double q : new double[]{v.x, v.y, v.z}) cam[n++] = q;
        for (float[] q : new float[][]{r.right, r.up, r.forward}) for (float c : q) cam[n++] = c;
        for (double q : new double[]{v.fov, v.submerged, v.wet, v.flash, v.wind, v.skyExposure, v.buried, v.blockExposure, v.hurt, v.heat, v.portal, v.sepia, v.minLight, v.waterTint, v.time, s.world.dim, v.handFov}) cam[n++] = q;
        return cam;
    }

    /** Luzes proximas: x,y,z relativos, raio, cor e um zero. */
    float[] lights(int max) {
        View v = scene.view;
        List<View.Light> l = new ArrayList<>(v.lights);
        l.sort((a, b) -> Double.compare(rank(a, v), rank(b, v)));
        int n = Math.min(max, l.size());
        float[] o = new float[n * 8];
        for (int i = 0; i < n; i++) {
            View.Light q = l.get(i);
            double[] f = {q.x() - v.x, q.y() - v.y, q.z() - v.z, q.radius(), q.r(), q.g(), q.b(), 0};
            for (int k = 0; k < 8; k++) o[(k < 4 ? i * 4 : n * 4 + i * 4 - 4) + k] = (float) f[k];
        }
        return o;
    }

    private static double rank(View.Light l, View v) { return Math.hypot(Math.hypot(l.x() - v.x, l.y() - v.y), l.z() - v.z) - l.radius(); }

    /** Marcos: [indice, dimensao, x, y, z, cor, a mostra, nome]. */
    String marks() {
        Json j = new Json().raw("[");
        for (WorldMap.Mark m : map.map.marks) j.next().raw("[" + m.dim + "," + m.x + "," + m.y + "," + m.z + "," + m.color + "," + (m.shown ? 1 : 0) + ",").text(m.name).raw("]");
        return j.raw("]").b.toString();
    }

    /** i = -1 cria; nome vazio apaga. */
    void mark(int i, int x, int z, String name, int color, boolean shown) {
        WorldMap w = map.map;
        if (i >= w.marks.size()) return;
        if (i < 0) {
            int y = s.world.loaded(x, z) ? s.world.ground(x, z) : MathX.floor(s.me.y);
            w.mark(new WorldMap.Mark(s.world.dim, x, y, z, name, color));
        } else if (name.isEmpty()) w.remove(w.marks.get(i));
        else {
            WorldMap.Mark m = w.marks.get(i);
            m.name = name;
            m.color = MathX.clamp(color, 0, WorldMap.PALETTE.length - 1);
            m.shown = shown;
            w.saveMarks();
        }
    }

    // ---- telas, em JSON

    private static final class Json {
        final StringBuilder b = new StringBuilder();

        Json raw(String s) {
            b.append(s);
            return this;
        }

        Json key(String k) {
            char c = b.isEmpty() ? '{' : b.charAt(b.length() - 1);
            if (c != '{' && c != '[') b.append(',');
            b.append('"').append(k).append("\":");
            return this;
        }

        Json text(String s) {
            b.append('"');
            for (int i = 0; i < s.length(); i++) {
                char c = s.charAt(i);
                if (c == '"' || c == '\\') b.append('\\').append(c);
                else b.append(c < ' ' ? ' ' : c);
            }
            b.append('"');
            return this;
        }

        Json put(String k, String v) { return key(k).text(v == null ? "" : v); }

        Json put(String k, double v) {
            key(k);
            if (v == (long) v) b.append((long) v);
            else b.append((float) v);
            return this;
        }

        Json put(String k, boolean v) { return key(k).raw(v ? "true" : "false"); }

        Json put(String k, int[] v) {
            key(k).raw("[");
            for (int i = 0; i < v.length; i++) b.append(i == 0 ? "" : ",").append(v[i]);
            return raw("]");
        }

        Json next() {
            char c = b.charAt(b.length() - 1);
            if (c != '[' && c != '{') b.append(',');
            return this;
        }

        /** Pilha: [item, quantos, desgaste, desgaste maximo, aprimoramento] ou 0. */
        Json stack(ItemStack s) {
            if (s == null) return raw("0");
            b.append('[').append(s.item().id).append(',').append(s.count()).append(',').append(s.wear()).append(',').append(s.maxWear()).append(',').append(s.plus()).append(']');
            return this;
        }

        Json put(String k, ItemStack[] v) {
            key(k).raw("[");
            for (int i = 0; i < v.length; i++) {
                if (i > 0) b.append(',');
                stack(v[i]);
            }
            return raw("]");
        }
    }

    /** O que nao muda durante o jogo: itens, receitas, missoes e nomes. */
    static String catalog(Textures tex) {
        Json j = new Json().raw("{").key("itens").raw("[");
        for (int i = 0; i < Items.count(); i++) {
            Item t = Items.of(i);
            Block k = t.block;
            j.next().raw("{").put("k", t.key).put("n", t.name).put("d", t.desc).put("i", tex.icon[i]).put("b", k == null ? -1 : k.id).put("dur", t.durability).put("max", t.maxStack).put("dano", t.kind == Item.Kind.ARMA || t.kind == Item.Kind.FERRAMENTA ? t.damage : 0)
                    .put("def", t.armor).put("come", t.food).put("bebe", t.water).put("cura", t.heal).put("cat", !(t.key.equals("ar") || k == Blocks.PORTAL || k != null && k.fluid())).raw("}");
        }
        j.raw("]").key("receitas").raw("[");
        for (Recipe r : Recipes.all()) j.next().raw("{").put("id", r.id()).put("c", Recipes.CATEGORIES.indexOf(r.category())).put("o", r.station() == null ? "" : r.station().key).put("nv", r.level()).key("s").stack(r.out()).put("e", r.in()).put("g", r.grid() ? r.plan() : new int[0]).put("q", r.need()).put("mix", r.cells() == null).raw("}");
        j.raw("]").key("categorias").raw("[");
        for (String c : Recipes.CATEGORIES) j.next().text(c);
        j.raw("]").key("missoes").raw("[");
        for (Quest q : Quest.MAIN) j.next().raw("{").put("i", Items.get(q.icon()).id).put("t", q.title()).put("x", q.text()).put("n", q.amount()).put("p", q.reward()).raw("}");
        j.raw("]").key("encomendas").raw("[");
        for (Errand e : Errand.ALL) j.next().raw("{").put("t", e.title()).put("x", e.text()).put("de", e.giver().nome).put("i", e.item() == null ? -1 : e.item().id).put("n", e.amount()).put("xp", e.xp()).put("p", e.reward()).raw("}");
        j.raw("]").key("habilidades").raw("[");
        for (Skill k : Skill.values()) j.next().raw("{").put("i", Items.get(k.icon).id).put("n", k.nome).put("d", k.desc).put("max", Skill.MAX).raw("}");
        j.raw("]").key("conquistas").raw("[");
        for (Achievement a : Achievement.values()) j.next().raw("{").put("n", a.nome).put("d", a.desc).put("g", a.cat.ordinal()).put("r", a.rarity.nome).put("rr", a.rarity.ordinal()).put("cor", hex(a.rarity.color)).put("m", a.goal).put("s", a.secret).put("i", Items.find(a.icon) == null ? -1 : Items.get(a.icon).id).put("p", Wardrobe.gift(a)).raw("}");
        j.raw("]").key("grupos").raw("[");
        for (Achievement.Cat c : Achievement.Cat.values()) j.next().text(c.nome);
        j.raw("]").key("partes").raw("[");
        for (Look.Slot k : Look.Slot.values()) {
            j.next().raw("{").put("n", k.nome).put("p", k.palette).put("t", k == Look.Slot.TITULO).key("o").raw("[");
            for (Look.Option o : k.options) j.next().raw("{").put("n", o.nome()).put("c", o.color() & 0xffffff).put("de", o.from() == null ? -1 : o.from().ordinal()).put("como", Wardrobe.how(o)).raw("}");
            j.raw("]}");
        }
        j.raw("]").key("abas").raw("[");
        for (Wardrobe.Tab t : Wardrobe.TABS) {
            int[] v = new int[t.slots().length];
            for (int i = 0; i < v.length; i++) v[i] = t.slots()[i].ordinal();
            j.next().raw("{").put("n", t.nome()).put("s", v).raw("}");
        }
        j.raw("]").key("prontas").raw("[");
        for (Wardrobe.Outfit o : Wardrobe.READY) j.next().raw("{").put("n", o.name()).put("c", o.look().code()).raw("}");
        j.raw("]").key("trajes").raw("[");
        for (int i = 0; i < Figure.kits(); i++) j.next().text(Figure.kit(i));
        j.raw("]").put("maxRoupas", Wardrobe.MAX).put("nomeRoupa", Wardrobe.NAME).key("efeitos").raw("[");
        for (Effect e : Effect.values()) j.next().raw("{").put("n", e.nome).put("c", e.color).put("bom", e.good).raw("}");
        j.raw("]").put("cores", WorldMap.PALETTE).key("eventos").raw("[");
        for (WorldEvent e : WorldEvent.values()) j.next().text(e.nome);
        return j.raw("]}").b.toString();
    }

    private static String hex(int c) { return "#" + Integer.toHexString(0x1000000 | c & 0xffffff).substring(1); }

    /** Mochila, cursor e bau aberto. */
    String bag() {
        return new Json().raw("{").put("vagas", s.inv.slots).key("cursor").stack(s.cursor).put("sel", s.inv.selected).put("bau", s.chest).put("grade", s.grid.slots).put("forma", s.match == null ? -1 : s.match.recipe().id()).put("vezes", s.match == null ? 0 : s.match.times(s.grid)).put("vistos", s.seen).raw("}").b.toString();
    }

    /** Barras, alvo, missao, avisos e telas que o servidor mandou abrir. */
    String status() {
        Packets.Stats t = s.stats;
        Json j = new Json().raw("{").put("hp", t.hp()).put("hpMax", t.maxHp()).put("fome", t.food()).put("sede", t.water()).put("folego", t.stamina() / t.maxStamina()).put("temp", t.temp()).put("ar", t.breath()).put("xp", t.xp()).put("xpProx", t.xpNext()).put("nivel", t.level())
                .put("pontos", t.points()).put("defesa", t.armor()).put("hab", t.skills()).put("efeitos", t.effects()).put("modo", s.mode.ordinal()).put("morto", s.dead).put("causa", s.deathCause).put("missao", s.quests.index()).put("feito", s.quests.progress())
                .put("conq", feats).put("enc", s.quests.errand()).put("encN", s.quests.errand() < 0 ? 0 : s.errandHave()).put("clima", s.env.weather()).put("evento", s.env.event()).put("hora", s.time).put("montado", s.mount != 0).put("dim", s.world.dim).put("fim", s.kick != null ? s.kick : line.open() ? "" : line.reason());
        ClientEntity e = s.aimEntity;
        if (e != null) being(j.key("alvo"), e);
        else if (s.aim != null) {
            int at = s.world.get(s.aim.x(), s.aim.y(), s.aim.z());
            Block b = Blocks.of(at);
            if (b.usable || Session.picks(at)) j.key("alvo").raw("{").put("n", b.name).put("usa", b.usable ? "usar" : "colher").raw("}");
        }
        j.key("chefes").raw("[");
        for (ClientEntity c : s.entities.values()) if (c.type.cat == EntityType.Cat.CHEFE && c.dead == 0 && s.me.dist2(c.x, c.y, c.z) < 3600) being(j.next(), c);
        j.raw("]").key("conversa").raw("[");
        long now = System.nanoTime();
        int n = 0;
        for (Session.Line l : s.chat) {
            if (++n > 30) break;
            j.next().raw("{").put("t", l.text()).put("c", l.color()).put("s", (int) ((now - l.at()) / 1e9)).raw("}");
        }
        return j.raw("]}").b.toString();
    }

    private static void being(Json j, ClientEntity e) {
        boolean npc = e.type.cat == EntityType.Cat.NPC, canoe = e.type == EntityType.CANOA;
        j.raw("{").put("n", (npc && !e.name.isEmpty() ? e.name : e.type.nome) + (e.baby() ? " (filhote)" : "")).put("hp", canoe || npc ? -1 : e.hp / Math.max(1, e.maxHp)).put("usa", canoe ? "embarcar" : npc ? "conversar" : "").put("bravo", e.flag(Entity.F_BRAVO)).raw("}");
    }

    private static int feat(Session.Toast t) {
        if (t.kind() == 5) for (Achievement a : Achievement.values()) if (a.nome.equals(t.title())) return a.ordinal();
        return -1;
    }

    /** Avisos novos desde a ultima leitura. */
    String toasts() {
        Json j = new Json().raw("[");
        for (Session.Toast t : s.toasts) j.next().raw("{").put("k", t.kind()).put("t", t.title()).put("x", t.text()).put("i", t.item()).put("a", feat(t)).raw("}");
        s.toasts.clear();
        return j.raw("]").b.toString();
    }

    /** Tela pedida pelo servidor, uma vez so: tipo, titulo e, no mercado, as ofertas. Vazio se nenhuma. */
    String screen() {
        String o = "";
        if (s.open != null && !s.dead) o = new Json().raw("{").put("k", s.open.kind()).put("t", s.open.title()).raw("}").b.toString();
        else if (s.trades != null && !s.dead) o = new Json().raw("{").put("k", 9).put("t", s.trades.name()).put("x", s.trades.line()).put("npc", s.trades.npc()).put("of", s.trades.offers()).put("enc", s.trades.errand()).raw("}").b.toString();
        else if (s.marks != null && !s.dead) {
            Json j = new Json().raw("{").put("k", 10).put("t", "Marco de Viagem").put("a", s.marks.names()[s.marks.here()]).key("m").raw("[");
            for (int i : Session.others(s.marks)) j.next().raw("{").put("i", i).put("n", s.marks.names()[i]).put("d", Session.way(s.marks, i)).raw("}");
            o = j.raw("]}").b.toString();
        }
        s.open = null;
        s.trades = null;
        s.marks = null;
        return o;
    }

    /** Custo de aprimorar o que esta na vaga: item, quantos, nivel pedido; vazio se nao da. */
    /** [item, quantos, 1 se a peca ainda aceita] que voltam ao desfazer; vazio se nao ha o que desfazer. */
    int[] undo(int slot) {
        ItemStack k = slot < 0 || slot >= Inventory.MAIN ? null : s.inv.slots[slot], b = Actions.undoGain(k);
        return b == null ? new int[0] : new int[]{b.item().id, b.count(), Actions.undoFit(k) ? 1 : 0};
    }

    String gains(int slot) { return slot < 0 || slot >= Inventory.MAIN || s.inv.slots[slot] == null ? "" : s.inv.slots[slot].gains(); }

    int[] forge(int slot) {
        ItemStack k = slot < 0 || slot >= Inventory.MAIN ? null : s.inv.slots[slot];
        if (k == null || k.item().durability == 0 || k.plus() >= 5) return new int[0];
        ItemStack c = Actions.upgradeCost(k);
        return new int[]{c.item().id, c.count(), 2 + k.plus() * 2};
    }

    /** O item da mao, as rachaduras e o arco: preparo de 0 a 1. */
    double effort() {
        ItemStack h = s.held();
        int cd = h == null ? 8 : h.item().cooldown;
        return s.charge > 0 ? s.charge : s.eat > 0 ? s.eat : s.breaking > 0 ? s.breaking : s.attackAge < cd ? s.attackAge / (double) cd : 1;
    }

    String place() {
        int x = MathX.floor(s.me.x), y = MathX.floor(s.me.y), z = MathX.floor(s.me.z);
        return "X " + x + "  Y " + y + "  Z " + z + " · " + Layer.name(s.world, x, MathX.clamp(y, 0, 255), z) + (s.world.loaded(x, z) ? " · " + s.world.biome(x, z).nome : "");
    }
}
