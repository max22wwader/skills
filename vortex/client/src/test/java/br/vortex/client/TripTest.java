package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.world.ClientWorld;
import br.vortex.net.Packets;
import br.vortex.util.MathX;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import java.lang.reflect.Field;
import java.util.ArrayDeque;
import java.util.Random;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Viagens, travessias, quedas e mudancas de visao ao acaso: o terreno desenhado e o mesmo de um refeito do zero. */
class TripTest extends Stage {
    private final ArrayDeque<String> log = new ArrayDeque<>();

    private static Object get(Object o, String n) throws Exception {
        for (Class<?> k = o.getClass(); k != null; k = k.getSuperclass()) for (Field f : k.getDeclaredFields()) if (f.getName().equals(n)) {
            f.setAccessible(true);
            return f.get(o);
        }
        throw new AssertionError(n);
    }

    private br.vortex.client.render.Sections sections() throws Exception { return (br.vortex.client.render.Sections) get(get(get(g, "scene"), "renderer"), "sections"); }

    private boolean all() {
        ClientWorld w = g.session.world;
        int cx = MathX.floor(g.session.me.x) >> 4, cz = MathX.floor(g.session.me.z) >> 4, v = g.settings.quality.view;
        for (int x = -v; x <= v; x++) for (int z = -v; z <= v; z++) if (x * x + z * z <= (v + .5) * (v + .5) && w.chunk(cx + x, cz + z) == null) return false;
        return true;
    }

    /** Espera o terreno chegar e as malhas assentarem. */
    private void settle(String when) throws Exception {
        int calm = 0;
        for (int i = 0; i < 500 && calm < 4; i++) {
            frames(1);
            boolean busy = false;
            if (g.session == null || !g.session.spawned || !all() || (int) get(sections(), "inFlight") > 0) busy = true;
            // quem esta na beira espera os vizinhos, que nao vem: isso nao conta
            else for (long k : g.session.world.dirty.keySet()) busy |= g.session.world.ready(MathX.keyX(k), MathX.keyZ(k));
            calm = busy ? 0 : calm + 1;
        }
        if (calm < 4) fail(when + ": o terreno nao assentou; " + log + "; visao " + g.settings.quality.view + ", chegou " + all() + ", montando " + get(sections(), "inFlight") + ", sujas " + g.session.world.dirty.size() + ", chunks " + g.session.world.chunks().size()
            + ", em " + g.session.me.x + "," + g.session.me.y + "," + g.session.me.z + ", servidor " + on(() -> p.world.dim + " " + p.x + "," + p.y + "," + p.z) + ", tela " + g.screen);
    }

    private void say(String t) {
        log.add(t);
        if (log.size() > 10) log.poll();
        g.session.conn.send(new Packets.Say(t));
    }

    private void act(Random r) throws Exception {
        int x = MathX.floor(g.session.me.x), z = MathX.floor(g.session.me.z);
        switch (r.nextInt(10)) {
            case 0, 1, 2 -> say("/dimensao");
            case 3, 4 -> say("/tp " + (x + r.nextInt(160) - 80) + " 100 " + (z + r.nextInt(160) - 80));
            case 5 -> say("/tp " + (r.nextInt(8000) - 4000) + " 100 " + (r.nextInt(8000) - 4000));
            case 6 -> {
                g.settings.quality.view = 3 + r.nextInt(3);
                g.applyVideo();
                log.add("visao " + g.settings.quality.view);
            }
            case 7, 8 -> {
                log.add("mexe");
                long seed = r.nextLong();
                on(() -> {
                    Random q = new Random(seed);
                    int bx = MathX.floor(p.x), bz = MathX.floor(p.z);
                    for (int i = 0; i < 200; i++) {
                        int ax = bx + q.nextInt(60) - 30, az = bz + q.nextInt(60) - 30;
                        if (!p.world.loaded(ax, az)) continue;
                        // perto da superficie, e metade na borda de um chunk
                        if (q.nextBoolean()) ax = ax & ~15 | (q.nextBoolean() ? 15 : 0);
                        int ay = Math.max(2, p.world.ground(ax, az) + q.nextInt(6) - 4);
                        p.world.set(ax, ay, az, q.nextBoolean() ? Blocks.PEDRA : q.nextBoolean() ? Blocks.TOCHA : Blocks.AR);
                    }
                    return 0;
                });
            }
            default -> {
                log.add("cai");
                on(() -> {
                    p.mode = br.vortex.server.GameMode.SOBREVIVENCIA;
                    p.invuln = 0;
                    return p.hurt(br.vortex.combat.DamageType.VAZIO, 1e6f, null, 0);
                });
                frames(r.nextInt(12) + 2);
                g.session.conn.send(new Packets.RespawnReq());
                until(200, () -> !g.session.dead, "renascer");
                g.open(null);
                on(() -> p.mode = br.vortex.server.GameMode.CRIATIVO);
            }
        }
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(longs = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10})
    void t02_terrenoDesenhadoIgualAoRefeito(long seed) throws Exception {
        Random r = new Random(seed);
        on(() -> {
            p.op = true;
            p.mode = br.vortex.server.GameMode.CRIATIVO;
            return 0;
        });
        log.clear();
        g.settings.quality.view = 3;
        g.applyVideo();
        for (int n = 0; n < ROUNDS; n++) {
            for (int i = 1 + r.nextInt(3); i > 0; i--) {
                act(r);
                // as vezes a proxima viagem sai antes de o terreno da anterior chegar
                frames(r.nextInt(8));
            }
            settle("rodada " + n);
            int[] seen = {0};
            String bad = br.vortex.client.render.MeshCheck.wrong(sections(), seen);
            assertNull(bad, "rodada " + n + " depois de " + log);
            assertTrue(seen[0] > 20, "so " + seen[0] + " colunas");
        }
        on(() -> {
            if (p.world.dim == 1) p.teleport(g.server.world(0), 8.5, 100, 8.5);
            return 0;
        });
        frames(5);
    }

    private static final int ROUNDS = 3;
}
