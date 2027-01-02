package br.vortex.client.ui;

import br.vortex.client.Game;
import br.vortex.client.Panorama;
import br.vortex.client.Settings;
import br.vortex.client.Worlds;
import br.vortex.client.input.Action;
import br.vortex.client.render.Quality;
import br.vortex.client.world.LanFinder;
import br.vortex.server.GameMode;
import br.vortex.server.ServerConfig;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.CompletableFuture;

/** Telas fora da partida. */
public final class Menus {
    private Menus() {}

    public static final class Main extends Screen {
        private final StringBuilder name = new StringBuilder();
        private boolean loaded;

        @Override
        public double dim() { return 0; }

        @Override
        public void back() {}

        @Override
        public void draw(Ui u) {
            if (!loaded) {
                name.append(g.settings.name);
                loaded = true;
            }
            // faixa lateral escura, a paisagem fica livre a direita
            u.fade(0, 0, u.w * .6f, u.h, 0xd007120f, 0x0007120f);
            float x = 34, y = u.h * .13f;
            logo(u, x, y, 44);
            u.text("Um mundo brasileiro feito de blocos", x + 2, y + 58, 9.5f, 0xffd8dccc, 0);
            y = u.h * .42f;
            boolean ok = valid(name.toString());
            u.text("Seu nome", x, y - 12, 8.5f, Ui.IPE, 0);
            u.field("nome", name, "2 a 16 letras ou números", 16, x, y, 170, 18);
            if (ok) g.settings.name = name.toString();
            y += 27;
            if (u.button("Jogar", x, y, 170, 24, ok, false)) go(new Saves());
            if (u.button("Jogar em rede (LAN)", x, y + 29, 170, 22, ok, false)) go(new Network());
            if (u.button("Opções", x, y + 56, 82, 20)) g.open(new Options(this));
            if (u.button("Créditos", x + 88, y + 56, 82, 20)) g.open(new Credits());
            if (u.button("Personagem", x, y + 80, 82, 20)) go(new Dresser(this));
            if (u.button("Conquistas", x + 88, y + 80, 82, 20)) go(new Feats());
            if (u.button("Sair", x, y + 105, 170, 18)) g.quit = true;
            if (!ok && !name.isEmpty()) u.text("Use letras, números, _ ou -, sem espaços.", x + 178, u.h * .42f + 4, 8, 0xffffb8a0, 0);
            u.text("Versão " + Game.VERSION, u.w - 8, u.h - 14, 8, 0xc0f4ead2, 2);
        }

        private void go(Screen s) {
            g.settings.save(g.in);
            g.open(s);
        }
    }

    static boolean valid(String s) { return s.matches("[\\p{L}\\p{N}_-]{2,16}"); }

    /** Letreiro com relevo de talho e um redemoinho no lugar do O. */
    static void logo(Ui u, float x, float y, float size) {
        String[] k = {"V", "O", "RTEX"};
        float cx = x;
        for (int i = 0; i < 3; i++) {
            float w = u.titleWidth(k[i], size);
            for (int d = 4; d > 0; d--) if (i != 1) u.title(k[i], cx + d * .8f, y + d * .9f, size, d > 2 ? 0xff3a1a12 : Ui.BARRO, 0);
            if (i == 1) swirl(u, cx + w / 2, y + size * .47f, size * .4f);
            else u.title(k[i], cx, y, size, Ui.IPE, 0);
            cx += w;
        }
    }

    static void swirl(Ui u, float cx, float cy, float r) {
        for (int arm = 0; arm < 3; arm++) {
            float px = 0, py = 0, pw = 0;
            for (int i = 0; i <= 26; i++) {
                double t = i / 26.0, a = arm * Math.PI * 2 / 3 + t * 5.2 - u.time * .9, q = r * (.12 + .88 * t);
                float x = cx + (float) (Math.cos(a) * q), y = cy + (float) (Math.sin(a) * q), w = (float) (r * .22 * Math.sin(Math.PI * Math.min(1, t * .8 + .15)));
                if (i > 0) {
                    float dx = x - px, dy = y - py, d = (float) Math.hypot(dx, dy) + 1e-4f, nx = -dy / d, ny = dx / d;
                    u.quad(new float[]{px + nx * pw, py + ny * pw, x + nx * w, y + ny * w, x - nx * w, y - ny * w, px - nx * pw, py - ny * pw}, -1, 0, 0, 0, 0, arm == 0 ? Ui.IPE : arm == 1 ? 0xff6fe8c8 : 0xffa07aff);
                }
                px = x;
                py = y;
                pw = w;
            }
        }
    }

    public static final class Saves extends Screen {
        private List<Worlds.Entry> list;
        private int sel, scroll;
        private boolean sure;

        @Override
        public void draw(Ui u) {
            if (list == null) list = g.worlds.list();
            float w = Math.min(430, u.w - 30), h = Math.min(290, u.h - 24), x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header("Seus mundos", x, y + 12, w);
            float ly = y + 34, row = 36;
            int show = (int) ((h - 104) / row);
            work();
            for (Path f : g.in.files) receive(f);
            if (g.in.scroll != 0) scroll -= (int) Math.signum(g.in.scroll);
            if (g.in.usingPad) scroll = Math.max(sel - show + 1, Math.min(scroll, sel));
            scroll = Math.max(0, Math.min(scroll, list.size() - show));
            if (list.isEmpty()) u.text("Nenhum mundo ainda. Crie o primeiro!", u.w / 2, y + h / 2 - 20, 10, Ui.PAPEL, 1);
            for (int i = scroll; i < Math.min(list.size(), scroll + show); i++, ly += row) {
                Worlds.Entry e = list.get(i);
                boolean o = u.target(x + 14, ly, w - 28, row - 4);
                u.plate(x + 14, ly, w - 28, row - 4, 4, i == sel ? Ui.IPE : o ? Ui.FOLHA : Ui.MATA);
                u.plate(x + 15, ly + 1, w - 30, row - 6, 3.6f, i == sel ? 0xff2c4a30 : 0xff14281f);
                u.text(e.config() == null ? e.dir().getFileName().toString() : e.config().name, x + 24, ly + 4, 11, Ui.PAPEL, 0);
                String d = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").format(Instant.ofEpochMilli(e.modified()).atZone(ZoneId.systemDefault()));
                u.text(e.config() == null ? "Com problema: " + e.problem() : e.config().mode.nome + "   " + DIFF[e.config().difficulty] + "   " + d, x + 24, ly + 18, 8, e.config() == null ? 0xffffb8a0 : Ui.CINZA, 0);
                if (o && u.clicked) {
                    if (sel == i && e.config() != null && u.time - lastClick < .4) g.play(e.dir());
                    lastClick = u.time;
                    sel = i;
                    sure = false;
                    u.clicked = false;
                }
            }
            boolean has = sel < list.size() && list.get(sel).config() != null;
            float by = y + h - 32, bw = (w - 40) / 4;
            if (u.button(job == null ? "Guardar cópia" : "Aguarde…", x + 14, by - 24, (w - 32) / 2, 20, has && job == null, false)) {
                Path d = list.get(sel).dir();
                job = CompletableFuture.supplyAsync(() -> {
                    try {
                        return "Cópia guardada em " + g.copies.export(d);
                    } catch (IOException e) {
                        throw new java.io.UncheckedIOException(e);
                    }
                });
            }
            if (u.button("Abrir cópia", x + 18 + (w - 32) / 2, by - 24, (w - 32) / 2, 20, job == null, false)) g.open(new Receive());
            if (u.button("Jogar", x + 14, by, bw, 20, has, false)) g.play(list.get(sel).dir());
            if (u.button("Novo mundo", x + 18 + bw, by, bw, 20)) g.open(new Create());
            if (u.button(sure ? "Confirmar?" : "Excluir", x + 22 + bw * 2, by, bw, 20, sel < list.size(), sure)) {
                if (sure) try {
                    g.worlds.discard(list.get(sel).dir());
                    list = null;
                    sel = 0;
                    g.notice("Mundo movido para a lixeira do jogo");
                } catch (IOException e) {
                    g.open(new Problem("Não foi possível excluir", e.getMessage(), null));
                }
                sure = !sure;
            }
            if (u.button("Voltar", x + 26 + bw * 3, by, bw, 20)) back();
        }

        private double lastClick;
        /** Copia sendo guardada ou aberta; termina com o que dizer. */
        private CompletableFuture<String> job;

        public boolean idle() { return job == null; }

        void receive(Path f) {
            if (job != null) return;
            String player = g.playerName();
            job = CompletableFuture.supplyAsync(() -> {
                try {
                    g.copies.bring(f, player);
                    return "Mundo trazido da cópia";
                } catch (IOException e) {
                    throw new java.io.UncheckedIOException(e);
                }
            });
        }

        private void work() {
            if (job == null || !job.isDone()) return;
            CompletableFuture<String> j = job;
            job = null;
            list = g.worlds.list();
            try {
                g.notice(j.join());
            } catch (java.util.concurrent.CompletionException e) {
                Throwable t = e.getCause() instanceof java.io.UncheckedIOException io ? io.getCause() : e.getCause();
                g.open(new Problem("A cópia não foi concluída", t.getMessage(), null));
            }
        }
    }

    /** Copias achadas neste computador, para trazer como mundo novo. */
    public static final class Receive extends Screen {
        private List<Path> list;
        private int scroll;

        @Override
        public void back() { g.open(new Saves()); }

        private void take(Path f) {
            Saves s = new Saves();
            g.open(s);
            s.receive(f);
        }

        @Override
        public void draw(Ui u) {
            if (list == null) list = g.copies.found();
            float w = Math.min(430, u.w - 30), h = Math.min(290, u.h - 24), x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header("Abrir cópia", x, y + 12, w);
            if (!g.in.files.isEmpty()) {
                take(g.in.files.get(0));
                return;
            }
            float ly = y + 34;
            int show = (int) ((h - 96) / 24);
            if (g.in.scroll != 0) scroll -= (int) Math.signum(g.in.scroll);
            scroll = Math.max(0, Math.min(scroll, list.size() - show));
            for (int i = scroll; i < Math.min(list.size(), scroll + show); i++, ly += 24) {
                String n = list.get(i).getFileName().toString();
                if (u.button(n.length() > 60 ? n.substring(0, 59) + "…" : n, x + 14, ly, w - 28, 20)) {
                    take(list.get(i));
                    return;
                }
            }
            if (list.isEmpty()) u.text("Nenhuma cópia encontrada.", u.w / 2, y + h / 2 - 20, 10, Ui.PAPEL, 1);
            u.text("Arraste o arquivo da cópia para esta janela ou deixe-o na pasta Downloads.", u.w / 2, y + h - 52, 8, Ui.CINZA, 1);
            if (u.button("Voltar", x + 14, y + h - 32, w - 28, 20)) back();
        }
    }

    static final String[] DIFF = {"Pacífico", "Fácil", "Normal", "Difícil"};

    public static final class Create extends Screen {
        private final StringBuilder name = new StringBuilder("Novo Mundo"), seed = new StringBuilder();
        private final ServerConfig c = new ServerConfig();

        @Override
        public void back() { g.open(new Saves()); }

        @Override
        public void draw(Ui u) {
            float w = 380, h = 268, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2, half = (w - 36) / 2;
            u.panel(x, y, w, h);
            u.header("Novo mundo", x, y + 12, w);
            u.text("Nome", x + 15, y + 33, 8.5f, Ui.IPE, 0);
            u.field("mundo", name, "Nome do mundo", 32, x + 14, y + 44, half, 18);
            u.text("Semente", x + 23 + half, y + 33, 8.5f, Ui.IPE, 0);
            u.field("semente", seed, "vazio = sorteada", 32, x + 22 + half, y + 44, half, 18);
            String[] about = {"Colha, construa e sobreviva às noites.", "Tudo à mão, sem perigo. Voa com dois pulos.", "Sem quebrar blocos: só explorar, lutar e cumprir missões.", "Só observar, atravessando tudo."};
            u.text("Modo", x + 15, y + 70, 8.5f, Ui.IPE, 0);
            float bw = (w - 28 - 12) / 4;
            for (int i = 0; i < 4; i++) if (u.button(GameMode.of(i).nome, x + 14 + i * (bw + 4), y + 81, bw, 19, true, c.mode.ordinal() == i)) c.mode = GameMode.of(i);
            u.text(about[c.mode.ordinal()], x + 15, y + 104, 8, Ui.CINZA, 0);
            u.text("Dificuldade", x + 15, y + 119, 8.5f, Ui.IPE, 0);
            for (int i = 0; i < 4; i++) if (u.button(DIFF[i], x + 14 + i * (bw + 4), y + 130, bw, 19, true, c.difficulty == i)) c.difficulty = i;
            c.thirst = u.toggle("Sede", c.thirst, x + 14, y + 157, half, 18);
            c.temperature = u.toggle("Temperatura", c.temperature, x + 22 + half, y + 157, half, 18);
            c.keepInventory = u.toggle("Manter itens ao morrer", c.keepInventory, x + 14, y + 180, half, 18);
            c.pvp = u.toggle("Dano entre jogadores", c.pvp, x + 22 + half, y + 180, half, 18);
            c.friends = u.toggle("Ver amigos no mapa", c.friends, x + 14, y + 203, w - 28, 18);
            if (u.button("Criar e jogar", x + 14, y + h - 34, half, 22, !name.toString().isBlank(), false)) try {
                c.name = name.toString().trim();
                c.seed = Worlds.seed(seed.toString());
                c.viewDistance = 16;
                g.play(g.worlds.create(c));
            } catch (IOException e) {
                g.open(new Problem("O mundo não foi criado", e.getMessage(), null));
            }
            if (u.button("Voltar", x + 22 + half, y + h - 34, half, 22)) back();
        }
    }

    public static final class Network extends Screen {
        private LanFinder finder;
        private final StringBuilder ip = new StringBuilder();
        private String bad = "";

        @Override
        public void closed() { if (finder != null) finder.close(); }

        @Override
        public void draw(Ui u) {
            if (finder == null) {
                finder = new LanFinder();
                ip.append(g.settings.lastHost);
            }
            float w = 380, h = 250, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header("Jogar em rede", x, y + 12, w);
            u.text("Mundos abertos na sua rede", x + 15, y + 34, 8.5f, Ui.IPE, 0);
            List<LanFinder.Found> l = finder.list();
            float ly = y + 46;
            if (l.isEmpty()) {
                u.text(finder.problem() == null ? "Procurando" + ".".repeat(1 + (int) (u.time * 2) % 3) : finder.problem(), x + 18, ly + 8, 9, Ui.CINZA, 0);
                u.paragraph("O anfitrião abre o mundo em Pausa > Abrir para a LAN.", x + 18, ly + 24, 8, Ui.CINZA, w - 40);
            }
            for (int i = 0; i < Math.min(4, l.size()); i++, ly += 25) {
                LanFinder.Found f = l.get(i);
                if (u.button("", x + 14, ly, w - 28, 22, f.players() < f.max(), false)) go(f.host(), f.port());
                u.text(f.name(), x + 22, ly + 5, 10, Ui.PAPEL, 0);
                u.text(f.players() + "/" + f.max() + "   " + f.host() + ":" + f.port(), x + w - 22, ly + 6, 8, Ui.CINZA, 2);
            }
            u.text("Entrar pelo endereço IP", x + 15, y + 158, 8.5f, Ui.IPE, 0);
            boolean enter = u.field("ip", ip, "192.168.0.10  ou  192.168.0.10:27420", 60, x + 14, y + 169, w - 130, 20);
            if (u.button("Entrar", x + w - 110, y + 169, 96, 20, !ip.toString().isBlank(), false) || enter) try {
                Object[] a = Game.address(ip.toString());
                g.settings.lastHost = ip.toString().trim();
                g.settings.save(g.in);
                go((String) a[0], (Integer) a[1]);
                return;
            } catch (NumberFormatException e) {
                bad = "Endereço inválido. Exemplo: 192.168.0.10:27420";
            }
            u.text(bad, x + 16, y + 193, 8, 0xffffb8a0, 0);
            if (u.button("Voltar", x + w / 2 - 60, y + h - 32, 120, 20)) back();
        }

        private void go(String h, int p) { g.join(h, p); }
    }

    public static final class Wait extends Screen {
        private double since = -1;
        private static final String[] TIPS = {"Agachado, use uma oferenda no Altar de Rezas: arruda, café, essência do breu ou pó de lume viram bênção, uma por dia.", "Segure uma lanterna, lamparina ou tocha: a luz acompanha a sua mão.", "Agache com o machado para derrubar a árvore inteira.", "O Totem do Bebê de Batata acorda quando você cairia.",
            "Alimente dois bichos da mesma espécie para ver a cria nascer.", "Onças caçam mais longe ao entardecer. Tocha na mão, fogueira acesa e berrante afastam.", "O Redemoinho leva ao Submundo do Braseiro. Leve água e Frescor.", "Escudo erguido segura golpes de frente, mas gasta fôlego.",
            "Aldeias trocam moedas por mantimentos. O Mascate aparece nas noites de caravana.", "Bicho manso: de mão vazia, toque nele para esperar ou voltar a seguir."};

        @Override
        public double dim() { return .6; }

        @Override
        public void back() { g.leave(); }

        @Override
        public void draw(Ui u) {
            if (since < 0) since = u.time;
            swirl(u, u.w / 2, u.h * .42f, 34);
            u.text(g.status, u.w / 2, u.h * .42f + 50, 11, Ui.PAPEL, 1);
            u.text(TIPS[(int) ((System.identityHashCode(this) >>> 3) + (long) (u.time - since) / 6) % TIPS.length], u.w / 2, u.h - 40, 9, Ui.IPE, 1);
            if (u.button("Cancelar", u.w / 2 - 50, u.h * .42f + 72, 100, 18)) g.leave();
        }
    }

    public static final class Problem extends Screen {
        private final String title, why;
        private final Runnable again;

        public Problem(String title, String why, Runnable again) {
            this.title = title;
            this.why = why == null ? "Erro desconhecido." : why;
            this.again = again;
        }

        @Override
        public String toString() { return title + ": " + why; }

        @Override
        public void draw(Ui u) {
            float w = 320, x = u.w / 2 - w / 2;
            float h = 86 + u.wrap(why, 9.5f, w - 40).size() * 12, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header(title, x, y + 13, w);
            u.paragraph(why, x + 20, y + 38, 9.5f, Ui.PAPEL, w - 40);
            if (again != null && u.button("Tentar de novo", x + 14, y + h - 32, w / 2 - 18, 20)) again.run();
            else if (u.button("Voltar", again == null ? x + w / 2 - 60 : x + w / 2 + 4, y + h - 32, again == null ? 120 : w / 2 - 18, 20)) back();
        }
    }

    public static final class Credits extends Screen {
        @Override
        public void draw(Ui u) {
            float w = 390, h = 250, x = u.w / 2 - w / 2, y = u.h / 2 - h / 2;
            u.panel(x, y, w, h);
            u.header("Créditos", x, y + 12, w);
            String[] l = {"Jogo, código, texturas, modelos, sons e músicas: criação original do projeto VORTEX. Texturas, modelos e áudio são gerados pelo próprio programa.",
                "Fontes: Chakra Petch (Cadson Demak) e Bungee (David Jonathan Ross), licença SIL Open Font.",
                "Bibliotecas: LWJGL (BSD), GLFW (zlib), OpenAL Soft (LGPL), stb (domínio público).",
                "Biomas inspirados na Amazônia, Cerrado, Pantanal, Caatinga, Mata Atlântica, Pampa e litoral. Nomes, lendas e criaturas são ficção, em homenagem à natureza e à cultura popular brasileiras."};
            float ty = y + 36;
            for (String s : l) ty = u.paragraph(s, x + 18, ty, 8.8f, Ui.PAPEL, w - 36) + 6;
            if (u.button("Voltar", x + w / 2 - 60, y + h - 30, 120, 20)) back();
        }
    }

    /** Opcoes em abas; tambem abertas durante o jogo. */
    public static final class Options extends Screen {
        private final Screen from;
        private int tab, scroll;
        private Action waitAction;
        private int waitCol;

        public Options(Screen from) { this.from = from; }

        public boolean waiting() { return waitAction != null; }

        @Override
        public boolean pauses() { return true; }

        @Override
        public void back() { g.open(from); }

        /** Vale tambem quando outra tela toma o lugar desta: cair, perder a conexao. */
        @Override
        public void closed() { g.applyVideo(); }

        @Override
        public void draw(Ui u) {
            Settings s = g.settings;
            Quality q = s.quality;
            float w = Math.min(440, u.w - 20), h = Math.min(312, u.h - 14), x = u.w / 2 - w / 2, y = u.h / 2 - h / 2, half = (w - 36) / 2, r = x + 22 + half;
            u.panel(x, y, w, h);
            u.header("Opções", x, y + 11, w);
            String[] tabs = {"Vídeo", "Áudio", "Controles", "Atalhos", "Jogo"};
            float tw = (w - 28 - 16) / 5;
            for (int i = 0; i < 5; i++) if (u.button(tabs[i], x + 14 + i * (tw + 4), y + 29, tw, 18, true, tab == i)) tab = i;
            float t = y + 54, k = 19.4f;
            if (tab == 0) {
                float bw = (w - 28 - 16) / 5;
                for (int i = 0; i < 5; i++) if (u.button(Quality.NAMES[i], x + 14 + i * (bw + 4), t, bw, 18, i < 4, q.preset == i) && i < 4) q.preset(i);
                t += 23;
                int[] was = {q.view, q.shadow, q.water, q.clouds, q.lights, q.particles, q.scale, q.materials, q.indirect};
                boolean[] wb = {q.bloom, q.rays, q.sway, q.lush, q.fxaa, q.volume, q.blur};
                q.view = u.slider("v1", "Alcance de visão", q.view, 3, 20, 1, q.view * 16 + " blocos", x + 14, t, half, 17);
                int sh = q.shadow == 0 ? 0 : q.shadow <= 1024 ? 1 : q.shadow <= 2048 ? 2 : 3;
                sh = u.slider("v2", "Sombras", sh, 0, 3, 1, new String[]{"Desligadas", "Baixas", "Médias", "Altas"}[sh], r, t, half, 17);
                q.shadow = new int[]{0, 1024, 2048, 4096}[sh];
                q.water = u.slider("v3", "Água", q.water, 0, 2, 1, new String[]{"Simples", "Ondas", "Reflexos"}[q.water], x + 14, t + k, half, 17);
                q.clouds = u.slider("v4", "Nuvens", q.clouds, 0, 2, 1, new String[]{"Sem", "Planas", "Volumosas"}[q.clouds], r, t + k, half, 17);
                q.lights = u.slider("v5", "Luzes móveis", q.lights, 0, 16, 1, q.lights == 0 ? "Desligadas" : "" + q.lights, x + 14, t + 2 * k, half, 17);
                q.particles = u.slider("v6", "Partículas", q.particles, 0, 3, 1, new String[]{"Mínimas", "Poucas", "Normais", "Muitas"}[q.particles], r, t + 2 * k, half, 17);
                q.scale = u.slider("v7", "Resolução interna", q.scale, 50, 150, 5, q.scale + "%", x + 14, t + 3 * k, half, 17);
                s.fps = u.slider("v8", "Limite de quadros", s.fps, 30, 240, 10, s.fps + "", r, t + 3 * k, half, 17);
                s.fov = u.slider("v9", "Campo de visão", s.fov, 50, 110, 1, s.fov + "°", x + 14, t + 4 * k, half, 17);
                s.brightness = u.slider("v10", "Brilho nas sombras", s.brightness, 0, 100, 5, s.brightness + "%", r, t + 4 * k, half, 17);
                q.materials = u.slider("v12", "Materiais", q.materials, 0, 2, 1, new String[]{"Simples", "Com relevo", "Profundos"}[q.materials], x + 14, t + 5 * k, half, 17);
                q.indirect = u.slider("v13", "Luz indireta", q.indirect, 0, 2, 1, new String[]{"Sem", "Normal", "Fina"}[q.indirect], r, t + 5 * k, half, 17);
                int ray = !q.rays ? 0 : q.volume ? 2 : 1;
                ray = u.slider("v14", "Raios de sol", ray, 0, 2, 1, new String[]{"Sem", "Simples", "Volumétricos"}[ray], x + 14, t + 6 * k, half, 17);
                q.rays = ray > 0;
                q.volume = ray > 1;
                q.bloom = u.toggle("Brilho difuso", q.bloom, r, t + 6 * k, half, 17);
                q.sway = u.toggle("Vento nas plantas", q.sway, x + 14, t + 7 * k, half, 17);
                q.lush = u.toggle("Copas cheias", q.lush, r, t + 7 * k, half, 17);
                q.fxaa = u.toggle("Suavizar bordas", q.fxaa, x + 14, t + 8 * k, half, 17);
                q.blur = u.toggle("Desfoque de movimento", q.blur, r, t + 8 * k, half, 17);
                s.fullscreen = u.toggle("Tela cheia", s.fullscreen, x + 14, t + 9 * k, half, 17);
                s.vsync = u.toggle("Sincronia vertical", s.vsync, r, t + 9 * k, half, 17);
                if (!Arrays.equals(was, new int[]{q.view, q.shadow, q.water, q.clouds, q.lights, q.particles, q.scale, q.materials, q.indirect})
                    || !Arrays.equals(wb, new boolean[]{q.bloom, q.rays, q.sway, q.lush, q.fxaa, q.volume, q.blur})) q.preset = 4;
            } else if (tab == 1) {
                s.master = u.slider("a1", "Volume geral", s.master, 0, 100, 5, s.master + "%", x + 14, t, w - 28, 21);
                s.music = u.slider("a2", "Música", s.music, 0, 100, 5, s.music + "%", x + 14, t + 26, w - 28, 21);
                s.effects = u.slider("a3", "Efeitos e criaturas", s.effects, 0, 100, 5, s.effects + "%", x + 14, t + 52, w - 28, 21);
                s.ambient = u.slider("a4", "Ambiente (mata, água, chuva)", s.ambient, 0, 100, 5, s.ambient + "%", x + 14, t + 78, w - 28, 21);
            } else if (tab == 2) {
                s.sensitivity = u.slider("c1", "Sensibilidade do mouse", (int) Math.round(s.sensitivity * 100), 10, 300, 5, Math.round(s.sensitivity * 100) + "%", x + 14, t, w - 28, 21) / 100.0;
                s.padSensitivity = u.slider("c2", "Sensibilidade do controle", (int) Math.round(s.padSensitivity * 100), 10, 300, 5, Math.round(s.padSensitivity * 100) + "%", x + 14, t + 26, w - 28, 21) / 100.0;
                s.deadZone = u.slider("c3", "Zona morta do analógico", (int) Math.round(s.deadZone * 100), 0, 60, 2, Math.round(s.deadZone * 100) + "%", x + 14, t + 52, w - 28, 21) / 100.0;
                s.invertY = u.toggle("Inverter eixo vertical do mouse", s.invertY, x + 14, t + 80, half, 19);
                s.invertX = u.toggle("Inverter eixo horizontal", s.invertX, r, t + 80, half, 19);
                s.padInvertY = u.toggle("Inverter vertical do controle", s.padInvertY, x + 14, t + 103, half, 19);
                s.autoJump = u.toggle("Pulo automático", s.autoJump, r, t + 103, half, 19);
                u.text(g.in.padConnected ? "Controle ligado: " + g.in.padName : "Nenhum controle detectado. Ligue um a qualquer momento.", x + 16, t + 134, 9, g.in.padConnected ? 0xffa8f070 : Ui.CINZA, 0);
                s.apply(g.in);
            } else if (tab == 3) binds(u, x, t, w, y + h - 34 - t);
            else {
                float p = 22;
                s.hints = u.toggle("Dicas e missão", s.hints, x + 14, t, half, 18);
                s.bob = u.toggle("Balanço ao andar", s.bob, r, t, half, 18);
                s.shake = u.toggle("Tremor e clarões", s.shake, x + 14, t + p, half, 18);
                s.subtitles = u.toggle("Legendas dos sons", s.subtitles, r, t + p, half, 18);
                s.gui = u.slider("v11", "Tamanho da interface", s.gui, 0, 6, 1, s.gui == 0 ? "Automático" : "" + s.gui, x + 14, t + 2 * p, w - 28, 18);
                s.mapSize = u.slider("j1", "Tamanho do minimapa", s.mapSize, 0, 2, 1, new String[]{"Pequeno", "Médio", "Grande"}[s.mapSize], x + 14, t + 3 * p, half, 18);
                s.mapZoom = u.slider("j2", "Alcance do minimapa", s.mapZoom, 0, 2, 1, br.vortex.client.map.Minimap.REACH[s.mapZoom] + " blocos", r, t + 3 * p, half, 18);
                s.mapRound = u.toggle("Minimapa redondo", s.mapRound, x + 14, t + 4 * p, half, 18);
                s.mapTurn = u.toggle("Minimapa gira com o olhar", s.mapTurn, r, t + 4 * p, half, 18);
                if (u.button("Organizar a tela: mover, aumentar ou esconder cada parte", x + 14, t + 5 * p + 3, w - 28, 19)) {
                    g.open(new LayoutEditor(from));
                    return;
                }
                s.physics = u.toggle("Física visual: cacos, tombos, itens que rolam, anéis na água", s.physics, x + 14, t + 6 * p + 5, w - 28, 18);
                u.paragraph("Tremor desligado também suaviza os relâmpagos.", x + 16, t + 7 * p + 7, 8, Ui.CINZA, w - 40);
            }
            if (tab == 3 && u.button("Restaurar atalhos", x + 14, y + h - 28, half, 19)) g.in.reset();
            if (u.button("Pronto", r, y + h - 28, half, 19) && waitAction == null) back();
        }

        private void binds(Ui u, float x, float t, float w, float h) {
            Action[] all = Action.values();
            float row = 18, c1 = x + w - 200, c2 = x + w - 105;
            int show = (int) (h / row) - 1;
            u.text("Teclado e mouse", c1 + 43, t, 8, Ui.IPE, 1);
            u.text("Controle", c2 + 43, t, 8, Ui.IPE, 1);
            if (g.in.scroll != 0) scroll -= (int) Math.signum(g.in.scroll) * 2;
            if (g.in.codeHit(Action.Code.pad(5))) scroll += show - 1;
            if (g.in.codeHit(Action.Code.pad(4))) scroll -= show - 1;
            scroll = Math.max(0, Math.min(scroll, all.length - show));
            if (waitAction != null) {
                int c = g.in.anyHit();
                if (c > 0) {
                    boolean pad = c >= Action.Code.PAD;
                    if (c == org.lwjgl.glfw.GLFW.GLFW_KEY_ESCAPE && waitAction != Action.PAUSA) waitAction = null;
                    else if (c == org.lwjgl.glfw.GLFW.GLFW_KEY_DELETE) set(0);
                    else if (pad == (waitCol == 1)) set(c);
                    g.in.consumeAll();
                    u.clicked = false;
                }
            }
            for (int i = scroll; i < Math.min(all.length, scroll + show); i++) {
                float y = t + 12 + (i - scroll) * row;
                Action a = all[i];
                u.text(a.nome, x + 18, y + 3, 9, Ui.PAPEL, 0);
                for (int c = 0; c < 2; c++) {
                    boolean me = waitAction == a && waitCol == c;
                    int code = g.in.binds.get(a)[c];
                    boolean clash = code != 0 && java.util.Arrays.stream(all).anyMatch(o -> o != a && java.util.Arrays.stream(g.in.binds.get(o)).anyMatch(v -> v == code));
                    if (u.button(me ? "aperte…" : (clash ? "! " : "") + Action.Code.name(code), c == 0 ? c1 : c2, y, 86, 15.5f, true, me) && waitAction == null) {
                        waitAction = a;
                        waitCol = c;
                        g.in.consumeAll();
                    }
                }
            }
            u.text(waitAction == null ? "Role para ver mais. \"!\" marca atalho repetido." : "Esc cancela, Delete limpa.", x + 18, t + h - 6, 8, Ui.CINZA, 0);
        }

        private void set(int c) {
            // sem tecla de pausa nao haveria como sair da partida pelo teclado
            if (c != 0 || waitAction != Action.PAUSA || waitCol != 0) g.in.binds.get(waitAction)[waitCol] = c;
            waitAction = null;
        }
    }

    /** Vista escolhida para o menu. */
    public static Panorama scenery(int view) { return new Panorama(20260101L, 0, 78, 0, 40, 2600, Math.min(9, view)); }
}
