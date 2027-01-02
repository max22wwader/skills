package br.vortex.gen;

import static br.vortex.world.Blocks.*;

import br.vortex.util.Hash;
import br.vortex.util.MathX;
import br.vortex.util.Noise;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Chunk;
import br.vortex.world.Layer;
import java.util.List;
import java.util.SplittableRandom;

/** Submundo do Braseiro: ceu aberto, mesas de rocha, arcos e um mar de lava. */
public final class BraseiroGen implements Generator {
    public static final int LAVA_SEA = 30;
    private final long seed;
    private final int rules;
    private final Noise base, mesa, arch, arch2, kind, det;
    private final Sites sites;

    public BraseiroGen(long seed) { this(seed, RULES); }

    public BraseiroGen(long seed, int rules) {
        this.rules = rules;
        this.seed = seed ^ 0x5bd1e995L;
        Noise[] n = new Noise[6];
        for (int i = 0; i < n.length; i++) n[i] = new Noise(Hash.of(this.seed, i, 7, 2000));
        base = n[0]; mesa = n[1]; arch = n[2]; arch2 = n[3]; kind = n[4]; det = n[5];
        Sites.Rule ground = (x, z) -> {
            int h = height(x, z);
            return h > LAVA_SEA + 4 && h < 80 ? h + 1 : -1;
        };
        sites = new Sites(this.seed, List.of(new Sites.Grid("engenho", 144, 20, 21, .85, ground), new Sites.Grid("forte", 288, 100, 22, 1, ground)));
    }

    public Sites sites() {
        return sites;
    }

    @Override
    public int height(int x, int z) {
        double b = base.fbm2(x / 210.0, z / 210.0, 4) * 1.6 + .18, m = mesa.fbm2(x / 130.0, z / 130.0, 3) * 2;
        double h = LAVA_SEA + 4 + b * 20;
        double t = MathX.smooth(.22, .34, m) * 16 + MathX.smooth(.6, .7, m) * 14;
        h += t * MathX.smooth(-.1, .25, b);
        return (int) MathX.clamp(h, 6, 100);
    }

    private Biome biome(int x, int z, int h) {
        if (h < LAVA_SEA) return Biome.MAR_BRASA;
        double k = kind.fbm2(x / 230.0, z / 230.0, 2) * 2;
        return k > .22 ? Biome.MATA_CARVAO : k < -.22 ? Biome.CAMPOS_RUBROS : Biome.CAATINGA_CINZAS;
    }

    @Override
    public Result generate(int cx, int cz) {
        Chunk c = new Chunk(cx, cz);
        c.reserve(111);
        Placer p = new Placer(c, seed);
        SplittableRandom r = Hash.rng(seed, cx, cz, 1);
        int bx = cx << 4, bz = cz << 4;
        int[] hs = new int[256];
        for (int z = 0; z < 16; z++)
            for (int x = 0; x < 16; x++) {
                int gx = bx + x, gz = bz + z, h = hs[z << 4 | x] = height(gx, gz);
                Biome b = biome(gx, gz, h);
                c.biomes[z << 4 | x] = (byte) b.ordinal();
                double n = det.n2(gx / 8.0, gz / 8.0);
                Block top = switch (b) {
                    case MATA_CARVAO -> n > .4 ? CINZA : SOLO_CINZA;
                    case CAMPOS_RUBROS -> n > .5 ? BRASA_VIVA : n < -.4 ? BASALTO : SOLO_CINZA;
                    case MAR_BRASA -> BASALTO;
                    default -> n > .3 ? SOLO_CINZA : n < -.5 ? ARENITO : ROCHA_BRASA;
                };
                if (h == LAVA_SEA || h == LAVA_SEA + 1) top = n > 0 ? BASALTO : BRASA_VIVA;
                for (int y = 0; y <= Math.max(h, LAVA_SEA); y++) {
                    Block k = y > h ? LAVA : y <= Layer.BASE.max ? ROCHA_RAIZ : y == h ? top : y > h - 3 && top == CINZA ? SOLO_CINZA : y < 14 ? BASALTO : ROCHA_BRASA;
                    if (y > 4 && y < h - 5) {
                        double a = arch.n3(gx / 34.0, y / 22.0, gz / 34.0), q = arch2.n3(gx / 34.0, y / 22.0, gz / 34.0);
                        if (a * a + q * q < .012) k = y < 12 ? LAVA : AR;
                    }
                    if (k != AR) c.set(x, y, z, k.id);
                }
                // arcos e ilhas suspensas
                double w = arch.fbm2(gx / 90.0 + 300, gz / 90.0, 2);
                if (w > .08) for (int y = 58; y < 92; y++) {
                    double d = arch2.n3(gx / 26.0, y / 13.0, gz / 26.0) + (w - .08) * 1.2 - Math.abs(y - 74) / 30.0;
                    if (d > .34) p.soft(gx, y, gz, ROCHA_BRASA);
                }
            }
        List<Sites.Site> built = sites.near(cx, cz, 24 + Structures.REACH);
        Block[] host = {ROCHA_BRASA, BASALTO};
        OverworldGen.vein(p, r, bx, bz, MIN_TURFA, 8, 12, 10, 80, host);
        OverworldGen.vein(p, r, bx, bz, MIN_OURO, 7, 7, 8, 60, host);
        OverworldGen.vein(p, r, bx, bz, MIN_RUBI, 7, 6, 6, 60, host);
        OverworldGen.vein(p, r, bx, bz, MIN_VORTEXITA, 3, 5, 4, 26, host);
        OverworldGen.vein(p, r, bx, bz, BRASA_VIVA, 6, 14, 10, 70, host);
        for (int dz = -1; dz <= 1; dz++)
            for (int dx = -1; dx <= 1; dx++) {
                SplittableRandom t = Hash.rng(seed, cx + dx, cz + dz, 2);
                for (int i = 0; i < 6; i++) {
                    int x = (cx + dx) * 16 + t.nextInt(16), z = (cz + dz) * 16 + t.nextInt(16), h = height(x, z);
                    SplittableRandom q = t.split();
                    if (rules > 2 && Structures.clears(built, x, z, rules)) continue;
                    Biome b = biome(x, z, h);
                    if (h > LAVA_SEA + 1 && (b == Biome.MATA_CARVAO || b == Biome.CAATINGA_CINZAS && i == 0)) Trees.grow(p, q, "carvoeira", x, h + 1, z);
                    else if (h > LAVA_SEA + 1 && b == Biome.CAMPOS_RUBROS && i < 2) crystal(p, q, x, h + 1, z);
                }
            }
        for (Sites.Site s : sites.near(cx, cz, 48)) Structures.build(p, s, rules, this::height);
        for (int z = 0; z < 16; z++)
            for (int x = 0; x < 16; x++) {
                int h = hs[z << 4 | x], gx = bx + x, gz = bz + z;
                double q = r.nextDouble();
                int g = p.get(gx, h, gz);
                if (q < .035 && p.get(gx, h + 1, gz) == 0 && (g == SOLO_CINZA.id || g == CINZA.id)) p.set(gx, h + 1, gz, q < .02 ? FLOR_BRASA : ARBUSTO_SECO);
            }
        return new Result(c.trim(), p.spawns);
    }

    private static void crystal(Placer p, SplittableRandom r, int x, int y, int z) {
        int h = 2 + r.nextInt(5);
        for (int i = -1; i < h; i++) p.set(x, y + i, z, CRISTAL_RUBRO);
        for (int a = 0; a < 4; a++) {
            int n = r.nextInt(3);
            for (int i = -1; i < n; i++) p.set(x + new int[]{1, -1, 0, 0}[a], y + i, z + new int[]{0, 0, 1, -1}[a], CRISTAL_RUBRO);
        }
    }
}
