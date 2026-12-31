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
        for (int i = 0; i < 200; i++) b.tick(1);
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
}
