package br.vortex.gen;

import static br.vortex.world.Blocks.*;

import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.util.Noise;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.util.List;
import java.util.SplittableRandom;

/** Superficie: relevo continuo por ruido, biomas por clima, cavernas 3D, estruturas e vegetacao. */
public final class OverworldGen implements Generator {
    private static final int SEA = World.SEA, H = Chunk.H;
    private final long seed;
    private final Noise cont, temp, moist, mnt, hill, ridge, val, riv, trail, c1, c2, c3, det;
    private final Sites sites;

    public OverworldGen(long seed) {
        this.seed = seed;
        Noise[] n = new Noise[13];
        for (int i = 0; i < n.length; i++) n[i] = new Noise(Hash.of(seed, i, 0, 1000));
        cont = n[0]; temp = n[1]; moist = n[2]; mnt = n[3]; hill = n[4]; ridge = n[5]; val = n[6];
        riv = n[7]; trail = n[8]; c1 = n[9]; c2 = n[10]; c3 = n[11]; det = n[12];
        sites = new Sites(seed, List.of(
                new Sites.Grid("aldeia", 256, 52, 11, .95, (x, z) -> {
                    Col c = raw(x, z);
                    return c.h > SEA + 1 && c.h < SEA + 26 && c.river < .02 && c.biome != Biome.SERRA && c.biome != Biome.VALE && c.biome != Biome.MANGUE ? c.h + 1 : -1;
                }),
                new Sites.Grid("templo", 320, 24, 12, .9, (x, z) -> {
                    Col c = raw(x, z);
                    return c.h > SEA + 1 && c.h < SEA + 30 && c.river < .02 && (c.biome == Biome.MATA_YBYRA || c.biome == Biome.MATA_NEBLINA || c.biome == Biome.VALE || c.biome == Biome.CHAPADA) && far(x, z) ? c.h + 1 : -1;
                }),
                new Sites.Grid("ruina", 128, 14, 13, .6, (x, z) -> {
                    Col c = raw(x, z);
                    return c.h > SEA + 1 && c.h < SEA + 40 && c.river < .02 && far(x, z) && clear("templo", x, z, 34) && clear("poco_breu", x, z, 28) ? c.h + 1 : -1;
                }),
                new Sites.Grid("poco_breu", 352, 18, 14, .9, (x, z) -> {
                    Col c = raw(x, z);
                    return c.h > SEA && c.h < SEA + 30 && c.river < .02 && c.biome != Biome.COSTA && far(x, z) && clear("templo", x, z, 40) ? c.h + 1 : -1;
                })));
    }

    /** Longe o bastante da aldeia da mesma celula. */
    private boolean far(int x, int z) {
        return clear("aldeia", x, z, 62);
    }

    private boolean clear(String kind, int x, int z, int dist) {
        for (int dx = -dist; dx <= dist; dx += 2 * dist)
            for (int dz = -dist; dz <= dist; dz += 2 * dist) {
                Sites.Site v = sites.cellSite(kind, x + dx, z + dz);
                if (v != null && Math.hypot(v.x() - x, v.z() - z) < dist) return false;
            }
        return true;
    }

    public Sites sites() {
        return sites;
    }

    record Col(int h, Biome biome, double river, double vale) {}

    Col raw(int x, int z) {
        double c = cont.fbm2(x / 900.0, z / 900.0, 4) * 1.9 + .28;
        double t = temp.fbm2(x / 520.0, z / 520.0, 3) * 2.3, m = moist.fbm2(x / 460.0, z / 460.0, 3) * 2.4;
        double hi = hill.fbm2(x / 170.0, z / 170.0, 4);
        double land = MathX.smooth(-.22, .2, c);
        double mt = MathX.smooth(.12, .55, mnt.fbm2(x / 560.0, z / 560.0, 3) * 2) * MathX.smooth(.6, 1, land);
        double h = MathX.lerp(SEA - 22, SEA + 7, land) + hi * (5 + 11 * land);
        h += mt * (ridge.ridge2(x / 230.0, z / 230.0, 4) * 62 - 6);
        double flat = MathX.smooth(.25, .6, m) * MathX.smooth(-.15, .2, t) * MathX.smooth(-.1, .3, val.fbm2(z / 500.0 + 90, x / 500.0, 2) * 2) * (1 - mt) * MathX.smooth(.7, 1, land);
        h = MathX.lerp(h, SEA + .6 + hi * 4, flat * .95);
        double v = MathX.smooth(.32, .58, val.fbm2(x / 430.0, z / 430.0, 3) * 2.2) * (1 - mt) * (1 - flat) * MathX.smooth(.8, 1, land);
        if (v > 0) {
            double hv = h + 13 * v + hi * 10, s = hv / 8, f = s - Math.floor(s);
            h = MathX.lerp(h, (Math.floor(s) + MathX.smooth(.8, 1, f)) * 8, v);
        }
        double r = 0;
        if (land > .6) {
            double q = Math.abs(riv.fbm2(x / 440.0, z / 440.0, 3));
            r = (1 - MathX.smooth(.012, .05, q)) * (1 - mt * .85);
            if (h > SEA - 4) h = MathX.lerp(h, SEA - 4, r);
        }
        int ih = (int) Math.round(MathX.clamp(h, 8, H - 14));
        Biome b;
        if (land < .55 && ih < SEA - 2) b = Biome.MAR;
        else if (land < .82 && ih <= SEA + 4 && r < .3) b = m > .3 && t > -.3 ? Biome.MANGUE : Biome.COSTA;
        else if (mt > .5 && ih > SEA + 22) b = Biome.SERRA;
        else if (v > .5) b = Biome.VALE;
        else if (flat > .5) b = Biome.ALAGADOS;
        else if (t > .12) b = m > .16 ? Biome.MATA_YBYRA : m < -.3 ? Biome.SERTAO : Biome.CHAPADA;
        else if (t < -.22) b = m > .05 ? Biome.MATA_NEBLINA : Biome.COXILHAS;
        else b = m > 0 ? Biome.MATA_NEBLINA : m > -.35 ? Biome.CHAPADA : Biome.SERTAO;
        return new Col(ih, b, r, v);
    }

    /** Relevo final, ja aplainado em volta das aldeias. */
    Col col(int x, int z) {
        Col c = raw(x, z);
        Sites.Site s = sites.cellSite("aldeia", x, z);
        if (s == null) return c;
        double d = Math.hypot(s.x() - x, s.z() - z);
        if (d > 46) return c;
        double k = 1 - MathX.smooth(29, 46, d);
        int h = (int) Math.round(MathX.lerp(c.h, s.y() - 1, k));
        return new Col(h, k > .5 && (c.biome == Biome.MAR || c.biome == Biome.MANGUE) ? Biome.CHAPADA : c.biome, k > .3 ? 0 : c.river, c.vale);
    }

    @Override
    public int height(int x, int z) {
        return col(x, z).h;
    }

    public Biome biome(int x, int z) {
        return col(x, z).biome;
    }

    private Block top(Biome b, int x, int z, int h) {
        double n = det.n2(x / 9.0, z / 9.0);
        return switch (b) {
            case MATA_YBYRA, MATA_NEBLINA -> GRAMA_MATA;
            case CHAPADA -> n > .45 ? TERRA_ROXA : GRAMA_SECA;
            case ALAGADOS -> n > .5 ? ARGILA : GRAMA;
            case SERTAO -> n > .25 ? AREIA : n < -.45 ? GRAMA_SECA : TERRA_RACHADA;
            case MANGUE -> LAMA;
            case COSTA -> h > SEA + 3 && n > 0 ? GRAMA : AREIA;
            case SERRA -> h > 92 + n * 6 ? GRANITO : n > .5 ? CASCALHO : GRAMA;
            case MAR -> n > .35 ? CASCALHO : n < -.45 ? ARGILA : AREIA;
            default -> GRAMA;
        };
    }

    private static Block under(Block top) {
        if (top == GRAMA_SECA || top == TERRA_ROXA) return TERRA_ROXA;
        if (top == GRAMA || top == GRAMA_MATA || top == TRILHA) return TERRA;
        if (top == AREIA) return AREIA;
        return top;
    }

    @Override
    public Result generate(int cx, int cz) {
        Chunk c = new Chunk(cx, cz);
        Placer p = new Placer(c, seed);
        SplittableRandom r = Hash.rng(seed, cx, cz, 1);
        int bx = cx << 4, bz = cz << 4;
        Col[] cols = new Col[256];
        double[][] cave = caves(bx, bz);
        for (int z = 0; z < 16; z++)
            for (int x = 0; x < 16; x++) {
                int gx = bx + x, gz = bz + z;
                Col k = cols[z << 4 | x] = col(gx, gz);
                c.biomes[z << 4 | x] = (byte) k.biome.ordinal();
                boolean wet = k.h < SEA;
                Block top = top(k.biome, gx, gz, k.h);
                if (k.river > .45 && k.h < SEA + 1) top = det.n2(gx / 7.0, gz / 7.0) > .1 ? CASCALHO : AREIA;
                else if (wet && top != AREIA && top != LAMA && top != CASCALHO && top != ARGILA) top = k.biome == Biome.ALAGADOS ? ARGILA : AREIA;
                else if (!wet && k.h > SEA && k.biome != Biome.SERRA && k.biome != Biome.COSTA && Math.abs(trail.fbm2(gx / 260.0, gz / 260.0, 2)) < .0075) top = TRILHA;
                Block sub = under(top);
                int depth = 3 + (int) (det.n2(gx / 14.0 + 50, gz / 14.0) * 2);
                double strata = det.n2(gx / 90.0, gz / 90.0) * 6;
                boolean open = det.fbm2(gx / 110.0 + 700, gz / 110.0, 2) > .24;
                for (int y = 0; y <= Math.max(k.h, SEA); y++) {
                    Block b;
                    if (y > k.h) b = AGUA;
                    else if (y == 0 || y < 3 && r.nextInt(3) > y) b = ROCHA_RAIZ;
                    else if (y == k.h) b = top;
                    else if (y > k.h - depth) b = sub;
                    else {
                        double s = y + strata;
                        b = s < 16 ? BASALTO : s > 38 && s < 44 ? CALCARIO : k.biome == Biome.SERRA && s > 66 ? GRANITO : (k.biome == Biome.SERTAO || k.biome == Biome.CHAPADA) && s > 46 ? ARENITO : PEDRA;
                    }
                    if (y > 2 && y <= k.h && !(k.h <= SEA + 1 && y > k.h - 9) && (open || y < k.h - 7) && carved(cave, x, y, z)) b = y < 9 ? LAVA : AR;
                    if (b != AR) c.blocks[y << 8 | z << 4 | x] = (short) b.id;
                }
            }
        ores(p, r, bx, bz);
        for (Sites.Site s : sites.near(cx, cz, 48)) if (!s.kind().equals("aldeia")) Structures.build(p, s);
        for (int dz = -1; dz <= 1; dz++) for (int dx = -1; dx <= 1; dx++) trees(p, cx + dx, cz + dz);
        // a aldeia vem por ultimo para limpar arvores que cairiam sobre as casas
        for (Sites.Site s : sites.near(cx, cz, 48)) if (s.kind().equals("aldeia")) Structures.build(p, s);
        falls(p, r, cols, bx, bz);
        plants(p, r, cols, bx, bz);
        return new Result(c, p.spawns);
    }

    /** Amostra o ruido das cavernas numa grade 4x4x4 para interpolar depois. */
    private double[][] caves(int bx, int bz) {
        double[][] g = new double[3][5 * 5 * 33];
        for (int i = 0; i < 5; i++)
            for (int k = 0; k < 5; k++)
                for (int j = 0; j < 33; j++) {
                    double x = bx + i * 4, y = j * 4, z = bz + k * 4;
                    int n = (j * 5 + k) * 5 + i;
                    g[0][n] = c1.n3(x / 46, y / 26, z / 46);
                    g[1][n] = c2.n3(x / 46, y / 26, z / 46);
                    g[2][n] = c3.n3(x / 62, y / 30, z / 62) - Math.max(0, (y - 34) / 60);
                }
        return g;
    }

    private static double tri(double[] g, int x, int y, int z) {
        int i = x >> 2, j = y >> 2, k = z >> 2, n = (j * 5 + k) * 5 + i;
        double u = (x & 3) / 4.0, v = (y & 3) / 4.0, w = (z & 3) / 4.0;
        double a = MathX.lerp(MathX.lerp(g[n], g[n + 1], u), MathX.lerp(g[n + 5], g[n + 6], u), w);
        double b = MathX.lerp(MathX.lerp(g[n + 25], g[n + 26], u), MathX.lerp(g[n + 30], g[n + 31], u), w);
        return MathX.lerp(a, b, v);
    }

    private static boolean carved(double[][] g, int x, int y, int z) {
        double a = tri(g[0], x, y, z), b = tri(g[1], x, y, z);
        return a * a + b * b < .0085 || tri(g[2], x, y, z) > .5;
    }

    static void vein(Placer p, SplittableRandom r, int bx, int bz, Block ore, int veins, int size, int y0, int y1, Block... host) {
        for (int i = 0; i < veins; i++) {
            int x = bx + r.nextInt(16), y = y0 + r.nextInt(y1 - y0), z = bz + r.nextInt(16);
            for (int k = 0; k < size; k++) {
                int s = p.get(x, y, z);
                for (Block h : host) if (s == h.id) p.set(x, y, z, ore);
                switch (r.nextInt(6)) {
                    case 0 -> x++;
                    case 1 -> x--;
                    case 2 -> y++;
                    case 3 -> y--;
                    case 4 -> z++;
                    default -> z--;
                }
            }
        }
    }

    private void ores(Placer p, SplittableRandom r, int bx, int bz) {
        Block[] host = {PEDRA, GRANITO, CALCARIO, BASALTO, ARENITO};
        vein(p, r, bx, bz, CASCALHO, 5, 30, 10, 70, host);
        vein(p, r, bx, bz, ARGILA, 3, 24, 38, 60, PEDRA, CALCARIO, TERRA, AREIA);
        vein(p, r, bx, bz, MIN_TURFA, 18, 13, 8, 100, host);
        vein(p, r, bx, bz, MIN_COBRE, 15, 10, 14, 84, host);
        vein(p, r, bx, bz, MIN_FERRO, 13, 9, 5, 60, host);
        vein(p, r, bx, bz, MIN_LUME, 6, 6, 4, 44, host);
        vein(p, r, bx, bz, MIN_OURO, 4, 7, 4, 30, host);
        vein(p, r, bx, bz, MIN_TURMALINA, 3, 5, 3, 18, host);
    }

    private static final Object[][] TREES = new Object[Biome.values().length][];

    static {
        // tentativas por chunk, depois especies (repetir aumenta o peso)
        TREES[Biome.MATA_YBYRA.ordinal()] = new Object[]{9, "mata", "mata", "mata", "samauma", "acai", "acai", "bananeira", "pau_brasil"};
        TREES[Biome.CHAPADA.ordinal()] = new Object[]{2, "cerrado", "cerrado", "cerrado", "ipe", "buriti"};
        TREES[Biome.ALAGADOS.ordinal()] = new Object[]{2, "buriti", "buriti", "ipe", "juazeiro"};
        TREES[Biome.SERTAO.ordinal()] = new Object[]{3, "mandacaru", "mandacaru", "mandacaru", "juazeiro"};
        TREES[Biome.MATA_NEBLINA.ordinal()] = new Object[]{8, "mata", "mata", "pau_brasil", "ipe", "bananeira", "mangueira", "acai"};
        TREES[Biome.COXILHAS.ordinal()] = new Object[]{1, "araucaria", "araucaria", "juazeiro"};
        TREES[Biome.MANGUE.ordinal()] = new Object[]{6, "mangue"};
        TREES[Biome.COSTA.ordinal()] = new Object[]{2, "coqueiro"};
        TREES[Biome.SERRA.ordinal()] = new Object[]{3, "araucaria"};
        TREES[Biome.VALE.ordinal()] = new Object[]{5, "ipe", "mata", "mangueira", "pau_brasil", "bananeira"};
    }

    private void trees(Placer p, int cx, int cz) {
        SplittableRandom r = Hash.rng(seed, cx, cz, 2);
        Object[] o = TREES[raw(cx * 16 + 8, cz * 16 + 8).biome.ordinal()];
        int n = o == null ? 2 : (Integer) o[0];
        for (int i = 0; i < n; i++) {
            int x = cx * 16 + r.nextInt(16), z = cz * 16 + r.nextInt(16);
            SplittableRandom t = r.split();
            Col k = col(x, z);
            Object[] sp = TREES[k.biome.ordinal()];
            if (sp == null || k.biome == Biome.SERRA && k.h > 88) continue;
            String kind = (String) sp[1 + t.nextInt(sp.length - 1)];
            boolean mangrove = kind.equals("mangue");
            if (mangrove ? k.h < SEA - 3 : k.h < SEA + 1) continue;
            if (k.river > .4 && !mangrove) continue;
            if (Math.abs(trail.fbm2(x / 260.0, z / 260.0, 2)) < .012) continue;
            if (p.in(x, k.h, z) && p.get(x, k.h, z) == 0) continue;
            Trees.grow(p, t, kind, x, k.h + 1, z);
        }
    }

    /** Cachoeiras: nascente na borda de um degrau do terreno, coluna de queda e poca embaixo. */
    private void falls(Placer p, SplittableRandom r, Col[] cols, int bx, int bz) {
        int made = 0;
        for (int t = 0; t < 40 && made < 1; t++) {
            int x = 2 + r.nextInt(12), z = 2 + r.nextInt(12), d = r.nextInt(4);
            int dx = new int[]{1, -1, 0, 0}[d], dz = new int[]{0, 0, 1, -1}[d];
            Col a = cols[z << 4 | x], b = cols[z + dz << 4 | x + dx];
            if (a.vale < .5 || a.h - b.h < 5) continue;
            made++;
            for (int o = -1; o <= 1; o++) {
                int sx = x + dz * o, sz = z + dx * o;
                if (sx < 1 || sx > 14 || sz < 1 || sz > 14) continue;
                int h = cols[sz << 4 | sx].h, nx = sx + dx, nz = sz + dz;
                if (h != a.h || cols[nz << 4 | nx].h >= h) continue;
                p.set(bx + sx, h, bz + sz, AGUA);
                int bottom = Math.max(cols[nz << 4 | nx].h, SEA);
                for (int y = h; y > bottom; y--) p.set(bx + nx, y, bz + nz, state(AGUA, 8));
                if (bottom > SEA) p.set(bx + nx, bottom, bz + nz, AGUA);
            }
        }
    }

    private void plants(Placer p, SplittableRandom r, Col[] cols, int bx, int bz) {
        for (int z = 0; z < 16; z++)
            for (int x = 0; x < 16; x++) {
                Col k = cols[z << 4 | x];
                int gx = bx + x, gz = bz + z, y = k.h + 1;
                double q = r.nextDouble();
                int pick = r.nextInt(100), stack = 1 + r.nextInt(3);
                if (y >= Chunk.H - 4 || p.get(gx, y, gz) != 0) {
                    if ((k.biome == Biome.ALAGADOS || k.biome == Biome.MATA_YBYRA) && k.h < SEA && k.h > SEA - 5 && q < .06 && p.get(gx, SEA, gz) == AGUA.id && p.get(gx, SEA + 1, gz) == 0)
                        p.set(gx, SEA + 1, gz, VITORIA_REGIA);
                    continue;
                }
                Block g = of(p.get(gx, k.h, gz));
                if (g == TRILHA || g == CALCADA || !g.opaque || g.mat != br.vortex.world.Mat.TERRA && g != LAMA && g != AREIA) continue;
                boolean shore = k.h == SEA || k.h == SEA + 1;
                Block b = switch (k.biome) {
                    case MATA_YBYRA -> q < .34 ? pick < 45 ? SAMAMBAIA : pick < 80 ? CAPIM : pick < 88 ? HELICONIA : pick < 93 ? ORQUIDEA : pick < 96 ? GUARANA : pick < 98 ? MANDIOCA : COGUMELO_LUME : null;
                    case MATA_NEBLINA -> q < .34 ? pick < 45 ? SAMAMBAIA : pick < 72 ? CAPIM : pick < 84 ? BROMELIA : pick < 90 ? ORQUIDEA : pick < 94 ? CAFE : pick < 97 ? BOLDO : COGUMELO_LUME : null;
                    case CHAPADA -> q < .36 ? pick < 62 ? CAPIM : pick < 92 ? CAPIM_DOURADO : pick < 95 ? ARRUDA : pick < 97 ? MILHO : MANDIOCA : null;
                    case ALAGADOS -> shore && q < .3 ? TABOA : q < .5 ? pick < 86 ? CAPIM : pick < 93 ? HELICONIA : BOLDO : null;
                    case SERTAO -> q < .09 ? pick < 45 ? ARBUSTO_SECO : pick < 80 ? XIQUE : pick < 92 ? CAPIM_DOURADO : ARRUDA : null;
                    case COXILHAS -> q < .5 ? pick < 86 ? CAPIM : pick < 95 ? MARGARIDA : pick < 97 ? BATATA : MILHO : null;
                    case MANGUE -> q < .07 ? TABOA : null;
                    case COSTA -> q < .05 ? pick < 60 ? CAPIM : BROMELIA : null;
                    case SERRA -> q < .22 ? pick < 80 ? CAPIM : pick < 90 ? MARGARIDA : pick < 95 ? ARRUDA : BATATA : null;
                    case VALE -> q < .4 ? pick < 55 ? CAPIM : pick < 72 ? SAMAMBAIA : pick < 82 ? HELICONIA : pick < 90 ? ORQUIDEA : pick < 94 ? CANA : pick < 97 ? CAFE : BOLDO : null;
                    default -> null;
                };
                if (b == null && k.h == SEA && q > .9 && k.biome != Biome.MANGUE && k.biome != Biome.MAR) b = CANA;
                if (b == null || g == AREIA && b != CANA && b != BROMELIA && b != ARBUSTO_SECO && b != XIQUE && b != CAPIM) continue;
                p.set(gx, y, gz, b.stages > 0 ? state(b, 3) : b.id);
                if (b == CANA) for (int i = 1; i < stack; i++) p.set(gx, y + i, gz, CANA);
            }
    }
}
