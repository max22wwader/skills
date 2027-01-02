package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.audio.AudioEngine;
import br.vortex.client.audio.Sounds;
import br.vortex.client.engine.Gpu;
import br.vortex.client.engine.Window;
import br.vortex.client.input.Action;
import br.vortex.client.input.Input;
import br.vortex.client.input.ScriptInput;
import br.vortex.server.GameMode;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import br.vortex.world.Blocks;
import java.awt.image.BufferedImage;
import java.nio.file.Path;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;
import java.util.function.Supplier;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;

/** Base: o jogo inteiro em uma janela, com servidor interno e som de verdade. Precisa de tela (ou Xvfb). */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
abstract class Stage {
    static final int W = 480, H = 270;
    Path home;
    Window w;
    Game g;
    Input in;
    final ScriptInput script = new ScriptInput();
    ServerPlayer p;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        Assumptions.assumeTrue(!System.getProperty("os.name").equals("Linux") || System.getenv("DISPLAY") != null || System.getenv("WAYLAND_DISPLAY") != null, "sem tela: rode com xvfb-run");
        home = d;
        // as classes rodam em paralelo na mesma tela: uma janela que toma o foco pausaria o jogo da outra
        org.lwjgl.glfw.GLFW.glfwInit();
        org.lwjgl.glfw.GLFW.glfwWindowHint(org.lwjgl.glfw.GLFW.GLFW_FOCUSED, org.lwjgl.glfw.GLFW.GLFW_FALSE);
        w = new Window("teste", W, H, true);
        in = new Input(script);
        Settings s = new Settings(d).load(in);
        s.name = "Ana";
        s.vsync = false;
        s.quality.preset(0);
        s.quality.view = 3;
        AutoCloseable a = AudioEngine.open();
        g = a instanceof AudioEngine e ? new Game(d, w, in, s, e, e, e) : new Game(d, w, in, s, Sounds.SILENCE, (x, y) -> { }, a);
        ServerConfig c = new ServerConfig();
        c.name = "Teste";
        c.seed = 42;
        c.difficulty = 0;
        g.play(g.worlds.create(c));
        until(900, () -> g.session != null && g.session.spawned && g.screen == null, "entrar no mundo");
        p = g.server.player("Ana");
    }

    @AfterAll
    void end() {
        if (g != null) g.shutdown();
        if (w != null) w.close();
    }

    /** Um quadro vale um tick: 50 ms de jogo. */
    void frames(int n) throws Exception {
        for (int i = 0; i < n; i++) {
            long t = System.nanoTime();
            g.frame(.05, t);
            w.swap();
            long left = 50 - (System.nanoTime() - t) / 1_000_000;
            if (left > 0) Thread.sleep(left);
        }
    }

    void until(int max, BooleanSupplier c, String what) throws Exception {
        var last = g.screen;
        int since = 0;
        for (int i = 0; i < max; i++) {
            if (c.getAsBoolean()) return;
            frames(1);
            if (g.screen != last) {
                last = g.screen;
                since = i;
            }
        }
        fail("nao aconteceu: " + what + " (tela " + g.screen + " desde o quadro " + since + ")");
    }

    <T> T on(Supplier<T> s) throws Exception {
        CompletableFuture<T> f = new CompletableFuture<>();
        g.server.run(() -> {
            try {
                f.complete(s.get());
            } catch (Throwable t) {
                f.completeExceptionally(t);
            }
        });
        return f.get(20, TimeUnit.SECONDS);
    }

    @BeforeEach
    void arena() throws Exception {
        for (Action a : Action.values()) for (int c : in.binds.get(a)) in.set(c, false);
        java.util.Arrays.fill(in.axes, 0);
        if (g.screen != null) g.open(null);
        frames(2);
        double[] at = on(() -> {
            if (!p.alive()) return null;
            int x = 8, z = 8;
            p.world.requireAround(x, z, 1);
            for (int dx = -9; dx <= 9; dx++) for (int dz = -9; dz <= 9; dz++) for (int y = 99; y < 107; y++) p.world.set(x + dx, y, z + dz, y == 99 || Math.max(Math.abs(dx), Math.abs(dz)) == 9 ? Blocks.PEDRA : Blocks.AR);
            p.mode = GameMode.SOBREVIVENCIA;
            p.food = p.water = 20;
            p.hp = p.maxHp;
            p.stamina = p.maxStamina();
            java.util.Arrays.fill(p.inv.slots, null);
            p.inv.selected = 0;
            p.invDirty = true;
            p.teleport(p.world, x + .5, 100, z + .5);
            g.server.time = 6000;
            return new double[]{x + .5, 100, z + .5};
        });
        until(200, () -> Math.abs(g.session.me.x - at[0]) < .01 && Math.abs(g.session.me.y - at[1]) < .1 && Math.abs(g.session.me.z - at[2]) < .01, "chegar na arena");
        g.session.me.yaw = g.session.me.pitch = 0;
        until(100, () -> g.session.inv.isEmpty(), "inventario vazio");
        frames(3);
    }

    @AfterEach
    void clean() { if (g != null) assertEquals(0, Gpu.error(), "erro de OpenGL"); }

    void hold(int code, int n) throws Exception {
        script.then(i -> i.set(code, true));
        frames(n);
        script.then(i -> i.set(code, false));
        frames(1);
    }

    void tap(int code) throws Exception { hold(code, 1); }

    BufferedImage shot() throws Exception {
        Path f = home.resolve("f.png");
        Gpu.screenshot(W, H, f);
        return ImageIO.read(f.toFile());
    }

    /** Fracao de pixels visivelmente diferentes. */
    static double diff(BufferedImage a, BufferedImage b) {
        int n = 0;
        for (int y = 0; y < a.getHeight(); y++) for (int x = 0; x < a.getWidth(); x++) {
            int p = a.getRGB(x, y), q = b.getRGB(x, y);
            if (Math.abs((p >> 16 & 255) - (q >> 16 & 255)) + Math.abs((p >> 8 & 255) - (q >> 8 & 255)) + Math.abs((p & 255) - (q & 255)) > 24) n++;
        }
        return n / (double) (a.getWidth() * a.getHeight());
    }

    static double light(BufferedImage a) {
        double s = 0;
        for (int y = 0; y < H * 2 / 3; y++) for (int x = 0; x < W * 2 / 3; x++) {
            int p = a.getRGB(x, y);
            s += (p >> 16 & 255) * .3 + (p >> 8 & 255) * .6 + (p & 255) * .1;
        }
        return s / (W * 2 / 3 * H * 2 / 3);
    }
}
