package br.vortex.client;

import br.vortex.client.audio.Sounds;
import br.vortex.client.engine.Gpu;
import br.vortex.client.engine.Window;
import br.vortex.client.input.Action;
import br.vortex.client.input.Input;
import br.vortex.client.render.Showcase;
import br.vortex.client.render.Renderer;
import br.vortex.client.render.Scene;
import br.vortex.client.render.Textures;
import br.vortex.client.map.Minimap;
import br.vortex.client.ui.MapScreen;
import br.vortex.client.ui.Hud;
import br.vortex.client.ui.Menus;
import br.vortex.client.ui.Play;
import br.vortex.client.ui.Screen;
import br.vortex.client.ui.Ui;
import br.vortex.client.world.Cine;
import br.vortex.client.world.Ambience;
import br.vortex.client.world.Session;
import br.vortex.client.world.Wardrobe;
import br.vortex.net.Connection;
import br.vortex.net.Packets;
import br.vortex.net.TcpConnection;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.util.MathX;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Look;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.CompletableFuture;

/** Liga janela, entrada, sessao, desenho e telas. Um quadro por chamada de frame(). */
public final class Game {
    public static final String VERSION = "0.25.40";
    private static final double STEP = 1 / 20.0;

    public final Path home;
    public final Window window;
    public final Input in;
    public final Settings settings;
    public final Worlds worlds;
    public final Copies copies;
    public final Textures textures;
    public final Renderer renderer;
    public final Scene scene;
    public final Ui ui;
    public final Hud hud;
    public final Sounds sounds;
    private final AutoCloseable audio;
    private final Mixer mixer;

    /** O audio recebe a cena a cada quadro para posicionar ouvinte e escolher musica. */
    public interface Mixer {
        void frame(Game g, double dt);
    }

    public Session session;
    public volatile GameServer server;
    public Ambience ambience = new Ambience();
    public Screen screen;
    private Panorama panorama;
    private double acc;
    private long last = System.nanoTime();
    public double fps = 60, frameMs;
    public boolean quit, hideHud, debug;
    /** Texto curto no meio-baixo da tela. */
    public String notice = "";
    public double noticeTime;

    /** Mapa da partida atual. */
    public Minimap mini;
    /** Pasta do mapa: junto do mundo local, ou por endereco. */
    private Path mapDir;

    // reconexao
    private String host;
    private int port;
    private int tries;
    private double retryIn;
    private CompletableFuture<Connection> dialing;
    private CompletableFuture<GameServer> booting;
    /** Mundo cuja abertura foi cancelada, ainda fechando: a proxima abertura espera por ele. */
    private CompletableFuture<?> closing = CompletableFuture.completedFuture(null);
    public String status = "";

    public Game(Path home, Window w, Input in, Settings s, Sounds sounds, Mixer mixer, AutoCloseable audio) {
        this.home = home;
        window = w;
        this.in = in;
        settings = s;
        this.sounds = sounds;
        this.mixer = mixer;
        this.audio = audio;
        worlds = new Worlds(home);
        copies = new Copies(home, worlds);
        textures = new Textures();
        renderer = new Renderer(textures, s.quality);
        scene = new Scene(renderer);
        showcase = new Showcase(scene);
        wardrobe = wardrobe();
        kept = wardrobe.version;
        ui = new Ui(textures, renderer.texArray, in);
        ui.sounds = sounds;
        hud = new Hud(this);
        w.vsync(s.vsync);
        open(new Menus.Main());
    }

    public boolean online() { return session != null && server == null; }

    // ---- telas

    public void open(Screen s) {
        if (screen != null && s != screen) screen.closed();
        screen = s == null ? null : s.in(this);
        ui.edit("");
        if (s != null) in.warp(window.width() / 2.0, window.height() * .45);
    }

    /** Volta ao jogo, ou ao menu se nao ha partida. */
    public void close() {
        if (session != null) open(null);
        else open(new Menus.Main());
    }

    public void notice(String s) {
        notice = s;
        noticeTime = 3.5;
    }

    // ---- partidas

    /** Aparencias e conquistas deste computador, em aparencias.txt ao lado das opcoes. */
    public final Wardrobe wardrobe;
    public final Showcase showcase;
    private int kept;
    private Look worn;
    private Packets.Feats seen;

    private Path wardrobeFile() { return home.resolve("aparencias.txt"); }

    private Wardrobe wardrobe() {
        try {
            return Wardrobe.parse(Files.exists(wardrobeFile()) ? Files.readString(wardrobeFile()) : null);
        } catch (IOException e) {
            System.err.println("As aparências não puderam ser lidas: " + e.getMessage());
            return new Wardrobe();
        }
    }

    /** Grava o que mudou, veste o boneco no mundo aberto e recolhe conquistas novas. */
    private void dress() {
        Session s = session;
        if (s != null && s.spawned) {
            if (s.feats != seen) {
                seen = s.feats;
                for (Achievement a : Achievement.values()) if (s.when(a) != 0) wardrobe.earn(a);
            }
            if (!wardrobe.look().equals(worn)) s.dress(worn = wardrobe.look());
        }
        if (kept == wardrobe.version) return;
        kept = wardrobe.version;
        try {
            br.vortex.save.SaveStore.replace(wardrobeFile(), wardrobe.text().getBytes(java.nio.charset.StandardCharsets.UTF_8));
        } catch (IOException e) {
            System.err.println("As aparências não foram guardadas: " + e.getMessage());
        }
    }

    public String playerName() { return settings.name.matches("[\\p{L}\\p{N}_-]{2,16}") ? settings.name : "Viajante"; }

    private int wanted() { return settings.quality.view + 1; }

    /** O aviso soa conforme a raridade da conquista, e quem cochila acorda com o som da tarde. */
    private Sounds fanfare() {
        return new Sounds() {
            @Override
            public void play(String key, double x, double y, double z, double volume, double pitch) { sounds.play(key, x, y, z, volume, pitch); }

            @Override
            public void ui(String key) { sounds.ui(Wardrobe.chime(session, key)); }
        };
    }

    private void enter(Connection c) {
        wardrobe.greet(playerName());
        worn = null;
        seen = null;
        session = new Session(c, fanfare(), playerName(), settings.identity, wanted());
        session.particles.amount = settings.quality.particles;
        session.autoJump = settings.autoJump;
        session.physics = settings.physics;
        unmap();
        mini = new Minimap(mapDir, textures);
        ambience = new Ambience();
        scene.forget();
        scene.camera = 0;
        if (panorama != null) panorama.stop();
        panorama = null;
    }

    public void play(Path dir) {
        mapDir = br.vortex.save.SaveStore.at(dir, "mapa-" + playerName().toLowerCase(java.util.Locale.ROOT));
        status = "Abrindo o mundo…";
        open(new Menus.Wait());
        booting = closing.thenApplyAsync(x -> {
            try {
                ServerConfig c = ServerConfig.load(dir);
                GameServer s = new GameServer(c, dir);
                s.start();
                return s;
            } catch (IOException e) {
                throw new java.io.UncheckedIOException(e);
            }
        });
    }

    public void join(String host, int port) {
        this.host = host;
        this.port = port;
        mapDir = home.resolve("mapas").resolve(host.toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9.-]", "_").replace("..", "_") + "_" + port);
        tries = 0;
        status = "Chamando " + host + "…";
        open(new Menus.Wait());
        dial();
    }

    private void dial() {
        String h = host;
        int p = port;
        dialing = CompletableFuture.supplyAsync(() -> {
            try {
                return TcpConnection.connect(h, p);
            } catch (IOException e) {
                throw new java.io.UncheckedIOException(e);
            }
        });
    }

    /** Endereco "ip", "ip:porta" ou "[ipv6]:porta". */
    public static Object[] address(String s) {
        s = s.trim();
        int port = Packets.PORT, k = s.lastIndexOf(':');
        if (s.startsWith("[") && s.contains("]")) {
            String r = s.substring(s.indexOf(']') + 1);
            s = s.substring(1, s.indexOf(']'));
            if (r.startsWith(":")) port = Integer.parseInt(r.substring(1));
        } else if (k >= 0 && s.indexOf(':') == k) {
            port = Integer.parseInt(s.substring(k + 1));
            s = s.substring(0, k);
        }
        if (s.isEmpty() || port < 1 || port > 65535) throw new NumberFormatException("endereço inválido");
        return new Object[]{s, port};
    }

    /** Guarda o mapa e solta a textura dele. */
    private void unmap() {
        if (mini == null) return;
        ui.canvas(0);
        mini.close();
        mini = null;
    }

    public void leave() {
        // a tela guarda o que tem enquanto a partida ainda existe
        open(null);
        if (dialing != null) dialing.thenAccept(c -> c.close("Desistência."));
        dialing = null;
        tries = 0;
        retryIn = 0;
        host = null;
        if (session != null) session.conn.close("Saída do jogador.");
        session = null;
        unmap();
        CompletableFuture<GameServer> b = booting;
        booting = null;
        if (b != null) closing = b.handle((s, e) -> {
            if (s != null) s.stop();
            return null;
        });
        if (server != null) server.stop();
        server = null;
        scene.forget();
        open(new Menus.Main());
    }

    private void fail(String title, String why) {
        String h = host;
        int p = port;
        leave();
        open(new Menus.Problem(title, why, h == null ? null : () -> join(h, p)));
    }

    private static String cause(Throwable t) {
        while (t.getCause() != null) t = t.getCause();
        String m = t.getMessage();
        if (t instanceof java.net.ConnectException) return "Ninguém atendeu nesse endereço. Confira se o anfitrião abriu o mundo para a LAN.";
        if (t instanceof java.net.SocketTimeoutException) return "O endereço não respondeu a tempo. Confira o IP e o firewall do anfitrião.";
        if (t instanceof java.net.UnknownHostException) return "Endereço desconhecido: " + m;
        return m == null ? t.getClass().getSimpleName() : m;
    }

    private void progress(double dt) {
        if (booting != null && booting.isDone()) {
            CompletableFuture<GameServer> b = booting;
            booting = null;
            try {
                server = b.join();
                Connection[] c = Connection.pair();
                server.connect(c[1]);
                enter(c[0]);
                status = "Entrando…";
            } catch (java.util.concurrent.CompletionException e) {
                fail("O mundo não abriu", cause(e));
            }
        }
        if (dialing != null && dialing.isDone()) {
            CompletableFuture<Connection> d = dialing;
            dialing = null;
            try {
                enter(d.join());
                status = "Entrando…";
            } catch (java.util.concurrent.CompletionException e) {
                if (tries > 0 && tries < 6) retryIn = tries * 1.5;
                else fail("Sem conexão", cause(e));
            }
        }
        if (retryIn > 0 && (retryIn -= dt) <= 0) {
            tries++;
            status = "Reconectando… tentativa " + tries + " de 6";
            dial();
        }
        if (session == null) return;
        if (session.kick != null) fail(session.spawned ? "A partida terminou" : "O anfitrião recusou", session.kick);
        else if (!session.open()) {
            String why = session.conn.reason();
            boolean played = session.spawned;
            if (online() && played) {
                // queda no meio do jogo: a chave local devolve o mesmo personagem
                open(null);
                session = null;
                tries = 1;
                retryIn = .5;
                status = "A conexão caiu. Reconectando…";
                open(new Menus.Wait());
            } else fail("A partida terminou", why == null ? "Conexão encerrada." : why);
        } else if (session.spawned && screen instanceof Menus.Wait) {
            tries = 0;
            open(null);
        }
    }

    // ---- quadro

    public void run() {
        while (!quit && !window.closing()) {
            frame();
            window.swap();
            limit();
        }
    }

    private long nextFrame = System.nanoTime();

    private void limit() {
        int cap = window.minimized() ? 10 : settings.vsync && session == null ? 60 : settings.fps;
        nextFrame += 1_000_000_000L / cap;
        long wait = nextFrame - System.nanoTime();
        if (wait < -200_000_000L) nextFrame = System.nanoTime();
        else if (wait > 0) java.util.concurrent.locks.LockSupport.parkNanos(wait);
    }

    public void frame() {
        long now = System.nanoTime();
        frame(Math.min(.25, (now - last) / 1e9), now);
    }

    /** dt em segundos; separado para que os testes controlem o tempo. */
    public void frame(double dt, long now) {
        last = now;
        fps += (1 / Math.max(1e-4, dt) - fps) * .05;
        long t0 = System.nanoTime();
        Gpu.newFrame();
        in.update();
        global();
        progress(dt);
        Session s = session;
        boolean playing = s != null && s.spawned && screen == null;
        in.capture(playing && !s.dead);
        if (s != null) {
            s.receive(4);
            route(s);
            if (playing && !s.dead) controls(s, dt);
            boolean pause = server != null && screen != null && screen.pauses() && !server.lanOpen();
            if (server != null) server.paused = pause;
            acc = Math.min(acc + dt, STEP * 5);
            while (acc >= STEP) {
                acc -= STEP;
                if (pause) continue;
                Session.Controls c = playing && !s.dead ? pending : new Session.Controls();
                s.tick(c);
                if (s.spawned) ambience.tick(s);
                pending.attackHit = pending.useHit = pending.pick = false;
                // um aperto rapido entre dois ticks nao pode se perder
                if (!in.held(Action.ATACAR)) pending.attack = false;
                if (!in.held(Action.USAR)) pending.use = false;
                if (!in.held(Action.PULAR)) pending.jump = false;
            }
            if (pause) acc = 0;
            mini.update(s, settings, dt, !hideHud);
        }
        int w = window.width(), h = window.height();
        if (s != null && s.spawned) scene.render(s, settings, screen != null && screen.pauses() && server != null && !server.lanOpen() ? 1 : acc / STEP, dt, w, h);
        else {
            if (panorama == null) panorama = Menus.scenery(settings.quality.view);
            panorama.update(dt);
            scene.panorama(panorama, dt, w, h);
        }
        mixer.frame(this, dt);
        dress();
        noticeTime -= dt;
        ui.begin(w, h, settings.gui, dt, !in.captured());
        if (s != null && s.spawned && !hideHud && !s.cine.holds()) hud.draw(ui, dt);
        if (s != null) {
            double bars = s.cine.bars(0) * ui.h * .1, dark = s.cine.dark(0);
            if (dark > 0) ui.rect(0, 0, ui.w, ui.h, Ui.alpha(0xff050308, dark));
            if (bars > 0) {
                ui.rect(0, 0, ui.w, (float) bars, 0xff050308);
                ui.rect(0, (float) (ui.h - bars), ui.w, (float) bars, 0xff050308);
            }
        }
        if (screen != null && s != null && s.spawned) hud.press(ui);
        if (screen != null) {
            if (screen.dim() > 0) ui.gradient(0, 0, ui.w, ui.h, Ui.alpha(Ui.PRETO, screen.dim() * .8), Ui.alpha(Ui.PRETO, screen.dim() * 1.15));
            screen.draw(ui);
            // o botao da tela pode ter encerrado a partida
            if (s != null && s == session && s.spawned && !hideHud && !s.cine.holds()) hud.over(ui);
        }
        ui.end();
        frameMs += ((System.nanoTime() - t0) / 1e6 - frameMs) * .05;
    }

    private final Session.Controls pending = new Session.Controls();

    private void global() {
        if (in.pressed(Action.TELA_CHEIA)) {
            settings.fullscreen = !settings.fullscreen;
            window.fullscreen(settings.fullscreen);
        }
        if (in.pressed(Action.FOTO)) photo();
        boolean esc = in.pressed(Action.PAUSA) || screen != null && in.codeHit(Action.Code.pad(1));
        if (session != null && screen == null && session.cine.holds()) {
            // cena: clique, pulo ou pausa adianta a queda ou levanta da rede
            if (esc || in.pressed(Action.ATACAR) || in.pressed(Action.PULAR)) {
                if (session.cine.kind == Cine.Kind.MORTE) session.cine.skip();
                else if (session.cine.kind == Cine.Kind.SONO) session.conn.send(new Packets.CloseScreen());
            }
            esc = false;
        }
        if (in.padLost) {
            in.padLost = false;
            notice("Controle desconectado");
            if (session != null && screen == null) open(new Play.Pause());
        }
        if (screen instanceof Menus.Options o && o.waiting()) return;
        if (esc) {
            if (screen != null) {
                in.consumeAll();
                screen.back();
            } else if (session != null && session.spawned) {
                in.consumeAll();
                open(new Play.Pause());
            }
        } else if (screen != null && screen.container() && in.pressed(Action.INVENTARIO) && !ui.typing()) {
            in.consumeAll();
            screen.back();
        }
        if (session != null && session.spawned && !session.dead && screen == null && !window.minimized() && !window.focused()) open(new Play.Pause());
    }

    public void photo() {
        Path f = home.resolve("fotos").resolve("vortex-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss-SSS")) + ".png");
        try {
            Gpu.screenshot(window.width(), window.height(), f);
            notice("Foto salva em " + f);
        } catch (IOException e) {
            notice("A foto não foi salva: " + e.getMessage());
        }
    }

    /** Telas que o servidor manda abrir. */
    private void route(Session s) {
        if (s.dead && !(screen instanceof Play.Death)) {
            if (s.cine.over() && !(screen instanceof Play.Pause) && !(screen instanceof Play.Talk)) open(new Play.Death());
        } else if (!s.dead && screen instanceof Play.Death) open(null);
        if (s.open != null && !s.dead) {
            int k = s.open.kind();
            open(k == Packets.SCR_FORJA ? new Play.Forge() : new Play.Bag(k));
            s.open = null;
        }
        if (s.marks != null && !s.dead) {
            open(new Play.Route(s.marks));
            s.marks = null;
        }
        if (s.trades != null && !s.dead) {
            open(new Play.Market(s.trades));
            s.trades = null;
        }
    }

    private void controls(Session s, double dt) {
        double[] l = in.look(dt), m = in.move();
        double zoom = s.charge > 0 ? 1 - s.charge * .3 : 1;
        s.me.yaw = MathX.wrap((float) (s.me.yaw + l[0] * zoom));
        s.me.pitch = (float) MathX.clamp(s.me.pitch + l[1] * zoom, -89.9, 89.9);
        Session.Controls c = pending;
        c.side = m[0];
        c.ahead = m[1];
        c.jump |= in.held(Action.PULAR) || in.pressed(Action.PULAR);
        c.sneak = in.held(Action.AGACHAR);
        if (in.held(Action.CORRER)) c.run = true;
        // no controle, correr trava enquanto o analogico estiver a frente
        else if (!in.usingPad || m[1] < .4) c.run = false;
        c.attack |= in.held(Action.ATACAR) || in.pressed(Action.ATACAR);
        c.use |= in.held(Action.USAR) || in.pressed(Action.USAR);
        c.attackHit |= in.pressed(Action.ATACAR);
        c.useHit |= in.pressed(Action.USAR);
        c.pick |= in.pressed(Action.COPIAR);
        for (int i = 0; i < 9; i++) if (in.pressed(Action.values()[Action.SLOT1.ordinal() + i])) s.select(i);
        if (in.scroll != 0) s.select(s.inv.selected - (int) Math.signum(in.scroll));
        if (in.pressed(Action.ANTERIOR)) s.select(s.inv.selected - 1);
        if (in.pressed(Action.PROXIMO)) s.select(s.inv.selected + 1);
        if (in.pressed(Action.SOLTAR)) s.conn.send(new Packets.Throw(in.code(org.lwjgl.glfw.GLFW.GLFW_KEY_LEFT_CONTROL)));
        if (in.pressed(Action.TROCAR_MAO)) s.conn.send(new Packets.SwapHands());
        if (in.pressed(Action.CAMERA)) scene.camera = (scene.camera + 1) % 3;
        if (in.pressed(Action.ESCONDER)) hideHud = !hideHud;
        if (in.pressed(Action.DEPURACAO)) debug = !debug;
        scene.hideHand = hideHud;
        if (in.pressed(Action.INVENTARIO)) open(new Play.Bag(-1));
        else if (in.pressed(Action.HABILIDADES)) open(new Play.Journal(hud.feat() ? 2 : 0));
        else if (in.pressed(Action.MAPA)) open(new MapScreen());
        else if (in.pressed(Action.CHAT)) open(new Play.Talk(""));
        else if (in.pressed(Action.COMANDO)) open(new Play.Talk("/"));
        if (screen != null) in.consumeAll();
    }

    /** Aplica mudancas de video feitas nas opcoes. */
    public void applyVideo() {
        renderer.apply(settings.quality);
        window.vsync(settings.vsync);
        if (window.isFullscreen() != settings.fullscreen) window.fullscreen(settings.fullscreen);
        settings.apply(in);
        if (session != null) {
            session.particles.amount = settings.quality.particles;
            session.autoJump = settings.autoJump;
            session.physics = settings.physics;
            session.conn.send(new Packets.View(wanted()));
        } else if (panorama != null) {
            panorama.stop();
            panorama = null;
        }
        settings.save(in);
    }

    /** Encerra tudo, salvando o mundo. */
    public void shutdown() {
        try {
            if (screen != null) screen.closed();
        } catch (RuntimeException e) {
            // depois de um erro de desenho, salvar o mundo vem antes
            System.err.println("A tela não fechou direito: " + e);
        }
        screen = null;
        settings.save(in);
        if (panorama != null) panorama.stop();
        if (session != null) session.conn.close("Saída do jogador.");
        unmap();
        if (booting != null) leave();
        closing.join();
        if (server != null) server.stop();
        dress();
        showcase.close();
        renderer.close();
        try {
            audio.close();
        } catch (Exception e) {
            System.err.println("Falha ao encerrar o áudio: " + e.getMessage());
        }
    }
}
