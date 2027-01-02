package br.vortex.client.map;

import br.vortex.client.render.Textures;
import br.vortex.client.world.Session;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;

/** Anota o que chega do servidor e compoe a imagem do minimapa, sem saber onde ela sera mostrada. */
public final class MapFrame {
    /** Maior lado da imagem e blocos do centro a borda em cada aproximacao. */
    public static final int TEX = 512;
    public static final int[] REACH = {32, 64, 128};
    public final WorldMap map;
    public final CaveView cave = new CaveView();
    /** Imagem de side() por side(), com o bloco (ox,oz) no meio. */
    public final int[] px = new int[TEX * TEX];
    public int ox, oz;
    /** Subsolo a mostra. */
    public boolean under;
    private final int[] top;
    private int serial = -1, shownVersion = -1, reach = -1;
    private double wait, scanWait;
    private boolean fresh, fallen;

    public MapFrame(Shelf shelf, Textures t) {
        top = colors(t);
        boolean[] tinted = new boolean[1024];
        for (Block b : new Block[]{Blocks.GRAMA, Blocks.GRAMA_MATA, Blocks.GRAMA_SECA, Blocks.FOLHA_MATA}) tinted[b.id] = true;
        map = new WorldMap(shelf, top, tinted);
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

    /** Devolve true se a imagem mudou. */
    public boolean update(Session s, int zoom, double dt, boolean show) {
        if (s.worldSerial != serial) {
            serial = s.worldSerial;
            reach = -1;
        }
        map.absorb(s.world, s.world.mapped, 6);
        map.idle(System.nanoTime());
        // marca o lugar onde o jogador caiu
        if (s.spawned && s.dead && !fallen) map.death(s.world.dim, MathX.floor(s.me.x), MathX.floor(s.me.y), MathX.floor(s.me.z));
        fallen = s.spawned ? s.dead : fallen;
        if (s.charted != null) {
            int i = s.charted.here() * 3;
            int[] a = s.charted.at();
            map.travel(s.world.dim, a[i], a[i + 1], a[i + 2], s.charted.names()[s.charted.here()]);
            s.charted = null;
        }
        if (!show || !s.spawned) return false;
        wait -= dt;
        scanWait -= dt;
        int x = MathX.floor(s.me.x), y = MathX.floor(s.me.y + 1.5), z = MathX.floor(s.me.z), r = REACH[zoom];
        boolean dark = s.world.dim == 0 && s.world.loaded(x, z) && s.world.skyLight(x, y, z) < 3 && y < s.world.ground(x, z) - 3;
        if (dark && (scanWait <= 0 || !under)) {
            cave.scan(s.world, s.me.x, s.me.y, s.me.z, top);
            scanWait = .3;
            fresh = true;
        }
        if (dark != under) reach = -1;
        under = dark;
        if (reach == r && x == ox && z == oz && !fresh && (map.version == shownVersion || wait > 0)) return false;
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
        return true;
    }

    /** Folga alem da borda: o mapa girado mostra os cantos. */
    public int side() { return Math.min(TEX, (int) (reach * 2 * 1.45) + 4); }
}
