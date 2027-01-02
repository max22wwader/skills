package br.vortex.client.ui;

import br.vortex.client.Game;
import br.vortex.client.engine.Gpu;
import br.vortex.client.input.Action;
import br.vortex.client.map.Minimap;
import br.vortex.client.map.WorldMap;
import br.vortex.client.ui.Layout.Part;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.Session;
import br.vortex.combat.Effect;
import br.vortex.entity.EntityType;
import br.vortex.item.Inventory;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Packets;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Errand;
import br.vortex.rpg.Quest;
import br.vortex.util.MathX;
import br.vortex.world.Layer;
import br.vortex.world.coords.WorldCoords;
import br.vortex.world.Blocks;
import java.util.ArrayList;
import java.util.List;

/** O que aparece durante o jogo. */
public final class Hud {
    private final Game g;
    private double hp = 20, xp, nameTime;
    private Item lastItem;
    private int lastSlot = -1;

    public Hud(Game g) { this.g = g; }

    public void draw(Ui u, double dt) {
        Session s = g.session;
        Packets.Stats st = s.stats;
        hp += (st.hp() - hp) * Math.min(1, dt * 8);
        double nx = st.xp() / (double) Math.max(1, st.xpNext());
        xp += (nx < xp - .2 ? nx - xp : (nx - xp) * Math.min(1, dt * 6));
        boolean play = g.screen == null;
        boolean edit = g.screen instanceof LayoutEditor;
        if (play) cards.clear();
        tags(u, s);
        if (play && g.settings.layout.on(Part.MARCOS)) marks(u, s);
        if (play && g.scene.camera == 0 && !s.dead) cross(u, s);
        if (!s.ghost()) {
            part(u, Part.BARRA, () -> hotbar(u, s));
            part(u, Part.ESTADO, () -> {
                if (s.survival() || edit) bars(u, s, st);
                level(u, st);
            });
            if (st.points() > 0) u.text(st.points() + (st.points() == 1 ? " ponto" : " pontos") + " de habilidade  [" + g.in.hint(Action.HABILIDADES) + "]", u.w - 8, u.h - 14, 8, Ui.IPE, 2);
            part(u, Part.EQUIPAMENTO, () -> gear(u, s));
        }
        if (play || edit) {
            part(u, Part.BUSSOLA, () -> compass(u, s));
            part(u, Part.MINIMAPA, () -> minimap(u, s));
        }
        part(u, Part.CHEFE, () -> boss(u, s));
        part(u, Part.MISSAO, () -> quest(u, s));
        part(u, Part.EFEITOS, () -> effects(u, s));
        arrival(u, s);
        part(u, Part.AVISOS, () -> toasts(u, s));
        part(u, Part.CONVERSA, () -> chat(u, s, g.screen instanceof Play.Talk));
        if (g.noticeTime > 0) u.text(g.notice, u.w / 2, u.h * .7f, 9, Ui.alpha(Ui.PAPEL, g.noticeTime), 1);
        if (g.settings.subtitles && g.sounds instanceof br.vortex.client.audio.AudioEngine a && System.nanoTime() - a.captionAt < 1_800_000_000L && !a.caption.isEmpty()) {
            float cw = u.width(a.caption, 9) + 12;
            u.plate(u.w - cw - 8, u.h - 72, cw, 15, 3, 0xb0081210);
            u.text(a.caption, u.w - 14, u.h - 69.5f, 9, Ui.PAPEL, 2);
        }
        if (play && g.in.held(Action.JOGADORES)) roster(u, s);
        if (g.debug) debug(u, s);
        if (s.reviveTime > 0) revive(u, s);
        if (s.hurtTime > 0) {
            int c = Ui.alpha(0xffb02018, s.hurtTime * .45);
            u.gradient(0, 0, u.w, u.h * .22f, c, 0x00b02018);
            u.gradient(0, u.h * .78f, u.w, u.h * .22f, 0x00b02018, c);
        }
    }

    /** Desenha uma parte no lugar que o jogador escolheu. No editor aparecem todas, com exemplo nas vazias. */
    private void part(Ui u, Part p, Runnable r) {
        Layout.Place q = g.settings.layout.of(p);
        boolean edit = g.screen instanceof LayoutEditor;
        if (!q.on && !edit) {
            q.w = q.h = 0;
            return;
        }
        u.enter(p, q);
        // conversa, avisos e efeitos vao e vem: no editor valem pelo exemplo, senao a parte pula enquanto e arrastada
        boolean brief = p == Part.CONVERSA || p == Part.AVISOS || p == Part.EFEITOS;
        if (!edit || !brief) r.run();
        if (edit && u.blank()) switch (p) {
            case MISSAO -> sample(u, 6, 8, 168, 45, p.nome);
            case EFEITOS -> sample(u, u.w - 98, right(), 90, 13, p.nome);
            case AVISOS -> sample(u, u.w - 138, right() + 38, 130, 28, p.nome);
            case CHEFE -> sample(u, u.w / 2 - 110, 28, 220, 21, p.nome);
            case CONVERSA -> sample(u, 6, u.h - 86, 180, 33, p.nome);
            default -> { }
        }
        u.leave(q);
    }

    private static void sample(Ui u, float x, float y, float w, float h, String s) {
        u.plate(x, y, w, h, 3, 0x900a1512);
        u.text(s, x + w / 2, y + h / 2 - 5, 8, Ui.CINZA, 1);
    }

    /** Altura livre no canto direito: abaixo do minimapa enquanto ele estiver no lugar de fabrica. */
    private float right() {
        Layout.Place q = g.settings.layout.of(Part.MINIMAPA);
        return q.on && q.ax == 1 && q.ay == 0 && q.w > 0 ? Math.min(q.y + q.h, 170) + 6 : 8;
    }

    private static final float[] MAP_SIDE = {68, 88, 116};

    /** Mapa do entorno, com o jogador no centro. */
    private void minimap(Ui u, Session s) {
        Minimap m = g.mini;
        boolean round = g.settings.mapRound, turn = g.settings.mapTurn;
        float d = MAP_SIDE[g.settings.mapSize], r = d / 2, cx = u.w - 8 - r, cy = 8 + r;
        double[] ax = Minimap.axes(turn, s.me.yaw);
        double k = Minimap.REACH[g.settings.mapZoom] / (double) r;
        u.canvas(m.texture);
        int n = round ? 40 : 4;
        float[][] ring = new float[n][];
        for (int i = 0; i < n; i++) {
            double a = round ? i * 2 * Math.PI / n : Math.PI / 4 + i * Math.PI / 2, q = round ? 1 : Math.sqrt(2);
            ring[i] = new float[]{(float) (Math.cos(a) * q), (float) (Math.sin(a) * q)};
        }
        for (int i = 0; i < n; i++) {
            float[] a = ring[i], b = ring[(i + 1) % n];
            u.tri(cx, cy, cx + a[0] * (r + 2.4f), cy + a[1] * (r + 2.4f), cx + b[0] * (r + 2.4f), cy + b[1] * (r + 2.4f), Ui.PRETO);
        }
        for (int i = 0; i < n; i++) {
            float[] a = ring[i], b = ring[(i + 1) % n];
            u.tri(cx, cy, cx + a[0] * (r + 1.4f), cy + a[1] * (r + 1.4f), cx + b[0] * (r + 1.4f), cy + b[1] * (r + 1.4f), 0xffb08a3a);
        }
        for (int i = 0; i < n; i++) {
            float[] a = ring[i], b = ring[(i + 1) % n];
            u.tri(cx, cy, cx + a[0] * r, cy + a[1] * r, cx + b[0] * r, cy + b[1] * r, 0xff16211d);
            float[] p = {cx, cy, cx + a[0] * r, cy + a[1] * r, cx + b[0] * r, cy + b[1] * r, cx + b[0] * r, cy + b[1] * r}, t = new float[8];
            for (int c = 0; c < 4; c++) {
                double sx = (p[c * 2] - cx) * k, sy = (p[c * 2 + 1] - cy) * k;
                t[c * 2] = m.u(s.me.x + ax[0] * sx - ax[2] * sy);
                t[c * 2 + 1] = m.v(s.me.z + ax[1] * sx - ax[3] * sy);
            }
            u.chart(p, t, -1);
        }
        for (WorldMap.Mark w : m.map.marks) if (w.shown && w.dim == s.world.dim) {
            float[] p = spot(w.x + .5 - s.me.x, w.z + .5 - s.me.z, ax, k, r - 3, round, true);
            gem(u, cx + p[0], cy + p[1], 2.8f, w.argb());
        }
        for (ClientEntity e : s.entities.values()) {
            boolean who = e.type == EntityType.JOGADOR;
            if (who && s.mates.stream().anyMatch(q -> q.name().equals(e.name))) continue;
            if (e == s.self || e.dead > 0 || !who && e.type.cat != EntityType.Cat.NPC || who && e.flag(br.vortex.entity.Entity.F_AGACHADO) || Math.abs(e.y - s.me.y) > 40) continue;
            float[] p = spot(e.x - s.me.x, e.z - s.me.z, ax, k, r - 2, round, false);
            if (p != null) gem(u, cx + p[0], cy + p[1], 2.2f, who ? 0xffffffff : 0xff8fe0a0);
        }
        for (Session.Mate w : s.mates) {
            double[] q = s.where(w);
            float[] p = q == null ? null : spot(q[0] - s.me.x, q[2] - s.me.z, ax, k, r - 2, round, true);
            if (p != null) gem(u, cx + p[0], cy + p[1], 2.2f, -1);
        }
        for (Session.Place w : s.places) if (w.dim() == s.world.dim) {
            float[] p = spot(w.x() + .5 - s.me.x, w.z() + .5 - s.me.z, ax, k, r - 3, round, true);
            gem(u, cx + p[0], cy + p[1], 2.8f, SHOWN);
        }
        arrow(u, cx, cy, turn ? 180 : s.me.yaw, 4.2f);
        // o norte acompanha a borda
        float[] north = spot(0, -1e6, ax, k, r - 1, round, true);
        u.plate(cx + north[0] - 4.5f, cy + north[1] - 4.5f, 9, 9, 3, Ui.PRETO);
        u.text("N", cx + north[0], cy + north[1] - 4.6f, 7, Ui.IPE, 1);
        if (m.under()) u.text("subsolo", cx, cy + r - 11, 6.5f, Ui.PAPEL, 1);
    }

    /** Deslocamento em blocos para pontos do minimapa; fora do alcance fica preso a borda ou some. */
    static float[] spot(double dx, double dz, double[] ax, double k, float r, boolean round, boolean hold) {
        double x = (dx * ax[0] + dz * ax[1]) / k, y = -(dx * ax[2] + dz * ax[3]) / k, d = round ? Math.hypot(x, y) : Math.max(Math.abs(x), Math.abs(y));
        if (d > r) {
            if (!hold) return null;
            x *= r / d;
            y *= r / d;
        }
        return new float[]{(float) x, (float) y};
    }

    static void gem(Ui u, float x, float y, float r, int c) {
        float o = r + 1;
        u.quad(new float[]{x, y - o, x + o, y, x, y + o, x - o, y}, -1, 0, 0, 0, 0, Ui.PRETO);
        u.quad(new float[]{x, y - r, x + r, y, x, y + r, x - r, y}, -1, 0, 0, 0, 0, c);
    }

    /** Seta que aponta para onde se olha, com o norte para cima. */
    static void arrow(Ui u, float x, float y, double yaw, float r) {
        double a = Math.toRadians(yaw);
        float fx = (float) -Math.sin(a), fy = (float) Math.cos(a);
        for (int i = 0; i < 2; i++) {
            float q = i == 0 ? r + 1.3f : r;
            int c = i == 0 ? Ui.PRETO : Ui.BARRO;
            u.tri(x + fx * q * 1.3f, y + fy * q * 1.3f, x - fx * q * .4f, y - fy * q * .4f, x - fx * q - fy * q * .9f, y - fy * q + fx * q * .9f, c);
            u.tri(x + fx * q * 1.3f, y + fy * q * 1.3f, x - fx * q * .4f, y - fy * q * .4f, x - fx * q + fy * q * .9f, y - fy * q - fx * q * .9f, i == 0 ? c : 0xffe8806a);
        }
    }

    /** Marcos vistos no mundo, com nome e distancia; perto do centro da vista ficam mais fortes. */
    private void marks(Ui u, Session s) {
        for (WorldMap.Mark m : g.mini.map.marks) if (m.shown && m.dim == s.world.dim) pin(u, s, m.x + .5, m.y, m.z + .5, m.name, m.argb());
        for (Session.Place p : s.places) if (p.dim() == s.world.dim) pin(u, s, p.x() + .5, p.y(), p.z() + .5, p.name() + " · " + p.who(), SHOWN);
    }

    private void pin(Ui u, Session s, double px, double py, double pz, String name, int color) {
        double[] p = g.scene.project(px, py + 1.6, pz, g.window.width(), g.window.height());
        if (p == null) return;
        float x = (float) p[0] / u.scale, y = (float) p[1] / u.scale;
        double d = Math.sqrt(s.me.dist2(px, py, pz));
        if (d < 3 || x < -20 || y < -20 || x > u.w + 20 || y > u.h + 20) return;
        boolean near = Math.hypot(x - u.w / 2, y - u.h / 2) < 26;
        gem(u, x, y, 3.2f, Ui.alpha(color, near ? 1 : .75));
        if (near) u.text(name, x, y - 16, 8.5f, Ui.PAPEL, 1);
        u.text(distance(d), x, y + 5, 7, Ui.alpha(Ui.PAPEL, near ? 1 : .7), 1);
    }

    /** Cor do lugar que alguem mostrou. */
    static final int SHOWN = 0xff8fd8e8;

    static String distance(double d) { return d < 1000 ? Math.round(d) + " m" : String.format("%.1f km", d / 1000); }

    /** Armadura vestida e item na mao, com o que resta de cada um. */
    private void gear(Ui u, Session s) {
        float x = 8, y = u.h / 2 - 40;
        for (int i = 0; i < 6; i++) {
            ItemStack k = i < 4 ? s.inv.slots[Inventory.ARMOR + i] : i == 4 ? s.held() : s.inv.offhand();
            if (k == null || k.item().durability == 0) {
                if (!(g.screen instanceof LayoutEditor) || i == 5) continue;
                u.plate(x, y, 15, 15, 2, 0x900a1512);
                y += 17;
                continue;
            }
            int left = k.maxWear() - k.wear();
            double q = left / (double) k.maxWear();
            u.plate(x, y, 15, 15, 2, 0x900a1512);
            u.item(k.item(), x + 1, y + 1, 13);
            u.text(String.valueOf(left), x + 19, y + 3, 8, q > .5 ? 0xffa8f070 : q > .2 ? Ui.IPE : 0xffff8a70, 0);
            y += 17;
        }
    }

    /** Altura do nome de quem esta na mira: no alto, ou debaixo da vida do chefe quando ela ocupa esse lugar. */
    static float below(Layout.Place boss, float cx) {
        boolean there = boss.w > 0 && boss.y < 50 && boss.y + boss.h > 26 && boss.x < cx + 60 && boss.x + boss.w > cx - 60;
        return there ? boss.y + boss.h + 5 : 28;
    }

    private void cross(Ui u, Session s) {
        float cx = u.w / 2, cy = u.h / 2;
        boolean hot = s.aimEntity != null;
        int c = hot ? 0xffff9a6a : 0xe0ffffff;
        // quatro talhos em losango
        for (int i = 0; i < 4; i++) {
            float dx = i == 0 ? 1 : i == 1 ? -1 : 0, dy = i == 2 ? 1 : i == 3 ? -1 : 0, r = hot ? 3.2f : 2.4f;
            float ax = cx + dx * r, ay = cy + dy * r, bx = cx + dx * (r + 3.4f), by = cy + dy * (r + 3.4f), nx = dy * .9f, ny = dx * .9f;
            u.tri(ax - nx * 1.6f, ay - ny * 1.6f, ax + nx * 1.6f, ay + ny * 1.6f, bx + dx, by + dy, 0x90000000);
            u.tri(ax - nx, ay - ny, ax + nx, ay + ny, bx, by, c);
        }
        ItemStack h = s.held();
        int cd = h == null ? 8 : h.item().cooldown;
        float k = s.charge > 0 ? (float) s.charge : s.eat > 0 ? (float) s.eat : s.breaking > 0 ? (float) s.breaking : s.attackAge < cd ? s.attackAge / (float) cd : 1;
        if (k < 1 || s.charge > 0) {
            u.rect(cx - 9, cy + 9, 18, 2, 0xa0000000);
            u.rect(cx - 9, cy + 9, 18 * k, 2, s.charge >= 1 ? Ui.IPE : Ui.PAPEL);
        }
        if (s.aimEntity != null) {
            ClientEntity e = s.aimEntity;
            if (e.type == EntityType.CANOA) u.text("[" + g.in.hint(Action.USAR) + "] embarcar", cx, cy + 16, 8, Ui.PAPEL, 1);
            else if (e.type != EntityType.JOGADOR && e.type.cat != EntityType.Cat.CHEFE) {
                String n = e.type.cat == EntityType.Cat.NPC && !e.name.isEmpty() ? e.name : e.type.nome;
                float y = below(g.settings.layout.of(Part.CHEFE), cx);
                u.text(n + (e.baby() ? " (filhote)" : ""), cx, y, 9, Ui.PAPEL, 1);
                if (e.type.cat != EntityType.Cat.NPC) meter(u, cx - 40, y + 12, 80, 3.5f, e.hp / Math.max(1, e.maxHp), Ui.BARRO);
                else u.text("[" + g.in.hint(Action.USAR) + "] conversar", cx, y + 11, 8, Ui.IPE, 1);
            }
        } else if (s.aim != null && g.settings.hints) {
            int at = s.world.get(s.aim.x(), s.aim.y(), s.aim.z());
            if (Blocks.of(at).usable || Session.picks(at)) u.text("[" + g.in.hint(Action.USAR) + "] " + (Session.picks(at) ? "colher " : "") + Blocks.of(at).name, cx, cy + 16, 8, Ui.PAPEL, 1);
        }
    }

    private static void meter(Ui u, float x, float y, float w, float h, double k, int c) {
        u.rect(x - 1, y - 1, w + 2, h + 2, 0xd0080e0c);
        u.rect(x, y, w, h, 0xff24332d);
        float f = (float) (w * MathX.clamp(k, 0, 1));
        u.gradient(x, y, f, h, c, Ui.alpha(c, 1) & 0xff000000 | (c >> 1 & 0x7f7f7f) + (c >> 2 & 0x3f3f3f));
        u.rect(x, y, f, h * .3f, 0x40ffffff);
    }

    private void hotbar(Ui u, Session s) {
        float z = 20, w = z * 9 + 8, x = u.w / 2 - w / 2, y = u.h - z - 5;
        u.plate(x - 4, y - 3, w + 8, z + 6, 5, 0xb00a1512);
        for (int i = 0; i < 9; i++) {
            boolean sel = i == s.inv.selected;
            float sx = x + i * (z + 1), sy = y - (sel ? 2 : 0);
            u.plate(sx, sy, z, z, 2.4f, sel ? Ui.IPE : 0xff2c4d40);
            u.plate(sx + 1, sy + 1, z - 2, z - 2, 2, sel ? 0xff24463a : 0xe0122620);
            u.stack(s.inv.slots[i], sx, sy, z);
            if (sel) u.tri(sx + z / 2 - 3, sy - 1.5f, sx + z / 2 + 3, sy - 1.5f, sx + z / 2, sy - 5, Ui.IPE);
        }
        ItemStack off = s.inv.offhand();
        if (off != null) {
            float ox = x - z - 12;
            u.plate(ox - 2, y - 2, z + 4, z + 4, 4, 0xb00a1512);
            u.plate(ox, y, z, z, 2, 0xe0122620);
            u.stack(off, ox, y, z);
        }
        ItemStack h = s.held();
        Item it = h == null ? null : h.item();
        if (it != lastItem || s.inv.selected != lastSlot) {
            lastItem = it;
            lastSlot = s.inv.selected;
            nameTime = 2.2;
        }
        nameTime -= 1 / Math.max(20, g.fps);
        if (h != null && nameTime > 0) u.text(h.label(), u.w / 2, y - (s.survival() ? 37 : 20), 9.5f, Ui.alpha(h.plus() > 0 ? Ui.IPE : Ui.PAPEL, nameTime * 2), 1);
    }

    private void bars(Ui u, Session s, Packets.Stats st) {
        float w = 91, cx = u.w / 2, y = u.h - 41;
        boolean low = st.hp() < 6;
        float shake = low && !s.dead ? (float) Math.sin(u.time * 22) * .6f : 0;
        icon(u, "fx_coracao", cx - 97, y - 3 + shake, 10, 0xffff7a6a);
        meter(u, cx - 85, y, w - 14, 5, hp / st.maxHp(), low ? 0xffff4a32 : 0xffd9483a);
        u.text(String.valueOf((int) Math.ceil(st.hp())), cx - 85 + (w - 14) / 2, y - 1.8f, 7, 0xffffffff, 1);
        if (st.armor() > 0) {
            u.item(Items.get("escudo"), cx - 97, y - 13, 9);
            u.text(String.valueOf(st.armor()), cx - 86, y - 13, 8, Ui.PAPEL, 0);
        }
        meter(u, cx - 85, y + 8, w - 14, 2.5f, st.stamina() / st.maxStamina(), st.stamina() < 12 ? Ui.BARRO : 0xffe8d06a);
        u.item(Items.get("espiga_milho"), cx + 87, y - 3, 10);
        meter(u, cx + 8, y, w - 14, 5, st.food() / 20, st.food() < 5 && u.time % 1 < .5 ? Ui.BARRO : 0xffe09a3a);
        icon(u, "fx_gota", cx + 87, y + 5, 8, 0xff7ad0f0);
        meter(u, cx + 8, y + 8, w - 14, 2.5f, st.water() / 20, st.water() < 5 && u.time % 1 < .5 ? Ui.BARRO : 0xff4ab0d8);
        // temperatura so aparece quando incomoda
        if (Math.abs(st.temp() - 50) > 18) {
            boolean hot = st.temp() > 50;
            u.text(hot ? "Calor" : "Frio", cx + 86, y - 13, 8, hot ? 0xffff9a4a : 0xff9ad8f0, 2);
            meter(u, cx + 30, y - 9, 30, 2.5f, Math.abs(st.temp() - 50) / 50, hot ? 0xffff8a3a : 0xff7ac8f0);
        }
        if (st.breath() < .99) {
            int n = (int) Math.ceil(st.breath() * 9);
            for (int i = 0; i < n; i++) icon(u, "fx_ponto", cx - 40 + i * 9, y - 14, 8, 0xffbfeaf8);
        }
    }

    private static void icon(Ui u, String k, float x, float y, float s, int c) { u.image(k, x, y, s, c); }

    private void level(Ui u, Packets.Stats st) {
        float w = 197, x = u.w / 2 - w / 2, y = u.h - 30.5f;
        u.rect(x, y, w, 2.2f, 0xc0080e0c);
        u.rect(x, y, (float) (w * MathX.clamp(xp, 0, 1)), 1.8f, 0xff7ad04a);
        if (st.level() > 0) u.text(String.valueOf(st.level()), u.w / 2, y - 8, 9, 0xffa8f070, 1);
    }

    private void tags(Ui u, Session s) {
        int w = g.window.width(), h = g.window.height();
        ClientEntity drop = g.scene.near(s);
        if (drop != null) {
            double[] p = g.scene.project(drop.x, drop.y + .62, drop.z, w, h);
            if (p != null) u.text(br.vortex.client.render.Scene.label(drop), (float) p[0] / u.scale, (float) p[1] / u.scale - 9, 8.5f, Ui.PAPEL, 1);
        }
        for (ClientEntity e : s.entities.values()) {
            boolean who = e.type == EntityType.JOGADOR, wounded = e.type.living() && e.hp < e.maxHp - .1 && e.type.cat != EntityType.Cat.CHEFE;
            if (!who && !wounded || e.dead > 0) continue;
            double d = s.me.dist2(e.x, e.y, e.z);
            if (d > (who ? 48 * 48 : 18 * 18) || who && e.flag(br.vortex.entity.Entity.F_AGACHADO) && d > 100) continue;
            double[] p = g.scene.project(e.x, e.y + e.type.h * (e.baby() ? .55 : 1) + .35, e.z, w, h);
            if (p == null) continue;
            float x = (float) p[0] / u.scale, y = (float) p[1] / u.scale;
            if (who) {
                float tw = u.width(e.name, 9);
                u.rect(x - tw / 2 - 3, y - 11, tw + 6, 11, 0x80081210);
                u.text(e.name, x, y - 10.5f, 9, Ui.PAPEL, 1);
                String t = title(e);
                if (!t.isEmpty()) u.text(t, x, y, 7.5f, 0xffffd98a, 1);
            }
            if (wounded) meter(u, x - 14, y + (who && !title(e).isEmpty() ? 10 : 2), 28, 2.2f, e.hp / e.maxHp, who ? 0xff7ac74f : Ui.BARRO);
        }
    }

    /** Titulo escolhido na aparencia, ou vazio. */
    static String title(ClientEntity e) { return e.look == null || e.look.get(br.vortex.rpg.Look.Slot.TITULO) == 0 ? "" : e.look.option(br.vortex.rpg.Look.Slot.TITULO).nome(); }

    /** Ha aviso de conquista a vista? A tecla do diario abre direto nela. */
    public boolean feat() {
        long now = System.nanoTime();
        return g.session != null && g.session.toasts.stream().anyMatch(t -> t.kind() == 5 && now - t.at() < 6e9);
    }

    /** Aviso de conquista: entra deslizando, brilha na cor da raridade e sai do mesmo jeito. */
    private float feat(Ui u, Session.Toast t, Achievement a, float y, double age) {
        double in = Math.clamp(age / .45, 0, 1), out = Math.clamp((6 - age) / .4, 0, 1), k = (1 - Math.pow(1 - in, 3)) * out * out * (3 - 2 * out);
        int c = 0xff000000 | a.rarity.color;
        float w = Math.max(168, Math.max(u.width(a.nome, 11), u.width(a.desc, 7.5f)) + 50), h = 40;
        w = Math.min(w, u.w - 16);
        float x = u.w - (w + 8 + (g.screen == null ? aside : 0)) * (float) k;
        boolean over = g.screen != null && u.hover(x, y, w, h);
        for (int i = 3; i > 0; i--) u.plate(x - i * 2, y - i * 2, w + i * 4, h + i * 4, 7 + i, Ui.alpha(c, (.1 + .08 * Math.sin(age * 4)) * k));
        u.plate(x - 1, y - 1, w + 2, h + 2, 6, c);
        u.plate(x, y, w, h, 5.5f, over ? 0xff1c352b : 0xf410211c);
        // brilho que varre o cartao uma vez, ao chegar
        float sweep = (float) ((age - .5) / .7);
        if (sweep > 0 && sweep < 1) for (int i = 0; i < 4; i++) {
            float px = x + 6 + (w - 34) * sweep + i * 5;
            u.quad(new float[]{px + 8, y, px + 13, y, px + 5, y + h, px, y + h}, -1, 0, 0, 0, 0, Ui.alpha(0xffffffff, .1 * (1 - sweep)));
        }
        float pop = 22 * (float) (1 + .35 * Math.exp(-age * 4) * Math.sin(age * 14)), cx = x + 20, cy = y + h / 2;
        for (int i = 0; i < 8; i++) {
            double q = i * Math.PI / 4 + age * .7;
            float r = 15 + i % 2 * 4, m = (float) Math.cos(q), n = (float) Math.sin(q);
            u.tri(cx - n * 2, cy + m * 2, cx + n * 2, cy - m * 2, cx + m * r, cy + n * r, Ui.alpha(c, .35));
        }
        if (t.item() >= 0 && t.item() < Items.count()) u.item(Items.of(t.item()), cx - pop / 2, cy - pop / 2, pop);
        u.text("Conquista " + a.rarity.nome.toLowerCase(java.util.Locale.ROOT), x + 40, y + 4, 7.5f, c, 0);
        u.text(a.nome, x + 40, y + 12.5f, 11, Ui.PAPEL, 0);
        u.text(a.desc, x + 40, y + 27, Math.min(7.5f, 7.5f * (w - 48) / Math.max(1, u.width(a.desc, 7.5f))), Ui.CINZA, 0);
        cards.add(new float[]{x, y, w, h});
        return h + 9;
    }

    /** Faixa com os pontos cardeais que desliza com o olhar, e onde se esta: posicao, chunk, camada e bioma. */
    /** Angulo ate um ponto, a partir da direcao em que se olha, preso as pontas da bussola. */
    private static float bearing(Session s, double x, double z) {
        return MathX.clamp(MathX.wrap((float) Math.toDegrees(Math.atan2(s.me.x - x, z - s.me.z)) - s.me.yaw), -88, 88);
    }

    private void compass(Ui u, Session s) {
        float w = 190, cx = u.w / 2, x = cx - w / 2, y = 4;
        int bx = MathX.floor(s.me.x), by = MathX.floor(s.me.y), bz = MathX.floor(s.me.z);
        u.plate(x, y, w, 11, 3, 0x900a1512);
        for (int d = 0; d < 360; d += 15) {
            double a = MathX.wrap(d - s.me.yaw);
            if (Math.abs(a) > 84) continue;
            float px = cx + (float) a * w / 180, k = (float) (1 - Math.abs(a) / 100);
            if (d % 45 == 0) u.text(WorldCoords.cardinal(d), px, y + (d % 90 == 0 ? 1.5f : 2.5f), d % 90 == 0 ? 8 : 6, Ui.alpha(d == 180 ? Ui.IPE : Ui.PAPEL, k), 1);
            else u.rect(px - .4f, y + 4, .8f, 3, Ui.alpha(Ui.PAPEL, k * .5));
        }
        for (WorldMap.Mark m : g.mini.map.marks) if (m.shown && m.dim == s.world.dim) gem(u, cx + bearing(s, m.x + .5, m.z + .5) * w / 180, y + 10.5f, 2, m.argb());
        for (Session.Place p : s.places) if (p.dim() == s.world.dim) gem(u, cx + bearing(s, p.x() + .5, p.z() + .5) * w / 180, y + 10.5f, 2, SHOWN);
        for (Session.Mate m : s.mates) {
            double[] q = s.where(m);
            if (q == null) continue;
            float px = cx + bearing(s, q[0], q[2]) * w / 180;
            gem(u, px, y + 10.5f, 1.8f, -1);
            // de frente para alguem, o nome dele
            if (Math.abs(px - cx) < 5 && Math.hypot(q[0] - s.me.x, q[2] - s.me.z) > 24) u.text(m.name() + "  " + distance(Math.hypot(q[0] - s.me.x, q[2] - s.me.z)), cx, y + 24, 7.5f, Ui.PAPEL, 1);
        }
        u.rect(cx - .6f, y + 10, 1.2f, 2.5f, Ui.IPE);
        String t = "X " + bx + "  Y " + by + "  Z " + bz + "   chunk " + WorldCoords.worldToChunk(bx) + ", " + WorldCoords.worldToChunk(bz) + "   " + Layer.name(s.world, bx, by, bz)
                + (s.world.loaded(bx, bz) ? "   " + s.world.biome(bx, bz).nome : "");
        float tw = u.width(t, 7) + 10;
        u.plate(cx - tw / 2, y + 13, tw, 9.5f, 2, 0x700a1512);
        u.text(t, cx, y + 14.2f, 7, 0xffd8dccc, 1);
    }


    private void boss(Ui u, Session s) {
        float y = g.settings.layout.on(Part.BUSSOLA) ? 28 : 10;
        for (ClientEntity e : s.entities.values()) {
            if (e.type.cat != EntityType.Cat.CHEFE || e.dead > 0 || s.me.dist2(e.x, e.y, e.z) > 60 * 60) continue;
            u.title(e.type.nome, u.w / 2, y, 11, 0xffffd9a0, 1);
            meter(u, u.w / 2 - 110, y + 16, 220, 5, e.hp / Math.max(1, e.maxHp), e.flag(br.vortex.entity.Entity.F_BRAVO) ? 0xffff5a2a : 0xffb83a7a);
            y += 30;
        }
    }

    private void quest(Ui u, Session s) {
        float y = 8;
        if (g.settings.hints && s.quests.index() < Quest.MAIN.size() && s.survival()) {
            Quest q = Quest.MAIN.get(s.quests.index());
            List<String> l = u.wrap(q.text(), 8, 150);
            float h = 25 + l.size() * 10;
            u.plate(6, y, 168, h, 4, 0x900a1512);
            u.rect(6, y + 4, 2, h - 8, Ui.IPE);
            u.text(q.title(), 14, y + 4, 9.5f, Ui.IPE, 0);
            if (q.amount() > 1) u.text(Math.min(s.quests.progress(), q.amount()) + "/" + q.amount(), 168, y + 4, 9, Ui.PAPEL, 2);
            for (int i = 0; i < l.size(); i++) u.text(l.get(i), 14, y + 16 + i * 10, 8, 0xffd8dccc, 0);
            y += h + 4;
        }
        if (g.settings.hints && s.quests.errand() >= 0 && s.survival()) {
            Errand e = Errand.ALL.get(s.quests.errand());
            int have = s.errandHave();
            boolean ok = have >= e.amount();
            u.plate(6, y, 168, 26, 4, 0x900a1512);
            u.rect(6, y + 4, 2, 18, 0xff7fd0c0);
            u.text(e.title(), 14, y + 3, 9, 0xff9fe0d0, 0);
            u.text(have + "/" + e.amount(), 168, y + 3, 9, Ui.PAPEL, 2);
            u.text(ok ? "Pronta: volte a falar com " + e.giver().nome : "Encomenda: " + e.giver().nome, 14, y + 15, 7.5f, ok ? 0xffa8f070 : 0xffd8dccc, 0);
        }
    }

    /** Maior duracao vista de cada efeito desde que comecou: e o cheio da barrinha. */
    private final int[] longest = new int[Effect.values().length], seen = new int[Effect.values().length];

    private void effects(Ui u, Session s) {
        int[] f = s.stats.effects(), now = new int[seen.length];
        for (int i = 0; i + 2 < f.length; i += 3) now[f[i]] = f[i + 1];
        for (int i = 0; i < now.length; i++) {
            if (now[i] == 0 || now[i] > seen[i]) longest[i] = now[i];
            seen[i] = now[i];
        }
        float ex = u.w - 8, ey = right();
        wide = 0;
        for (int i = 0; i + 2 < f.length; i += 3) {
            Effect e = Effect.values()[f[i]];
            String t = e.nome + (f[i + 2] > 1 ? " " + f[i + 2] : "") + "  " + f[i + 1] / 1200 + ":" + String.format("%02d", f[i + 1] / 20 % 60);
            float w = u.width(t, 8) + 14;
            wide = Math.max(wide, w);
            u.plate(ex - w, ey, w, 13, 3, 0xa00a1512);
            u.rect(ex - w, ey + 3, 2, 7, 0xff000000 | e.color);
            u.rect(ex - w + 4, ey + 11, (w - 8) * Math.min(1, f[i + 1] / (float) Math.max(1, longest[f[i]])), 1, 0xff000000 | e.color);
            u.text(t, ex - 6, ey + 2, 8, e.good ? Ui.PAPEL : 0xffffb8a0, 2);
            ey += 16;
        }
        if (s.env.event() > 0) {
            var e = br.vortex.server.WorldEvent.values()[s.env.event()];
            u.text(e.nome, ex, ey, 8.5f, 0xffffc07a, 2);
        }
    }

    /** Chegada a um lugar: letreiro grande no meio. */
    private void arrival(Ui u, Session s) {
        long now = System.nanoTime();
        for (Session.Toast t : s.toasts) {
            double age = (now - t.at()) / 1e9, k = Math.min(1, Math.min(age * 3, (4.2 - age) * 2));
            if (t.kind() != 1 || k <= 0) continue;
            u.title(t.title(), u.w / 2, u.h * .2f, 20, Ui.alpha(Ui.PAPEL, k), 1);
            float w = u.titleWidth(t.title(), 20) * .5f * (float) k;
            u.rect(u.w / 2 - w, u.h * .2f + 25, w * 2, 1, Ui.alpha(Ui.IPE, k));
            u.text(t.text(), u.w / 2, u.h * .2f + 30, 9, Ui.alpha(0xffd8dccc, k), 1);
        }
    }

    private static Achievement named(String n) {
        for (Achievement a : Achievement.values()) if (a.nome.equals(n)) return a;
        return null;
    }

    /** Onde estao os cartoes de conquista, para o clique chegar antes da tela de baixo. */
    private final List<float[]> cards = new ArrayList<>();

    /** Com uma tela aberta o cartao fica por cima dela. */
    public void over(Ui u) {
        cards.clear();
        float y = 6;
        for (Session.Toast t : g.session.toasts) {
            Achievement a = t.kind() == 5 ? named(t.title()) : null;
            double age = (System.nanoTime() - t.at()) / 1e9;
            if (a != null && age < 6) y += feat(u, t, a, y, age);
        }
    }

    public void press(Ui u) {
        if (u.clicked) for (float[] c : cards) if (g.session.toasts.stream().anyMatch(t -> t.kind() == 5) && u.hover(c[0], c[1], c[2], c[3])) {
            u.clicked = false;
            g.open(new Play.Journal(2));
            return;
        }
    }

    /** Largura da lista de efeitos, e quanto os avisos se afastam da borda para ficar ao lado dela. */
    private float wide, aside, end;

    /** Ate onde desce o ultimo aviso desenhado. */
    public float noticesEnd() { return end; }

    private void toasts(Ui u, Session s) {
        long now = System.nanoTime();
        s.toasts.removeIf(t -> now - t.at() > (t.kind() == 1 ? 4.2e9 : 6e9));
        // abaixo da lista de efeitos; se ela vai longe demais, ao lado dela
        float y = right() + 38 + Math.max(0, s.stats.effects().length / 3 - 1) * 17, floor = u.h - 78, first = y;
        aside = end = 0;
        if (y + 40 > floor) {
            first = y = right();
            aside = wide + 6;
        }
        List<Session.Toast> show = new ArrayList<>(s.toasts);
        for (int i = 0; i < show.size(); i++) {
            Session.Toast t = show.get(i);
            // sem lugar na tela: espera os de cima sairem em vez de passar por baixo da legenda e sumir sem ser lido
            if (t.kind() != 1 && y > first && y + (t.kind() == 5 ? 40 : 28) > floor) {
                s.toasts.removeAll(show.subList(i, show.size()));
                // numa enxurrada valem os oito ultimos
                for (int q = i; q < show.size(); q++) {
                    Session.Toast o = show.get(q);
                    if (o.kind() == 1) s.toasts.add(o);
                    else if (q >= show.size() - 8) s.toasts.add(new Session.Toast(o.kind(), o.title(), o.text(), o.item(), now));
                }
                break;
            }
            double age = (now - t.at()) / 1e9, life = t.kind() == 1 ? 4.2 : 6, k = Math.min(1, Math.min(age * 3, (life - age) * 2));
            if (t.kind() == 1) continue;
            end = y + (t.kind() == 5 ? 40 : 28);
            Achievement a = t.kind() == 5 ? named(t.title()) : null;
            if (a != null) {
                if (g.screen == null) y += feat(u, t, a, y, age);
                else y += 49;
                continue;
            }
            float w = Math.max(130, Math.max(u.width(t.title(), 9.5f), u.width(t.text(), 8)) + 40), x = u.w - (w + 8 + aside) * (float) k;
            u.plate(x - 1, y - 1, w + 2, 30, 5, t.kind() == 3 ? 0xffffd27a : Ui.alpha(Ui.IPE, .8));
            u.plate(x, y, w, 28, 4.5f, 0xf010211c);
            if (t.item() >= 0 && t.item() < Items.count()) u.item(Items.of(t.item()), x + 6, y + 5, 18);
            else u.image("fx_estrela", x + 6, y + 5, 18, t.kind() == 2 ? 0xffa8f070 : Ui.IPE);
            u.text(t.title(), x + 30, y + 4, 9.5f, Ui.IPE, 0);
            u.text(t.text(), x + 30, y + 16, 8, Ui.PAPEL, 0);
            y += 34;
        }
    }

    private void chat(Ui u, Session s, boolean open) {
        long now = System.nanoTime();
        float y = u.h - (open ? Play.Talk.UP + 4 : 52);
        int n = 0;
        for (Session.Line m : s.chat) {
            double age = (now - m.at()) / 1e9;
            if (!open && age > 9 || ++n > (open ? 14 : 6)) break;
            double k = open ? 1 : Math.min(1, 9 - age);
            List<String> l = u.wrap(m.text(), 8.5f, Math.min(250, u.w * .42f));
            for (int i = l.size() - 1; i >= 0; i--) {
                y -= 11;
                u.rect(6, y - 1, u.width(l.get(i), 8.5f) + 8, 11, Ui.alpha(0x90081210, k));
                u.text(l.get(i), 10, y, 8.5f, Ui.alpha(0xff000000 | m.color(), k), 0);
            }
        }
    }

    private void roster(Ui u, Session s) {
        int n = s.roster.names().length;
        float w = 230, h = 34 + n * 13, x = u.w / 2 - w / 2, y = 30;
        u.panel(x, y, w, h);
        u.header(s.worldName, x, y + 9, w);
        for (int i = 0; i < n; i++) {
            u.text(s.roster.names()[i], x + 14, y + 27 + i * 13, 9, Ui.PAPEL, 0);
            String who = s.roster.names()[i];
            for (Session.Mate m : s.mates) if (m.name().equals(who)) {
                double[] q = s.where(m);
                u.text(q == null ? m.dim() == 0 ? "na superfície" : "no Braseiro" : distance(Math.hypot(q[0] - s.me.x, q[2] - s.me.z)), x + 148, y + 27 + i * 13, 8, Ui.CINZA, 2);
                u.rect(x + 154, y + 31 + i * 13, 26, 3, 0xa0000000);
                u.rect(x + 154, y + 31 + i * 13, 26 * m.hp() / 100f, 3, m.hp() > 50 ? 0xff7ac74f : m.hp() > 25 ? Ui.IPE : Ui.BARRO);
            }
            int p = s.roster.pings()[i];
            u.text(p + " ms", x + w - 14, y + 27 + i * 13, 8.5f, p < 80 ? 0xff7ac74f : p < 200 ? Ui.IPE : Ui.BARRO, 2);
        }
    }

    private void debug(Ui u, Session s) {
        int bx = MathX.floor(s.me.x), by = MathX.floor(s.me.y), bz = MathX.floor(s.me.z);
        long t = (long) s.time % 24000;
        Runtime r = Runtime.getRuntime();
        String[] l = {
            "VORTEX " + Game.VERSION + "   " + Math.round(g.fps) + " qps   quadro " + String.format("%.1f", g.frameMs) + " ms",
            String.format("XYZ %.2f / %.2f / %.2f   dir %s %.0f° %.0f°", s.me.x, s.me.y, s.me.z, WorldCoords.cardinal(s.me.yaw), s.me.yaw, s.me.pitch),
            "Chunk CX " + WorldCoords.worldToChunk(bx) + "  CZ " + WorldCoords.worldToChunk(bz) + "   local " + WorldCoords.worldToLocal(bx) + ", " + by + ", " + WorldCoords.worldToLocal(bz) + "   camada: " + Layer.name(s.world, bx, by, bz),
            s.world.loaded(bx, bz) ? "Bioma " + s.world.biome(bx, bz).nome + " (" + s.world.biome(bx, bz).inspiracao + ")" : "",
            "Luz: céu " + s.world.skyLight(bx, by + 1, bz) + "  bloco " + s.world.blockLight(bx, by + 1, bz) + "   hora " + (t / 1000 + 6) % 24 + ":" + String.format("%02d", t % 1000 * 60 / 1000),
            "Partes " + g.renderer.sections.drawn() + "/" + g.renderer.sections.loaded() * br.vortex.world.Chunk.SECTIONS + "  fila " + g.renderer.sections.pending() + "   " + Gpu.drawCalls() + " chamadas  " + Gpu.quads() + " faces",
            "Seres " + s.entities.size() + "  partículas " + s.particles.list.size() + "   memória " + (r.totalMemory() - r.freeMemory()) / 1048576 + "/" + r.maxMemory() / 1048576 + " MB",
            g.server == null ? "Remoto: " + s.conn.address() : "Servidor local " + String.format("%.1f", g.server.mspt()) + " ms por ciclo"};
        float y = 80;
        for (String k : l) {
            u.rect(6, y - 1, u.width(k, 8) + 8, 11, 0x90081210);
            u.text(k, 10, y, 8, Ui.PAPEL, 0);
            y += 11;
        }
    }

    /** Renascimento: o item cresce no centro, sorri e se desfaz em luz. */
    private void revive(Ui u, Session s) {
        double k = 1 - s.reviveTime, a = Math.min(1, s.reviveTime * 3);
        u.rect(0, 0, u.w, u.h, Ui.alpha(0xffffe9b0, Math.max(0, .5 - k * 1.6)));
        float z = (float) (40 + 70 * Math.sin(Math.min(1, k * 2.4) * Math.PI / 2) + Math.sin(k * 40) * 3 * a);
        float cx = u.w / 2, cy = u.h * .46f;
        for (int i = 0; i < 16; i++) {
            double q = i * Math.PI / 8 + k * 1.6;
            float r = z * (.75f + i % 2 * .35f), c = (float) Math.cos(q), n = (float) Math.sin(q);
            u.tri(cx - n * 4, cy + c * 4, cx + n * 4, cy - c * 4, cx + c * r, cy + n * r, Ui.alpha(i % 2 == 0 ? Ui.IPE : 0xffffe9b0, a * .55));
        }
        if (s.reviveItem >= 0 && s.reviveItem < Items.count()) u.item(Items.of(s.reviveItem), cx - z / 2, cy - z / 2, z);
    }

}
