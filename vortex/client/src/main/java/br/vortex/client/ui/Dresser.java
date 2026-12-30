package br.vortex.client.ui;

import br.vortex.client.input.Action;
import br.vortex.client.render.Figure;
import br.vortex.client.world.Wardrobe;
import br.vortex.rpg.Look;
import org.lwjgl.glfw.GLFW;

/** Editor de personagem: boneco grande que gira e aproxima, partes por aba e galeria de aparencias. */
public final class Dresser extends Screen {
    static final int GALERIA = Wardrobe.TABS.size();
    private static final double LONGE = .82, PERTO = 2.8, MEIO = 1.03;
    private final Screen from;
    int tab, kit;
    double turn = -18, to = -18, zoom = LONGE, near = LONGE, focus = MEIO;
    /** Opcao trancada que esta sendo so experimentada, e como obte-la. */
    Look trial;
    private String how = "";
    private final StringBuilder name = new StringBuilder();
    private int named = -1, row;
    private boolean sure;
    private float grab = -1;
    /** Quanto as partes ja subiram, quando nao cabem todas. */
    private float pull;

    public Dresser(Screen from) { this.from = from; }

    @Override
    public boolean container() { return true; }

    @Override
    public double dim() { return .7; }

    @Override
    public void back() {
        if (from != null) g.open(from);
        else g.close();
    }

    @Override
    public void draw(Ui u) {
        Wardrobe r = g.wardrobe;
        g.showcase.begin();
        float w = Math.min(620, u.w - 12), h = Math.min(346, u.h - 10), x = u.w / 2 - w / 2, y = u.h / 2 - h / 2, lw = 178;
        u.panel(x, y, w, h);
        u.header("Personagem", x, y + 10, w);
        stage(u, x + 12, y + 28, lw, h - 40);
        float rx = x + lw + 22, rw = w - lw - 34, tw = rw / 6;
        for (int i = 0; i <= GALERIA; i++) if (u.button(i == GALERIA ? "Galeria" : Wardrobe.TABS.get(i).nome(), rx + i % 6 * tw, y + 28 + i / 6 * 18, tw - 3, 16, true, tab == i)) {
            tab = i;
            row = 0;
            sure = false;
            trial = null;
            pull = 0;
        }
        float top = y + 66, end = y + h - (trial != null && tab != GALERIA ? 64 : 34);
        if (g.in.scroll != 0 && u.hover(rx, top, rw, end - top)) pull -= (float) (Math.signum(g.in.scroll) * 24);
        if (Math.abs(g.in.axes[3]) > .3) pull += g.in.axes[3] * 5;
        u.clip(rx - 2, top, rw + 4, end - top);
        float all;
        if (tab == GALERIA) all = gallery(u, r, rx, y + 68 - pull, rw) + pull;
        else {
            float at = y + 68 - pull;
            for (Look.Slot s : Wardrobe.TABS.get(tab).slots()) at = choices(u, r, s, rx, at, rw);
            all = at + pull;
        }
        u.unclip();
        float over = Math.max(0, all - end), tall = end - top;
        pull = Math.clamp(pull, 0, over);
        if (over > 0) {
            u.rect(rx + rw - 1, top, 2.5f, tall, 0xff0c1613);
            float k = tall * tall / (tall + over);
            u.rect(rx + rw - 1, top + (tall - k) * pull / over, 2.5f, k, Ui.IPE);
        }
        if (tab != GALERIA) {
            if (trial != null) {
                u.plate(rx, y + h - 60, rw - 3, 24, 4, 0xff2a2018);
                lock(u, rx + 6, y + h - 54);
                float a = y + h - 57;
                for (String k : u.wrap("Só experimentando. " + how, 7.5f, rw - 32)) {
                    u.text(k, rx + 22, a, 7.5f, 0xffffd9a0, 0);
                    a += 9.5f;
                }
            }
        }
        float bw = (rw - 9) / 3;
        if (u.button("Restaurar padrão", rx, y + h - 30, bw, 18)) {
            r.set(r.current(), r.saved.get(r.current()).name(), Look.of(g.playerName()));
            trial = null;
        }
        u.text(r.saved.get(r.current()).name(), rx + bw * 1.5f + 3, y + h - 26, 9, Ui.IPE, 1);
        if (u.button("Pronto", rx + (bw + 3) * 2, y + h - 30, bw, 18, true, true)) back();
    }

    /** Boneco, giro, aproximacao e equipamento. */
    private void stage(Ui u, float x, float y, float w, float h) {
        float dh = h - 44;
        boolean over = u.hover(x, y, w, dh);
        if (over && u.clicked) {
            grab = u.mx;
            u.clicked = false;
        }
        if (!u.down) grab = -1;
        if (grab >= 0) {
            turn = to = turn + (u.mx - grab) * 1.4;
            grab = u.mx;
        }
        if (over && g.in.scroll != 0) near *= Math.pow(1.18, Math.signum(g.in.scroll));
        if (g.in.code(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_LEFT_BUMPER))) to -= 4;
        if (g.in.code(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_RIGHT_BUMPER))) to += 4;
        if (Math.abs(g.in.axes[2]) > .3) to += g.in.axes[2] * 5;
        near = Math.clamp(near, LONGE, PERTO);
        turn += (to - turn) * .22;
        zoom += (near - zoom) * .22;
        double mid = tab == GALERIA ? 1.2 : Figure.aim(Wardrobe.TABS.get(tab).slots()[0])[2];
        focus += (MEIO + (mid - MEIO) * Math.min(1, (near - LONGE) / 1.1) - focus) * .22;
        u.plate(x - 1, y - 1, w + 2, dh + 2, 5, Ui.alpha(Ui.IPE, .5));
        u.plate(x, y, w, dh, 4.5f, 0xff0b1814);
        u.gradient(x + 5, y + 1, w - 10, dh - 2, 0xff24443a, 0xff0d1c17);
        // chao da vitrine, so com o corpo inteiro a vista
        if (zoom < 1.1) for (int i = 0; i < 3; i++) u.plate(x + 30 + i * 9, y + dh * .905f + i * 2, w - 60 - i * 18, 10 - i * 4, 2, 0x28000000);
        u.canvas(g.showcase.doll(trial != null ? trial : g.wardrobe.look(), g.session == null ? null : g.session.self, kit, turn, zoom, focus, u.time, Math.round(w * u.scale), Math.round(dh * u.scale), g.window.width(), g.window.height()));
        u.chart(new float[]{x, y, x + w, y, x + w, y + dh, x, y + dh}, new float[]{0, 1, 1, 1, 1, 0, 0, 0}, -1);
        String[] k = {"Frente", "Lado", "Costas"};
        float bw = (w - 46) / 3;
        for (int i = 0; i < 3; i++) if (u.button(k[i], x + i * bw, y + dh + 5, bw - 3, 16)) to = turn + br.vortex.util.MathX.wrap((float) (i * 90 - turn));
        if (u.button("−", x + w - 46, y + dh + 5, 21, 16)) near /= 1.3;
        if (u.button("+", x + w - 22, y + dh + 5, 22, 16)) near *= 1.3;
        int n = Figure.kits();
        if (u.button("‹", x, y + dh + 25, 18, 16)) kit = (kit + n - 1) % n;
        if (u.button(Figure.kit(kit), x + 21, y + dh + 25, w - 42, 16)) kit = (kit + 1) % n;
        if (u.button("›", x + w - 18, y + dh + 25, 18, 16)) kit = (kit + 1) % n;
    }

    /** Uma parte: cores em quadrinhos ou formas em miniatura. Devolve onde comeca a proxima. */
    private float choices(Ui u, Wardrobe r, Look.Slot s, float x, float y, float w) {
        Look now = r.look(), shown = trial != null ? trial : now;
        int sel = shown.get(s);
        u.text(s.nome, x, y, 8.5f, Ui.IPE, 0);
        if (!s.palette) u.text(s.options[sel].nome(), x + u.width(s.nome, 8.5f) + 8, y, 8.5f, Ui.PAPEL, 0);
        y += 12;
        if (s.palette) {
            for (int i = 0; i < s.options.length; i++) {
                float cx = x + i * 21;
                boolean o = u.target(cx, y, 18, 16);
                u.plate(cx - 1, y - 1, 20, 18, 4, i == sel ? Ui.IPE : o ? 0xffffffff : Ui.PRETO);
                u.plate(cx + (i == sel ? 1 : 0), y + (i == sel ? 1 : 0), i == sel ? 16 : 18, i == sel ? 14 : 16, 3, 0xff000000 | s.options[i].color());
                if (o && u.clicked) pick(u, r, s, i);
            }
            return y + 22;
        }
        boolean words = s == Look.Slot.TITULO;
        int cols = words ? 2 : 6;
        float cw = w / cols, ch = words ? 21 : 72;
        for (int i = 0; i < s.options.length; i++) {
            float cx = x + i % cols * cw, cy = y + i / cols * ch, ow = cw - 3, oh = ch - 3;
            Look.Option k = s.options[i];
            boolean free = r.free(k), o = card(u, cx, cy, ow, oh, i == sel);
            if (words) u.text(k.nome(), cx + 8, cy + 4, 8.5f, free ? Ui.PAPEL : Ui.CINZA, 0);
            else {
                thumb(u, now.with(s, i), s, i, cx + ow / 2 - Math.min(50, ow - 4) / 2, cy + 1 + (50 - Math.min(50, ow - 4)) * .58f, Math.min(50, ow - 4), Math.min(50, ow - 4) * 1.16f, free ? -1 : 0xff6a7470);
                fit(u, k.nome(), cx + ow / 2, cy + oh - 9.5f, ow - 4, i == sel ? Ui.IPE : free ? Ui.PAPEL : Ui.CINZA);
            }
            if (!free) lock(u, cx + ow - 13, cy + 4);
            if (o) {
                if (!free) u.tip(k.nome(), "Trancado", Wardrobe.how(k));
                if (u.clicked) pick(u, r, s, i);
            }
        }
        return y + (s.options.length + cols - 1) / cols * ch + 3;
    }

    private void pick(Ui u, Wardrobe r, Look.Slot s, int i) {
        u.clicked = false;
        Look.Option o = s.options[i];
        if (r.free(o)) {
            trial = null;
            r.set(r.current(), r.saved.get(r.current()).name(), r.look().with(s, i));
            g.sounds.ui("vestir");
        } else {
            trial = r.look().with(s, i);
            how = Wardrobe.how(o);
            g.sounds.ui("falha");
        }
        // capa e mochila so se veem por tras
        double a = Figure.aim(s, i)[0];
        if (Math.abs(a) > 100 && Math.cos(Math.toRadians(turn)) > .2) to = turn + br.vortex.util.MathX.wrap((float) (a - turn));
    }

    private float gallery(Ui u, Wardrobe r, float x, float y, float w) {
        int n = r.saved.size(), rows = (n + 5) / 6, show = Math.min(rows, 2);
        row = Math.clamp(row, 0, Math.max(0, rows - show));
        u.text("Suas aparências  " + n + "/" + Wardrobe.MAX, x, y, 8.5f, Ui.IPE, 0);
        if (rows > show) {
            if (u.button("‹", x + w - 40, y - 3, 17, 13)) row--;
            if (u.button("›", x + w - 20, y - 3, 17, 13)) row++;
            row = Math.clamp(row, 0, rows - show);
        }
        y += 12;
        float cw = w / 6;
        for (int i = row * 6; i < Math.min(n, (row + show) * 6); i++) {
            float cx = x + i % 6 * cw, cy = y + (i / 6 - row) * 72;
            Wardrobe.Outfit o = r.saved.get(i);
            if (outfit(u, o, cx, cy, cw - 3, 69, i == r.current())) {
                r.use(i);
                sure = false;
                g.sounds.ui("vestir");
            }
        }
        y += show * 72;
        if (named != r.current()) {
            named = r.current();
            name.setLength(0);
            name.append(r.saved.get(named).name());
        }
        u.field("aparencia", name, "Nome", Wardrobe.NAME, x, y, w - 186, 17);
        r.set(named, name.toString(), r.look());
        boolean room = n < Wardrobe.MAX;
        if (u.button("Nova", x + w - 182, y, 50, 17, room, false)) r.add("Nova aparência", Look.of(g.playerName()));
        if (u.button("Duplicar", x + w - 129, y, 60, 17, room, false)) r.add(r.saved.get(r.current()).name(), r.look());
        if (u.button(sure ? "Confirmar?" : "Apagar", x + w - 66, y, 63, 17, n > 1, sure)) {
            if (sure) r.remove(r.current());
            sure = !sure;
            named = -1;
        }
        y += 23;
        u.text("Prontas: escolha uma para copiar", x, y, 8.5f, Ui.IPE, 0);
        y += 12;
        for (int i = 0; i < Wardrobe.READY.size(); i++) if (outfit(u, Wardrobe.READY.get(i), x + i * cw, y, cw - 3, 69, false) && room) {
            r.add(Wardrobe.READY.get(i).name(), Wardrobe.READY.get(i).look());
            g.sounds.ui("vestir");
        }
        return y + 72;
    }

    private boolean outfit(Ui u, Wardrobe.Outfit o, float x, float y, float w, float h, boolean on) {
        boolean over = card(u, x, y, w, h, on);
        thumb(u, o.look(), Look.Slot.TITULO, 0, x + w / 2 - Math.min(50, w - 4) / 2, y + 1 + (50 - Math.min(50, w - 4)) * .58f, Math.min(50, w - 4), Math.min(50, w - 4) * 1.16f, -1);
        fit(u, o.name(), x + w / 2, y + h - 9.5f, w - 4, on ? Ui.IPE : Ui.PAPEL);
        if (!over || !u.clicked) return false;
        u.clicked = false;
        return true;
    }

    private static boolean card(Ui u, float x, float y, float w, float h, boolean on) {
        boolean o = u.target(x, y, w, h);
        u.plate(x, y, w, h, 3, on ? Ui.IPE : o ? 0xff5f9f86 : 0xff2c4d40);
        u.plate(x + 1, y + 1, w - 2, h - 2, 2.6f, on ? 0xff2c4a30 : o ? 0xff1f3f33 : 0xff14281f);
        return o;
    }

    private void thumb(Ui u, Look l, Look.Slot s, int i, float x, float y, float w, float h, int c) {
        float[] t = g.showcase.thumb(l, s, i, g.window.width(), g.window.height());
        if (t == null) return;
        u.canvas(g.showcase.sheet());
        u.chart(new float[]{x, y, x + w, y, x + w, y + h, x, y + h}, new float[]{t[0], t[1], t[2], t[1], t[2], t[3], t[0], t[3]}, c);
    }

    private static void fit(Ui u, String s, float x, float y, float w, int c) { u.text(s, x, y, Math.min(7.5f, 7.5f * w / Math.max(1, u.width(s, 7.5f))), c, 1); }

    /** Cadeado. */
    static void lock(Ui u, float x, float y) {
        u.plate(x + 1.4f, y, 6.2f, 7, 2, Ui.PRETO);
        u.plate(x + 2, y + .6f, 5, 6, 1.8f, 0xffd8dccc);
        u.rect(x + 3.4f, y + 2, 2.2f, 4, 0xff14281f);
        u.plate(x, y + 4, 9, 7, 1.2f, Ui.PRETO);
        u.plate(x + .6f, y + 4.6f, 7.8f, 5.8f, 1, Ui.IPE);
        u.rect(x + 4, y + 6.4f, 1, 2.4f, Ui.PRETO);
    }
}
