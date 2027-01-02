package br.vortex.client.ui;

import br.vortex.client.input.Action;
import br.vortex.client.world.Session;
import br.vortex.item.Inventory;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.rpg.Errand;
import br.vortex.rpg.Quest;
import br.vortex.rpg.Skill;
import br.vortex.server.Actions;
import br.vortex.server.LanHost;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.lwjgl.glfw.GLFW;

/** Telas durante a partida. */
public final class Play {
    private Play() {}

    public static final class Pause extends Screen {
        private String lan;

        @Override
        public boolean pauses() { return true; }

        @Override
        public void draw(Ui u) {
            float w = 210, h = 196, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header("Pausa", x, y + 13, w);
            float b = y + 38, bw = w - 40;
            if (u.button("Voltar ao jogo", x + 20, b, bw, 22)) g.open(null);
            if (u.button("Diário", x + 20, b + 27, bw / 2 - 2, 20)) g.open(new Journal());
            if (u.button("Mapa", x + 22 + bw / 2, b + 27, bw / 2 - 2, 20)) g.open(new MapScreen());
            if (u.button("Opções", x + 20, b + 52, bw, 20)) g.open(new Menus.Options(this));
            boolean host = g.server != null;
            if (u.button(!host ? "Jogando em rede" : g.server.lanOpen() ? "Aberto na LAN" : "Abrir para a LAN", x + 20, b + 77, bw, 20, host && !g.server.lanOpen(), false)) try {
                lan = "Porta " + g.server.openLan(Packets.PORT) + "   " + String.join("  ", LanHost.addresses());
                g.session.say("Mundo aberto na rede local. " + lan, 0xf2c14e);
            } catch (IOException e) {
                lan = "Não abriu: " + e.getMessage();
            }
            if (u.button(host ? "Salvar e sair" : "Desconectar", x + 20, b + 108, bw, 22)) {
                g.leave();
                return;
            }
            if (lan != null) {
                float tw = Math.max(200, u.width(lan, 9) + 24);
                u.plate(u.w / 2 - tw / 2, y + h + 8, tw, 18, 4, 0xe010211c);
                u.text(lan, u.w / 2, y + h + 12, 9, Ui.IPE, 1);
            }
        }
    }

    public static final class Death extends Screen {
        private double since = -1;

        @Override
        public double dim() { return .55; }

        @Override
        public void back() { g.open(new Pause()); }

        @Override
        public void draw(Ui u) {
            if (since < 0) since = u.time;
            double k = Math.min(1, (u.time - since) * 1.2);
            u.title("Você tombou", u.w / 2, u.h * .3f, 30, Ui.alpha(0xffffb090, k), 1);
            u.text(g.session.deathCause, u.w / 2, u.h * .3f + 42, 11, Ui.alpha(Ui.PAPEL, k), 1);
            u.text("A mata guarda o que você deixou no chão.", u.w / 2, u.h * .3f + 60, 9, Ui.alpha(Ui.CINZA, k), 1);
            boolean ready = u.time - since > .8;
            if (u.button("Renascer", u.w / 2 - 85, u.h * .62f, 170, 24, ready, false)) g.session.conn.send(new Packets.RespawnReq());
            if (u.button("Sair para o menu", u.w / 2 - 85, u.h * .62f + 30, 170, 20, ready, false)) g.leave();
        }
    }

    public static final class Talk extends Screen {
        /** Altura da linha de escrever, acima das barras de vida e fome. */
        static final float UP = 68;
        private final StringBuilder text;
        private static final List<String> SENT = new ArrayList<>();
        private int back = -1;
        private boolean first = true;

        public Talk(String start) { text = new StringBuilder(start); }

        @Override
        public double dim() { return 0; }

        @Override
        public void draw(Ui u) {
            if (first) {
                u.edit("chat");
                first = false;
            }
            int d = (g.in.codeHit(GLFW.GLFW_KEY_UP) ? 1 : 0) - (g.in.codeHit(GLFW.GLFW_KEY_DOWN) ? 1 : 0);
            if (d != 0 && !SENT.isEmpty()) {
                back = Math.max(0, Math.min(SENT.size() - 1, back + d));
                text.setLength(0);
                text.append(SENT.get(SENT.size() - 1 - back));
                u.edit("chat");
            }
            if (u.field("chat", text, "Escreva e aperte Enter", 200, 6, u.h - UP, Math.min(360, u.w - 110), 17) || u.button("Enviar", Math.min(372, u.w - 98), u.h - UP, 60, 17)) {
                String t = text.toString().trim();
                if (!t.isEmpty()) {
                    g.session.conn.send(new Packets.Say(t));
                    SENT.add(t);
                }
                g.close();
            }
        }
    }

    /** Partes comuns de telas com inventario. */
    private abstract static class Slots extends Screen {
        static final float Z = 21;
        static final String[] GHOST = {"i_elmo_couro", "i_peitoral_couro", "i_calca_couro", "i_bota_couro"};

        @Override
        public boolean container() { return true; }

        @Override
        public void closed() { if (g.session != null) g.session.conn.send(new Packets.CloseScreen()); }

        boolean shift() { return g.in.code(GLFW.GLFW_KEY_LEFT_SHIFT) || g.in.code(GLFW.GLFW_KEY_RIGHT_SHIFT); }

        void click(int area, int slot, int hit) {
            if (hit == 0) return;
            boolean quick = shift() || g.in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_Y));
            g.session.conn.send(new Packets.Click(area, slot, hit - 1, quick));
            g.sounds.ui("item");
        }

        int cell(Ui u, int area, int slot, ItemStack s, float x, float y, boolean sel, String ghost) {
            int k = u.slot(s, x, y, Z, sel, ghost);
            // teclas 1 a 9 levam direto para a barra; Y no controle move rapido
            if (k == 0 && s != null && u.hover(x, y, Z, Z) && g.in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_Y))) k = 1;
            click(area, slot, k);
            return k;
        }

        void bag(Ui u, float x, float y) {
            Session s = g.session;
            for (int i = 0; i < 27; i++) cell(u, 0, 9 + i, s.inv.slots[9 + i], x + i % 9 * (Z + 1), y + i / 9 * (Z + 1), false, null);
            for (int i = 0; i < 9; i++) cell(u, 0, i, s.inv.slots[i], x + i * (Z + 1), y + 3 * (Z + 1) + 4, i == s.inv.selected, null);
        }

        void cursor(Ui u, float x, float y, float w, float h) {
            Session s = g.session;
            if (s.cursor == null) return;
            if (u.clicked && (u.mx < x || u.my < y || u.mx > x + w || u.my > y + h)) {
                s.conn.send(new Packets.Throw(true));
                u.clicked = false;
            }
            u.stack(s.cursor, u.mx - Z / 2, u.my - Z / 2, Z);
        }
    }

    /** Mochila, equipamento e fabricacao; com bau aberto, os dois inventarios. */
    public static final class Bag extends Slots {
        private final int kind;
        private int cat = -1, scroll, pick = -1;
        private final StringBuilder find = new StringBuilder();
        private boolean only;

        /** kind: tipo de tela do servidor, ou -1 para a mochila. */
        public Bag(int kind) { this.kind = kind; }

        @Override
        public void draw(Ui u) {
            Session s = g.session;
            if (kind == Packets.SCR_BAU) {
                chest(u, s);
                return;
            }
            boolean all = s.creative() && kind < 0;
            float left = 9 * (Z + 1) + 22, right = 196, w = left + right + 8, h = 242, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, left, h);
            u.header("Mochila", x, y + 11, left);
            float sx = x + 11, sy = y + 32;
            for (int i = 0; i < 4; i++) cell(u, 0, Inventory.ARMOR + i, s.inv.slots[Inventory.ARMOR + i], sx + i * (Z + 3), sy, false, GHOST[i]);
            cell(u, 0, Inventory.OFFHAND, s.inv.slots[Inventory.OFFHAND], sx + 4 * (Z + 3) + 8, sy, false, "i_escudo");
            Packets.Stats st = s.stats;
            float tx = sx + 5 * (Z + 3) + 18;
            u.text("Nível " + st.level(), tx, sy - 3, 9.5f, 0xffa8f070, 0);
            u.text("Defesa " + st.armor(), tx, sy + 8, 8, Ui.PAPEL, 0);
            u.text("Vida " + (int) Math.ceil(st.hp()) + "/" + (int) st.maxHp(), tx, sy + 17, 8, Ui.PAPEL, 0);
            if (kind < 0 && u.button("Aparência", x + left - 85, y + h - 47, 74, 16)) {
                g.open(new Dresser(this));
                return;
            }
            u.text("Cabeça, peito, pernas, pés e mão esquerda", sx, sy + 26, 7.5f, Ui.CINZA, 0);
            bag(u, sx, sy + 44);
            u.text(g.in.usingPad ? "A pega   X metade   Y move rápido   B fecha" : "Clique pega   Direito metade   Shift move rápido", sx, y + h - 24, 7.5f, Ui.CINZA, 0);
            float rx = x + left + 8;
            u.panel(rx, y, right, h);
            if (all) catalog(u, s, rx, y, right, h);
            else craft(u, s, rx, y, right, h);
            cursor(u, x, y, w, h);
        }

        private void chest(Ui u, Session s) {
            int rows = Math.max(1, (s.chest.length + 8) / 9);
            float w = 9 * (Z + 1) + 22, h = 64 + (rows + 4) * (Z + 1), x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header(s.title, x, y + 11, w);
            for (int i = 0; i < s.chest.length; i++) cell(u, 1, i, s.chest[i], x + 11 + i % 9 * (Z + 1), y + 30 + i / 9 * (Z + 1), false, null);
            float by = y + 36 + rows * (Z + 1);
            u.text("Mochila", x + 12, by, 8.5f, Ui.IPE, 0);
            bag(u, x + 11, by + 12);
            cursor(u, x, y, w, h);
        }

        private void catalog(Ui u, Session s, float x, float y, float w, float h) {
            u.header("Tudo", x, y + 11, w);
            u.field("busca", find, "Procurar", 20, x + 12, y + 28, w - 24, 16);
            String q = plain(find.toString());
            List<Item> l = new ArrayList<>();
            for (int i = 0; i < Items.count(); i++) {
                Item it = Items.of(i);
                if (it.key.equals("ar") || it.block == Blocks.PORTAL || it.block != null && it.block.fluid() || !plain(it.name).contains(q)) continue;
                l.add(it);
            }
            int cols = (int) ((w - 22) / (Z + 1)), rows = (int) ((h - 70) / (Z + 1)), n = (l.size() + cols - 1) / cols;
            wheel(u, x, y, w, h, n, rows);
            for (int i = 0; i < cols * rows && i + scroll * cols < l.size(); i++) {
                Item it = l.get(i + scroll * cols);
                if (u.slot(new ItemStack(it, 1), x + 11 + i % cols * (Z + 1), y + 49 + i / cols * (Z + 1), Z, false, null) == 1) {
                    s.conn.send(new Packets.CreativeTake(it.id));
                    g.sounds.ui("item");
                }
            }
            u.text(scroll + 1 + "–" + Math.min(n, scroll + rows) + " de " + n + " fileiras", x + w / 2, y + h - 17, 7.5f, Ui.CINZA, 1);
        }

        private void wheel(Ui u, float x, float y, float w, float h, int n, int rows) {
            if (g.in.scroll != 0 && u.hover(x, y, w, h)) scroll -= (int) Math.signum(g.in.scroll);
            if (g.in.codeHit(Action.Code.pad(5))) scroll += rows - 1;
            if (g.in.codeHit(Action.Code.pad(4))) scroll -= rows - 1;
            scroll = Math.max(0, Math.min(scroll, n - rows));
        }

        static String plain(String s) { return java.text.Normalizer.normalize(s, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(java.util.Locale.ROOT); }

        private Block station() { return kind == Packets.SCR_BANCADA ? Blocks.BANCADA : kind == Packets.SCR_FORNALHA ? Blocks.FORNALHA : kind == Packets.SCR_ALTAR ? Blocks.ALTAR : null; }

        private void craft(Ui u, Session s, float x, float y, float w, float h) {
            Block here = station();
            u.header(here == null ? "Fabricar" : here.name, x, y + 11, w);
            u.field("receita", find, "Procurar receita", 20, x + 12, y + 28, w - 84, 16);
            if (u.button("Possíveis", x + w - 68, y + 28, 56, 16, true, only)) {
                only = !only;
                scroll = 0;
            }
            // categorias em icones
            String[] ic = {"picareta_ferro", "espada_ferro", "peitoral_ferro", "tijolo", "lanterna", "batata", "atadura", "barra_ferro", "tocha_ritual"};
            float cw = (w - 24) / 9;
            for (int i = 0; i < 9; i++) {
                boolean o = u.target(x + 12 + i * cw, y + 48, cw - 1, 18);
                u.plate(x + 12 + i * cw, y + 48, cw - 1, 18, 2, cat == i ? Ui.IPE : o ? Ui.FOLHA : 0xff1a332a);
                u.item(Items.get(ic[i]), x + 12 + i * cw + (cw - 15) / 2, y + 50, 14);
                if (o) {
                    u.tip(Recipes.CATEGORIES.get(i));
                    if (u.clicked) {
                        cat = cat == i ? -1 : i;
                        scroll = 0;
                        u.clicked = false;
                    }
                }
            }
            String q = plain(find.toString());
            List<Recipe> l = new ArrayList<>();
            for (Recipe r : Recipes.all()) {
                if (cat >= 0 && !r.category().equals(Recipes.CATEGORIES.get(cat)) || !plain(r.out().item().name).contains(q) || !q.isEmpty() && !s.knows(r)) continue;
                if (here != null && r.station() != here) continue;
                boolean can = r.canCraft(s.inv) && s.stats.level() >= r.level() && (r.station() == null || r.station() == here);
                if (only && !can) continue;
                l.add(r);
            }
            l.sort((a, b) -> Integer.compare(rank(a, s, here) + (s.knows(a) ? 0 : 100), rank(b, s, here) + (s.knows(b) ? 0 : 100)));
            int cols = (int) ((w - 22) / (Z + 1)), rows = 4, n = (l.size() + cols - 1) / cols;
            wheel(u, x, y, w, h, n, rows);
            if (l.isEmpty()) u.text("Nada por aqui.", x + w / 2, y + 100, 9, Ui.CINZA, 1);
            for (int i = 0; i < cols * rows && i + scroll * cols < l.size(); i++) {
                Recipe r = l.get(i + scroll * cols);
                float cx = x + 11 + i % cols * (Z + 1), cy = y + 70 + i / cols * (Z + 1);
                boolean known = s.knows(r);
                if (u.slot(known ? r.out() : null, cx, cy, Z, pick == r.id(), null) == 1) {
                    pick = r.id();
                    g.sounds.ui("passa");
                }
                if (!known) u.text("?", cx + Z / 2, cy + 4, 11, Ui.CINZA, 1);
                if (known && rank(r, s, here) > 0) u.plate(cx + 1, cy + 1, Z - 2, Z - 2, 2, 0x90101a17);
            }
            Recipe r = Recipes.of(pick);
            float dy = y + 162;
            u.rect(x + 12, dy - 2, w - 24, 1, Ui.alpha(Ui.IPE, .4));
            if (here != Blocks.FORNALHA && (r == null || r.grid())) {
                table(u, s, r, here, x + 12, dy + 5, w - 24);
                return;
            }
            if (r != null && !s.knows(r)) {
                u.text("Receita por descobrir", x + 14, dy + 4, 9, Ui.IPE, 0);
                u.paragraph("Ache o material que falta para aprender.", x + 14, dy + 18, 8, Ui.CINZA, w - 28);
                return;
            }
            if (r == null) {
                u.paragraph("Escolha uma receita. Cinza = falta material, nível ou oficina.", x + 14, dy + 4, 8, Ui.CINZA, w - 28);
                return;
            }
            glow(u, x + w - 24, dy + 10);
            u.text(r.out().item().name + (r.out().count() > 1 ? " x" + r.out().count() : ""), x + 13, dy + 1, 9.5f, Ui.IPE, 0);
            float ix = x + 12;
            for (ItemStack in : r.in()) {
                int have = s.inv.count(in.item());
                u.slot(new ItemStack(in.item(), 1), ix, dy + 14, 17, false, null);
                u.text(have + "/" + in.count(), ix + 8.5f, dy + 32, 7, have >= in.count() || s.creative() ? 0xffa8f070 : 0xffff9a80, 1);
                ix += 30;
            }
            boolean near = r.station() == null || r.station() == here, level = s.stats.level() >= r.level() || s.creative();
            String why = !near ? "Use: " + r.station().name : !level ? "Pede nível " + r.level() : null;
            int max = s.creative() ? 64 : r.times(s.inv);
            if (why != null) u.text(why, x + 13, y + h - 20, 8.5f, 0xffffb8a0, 0);
            else {
                float bw = (w - 32) / 2;
                boolean many = shift();
                if (u.button("Fazer", x + 12, y + h - 23, bw, 16, max > 0, false)) make(s, r, 1);
                if (u.button(many ? "Tudo" : "Fazer " + Math.max(1, Math.min(max, 10)), x + 20 + bw, y + h - 23, bw, 16, max > 0, false)) make(s, r, many ? max : Math.min(max, 10));
            }
        }

        /** Grade 3x3: o que esta nela, a sombra da receita escolhida e a peca que sai. */
        private void table(Ui u, Session s, Recipe r, Block here, float x, float y, float w) {
            boolean known = r != null && s.knows(r), empty = s.grid.isEmpty();
            int[] plan = known ? r.plan() : null, need = known ? r.need() : null;
            for (int i = 0; i < 9; i++) {
                float cx = x + i % 3 * (Z + 1), cy = y + i / 3 * (Z + 1);
                cell(u, 2, i, s.grid.slots[i], cx, cy, false, null);
                if (empty && plan != null && plan[i] >= 0) {
                    u.item(r.in()[plan[i]].item(), cx + 4, cy + 4, 13);
                    u.plate(cx + 1, cy + 1, Z - 2, Z - 2, 2, 0xa0101a17);
                    if (need[i] > 1) u.text("" + need[i], cx + Z - 3, cy + 11, 7, Ui.CINZA, 2);
                }
            }
            Recipes.Match m = s.match;
            float ox = x + 3 * (Z + 1) + 12, oy = y + Z + 1;
            u.text("›", ox - 7, oy + 4, 11, m != null && m.enough() ? Ui.IPE : Ui.CINZA, 1);
            if (cell(u, 2, 9, m == null ? null : m.recipe().out(), ox, oy, m != null && m.enough(), null) > 0 && m != null && m.enough()) spark = u.time;
            if (m == null || !m.enough()) u.plate(ox + 1, oy + 1, Z - 2, Z - 2, 2, 0x90101a17);
            glow(u, ox + Z / 2, oy + Z / 2);
            String why = m == null ? empty ? null : "Nada combina" : !m.enough() ? "Falta quantidade" : m.recipe().station() != null && m.recipe().station() != here ? "Use: " + m.recipe().station().name
                : s.stats.level() < m.recipe().level() && !s.creative() ? "Pede nível " + m.recipe().level() : null;
            float bx = ox + Z + 7, bw = x + w - bx;
            String name = why != null ? why : m != null ? m.recipe().out().item().name : r == null ? "Monte ou escolha" : known ? r.out().item().name : "Por descobrir";
            float fit = Math.min(8.5f, 8.5f * bw / Math.max(1, u.width(name, 8.5f)));
            u.text(name, bx, y, fit, why != null ? 0xffffb8a0 : Ui.IPE, 0);
            if (r != null && !known) {
                StringBuilder b = new StringBuilder("Leva: ");
                for (int i = 0; i < r.in().length; i++) b.append(i > 0 ? ", " : "").append(s.met(r.in()[i].item()) ? r.in()[i].item().name : "???");
                u.paragraph(b.toString(), bx, y + 13, 7.5f, Ui.CINZA, bw);
            } else if (r != null) {
                boolean near = r.station() == null || r.station() == here, level = s.stats.level() >= r.level() || s.creative(), can = s.creative() || r.canCraft(s.inv);
                int max = s.creative() ? 64 : r.times(s.inv);
                boolean many = shift();
                if (u.button("Arrumar", bx, y + 13, bw, 15, can, false)) {
                    s.conn.send(new Packets.Arrange(r.id(), many ? 64 : 1));
                    g.sounds.ui("item");
                }
                if (!near || !level) u.text(!near ? r.station().name : "Nível " + r.level(), bx, y + 34, 7.5f, 0xffffb8a0, 0);
                else {
                    if (u.button("Fazer", bx, y + 30, bw, 15, max > 0, false)) make(s, r, 1);
                    if (u.button(many ? "Tudo" : "Fazer " + Math.max(1, Math.min(max, 10)), bx, y + 47, bw, 15, max > 0, false)) make(s, r, many ? max : Math.min(max, 10));
                }
            }
            if (!empty && r == null && u.button("Limpar", bx, y + 47, bw, 15)) s.conn.send(new Packets.Arrange(-1, 0));
        }

        /** Quando saiu a ultima peca, no relogio da interface. */
        private double spark = -9;
        private boolean made;

        /** Peca pronta: anel de luz que abre e fagulhas que sobem e caem. */
        private void glow(Ui u, float x, float y) {
            if (made) spark = u.time;
            made = false;
            double t = (u.time - spark) / .55;
            if (t < 0 || t >= 1) return;
            double a = 1 - t, r = 8 + 13 * Math.sqrt(t);
            for (int i = 0; i < 12; i++) {
                double p = i * Math.PI / 6, q = p + Math.PI / 6;
                float c = (float) Math.cos(p), n = (float) Math.sin(p), d = (float) Math.cos(q), e = (float) Math.sin(q), k = (float) r, j = (float) (r + 2.6 * a);
                u.quad(new float[]{x + c * k, y + n * k, x + c * j, y + n * j, x + d * j, y + e * j, x + d * k, y + e * k}, -1, 0, 0, 0, 0, Ui.alpha(Ui.IPE, a * .8));
                double far = (12 + i * 7 % 11) * (.4 + t), fall = 26 * t * t - 9 * t;
                float z = (float) (3.6 * a + 1);
                u.image("fx_estrela", x + c * (float) far - z / 2, y + n * (float) far + (float) fall - z / 2, z, Ui.alpha(i % 3 == 0 ? 0xffffffff : 0xffffe08a, a));
            }
        }

        private void make(Session s, Recipe r, int n) {
            made = true;
            s.conn.send(new Packets.Craft(r.id(), n));
            g.sounds.ui("fabrica");
        }

        private static int rank(Recipe r, Session s, Block here) {
            if (s.creative()) return 0;
            boolean near = r.station() == null || r.station() == here;
            return near && s.stats.level() >= r.level() && r.canCraft(s.inv) ? 0 : near ? 1 : 2;
        }
    }

    public static final class Forge extends Slots {
        private int pick = -1;
        /** Peca que espera a confirmacao para voltar um nivel. */
        private ItemStack sure;

        @Override
        public void draw(Ui u) {
            Session s = g.session;
            float w = 9 * (Z + 1) + 22, h = 230, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header("Forja", x, y + 11, w);
            ItemStack k = pick < 0 ? null : s.inv.slots[pick];
            if (k == null || k.item().durability == 0) pick = -1;
            if (pick < 0) u.paragraph("Escolha abaixo uma ferramenta, arma ou armadura para aprimorar. Cada nível dá mais dano ou defesa e a deixa nova.", x + 14, y + 34, 8.8f, Ui.PAPEL, w - 28);
            else {
                u.slot(k, x + 14, y + 34, 32, true, null);
                u.text(k.label(), x + 54, y + 34, 10, Ui.IPE, 0);
                ItemStack back = Actions.undoGain(k);
                if (!k.equals(sure)) sure = null;
                float half = back == null ? 0 : 74;
                if (back != null) {
                    boolean fit = Actions.undoFit(k);
                    if (u.button(!fit ? "Muito gasta" : sure != null ? "Confirmar" : "Desfazer", x + w - 14 - half + 4, y + 78, half - 4, 20, fit, false)) {
                        if (sure != null) s.conn.send(new Packets.Upgrade(~pick));
                        sure = sure == null ? k : null;
                    }
                }
                if (sure != null) u.text("Volta a +" + (k.plus() - 1) + " e devolve " + back.count() + " " + back.item().name + ".", x + w / 2, y + 100, 7.5f, 0xffffc07a, 1);
                if (k.plus() >= ItemStack.MAX_PLUS) u.text("Já está no auge.", x + 54, y + 50, 9, 0xffa8f070, 0);
                else {
                    ItemStack c = Actions.upgradeCost(k);
                    int lv = 2 + k.plus() * 2, have = s.inv.count(c.item());
                    u.item(c.item(), x + 54, y + 48, 14);
                    u.text(have + "/" + c.count() + " " + c.item().name, x + 71, y + 50, 8.5f, have >= c.count() ? 0xffa8f070 : 0xffff9a80, 0);
                    u.text("Nível " + lv, x + 54, y + 63, 8.5f, s.stats.level() >= lv ? 0xffa8f070 : 0xffff9a80, 0);
                    if (sure == null) u.text(k.gains(), x + w / 2, y + 100, 7.5f, Ui.PAPEL, 1);
                    if (u.button("Aprimorar para +" + (k.plus() + 1), x + 14, y + 78, w - 28 - half, 20, s.creative() || have >= c.count() && s.stats.level() >= lv, false)) s.conn.send(new Packets.Upgrade(pick));
                }
            }
            for (int i = 0; i < 36; i++) {
                int slot = i < 27 ? 9 + i : i - 27;
                ItemStack t = s.inv.slots[slot];
                if (u.slot(t, x + 11 + i % 9 * (Z + 1), y + 116 + i / 9 * (Z + 1) + (i >= 27 ? 4 : 0), Z, slot == pick, null) == 1 && t != null && t.item().durability > 0) pick = slot;
            }
        }
    }

    public static final class Market extends Slots {
        private static final float SIDE = 142;
        private final Packets.Trades t;

        public Market(Packets.Trades t) { this.t = t; }

        @Override
        public void draw(Ui u) {
            Session s = g.session;
            int n = t.offers().length / 3;
            float w = 270, h = 74 + Math.max(1, n) * 26, x = u.w / 2 - (t.errand() >= 0 ? w + SIDE + 4 : w) / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header(t.name(), x, y + 11, w);
            float ty = u.paragraph("“" + t.line() + "”", x + 16, y + 28, 8.8f, 0xffe8dcc0, w - 32) + 2;
            u.text("Suas moedas: " + s.inv.count(Items.get("moeda")), x + w - 16, y + h - 18, 8.5f, Ui.IPE, 2);
            for (int i = 0; i < n; i++, ty += 26) {
                ItemStack a = t.offers()[i * 3], b = t.offers()[i * 3 + 1], o = t.offers()[i * 3 + 2];
                boolean can = s.inv.count(a.item()) >= a.count() && (b == null || s.inv.count(b.item()) >= b.count());
                u.slot(a, x + 16, ty, 22, false, null);
                if (b != null) u.slot(b, x + 42, ty, 22, false, null);
                u.tri(x + 72, ty + 6, x + 80, ty + 11, x + 72, ty + 16, can ? Ui.IPE : 0xff50605a);
                u.slot(o, x + 88, ty, 22, false, null);
                u.text(o.item().name, x + 115, ty + 6, 8.5f, can ? Ui.PAPEL : Ui.CINZA, 0);
                if (u.button("Trocar", x + w - 62, ty + 2, 48, 18, can, false)) s.conn.send(new Packets.Trade(t.npc(), i));
            }
            if (n == 0) u.text("Hoje só conversa.", x + w / 2, ty + 4, 9, Ui.CINZA, 1);
            if (t.errand() >= 0) errand(u, s, x + w + 4, u.h / 2 - 64);
        }

        /** Pedido do morador, com o botao que cabe agora. */
        private void errand(Ui u, Session s, float x, float y) {
            Errand e = Errand.ALL.get(t.errand());
            boolean mine = s.quests.errand() == t.errand(), busy = s.quests.errand() >= 0 && !mine;
            int have = mine ? s.errandHave() : 0;
            u.panel(x, y, SIDE, 128);
            u.text("ENCOMENDA", x + 12, y + 9, 7, 0xff7fd0c0, 0);
            u.text(e.title(), x + 12, y + 19, 10, Ui.IPE, 0);
            u.paragraph(busy ? "Termine antes a outra encomenda." : e.text(), x + 12, y + 35, 8, Ui.PAPEL, SIDE - 24);
            for (int i = 0; i < e.reward().length; i++) u.stack(e.reward()[i], x + 12 + i * 21, y + 74, 17);
            u.text("+" + e.xp() + " exp.", x + SIDE - 12, y + 79, 8, 0xffa8f070, 2);
            if (!busy && u.button(mine ? "Entregar  " + have + "/" + e.amount() : "Aceitar", x + 12, y + 100, SIDE - 24, 18, !mine || have >= e.amount(), false))
                s.conn.send(new Packets.Favor(t.npc(), mine ? Packets.FAVOR_ENTREGAR : Packets.FAVOR_ACEITAR));
        }
    }

    /** Marco de viagem: para onde ir. */
    public static final class Route extends Slots {
        private static final int ROWS = 8;
        private final Packets.Marks m;
        private final List<Integer> to;
        private int scroll;

        public Route(Packets.Marks m) {
            this.m = m;
            to = Session.others(m);
        }

        @Override
        public void draw(Ui u) {
            Session s = g.session;
            float w = 270, h = 78 + Math.max(1, Math.min(ROWS, to.size())) * 26, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header("Marco de Viagem", x, y + 11, w);
            u.text("Você está em " + m.names()[m.here()], x + w / 2, y + 30, 8.8f, 0xffe8dcc0, 1);
            if (g.in.scroll != 0) scroll -= (int) Math.signum(g.in.scroll);
            if (g.in.codeHit(Action.Code.pad(5))) scroll += ROWS - 1;
            if (g.in.codeHit(Action.Code.pad(4))) scroll -= ROWS - 1;
            scroll = Math.max(0, Math.min(scroll, to.size() - ROWS));
            float ty = y + 46;
            for (int i = scroll; i < Math.min(to.size(), scroll + ROWS); i++, ty += 26) {
                int k = to.get(i);
                u.text(m.names()[k], x + 16, ty + 2, 9.5f, Ui.PAPEL, 0);
                u.text(Session.way(m, k), x + 16, ty + 13, 7.5f, Ui.CINZA, 0);
                if (u.button("Viajar", x + w - 66, ty + 2, 52, 18)) {
                    s.conn.send(new Packets.Travel(k));
                    g.open(null);
                    return;
                }
            }
            if (to.isEmpty()) u.text("Toque em outro marco para poder viajar entre eles.", x + w / 2, ty + 6, 8.5f, Ui.CINZA, 1);
            u.text(to.size() > ROWS ? scroll + 1 + "–" + (scroll + ROWS) + " de " + to.size() + "  ·  cada viagem gasta fome e sede" : "Cada viagem gasta um pouco de fome e sede.", x + w / 2, y + h - 18, 7.5f, Ui.CINZA, 1);
        }
    }

    /** Habilidades, missoes e conquistas. */
    public static final class Journal extends Screen {
        private int tab;
        private final Feats.Board board = new Feats.Board();

        public Journal() {}

        public Journal(int tab) { this.tab = tab; }

        @Override
        public boolean container() { return true; }

        @Override
        public void draw(Ui u) {
            Session s = g.session;
            float w = Math.min(tab == 2 ? 460 : 430, u.w - 20), h = tab == 2 ? Math.min(334, u.h - 16) : 270, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header("Diário", x, y + 11, w);
            String[] tabs = {"Habilidades", "Missões", "Conquistas"};
            float tw = (w - 36) / 3;
            for (int i = 0; i < 3; i++) if (u.button(tabs[i], x + 14 + i * (tw + 4), y + 29, tw, 18, true, tab == i)) tab = i;
            float t = y + 56;
            if (tab == 0) {
                u.text("Nível " + s.stats.level() + "   Experiência " + s.stats.xp() + "/" + s.stats.xpNext(), x + 16, t, 9, 0xffa8f070, 0);
                u.text(s.stats.points() + (s.stats.points() == 1 ? " ponto livre" : " pontos livres"), x + w - 16, t, 9, Ui.IPE, 2);
                Skill[] k = Skill.values();
                for (int i = 0; i < k.length; i++) {
                    float ry = t + 17 + i * 30;
                    int v = s.skill(k[i]);
                    u.plate(x + 14, ry, w - 28, 27, 4, 0xff14281f);
                    u.item(Items.get(k[i].icon), x + 18, ry + 3, 21);
                    u.text(k[i].nome, x + 45, ry + 3, 10, Ui.PAPEL, 0);
                    u.text(k[i].desc, x + 45, ry + 15, 8, Ui.CINZA, 0);
                    for (int p = 0; p < Skill.MAX; p++) u.plate(x + w - 146 + p * 9, ry + 5, 7, 7, 1.6f, p < v ? Ui.IPE : 0xff2c4d40);
                    if (u.button("+", x + w - 48, ry + 4, 26, 19, s.stats.points() > 0 && v < Skill.MAX, false)) {
                        s.conn.send(new Packets.SkillUp(i));
                        g.sounds.ui("nivel");
                    }
                }
            } else if (tab == 1) {
                int at = s.quests.index(), rows = s.quests.errand() >= 0 ? 5 : 6, from = Math.max(0, Math.min(at - 2, Quest.MAIN.size() - rows));
                for (int i = from; i < Math.min(Quest.MAIN.size(), from + rows); i++) {
                    Quest q = Quest.MAIN.get(i);
                    float ry = t + (i - from) * 32;
                    boolean now = i == at, done = i < at;
                    u.plate(x + 14, ry, w - 28, 29, 4, now ? 0xff2a4630 : 0xff14281f);
                    if (now) u.rect(x + 14, ry + 4, 2, 21, Ui.IPE);
                    if (i <= at) u.item(Items.get(q.icon()), x + 19, ry + 4, 21);
                    u.text(i > at ? "???" : q.title(), x + 46, ry + 3, 10, now ? Ui.IPE : done ? 0xffa8f070 : Ui.CINZA, 0);
                    u.text(i > at ? "Conclua a missão atual para descobrir." : q.text(), x + 46, ry + 16, 8, Ui.PAPEL, 0);
                    if (done) u.text("Feita", x + w - 22, ry + 3, 8.5f, 0xffa8f070, 2);
                    else if (now) {
                        u.text(Math.min(s.quests.progress(), q.amount()) + "/" + q.amount(), x + w - 60, ry + 3, 8.5f, Ui.PAPEL, 2);
                        for (int r = 0; r < q.reward().length; r++) u.stack(q.reward()[r], x + w - 40 - r * 20, ry + 2, 18);
                    }
                }
                if (rows == 5) {
                    Errand e = Errand.ALL.get(s.quests.errand());
                    float ry = t + 5 * 32;
                    u.plate(x + 14, ry, w - 28, 29, 4, 0xff17383a);
                    u.rect(x + 14, ry + 4, 2, 21, 0xff7fd0c0);
                    if (e.item() != null) u.item(e.item(), x + 19, ry + 4, 21);
                    u.text("Encomenda: " + e.title() + "  " + s.errandHave() + "/" + e.amount(), x + 46, ry + 3, 10, 0xff9fe0d0, 0);
                    u.text(e.giver().nome + ": " + e.text(), x + 46, ry + 16, 7.5f, Ui.PAPEL, 0);
                    if (u.button("Desistir", x + w - 76, ry + 2, 54, 15, true, false)) s.conn.send(new Packets.Favor(0, Packets.FAVOR_DESISTIR));
                } else if (at >= Quest.MAIN.size()) u.text("Todas as missões principais foram cumpridas.", x + w / 2, y + h - 24, 9, Ui.IPE, 1);
            } else {
                // a lista ja mostra o que o cartao diria
                g.session.toasts.removeIf(q -> q.kind() == 5);
                board.draw(g, u, x + 14, t - 4, w - 28, h - 62);
            }
        }
    }
}
