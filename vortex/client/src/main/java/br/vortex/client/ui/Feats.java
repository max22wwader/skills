package br.vortex.client.ui;

import br.vortex.client.Game;
import br.vortex.client.world.Wardrobe;
import br.vortex.item.Item;
import br.vortex.item.Items;
import br.vortex.rpg.Achievement;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

/** Conquistas: no menu, a soma dos mundos; no diario, o mundo de agora. */
public final class Feats extends Screen {
    /** Lista com busca, categorias e filtro, usada nas duas telas. */
    static final class Board {
        static final String[] SHOW = {"Todas", "Feitas", "Faltando"};
        final StringBuilder find = new StringBuilder();
        int cat = -1, show, row;

        List<Achievement> list(Game g) {
            List<Achievement> l = new ArrayList<>();
            String q = Play.Bag.plain(find.toString().trim());
            for (Achievement a : Achievement.values()) {
                boolean on = got(g, a), hidden = a.secret && !on;
                if (cat >= 0 && a.cat.ordinal() != cat || show == 1 && !on || show == 2 && on) continue;
                if (!q.isEmpty() && (hidden || !Play.Bag.plain(a.nome + " " + a.desc).contains(q))) continue;
                l.add(a);
            }
            return l;
        }

        static boolean got(Game g, Achievement a) { return g.session == null ? g.wardrobe.earned.contains(a) : g.session.when(a) != 0; }

        void draw(Game g, Ui u, float x, float y, float w, float h) {
            int done = 0, all = Achievement.values().length;
            for (Achievement a : Achievement.values()) if (got(g, a)) done++;
            u.text(done + " de " + all, x, y + 3, 9.5f, Ui.IPE, 0);
            float bx = x + 58, bw = w - 58 - 176;
            u.plate(bx, y + 5, bw, 6, 2, 0xff0c1613);
            if (done > 0) u.plate(bx, y + 5, Math.max(5, bw * done / all), 6, 2, Ui.IPE);
            u.field("feito", find, "Procurar", 20, x + w - 168, y, 104, 16);
            if (u.button(SHOW[show], x + w - 60, y, 60, 16)) show = (show + 1) % 3;
            y += 21;
            Achievement.Cat[] c = Achievement.Cat.values();
            float cw = (w + 3) / (c.length + 1);
            for (int i = -1; i < c.length; i++) if (u.button(i < 0 ? "Todas" : c[i].nome.split(" ")[0], x + (i + 1) * cw, y, cw - 3, 15, true, cat == i)) {
                cat = i;
                row = 0;
            }
            y += 20;
            List<Achievement> l = list(g);
            int rows = (int) ((h - 41) / 34);
            if (g.in.scroll != 0) row -= (int) Math.signum(g.in.scroll);
            if (g.in.codeHit(br.vortex.client.input.Action.Code.pad(5))) row += rows - 1;
            if (g.in.codeHit(br.vortex.client.input.Action.Code.pad(4))) row -= rows - 1;
            row = Math.clamp(row, 0, Math.max(0, l.size() - rows));
            if (l.isEmpty()) u.text("Nenhuma conquista com esse filtro.", x + w / 2, y + 30, 9, Ui.CINZA, 1);
            for (int i = 0; i < rows && row + i < l.size(); i++) line(g, u, l.get(row + i), x, y + i * 34, w - 7);
            if (l.size() > rows) {
                float t = rows * 34 - 3, k = t * rows / l.size();
                u.rect(x + w - 4, y, 3, t, 0xff0c1613);
                u.rect(x + w - 4, y + (t - k) * row / (l.size() - rows), 3, k, Ui.IPE);
            }
        }

        private static void line(Game g, Ui u, Achievement a, float x, float y, float w) {
            boolean on = got(g, a), hidden = a.secret && !on;
            int c = 0xff000000 | a.rarity.color;
            boolean o = u.hover(x, y, w, 31);
            u.plate(x, y, w, 31, 3.5f, on ? 0xff2a4630 : o ? 0xff1c352b : 0xff14281f);
            u.rect(x, y + 4, 2, 23, hidden ? 0xff50605a : on ? c : Ui.alpha(c, .45));
            u.plate(x + 6, y + 4, 23, 23, 3, on ? 0xff18301f : 0xff0d1a15);
            Item it = Items.find(a.icon);
            if (hidden) u.text("?", x + 17.5f, y + 8, 13, Ui.CINZA, 1);
            else if (it != null) {
                u.item(it, x + 8.5f, y + 6.5f, 18);
                if (!on) u.plate(x + 6, y + 4, 23, 23, 3, 0x900d1a15);
            }
            u.text(hidden ? "Conquista secreta" : a.nome, x + 35, y + 3, 9.5f, hidden ? Ui.CINZA : on ? c : mute(c), 0);
            String gift = hidden ? "" : Wardrobe.gift(a), d = hidden ? "Continue jogando para descobrir." : a.desc;
            float room = w - 35 - 92;
            u.text(d, x + 35, y + 14.5f, Math.min(7.5f, 7.5f * room / Math.max(1, u.width(d, 7.5f))), on ? Ui.PAPEL : Ui.CINZA, 0);
            if (!gift.isEmpty()) u.text("Libera: " + gift, x + 35, y + 22.5f, 6.8f, 0xff9fd8c0, 0);
            u.text(hidden ? "?" : a.rarity.nome, x + w - 6, y + 3, 8, hidden ? Ui.CINZA : c, 2);
            if (on) {
                int when = g.session == null ? 0 : g.session.when(a);
                u.text(when > 1 ? DateTimeFormatter.ofPattern("dd/MM/yyyy").format(Instant.ofEpochSecond(when).atZone(ZoneId.systemDefault())) : "Feita", x + w - 6, y + 14, 7.5f, 0xffa8f070, 2);
            } else if (!hidden && g.session != null) {
                int have = Math.min(a.goal, g.session.have(a));
                u.text(num(have) + "/" + num(a.goal), x + w - 6, y + 13, 7.5f, Ui.PAPEL, 2);
                u.rect(x + w - 78, y + 24, 72, 3, 0xff0c1613);
                u.rect(x + w - 78, y + 24, 72f * have / a.goal, 3, c);
            }
        }

        private static int mute(int c) { return 0xff000000 | (c >> 16 & 255) * 7 / 10 << 16 | (c >> 8 & 255) * 7 / 10 << 8 | (c & 255) * 7 / 10; }
        private static String num(int n) { return n < 1000 ? "" + n : n / 1000 + "." + String.format("%03d", n % 1000); }
    }

    private final Board board = new Board();

    @Override
    public void draw(Ui u) {
        float w = Math.min(460, u.w - 20), h = Math.min(334, u.h - 16), x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
        u.panel(x, y, w, h);
        u.header("Conquistas", x, y + 11, w);
        board.draw(g, u, x + 14, y + 30, w - 28, h - 64);
        if (u.button("Voltar", u.w / 2 - 60, y + h - 27, 120, 18)) back();
    }
}
