package br.vortex.client.ui;

import br.vortex.client.engine.Gpu;
import br.vortex.client.input.Action;
import br.vortex.client.map.WorldMap;
import br.vortex.client.map.WorldMap.Mark;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.Session;
import br.vortex.entity.EntityType;
import br.vortex.net.Packets;
import br.vortex.util.MathX;
import java.util.ArrayList;
import java.util.List;

/** Mapa do mundo visitado, com marcos. Arrasta com o mouse, aproxima com a roda. */
public final class MapScreen extends Screen {
    private static final int TEX = 1024;
    /** Blocos por unidade da tela em cada aproximacao. */
    private static final double[] STEPS = {.25, .5, 1, 2, 4};
    private static final float SIDE = 142, BAR = 24;
    private int zoom = 2, tex, version = -1, iw, ih, dim, scroll;
    private double cx, cz, shownX = Double.NaN, shownZ;
    private int shownZoom = -1;
    private int[] px;
    private boolean ready, drag, moved;
    private float lx, ly;
    private Mark edit;
    private final StringBuilder name = new StringBuilder();

    public double step() { return STEPS[zoom]; }
    public double centerX() { return cx; }
    public double centerZ() { return cz; }
    public Mark editing() { return edit; }

    @Override
    public double dim() { return 0; }

    @Override
    public void closed() {
        commit();
        g.ui.canvas(0);
        if (tex != 0) Gpu.delete(tex);
        tex = 0;
    }

    @Override
    public void back() {
        if (edit != null) {
            commit();
            g.ui.edit("");
        } else g.close();
    }

    /** Nome das regioes por cima do mapa. */
    private boolean names = true;

    private WorldMap map() { return g.mini.map; }

    private void open(Mark m) {
        commit();
        edit = m;
        name.setLength(0);
        if (m != null) name.append(m.name);
    }

    private void commit() {
        if (edit == null) return;
        if (map().marks.contains(edit)) {
            edit.name = name.toString();
            map().saveMarks();
        }
        edit = null;
    }

    private void center(Session s) {
        cx = s.me.x;
        cz = s.me.z;
    }

    @Override
    public void draw(Ui u) {
        Session s = g.session;
        if (!ready || dim != s.world.dim) {
            dim = s.world.dim;
            center(s);
            ready = true;
            version = -1;
        }
        if (tex == 0) {
            tex = Gpu.canvas(TEX);
            px = new int[TEX * TEX];
        }
        float vw = u.w - SIDE, vh = u.h - BAR;
        boolean typing = u.typing();
        if (!typing && g.in.pressed(Action.MAPA)) {
            g.in.consumeAll();
            back();
            return;
        }
        double step = STEPS[zoom];
        boolean over = u.hover(0, 0, vw, vh) && !(edit != null && u.hover(vw / 2 - 100, 8, 200, 74));
        // aproximar mantem o ponto sob o mouse no lugar
        if (over && g.in.scroll != 0) zoom(zoom - (int) Math.signum(g.in.scroll), (u.mx - vw / 2), (u.my - vh / 2));
        if (!typing) {
            double v = 320 * step * Math.min(.05, 1 / Math.max(20, g.fps));
            cx += v * ((g.in.held(Action.DIREITA) ? 1 : 0) - (g.in.held(Action.ESQUERDA) ? 1 : 0));
            cz += v * ((g.in.held(Action.TRAS) ? 1 : 0) - (g.in.held(Action.FRENTE) ? 1 : 0));
        }
        step = STEPS[zoom];
        paint(u, vw, vh, step);

        u.rect(0, 0, u.w, u.h, 0xff0f1614);
        // quadriculado de papel onde ainda nao se andou
        for (float x = -rest(cx / step - vw / 2); x < vw; x += 32) u.rect(x, 0, .5f, vh, 0x18f4ead2);
        for (float y = -rest(cz / step - vh / 2); y < vh; y += 32) u.rect(0, y, vw, .5f, 0x18f4ead2);
        u.canvas(tex);
        float tu = iw / (float) TEX, tv = ih / (float) TEX;
        u.chart(new float[]{0, 0, vw, 0, vw, vh, 0, vh}, new float[]{0, 0, tu, 0, tu, tv, 0, tv}, -1);

        List<float[]> taken = new java.util.ArrayList<>();
        // o que o nome de uma regiao nao pode cobrir: a seta e os marcos com seus nomes
        List<float[]> busy = new ArrayList<>();
        float ax = sx(s.me.x, vw, step), ay = sy(s.me.z, vh, step);
        busy.add(new float[]{ax - 6, ay - 6, ax + 6, ay + 6});
        if (names) for (Mark m : map().marks) if (m.dim == dim) {
            float x = sx(m.x + .5, vw, step), y = sy(m.z + .5, vh, step), half = step <= 2 ? Math.max(5, u.width(m.name, 7.5f) / 2 + 2) : 5;
            busy.add(new float[]{x - half, y - 5, x + half, step <= 2 ? y + 14 : y + 5});
        }
        if (names) for (WorldMap.Region r : map().regions(dim, cx - vw / 2 * step, cz - vh / 2 * step, cx + vw / 2 * step, cz + vh / 2 * step, WorldMap.fits(step))) {
            float x = sx(r.x(), vw, step), y = sy(r.z(), vh, step), half = u.width(r.biome().nome, 11) / 2 + 4;
            if (half * 2 > vw) continue;
            float tx = Math.clamp(x, half, vw - half), ty = dodge(tx, clear(tx, Math.clamp(y - 6, 4, vh - 16), half, ax, ay, vh), half, busy, vh);
            // o maior vem primeiro; quem encosta nele fica sem nome
            if (taken.stream().anyMatch(q -> Math.abs(q[0] - tx) < q[2] + half && Math.abs(q[1] - ty) < 14)) continue;
            taken.add(new float[]{tx, ty, half});
            u.title(r.biome().nome, tx, ty, 11, 0xd0ffffff, 1);
        }
        Mark hot = null;
        for (Mark m : map().marks) {
            if (m.dim != dim) continue;
            float x = sx(m.x + .5, vw, step), y = sy(m.z + .5, vh, step);
            if (x < 0 || y < 0 || x > vw || y > vh) continue;
            Hud.gem(u, x, y, 3.6f, m.shown ? m.argb() : Ui.alpha(m.argb(), .5));
            if (step <= 2) u.text(m.name, x, y + 5, 7.5f, Ui.PAPEL, 1);
            if (over && Math.hypot(u.mx - x, u.my - y) < 6) hot = m;
        }
        for (ClientEntity e : s.entities.values()) if (e != s.self && e.type == EntityType.JOGADOR && s.mates.stream().noneMatch(q -> q.name().equals(e.name)) && e.dead <= 0 && !e.flag(br.vortex.entity.Entity.F_AGACHADO)) {
            float x = sx(e.x, vw, step), y = sy(e.z, vh, step);
            if (x < 0 || y < 0 || x > vw || y > vh) continue;
            Hud.gem(u, x, y, 2.6f, -1);
            u.text(e.name, x, y - 13, 7.5f, Ui.PAPEL, 1);
        }
        for (Session.Mate m : s.mates) {
            double[] q = s.where(m);
            if (q == null) continue;
            // fora da janela, fica na borda, do lado certo
            float x = sx(q[0], vw, step), y = sy(q[2], vh, step), ex = Math.clamp(x, 6, vw - 6), ey = Math.clamp(y, 16, vh - 6);
            boolean off = ex != x || ey != y;
            Hud.gem(u, ex, ey, off ? 2 : 2.6f, off ? 0xffc8d4cc : -1);
            float half = u.width(m.name(), 7.5f) / 2 + 2;
            u.text(m.name(), Math.clamp(ex, half, vw - half), ey - 13, 7.5f, off ? Ui.CINZA : Ui.PAPEL, 1);
        }
        Session.Place seen = null;
        for (Session.Place p : s.places) if (p.dim() == dim) {
            float x = sx(p.x() + .5, vw, step), y = sy(p.z() + .5, vh, step);
            if (x < 0 || y < 0 || x > vw || y > vh) continue;
            Hud.gem(u, x, y, 3.6f, Hud.SHOWN);
            u.text(p.name() + " · " + p.who(), x, y + 5, 7.5f, Hud.SHOWN, 1);
            if (over && Math.hypot(u.mx - x, u.my - y) < 6) seen = p;
        }
        float hx = sx(s.me.x, vw, step), hy = sy(s.me.z, vh, step);
        if (hx > 0 && hy > 0 && hx < vw && hy < vh) Hud.arrow(u, hx, hy, s.me.yaw, 5);

        int bx = MathX.floor(cx + (u.mx - vw / 2) * step), bz = MathX.floor(cz + (u.my - vh / 2) * step);
        if (u.clicked && over) {
            drag = true;
            moved = false;
            lx = u.mx;
            ly = u.my;
            u.clicked = false;
        }
        if (drag && u.down && (Math.hypot(u.mx - lx, u.my - ly) > 2 || moved)) {
            moved = true;
            cx -= (u.mx - lx) * step;
            cz -= (u.my - ly) * step;
            lx = u.mx;
            ly = u.my;
        }
        if (drag && !u.down) {
            drag = false;
            if (!moved && hot != null) open(hot);
            else if (!moved && seen != null) keep(s, seen);
        }
        if (u.rightClicked && over) {
            u.rightClicked = false;
            if (hot != null) open(hot);
            else if (seen != null) keep(s, seen);
            else add(s, bx, bz);
        }

        side(u, s, vw, vh);
        u.rect(0, vh, vw, BAR, 0xf010211c);
        u.rect(0, vh, vw, 1, Ui.alpha(Ui.IPE, .7));
        float b = vh + 4;
        if (u.button("−", 6, b, 20, 16, zoom < STEPS.length - 1, false)) zoom(zoom + 1, 0, 0);
        if (u.button("+", 29, b, 20, 16, zoom > 0, false)) zoom(zoom - 1, 0, 0);
        if (u.button("Onde estou", 53, b, 66, 16)) center(s);
        if (u.button("Marcar aqui", 123, b, 66, 16)) add(s, MathX.floor(s.me.x), MathX.floor(s.me.z));
        if (u.button("Regiões", 193, b, 52, 16, true, names)) names = !names;
        br.vortex.world.Biome at = over ? map().biome(dim, bx, bz) : null;
        u.text(over ? "X " + bx + "   Z " + bz : "Botão direito", 252, b - 1, 7.5f, Ui.PAPEL, 0);
        u.text(!over ? "marca um lugar" : at == null ? "" : at.nome, 252, b + 8, 7.5f, over ? Ui.IPE : Ui.PAPEL, 0);
        if (edit != null) editor(u, vw);
    }

    private static float rest(double v) { return (float) (v - Math.floor(v / 32) * 32); }

    /** A altura livre mais perto da pedida; se em volta esta tudo tomado, fica onde estava. */
    static float dodge(float x, float y, float half, List<float[]> busy, float vh) {
        for (int d = 0; d <= 48; d += 3) for (int side = -1; side <= 1; side += 2) {
            float t = y + d * side;
            if (d > 0 && (t < 4 || t > vh - 16)) continue;
            if (busy.stream().noneMatch(b -> x + half > b[0] && x - half < b[2] && t + 12 > b[1] && t < b[3])) return t;
        }
        return y;
    }

    /** Altura do nome de regiao fora da seta de quem joga, do lado em que o nome ja estava. */
    static float clear(float x, float y, float half, float hx, float hy, float vh) {
        if (Math.abs(x - hx) >= half + 6 || y >= hy + 8 || y <= hy - 20) return y;
        return y + 6 <= hy && hy >= 24 || hy + 8 > vh - 16 ? hy - 20 : hy + 8;
    }

    /** Onde uma coordenada do mundo cai na tela. */
    private float sx(double x, float vw, double step) { return (float) ((x - cx) / step) + vw / 2; }
    private float sy(double z, float vh, double step) { return (float) ((z - cz) / step) + vh / 2; }

    private void zoom(int z, double ox, double oy) {
        z = Math.clamp(z, 0, STEPS.length - 1);
        cx += ox * (STEPS[zoom] - STEPS[z]);
        cz += oy * (STEPS[zoom] - STEPS[z]);
        zoom = z;
    }

    private void paint(Ui u, float vw, float vh, double step) {
        int w = Math.min(TEX, Math.round(vw * u.scale)), h = Math.min(TEX, Math.round(vh * u.scale));
        if (w == iw && h == ih && cx == shownX && cz == shownZ && zoom == shownZoom && version == map().version && !map().partial) return;
        iw = w;
        ih = h;
        shownX = cx;
        shownZ = cz;
        shownZoom = zoom;
        version = map().version;
        // passo em blocos por ponto nas duas direcoes: a imagem cobre a janela inteira
        map().view(px, w, h, dim, cx - vw / 2 * step, cz - vh / 2 * step, vw * step / w, vh * step / h);
        Gpu.paint(tex, w, h, px);
    }

    private void add(Session s, int x, int z) {
        int y = MathX.floor(s.me.x) == x && MathX.floor(s.me.z) == z ? MathX.floor(s.me.y) : Math.max(1, s.world.ground(x, z));
        if (y == 1) y = MathX.floor(s.me.y);
        Mark m = map().mark(new Mark(dim, x, y, z, "Marco " + (map().marks.size() + 1), map().marks.size()));
        if (m == null) g.notice("Limite de " + WorldMap.MAX_MARKS + " marcos.");
        else {
            open(m);
            g.ui.edit("marco");
        }
    }

    /** Guarda como marco proprio o lugar que alguem mostrou. */
    private void keep(Session s, Session.Place p) {
        Mark m = map().mark(new Mark(p.dim(), p.x(), p.y(), p.z(), p.name(), map().marks.size()));
        if (m == null) {
            g.notice("Limite de " + WorldMap.MAX_MARKS + " marcos.");
            return;
        }
        s.places.remove(p);
        open(m);
    }

    private void side(Ui u, Session s, float vw, float vh) {
        u.rect(vw, 0, SIDE, u.h, 0xf810211c);
        u.rect(vw, 0, 1, u.h, Ui.alpha(Ui.IPE, .7));
        u.title("Mapa", vw + SIDE / 2, 7, 12, Ui.IPE, 1);
        u.text(dim == 0 ? "Superfície" : "Braseiro", vw + SIDE / 2, 23, 8, Ui.CINZA, 1);
        List<Mark> l = map().marks.stream().filter(m -> m.dim == dim).sorted(java.util.Comparator.comparingDouble(m -> s.me.dist2(m.x, s.me.y, m.z))).toList();
        float y = 38, row = 21;
        int show = Math.max(1, (int) ((u.h - y - 28) / row));
        if (u.hover(vw, 0, SIDE, u.h) && g.in.scroll != 0) scroll -= (int) Math.signum(g.in.scroll);
        scroll = Math.max(0, Math.min(scroll, l.size() - show));
        if (l.isEmpty()) u.paragraph("Nenhum marco. Aperte com o botão direito em qualquer lugar do mapa para criar um.", vw + 10, y, 8, Ui.CINZA, SIDE - 20);
        for (int i = scroll; i < Math.min(l.size(), scroll + show); i++, y += row) {
            Mark m = l.get(i);
            boolean o = u.target(vw + 5, y, SIDE - 40, row - 2);
            u.plate(vw + 5, y, SIDE - 10, row - 2, 3, m == edit ? 0xff3d5a2c : o ? 0xff2a5545 : 0x80142a22);
            Hud.gem(u, vw + 13, y + 9.5f, 3, m.argb());
            String n = m.name;
            while (u.width(n, 8) > SIDE - 62) n = n.substring(0, n.length() - 1);
            u.text(n, vw + 21, y + 1.5f, 8, m.shown ? Ui.PAPEL : Ui.CINZA, 0);
            u.text(Hud.distance(Math.hypot(m.x + .5 - s.me.x, m.z + .5 - s.me.z)), vw + 21, y + 10.5f, 6.5f, Ui.CINZA, 0);
            if (o && u.clicked) {
                u.clicked = false;
                cx = m.x + .5;
                cz = m.z + .5;
                open(m);
            }
            if (u.button(m.shown ? "Vê" : "—", vw + SIDE - 31, y + 2.5f, 23, 14, true, m.shown)) {
                m.shown = !m.shown;
                map().saveMarks();
            }
        }
        if (u.button("Fechar", vw + 10, u.h - 22, SIDE - 20, 17)) g.close();
    }

    private void editor(Ui u, float vw) {
        float x = vw / 2 - 100, y = 10;
        u.panel(x, y, 200, 70);
        boolean done = u.field("marco", name, "Nome do marco", WorldMap.MAX_NAME, x + 10, y + 10, 180, 16);
        for (int i = 0; i < WorldMap.PALETTE.length; i++) {
            float cx = x + 20 + i * 22.6f;
            if (u.target(cx - 8, y + 30, 16, 14) && u.clicked) {
                edit.color = i;
                u.clicked = false;
                map().saveMarks();
            }
            if (edit.color == i) u.plate(cx - 8, y + 30, 16, 14, 3, 0xff3a7a60);
            Hud.gem(u, cx, y + 37, 4, WorldMap.PALETTE[i]);
        }
        boolean group = g.session.roster.names().length > 1;
        float bw = group ? 57 : 86;
        if (group && u.button("Mostrar", x + 71.5f, y + 48, bw, 16)) {
            Mark m = edit;
            commit();
            u.edit("");
            g.session.conn.send(new Packets.Show(m.x, m.y, m.z, m.name));
            return;
        }
        if (u.button("Remover", x + 10, y + 48, bw, 16)) {
            Mark m = edit;
            edit = null;
            map().remove(m);
            u.edit("");
        } else if (u.button("Pronto", x + 190 - bw, y + 48, bw, 16) || done) {
            commit();
            u.edit("");
        }
    }
}
