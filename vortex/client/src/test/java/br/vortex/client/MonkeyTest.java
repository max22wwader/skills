package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.input.Action;
import br.vortex.client.ui.*;
import br.vortex.entity.EntityType;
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

    private Screen outside(Random r) {
        Menus.Main m = new Menus.Main();
        return switch (r.nextInt(9)) {
            case 0, 1 -> new Menus.Saves();
            case 2 -> new Menus.Create();
            case 3 -> new Menus.Network();
            case 4 -> new Menus.Receive();
            case 5 -> new Menus.Options(m);
            case 6 -> new Dresser(m);
            case 7 -> new Feats();
            default -> m;
        };
    }

    /** Menus fora da partida, com texto digitado nos campos. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(longs = {1, 2})
    void t102_menusSorteadosNaoParamOJogo(long seed) throws Exception {
        Random r = new Random(seed * 104729);
        Deque<String> log = new ArrayDeque<>();
        String chars = "aZ09 _-:.[]çãÉ/\\\"'%😀\u0000\t";
        g.leave();
        try {
            for (int i = 0; i < STEPS; i++) {
                if (g.session != null ? r.nextInt(8) == 0 : r.nextInt(30) == 0) g.leave();
                if (g.session == null && !(g.screen instanceof Menus.Wait) && r.nextInt(8) == 0) g.open(outside(r));
                step();
                float x = r.nextFloat() * W, y = r.nextFloat() * H;
                var at = g.ui.targets();
                if (!at.isEmpty() && r.nextInt(5) > 0) {
                    float[] t = at.get(r.nextInt(at.size()));
                    x = t[0] * g.ui.scale;
                    y = t[1] * g.ui.scale;
                }
                log.add((g.screen == null ? "jogo" : g.screen.getClass().getSimpleName()) + " " + (int) x + "," + (int) y);
                while (log.size() > 14) log.poll();
                script.click(x, y);
                int n = r.nextInt(4), k = r.nextInt(chars.length());
                if (n == 0) script.then(q -> q.typed.append(chars, k, chars.length()));
                else if (n == 1) script.then(q -> q.keys.add(java.util.List.of(257, 259, 261, 262, 263, 268, 269).get(k % 7)));
                for (int f = 0; f < 5; f++) step();
                g.quit = false;
                cheap();
            }
        } catch (Throwable t) {
            throw new AssertionError("depois de " + log, t);
        }
        home();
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
                cheap();
            }
        } catch (Throwable t) {
            throw new AssertionError("depois de " + log, t);
        }
        home();
    }

    /** Volta ao mundo para a proxima semente. */
    private void home() throws Exception {
        g.settings.quality.preset(0).view = 3;
        for (Action a : Action.values()) for (int c : in.binds.get(a)) in.set(c, false);
        in.reset();
        g.settings.name = "Ana";
        g.settings.gui = 0;
        g.leave();
        g.play(g.worlds.create(new br.vortex.server.ServerConfig()));
        until(900, () -> g.session != null && g.session.spawned && g.screen == null, "voltar ao mundo");
        p = g.server.player("Ana");
        // o que foi jogado no chao voltaria para a mochila
        on(() -> {
            for (var e : p.world.entities()) if (e != p) e.removed = true;
            return null;
        });
    }

    /** Jogando ao acaso: anda, minera, usa, luta e troca de lugar, dimensao, hora, clima e companhia. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(longs = {1, 2})
    void t102_partidaSorteadaNaoParaOJogo(long seed) throws Exception {
        Random r = new Random(seed * 15485863);
        Deque<String> log = new ArrayDeque<>();
        Action[] keys = {Action.FRENTE, Action.FRENTE, Action.TRAS, Action.ESQUERDA, Action.DIREITA, Action.PULAR, Action.AGACHAR, Action.CORRER, Action.ATACAR, Action.ATACAR, Action.USAR, Action.USAR, Action.COPIAR,
            Action.SOLTAR, Action.TROCAR_MAO, Action.CAMERA, Action.ESCONDER, Action.DEPURACAO, Action.SLOT1, Action.SLOT2, Action.SLOT3, Action.SLOT4};
        EntityType[] kinds = java.util.Arrays.stream(EntityType.values()).filter(t -> t.living() && t != EntityType.JOGADOR).toArray(EntityType[]::new);
        try {
            for (int i = 0; i < 45; i++) {
                long k = r.nextLong();
                boolean far = r.nextInt(5) == 0;
                log.add(on(() -> {
                    Random q = new Random(k);
                    if (!p.alive()) return "caido";
                    p.mode = GameMode.of(q.nextInt(3) == 0 ? 1 : 0);
                    p.hp = p.maxHp;
                    p.food = p.water = 20;
                    if (far) {
                        var to = g.server.world(q.nextInt(3) == 0 ? 1 : 0);
                        int x = q.nextInt(4000) - 2000, z = q.nextInt(4000) - 2000;
                        to.requireAround(x, z, 1);
                        p.teleport(to, x + .5, to.top(x, z) + 1, z + .5);
                    }
                    g.server.time = q.nextInt(24000);
                    g.server.setWeather(q.nextInt(3));
                    g.server.setEvent(br.vortex.server.WorldEvent.values()[q.nextInt(br.vortex.server.WorldEvent.values().length)]);
                    for (int j = 0; j < 9; j++) p.inv.slots[j] = new ItemStack(Items.of(1 + q.nextInt(Items.count() - 1)), 1);
                    p.inv.slots[br.vortex.item.Inventory.OFFHAND] = new ItemStack(Items.of(1 + q.nextInt(Items.count() - 1)), 1);
                    p.invDirty = true;
                    String s = "";
                    for (int j = 0; j < 4; j++) {
                        EntityType t = kinds[q.nextInt(kinds.length)];
                        var m = new br.vortex.entity.Mob(p.world, t);
                        m.pos(p.x + q.nextInt(9) - 4, p.y + 1, p.z + q.nextInt(9) - 4);
                        p.world.spawn(m);
                        s += " " + t;
                    }
                    return p.mode + " mundo " + p.world.dim + " em " + (int) p.x + "," + (int) p.y + "," + (int) p.z + s;
                }));
                while (log.size() > 8) log.poll();
                if (g.screen != null && !(g.screen instanceof Play.Death)) g.open(null);
                Action[] held = {keys[r.nextInt(keys.length)], keys[r.nextInt(keys.length)], keys[r.nextInt(keys.length)]};
                log.add(java.util.Arrays.toString(held));
                double dx = r.nextInt(80) - 40, dy = r.nextInt(30) - 15;
                for (Action a : held) in.set(in.binds.get(a)[0], true);
                for (int f = 0; f < 22; f++) {
                    script.then(n -> {
                        n.rawDx = dx;
                        n.rawDy = dy;
                    });
                    step();
                }
                for (Action a : held) in.set(in.binds.get(a)[0], false);
                step();
                assertNotNull(g.session, "a partida caiu: " + g.screen);
                if (g.session.dead) {
                    g.session.conn.send(new Packets.RespawnReq());
                    for (int f = 0; f < 60 && g.session.dead; f++) step();
                }
            }
        } catch (Throwable t) {
            throw new AssertionError("depois de " + log, t);
        }
        g.hideHud = g.debug = false;
        g.scene.camera = 0;
        home();
    }

    /** Qualidade alta so custa tempo no desenho por programa; a troca em si ja foi exercida. */
    private void cheap() {
        if (!(g.screen instanceof Menus.Options) && (g.settings.quality.preset != 0 || g.settings.quality.view != 3)) {
            g.settings.quality.preset(0).view = 3;
            g.applyVideo();
        }
        if (w.isFullscreen()) w.fullscreen(g.settings.fullscreen = false);
    }

    private void step() throws Exception {
        g.frame(.05, System.nanoTime());
        w.swap();
        Thread.sleep(4);
    }
}
