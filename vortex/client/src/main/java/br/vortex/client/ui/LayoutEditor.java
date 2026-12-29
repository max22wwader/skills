package br.vortex.client.ui;

import br.vortex.client.ui.Layout.Part;
import br.vortex.client.ui.Layout.Place;

/** Organiza a tela de jogo: arrasta, aumenta e esconde cada parte. */
public final class LayoutEditor extends Screen {
    private final Screen from;
    private Part pick;
    private boolean drag;
    private float lx, ly;

    public LayoutEditor(Screen from) { this.from = from; }

    public Part picked() { return pick; }

    @Override
    public double dim() { return 0; }

    @Override
    public void back() {
        g.settings.save(g.in);
        // sem partida nao ha o que arrumar: volta ao menu
        g.open(from);
    }

    @Override
    public void draw(Ui u) {
        Layout l = g.settings.layout;
        // o painel fica no terco do meio, onde nada mora
        float w = 236, h = 86, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2 - 8;
        boolean over = g.session == null || u.hover(x, y, w, h);
        Part hot = null;
        if (g.session != null) {
            for (Part p : Part.values()) {
                Place q = l.of(p);
                if (p != Part.MARCOS && q.w > 0 && !over && u.target(q.x, q.y, q.w, q.h) && (hot == null || q.w * q.h < l.of(hot).w * l.of(hot).h)) hot = p;
            }
            if (u.clicked && !over) {
                pick = hot;
                drag = hot != null;
                lx = u.mx;
                ly = u.my;
                u.clicked = false;
            }
            if (u.rightClicked && hot != null) {
                pick = hot;
                l.of(hot).on = !l.of(hot).on;
                u.rightClicked = false;
            }
            if (!u.down) drag = false;
            if (drag && (u.mx != lx || u.my != ly)) {
                l.move(pick, u.mx - lx, u.my - ly, u.w, u.h);
                lx = u.mx;
                ly = u.my;
            }
            if (pick != null && g.in.scroll != 0) l.size(pick, l.of(pick).k + (float) Math.signum(g.in.scroll) * .05f, u.w, u.h);
            for (Part p : Part.values()) {
                Place q = l.of(p);
                if (p == Part.MARCOS || q.w <= 0) continue;
                if (!q.on) u.rect(q.x, q.y, q.w, q.h, 0xb0101614);
                frame(u, q, p == pick ? Ui.IPE : p == hot ? Ui.PAPEL : 0x80a9b8a8);
                if (!q.on) u.text("oculto", q.x + q.w / 2, q.y + q.h / 2 - 5, 8, 0xffff9a80, 1);
            }
        }
        u.panel(x, y, w, h);
        u.text(g.session == null ? "Abra um mundo para organizar a tela." : pick == null ? "Clique em uma parte e arraste." : pick.nome + (pick == Part.MARCOS ? "" : "  " + Math.round(l.of(pick).k * 100) + "%"), x + w / 2, y + 11, 9, Ui.IPE, 1);
        float b = y + 27;
        boolean any = pick != null && g.session != null;
        if (u.button("−", x + 12, b, 26, 18, any, false)) l.size(pick, l.of(pick).k - .1f, u.w, u.h);
        if (u.button("+", x + 41, b, 26, 18, any, false)) l.size(pick, l.of(pick).k + .1f, u.w, u.h);
        if (u.button(any && !l.on(pick) ? "Mostrar" : "Esconder", x + 70, b, 74, 18, any, false)) l.of(pick).on = !l.on(pick);
        if (u.button("Restaurar", x + 147, b, 77, 18, any, false)) l.reset(pick);
        if (u.button(l.on(Part.MARCOS) ? "Marcos: sim" : "Marcos: não", x + 12, b + 23, 74, 18)) l.of(Part.MARCOS).on = !l.on(Part.MARCOS);
        if (u.button("Tudo de fábrica", x + 89, b + 23, 77, 18)) for (Part p : Part.values()) l.reset(p);
        if (u.button("Pronto", x + 169, b + 23, 55, 18)) {
            back();
            return;
        }
        u.text("Roda do mouse muda o tamanho; botão direito esconde.", x + w / 2, y + h - 12, 7, Ui.CINZA, 1);
    }

    private static void frame(Ui u, Place q, int c) {
        u.rect(q.x - 1, q.y - 1, q.w + 2, 1, c);
        u.rect(q.x - 1, q.y + q.h, q.w + 2, 1, c);
        u.rect(q.x - 1, q.y, 1, q.h, c);
        u.rect(q.x + q.w, q.y, 1, q.h, c);
    }
}
