package br.vortex.web;

import br.vortex.client.audio.SoundForge;
import br.vortex.client.render.Mesher;
import br.vortex.client.render.Sky;
import br.vortex.client.render.Textures;
import br.vortex.client.world.ClientWorld;
import br.vortex.client.world.PlayerController;
import br.vortex.gen.Generator;
import br.vortex.gen.OverworldGen;
import br.vortex.gen.Sites;
import br.vortex.item.Item;
import br.vortex.item.Items;
import br.vortex.net.ChunkCodec;
import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Layer;
import br.vortex.world.Shape;
import br.vortex.world.World;
import br.vortex.world.coords.WorldCoords;
import java.io.IOException;
import org.teavm.jso.JSBody;
import org.teavm.jso.JSExport;
import org.teavm.jso.typedarrays.Float32Array;
import org.teavm.jso.typedarrays.Int16Array;
import org.teavm.jso.typedarrays.Int32Array;
import org.teavm.jso.typedarrays.Int8Array;

/**
 * Ponte entre o nucleo do jogo e a pagina. O mesmo codigo roda em dois lugares: na oficina (worker), que
 * gera, ilumina e monta malhas, e na pagina, que so guarda os blocos para fisica e mira.
 */
public final class Web {
    private Web() {}

    private static Textures tex;
    private static Mesher mesher;
    private static Generator gen;
    /** O mundo em uso; na oficina e o mesmo objeto que full. */
    private static World world;
    private static ClientWorld full;
    private static final PlayerController me = new PlayerController();
    private static final Sky sky = new Sky();
    private static int[] split = new int[2];

    /** Mundo da pagina: sem luz propria, que vem pronta da oficina. */
    private static final class Shell extends World {
        Shell() { super(0); }

        @Override
        protected boolean lights() { return false; }
    }

    public static void main(String[] a) {}

    // ---- oficina

    @JSExport
    public static void openWorkshop(String seed) {
        gen = Generator.of(0, Hash.seedFromText(seed));
        world = full = new ClientWorld(0);
        tex = new Textures();
        mesher = new Mesher(tex);
    }

    @JSExport
    public static boolean has(int cx, int cz) { return world.chunk(cx, cz) != null; }

    @JSExport
    public static boolean ready(int cx, int cz) { return full.ready(cx, cz); }

    /** Instala um chunk, gravado ou gerado. */
    @JSExport
    public static void produce(int cx, int cz, Int8Array saved) throws IOException {
        Chunk c = null;
        if (saved != null) c = ChunkCodec.decode(cx, cz, saved.copyToJavaArray());
        world.addChunk(c != null ? c : gen.generate(cx, cz).chunk());
    }

    @JSExport
    public static Int16Array blocks(int cx, int cz) { return Int16Array.copyFromJavaArray(world.chunk(cx, cz).blocks); }

    @JSExport
    public static Int8Array biomes(int cx, int cz) { return Int8Array.copyFromJavaArray(world.chunk(cx, cz).biomes); }

    @JSExport
    public static Int8Array encode(int cx, int cz) { return Int8Array.copyFromJavaArray(ChunkCodec.encode(world.chunk(cx, cz))); }

    @JSExport
    public static void drop(int cx, int cz) {
        world.removeChunk(cx, cz);
        full.dirty.remove(MathX.key(cx, cz));
    }

    /** Secoes sujas da coluna, em bits; quem pede assume que vai refaze-las. */
    @JSExport
    public static int takeDirty(int cx, int cz) {
        Integer d = full.dirty.remove(MathX.key(cx, cz));
        return d == null ? 0 : d;
    }

    /** Colunas com malha vencida, como pares x,z. */
    @JSExport
    public static Int32Array dirtyColumns() {
        int[] o = new int[full.dirty.size() * 2];
        int n = 0;
        for (long k : full.dirty.keySet()) {
            o[n++] = MathX.keyX(k);
            o[n++] = MathX.keyZ(k);
        }
        return Int32Array.copyFromJavaArray(o);
    }

    /** Vertices da secao: solidos seguidos dos recortados. solidQuads() diz onde muda. */
    @JSExport
    public static Int32Array mesh(int cx, int sy, int cz) {
        mesher.build(world, cx, sy, cz);
        split[0] = mesher.solid.n / 24;
        int[] g = java.util.Arrays.copyOf(mesher.solid.a, mesher.solid.n + mesher.cut.n);
        System.arraycopy(mesher.cut.a, 0, g, mesher.solid.n, mesher.cut.n);
        return Int32Array.copyFromJavaArray(g);
    }

    @JSExport
    public static int solidQuads() { return split[0]; }

    @JSExport
    public static Int32Array meshWater() { return Int32Array.copyFromJavaArray(mesher.water.copy()); }

    @JSExport
    public static int lightAt(int x, int y, int z) { return world.light(x, y, z); }

    // ---- pagina

    @JSExport
    public static void openPage() {
        world = new Shell();
        tex = new Textures();
    }

    @JSExport
    public static void resetPage() { world = new Shell(); }

    @JSExport
    public static void install(int cx, int cz, Int16Array blocks, Int8Array biomes) { world.addChunk(new Chunk(cx, cz, blocks.copyToJavaArray(), biomes.copyToJavaArray())); }

    @JSExport
    public static boolean set(int x, int y, int z, int state) { return world.set(x, y, z, state); }

    @JSExport
    public static int get(int x, int y, int z) { return world.get(x, y, z); }

    @JSExport
    public static boolean loaded(int x, int z) { return world.loaded(x, z); }

    @JSExport
    public static int ground(int x, int z) { return world.ground(x, z); }

    /** Bloco mirado: x,y,z, normal e ponto; vazio se nada. */
    @JSExport
    public static Int32Array aim(double x, double y, double z, double dx, double dy, double dz, double max) {
        World.Hit h = world.raycast(x, y, z, dx, dy, dz, max, false);
        return Int32Array.copyFromJavaArray(h == null ? new int[0] : new int[]{h.x(), h.y(), h.z(), h.nx(), h.ny(), h.nz()});
    }

    @JSExport
    public static void place(double x, double y, double z, double yaw, double pitch) { me.place(x, y, z, (float) yaw, (float) pitch); }

    @JSExport
    public static void look(double yaw, double pitch) {
        me.yaw = (float) yaw;
        me.pitch = (float) pitch;
    }

    @JSExport
    public static void step(double side, double ahead, boolean jump, boolean sneak, boolean run, boolean mayFly, boolean autoJump) { me.tick(world, side, ahead, jump, sneak, run, false, mayFly, true, autoJump); }

    @JSExport
    public static void fly(boolean on) { me.flying = on; }

    /** x,y,z interpolados, altura dos olhos, no chao, voando, na agua, queda ao pousar, passos, submerso, vx, vz, na lava. */
    @JSExport
    public static Float64 state(double a) {
        return pack(me.px(a), me.py(a), me.pz(a), me.peye(a), me.onGround ? 1 : 0, me.flying ? 1 : 0, me.inWater ? 1 : 0, me.landed, me.stepped, me.submerged(world, a), me.vx, me.vz, me.inLava ? 1 : 0);
    }

    /** Vetor de numeros do lado da pagina, sem arredondar a posicao. */
    public interface Float64 extends org.teavm.jso.JSObject {}

    @JSBody(params = {"a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m"}, script = "return [a,b,c,d,e,f,g,h,i,j,k,l,m];")
    private static native Float64 pack(double a, double b, double c, double d, double e, double f, double g, double h, double i, double j, double k, double l, double m);

    /** Bloco cabe sem prender o jogador? */
    @JSExport
    public static boolean blocked(int x, int y, int z, int state) {
        double r = .3;
        for (float[] b : Blocks.of(state).collision(Blocks.meta(state), 0))
            if (me.x + r > x + b[0] && me.x - r < x + b[3] && me.y + 1.8 > y + b[1] && me.y < y + b[4] && me.z + r > z + b[2] && me.z - r < z + b[5]) return true;
        return false;
    }

    /** Estado com o lado certo para o bloco posto na face (nx,ny,nz), ou -1 se ali nao cabe. */
    @JSExport
    public static int fit(int id, int x, int y, int z, int nx, int ny, int nz, double yaw) {
        Block b = Blocks.of(id);
        int meta = 0, dir = new int[]{2, 3, 0, 1}[Math.floorMod(Math.round((float) yaw / 90), 4)];
        if (b == Blocks.TOCHA || b == Blocks.TOCHA_RITUAL || b == Blocks.ESCADA_MAO) {
            meta = nz == 1 ? 1 : nz == -1 ? 2 : nx == 1 ? 3 : nx == -1 ? 4 : 0;
            if (!(meta == 0 ? b != Blocks.ESCADA_MAO && world.block(x, y - 1, z).solid : world.block(x - nx, y, z - nz).opaque)) return -1;
        } else if (b.key.startsWith("laje")) meta = ny == -1 ? 1 : 0;
        else if (b.key.startsWith("degrau")) meta = dir;
        if (b.needsGround && !world.block(x, y - 1, z).solid) return -1;
        return Blocks.state(b, meta);
    }

    @JSExport
    public static String biome(int x, int z) { return world.loaded(x, z) ? world.biome(x, z).nome : ""; }

    @JSExport
    public static String layer(int y) { return Layer.of(y).nome; }

    @JSExport
    public static String cardinal(double yaw) { return WorldCoords.cardinal(yaw); }

    /** Ceu do instante: 33 numeros na ordem usada por jogo.js. */
    @JSExport
    public static Float32Array sky(double time, double rain, int x, int z, double dt) {
        sky.update(time, rain, world.loaded(x, z) ? world.biome(x, z) : Biome.MATA_YBYRA, false, dt);
        float[] o = new float[41];
        float[][] v = {sky.sunDir, sky.lightDir, sky.sun, sky.amb, sky.top, sky.hor, sky.glow, sky.fog, sky.moon, sky.cloudLit, sky.cloudDark};
        int n = 0;
        for (float[] c : v) for (int i = 0; i < 3; i++) o[n++] = c[i];
        o[n++] = sky.stars;
        o[n++] = sky.moonK;
        o[n++] = sky.day;
        o[n++] = sky.density;
        o[n++] = sky.phase;
        o[n] = sky.sunDisc;
        return Float32Array.copyFromJavaArray(o);
    }

    // ---- imagens, blocos e sons

    @JSExport
    public static int layers() { return tex.layers.size(); }

    @JSExport
    public static Int32Array pixels(int layer) { return Int32Array.copyFromJavaArray(tex.layers.get(layer)); }

    private static java.util.List<int[]> mats;

    /** Relevo, aspereza e metal da camada. */
    @JSExport
    public static Int32Array material(int layer) {
        if (mats == null) mats = tex.materials();
        return Int32Array.copyFromJavaArray(mats.get(layer));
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
    public static Float32Array sound(String key, int variant) { return Float32Array.copyFromJavaArray(SoundForge.make(key, variant)); }

    /** Terra firme perto de uma aldeia, como o jogo faz, sem gerar nada. */
    @JSExport
    public static Int32Array spawn(String seed) {
        OverworldGen g = new OverworldGen(Hash.seedFromText(seed));
        Sites.Site v = g.sites().nearest("aldeia", 0, 0, 3);
        int ox = v == null ? 0 : v.x() + 42, oz = v == null ? 0 : v.z() + 20;
        for (int r = 0; r < 400; r += 4)
            for (int a = 0; a < 16; a++) {
                int x = ox + (int) (Math.cos(a * .3927) * r), z = oz + (int) (Math.sin(a * .3927) * r), h = g.height(x, z);
                if (h <= World.SEA || h > World.SEA + 34 || Math.abs(g.height(x + 2, z) - h) > 1 || Math.abs(g.height(x, z + 2) - h) > 1) continue;
                return Int32Array.copyFromJavaArray(new int[]{x, h + 1, z, v == null ? 0 : v.x(), v == null ? 0 : v.z()});
            }
        return Int32Array.copyFromJavaArray(new int[]{0, 100, 0, 0, 0});
    }
}
