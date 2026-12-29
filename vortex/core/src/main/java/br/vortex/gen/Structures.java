package br.vortex.gen;

import static br.vortex.world.Blocks.*;

import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.util.SplittableRandom;

/** Construcoes originais de Vortex. */
final class Structures {
    private Structures() {}

    static void build(Placer p, Sites.Site s) {
        SplittableRandom r = new SplittableRandom(s.seed());
        switch (s.kind()) {
            case "aldeia" -> village(p, r, s.x(), s.y(), s.z());
            case "templo" -> temple(p, r, s.x(), s.y(), s.z());
            case "ruina" -> ruin(p, r, s.x(), s.y(), s.z());
            case "poco_breu" -> breu(p, r, s.x(), s.y(), s.z());
            case "engenho" -> mill(p, r, s.x(), s.y(), s.z());
            case "forte" -> fort(p, r, s.x(), s.y(), s.z());
            default -> throw new IllegalArgumentException(s.kind());
        }
    }

    /** Sistema local de coordenadas: v=0 e a fachada; dir 0..3 = N, L, S, O. */
    private record Frame(Placer p, int x0, int y0, int z0, int w, int d, int dir) {
        int gx(int u, int v) { return switch (dir) { case 0 -> x0 + u; case 1 -> x0 + d - 1 - v; case 2 -> x0 + w - 1 - u; default -> x0 + v; }; }
        int gz(int u, int v) { return switch (dir) { case 0 -> z0 + v; case 1 -> z0 + u; case 2 -> z0 + d - 1 - v; default -> z0 + w - 1 - u; }; }
        void set(int u, int y, int v, Block b) { p.set(gx(u, v), y0 + y, gz(u, v), b); }
        void set(int u, int y, int v, int st) { p.set(gx(u, v), y0 + y, gz(u, v), st); }
        void base(int u, int v, Block b) { p.found(gx(u, v), y0 - 1, gz(u, v), b); }
        int turn(int q) { return dir + q & 3; }
    }

    private static final int[] TORCH_BY_DIR = {1, 4, 2, 3};

    private static void house(Placer p, SplittableRandom r, int cx, int y, int cz, int dir, int style, String npc) {
        int w = 7 + r.nextInt(2) * 2, d = 6 + r.nextInt(2);
        boolean flip = (dir & 1) == 1;
        Frame f = new Frame(p, cx - (flip ? d : w) / 2, y, cz - (flip ? w : d) / 2, w, d, dir);
        Block wall = new Block[]{CAIADO, TAIPA, TABUA_IPE}[style % 3], post = style % 3 == 2 ? TRONCO_ARAUCARIA : TRONCO_BRASIL;
        for (int u = -1; u <= w; u++)
            for (int v = -1; v <= d; v++) {
                f.base(u, v, PEDRA_SOLTA);
                for (int h = 0; h < 9; h++) f.set(u, h, v, AR);
            }
        for (int u = 0; u < w; u++)
            for (int v = 0; v < d; v++) {
                f.set(u, -1, v, TABUA_IPE);
                boolean eu = u == 0 || u == w - 1, ev = v == 0 || v == d - 1;
                if (!eu && !ev) continue;
                for (int h = 0; h < 4; h++) f.set(u, h, v, eu && ev ? post : h == 0 && style % 3 == 0 ? AZULEJO : wall);
            }
        int m = w / 2;
        for (int u = 2; u < w - 2; u += 1) if (u != m) f.set(u, 2, d - 1, VIDRO);
        f.set(1, 1, 0, VIDRO);
        f.set(1, 2, 0, VIDRO);
        f.set(w - 2, 1, 0, VIDRO);
        f.set(w - 2, 2, 0, VIDRO);
        f.set(m, 0, 0, state(PORTA, dir));
        f.set(m, 1, 0, state(PORTA, dir | 8));
        // telhado de duas aguas com beiral
        for (int u = -1; u <= w; u++)
            for (int k = 0; k <= (d + 1) / 2; k++) {
                int a = k - 1, b = d - k;
                if (a > b) break;
                if (a == b) f.set(u, 4 + k, a, TELHA);
                else {
                    f.set(u, 4 + k, a, state(DEGRAU_TELHA, f.turn(2)));
                    f.set(u, 4 + k, b, state(DEGRAU_TELHA, f.turn(0)));
                    if ((u == 0 || u == w - 1)) for (int v = a + 1; v < b; v++) f.set(u, 4 + k, v, wall);
                }
            }
        f.set(1, 0, d - 2, REDE);
        f.set(2, 0, d - 2, REDE);
        f.set(w - 2, 0, d - 2, r.nextBoolean() ? BANCADA : FORNALHA);
        int bx = f.gx(w - 2, 1), bz = f.gz(w - 2, 1);
        if (r.nextInt(3) > 0) p.chest(bx, y, bz, "bau_aldeia");
        f.set(m, 3, d - 2, state(TOCHA, TORCH_BY_DIR[f.turn(2)]));
        f.set(m, 0, -1, CALCADA.id);
        f.set(m, -1, -1, CALCADA);
        f.set(m, 0, -1, AR);
        if (npc != null) p.spawn(npc, f.gx(m, 2) + .5, y, f.gz(m, 2) + .5);
    }

    private static void maloca(Placer p, SplittableRandom r, int cx, int y, int cz, String npc) {
        int R = 5;
        for (int dx = -R - 1; dx <= R + 1; dx++)
            for (int dz = -R - 1; dz <= R + 1; dz++) {
                double dist = Math.sqrt(dx * dx + dz * dz);
                if (dist > R + .8) continue;
                p.found(cx + dx, y - 1, cz + dz, TERRA);
                p.set(cx + dx, y - 1, cz + dz, dist < R ? TRILHA : TERRA);
                for (int h = 0; h < 9; h++) {
                    double rr = h < 2 ? R + .3 : (R + .9) * Math.sqrt(Math.max(0, 1 - Math.pow((h - 2) / 6.2, 1.6)));
                    boolean shell = dist <= rr && dist > rr - 1.25;
                    boolean door = dz < 0 && Math.abs(dx) <= 1 && h < 3;
                    p.set(cx + dx, y + h, cz + dz, shell && !door ? h < 2 ? TABUA_PALMA : PALHA : AR);
                }
            }
        for (int h = 0; h < 7; h++) p.set(cx, y + h, cz, TRONCO_PALMA);
        p.set(cx + 3, y, cz + 1, REDE);
        p.set(cx + 3, y, cz + 2, REDE);
        p.set(cx - 3, y, cz + 1, REDE);
        p.chest(cx, y, cz + 3, "bau_aldeia");
        p.set(cx + 1, y + 2, cz, state(TOCHA, 3));
        if (npc != null) p.spawn(npc, cx + .5, y, cz - 2.5);
    }

    private static void farm(Placer p, SplittableRandom r, int cx, int y, int cz) {
        Block crop = new Block[]{MILHO, MANDIOCA, CAFE, BATATA}[r.nextInt(4)];
        for (int dx = -4; dx <= 4; dx++)
            for (int dz = -3; dz <= 3; dz++) {
                p.found(cx + dx, y - 1, cz + dz, TERRA);
                for (int h = 0; h < 5; h++) p.set(cx + dx, y + h, cz + dz, AR);
                boolean edge = Math.abs(dx) == 4 || Math.abs(dz) == 3;
                int stage = r.nextInt(4);
                if (edge) {
                    p.set(cx + dx, y - 1, cz + dz, GRAMA);
                    if (!(dx == 0 && dz == -3)) p.set(cx + dx, y, cz + dz, CERCA);
                } else if (dz == 0) p.set(cx + dx, y - 1, cz + dz, AGUA);
                else {
                    p.set(cx + dx, y - 1, cz + dz, TERRA_ARADA);
                    p.set(cx + dx, y, cz + dz, state(crop, stage));
                }
            }
    }

    private static void village(Placer p, SplittableRandom r, int x, int y, int z) {
        // praca com calcada de ondas, fogueira e poco
        for (int dx = -7; dx <= 7; dx++)
            for (int dz = -7; dz <= 7; dz++) {
                double d = Math.sqrt(dx * dx + dz * dz);
                if (d > 7.3) continue;
                p.found(x + dx, y - 1, z + dz, TERRA);
                p.set(x + dx, y - 1, z + dz, d > 6.2 ? PEDRA_LAVRADA : CALCADA);
                for (int h = 0; h < 8; h++) p.set(x + dx, y + h, z + dz, AR);
            }
        for (int dx = -1; dx <= 1; dx++)
            for (int dz = -1; dz <= 1; dz++) {
                boolean mid = dx == 0 && dz == 0;
                for (int h = -4; h < 0; h++) p.set(x + 4 + dx, y + h, z + dz, mid ? h == -4 ? PEDRA_LAVRADA : AGUA : PEDRA_LAVRADA);
                p.set(x + 4 + dx, y, z + dz, mid ? AR : PEDRA_LAVRADA);
                p.set(x + 4 + dx, y + 3, z + dz, TELHA);
                if (dx != 0 && dz != 0) for (int h = 1; h < 3; h++) p.set(x + 4 + dx, y + h, z + dz, CERCA);
            }
        p.set(x - 2, y, z, FOGUEIRA);
        for (int[] o : new int[][]{{-4, 0}, {-2, 2}, {-2, -2}}) p.set(x + o[0], y, z + o[1], state(DEGRAU_MADEIRA, o[0] == -4 ? 3 : o[1] > 0 ? 2 : 0));
        for (int[] o : new int[][]{{-5, -5}, {5, -5}, {-5, 5}, {5, 5}}) {
            for (int h = 0; h < 3; h++) p.set(x + o[0], y + h, z + o[1], h < 2 ? TRONCO_BRASIL : LANTERNA);
        }
        p.spawn("npc_contador", x - 3.5, y, z + 1.5);
        p.spawn("npc_guarda", x + 1.5, y, z - 5.5);
        String[] npcs = {"npc_mascate", "npc_ferreira", "npc_curandeira", "npc_lavrador"};
        int[][] spots = {{0, -17}, {17, 0}, {0, 17}, {-17, 0}, {15, -15}, {-15, 15}, {15, 15}, {-15, -15}};
        int start = r.nextInt(4);
        for (int i = 0; i < spots.length; i++) {
            int hx = x + spots[i][0], hz = z + spots[i][1];
            // fachada voltada para a praca
            int dir = i == 0 ? 2 : i == 1 ? 3 : i == 2 ? 0 : i == 3 ? 1 : spots[i][1] < 0 ? 2 : 0;
            if (i < 4) {
                house(p, r, hx, y, hz, dir, r.nextInt(3), npcs[(i + start) % 4]);
                int sx = Integer.signum(spots[i][0]), sz = Integer.signum(spots[i][1]);
                for (int k = 7; k < 14; k++) for (int o = -1; o <= 1; o++) {
                    int px = x + sx * k + (sx == 0 ? o : 0), pz = z + sz * k + (sz == 0 ? o : 0);
                    p.set(px, y - 1, pz, TRILHA);
                    p.set(px, y, pz, AR);
                }
            } else if (i == 4 || i == 5) farm(p, r, hx, y, hz);
            else if (i == 6) maloca(p, r, hx, y, hz, "npc_lavrador");
            else if (r.nextBoolean()) maloca(p, r, hx, y, hz, null);
            else {
                farm(p, r, hx, y, hz);
                p.spawn("vaca", hx + .5, y, hz + 5.5);
                p.spawn("porco", hx + 1.5, y, hz + 5.5);
            }
        }
    }

    /** Piramide em degraus com camara interna, bau e o altar do Guardiao no topo. */
    private static void temple(Placer p, SplittableRandom r, int x, int y, int z) {
        int R = 12;
        for (int dx = -R; dx <= R; dx++) for (int dz = -R; dz <= R; dz++) p.found(x + dx, y - 1, z + dz, PEDRA_LAVRADA);
        for (int s = 0; s < 4; s++) {
            int q = R - s * 3;
            for (int h = 0; h < 3; h++)
                for (int dx = -q; dx <= q; dx++)
                    for (int dz = -q; dz <= q; dz++) {
                        boolean moss = r.nextInt(3) == 0;
                        p.set(x + dx, y + s * 3 + h, z + dz, h == 2 && (Math.abs(dx) == q || Math.abs(dz) == q) ? CALCARIO : moss ? PEDRA_MUSGO : PEDRA_LAVRADA);
                    }
        }
        for (int h = 12; h < 22; h++) for (int dx = -4; dx <= 4; dx++) for (int dz = -4; dz <= 4; dz++) p.set(x + dx, y + h, z + dz, AR);
        // escadaria na face sul
        for (int i = 0; i < 12; i++)
            for (int dx = -2; dx <= 2; dx++) {
                int sz = z + R + 1 - i, sy = y + i;
                for (int h = sy; h < sy + 5; h++) p.set(x + dx, h, sz, AR);
                p.set(x + dx, sy, sz, Math.abs(dx) == 2 ? CALCARIO.id : state(DEGRAU_PEDRA, 0));
                p.found(x + dx, sy - 1, sz, PEDRA_LAVRADA);
            }
        // camara
        p.box(x - 5, y, z - 5, x + 5, y + 4, z + 5, AR);
        for (int dz = 5; dz <= R; dz++) for (int h = 0; h < 3; h++) for (int dx = -1; dx <= 0; dx++) p.set(x + 6 + dx - 1, y + h, z + dz, AR);
        for (int[] c : new int[][]{{-4, -4}, {4, -4}, {-4, 4}, {4, 4}}) {
            for (int h = 0; h < 5; h++) p.set(x + c[0], y + h, z + c[1], CALCARIO);
            p.set(x + c[0], y + 4, z + c[1], LUME_VERDE);
        }
        p.chest(x - 2, y, z - 5, "bau_templo");
        p.chest(x + 2, y, z - 5, "bau_templo");
        p.set(x, y, z - 5, state(TOCHA_RITUAL, 0));
        p.spawn("casca_oca", x + .5, y, z + .5);
        p.spawn("casca_oca", x - 2.5, y, z + 1.5);
        // topo
        p.set(x, y + 12, z, ALTAR_BURITI);
        for (int[] c : new int[][]{{-3, -3}, {3, -3}, {-3, 3}, {3, 3}}) {
            for (int h = 12; h < 16; h++) p.set(x + c[0], y + h, z + c[1], CALCARIO);
            p.set(x + c[0], y + 16, z + c[1], LUME_VERDE);
        }
    }

    private static void ruin(Placer p, SplittableRandom r, int x, int y, int z) {
        int w = 5 + r.nextInt(3);
        for (int dx = -w; dx <= w; dx++)
            for (int dz = -w; dz <= w; dz++) {
                boolean edge = Math.abs(dx) == w || Math.abs(dz) == w;
                int h = edge ? r.nextInt(5) : 0, roll = r.nextInt(3);
                if (!edge && roll == 0) p.set(x + dx, y - 1, z + dz, r.nextBoolean() ? AZULEJO : PEDRA_MUSGO);
                if (edge) {
                    p.found(x + dx, y - 1, z + dz, PEDRA_LAVRADA);
                    if ((dx + dz & 3) == 0) h = 4 + r.nextInt(2);
                    for (int i = 0; i < h; i++) p.set(x + dx, y + i, z + dz, r.nextInt(3) == 0 ? PEDRA_MUSGO : PEDRA_LAVRADA);
                }
            }
        for (int a = -2; a <= 2; a++) p.set(x + a, y + 5, z - w, PEDRA_LAVRADA);
        p.chest(x, y, z, "bau_ruina");
        p.set(x + 1, y, z, LAMPARINA);
        // porao
        p.box(x - 3, y - 8, z - 3, x + 3, y - 4, z + 3, PEDRA_MUSGO);
        p.box(x - 2, y - 7, z - 2, x + 2, y - 5, z + 2, AR);
        for (int i = -7; i < 0; i++) p.set(x + 2, y + i, z + 2, state(ESCADA_MAO, 4));
        for (int i = -7; i < 0; i++) p.set(x + 3, y + i, z + 2, PEDRA_LAVRADA);
        p.chest(x - 2, y - 7, z - 2, "bau_ruina");
        p.spawn("casca_oca", x + .5, y - 7, z + .5);
    }

    private static void breu(Placer p, SplittableRandom r, int x, int y, int z) {
        for (int dx = -9; dx <= 9; dx++)
            for (int dz = -9; dz <= 9; dz++) {
                double d = Math.sqrt(dx * dx + dz * dz);
                if (d > 9.4) continue;
                p.found(x + dx, y - 1, z + dz, LAMA);
                p.set(x + dx, y - 1, z + dz, d > 8 ? PEDRA_MUSGO : d > 3 && d < 5.5 ? AGUA : BASALTO);
                if (d > 3 && d < 5.5) p.set(x + dx, y - 2, z + dz, BASALTO);
                for (int h = 0; h < 7; h++) p.set(x + dx, y + h, z + dz, AR);
            }
        for (int a = 0; a < 8; a++) {
            double t = a * Math.PI / 4;
            int px = x + (int) Math.round(Math.cos(t) * 8), pz = z + (int) Math.round(Math.sin(t) * 8), h = 3 + r.nextInt(4);
            for (int i = 0; i < h; i++) p.set(px, y + i, pz, BASALTO);
            p.set(px, y + h, pz, TOCHA_RITUAL);
        }
        for (int i = -5; i <= 5; i++) p.set(x + i, y - 1, z, BASALTO);
        p.set(x, y, z, ALTAR_BREU);
        p.chest(x, y, z - 2, "bau_breu");
    }

    /** Engenho abandonado: paredes, chamine, moenda e fornalhas ainda acesas. */
    private static void mill(Placer p, SplittableRandom r, int x, int y, int z) {
        for (int dx = -10; dx <= 10; dx++)
            for (int dz = -7; dz <= 7; dz++) {
                p.found(x + dx, y - 1, z + dz, TIJOLO_BRASA);
                p.set(x + dx, y - 1, z + dz, r.nextInt(5) == 0 ? ROCHA_BRASA : TIJOLO_BRASA);
                boolean edge = Math.abs(dx) == 10 || Math.abs(dz) == 7;
                int h = edge ? (dx + dz) % 4 == 0 ? 6 : 2 + r.nextInt(4) : 0;
                for (int i = 0; i < 9; i++) p.set(x + dx, y + i, z + dz, i < h ? TIJOLO_BRASA : AR);
            }
        for (int h = 0; h < 4; h++) for (int d = -1; d <= 1; d++) p.set(x + d, y + h, z + 7, AR);
        for (int h = 0; h < 16; h++)
            for (int dx = -1; dx <= 1; dx++)
                for (int dz = -1; dz <= 1; dz++) p.set(x - 7 + dx, y + h, z - 4 + dz, dx == 0 && dz == 0 ? h == 0 ? BRASA_VIVA : AR : TIJOLO);
        for (int i = 0; i < 3; i++) p.set(x - 3 + i, y, z - 6, FORNALHA);
        for (int dx = -1; dx <= 1; dx++) for (int dz = -1; dz <= 1; dz++) for (int h = 0; h < 2; h++) p.set(x + 4 + dx, y + h, z + dz, TRONCO_CARVAO);
        p.set(x + 4, y + 2, z, CRISTAL_RUBRO);
        p.chest(x + 8, y, z - 5, "bau_engenho");
        p.chest(x + 8, y, z + 5, "bau_engenho");
        p.spawn("fornalheiro", x + .5, y, z - 2.5);
        p.spawn("casca_oca", x + 6.5, y, z + 3.5);
    }

    private static void fort(Placer p, SplittableRandom r, int x, int y, int z) {
        int R = 17;
        for (int dx = -R; dx <= R; dx++)
            for (int dz = -R; dz <= R; dz++) {
                double d = Math.sqrt(dx * dx + dz * dz);
                if (d > R + .4) continue;
                p.found(x + dx, y - 1, z + dz, TIJOLO_BRASA);
                p.set(x + dx, y - 1, z + dz, d > 11 && d < 13 ? r.nextInt(3) == 0 ? BRASA_VIVA : BASALTO : (dx * dx + dz * dz) % 7 == 0 ? BASALTO : TIJOLO_BRASA);
                double ang = Math.atan2(dz, dx);
                boolean gate = Math.abs(dx) <= 2;
                int h = d > R - 1.4 && !gate ? 5 + ((int) ((ang + 4) * 6) & 1) * 2 : 0;
                for (int i = 0; i < 14; i++) p.set(x + dx, y + i, z + dz, i < h ? i == 3 ? BASALTO : TIJOLO_BRASA : AR);
            }
        for (int a = 0; a < 6; a++) {
            double t = a * Math.PI / 3 + .52;
            int px = x + (int) Math.round(Math.cos(t) * 9), pz = z + (int) Math.round(Math.sin(t) * 9);
            for (int i = 0; i < 7; i++) p.set(px, y + i, pz, i == 6 ? CRISTAL_RUBRO : BASALTO);
        }
        p.set(x, y, z, ALTAR_BRASEIRO);
        p.chest(x - 6, y, z, "bau_engenho");
        p.chest(x + 6, y, z, "bau_engenho");
    }

    /** Anel de portal 5x5 deitado no chao, com o centro em (x,y,z). */
    static void portal(BlockSetter s, int x, int y, int z) {
        for (int dx = -2; dx <= 2; dx++)
            for (int dz = -2; dz <= 2; dz++) {
                boolean ring = Math.abs(dx) == 2 || Math.abs(dz) == 2;
                s.set(x + dx, y, z + dz, ring ? PEDRA_VORTICE.id : Blocks.PORTAL.id);
                s.set(x + dx, y - 1, z + dz, PEDRA_VORTICE.id);
                for (int h = 1; h < 5; h++) s.set(x + dx, y + h, z + dz, 0);
            }
    }

    interface BlockSetter {
        void set(int x, int y, int z, int state);
    }
}
