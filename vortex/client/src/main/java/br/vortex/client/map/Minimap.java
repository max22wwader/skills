package br.vortex.client.map;

import br.vortex.client.Settings;
import br.vortex.client.engine.Gpu;
import br.vortex.client.render.Textures;
import br.vortex.client.world.Session;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;

/** Liga o mapa ao jogo: absorve o que chega do servidor e mantem a imagem do minimapa na placa de video. */
public final class Minimap {
    /** Lado da textura e blocos do centro a borda em cada aproximacao. */
    public static final int TEX = 512;
    public static final int[] REACH = {32, 64, 128};
    public final WorldMap map;
    public final CaveView cave = new CaveView();
    public final int texture;
    private final int[] px = new int[TEX * TEX], top;
    private int serial = -1, shownVersion = -1, ox, oz, reach = -1;
    private double wait, scanWait;
    /** Subsolo a mostra. */
    public boolean under;
    private boolean fresh;

    public Minimap(Path dir, Textures t) {
        top = colors(t);
        boolean[] tinted = new boolean[1024];
        for (Block b : new Block[]{Blocks.GRAMA, Blocks.GRAMA_MATA, Blocks.GRAMA_SECA, Blocks.FOLHA_MATA}) tinted[b.id] = true;
        map = new WorldMap(dir, top, tinted);
        texture = Gpu.canvas(TEX);
    }

    /** Media da textura do topo de cada bloco. */
    public static int[] colors(Textures t) {
        int[] o = new int[1024];
        for (Block b : Blocks.all()) {
            if (!WorldMap.drawn(b)) continue;
            long r = 0, g = 0, l = 0, n = 0;
            for (int c : t.layers.get(t.block[b.id * 3])) if (c >>> 24 > 127) {
                r += c >> 16 & 255;
                g += c >> 8 & 255;
                l += c & 255;
                n++;
            }
            o[b.id] = n == 0 ? 0xff808080 : 0xff000000 | (int) (r / n) << 16 | (int) (g / n) << 8 | (int) (l / n);
        }
        return o;
    }

    /** Marca o lugar onde o jogador caiu. */
    private boolean fallen;

    public void update(Session s, Settings o, double dt, boolean show) {
        if (s.worldSerial != serial) {
            serial = s.worldSerial;
            reach = -1;
        }
        map.absorb(s.world, s.world.mapped, 6);
        map.idle(System.nanoTime());
        if (s.spawned && s.dead && !fallen) map.death(s.world.dim, MathX.floor(s.me.x), MathX.floor(s.me.y), MathX.floor(s.me.z));
        fallen = s.spawned ? s.dead : fallen;
        if (!show || !s.spawned) return;
        wait -= dt;
        scanWait -= dt;
        int x = MathX.floor(s.me.x), y = MathX.floor(s.me.y + 1.5), z = MathX.floor(s.me.z), r = REACH[o.mapZoom];
        boolean dark = s.world.dim == 0 && s.world.loaded(x, z) && s.world.skyLight(x, y, z) < 3 && y < s.world.ground(x, z) - 3;
        if (dark && (scanWait <= 0 || !under)) {
            cave.scan(s.world, s.me.x, s.me.y, s.me.z, top);
            scanWait = .3;
            fresh = true;
        }
        if (dark != under) reach = -1;
        under = dark;
        if (reach == r && x == ox && z == oz && !fresh && (map.version == shownVersion || wait > 0)) return;
        wait = .25;
        fresh = false;
        ox = x;
        oz = z;
        reach = r;
        shownVersion = map.version;
        int n = side();
        map.view(px, n, n, s.world.dim, x - n / 2, z - n / 2, 1, 1);
        if (under) for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) {
            int c = cave.at(x - n / 2 + i, z - n / 2 + j), k = j * n + i;
            px[k] = c != 0 ? c : px[k] == 0 ? 0 : 0xff000000 | WorldMap.scale(px[k], .22);
        }
        Gpu.paint(texture, n, n, px);
    }

    /** Folga alem da borda: o mapa girado mostra os cantos. */
    /** Vetores "direita" e "frente" do minimapa, em blocos: fixo no norte ou girando com o olhar. */
    public static double[] axes(boolean turn, double yaw) {
        double a = Math.toRadians(turn ? yaw : 180);
        return new double[]{-Math.cos(a), -Math.sin(a), -Math.sin(a), Math.cos(a)};
    }

    private int side() { return Math.min(TEX, (int) (reach * 2 * 1.45) + 4); }

    /** Coordenada de textura do bloco (x,z). */
    public float u(double x) { return (float) ((x - ox + side() / 2) / TEX); }
    public float v(double z) { return (float) ((z - oz + side() / 2) / TEX); }

    public void close() {
        map.close();
        Gpu.delete(texture);
    }
}
