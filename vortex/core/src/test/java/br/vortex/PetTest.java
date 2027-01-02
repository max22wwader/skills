package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.item.ItemStack;
import br.vortex.net.Packets;
import br.vortex.save.Tag;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/** Onca, pantera e lobo-guara amansados. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PetTest {
    GameServer s;
    Bot b;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana");
    }

    @AfterAll
    void close() { s.stop(); }

    @BeforeEach
    void fresh() { b.fresh(); }

    private Mob pet(EntityType t, double dx) {
        Mob m = b.mob(t, dx, 0);
        for (int i = 0; i < 3; i++) assertTrue(m.feed(b.p, ItemStack.of(t.foods[0], 1)));
        assertEquals("Ana", m.owner);
        return m;
    }

    private void touch(Mob m) {
        b.tick(1); // quem acabou de nascer so entra na lista no ciclo seguinte
        b.send(new Packets.Interact(m.id));
        b.tick(1);
    }

    private List<Mob> all(EntityType t) { return b.near().filter(e -> e.type == t).map(e -> (Mob) e).toList(); }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"ONCA", "PANTERA", "LOBO_GUARA"})
    void t89_casalMansoTemCriaMansa(EntityType t) {
        pet(t, 2).feed(b.p, ItemStack.of(t.foods[0], 1));
        pet(t, -2).feed(b.p, ItemStack.of(t.foods[0], 1));
        b.until(400, () -> all(t).size() == 3, t + " ter cria");
        Mob cub = all(t).stream().filter(Mob::baby).findFirst().orElseThrow();
        assertEquals("Ana", cub.owner);
        b.tick(200);
        assertEquals(b.p.maxHp, b.p.hp, "ninguem ataca a dona");
    }

    @Test
    void t89_maoVaziaPedeParaEsperarESeguir() {
        Mob m = pet(EntityType.ONCA, 2);
        touch(m);
        double x = m.x, z = m.z;
        b.p.pos(b.p.x + 25, b.p.y, b.p.z);
        for (int i = 0; i < 200; i++) {
            b.tick(1);
            // fora da arena aparecem feras, e a dona parada seria presa facil
            for (var e : b.p.world.entities()) if (e instanceof Mob w && w != m) w.removed = true;
        }
        assertTrue(Math.hypot(m.x - x, m.z - z) < 1.5, "esperou");
        b.p.pos(x, b.p.y, z);
        touch(m);
        assertTrue(m.trails(b.p));
    }

    @Test
    void t89_esperaFicaGravada() {
        Mob m = pet(EntityType.ONCA, 2);
        touch(m);
        Tag t = m.save();
        Mob n = new Mob(b.p.world, EntityType.ONCA);
        n.load(t);
        assertEquals("Ana", n.owner);
        assertFalse(n.trails(b.p));
    }

    @Test
    void t89_soODonoManda() {
        Mob m = pet(EntityType.ONCA, 2);
        m.owner = "Beto";
        assertFalse(m.command(b.p));
        Mob wild = b.mob(EntityType.CAPIVARA, 2, 0);
        assertFalse(wild.command(b.p));
    }

    @Test
    void t89_comComidaNaMaoAlimenta() {
        Mob m = pet(EntityType.ONCA, 2);
        b.hold(EntityType.ONCA.foods[0], 2);
        touch(m);
        assertTrue(m.trails(b.p), "nao mudou a ordem");
        assertEquals(1, b.has(EntityType.ONCA.foods[0]));
    }

    @Test
    void t89_naoELevadoParaOAr() {
        Mob m = pet(EntityType.ONCA, 2);
        double y = m.y;
        b.p.mode = GameMode.CRIATIVO;
        b.p.onGround = false;
        for (int i = 0; i < 40; i++) {
            b.p.pos(b.p.x, y + 60, b.p.z);
            b.p.onGround = false;
            b.tick(1);
        }
        assertTrue(m.y < y + 5);
        assertEquals(m.maxHp, m.hp);
    }

    @Test
    void t89_viagemLongaLevaQuemSegueEDeixaQuemEspera() {
        Mob go = pet(EntityType.ONCA, 2), stay = pet(EntityType.PANTERA, -2);
        touch(stay);
        double x0 = b.p.x, y0 = b.p.y, z0 = b.p.z;
        int x = b.bx() + 1500, z = b.bz();
        b.p.world.requireAround(x, z, 1);
        int y = b.p.world.top(x, z) + 1;
        b.p.world.set(x, y - 1, z, Blocks.PEDRA);
        for (int j = 0; j < 3; j++) b.p.world.set(x, y + j, z, Blocks.AR);
        b.p.teleport(b.p.world, x + .5, y, z + .5);
        b.tick(60);
        assertTrue(go.dist2(b.p) < 32 * 32 && go.alive() && !go.removed, "veio junto");
        assertTrue(Math.abs(stay.x - x0) < 10, "ficou");
        go.removed = true;
        b.tp(b.p.world, x0, y0, z0);
        b.clear();
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"ONCA", "PANTERA", "LOBO_GUARA"})
    void t116_presoNumBuracoAlcancaODono(EntityType t) {
        Mob m = pet(t, 1);
        ServerWorld w = b.p.world;
        int x = b.bx(), y = b.by(), z = b.bz();
        b.p.pos(x + .5 - 7, y, z + .5);
        for (int dx = 4; dx <= 8; dx++) for (int dz = -2; dz <= 2; dz++) for (int e = 0; e < 4; e++)
            if (Math.abs(dx - 6) == 2 || Math.abs(dz) == 2) w.set(x + dx, y + e, z + dz, Blocks.PEDRA);
        m.pos(x + 6.5, y, z + .5);
        b.tick(150);
        assertTrue(m.x > x + 4, "ainda preso");
        b.until(150, () -> m.dist2(b.p) < 16, t + " alcancar o dono");
        assertFalse(m.collides(w));
        assertTrue(m.alive());
    }

    /** O dono, mais estreito, encostado na quina: quem chega nao fica dentro da parede. */
    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"ONCA", "PANTERA", "LOBO_GUARA"})
    void t116_chegaForaDaParede(EntityType t) {
        Mob m = pet(t, 1);
        ServerWorld w = b.p.world;
        int x = b.bx(), y = b.by(), z = b.bz();
        for (int i = -1; i <= 1; i++) for (int e = 0; e < 3; e++) {
            w.set(x - 1, y + e, z + i, Blocks.PEDRA);
            w.set(x + i, y + e, z - 1, Blocks.PEDRA);
        }
        m.arrive(w, x + .301, y, z + .301);
        assertFalse(m.collides(w));
        assertTrue(Math.hypot(m.x - x - .301, m.z - z - .301) < .8);
    }

    @Test
    void t89_sozinhoRevidaMonstroENaoODono() {
        Mob m = pet(EntityType.ONCA, 3);
        touch(m);
        Mob foe = b.mob(EntityType.TOCO_VIVO, 5, 0);
        m.hurt(DamageType.CORPO, 1, foe, 0);
        b.until(100, () -> m.target == foe, "revidar");
        foe.removed = true;
        b.tick(10);
        m.hurt(DamageType.CORPO, 1, b.p, 0);
        b.tick(20);
        assertNull(m.target);
    }

    @Test
    void t89_comidaDadaFicaGravada() {
        Mob m = b.mob(EntityType.ONCA, 2, 0);
        for (int i = 0; i < 2; i++) m.feed(b.p, ItemStack.of("carne_boi", 1));
        Mob n = new Mob(b.p.world, EntityType.ONCA);
        n.load(m.save());
        assertNull(n.owner);
        n.feed(b.p, ItemStack.of("carne_boi", 1));
        assertEquals("Ana", n.owner);
    }

    @Test
    void t89_atravessaOPortalComODonoESegueDoOutroLado() {
        Mob go = pet(EntityType.ONCA, 2), stay = pet(EntityType.PANTERA, -2);
        touch(stay);
        go.hurt(DamageType.QUEDA, 5, null, 0);
        float hp = go.hp;
        double x0 = b.p.x, y0 = b.p.y, z0 = b.p.z;
        var w = s.world(1);
        w.requireAround(0, 0, 1);
        for (int x = -4; x <= 4; x++) for (int z = -4; z <= 4; z++) {
            w.set(x, 99, z, Blocks.PEDRA);
            for (int y = 100; y < 104; y++) w.set(x, y, z, Blocks.AR);
        }
        b.tp(w, .5, 100, .5);
        b.tick(5);
        List<Mob> l = all(EntityType.ONCA);
        assertEquals(1, l.size(), "veio junto");
        assertTrue(l.get(0).trails(b.p));
        assertEquals(hp, l.get(0).hp, 1);
        assertTrue(go.removed, "nao ficou copia do outro lado");
        assertFalse(stay.removed);
        b.tp(s.world(0), x0, y0, z0);
        b.tick(5);
        assertEquals(1, all(EntityType.ONCA).size(), "e voltou");
        assertEquals(1, all(EntityType.PANTERA).size());
    }

    @Test
    void t89_depoisDaLutaVoltaAoLugarDeEspera() {
        Mob m = pet(EntityType.ONCA, 3);
        touch(m);
        double x = m.x, z = m.z;
        m.pos(x - 7, m.y, z);
        b.until(200, () -> Math.hypot(m.x - x, m.z - z) < 2.2, "voltar");
        b.tick(60);
        assertTrue(Math.hypot(m.x - x, m.z - z) < 2.6);
        touch(m);
        assertFalse(m.hasHome, "seguindo, nao fica preso ao lugar");
    }

    @ParameterizedTest
    @org.junit.jupiter.params.provider.ValueSource(booleans = {false, true})
    void t89_altarDeChefeDescansaMesmoReabrindo(boolean nextDay, @TempDir Path d) throws Exception {
        GameServer a = Bot.server(d);
        Bot c = Bot.join(a, "Ana").fresh();
        int x = c.bx() + 2, y = c.by(), z = c.bz();
        c.p.world.set(x, y, z, Blocks.ALTAR_BURITI);
        c.tick(1);
        c.use(x, y, z, 0, 1, 0);
        c.tick(2);
        var boss = c.p.world.entities().stream().filter(e -> e.type == EntityType.GUARDIAO_BURITI).findFirst().orElseThrow();
        boss.removed = true;
        c.tick(2);
        a.stop();
        GameServer q = new GameServer(br.vortex.server.ServerConfig.load(d), d);
        Bot e = Bot.join(q, "Ana");
        if (nextDay) q.time += GameServer.DAY;
        e.tick(5);
        e.use(x, y, z, 0, 1, 0);
        e.tick(2);
        assertEquals(nextDay, e.p.world.entities().stream().anyMatch(o -> o.type == EntityType.GUARDIAO_BURITI));
        q.stop();
    }
}
