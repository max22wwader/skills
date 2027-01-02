package br.vortex.gen;

import static br.vortex.world.Blocks.*;

import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.World;
import java.util.List;
import java.util.SplittableRandom;
import java.util.function.IntBinaryOperator;

/** Construcoes originais de Vortex. */
final class Structures {
    private Structures() {}

    static void build(Placer p, Sites.Site s, int rules, IntBinaryOperator ground) {
        SplittableRandom r = new SplittableRandom(s.seed());
        switch (s.kind()) {
            case "aldeia" -> village(p, r, s.x(), s.y(), s.z());
            case "templo" -> temple(p, r, s.x(), s.y(), s.z());
            case "ruina" -> ruin(p, r, s.x(), s.y(), s.z(), rules);
            case "poco_breu" -> breu(p, r, s.x(), s.y(), s.z());
            case "engenho" -> mill(p, r, s.x(), s.y(), s.z(), rules);
            case "forte" -> fort(p, r, s.x(), s.y(), s.z());
            case "farol" -> lighthouse(p, s.x(), s.y(), s.z());
            case "acampamento" -> camp(p, r, s.x(), s.y(), s.z());
            case "palafita" -> stilts(p, r, s.x(), s.y(), s.z());
            case "mina" -> mine(p, r, s.x(), s.y(), s.z());
            default -> throw new IllegalArgumentException(s.kind());
        }
        if (rules > 4) access(p, s.kind(), s.x(), s.y(), s.z(), ground);
    }

    /** Tamanho maior de uma rampa de entrada. */
    private static final int RAMP = 16;

    /** Entrada que da no barranco ou no vazio ganha caminho ate o terreno. */
    private static void access(Placer p, String kind, int x, int y, int z, IntBinaryOperator ground) {
        switch (kind) {
            case "templo" -> {
                // a camara abre ao lado do pe da escadaria
                for (int a = 3; a <= 5; a++) {
                    p.found(x + a, y - 1, z + 13, PEDRA_LAVRADA);
                    for (int h = 0; h < 4; h++) p.set(x + a, y + h, z + 13, AR);
                }
                ramp(p, x - 2, x + 5, y, z + 14, 1, PEDRA_LAVRADA, ground);
            }
            case "engenho" -> ramp(p, x - 1, x + 1, y, z + 8, 1, TIJOLO_BRASA, ground);
            case "forte" -> {
                ramp(p, x - 2, x + 2, y, z + 18, 1, TIJOLO_BRASA, ground);
                ramp(p, x - 2, x + 2, y, z - 18, -1, TIJOLO_BRASA, ground);
            }
            case "ruina" -> {
                // a escada do porao sobe ate a superficie
                int top = ground.applyAsInt(x + 2, z + 2);
                for (int h = y; h <= top && h < y + 24; h++) {
                    p.set(x + 2, h, z + 2, state(ESCADA_MAO, 4));
                    p.set(x + 3, h, z + 2, PEDRA_LAVRADA);
                }
            }
            default -> { }
        }
    }

    /** Sobe ou desce um bloco por passo, de x0 a x1, ate encontrar o terreno; y e a altura dos pes na porta. */
    private static void ramp(Placer p, int x0, int x1, int y, int z, int dir, Block floor, IntBinaryOperator ground) {
        for (int i = 0; i < RAMP; i++, z += dir) {
            int low = Integer.MAX_VALUE, high = 0;
            for (int x = x0; x <= x1; x += Math.max(1, (x1 - x0) / 2)) {
                int g = ground.applyAsInt(x, z) + 1;
                low = Math.min(low, g);
                high = Math.max(high, g);
            }
            if (low == y && high == y) return;
            if (i > 0) y += low > y ? 1 : high < y ? -1 : 0;
            for (int x = x0; x <= x1; x++) {
                p.found(x, y - 1, z, floor);
                p.set(x, y - 1, z, floor);
                for (int h = 0; h < 5; h++) p.set(x, y + h, z, AR);
            }
        }
    }

    /** Altar e bau que um tronco tomou voltam ao lugar; nas regras ate a 3 a arvore podia nascer em cima deles. */
    static void restore(Placer p, Sites.Site s) {
        int x = s.x(), y = s.y(), z = s.z();
        switch (s.kind()) {
            case "templo" -> {
                p.set(x, y + 12, z, ALTAR_BURITI);
                for (int d = -2; d <= 2; d += 4) chestBack(p, x + d, y, z - 5, "bau_templo");
            }
            case "poco_breu" -> {
                p.set(x, y, z, ALTAR_BREU);
                chestBack(p, x, y, z - 2, "bau_breu");
            }
            case "ruina" -> {
                chestBack(p, x, y, z, "bau_ruina");
                chestBack(p, x - 2, y - 7, z - 2, "bau_ruina");
            }
            default -> { }
        }
    }

    private static void chestBack(Placer p, int x, int y, int z, String loot) {
        if (p.in(x, y, z) && of(p.get(x, y, z)) != BAU) p.chest(x, y, z, loot);
    }

    /** Onde ficam casas, rocas e malocas em volta da praca. */
    private static final int[][] SPOTS = {{0, -17}, {17, 0}, {0, 17}, {-17, 0}, {15, -15}, {-15, 15}, {15, 15}, {-15, -15}};
    /** Mais longe que clears olha a partir do centro. */
    static final int REACH = 36;

    /** Tronco aqui seria cortado pela construcao, deixando a copa no ar? */
    static boolean clears(List<Sites.Site> l, int x, int z, int rules) {
        for (int n = 0; n < l.size(); n++) {
            int dx = l.get(n).x() - x, dz = l.get(n).z() - z;
            switch (l.get(n).kind()) {
                case "aldeia" -> {
                    if (dx * dx + dz * dz < 100) return true;
                    for (int[] o : SPOTS) if (Math.abs(dx + o[0]) <= 8 && Math.abs(dz + o[1]) <= 8) return true;
                }
                case "acampamento" -> {
                    if (dx * dx + dz * dz < 132) return true;
                }
                case "farol", "palafita" -> {
                    if (Math.abs(dx) <= 8 && Math.abs(dz) <= 8) return true;
                }
                case "engenho" -> {
                    if (Math.abs(dx) <= 13 && Math.abs(dz) <= 10) return true;
                    if (rules > 4 && Math.abs(dx) <= 4 && dz < 0 && dz >= -10 - RAMP) return true;
                }
                case "forte" -> {
                    if (dx * dx + dz * dz < 420) return true;
                    if (rules > 4 && Math.abs(dx) <= 5 && Math.abs(dz) <= 18 + RAMP) return true;
                }
                // estas vem antes das arvores: o tronco furaria a obra, ou sumiria por falta de chao e deixaria a copa
                case "templo" -> {
                    if (rules > 3 && Math.abs(dx) <= 15 && Math.abs(dz) <= 16) return true;
                    if (rules > 4 && Math.abs(dx + 2) <= 7 && dz < 0 && dz >= -14 - RAMP) return true;
                }
                case "poco_breu" -> {
                    if (rules > 3 && dx * dx + dz * dz < 150) return true;
                }
                case "ruina" -> {
                    if (rules > 3 && Math.abs(dx) <= 5 && Math.abs(dz) <= 5) return true;
                }
                case "mina" -> {
                    if (rules > 3 && Math.abs(dx) <= 5 && Math.abs(dz) <= 5) return true;
                }
                default -> { }
            }
        }
        return false;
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
        int start = r.nextInt(4);
        for (int i = 0; i < SPOTS.length; i++) {
            int hx = x + SPOTS[i][0], hz = z + SPOTS[i][1];
            // fachada voltada para a praca
            int dir = i == 0 ? 2 : i == 1 ? 3 : i == 2 ? 0 : i == 3 ? 1 : SPOTS[i][1] < 0 ? 2 : 0;
            if (i < 4) {
                house(p, r, hx, y, hz, dir, r.nextInt(3), npcs[(i + start) % 4]);
                int sx = Integer.signum(SPOTS[i][0]), sz = Integer.signum(SPOTS[i][1]);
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
                p.spawn("galinha", hx - .5, y, hz + 5.5);
                p.spawn("galinha", hx - 1.5, y, hz + 5.5);
                if (((hx ^ hz) & 3) < 2) p.spawn("ovelha", hx + 2.5, y, hz + 5.5);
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

    private static void ruin(Placer p, SplittableRandom r, int x, int y, int z, int rules) {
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
        // a verga se apoia em dois pilares
        if (rules > 2) for (int i = 0; i < 5; i++) for (int a = -2; a < 3; a += 4) if (p.get(x + a, y + i, z - w) == 0) p.set(x + a, y + i, z - w, PEDRA_LAVRADA);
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

    /** Torre caiada de faixas vermelhas; por dentro, uma escada de mao ate a luz. */
    private static void lighthouse(Placer p, int x, int y, int z) {
        int top = 21;
        for (int dx = -6; dx <= 6; dx++)
            for (int dz = -6; dz <= 6; dz++) {
                double d = Math.sqrt(dx * dx + dz * dz);
                if (d > 6.4) continue;
                p.found(x + dx, y - 1, z + dz, PEDRA_LAVRADA);
                p.set(x + dx, y - 1, z + dz, d > 3.5 ? CALCADA : PEDRA_LAVRADA);
                for (int h = 0; h < 30; h++) {
                    boolean wall = d > 2.5 && d <= 3.5, floor = h == top || h == 7 || h == 14;
                    Block b = AR;
                    if (h < top && wall) b = h / 4 % 2 == 1 ? TIJOLO : CAIADO;
                    else if (h < top && d <= 2.5 && floor) b = TABUA_IPE;
                    else if (h == top && d <= 5.3) b = PEDRA_LAVRADA;
                    else if (h == top + 1 && d > 4.4 && d <= 5.3) b = CERCA;
                    else if (h > top && h < top + 4 && d > 1.5 && d <= 2.4) b = VIDRO;
                    else if (h == top + 4 && d <= 3.3 || h == top + 5 && d <= 2.3 || h == top + 6 && d <= 1.2) b = TELHA;
                    p.set(x + dx, y + h, z + dz, b);
                }
            }
        // janelas viradas para os quatro lados
        for (int h : new int[]{4, 10, 17}) for (int[] o : new int[][]{{0, 3}, {0, -3}, {-3, 0}}) p.set(x + o[0], y + h, z + o[1], VIDRO);
        p.set(x, y, z - 3, state(PORTA, 0));
        p.set(x, y + 1, z - 3, state(PORTA, 8));
        // a escada sai fora do vidro, no passadico
        for (int h = 0; h <= top; h++) p.set(x + 2, y + h, z, state(ESCADA_MAO, 4));
        p.set(x + 2, y + top + 1, z, AR);
        p.set(x + 2, y + top + 2, z, AR);
        for (int h = 1; h < 4; h++) p.set(x, y + top + h, z, LANTERNA);
        p.set(x - 1, y, z + 1, REDE);
        p.set(x, y, z + 1, REDE);
        p.set(x - 2, y + 2, z, state(TOCHA, 3));
        p.chest(x - 1, y, z - 1, "bau_farol");
        p.chest(x - 1, y + 15, z + 1, "bau_farol");
        p.spawn("npc_contador", x + .5, y, z - 3.5 - 1);
    }

    /** Pouso de tropeiros: barracas de palha, fogueira, curral e um mascate de passagem. */
    private static void camp(Placer p, SplittableRandom r, int x, int y, int z) {
        for (int dx = -9; dx <= 9; dx++)
            for (int dz = -9; dz <= 9; dz++) {
                double d = Math.sqrt(dx * dx + dz * dz);
                if (d > 9.2) continue;
                p.found(x + dx, y - 1, z + dz, TERRA);
                p.set(x + dx, y - 1, z + dz, d < 3.3 || r.nextInt(9) == 0 ? TRILHA : GRAMA);
                for (int h = 0; h < 7; h++) p.set(x + dx, y + h, z + dz, AR);
            }
        p.set(x, y, z, FOGUEIRA);
        for (int[] o : new int[][]{{-2, 0, 3}, {0, 2, 2}}) p.set(x + o[0], y, z + o[1], state(DEGRAU_MADEIRA, o[2]));
        // barracas em A, abertas para a fogueira
        for (int s = -1; s <= 1; s += 2) {
            int tx = x + s * 5;
            for (int k = 0; k < 4; k++) {
                int tz = z - 6 + k;
                for (int h = 0; h < 3; h++) for (int e = -1; e <= 1; e += 2) p.set(tx + e * (2 - h), y + h, tz, PALHA);
                if (k == 0) for (int e = -1; e <= 1; e++) for (int h = 0; h < 2 - Math.abs(e); h++) p.set(tx + e, y + h, tz, PALHA);
            }
            p.set(tx, y, z - 5, REDE);
            p.set(tx, y, z - 4, REDE);
        }
        p.chest(x, y, z - 5, "bau_tropeiro");
        p.set(x + 1, y, z - 5, BANCADA);
        p.set(x - 1, y, z - 5, LAMPARINA);
        // curral com porteira aberta seria fuga certa: fica fechado
        for (int dx = -3; dx <= 3; dx++) for (int dz = 4; dz <= 8; dz++) if (Math.abs(dx) == 3 || dz == 4 || dz == 8) p.set(x + dx, y, z + dz, CERCA);
        p.spawn("vaca", x - .5, y, z + 6.5);
        p.spawn("vaca", x + 1.5, y, z + 6.5);
        p.spawn("npc_mascate", x + 2.5, y, z + .5);
        p.spawn("npc_guarda", x - 1.5, y, z - 2.5);
    }

    /** Casa de pescador sobre estacas, com varanda e escada para a agua. y = altura de quem pisa no assoalho. */
    private static void stilts(Placer p, SplittableRandom r, int x, int y, int z) {
        for (int dx = -5; dx <= 5; dx++)
            for (int dz = -5; dz <= 5; dz++) {
                boolean post = dx % 5 == 0 && dz % 5 == 0;
                if (post) p.found(x + dx, y - 2, z + dz, TRONCO_MANGUE);
                p.set(x + dx, y - 1, z + dz, post ? TRONCO_MANGUE : TABUA_PALMA);
                boolean edge = Math.abs(dx) == 5 || Math.abs(dz) == 5;
                for (int h = 0; h < 9; h++) p.set(x + dx, y + h, z + dz, AR);
                if (edge && !(dz == -5 && Math.abs(dx) <= 1)) p.set(x + dx, y, z + dz, CERCA);
            }
        // casa de 7 por 6 no fundo do assoalho
        for (int dx = -3; dx <= 3; dx++)
            for (int dz = -1; dz <= 4; dz++) {
                boolean ex = Math.abs(dx) == 3, ez = dz == -1 || dz == 4;
                if (ex || ez) for (int h = 0; h < 3; h++) p.set(x + dx, y + h, z + dz, ex && ez ? TRONCO_PALMA : h == 1 && (ex && (dz == 1 || dz == 2) || dz == 4 && Math.abs(dx) == 1) ? VIDRO : TABUA_PALMA);
            }
        for (int k = 0; k <= 4; k++)
            for (int dz = -2; dz <= 5; dz++) {
                p.set(x - 4 + k, y + 3 + k, z + dz, PALHA);
                p.set(x + 4 - k, y + 3 + k, z + dz, PALHA);
                if (dz == -1 || dz == 4) for (int dx = -3 + k; dx <= 3 - k; dx++) p.set(x + dx, y + 3 + k, z + dz, TABUA_PALMA);
            }
        p.set(x, y, z - 1, state(PORTA, 0));
        p.set(x, y + 1, z - 1, state(PORTA, 8));
        p.set(x - 2, y, z + 3, REDE);
        p.set(x - 1, y, z + 3, REDE);
        p.set(x + 2, y, z + 3, r.nextBoolean() ? FORNALHA : BANCADA);
        p.set(x, y + 2, z + 3, state(TOCHA, 2));
        p.chest(x + 2, y, z, "bau_palafita");
        p.set(x + 4, y, z - 4, LAMPARINA);
        for (int dx = -1; dx <= 1; dx++) for (int h = 0; h < 4; h++) p.set(x + dx, y + h, z - 6, AR);
        for (int h = y - 1; h > World.SEA; h--) {
            // raiz de mangue sai da frente; barranco fica
            if (Blocks.of(p.get(x, h, z - 6)).mat != br.vortex.world.Mat.MADEIRA) p.soft(x, h, z - 6, state(ESCADA_MAO, 2));
            else p.set(x, h, z - 6, state(ESCADA_MAO, 2));
        }
        p.spawn(r.nextBoolean() ? "npc_curandeira" : "npc_lavrador", x + .5, y, z - 2.5);
    }

    /** Mina abandonada: casinha do guincho, poco com escada e duas galerias escoradas. */
    private static void mine(Placer p, SplittableRandom r, int x, int y, int z) {
        int b = Math.max(14, y - 18);
        for (int dx = -3; dx <= 3; dx++)
            for (int dz = -3; dz <= 3; dz++) {
                p.found(x + dx, y - 1, z + dz, PEDRA_SOLTA);
                p.set(x + dx, y - 1, z + dz, TABUA_IPE);
                boolean post = Math.abs(dx) == 3 && Math.abs(dz) == 3;
                for (int h = 0; h < 7; h++) p.set(x + dx, y + h, z + dz, post && h < 4 ? TRONCO_IPE : h == 4 ? TELHA : AR);
                if (Math.abs(dx) < 3 && Math.abs(dz) < 3) p.set(x + dx, y + 5, z + dz, TELHA);
            }
        for (int h = b - 1; h < y; h++)
            for (int dx = -2; dx <= 2; dx++)
                for (int dz = -2; dz <= 2; dz++) p.set(x + dx, h, z + dz, Math.abs(dx) == 2 || Math.abs(dz) == 2 || h == b - 1 ? h == y - 1 ? TABUA_IPE : PEDRA_SOLTA : AR);
        for (int d = -16; d <= 16; d++)
            for (int side = 0; side < 2; side++) {
                boolean prop = d % 4 == 0 && Math.abs(d) > 2;
                for (int e = -2; e <= 2; e++)
                    for (int h = -1; h <= 3; h++) {
                        int gx = side == 0 ? x + d : x + e, gz = side == 0 ? z + e : z + d;
                        boolean shell = Math.abs(e) == 2 || h == -1 || h == 3, end = Math.abs(d) == 16;
                        int roll = r.nextInt(100);
                        // dentro do poco as paredes ja foram feitas; so abre a passagem
                        if (Math.abs(d) <= 2 && (shell || h == 3)) continue;
                        if (Math.abs(d) <= 2) p.set(gx, b + h, gz, AR);
                        else if (shell || end) {
                            Block ore = roll < 4 ? MIN_COBRE : roll < 8 ? MIN_FERRO : roll < 10 ? MIN_TURFA : roll == 10 ? MIN_OURO : null;
                            if (h == -1) p.set(gx, b + h, gz, roll < 50 ? CASCALHO : PEDRA_SOLTA);
                            else if (ore != null) p.set(gx, b + h, gz, ore);
                            else p.soft(gx, b + h, gz, PEDRA_SOLTA);
                        } else p.set(gx, b + h, gz, prop && (Math.abs(e) == 1 || h == 2) ? h == 2 ? TABUA_IPE : TRONCO_IPE : AR);
                    }
                if (Math.abs(d) == 10) p.set(side == 0 ? x + d : x + 1, b, side == 0 ? z + 1 : z + d, LAMPARINA);
            }
        for (int h = b; h < y; h++) p.set(x + 1, h, z + 1, state(ESCADA_MAO, 4));
        p.set(x - 2, y, z - 2, CERCA);
        p.set(x + 2, y, z - 2, BANCADA);
        p.chest(x + 15, b, z, "bau_mina");
        p.chest(x, b, z - 15, "bau_mina");
        p.spawn("casca_oca", x - 9.5, b, z + .5);
        p.spawn("espinhaco", x + .5, b, z + 11.5);
    }

    /** Engenho abandonado: paredes, chamine, moenda e fornalhas ainda acesas. */
    private static void mill(Placer p, SplittableRandom r, int x, int y, int z, int rules) {
        for (int dx = -10; dx <= 10; dx++)
            for (int dz = -7; dz <= 7; dz++) {
                p.found(x + dx, y - 1, z + dz, TIJOLO_BRASA);
                p.set(x + dx, y - 1, z + dz, r.nextInt(5) == 0 ? ROCHA_BRASA : TIJOLO_BRASA);
                boolean edge = Math.abs(dx) == 10 || Math.abs(dz) == 7;
                int h = edge ? (dx + dz) % 4 == 0 ? 6 : 2 + r.nextInt(4) : 0;
                for (int i = 0; i < 9; i++) p.set(x + dx, y + i, z + dz, i < h ? TIJOLO_BRASA : AR);
            }
        // a entrada e um rombo na parede: nada sobra por cima
        for (int h = 0; h < (rules > 2 ? 9 : 4); h++) for (int d = -1; d <= 1; d++) p.set(x + d, y + h, z + 7, AR);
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
