package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.gen.Portals;
import br.vortex.item.ItemStack;
import br.vortex.net.Packets;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Quatro pessoas no Braseiro. */
class BraseiroTest {
    private final List<Bot> bots = new ArrayList<>();
    private GameServer s;

    private void open(Path d) throws Exception {
        s = Bot.server(d);
        for (String n : new String[]{"Ana", "Beto", "Caio", "Dora"}) bots.add(Bot.join(s, n));
        for (int i = 1; i < 4; i++) bots.get(i).p.pos(bots.get(0).p.x + i, bots.get(0).p.y, bots.get(0).p.z);
        run(65);
    }

    private void run(int n) {
        for (int i = 0; i < n; i++) {
            s.tick();
            for (Bot b : bots) {
                b.pump();
                if (b.got.size() > 500) b.got.clear();
            }
        }
    }

    private void cross(Bot b) {
        b.p.op = true;
        b.send(new Packets.Say("/dimensao"));
        run(2);
    }

    @Test
    void t76_quatroChegamPeloMesmoPortal(@TempDir Path d) throws Exception {
        open(d);
        for (Bot b : bots) cross(b);
        for (Bot b : bots) {
            assertEquals(1, b.p.world.dim, b.name);
            assertTrue(b.p.dist2(bots.get(0).p) < 40 * 40, b.name + " longe do grupo");
            assertFalse(b.p.collides(b.p.world), b.name + " preso no bloco");
        }
        run(40);
        for (Bot b : bots) assertTrue(b.c.open() && b.p.alive(), b.name);
        s.stop();
    }

    /** Ida e volta por portais de verdade, com e sem o portal de origem ainda de pe. */
    @ParameterizedTest
    @CsvSource({"0,0,true", "300,140,true", "-520,60,true", "77,-410,true", "300,140,false"})
    void t76_voltaPorOndeEntrou(int dx, int dz, boolean stands, @TempDir Path d) throws Exception {
        open(d);
        Bot a = bots.get(0);
        ServerWorld w = s.world(0);
        int x = a.bx() + dx, z = a.bz() + dz;
        w.requireAround(x, z, 2);
        Portals.build(w, x, 120, z);
        a.p.mode = GameMode.CRIATIVO;
        a.tp(w, x + .5, 121, z + .5);
        cross(a);
        assertEquals(1, a.p.world.dim);
        double fx = a.p.x, fz = a.p.z;
        if (!stands) for (int i = -2; i <= 2; i++) for (int k = -2; k <= 2; k++) w.set(x + i, 120, z + k, Blocks.AR);
        // o par sobrevive a sair e entrar de novo
        a.p.load(a.p.save());
        run(20);
        a.p.pos(fx, a.p.y, fz);
        cross(a);
        assertEquals(0, a.p.world.dim);
        if (stands) assertTrue(Math.hypot(a.p.x - x, a.p.z - z) < 4, "voltou a " + Math.hypot(a.p.x - x, a.p.z - z));
        assertFalse(a.p.collides(w));
        s.stop();
    }

    /** Quem espera no portal encontra o outro lado ja carregado. */
    @Test
    void t76_destinoCarregaDuranteAEspera(@TempDir Path d) throws Exception {
        open(d);
        Bot a = bots.get(0);
        ServerWorld w = s.world(0), f = s.world(1);
        int x = a.bx() + 200, z = a.bz();
        w.requireAround(x, z, 1);
        Portals.build(w, x, 120, z);
        a.tp(w, x + .5, 121, z + .5);
        int cx = Math.floorDiv(x, 4) >> 4, cz = Math.floorDiv(z, 4) >> 4;
        assertFalse(f.loaded(cx << 4, cz << 4));
        for (int i = 0; i < 39 && a.p.world == w; i++) {
            a.p.pos(x + .5, 120.2, z + .5);
            run(1);
            Thread.sleep(20);
        }
        assertSame(w, a.p.world);
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) assertTrue(f.loaded(cx + dx << 4, cz + dz << 4), dx + " " + dz);
        for (int i = 0; i < 10 && a.p.world == w; i++) {
            a.p.pos(x + .5, 120.2, z + .5);
            run(1);
        }
        assertSame(f, a.p.world);
        s.stop();
    }

    /** A travessia fica marcada para o tick seguinte; quem cai da rede nesse meio tempo nao pode voltar como copia. */
    @ParameterizedTest
    @ValueSource(strings = {"cai", "volta", "outra janela"})
    void t76_quemSaiNoPortalNaoDeixaCopia(String how, @TempDir Path d) throws Exception {
        open(d);
        Bot a = bots.get(0);
        java.util.Arrays.fill(a.p.inv.slots, null);
        a.p.inv.add(ItemStack.of("turmalina", 9));
        var old = a.p;
        old.op = true;
        s.run(() -> { });
        a.send(new Packets.Say("/dimensao"));
        a.c.close("saiu");
        if (how.equals("outra janela")) bots.set(0, Bot.join(s, "Ana"));
        run(3);
        if (how.equals("volta")) bots.set(0, Bot.join(s, "Ana"));
        run(3);
        for (int k = 0; k < 2; k++) assertFalse(s.world(k).entities().contains(old), "copia na dimensao " + k);
        if (!how.equals("cai")) assertEquals(9, bots.get(0).has("turmalina"));
        s.stop();
    }

    /** Outro portal do Braseiro nao puxa de volta para o antigo. */
    @Test
    void t76_portalDiferenteLevaAOutroLugar(@TempDir Path d) throws Exception {
        open(d);
        Bot a = bots.get(0);
        ServerWorld w = s.world(0), f = s.world(1);
        a.p.mode = GameMode.CRIATIVO;
        int x = a.bx(), z = a.bz();
        Portals.build(w, x, 120, z);
        a.tp(w, x + .5, 121, z + .5);
        cross(a);
        int far = a.bx() + 100, fz = a.bz();
        f.requireAround(far, fz, 2);
        Portals.build(f, far, 90, fz);
        a.tp(f, far + .5, 91, fz + .5);
        cross(a);
        assertEquals(far * 4, a.p.x, 60);
        s.stop();
    }

    @Test
    void t76_quemFicaNaoVeQuemFoi(@TempDir Path d) throws Exception {
        open(d);
        Bot a = bots.get(0), b = bots.get(1);
        run(5);
        assertTrue(a.p.world.entities().contains(b.p));
        int id = b.p.id;
        a.got.clear();
        cross(b);
        assertTrue(a.got.stream().anyMatch(m -> m instanceof Packets.Despawn q && q.id() == id));
        assertFalse(s.world(0).entities().contains(b.p));
        assertEquals(1, s.world(1).entities().stream().filter(e -> e == b.p).count());
        s.stop();
    }

    @Test
    void t76_morrerLaDeixaOsItensLa(@TempDir Path d) throws Exception {
        open(d);
        Bot a = bots.get(0);
        cross(a);
        run(5);
        a.p.op = false;
        java.util.Arrays.fill(a.p.inv.slots, null);
        a.p.inv.add(ItemStack.of("turmalina", 9));
        a.p.invuln = 0;
        a.p.hurt(DamageType.QUEDA, 1000, null, 0);
        assertFalse(a.p.alive());
        run(1);
        assertTrue(s.world(1).entities().stream().anyMatch(e -> e instanceof br.vortex.entity.ItemDrop q && q.stack.item().key.equals("turmalina") && q.stack.count() == 9));
        a.send(new Packets.RespawnReq());
        run(3);
        assertTrue(a.p.alive());
        assertEquals(0, a.p.world.dim, "renasce na superfície");
        assertEquals(0, a.has("turmalina"));
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3})
    void t76_chefeComQuatro(long seed, @TempDir Path d) throws Exception {
        open(d);
        for (Bot b : bots) cross(b);
        Bot a = bots.get(0);
        ServerWorld w = s.world(1);
        int x = a.bx(), y = a.by(), z = a.bz();
        for (int dx = -9; dx <= 9; dx++) for (int dz = -9; dz <= 9; dz++) for (int dy = -1; dy < 9; dy++) w.set(x + dx, y + dy, z + dz, dy < 0 || dy == 8 || Math.max(Math.abs(dx), Math.abs(dz)) == 9 ? Blocks.PEDRA : Blocks.AR);
        EntityType boss = List.of(EntityType.values()).stream().filter(t -> t.cat == EntityType.Cat.CHEFE).toList().get((int) (seed % 2));
        Mob m = new Mob(w, boss);
        m.pos(x + .5, y, z + 5.5);
        m.persistent = true;
        w.spawn(m);
        for (int i = 0; i < 4; i++) {
            Bot b = bots.get(i);
            b.p.mode = GameMode.SOBREVIVENCIA;
            b.p.pos(x - 3 + i * 2, y, z + .5);
            b.p.inv.slots[0] = ItemStack.of("espada_vortexita", 1);
            b.p.inv.selected = 0;
        }
        Random r = new Random(seed);
        for (int t = 0; t < 4000 && !m.removed; t++) {
            for (Bot b : bots) {
                if (!b.p.alive()) {
                    b.send(new Packets.RespawnReq());
                    continue;
                }
                if (b.p.world != w) continue;
                b.p.hp = b.p.maxHp;
                if (r.nextInt(12) == 0) {
                    b.p.pos(m.x + r.nextInt(3) - 1, y, m.z - 2);
                    b.send(new Packets.Attack(m.id));
                }
            }
            run(1);
            assertTrue(Double.isFinite(m.x + m.y + m.z));
        }
        assertTrue(m.removed, boss + " ainda com " + m.hp);
        for (Bot b : bots) assertTrue(b.c.open());
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3})
    void t76_idasEVindasAoAcaso(long seed, @TempDir Path d) throws Exception {
        open(d);
        Random r = new Random(seed);
        for (int i = 0; i < 60; i++) {
            Bot b = bots.get(r.nextInt(4));
            if (!b.p.alive()) b.send(new Packets.RespawnReq());
            else cross(b);
            run(r.nextInt(30));
            for (int k = 0; k < 2; k++) {
                int dim = k;
                for (Entity e : s.world(k).entities()) assertSame(s.world(dim), e.world, e.type + " no mundo errado");
            }
            for (Bot q : bots) assertEquals(1, s.world(0).entities().stream().filter(e -> e == q.p).count() + s.world(1).entities().stream().filter(e -> e == q.p).count(), q.name);
        }
        for (Bot q : bots) assertTrue(q.c.open(), q.c.reason());
        s.stop();
    }
}
