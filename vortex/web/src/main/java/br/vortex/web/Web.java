package br.vortex.web;

import br.vortex.client.audio.Composer;
import br.vortex.client.audio.Mix;
import br.vortex.client.audio.SoundForge;
import br.vortex.client.audio.Sounds;
import br.vortex.client.render.Hollow;
import br.vortex.client.render.Figure;
import br.vortex.client.render.Mesher;
import br.vortex.client.render.Sky;
import br.vortex.client.render.Textures;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.Session;
import br.vortex.gen.Generator;
import br.vortex.item.Item;
import br.vortex.item.Items;
import br.vortex.net.ChunkCodec;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Shape;
import br.vortex.world.World;
import br.vortex.world.coords.WorldCoords;
import br.vortex.rpg.Look;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.teavm.jso.JSExport;
import org.teavm.jso.JSFunctor;
import org.teavm.jso.typedarrays.Float32Array;
import org.teavm.jso.typedarrays.Float64Array;
import org.teavm.jso.typedarrays.Int16Array;
import org.teavm.jso.typedarrays.Int32Array;
import org.teavm.jso.typedarrays.Int8Array;

/**
 * Ponte entre o nucleo do jogo e a pagina. O mesmo codigo roda em dois lugares: na oficina (worker), onde
 * ficam o servidor do jogo, a luz e as malhas, e na pagina, onde fica a sessao do jogador.
 */
public final class Web {
    private Web() {}

    private static Textures tex;
    private static Mesher mesher;
    private static Host host;
    private static Guest guest;
    private static int[] split = new int[3];

    public static void main(String[] a) {}

    // ---- oficina: servidor do jogo, luz e malhas

    /** Prepara uma oficina vazia; depois vem os arquivos do mundo e openWorld. */
    /** Dificuldade de agora: um comando pode ter mudado a do comeco. */
    @JSExport
    public static int difficulty() { return host.difficulty(); }

    /** Numero que a semente digitada vale; o programa de computador guarda assim. */
    @JSExport
    public static String seedNumber(String seed) { return String.valueOf(Hash.seedFromText(seed)); }

    /** Confere o mundo.dat de uma copia: a semente, "" se nao da para ler ou "novo" se veio de versao mais nova. */
    @JSExport
    public static String copySeed(Int8Array b) {
        Host.Files f = new Host.Files();
        f.all.put("mundo.dat", b.copyToJavaArray());
        var t = f.read("mundo.dat");
        return t == null ? "" : t.i("versao", 1) > br.vortex.save.Migration.VERSION ? "novo" : String.valueOf(t.l("semente", 1));
    }

    /** O personagem de uma copia, sem a chave do computador de onde veio; null se nao da para ler. */
    @JSExport
    public static Int8Array copyOwn(Int8Array b) {
        Host.Files f = new Host.Files();
        f.all.put("eu", b.copyToJavaArray());
        var t = f.read("eu");
        if (t == null) return null;
        f.writeLater("eu", t.drop("chave"));
        return Int8Array.copyFromJavaArray(f.all.get("eu"));
    }

    @JSExport
    public static void openWorkshop() {
        host = new Host();
        warm();
    }

    /** O que nao depende do mundo: da para fazer ainda no menu. */
    @JSExport
    public static void warm() {
        // na propria pagina (sem outra linha de execucao) ja existem as texturas completas
        if (mesher == null) mesher = new Mesher(tex == null ? new Textures(false) : tex);
    }

    @JSExport
    public static void putFile(String name, Int8Array b) { host.files.all.put(name, b.copyToJavaArray()); }

    @JSExport
    public static void openWorld(String seed, int mode, int difficulty, int view, String rules) throws IOException { host.open(seed, mode, difficulty, view, rules); }

    /** Nome do proximo arquivo a guardar, ou vazio. */
    @JSExport
    public static String nextFile() { return host.files.next(); }

    /** Compacta um arquivo da fila; falso se nao ha nenhum. */
    @JSExport
    public static boolean squeeze() { return host.files.squeeze(); }

    @JSExport
    public static Int8Array file(String name) { return Int8Array.copyFromJavaArray(host.files.all.get(name)); }

    @JSExport
    public static void oldChunk(int cx, int cz, Int8Array b) throws IOException { host.oldChunk(cx, cz, b.copyToJavaArray()); }

    @JSExport
    public static void oldPlayer(String seed, int mode, double time, double[] at, double[] home, double life, String[] items) { host.oldPlayer(seed, mode, time, at, home, life, items); }

    @JSExport
    public static void serverTick() { host.tick(); }

    @JSExport
    public static boolean job() { return host.job(); }

    @JSExport
    public static void serverPause(boolean on) { host.pause(on); }

    @JSExport
    public static void serverSave(boolean calm) { host.save(calm); }

    @JSExport
    public static void serverReceive(Int8Array b) throws IOException { host.receive(b.copyToJavaArray()); }

    private static Object out;

    /** Passa para a proxima mensagem do servidor: 0 nenhuma, 1 pacotes, 2 chunk. */
    @JSExport
    public static int nextOut() {
        out = host.next();
        return out == null ? 0 : out instanceof byte[] ? 1 : 2;
    }

    @JSExport
    public static Int8Array outBytes() { return Int8Array.copyFromJavaArray((byte[]) out); }

    private static Chunk outChunk() { return (Chunk) ((Object[]) out)[1]; }

    @JSExport
    public static Int32Array outPlace() { return Int32Array.copyFromJavaArray(new int[]{(Integer) ((Object[]) out)[0], outChunk().cx, outChunk().cz}); }

    @JSExport
    public static Int16Array outBlocks() { return Int16Array.copyFromJavaArray(outChunk().blocks); }

    @JSExport
    public static Int8Array outBiomes() { return Int8Array.copyFromJavaArray(outChunk().biomes); }

    /** Dimensao e chunk em que o servidor tem o jogador. */
    @JSExport
    public static Int32Array serverPlace() { return Int32Array.copyFromJavaArray(host.place()); }

    /** A pagina jogou fora as malhas ao trocar de mundo: o que ainda esta na memoria precisa ser desenhado de novo. */
    @JSExport
    public static void redoAll() { host.redoAll(); }

    @JSExport
    public static boolean isDirty(int cx, int cz) { return host.dirty().columns.containsKey(MathX.key(cx, cz)); }

    /** A coluna e as oito vizinhas existem? So entao luz e bordas estao certas. */
    @JSExport
    public static boolean ready(int cx, int cz) {
        for (int dz = -1; dz <= 1; dz++) for (int dx = -1; dx <= 1; dx++) if (host.world().chunk(cx + dx, cz + dz) == null) return false;
        return true;
    }

    /** Secoes sujas da coluna, em bits; quem pede assume que vai refaze-las. */
    @JSExport
    public static int takeDirty(int cx, int cz) {
        Integer d = host.dirty().columns.remove(MathX.key(cx, cz));
        return d == null ? 0 : d;
    }

    /** A pagina jogou fora a malha desta coluna: ela tera de ser refeita inteira. */
    @JSExport
    public static void forget(int cx, int cz) {
        Chunk c = host.world().chunk(cx, cz);
        if (c != null) host.dirty().column(c);
        else host.dirty().columns.remove(MathX.key(cx, cz));
    }

    /** Pede de novo as secoes da coluna, em bits. */
    @JSExport
    public static void redo(int cx, int cz, int bits) { host.dirty().columns.merge(MathX.key(cx, cz), bits, (a, b) -> a | b); }

    /** Vertices da secao, na ordem de Mesher.join(); splits() diz onde muda. */
    @JSExport
    public static Int32Array mesh(int cx, int sy, int cz, boolean fine) {
        mesher.fine = fine;
        mesher.build(host.world(), cx, sy, cz);
        split = new int[]{mesher.split(), mesher.far.n / 24, mesher.near.n / 24};
        return Int32Array.copyFromJavaArray(mesher.join());
    }

    /** Onde comecam os recortados e quantas faces tem as frutas simples e as finas. */
    @JSExport
    public static Int32Array splits() { return Int32Array.copyFromJavaArray(split); }

    private static final Hollow hollow = new Hollow();

    /** Pares de lados da secao que se veem um do outro, para a pagina pular o que esta fechado. */
    @JSExport
    public static int hollow(int cx, int sy, int cz) { return hollow.of(host.world().chunk(cx, cz), sy); }

    @JSExport
    public static Int32Array meshWater() { return Int32Array.copyFromJavaArray(mesher.water.copy()); }

    @JSExport
    public static Int16Array lights(int cx, int cz) { return Int16Array.copyFromJavaArray(host.world().chunk(cx, cz).light); }

    // ---- pagina: a sessao do jogador

    @JSFunctor
    public interface Player extends org.teavm.jso.JSObject { void play(String key, double x, double y, double z, double volume, double pitch, boolean ui); }

    @JSExport
    public static void openPage(Player p) {
        tex = new Textures();
        guest = new Guest(tex, new Sounds() {
            @Override
            public void play(String key, double x, double y, double z, double volume, double pitch) { p.play(key, x, y, z, volume, pitch, false); }

            @Override
            public void ui(String key) { p.play(key, 0, 0, 0, 1, 1, true); }
        });
    }

    @JSExport
    public static void enter() { guest.enter(); }

    // ---- mapa

    /** Comeca a prateleira do mundo que vai abrir; chame antes de enter. */
    @JSExport
    public static void mapClear() { guest.sheets = new Guest.Sheets(); }

    @JSExport
    public static void mapPut(String name, Int8Array b) { guest.sheets.all.put(name, b.copyToJavaArray()); }

    /** Nome da proxima folha a gravar, ou null. */
    @JSExport
    public static String mapNext() {
        var i = guest.sheets.changed.iterator();
        if (!i.hasNext()) return null;
        String n = i.next();
        i.remove();
        return n;
    }

    @JSExport
    public static Int8Array mapFile(String name) { return Int8Array.copyFromJavaArray(guest.sheets.all.get(name)); }

    /** Leva tudo o que mudou para a prateleira. */
    @JSExport
    public static void mapFlush() { guest.map.map.close(); }

    /** Absorve o que chegou; devolve true se a imagem pequena mudou. */
    @JSExport
    public static boolean mini(int zoom, double dt, boolean show) { return guest.map.update(guest.s, zoom, dt, show); }

    /** Lado, x e z do meio e subsolo (0 ou 1) da imagem pequena. */
    @JSExport
    public static Int32Array miniPlace() { return Int32Array.copyFromJavaArray(new int[]{guest.map.side(), guest.map.ox, guest.map.oz, guest.map.under ? 1 : 0}); }

    @JSExport
    public static Int32Array miniPixels() { return Int32Array.copyFromJavaArray(java.util.Arrays.copyOf(guest.map.px, guest.map.side() * guest.map.side())); }

    private static int[] chart = new int[0];

    @JSExport
    public static Int32Array chart(int w, int h, double x0, double z0, double step) {
        if (chart.length != w * h) chart = new int[w * h];
        guest.map.map.view(chart, w, h, guest.s.world.dim, x0, z0, step, step);
        return Int32Array.copyFromJavaArray(chart);
    }

    /** Caixas do bloco, seis numeros cada: menor e maior canto. */
    @JSExport
    public static Float32Array shapeOf(int id) {
        Block b = Blocks.of(id);
        float[][] m = b.shape == br.vortex.world.Shape.BOXES ? b.model.boxes(0, 0) : Block.FULL;
        float[] f = new float[m.length * 6];
        for (int i = 0; i < m.length; i++) System.arraycopy(m[i], 0, f, i * 6, 6);
        return Float32Array.copyFromJavaArray(f);
    }

    /** Nomes das regioes na janela: [nome, x, z]. */
    @JSExport
    public static String regions(double x0, double z0, double x1, double z1, double step) {
        var l = new java.util.ArrayList<String>();
        for (var r : guest.map.map.regions(guest.s.world.dim, x0, z0, x1, z1, br.vortex.client.map.WorldMap.fits(step))) l.add("[\"" + r.biome().nome + "\"," + r.x() + "," + r.z() + "]");
        return "[" + String.join(",", l) + "]";
    }

    @JSExport
    public static String biomeAt(int x, int z) {
        var b = guest.map.map.biome(guest.s.world.dim, x, z);
        return b == null ? "" : b.nome;
    }

    /** Muda quando o mapa muda; negativo enquanto faltam folhas por ler. */
    @JSExport
    public static int chartVersion() { return guest.map.map.partial ? -1 : guest.map.map.version; }

    @JSExport
    public static String marks() { return guest.marks(); }

    @JSExport
    public static void mark(int i, int x, int z, String name, int color, boolean shown) { guest.mark(i, x, z, name, color, shown); }

    @JSExport
    public static void receive(Int8Array b) throws IOException { guest.receive(b.copyToJavaArray()); }

    @JSExport
    public static void chunk(int dim, int cx, int cz, Int16Array blocks, Int8Array biomes) { guest.s.chunk(dim, new Chunk(cx, cz, blocks.copyToJavaArray(), biomes.copyToJavaArray())); }

    @JSExport
    public static void light(int cx, int cz, Int16Array l) { guest.light(cx, cz, l.copyToJavaArray()); }

    /** Pacotes a mandar para a oficina, ou null. */
    @JSExport
    public static Int8Array sent() {
        byte[] b = guest.sent();
        return b == null ? null : Int8Array.copyFromJavaArray(b);
    }

    /** Botoes, em bits: 1 pular, 2 agachar, 4 correr, 8 atacar, 16 atacou agora, 32 usar, 64 usou agora, 128 copiar. */
    @JSExport
    public static void tick(boolean act, double side, double ahead, int b) {
        Session.Controls c = guest.keys;
        c.side = side;
        c.ahead = ahead;
        c.jump = (b & 1) != 0;
        c.sneak = (b & 2) != 0;
        c.run = (b & 4) != 0;
        c.attack = (b & 8) != 0;
        c.attackHit = (b & 16) != 0;
        c.use = (b & 32) != 0;
        c.useHit = (b & 64) != 0;
        c.pick = (b & 128) != 0;
        guest.tick(act);
    }

    @JSExport
    public static void look(double yaw, double pitch) {
        guest.s.me.yaw = MathX.wrap((float) yaw);
        guest.s.me.pitch = (float) MathX.clamp(pitch, -89.9, 89.9);
    }

    @JSExport
    public static void prefer(boolean autoJump, int particles) {
        guest.s.autoJump = autoJump;
        guest.s.particles.amount = particles;
        guest.scene.renderer.q.particles = particles;
    }

    @JSExport
    public static void fly(boolean on) { if (guest.s.creative() || guest.s.ghost()) guest.s.me.flying = on; }

    @JSExport
    public static void hideHand(boolean on) { guest.scene.hideHand = on; }

    @JSExport
    public static void setView(int chunks) {
        guest.scene.renderer.q.view = chunks;
        guest.s.conn.send(new Packets.View(chunks + 2));
    }

    @JSExport
    public static Float64Array frame(double a, double dt, int w, int h) { return Float64Array.copyFromJavaArray(guest.frame(a, dt, w, h)); }

    /** Cena em curso: tipo, se ja pode mostrar a tela, escuro, faixas e se prende os controles. */
    @JSExport
    public static Float64Array cine(double a) {
        var c = guest.s.cine;
        c.calm = guest.calm;
        return Float64Array.copyFromJavaArray(new double[]{c.kind.ordinal(), c.over() ? 1 : 0, c.dark(a), c.bars(a), c.holds() ? 1 : 0});
    }

    @JSExport
    public static void cineSkip() { guest.s.cine.skip(); }

    @JSExport
    public static void calm(boolean on) { guest.calm = on; }

    /** 0 olhos, 1 costas, 2 frente. */
    @JSExport
    public static void camera(int n) { guest.scene.camera = n; }

    /** Campo de visao em graus, claridade de 0 a 100, balanco do passo e tremor. */
    @JSExport
    public static void comfort(int fov, int brightness, boolean bob, boolean shake) {
        guest.settings.fov = fov;
        guest.settings.brightness = brightness;
        guest.settings.bob = bob;
        guest.settings.shake = shake;
    }

    @JSExport
    public static Int32Array figure(double turn) { return Int32Array.copyFromJavaArray(guest.scene.figure(guest.s, (float) turn, guest.figure).data().copy()); }

    /** Janela para a lista, sem copiar: vale ate a proxima mudanca dela, tempo de sobra para mandar a placa. */
    private static Int32Array lent(br.vortex.client.engine.IntList l) {
        Int32Array a = Int32Array.fromJavaArray(l.a);
        return new Int32Array(a.getBuffer(), a.getByteOffset(), l.n);
    }

    /** Vertices do quadro: 0 opacos, 1 transparentes, 2 mao, 3 so sombra. */
    @JSExport
    public static Int32Array batch(int i) {
        var v = guest.scene.view;
        return lent((i == 0 ? v.solid : i == 1 ? v.blend : i == 2 ? v.hand : v.shade).data());
    }

    @JSExport
    public static Float32Array near(int max) { return Float32Array.copyFromJavaArray(guest.lights(max)); }

    @JSExport
    public static Float32Array ripples() { return Float32Array.copyFromJavaArray(guest.scene.view.ripples); }

    /** x, y, z, yaw, pitch, no chao, voando, na agua, entrou, morto, seres. */
    @JSExport
    public static Float64Array me() {
        Session s = guest.s;
        return Float64Array.copyFromJavaArray(new double[]{s.me.x, s.me.y, s.me.z, s.me.yaw, s.me.pitch, s.me.onGround ? 1 : 0, s.me.flying ? 1 : 0, s.me.inWater ? 1 : 0, s.spawned ? 1 : 0, s.dead ? 1 : 0, s.entities.size()});
    }

    @JSExport
    public static int get(int x, int y, int z) { return guest.s.world.get(x, y, z); }

    @JSExport
    public static int blockId(int state) { return Blocks.id(state); }

    @JSExport
    public static boolean loaded(int x, int z) { return guest.s.world.loaded(x, z); }

    /** Luz empacotada onde esta o jogador. */
    @JSExport
    public static int lightHere() { return guest.s.world.light(MathX.floor(guest.s.me.x), MathX.floor(guest.s.me.y + 1.6), MathX.floor(guest.s.me.z)); }

    /** Bloco mirado: x,y,z e normal; vazio se nada. */
    @JSExport
    public static Int32Array aim() {
        World.Hit h = guest.s.aim;
        return Int32Array.copyFromJavaArray(h == null || guest.s.aimEntity != null || guest.s.cine.holds() ? new int[0] : new int[]{h.x(), h.y(), h.z(), h.nx(), h.ny(), h.nz()});
    }

    /** Seres por perto, para testes: numero, tipo, x, y, z, vida, distancia. */
    @JSExport
    public static String[] beings() {
        List<String> l = new ArrayList<>();
        for (ClientEntity e : guest.s.entities.values()) l.add(e.id + "|" + e.type.key + "|" + e.x + "|" + e.y + "|" + e.z + "|" + e.hp + "|" + Math.sqrt(guest.s.me.dist2(e.x, e.y, e.z)) + "|" + e.dead);
        return l.toArray(new String[0]);
    }

    @JSExport
    public static String catalog() { return Guest.catalog(tex); }
    @JSExport
    public static String bag() { return guest.bag(); }
    @JSExport
    public static String status() { return guest.status(); }
    @JSExport
    public static String toasts() { return guest.toasts(); }
    @JSExport
    public static String screen() { return guest.screen(); }
    @JSExport
    public static Int32Array forge(int slot) { return Int32Array.copyFromJavaArray(guest.forge(slot)); }
    @JSExport
    public static String gains(int slot) { return guest.gains(slot); }
    @JSExport
    public static double effort() { return guest.effort(); }
    @JSExport
    public static String place() { return guest.place(); }

    @JSExport
    public static void select(int slot) { guest.s.select(slot); }

    private static void send(Packet p) { guest.s.conn.send(p); }

    @JSExport
    public static void say(String t) { send(new Packets.Say(t)); }
    @JSExport
    public static void click(int area, int slot, int button, boolean quick) { send(new Packets.Click(area, slot, button, quick)); }
    @JSExport
    public static void toss(boolean all) { send(new Packets.Throw(all)); }
    @JSExport
    public static void swapHands() { send(new Packets.SwapHands()); }
    @JSExport
    public static void closeScreen() { send(new Packets.CloseScreen()); }
    @JSExport
    public static void craft(int recipe, int times) { send(new Packets.Craft(recipe, times)); }
    @JSExport
    public static void arrange(int recipe, int times) { send(new Packets.Arrange(recipe, times)); }
    @JSExport
    public static Int32Array undo(int slot) { return Int32Array.copyFromJavaArray(guest.undo(slot)); }

    @JSExport
    public static void upgrade(int slot) { send(new Packets.Upgrade(slot)); }
    @JSExport
    public static void skillUp(int skill) { send(new Packets.SkillUp(skill)); }
    @JSExport
    public static void travel(int index) { send(new Packets.Travel(index)); }

    @JSExport
    public static void trade(int npc, int index) { send(new Packets.Trade(npc, index)); }
    @JSExport
    public static void favor(int npc, int action) { send(new Packets.Favor(npc, action)); }
    @JSExport
    public static void creativeTake(int item) { send(new Packets.CreativeTake(item)); }
    @JSExport
    public static void respawn() { send(new Packets.RespawnReq()); }

    @JSExport
    public static String cardinal(double yaw) { return WorldCoords.cardinal(yaw); }

    /** Ceu do quadro atual: 41 numeros na ordem usada por jogo.js. */
    @JSExport
    public static Float32Array sky() {
        Sky sky = guest.scene.renderer.sky;
        float[] o = new float[41];
        float[][] v = {sky.sunDir, sky.lightDir, sky.sun, sky.amb, sky.top, sky.hor, sky.glow, sky.fog, sky.moon, sky.cloudLit, sky.cloudDark};
        int n = 0;
        for (float[] c : v) for (int i = 0; i < 3; i++) o[n++] = c[i];
        o[n++] = sky.stars;
        o[n++] = sky.moonK;
        o[n++] = sky.day;
        o[n++] = sky.density;
        o[n++] = sky.phase;
        o[n++] = sky.sunDisc;
        o[n] = sky.braseiro ? 1 : 0;
        return Float32Array.copyFromJavaArray(o);
    }

    // ---- aparencia e conquistas

    @JSExport
    public static void wardrobeLoad(String text) { (guest.wardrobe = br.vortex.client.world.Wardrobe.parse(text)).greet(Host.PLAYER); }

    @JSExport
    public static String wardrobeText() { return guest.wardrobe.text(); }

    @JSExport
    public static int wardrobeVersion() { return guest.wardrobe.version; }

    @JSExport
    public static String wardrobe() { return guest.closet(); }

    /** Conquistas que mundos antigos guardavam em bits, na ordem de entao. */
    @JSExport
    public static void wardrobeOld(int bits) { for (int i = 0; i < 21; i++) if ((bits >> i & 1) != 0) guest.wardrobe.earn(br.vortex.rpg.Achievement.values()[i]); }

    private static Look.Slot slot(int i) { return Look.Slot.values()[i]; }

    @JSExport
    public static void wardrobeSet(int slot, int option) {
        var w = guest.wardrobe;
        w.set(w.current(), w.saved.get(w.current()).name(), w.look().with(slot(slot), option));
    }

    /** Mostra sem vestir; slot negativo desiste. */
    @JSExport
    public static void wardrobeTry(int slot, int option) { guest.trial = slot < 0 ? null : guest.wardrobe.look().with(slot(slot), option); }

    @JSExport
    public static void wardrobeUse(int i) { guest.wardrobe.use(i); }

    /** -1 nova, -2 copia da atual, 0 em diante copia de uma pronta. */
    @JSExport
    public static void wardrobeNew(int from) {
        var w = guest.wardrobe;
        if (from == -1) w.add("Nova aparência", Look.of(Host.PLAYER));
        else {
            var o = from < 0 ? w.saved.get(w.current()) : br.vortex.client.world.Wardrobe.READY.get(from);
            w.add(o.name(), o.look());
        }
    }

    @JSExport
    public static void wardrobeName(String n) { guest.wardrobe.set(guest.wardrobe.current(), n, guest.wardrobe.look()); }

    @JSExport
    public static void wardrobeReset() { guest.wardrobe.set(guest.wardrobe.current(), guest.wardrobe.saved.get(guest.wardrobe.current()).name(), Look.of(Host.PLAYER)); }

    @JSExport
    public static void wardrobeRemove() { guest.wardrobe.remove(guest.wardrobe.current()); }

    @JSExport
    public static String feats() { return guest.feats(); }

    @JSExport
    public static String tags() { return guest.tags(); }

    private static Int32Array model(Look l, int kit, double turn, double zoom, double focus, double time) { return Int32Array.copyFromJavaArray(guest.scene.figure.doll(l, guest.s == null ? null : guest.s.self, kit, turn, zoom, focus, time).data().copy()); }

    /** O boneco do editor, com o que se experimenta. */
    @JSExport
    public static Int32Array doll(int kit, double turn, double zoom, double focus, double time) { return model(guest.trial != null ? guest.trial : guest.wardrobe.look(), kit, turn, zoom, focus, time); }

    /** Giro, aproximacao e altura que melhor mostram a opcao. */
    @JSExport
    public static Float64Array dollAim(int slot, int option) { return Float64Array.copyFromJavaArray(Figure.aim(slot(slot), option)); }

    @JSExport
    public static Int32Array dollPart(int slot, int option) {
        double[] q = Figure.aim(slot(slot), option);
        return model(guest.wardrobe.look().with(slot(slot), option), Figure.NADA, q[0], q[1], q[2], 0);
    }

    @JSExport
    public static Int32Array dollCode(String code) {
        Look l = Look.parse(code);
        return model(l == null ? Look.of(Host.PLAYER) : l, Figure.NADA, -18, 1, .98, 0);
    }

    // ---- imagens, blocos e sons

    @JSExport
    public static int layers() { return tex.layers.size(); }

    @JSExport
    public static Int32Array pixels(int layer) { return Int32Array.copyFromJavaArray(tex.layers.get(layer)); }

    /** Falta pintar esta camada; pedir os pixels a pinta. */
    @JSExport
    public static boolean late(int layer) { return tex.late(layer); }

    /** Relevo, aspereza e metal da camada. */
    @JSExport
    public static Int32Array material(int layer) {
        return Int32Array.copyFromJavaArray(tex.material(layer));
    }

    @JSExport
    public static int layerOf(String key) { return tex.get(key); }

    /** Um texto por bloco: id|chave|nome|forma|dureza|solta|ferramenta|material|topo|lado|icone|luz|dano. */
    @JSExport
    public static String[] blockList() {
        String[] o = new String[Blocks.count()];
        for (Block b : Blocks.all()) {
            Item i = Items.find(b.key);
            String d = b.drop == null ? b.key : b.drop;
            o[b.id] = b.id + "|" + b.key + "|" + b.name + "|" + (b.shape == Shape.AIR ? "AIR" : b.shape.name()) + "|" + b.hardness + "|" + d + "|" + b.tier + "|" + b.mat.name().toLowerCase(java.util.Locale.ROOT) + "|"
                    + tex.block[b.id * 3] + "|" + tex.block[b.id * 3 + 2] + "|" + (i == null ? -2 : tex.icon[i.id]) + "|" + (b.lr | b.lg | b.lb) + "|" + b.contact + "|" + (b.replaceable ? 1 : 0) + "|" + b.stages + "|" + (b.key.equals("grama_seca") ? 2 : b.key.startsWith("grama") || b.key.equals("folha_mata") ? 1 : 0);
        }
        return o;
    }

    @JSExport
    public static int variants(String key) { return SoundForge.variants(key); }

    @JSExport
    public static Float32Array sound(String key, int variant) { return Float32Array.copyFromJavaArray(SoundForge.make(key, variant)); }

    /** Nomes das camas de ambiente, na ordem dos pesos de beds(). */
    @JSExport
    public static String[] bedNames() { return Mix.BEDS.toArray(new String[0]); }

    @JSExport
    public static Float64Array beds(boolean in) { return Float64Array.copyFromJavaArray(Mix.beds(in ? guest.s : null, guest.ambience)); }

    @JSExport
    public static String mood(boolean in) { return Mix.mood(in ? guest.s : null, guest.ambience).name(); }

    @JSExport
    public static Float32Array compose(String mood, int piece) { return Float32Array.copyFromJavaArray(Composer.compose(Composer.Mood.valueOf(mood), 11 + piece)); }

    // ---- paridade: gera chunks avulsos para comparar com o Java

    private static Generator gen;
    private static Chunk one;

    @JSExport
    public static void openGenerator(String seed) { gen = Generator.of(0, Hash.seedFromText(seed)); }

    @JSExport
    public static Int16Array generate(int cx, int cz) {
        one = gen.generate(cx, cz).chunk();
        return Int16Array.copyFromJavaArray(one.blocks);
    }

    /** O chunk de generate() compactado, como a versao sem criaturas gravava. */
    @JSExport
    public static Int8Array packed() { return Int8Array.copyFromJavaArray(ChunkCodec.encode(one)); }

    /** O chunk de generate() depois de compactado e aberto de novo. */
    @JSExport
    public static Int16Array again() throws IOException { return Int16Array.copyFromJavaArray(ChunkCodec.decode(one.cx, one.cz, ChunkCodec.encode(one)).blocks); }
}
