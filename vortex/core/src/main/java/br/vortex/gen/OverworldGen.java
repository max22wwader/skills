package br.vortex.gen;

import static br.vortex.world.Blocks.*;

import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.util.Noise;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Chunk;
import br.vortex.world.Fruit;
import br.vortex.world.Layer;
import br.vortex.world.World;
import br.vortex.world.gen.CaveGenerator;
import java.util.List;
import java.util.SplittableRandom;

/**
 * Superficie: relevo continuo por ruido, biomas por clima, cavernas 3D, estruturas e vegetacao.
 * Alturas: rocha-raiz 0-4, subsolo profundo 5-39, intermediario 40-63, biomas 64-140, picos 141-200.
 */
public final class OverworldGen implements Generator {
    private static final int SEA = World.SEA;
    private final long seed;
    private final Noise cont, temp, moist, mnt, hill, ridge, val, riv, trail, det;
    /** Lugares que a mata ja tomou: as arvores crescem por cima. */
    private final int rules;
    private static final java.util.Set<String> OLD = java.util.Set.of("templo", "ruina", "poco_breu");

    private final CaveGenerator caves;
    private final Sites sites;

    public OverworldGen(long seed) { this(seed, RULES); }

    public OverworldGen(long seed, int rules) {
        this.rules = rules;
        this.seed = seed;
        Noise[] n = new Noise[13];
        for (int i = 0; i < n.length; i++) n[i] = new Noise(Hash.of(seed, i, 0, 1000));
        cont = n[0]; temp = n[1]; moist = n[2]; mnt = n[3]; hill = n[4]; ridge = n[5]; val = n[6];
        riv = n[7]; trail = n[8]; det = n[12];
        caves = new CaveGenerator(seed, SEA);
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
                }),
                // novas grades entram no fim: as de cima nao mudam de lugar em mundos ja criados
                new Sites.Grid("farol", 208, 12, 15, 1, (x, z) -> {
                    Col c = raw(x, z);
                    return c.biome != Biome.MAR && c.biome != Biome.MANGUE && c.h > SEA && c.h < SEA + 9 && c.river < .02 && sea(x, z) && free(x, z) ? c.h + 1 : -1;
                }),
                new Sites.Grid("acampamento", 224, 16, 16, .85, (x, z) -> {
                    Col c = raw(x, z);
                    return c.h > SEA + 1 && c.h < SEA + 30 && c.river < .02 && (c.biome == Biome.CHAPADA || c.biome == Biome.COXILHAS || c.biome == Biome.SERTAO) && level(x, z, 7, 2) && free(x, z) && clear("farol", x, z, 30) ? c.h + 1 : -1;
                }),
                new Sites.Grid("palafita", 176, 14, 17, .9, (x, z) -> {
                    Col c = raw(x, z);
                    return (c.biome == Biome.MANGUE || c.biome == Biome.ALAGADOS) && c.h > SEA - 4 && c.h < SEA + 3 && free(x, z) && clear("farol", x, z, 30) ? Math.max(c.h, SEA) + 4 : -1;
                }),
                new Sites.Grid("mina", 240, 20, 18, .9, (x, z) -> {
                    Col c = raw(x, z);
                    return c.h > SEA + 6 && c.h < SEA + 60 && c.river < .02 && c.biome != Biome.MATA_YBYRA && c.biome != Biome.MATA_NEBLINA && level(x, z, 4, 3) && free(x, z) && clear("farol", x, z, 34) && clear("acampamento", x, z, 40) ? c.h + 1 : -1;
                })));
    }

    /** Solo de um chunk e da borda dele, calculado uma vez so por geracao. */
    private final class Patch implements CaveGenerator.Surface {
        private static final int SIDE = CaveGenerator.SIDE, CALM = 38;
        private final int x0, z0;
        private final Col[] cols = new Col[SIDE * SIDE];
        /** Locais perto de cada chunk em volta do centro. */
        private final List<List<Sites.Site>> around = new java.util.ArrayList<>(java.util.Collections.nCopies(9, null));
        private int lx, lz;
        private Col last;

        Patch(int cx, int cz) {
            x0 = (cx << 4) - 1;
            z0 = (cz << 4) - 1;
        }

        Col col(int x, int z) {
            int i = x - x0, k = z - z0;
            if (i >= 0 && k >= 0 && i < SIDE && k < SIDE) {
                Col c = cols[k * SIDE + i];
                return c != null ? c : (cols[k * SIDE + i] = OverworldGen.this.col(x, z));
            }
            if (last == null || lx != x || lz != z) {
                last = OverworldGen.this.col(x, z);
                lx = x;
                lz = z;
            }
            return last;
        }

        @Override
        public int height(long x, long z) { return col((int) x, (int) z).h; }

        /** Ha estrutura a menos de 38 blocos? */
        @Override
        public boolean calm(long x, long z) {
            int cx = (int) x >> 4, cz = (int) z >> 4, i = (cz - (z0 + 1 >> 4) + 1) * 3 + cx - (x0 + 1 >> 4) + 1;
            List<Sites.Site> l = around.get(i);
            if (l == null) around.set(i, l = sites.near(cx, cz, CALM + 8));
            for (int n = 0; n < l.size(); n++) if (Math.hypot(l.get(n).x() - x, l.get(n).z() - z) < CALM) return true;
            return false;
        }
    }

    /** Celulas de caverna do chunk com um bloco de borda; ver CaveGenerator.carve. */
    public byte[] caves(int cx, int cz) { return caves.carve(cx, cz, new Patch(cx, cz)); }

    /** Longe de tudo o que ja tinha lugar antes. */
    private boolean free(int x, int z) {
        return far(x, z) && clear("templo", x, z, 40) && clear("ruina", x, z, 30) && clear("poco_breu", x, z, 34);
    }

    private boolean level(int x, int z, int r, int max) {
        int lo = 999, hi = 0;
        for (int dx = -r; dx <= r; dx += r) for (int dz = -r; dz <= r; dz += r) {
            int h = raw(x + dx, z + dz).h;
            lo = Math.min(lo, h);
            hi = Math.max(hi, h);
        }
        return hi - lo <= max;
    }

    /** Mar aberto a vista? */
    private boolean sea(int x, int z) {
        for (int a = 0; a < 8; a++) if (raw(x + (int) (Math.cos(a * Math.PI / 4) * 30), z + (int) (Math.sin(a * Math.PI / 4) * 30)).biome == Biome.MAR) return true;
        return false;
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
        // acima dos morros a serra sobe bem mais depressa, ate a faixa dos picos
        double over = h - SEA - 30;
        if (over > 0) h = SEA + 30 + over * (1 + 1.5 * mt);
        int ih = (int) Math.round(MathX.clamp(h, 22, 200));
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
            case SERRA -> h > 150 + n * 14 ? GRANITO : n > .5 ? CASCALHO : GRAMA;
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
        Patch soil = new Patch(cx, cz);
        byte[] cave = caves.carve(cx, cz, soil);
        c.reserve(Math.max(SEA, cave.length / 324 + 16));
        short[] out = c.blocks;
        for (int z = 0; z < 16; z++)
            for (int x = 0; x < 16; x++) {
                int gx = bx + x, gz = bz + z;
                Col k = cols[z << 4 | x] = soil.col(gx, gz);
                c.biomes[z << 4 | x] = (byte) k.biome.ordinal();
                boolean wet = k.h < SEA;
                Block top = top(k.biome, gx, gz, k.h);
                if (k.river > .45 && k.h < SEA + 1) top = det.n2(gx / 7.0, gz / 7.0) > .1 ? CASCALHO : AREIA;
                else if (wet && top != AREIA && top != LAMA && top != CASCALHO && top != ARGILA) top = k.biome == Biome.ALAGADOS ? ARGILA : AREIA;
                else if (!wet && k.h > SEA && k.biome != Biome.SERRA && k.biome != Biome.COSTA && Math.abs(trail.fbm2(gx / 260.0, gz / 260.0, 2)) < .0075) top = TRILHA;
                Block sub = under(top);
                int depth = 3 + (int) (det.n2(gx / 14.0 + 50, gz / 14.0) * 2);
                double strata = det.n2(gx / 90.0, gz / 90.0) * 6;
                for (int y = 0; y <= Math.max(k.h, SEA); y++) {
                    Block b;
                    if (y > k.h) b = AGUA;
                    else if (y <= Layer.BASE.max) b = ROCHA_RAIZ;
                    else if (y == k.h) b = top;
                    else if (y > k.h - depth) b = sub;
                    else {
                        double s = y + strata;
                        b = s < 40 ? BASALTO : s > 52 && s < 58 ? CALCARIO : k.biome == Biome.SERRA && s > 80 ? GRANITO : (k.biome == Biome.SERTAO || k.biome == Biome.CHAPADA) && s > 60 ? ARENITO : PEDRA;
                    }
                    if (y <= k.h) {
                        byte v = cave[CaveGenerator.index(x, y, z)];
                        if (v != CaveGenerator.ROCHA) b = v == CaveGenerator.LAVA ? LAVA : v == CaveGenerator.AGUA ? AGUA : AR;
                    }
                    out[y << 8 | z << 4 | x] = (short) b.id;
                }
            }
        ores(p, r, bx, bz);
        walls(c, cave, bx, bz);
        List<Sites.Site> here = sites.near(cx, cz, 48);
        for (Sites.Site s : here) if (OLD.contains(s.kind())) Structures.build(p, s, rules, this::height);
        for (int dz = -1; dz <= 1; dz++) for (int dx = -1; dx <= 1; dx++) trees(p, soil, cx + dx, cz + dz);
        if (rules < 4) for (Sites.Site s : here) Structures.restore(p, s);
        // aldeia e demais construcoes habitadas vem por ultimo, para limpar arvores que cairiam sobre elas
        for (Sites.Site s : here) if (!OLD.contains(s.kind())) Structures.build(p, s, rules, this::height);
        falls(p, r, cols, bx, bz);
        plants(p, r, cols, bx, bz);
        loose(c, here.stream().anyMatch(s -> !OLD.contains(s.kind())));
        return new Result(c.trim(), p.spawns);
    }

    /** Paredes das cavernas: musgo junto da agua e minerio a mostra, conforme a faixa de altura. */
    private void walls(Chunk c, byte[] cave, int bx, int bz) {
        int top = cave.length / (CaveGenerator.SIDE * CaveGenerator.SIDE) - 2;
        for (int y = Layer.PROFUNDO.min + 1; y < top; y++)
            for (int z = 0; z < 16; z++)
                for (int x = 0; x < 16; x++) {
                    int i = CaveGenerator.index(x, y, z);
                    if (cave[i] != CaveGenerator.ROCHA) continue;
                    // quase toda rocha esta cercada de rocha (0)
                    if ((cave[i + 1] | cave[i - 1] | cave[i + 18] | cave[i - 18] | cave[i + 324] | cave[i - 324]) == 0) continue;
                    boolean open = false, wet = false;
                    for (int d : AROUND) {
                        byte v = cave[i + d];
                        open |= v == CaveGenerator.AR;
                        wet |= v == CaveGenerator.AGUA;
                    }
                    if (!open && !wet) continue;
                    // logo acima da linha d'agua a pedra tambem fica umida
                    for (int up = 1; !wet && up <= 3 && y - up > 0; up++) for (int d : AROUND) wet |= i + d - up * 324 >= 0 && cave[i + d - up * 324] == CaveGenerator.AGUA;
                    Block b = of(c.get(x, y, z));
                    if (b != PEDRA && b != BASALTO && b != CALCARIO && b != GRANITO && b != ARENITO) continue;
                    float q = Hash.unit(seed ^ y * 0x9E3779B97F4A7C15L, bx + x, bz + z, 31);
                    if (wet && q < .6f) c.set(x, y, z, ROCHA_MUSGO.id);
                    else if (q > .988f) c.set(x, y, z, exposed(y, (q - .988f) / .012f).id);
                }
    }

    private static final int[] AROUND = {1, -1, CaveGenerator.SIDE, -CaveGenerator.SIDE, CaveGenerator.SIDE * CaveGenerator.SIDE, -CaveGenerator.SIDE * CaveGenerator.SIDE};

    private static Block exposed(int y, float q) {
        if (y <= 24 && q > .85f) return MIN_TURMALINA;
        if (y < Layer.INTERMEDIARIO.min) return q < .4f ? MIN_LUME : q < .7f ? MIN_FERRO : MIN_OURO;
        return q < .4f ? MIN_TURFA : q < .75f ? MIN_COBRE : MIN_FERRO;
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
        vein(p, r, bx, bz, CASCALHO, 6, 30, 12, 96, host);
        vein(p, r, bx, bz, ARGILA, 3, 24, 48, 76, PEDRA, CALCARIO, TERRA, AREIA);
        // comuns no intermediario e na superficie
        vein(p, r, bx, bz, MIN_TURFA, 20, 13, 40, 124, host);
        vein(p, r, bx, bz, MIN_COBRE, 17, 10, 40, 108, host);
        vein(p, r, bx, bz, MIN_FERRO, 13, 9, 22, 72, host);
        // raros so no subsolo profundo
        vein(p, r, bx, bz, MIN_LUME, 7, 6, 8, 52, host);
        vein(p, r, bx, bz, MIN_OURO, 5, 7, 6, 38, host);
        vein(p, r, bx, bz, MIN_TURMALINA, 4, 5, 6, 24, host);
        // a serra guarda turfa e ferro no alto
        if (c(p) > Layer.PICOS.min) {
            vein(p, r, bx, bz, MIN_TURFA, 10, 12, 124, 196, host);
            vein(p, r, bx, bz, MIN_FERRO, 7, 8, 124, 196, host);
        }
    }

    private static int c(Placer p) { return p.c.highest(); }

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

    private void trees(Placer p, Patch soil, int cx, int cz) {
        SplittableRandom r = Hash.rng(seed, cx, cz, 2);
        Object[] o = TREES[raw(cx * 16 + 8, cz * 16 + 8).biome.ordinal()];
        int n = o == null ? 2 : (Integer) o[0];
        List<Sites.Site> built = sites.near(cx, cz, Structures.REACH + 8);
        int[] taken = new int[n];
        for (int i = 0; i < n; i++) {
            int x = cx * 16 + r.nextInt(16), z = cz * 16 + r.nextInt(16);
            SplittableRandom t = r.split();
            Col k = soil.col(x, z);
            Object[] sp = TREES[k.biome.ordinal()];
            if (sp == null || k.biome == Biome.SERRA && k.h > 148) continue;
            String kind = (String) sp[1 + t.nextInt(sp.length - 1)];
            boolean mangrove = kind.equals("mangue");
            kind = orchard(kind, k, x, z);
            if (mangrove ? k.h < SEA - 3 : k.h < SEA + 1) continue;
            if (k.river > .4 && !mangrove) continue;
            if (Math.abs(trail.fbm2(x / 260.0, z / 260.0, 2)) < .012) continue;
            // decidido sem olhar o chunk, para valer igual nos vizinhos
            if (caves.cell(x, k.h, z, soil) != CaveGenerator.ROCHA) continue;
            if (rules > 1 && Structures.clears(built, x, z, rules)) continue;
            if (rules > 3 && crowded(taken, i, x & 15, z & 15)) continue;
            taken[i] = (x & 15) << 8 | z & 15 | 1 << 16;
            if (p.in(x, k.h, z) && p.get(x, k.h, z) == 0) continue;
            Trees.grow(p, t, kind, x, k.h + 1, z);
        }
    }

    /** Ja ha arvore neste pe? O mandacaru engolia o tronco da outra e a copa dela ficava solta. */
    private static boolean crowded(int[] taken, int n, int x, int z) {
        for (int i = 0; i < n; i++) if (taken[i] != 0 && Math.abs((taken[i] >> 8 & 15) - x) <= 1 && Math.abs((taken[i] & 15) - z) <= 1) return true;
        return false;
    }

    /** Fruteiras de pomar no lugar de algumas arvores, sem mexer no sorteio das outras. */
    private String orchard(String kind, Col k, int x, int z) {
        float u = Hash.unit(seed, x, z, 41);
        return switch (k.biome) {
            // sul e serra: frio de maca e pera, e quintal de fazenda com laranja
            case COXILHAS -> u < .17f ? "macieira" : u < .32f ? "pereira" : u < .42f ? "laranjeira" : kind;
            case SERRA -> k.h > 112 ? kind : u < .12f ? "macieira" : u < .22f ? "pereira" : kind;
            case MATA_NEBLINA -> u < .02f ? "macieira" : u < .04f ? "pereira" : kind;
            case CHAPADA -> u < .14f ? "laranjeira" : kind;
            case VALE -> u < .1f ? "laranjeira" : kind;
            default -> kind;
        };
    }

    /** Construcao ou agua que tomou o lugar do galho leva junto a fruta que ficaria no ar. */
    private static void loose(Chunk c, boolean built) {
        for (int y = 1, h = c.height(); y < h; y++) for (int z = 0; z < 16; z++) for (int x = 0; x < 16; x++) {
            Block b = of(c.get(x, y, z));
            if (!Fruit.is(b) || holds(c, x, y + 1, z)) continue;
            boolean palm = Fruit.palm(b), edge = x == 0 || x == 15 || z == 0 || z == 15;
            if (palm && (holds(c, x + 1, y, z) || holds(c, x - 1, y, z) || holds(c, x, y, z + 1) || holds(c, x, y, z - 1))) continue;
            // o tronco pode estar no chunk vizinho; so perto de obra ha duvida
            if (!palm || !edge || built) c.set(x, y, z, 0);
        }
    }

    private static boolean holds(Chunk c, int x, int y, int z) {
        if ((x | z) >> 4 != 0 || y >= c.height()) return false;
        return of(c.get(x, y, z)).branch;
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
                    case SERRA -> k.h > Layer.PICOS.min ? q < .3 ? pick < 55 ? CAPIM : pick < 80 ? BROMELIA : pick < 92 ? MARGARIDA : ARRUDA : null : q < .22 ? pick < 80 ? CAPIM : pick < 90 ? MARGARIDA : pick < 95 ? ARRUDA : BATATA : null;
                    case VALE -> q < .4 ? pick < 55 ? CAPIM : pick < 72 ? SAMAMBAIA : pick < 82 ? HELICONIA : pick < 90 ? ORQUIDEA : pick < 94 ? CANA : pick < 97 ? CAFE : BOLDO : null;
                    default -> null;
                };
                if (b == null && k.h == SEA && q > .9 && k.biome != Biome.MANGUE && k.biome != Biome.MAR) b = CANA;
                if (b == null || g == AREIA && b != CANA && b != BROMELIA && b != ARBUSTO_SECO && b != XIQUE && b != CAPIM) continue;
                p.set(gx, y, gz, b.stages > 0 ? state(b, 3) : b.id);
                if (b == CANA) for (int i = 1; i < stack && p.get(gx, y + i, gz) == 0; i++) p.set(gx, y + i, gz, CANA);
            }
    }
}
