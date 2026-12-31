package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.entity.Projectile;
import br.vortex.item.ItemStack;
import br.vortex.net.Packets;
import br.vortex.rpg.Skill;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Morador da aldeia: tiro nao fere, ferida sara e casa vazia ganha gente nova. */
class NeighborTest {
    @TempDir
    Path d;
    GameServer s;
    Bot b;

    @BeforeEach
    void open() throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana").fresh();
    }

    @AfterEach
    void close() { s.stop(); }

    private void shoot(String weapon) {
        b.hold(weapon, 1);
        b.p.inv.slots[8] = ItemStack.of("flecha", 8);
        b.p.yaw = 0;
        b.p.pitch = 8;
        if (weapon.equals("arco")) b.send(new Packets.Release(1));
        else b.send(new Packets.UseItem());
        b.tick(12);
    }

    private Mob resident(EntityType t) {
        Mob m = b.mob(t, 3, 3);
        m.home(m.x, m.y, m.z);
        b.tick(1);
        return m;
    }

    private List<Mob> all(EntityType t) { return b.near().filter(e -> e.type == t).map(e -> (Mob) e).toList(); }

    private void kill(Mob m) { m.hurt(DamageType.LAVA, 1000, null, 0); }

    @ParameterizedTest
    @ValueSource(strings = {"arco", "cajado_lume"})
    void t91_tiroNaoFereMorador(String weapon) {
        Mob m = b.mob(EntityType.NPC_CURANDEIRA, 0, 4);
        shoot(weapon);
        assertEquals(m.maxHp, m.hp);
    }

    @ParameterizedTest
    @ValueSource(strings = {"arco", "cajado_lume"})
    void t91_tiroPassaPeloProprioBichoEAcertaOMonstro(String weapon) {
        Mob pet = b.mob(EntityType.ONCA, 0, 3), foe = b.mob(EntityType.CASCA_OCA, 0, 6);
        pet.owner = "Ana";
        shoot(weapon);
        assertEquals(pet.maxHp, pet.hp);
        assertTrue(foe.hp < foe.maxHp, "monstro atras foi acertado");
    }

    @Test
    void t91_bichoBravoContinuaSendoAlvo() {
        Mob m = b.mob(EntityType.ONCA, 0, 4);
        shoot("arco");
        assertTrue(m.hp < m.maxHp);
    }

    @Test
    void t91_cajadoTambemTemCritico() {
        b.p.skills[Skill.PONTARIA.ordinal()] = 10;
        int crit = 0;
        for (int i = 0; i < 120; i++) {
            b.p.stamina = 100;
            b.hold("cajado_lume", 1);
            b.send(new Packets.UseItem());
            b.tick(1);
            if (b.p.world.entities().stream().anyMatch(e -> e instanceof Projectile q && q.crit)) crit++;
            b.clear();
            b.tick(13);
        }
        assertTrue(crit > 10 && crit < 60, "criticos em 120: " + crit);
    }

    @Test
    void t91_feridaSaraEmPaz() {
        Mob m = resident(EntityType.NPC_GUARDA);
        m.hurt(DamageType.QUEDA, 10, null, 0);
        float hp = m.hp;
        b.tick(150);
        assertEquals(hp, m.hp, "nao sara logo depois do golpe");
        b.tick(400);
        assertTrue(m.hp >= hp + 3 && m.hp <= m.maxHp, "vida " + m.hp);
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"NPC_FERREIRA", "NPC_GUARDA", "NPC_LAVRADOR"})
    void t91_genteNovaNoDiaSeguinte(EntityType t) {
        kill(resident(t));
        b.tick(60);
        assertEquals(0, all(t).size(), "nao volta na hora");
        s.time += GameServer.DAY;
        b.until(60, () -> all(t).size() == 1, "gente nova");
        assertTrue(all(t).get(0).hasHome);
        b.tick(100);
        assertEquals(1, all(t).size(), "um so");
    }

    @Test
    void t91_deNoiteNinguemChega() {
        kill(resident(EntityType.NPC_FERREIRA));
        s.config.difficulty = 0;
        s.time += GameServer.DAY + 10000;
        b.tick(60);
        assertEquals(0, all(EntityType.NPC_FERREIRA).size());
    }

    @Test
    void t91_casaEntulhadaEspera() {
        Mob m = resident(EntityType.NPC_FERREIRA);
        int x = (int) Math.floor(m.homeX), y = (int) Math.floor(m.homeY), z = (int) Math.floor(m.homeZ);
        kill(m);
        b.p.world.set(x, y, z, Blocks.PEDRA);
        s.time += GameServer.DAY;
        b.tick(60);
        assertEquals(0, all(EntityType.NPC_FERREIRA).size());
        b.p.world.set(x, y, z, Blocks.AR);
        b.until(60, () -> all(EntityType.NPC_FERREIRA).size() == 1, "abriram lugar");
    }

    @Test
    void t91_vagaFicaGravada() throws Exception {
        kill(resident(EntityType.NPC_FERREIRA));
        b.tick(2);
        s.stop();
        s = new GameServer(ServerConfig.load(d), d);
        b = Bot.join(s, "Ana");
        b.tick(20);
        assertEquals(0, all(EntityType.NPC_FERREIRA).size());
        s.time += GameServer.DAY;
        b.until(100, () -> all(EntityType.NPC_FERREIRA).size() == 1, "gente nova depois de reabrir");
    }

    @Test
    void t91_viajanteSemCasaNaoESubstituido() {
        kill(b.mob(EntityType.NPC_MASCATE, 3, 3));
        s.time += GameServer.DAY;
        b.tick(60);
        assertEquals(0, all(EntityType.NPC_MASCATE).size());
    }

    @Test
    void t91_relogioAtrasadoNaoPrendeAVaga() {
        s.time += 50L * GameServer.DAY;
        kill(resident(EntityType.NPC_FERREIRA));
        s.time -= 50L * GameServer.DAY;
        b.tick(40);
        s.time += GameServer.DAY;
        b.until(60, () -> all(EntityType.NPC_FERREIRA).size() == 1, "gente nova");
    }

    @Test
    void t91_noCriativoOTiroVale() {
        Mob m = b.mob(EntityType.NPC_CURANDEIRA, 0, 4);
        b.p.mode = GameMode.CRIATIVO;
        shoot("arco");
        assertTrue(m.hp < m.maxHp);
    }
}
