package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.input.Action;
import br.vortex.client.ui.*;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Random;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 102: cliques e teclas ao acaso em todas as telas; o jogo nao pode parar com erro. */
class MonkeyTest extends Stage {
    private static final int STEPS = 220;

    private Screen pick(Random r) {
        return switch (r.nextInt(17)) {
            case 0 -> new Play.Pause();
            case 1 -> new Play.Bag(-1);
            case 2 -> new Play.Bag(Packets.SCR_BANCADA);
            case 3 -> new Play.Bag(Packets.SCR_FORNALHA);
            case 4 -> new Play.Bag(Packets.SCR_ALTAR);
            case 5 -> new Play.Forge();
            case 6 -> new Play.Journal(r.nextInt(3));
            case 7 -> new MapScreen();
            case 8 -> new Play.Talk(r.nextBoolean() ? "" : "/");
            case 9, 10 -> new Menus.Options(new Play.Pause());
            case 11 -> new LayoutEditor(new Play.Pause());
            case 12 -> new Dresser(new Play.Pause());
            case 13 -> new Play.Death();
            case 14 -> new Menus.Credits();
            case 15 -> new Play.Bag(Packets.SCR_BAU);
            default -> null;
        };
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(longs = {2, 5, 9})
    void t102_cliquesSorteadosNaoParamOJogo(long seed) throws Exception {
        Random r = new Random(seed * 7919);
        Deque<String> log = new ArrayDeque<>();
        int w = this.w.width(), h = this.w.height();
        try {
            for (int i = 0; i < STEPS; i++) {
                if (g.session == null && g.screen instanceof Menus.Main && r.nextInt(6) == 0) {
                    if (g.worlds.list().isEmpty()) g.worlds.create(new br.vortex.server.ServerConfig());
                    log.add("jogar");
                    g.play(g.worlds.list().get(0).dir());
                }
                if (g.session != null && g.session.spawned && g.server != null && r.nextInt(8) == 0) {
                    p = g.server.player("Ana");
                    long k = r.nextLong();
                    if (p != null) on(() -> {
                        Random q = new Random(k);
                        p.mode = GameMode.of(q.nextInt(4));
                        p.hp = q.nextInt(12) == 0 ? .5f : p.maxHp;
                        for (int j = 0; j < 12; j++) {
                            Item it = Items.of(q.nextInt(Items.count()));
                            p.inv.slots[q.nextInt(p.inv.slots.length)] = q.nextInt(4) == 0 || it.key.equals("ar") ? null : new ItemStack(it, 1 + q.nextInt(it.maxStack));
                        }
                        p.invDirty = true;
                        return null;
                    });
                }
                if (g.session != null && g.session.spawned && r.nextInt(10) == 0) {
                    Screen s = pick(r);
                    log.add("abre " + (s == null ? "jogo" : s.getClass().getSimpleName()));
                    g.open(s);
                    step();
                }
                int what = r.nextInt(12);
                float x = r.nextFloat() * w, y = r.nextFloat() * h;
                String now = g.screen == null ? "jogo" : g.screen.getClass().getSimpleName();
                var at = g.ui.targets();
                if (g.screen != null && !at.isEmpty() && r.nextInt(4) > 0) {
                    float[] t = at.get(r.nextInt(at.size()));
                    x = t[0] * g.ui.scale;
                    y = t[1] * g.ui.scale;
                }
                if (what < 8) {
                    log.add(now + " clique " + (int) x + "," + (int) y);
                    script.click(x, y);
                } else if (what == 8) {
                    int c = 32 + r.nextInt(60);
                    log.add(now + " tecla " + c);
                    script.then(n -> n.set(c, true));
                    script.then(n -> n.set(c, false));
                } else if (what == 9) {
                    int c = 256 + r.nextInt(14);
                    log.add(now + " tecla " + c);
                    script.then(n -> n.set(c, true));
                    script.then(n -> n.set(c, false));
                } else if (what == 10) {
                    double d = r.nextInt(7) - 3;
                    log.add(now + " roda " + d);
                    script.then(n -> n.scroll = d);
                } else {
                    int c = Action.Code.pad(r.nextInt(15));
                    log.add(now + " botao " + c);
                    script.then(n -> n.set(c, true));
                    script.then(n -> n.set(c, false));
                }
                while (log.size() > 14) log.poll();
                for (int f = 0; f < 3; f++) step();
                g.quit = false;
                if (!(g.screen instanceof Menus.Options) && (g.settings.quality.preset != 0 || g.settings.quality.view != 3)) {
                    g.settings.quality.preset(0).view = 3;
                    g.applyVideo();
                }
                if (this.w.isFullscreen()) this.w.fullscreen(g.settings.fullscreen = false);
            }
        } catch (Throwable t) {
            throw new AssertionError("depois de " + log, t);
        }
        // volta ao mundo para a proxima semente
        for (Action a : Action.values()) for (int c : in.binds.get(a)) in.set(c, false);
        in.reset();
        g.settings.name = "Ana";
        g.settings.gui = 0;
        g.leave();
        if (g.worlds.list().isEmpty()) g.worlds.create(new br.vortex.server.ServerConfig());
        g.play(g.worlds.list().get(0).dir());
        until(900, () -> g.session != null && g.session.spawned && g.screen == null, "voltar ao mundo");
        p = g.server.player("Ana");
        // o que foi jogado no chao voltaria para a mochila
        on(() -> {
            for (var e : p.world.entities()) if (e != p) e.removed = true;
            return null;
        });
    }

    private void step() throws Exception {
        g.frame(.05, System.nanoTime());
        w.swap();
        Thread.sleep(4);
    }
}
