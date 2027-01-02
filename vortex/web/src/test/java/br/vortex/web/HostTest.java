package br.vortex.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.client.audio.Sounds;
import br.vortex.client.render.Textures;
import br.vortex.gen.Generator;
import br.vortex.item.Item;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.ChunkCodec;
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.ServerConfig;
import br.vortex.util.Hash;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** As duas metades da versao de navegador, oficina e pagina, jogando juntas sem navegador. */
class HostTest {
    private static final Textures TEX = new Textures();

    private static final class Game {
        Host host = new Host();
        final Guest guest = new Guest(TEX, Sounds.SILENCE);
        final int mode;

        Game(int mode) { this.mode = mode; }

        Game open() throws Exception {
            guest.enter();
            host.open("42", mode, 2, 4);
            assertTrue(until(() -> guest.s.spawned), "entra no mundo");
            return this;
        }

        void step() throws Exception {
            for (int i = 0; i < 20 && host.job(); i++) { }
            host.tick();
            for (Object o; (o = host.next()) != null; ) {
                if (o instanceof byte[] b) guest.receive(b);
                else {
                    Chunk c = (Chunk) ((Object[]) o)[1];
                    guest.s.chunk((Integer) ((Object[]) o)[0], new Chunk(c.cx, c.cz, c.blocks.clone(), c.biomes.clone()));
                }
            }
            guest.tick(true);
            byte[] b = guest.sent();
            if (b != null) host.receive(b);
        }

        boolean until(BooleanSupplier f) throws Exception {
            for (int i = 0; i < 400; i++) {
                if (f.getAsBoolean()) return true;
                step();
            }
            return false;
        }

        void say(String t) { guest.s.conn.send(new Packets.Say(t)); }
        int count(String k) { return guest.s.inv.count(Items.get(k)); }

        /** Fecha e abre de novo so com o que foi gravado. */
        Game again() throws Exception {
            host.save(false);
            Game g = new Game(mode);
            g.host.files.all.putAll(host.files.all);
            return g.open();
        }
    }

    /** A gravacao de rotina compacta aos poucos: a pagina nao recebe metade de um instante, e quem le no meio ve o novo. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 1, 2, 3, 5, 8, 13, 21, 34, 55})
    void t07_gravacaoAosPoucosSaiInteira(int steps) throws Exception {
        Game g = new Game(1).open();
        g.host.save(false);
        while (!g.host.files.next().isEmpty()) { }
        g.say("/dar moeda 7");
        assertTrue(g.until(() -> g.count("moeda") == 7));
        var old = new java.util.HashMap<>(g.host.files.all);
        g.host.save(true);
        assertEquals("", g.host.files.next(), "nada sai com a fila cheia");
        boolean more = true;
        for (int i = 0; i < steps && more; i++) more = g.host.files.squeeze();
        if (more) {
            if (steps == 0) assertEquals(old, g.host.files.all, "nada compactado ainda");
            for (int i = 0; i < 20; i++) g.step();
            // uma gravacao imediata no meio da fila leva tudo
            if (steps % 2 == 1) g.host.save(false);
            else while (g.host.files.squeeze()) { }
        }
        assertFalse(g.host.files.squeeze());
        java.util.Set<String> out = new java.util.HashSet<>();
        for (String n; !(n = g.host.files.next()).isEmpty(); ) assertTrue(out.add(n), n);
        assertTrue(out.size() > 1, "saiu " + out);
        for (var e : g.host.files.all.entrySet()) if (!java.util.Arrays.equals(e.getValue(), old.get(e.getKey()))) assertTrue(out.contains(e.getKey()), e.getKey() + " mudou e nao saiu");
        // reabre so com o que a pagina levou
        Game n = new Game(1);
        n.host.files.all.putAll(old);
        for (String k : out) n.host.files.all.put(k, g.host.files.all.get(k));
        n.open();
        assertTrue(n.until(() -> n.count("moeda") == 7), "moedas " + n.count("moeda"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"anta", "onca", "capivara", "arara", "toco_vivo", "vulto", "espinhaco", "lamacento", "casca_oca", "vaca", "npc_mascate", "tamandua"})
    void t53_criaturaChegaAPaginaEEDesenhada(String key) throws Exception {
        Game g = new Game(1).open();
        g.say("/invocar " + key);
        assertTrue(g.until(() -> g.guest.s.entities.values().stream().anyMatch(e -> e.type.key.equals(key))), key);
        g.guest.frame(.5, .016, 960, 540);
        assertTrue(g.guest.scene.view.solid.quads() > 6, "tem corpo");
        assertEquals(g.guest.scene.view.solid.quads() * 36, g.guest.scene.view.solid.data().n);
    }

    @ParameterizedTest
    @ValueSource(strings = {"tabua_ipe", "bancada", "tocha", "corda", "graveto", "lanca_madeira", "atadura", "picareta_madeira", "machado_madeira", "espada_madeira", "pa_madeira", "bau"})
    void t53_receitaGastaMateriaisEEntrega(String key) throws Exception {
        Recipe r = Recipes.all().stream().filter(q -> q.out().item().key.equals(key)).findFirst().orElse(null);
        // nomes que nao existam neste jogo dao lugar a uma receita sem oficina
        if (r == null) r = Recipes.all().stream().filter(q -> q.station() == null).skip(key.length() % 5).findFirst().orElseThrow();
        Recipe k = r;
        Item out = k.out().item();
        Game g = new Game(0).open();
        for (var in : k.in()) g.say("/dar " + in.item().key + " " + in.count());
        g.say("/xp 5000");
        assertTrue(g.until(() -> k.canCraft(g.guest.s.inv)), "recebe os materiais");
        int had = g.guest.s.inv.count(out);
        if (k.station() != null) {
            // sem a oficina o servidor recusa
            g.guest.s.conn.send(new Packets.Craft(k.id(), 1));
            for (int i = 0; i < 6; i++) g.step();
            assertEquals(had, g.guest.s.inv.count(out));
            int x = (int) Math.floor(g.guest.s.me.x), y = (int) Math.floor(g.guest.s.me.y), z = (int) Math.floor(g.guest.s.me.z);
            g.host.world().set(x, y - 1, z + 1, Blocks.state(k.station(), 0));
            g.guest.s.conn.send(new Packets.UseBlock(x, y - 1, z + 1, 0, 1, 0, .5f));
            assertTrue(g.until(() -> g.guest.s.open != null), "abre " + k.station().name);
        }
        g.guest.s.conn.send(new Packets.Craft(k.id(), 1));
        assertTrue(g.until(() -> g.guest.s.inv.count(out) == had + k.out().count()), out.key);
    }

    /** Uma planta entre o jogador e a criatura nao atrapalha a mira; pedra sim. */
    @ParameterizedTest
    @CsvSource({"capim,true", "capim_dourado,true", "pedra,false", "vidro,false"})
    void t53_miraAtravessaPlantas(String key, boolean seen) throws Exception {
        Game g = new Game(1).open();
        var w = g.host.world();
        var me = g.guest.s.me;
        int x = (int) Math.floor(me.x), y = 150, z = (int) Math.floor(me.z);
        for (int dx = -3; dx <= 3; dx++) for (int dz = -3; dz <= 6; dz++) w.set(x + dx, y - 1, z + dz, Blocks.PEDRA);
        g.say("/tp " + (x + .5) + " " + y + " " + (z + .5));
        assertTrue(g.until(() -> Math.abs(me.y - y) < .1 && me.onGround), "pisa na plataforma");
        w.set(x, y, z + 1, Blocks.byKey(key));
        w.set(x, y + 1, z + 1, Blocks.byKey(key));
        var cow = new br.vortex.entity.Mob(w, br.vortex.entity.EntityType.VACA);
        cow.pos(x + .5, y, z + 2.6);
        w.spawn(cow);
        assertTrue(g.until(() -> g.guest.s.entities.containsKey(cow.id)));
        me.yaw = 0;
        me.pitch = 20;
        g.guest.s.look();
        assertEquals(seen, g.guest.s.aimEntity != null, String.valueOf(g.guest.s.aim));
    }

    @ParameterizedTest
    @CsvSource({"toco_vivo,0", "toco_vivo,90", "toco_vivo,180", "vulto,0", "espinhaco,90", "lamacento,180", "casca_oca,270", "vulto,270", "toco_vivo,270", "espinhaco,0"})
    void t53_monstroFereOJogador(String key, int yaw) throws Exception {
        Game g = new Game(0).open();
        double x = g.guest.s.me.x, y = g.guest.s.me.y, z = g.guest.s.me.z;
        g.say("/tp " + x + " " + (y + 1) + " " + z);
        g.say("/hora 18000");
        for (int i = 0; i < 20; i++) g.step();
        // o vulto nao chega perto de quem segura a tocha com que se comeca
        g.guest.s.select(8);
        g.guest.s.me.yaw = yaw;
        g.step();
        g.step();
        g.say("/invocar " + key);
        if (!g.until(() -> g.guest.s.stats.hp() < 20)) {
            StringBuilder b = new StringBuilder("eu " + g.guest.s.me.x + " " + g.guest.s.me.y + " " + g.guest.s.me.z);
            for (var e : g.guest.s.entities.values()) if (e.type.monster()) b.append("; ").append(e.type).append(' ').append(e.x).append(' ').append(e.y).append(' ').append(e.z).append(" f").append(e.flags);
            org.junit.jupiter.api.Assertions.fail(b.toString());
        }
    }

    @ParameterizedTest
    @CsvSource({"0,0", "0,5", "1,0", "0,40", "0,36", "1,8"})
    void t53_mundoReabreComMochilaEBlocos(int mode, int slot) throws Exception {
        Game g = new Game(mode).open();
        g.say("/dar tijolo 7");
        int had = g.count("tijolo");
        assertTrue(g.until(() -> g.count("tijolo") > had));
        int n = g.count("tijolo"), x = (int) Math.floor(g.guest.s.me.x) + 2, z = (int) Math.floor(g.guest.s.me.z);
        g.host.world().set(x, 100 + slot, z, Blocks.state(Blocks.byKey("tijolo"), 0));
        Game b = g.again();
        assertEquals(n, b.count("tijolo"));
        assertEquals("tijolo", b.guest.s.world.block(x, 100 + slot, z).key);
        assertEquals(GameMode.of(mode), b.guest.s.mode);
    }

    @Test
    void t53_mundoAntigoContinuaValendo() throws Exception {
        Host h = new Host();
        Chunk c = Generator.of(0, Hash.seedFromText("42")).generate(3, -2).chunk();
        c.blocks[0] = (short) Blocks.state(Blocks.byKey("tijolo"), 0);
        h.oldChunk(3, -2, ChunkCodec.encode(c));
        String[] items = new String[50];
        java.util.Arrays.fill(items, "");
        items[0] = "terra:200";
        items[4] = "tijolo:3";
        items[49] = "vidro:12";
        items[7] = "nao_existe:4";
        h.oldPlayer("42", 0, 7000, new double[]{56.5, 120, -24.5, 90, 10}, new double[]{0.5, 90, 0.5}, 11, items);
        Game g = new Game(0);
        g.host = h;
        g.open();
        assertTrue(g.until(() -> g.guest.s.inv.slots[4] != null));
        assertEquals(200, g.count("terra"));
        assertEquals(3, g.guest.s.inv.slots[4].count());
        assertEquals(12, g.count("vidro"));
        assertEquals("tijolo", Blocks.of(g.host.world().get(48, 0, -32)).key);
        assertEquals(56.5, g.guest.s.me.x, .5);
        assertTrue(g.guest.s.time >= 7000 && g.guest.s.time < 9000, "" + g.guest.s.time);
    }

    @Test
    void t53_textosDasTelasSaoJsonValido() throws Exception {
        Game g = new Game(0).open();
        g.say("/dar espada_ferro 1");
        g.say("fala com \"aspas\" e \\barra");
        for (int i = 0; i < 20; i++) g.step();
        for (String s : new String[]{Guest.catalog(TEX), g.guest.bag(), g.guest.status(), g.guest.toasts()}) {
            Object o = new Scan(s).all();
            assertNotNull(o);
        }
        assertFalse(g.guest.place().isEmpty());
    }

    /** Leitor minimo de JSON: falha se o texto nao for valido. */
    private static final class Scan {
        private final String s;
        private int i;

        Scan(String s) { this.s = s; }

        Object all() {
            value();
            assertEquals(s.length(), i, "sobrou texto");
            return s;
        }

        private void eat(char c) { assertEquals(c, s.charAt(i++), () -> "em " + i + ": " + s.substring(Math.max(0, i - 40), Math.min(s.length(), i + 20))); }

        private void value() {
            char c = s.charAt(i);
            if (c == '{' || c == '[') {
                i++;
                char end = c == '{' ? '}' : ']';
                for (boolean first = true; s.charAt(i) != end; first = false) {
                    if (!first) eat(',');
                    if (c == '{') {
                        text();
                        eat(':');
                    }
                    value();
                }
                i++;
            } else if (c == '"') text();
            else {
                int from = i;
                while (i < s.length() && ",]}".indexOf(s.charAt(i)) < 0) i++;
                assertTrue(s.substring(from, i).matches("true|false|-?\\d+(\\.\\d+)?(E-?\\d+)?"), s.substring(from, i));
            }
        }

        private void text() {
            eat('"');
            while (s.charAt(i) != '"') i += s.charAt(i) == '\\' ? 2 : 1;
            i++;
        }
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"sede=false|sede", "temperatura=false|temperatura", "manter_inventario=true|manter", "renascimento.descanso=5|descanso", "modo=2|modo", "banidos=viajante|banido", "lixo|nada", "sede=talvez|sede"})
    void t81_regrasDoComputadorValemNaPagina(String rules, String what) throws Exception {
        Host h = new Host();
        h.open("42", 0, 2, 4, rules);
        ServerConfig c = h.world().server.config;
        assertEquals(!what.equals("sede"), c.thirst);
        assertEquals(!what.equals("temperatura"), c.temperature);
        assertEquals(what.equals("manter"), c.keepInventory);
        assertEquals(what.equals("descanso") ? 5 : 300, c.reviveRest);
        assertEquals(what.equals("modo") ? GameMode.of(2) : GameMode.of(0), c.mode);
        assertEquals(42, c.seed);
    }
}
