package br.vortex;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.entity.Living;
import br.vortex.entity.Mob;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Golpes quase ao mesmo tempo: vale o mais forte, nem a soma nem o primeiro. */
class BlowTest {
    @ParameterizedTest
    @CsvSource({"ESPINHO,1,9", "CORPO,1,9", "FLECHA,2,9", "MAGIA,1,6", "AFOGAMENTO,2,8", "QUEDA,1,7", "ESPINHO,1,3", "CORPO,5,6", "FLECHA,.5,12", "MAGIA,3,10"})
    void t110_golpeFortePassaPelaFolga(DamageType weak, float a, float c, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        b.p.age = 1000;
        Mob by = b.mob(EntityType.PORCO, 2, 0), cow = b.mob(EntityType.JACARE, -2, 0);
        for (Living v : new Living[]{b.p, cow}) {
            v.maxHp = v.hp = 100;
            v.invuln = 0;
            assertTrue(v.hurt(weak, a, null, 0));
            assertTrue(v.hurt(DamageType.CORPO, c, by, .4), "o forte passa");
            assertEquals(100 - c, v.hp, .01, "vale o mais forte, sem somar");
            assertFalse(v.hurt(DamageType.CORPO, c, by, .4), "o mesmo golpe nao conta de novo");
            assertFalse(v.hurt(weak, a, null, 0));
            assertEquals(100 - c, v.hp, .01);
            v.invuln = 0;
            assertTrue(v.hurt(weak, a, null, 0), "passada a folga, volta a doer");
        }
        s.stop();
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"VULTO", "CASCA_OCA", "LAMACENTO", "FORNALHEIRO", "GUARDIAO_BURITI", "SENHOR_BRASEIRO", "MAE_BREU", "ESPINHACO", "BRASINO", "TOCO_VIVO"})
    void t110_espinhoNaoBlinda(EntityType k, @TempDir Path d) throws Exception {
        double[] lost = new double[2];
        for (int mode = 0; mode < 2; mode++) {
            GameServer s = Bot.server(d.resolve("m" + mode));
            Bot b = Bot.join(s, "Ana").arena();
            double x = Math.floor(b.p.x) + .5, y = b.p.y, z = Math.floor(b.p.z) + .5;
            b.p.age = 1000;
            s.time = 18000;
            // sem a tocha do comeco: o Vulto recua da luz ate perder a paciencia, e isso e sorte
            java.util.Arrays.fill(b.p.inv.slots, null);
            if (mode == 1) b.p.world.set((int) Math.floor(x), (int) y, (int) Math.floor(z), Blocks.XIQUE);
            Mob m = b.mob(k, 3, 0);
            m.persistent = true;
            for (int t = 0; t < 600; t++) {
                m.target = b.p;
                b.p.pos(x, y, z);
                b.p.hp = b.p.maxHp;
                b.p.food = b.p.water = 20;
                m.hp = m.maxHp;
                b.tick(1);
                lost[mode] += b.p.maxHp - b.p.hp;
            }
            s.stop();
        }
        assertTrue(lost[0] > 10, k + " nem feriu: " + lost[0]);
        assertTrue(lost[1] > lost[0] * .75, k + " tirou " + lost[0] + " sem espinho e so " + lost[1] + " com ele");
    }

    @ParameterizedTest
    @ValueSource(floats = {1, 2, 5, 10, 20, 50, 100, 400, 900, 5000})
    void t110_quemRenasceTemFolgaInteira(float amount, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        b.p.age = 1000;
        b.p.invuln = 0;
        b.p.hurt(DamageType.VAZIO, 9999, null, 0);
        assertFalse(b.p.alive());
        b.send(new Packets.RespawnReq());
        b.tick(2);
        assertTrue(b.p.alive());
        b.p.age = 1000;
        float hp = b.p.hp;
        assertFalse(b.p.hurt(DamageType.CORPO, amount, null, 0));
        assertEquals(hp, b.p.hp);
        s.stop();
    }
}
