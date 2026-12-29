package br.vortex.client.world;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 51: cacos, tombos, itens que rolam e aneis na agua. */
class PhysicsTest {
    private static ClientWorld world() {
        ClientWorld w = new ClientWorld(0);
        for (int x = -1; x <= 1; x++) for (int z = -1; z <= 1; z++) {
            Chunk c = new Chunk(x, z);
            for (int i = 0; i < 256; i++) c.set(i & 15, 63, i >> 4, Blocks.PEDRA.id);
            w.addChunk(c);
        }
        return w;
    }

    private static ClientEntity at(EntityType t, double x, double y, double z) { return new ClientEntity(3, t, x, y, z, 0, "", 1, 10, 10); }

    private static boolean buried(ClientWorld w, Particles.P p) { return Touch.inside(w, p.x, p.y, p.z); }

    @ParameterizedTest
    @ValueSource(strings = {"pedra", "terra", "tabua_ipe", "vidro", "grama"})
    void t51_cacosCaemQuicamERepousam(String k) {
        ClientWorld w = world();
        Particles q = new Particles();
        q.shatter(Blocks.byKey(k), 8.5, 65.5, 8.5);
        int n = q.list.size();
        assertEquals(13, n);
        boolean up = false;
        for (int i = 0; i < 60; i++) {
            q.tick(w);
            for (Particles.P p : q.list) {
                assertFalse(buried(w, p), "dentro do chão");
                up |= p.vy > .03 && p.y < 64.4 && i > 6;
            }
        }
        assertTrue(up, "algum quicou");
        for (Particles.P p : q.list) {
            assertTrue(p.still, "parado em " + p.y);
            assertEquals(64 + p.size, p.y, .02, "encostado no chão");
            assertEquals(0, p.rx % 90, .01, "deitado em uma face");
        }
        for (int i = 0; i < 100; i++) q.tick(w);
        assertTrue(q.list.isEmpty(), "somem sozinhos");
    }

    @Test
    void t51_cacoParadoCaiSeOChaoSome() {
        ClientWorld w = world();
        Particles q = new Particles();
        for (int x = 7; x < 10; x++) for (int z = 7; z < 10; z++) w.set(x, 66, z, Blocks.PEDRA);
        q.shatter(Blocks.TERRA, 8.5, 67.6, 8.5);
        for (int i = 0; i < 50; i++) q.tick(w);
        Particles.P p = q.list.stream().filter(v -> v.still && v.y > 66).findFirst().orElseThrow();
        for (int x = 7; x < 10; x++) for (int z = 7; z < 10; z++) w.set(x, 66, z, Blocks.AR);
        for (int i = 0; i < 18; i++) q.tick(w);
        assertTrue(p.y < 65, "caiu para " + p.y);
    }

    @Test
    void t51_chuteEspalhaOsCacos() {
        ClientWorld w = world();
        Particles q = new Particles();
        q.shatter(Blocks.PEDRA, 8.5, 64.5, 8.5);
        for (int i = 0; i < 50; i++) q.tick(w);
        double mean = q.list.stream().mapToDouble(p -> p.x).average().orElseThrow();
        for (int i = 0; i < 10; i++) {
            q.kx = 7.8 + i * .2;
            q.ky = 64;
            q.kz = 8.5;
            q.kvx = .2;
            q.tick(w);
        }
        q.ky = -1e9;
        for (int i = 0; i < 8; i++) q.tick(w);
        assertTrue(q.list.stream().mapToDouble(p -> p.x).average().orElseThrow() > mean + .15);
    }

    @Test
    void t51_quantidadeSegueAOpcaoEOTeto() {
        for (int a = 0; a < 4; a++) {
            Particles q = new Particles();
            q.amount = a;
            q.shatter(Blocks.PEDRA, 0, 80, 0);
            assertEquals(new int[]{5, 6, 13, 26}[a], q.list.size());
            for (int i = 0; i < 900; i++) q.shatter(Blocks.PEDRA, 0, 80, 0);
            assertTrue(q.list.size() <= 6000);
        }
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"JOGADOR", "VACA", "PORCO", "ONCA", "ARARA", "SAPO", "NPC_GUARDA", "MACACO"})
    void t51_corpoTombaNoChaoEFica(EntityType t) {
        ClientWorld w = world();
        ClientEntity e = at(t, 8.5, 66, 8.5);
        e.ox = 8.35;
        Corpse c = new Corpse(e);
        double max = 0;
        for (int i = 0; i < Corpse.LIFE; i++) {
            c.tick(w);
            assertTrue(c.y >= 63.99, "atravessou o chão: " + c.y);
            assertTrue(c.lean >= 0 && c.lean <= 90);
            assertTrue(Double.isFinite(c.swing + c.sway));
            max = Math.max(max, Math.abs(c.swing));
        }
        assertEquals(90, c.lean, .5);
        assertEquals(64, c.y, .01);
        assertTrue(c.x > 8.55, "levou o embalo");
        assertTrue(max > 8, "membros balançaram: " + max);
        assertTrue(Math.abs(c.swing) < max * .5, "e assentaram");
        assertEquals(1, Math.hypot(c.sx, c.sz), 1e-9);
    }

    @ParameterizedTest
    @CsvSource({"0,.2,0,0,1", "0,-.2,0,0,-1", ".2,0,0,1,0", ".2,0,90,0,-1"})
    void t51_cairParaOndeFoiEmpurrado(double vx, double vz, float yaw, double sx, double sz) {
        ClientEntity e = new ClientEntity(1, EntityType.JOGADOR, 8, 64, 8, yaw, "", 0, 0, 20);
        e.ox = e.x - vx;
        e.oz = e.z - vz;
        Corpse c = new Corpse(e);
        assertEquals(sx, c.sx, .001);
        assertEquals(sz, c.sz, .001);
    }

    @Test
    void t51_corpoParaNaParedeEBoiaNaAgua() {
        ClientWorld w = world();
        for (int y = 64; y < 67; y++) for (int z = 0; z < 16; z++) w.set(9, y, z, Blocks.PEDRA);
        ClientEntity e = at(EntityType.VACA, 8.6, 64, 8.5);
        e.ox = 8.3;
        Corpse c = new Corpse(e);
        for (int i = 0; i < 40; i++) {
            c.tick(w);
            assertTrue(c.x < 9);
        }
        for (int x = 0; x < 8; x++) for (int z = 0; z < 16; z++) for (int y = 64; y < 68; y++) w.set(x, y, z, Blocks.AGUA);
        Corpse b = new Corpse(at(EntityType.VACA, 4.5, 65, 4.5));
        for (int i = 0; i < 60; i++) b.tick(w);
        assertTrue(b.y > 66 && b.y < 68.4, "boiando em " + b.y);
    }

    @Test
    void t51_itemRolaNoArEDeitaNoChao() {
        ClientEntity e = at(EntityType.ITEM, 0, 70, 0);
        for (int i = 0; i < 10; i++) {
            e.target(0, 70 - i * .4, 0, 0, 0);
            e.tick();
        }
        assertTrue(e.roll > 100);
        assertTrue(e.lie < .05);
        for (int i = 0; i < 30; i++) e.tick();
        assertEquals(1, e.lie);
        assertEquals(0, (e.roll + 180) % 360 - 180, 1);
    }

    @Test
    void t51_superficieDaAgua() {
        ClientWorld w = world();
        w.set(5, 64, 5, Blocks.AGUA);
        w.set(5, 65, 5, Blocks.AGUA);
        assertEquals(65.9, Ripples.surface(w, 5.5, 64.8, 5.5, 1.8), 1e-9, "corta a superfície");
        assertTrue(Double.isNaN(Ripples.surface(w, 5.5, 64.1, 5.5, .5)), "todo dentro");
        assertTrue(Double.isNaN(Ripples.surface(w, 6.5, 64.1, 5.5, 1.8)), "fora");
        assertTrue(Double.isNaN(Ripples.surface(w, 500, 64, 500, 1.8)), "mundo não carregado");
    }

    @Test
    void t51_aneisAbremEnfraquecemESomem() {
        Ripples r = new Ripples();
        assertEquals(0, r.alive());
        r.add(10, 20, 64, 9);
        float[] a = r.pack(8, 15, 0);
        assertEquals(2, a[0]);
        assertEquals(5, a[1]);
        assertEquals(1.6f, a[3], "força limitada");
        for (int i = 0; i < 20; i++) r.tick();
        float[] b = r.pack(8, 15, .5);
        assertTrue(b[2] > 1 && b[3] < a[3] && b[3] > 0);
        for (int i = 0; i < 40; i++) r.tick();
        assertEquals(0, r.alive());
        for (int i = 0; i < 40; i++) r.add(i, 0, 64, 1);
        assertEquals(Ripples.MAX, r.alive());
        for (float v : new Ripples().pack(0, 0, 0)) assertEquals(0, v);
    }

    @Test
    void t51_contatoComFormasParciais() {
        ClientWorld w = world();
        Block slab = Blocks.byKey("laje_pedra");
        w.set(3, 64, 3, slab);
        assertTrue(Touch.inside(w, 3.5, 64.4, 3.5));
        assertFalse(Touch.inside(w, 3.5, 64.6, 3.5));
        assertEquals(64.5, Touch.top(w, 3.5, 64.2, 3.5), 1e-6);
        w.set(4, 64, 4, Blocks.CAPIM);
        assertFalse(Touch.inside(w, 4.5, 64.4, 4.5), "planta não segura nada");
    }
}
