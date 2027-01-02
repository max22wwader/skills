package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.Canoe;
import br.vortex.entity.Entity;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.world.Blocks;
import br.vortex.world.Hull;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;

/** Item 41: canoa, do casco sozinho ate embarque, dano e salvamento. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class CanoeTest {
    private Path dir;
    private GameServer s;
    private Bot b;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        dir = d;
        s = Bot.server(dir.resolve("m"));
        b = Bot.join(s, "Remadora");
    }

    @AfterAll
    void close() { s.stop(); }

    /** Tanque de 2 blocos de fundo com parede em volta, jogador na borda. */
    @BeforeEach
    void pool() {
        b.fresh();
        for (int dx = -11; dx <= 11; dx++)
            for (int dz = 1; dz <= 11; dz++)
                for (int dy = -3; dy <= -1; dy++) b.p.world.set(b.bx() + dx, b.by() + dy, b.bz() + dz, dy == -3 || Math.abs(dx) == 11 || dz == 11 ? Blocks.PEDRA : Blocks.AGUA);
        b.clear();
        b.tick(1);
    }

    private Hull hull() {
        Hull h = new Hull();
        h.pos(b.p.x, b.by() - .3, b.p.z + 6);
        for (int i = 0; i < 80; i++) h.tick(b.p.world, 0, 0);
        return h;
    }

    private Canoe launch() {
        b.hold("canoa", 1);
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 35, 1));
        b.send(new Packets.UseItem());
        b.tick(40);
        return b.p.world.entities().stream().filter(e -> e instanceof Canoe && !e.removed).map(e -> (Canoe) e).findFirst().orElse(null);
    }

    private Canoe aboard() {
        Canoe c = launch();
        assertNotNull(c);
        b.send(new Packets.Interact(c.id));
        b.tick(1);
        assertSame(c, b.p.canoe);
        return c;
    }

    @Test
    void t41_boiaNaLinhaDagua() {
        Hull h = hull();
        assertTrue(h.afloat);
        assertEquals(b.by() - 1 + .89 - Hull.DRAFT, h.y, .03);
        assertEquals(0, h.vy, .005);
    }

    @Test
    void t41_remadaAceleraEEstabiliza() {
        Hull h = hull();
        double z = h.z, top = 0;
        for (int i = 0; i < 14; i++) {
            h.tick(b.p.world, 1, 0);
            top = Math.max(top, Math.hypot(h.vx, h.vz));
        }
        assertTrue(h.z > z + .8, "andou " + (h.z - z));
        assertTrue(top > .1 && top < .45, "velocidade " + top);
    }

    @Test
    void t41_deslizaDepoisQueParaDeRemar() {
        Hull h = hull();
        for (int i = 0; i < 12; i++) h.tick(b.p.world, 1, 0);
        double v = h.vz;
        h.tick(b.p.world, 0, 0);
        assertTrue(h.vz > v * .9, "a inercia sumiu");
        for (int i = 0; i < 200; i++) h.tick(b.p.world, 0, 0);
        assertEquals(0, h.vz, .01);
    }

    @Test
    void t41_cascoResisteDeLado() {
        Hull a = hull(), c = hull();
        a.vz = .2;
        c.vx = .2;
        for (int i = 0; i < 6; i++) {
            a.tick(b.p.world, 0, 0);
            c.tick(b.p.world, 0, 0);
        }
        assertTrue(a.vz > Math.abs(c.vx) * 2, a.vz + " contra " + c.vx);
    }

    @Test
    void t41_curvaTemInerciaEInclina() {
        Hull h = hull();
        for (int i = 0; i < 10; i++) h.tick(b.p.world, 1, 0);
        for (int i = 0; i < 8; i++) h.tick(b.p.world, 1, 1);
        assertTrue(h.yaw > 5, "rumo " + h.yaw);
        assertTrue(Math.abs(h.lean) > .5, "inclinacao " + h.lean);
        float y = h.yaw;
        h.tick(b.p.world, 0, 0);
        assertTrue(h.yaw > y, "parou de girar na hora");
    }

    @Test
    void t41_bateNaParedeSemAtravessar() {
        Hull h = hull();
        double bump = 0;
        for (int i = 0; i < 160; i++) {
            h.tick(b.p.world, 1, 0);
            bump = Math.max(bump, h.bump);
        }
        assertTrue(bump > .08);
        assertTrue(h.z + h.w / 2 <= b.bz() + 11 + 1e-3, "atravessou: " + h.z);
    }

    @Test
    void t41_noSecoQuaseNaoAnda() {
        Hull h = new Hull();
        h.pos(b.p.x, b.by(), b.p.z - 6);
        for (int i = 0; i < 60; i++) h.tick(b.p.world, 1, 0);
        assertFalse(h.afloat);
        assertTrue(Math.abs(h.z - (b.p.z - 6)) < 1.5);
    }

    @Test
    void t41_lancaNaAguaEGastaOItem() {
        Canoe c = launch();
        assertNotNull(c);
        assertEquals(0, b.has("canoa"));
        assertTrue(c.hull.afloat);
    }

    @Test
    void t41_lancaMirandoABeirada() {
        b.hold("canoa", 1);
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 66, 1));
        b.send(new Packets.UseItem());
        b.tick(5);
        Entity c = b.p.world.entities().stream().filter(e -> e instanceof Canoe && !e.removed).findFirst().orElseThrow();
        assertFalse(((Canoe) c).hull.collides(b.p.world));
    }

    @Test
    void t41_naoLancaNoSeco() {
        b.hold("canoa", 1);
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 180, 40, 1));
        b.send(new Packets.UseItem());
        b.tick(2);
        assertEquals(1, b.has("canoa"));
    }

    @Test
    void t41_embarcaRemaEDesce() {
        Canoe c = aboard();
        assertEquals(c.id, b.last(Packets.Mount.class).id());
        assertTrue((b.p.flags() & Entity.F_SENTADO) != 0);
        double z = b.p.z;
        for (int i = 0; i < 10; i++) {
            b.send(new Packets.Row(12, 3));
            b.send(new Packets.Move(b.p.x, b.p.y, b.p.z + .2, 0, 0, 0));
            b.tick(1);
        }
        assertEquals(z + 2, b.p.z, .01);
        assertEquals(b.p.z, c.z, .01);
        assertEquals(12, c.yaw, .01);
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z, 0, 0, 4));
        b.tick(2);
        assertNull(b.p.canoe);
        assertNull(c.rider);
        assertEquals(0, b.last(Packets.Mount.class).id());
        assertFalse(b.p.collides(b.p.world));
    }

    @Test
    void t41_soCabeUm() {
        Canoe c = aboard();
        Bot o = Bot.join(s, "Outra");
        o.p.world.requireAround(b.bx(), b.bz(), 1);
        o.tp(b.p.world, b.p.x, b.by() + 1, b.p.z);
        o.send(new Packets.Interact(c.id));
        o.tick(2);
        assertNull(o.p.canoe);
        assertSame(b.p, c.rider);
        o.c.close("fim");
        s.tick();
    }

    @Test
    void t41_velocidadeAbsurdaERecusada() {
        aboard();
        double z = b.p.z;
        b.send(new Packets.Move(b.p.x, b.p.y, b.p.z + 40, 0, 0, 0));
        b.tick(2);
        assertEquals(z, b.p.z, 2.5);
    }

    @Test
    void t41_canoaNaoVoa() {
        aboard();
        double y = b.p.y;
        double top = y;
        for (int i = 0; i < 200; i++) {
            b.send(new Packets.Move(b.p.x, b.p.y + (i < 40 ? .3 : 0), b.p.z, 0, 0, 0));
            b.tick(1);
            top = Math.max(top, b.p.y);
        }
        assertTrue(top > y + 5, "o teste precisa subir para valer");
        assertTrue(b.p.y < y + 2, "ficou pairando em " + b.p.y);
    }

    @Test
    void t41_tetoBaixoSeguraOCasco() {
        for (int dx = -3; dx <= 3; dx++) b.p.world.set(b.bx() + dx, b.by() + 1, b.bz() + 8, Blocks.PEDRA);
        Hull h = hull();
        h.crew(true);
        for (int i = 0; i < 60; i++) h.tick(b.p.world, 1, 0);
        assertTrue(h.z + h.w / 2 <= b.bz() + 8 + 1e-3, "passou por baixo: " + h.z);
        h.crew(false);
        for (int i = 0; i < 60; i++) h.tick(b.p.world, 1, 0);
        assertTrue(h.z > b.bz() + 8);
    }

    @Test
    void t41_rumoInvalidoNaoEntra() {
        Canoe c = aboard();
        b.send(new Packets.Row(Float.NaN, Float.POSITIVE_INFINITY));
        b.tick(2);
        assertTrue(Float.isFinite(c.yaw) && Float.isFinite(c.pitch));
    }

    @Test
    void t41_tresGolpesDevolvemOItem() {
        Canoe c = launch();
        assertNotNull(c);
        for (int i = 0; i < 3; i++) {
            assertFalse(c.removed);
            b.send(new Packets.Attack(c.id));
            b.tick(1);
        }
        assertTrue(c.removed);
        assertTrue(b.near().anyMatch(e -> e instanceof br.vortex.entity.ItemDrop d && d.stack.item().key.equals("canoa")) || b.has("canoa") == 1);
    }

    @Test
    void t41_quemMorreSoltaACanoa() {
        Canoe c = aboard();
        b.p.hurt(br.vortex.combat.DamageType.VAZIO, 1000, null, 0);
        b.tick(2);
        assertNull(b.p.canoe);
        assertNull(c.rider);
    }

    @Test
    void t41_quedaNaoAcumulaRemando() {
        aboard();
        b.tick(100);
        assertEquals(20, b.p.hp, .01);
        assertNotNull(b.p.canoe);
    }

    @Test
    void t41_ficaNoMundoSalvo() throws Exception {
        Path m = dir.resolve("salvo");
        double[] at = new double[2];
        GameServer g = Bot.server(m);
        try {
            Bot p = Bot.join(g, "Ana");
            p.arena();
            Canoe c = new Canoe(p.p.world);
            c.place(p.p.x + 3, p.p.y, p.p.z, 40);
            p.p.world.spawn(c);
            p.tick(5);
            at[0] = c.x;
            at[1] = c.yaw;
        } finally {
            g.stop();
        }
        g = Bot.server(m);
        try {
            Bot p = Bot.join(g, "Ana");
            p.tick(5);
            Entity c = p.p.world.entities().stream().filter(e -> e instanceof Canoe).findFirst().orElseThrow();
            assertEquals(at[0], c.x, .1);
            assertEquals(at[1], c.yaw, .5);
        } finally {
            g.stop();
        }
    }

    @Test
    void t41_temReceitaDeCadaMadeira() { assertEquals(6, Recipes.all().stream().filter(r -> r.out().item().key.equals("canoa")).count()); }
}
