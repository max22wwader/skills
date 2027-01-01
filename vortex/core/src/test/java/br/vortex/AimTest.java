package br.vortex;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

/** Quem atira mira onde o jogador esta, e so quando da para ver. */
class AimTest {
    private static Mob foe(Bot b, EntityType t, double dx, double dz) {
        b.p.age = 1000;
        b.p.world.server.time = 18000;
        Mob m = b.mob(t, dx, dz);
        m.persistent = true;
        m.target = b.p;
        return m;
    }

    /** Ciclos em que a pessoa, presa no lugar, foi ferida. */
    private static int wounds(Bot b, Mob m, double x, double y, double z, int ticks) {
        int n = 0;
        for (int t = 0; t < ticks; t++) {
            b.p.pos(x, y, z);
            b.p.hp = b.p.maxHp;
            b.p.food = b.p.water = 20;
            b.p.effects.clear();
            m.hp = m.maxHp;
            b.tick(1);
            if (b.p.hp < b.p.maxHp - .5) n++;
        }
        return n;
    }

    @ParameterizedTest
    @CsvSource({"ESPINHACO,8,0", "ESPINHACO,0,-8", "ESPINHACO,-6,5", "BRASINO,8,0", "BRASINO,0,8", "BRASINO,-5,-6", "ESPINHACO,10.5,0", "BRASINO,0,-10.5", "MAE_BREU,-10.5,0", "MAE_BREU,8,0", "MAE_BREU,0,-8", "MAE_BREU,6,6", "MAE_BREU,-7,4"})
    void t109_empurraoAntigoNaoEntortaAMira(EntityType k, double dx, double dz, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        double x = b.p.x, y = b.p.y, z = b.p.z;
        Mob m = foe(b, k, dx, dz);
        Mob side = b.mob(EntityType.PORCO, dz / 4, -dx / 4);
        b.p.invuln = 0;
        assertTrue(b.p.hurt(DamageType.CORPO, 1, side, .9), "o empurrao de lado");
        side.removed = true;
        int n = wounds(b, m, x, y, z, 600);
        assertTrue(n >= 7, k + " acertou so " + n + " tiros em 30 s");
        s.stop();
    }

    @ParameterizedTest
    @EnumSource(value = EntityType.class, names = {"ESPINHACO", "BRASINO", "MAE_BREU"})
    void t109_naoFicaAtirandoNaParede(EntityType k, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int x = (int) Math.floor(b.p.x), y = (int) b.p.y, z = (int) Math.floor(b.p.z);
        for (int i = -4; i <= 4; i++) for (int h = 0; h < 4; h++) w.set(x + 3, y + h, z + i, Blocks.PEDRA);
        Mob m = foe(b, k, 8, 0);
        int n = wounds(b, m, x + .5, y, z + .5, 900);
        assertTrue(n >= 2, k + " ficou atras da parede em " + (m.x - x) + "," + (m.z - z) + " e acertou " + n);
        s.stop();
    }

    @ParameterizedTest
    @CsvSource({"1,0", "0,1", "-1,0", "0,-1", "1,1", "-1,1", "2,1", "1,-2", "-2,-1", "-1,2"})
    void t109_todoEmpurraoTemAMesmaForca(double dx, double dz, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        b.p.age = 1000;
        Mob m = b.mob(EntityType.PORCO, dx, dz);
        double first = 0;
        for (int i = 0; i < 6; i++) {
            b.p.hp = b.p.maxHp;
            b.p.invuln = 0;
            b.p.hurt(DamageType.CORPO, 1, m, .42);
            b.pump();
            Packets.Push p = b.last(Packets.Push.class);
            double v = Math.hypot(p.vx(), p.vz());
            if (i == 0) first = v;
            assertEquals(first, v, 1e-4, "golpe " + i);
            assertTrue(p.vx() * dx <= 1e-6 && p.vz() * dz <= 1e-6, "para longe de quem bateu");
        }
        s.stop();
    }

    @ParameterizedTest
    @CsvSource({"4,0", "5,0", "6,0", "8,0", "10,0", "4,5", "5,5", "6,5", "8,5", "10,5"})
    void t109_guardiaoAlcancaQuemSobe(int high, int far, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        int x = (int) Math.floor(b.p.x), y = (int) b.p.y, z = (int) Math.floor(b.p.z);
        for (int h = 0; h < high; h++) b.p.world.set(x, y + h, z, Blocks.PEDRA);
        Mob m = foe(b, EntityType.GUARDIAO_BURITI, far + 2, 0);
        int n = wounds(b, m, x + .5, y + high, z + .5, 600);
        assertTrue(n >= 3, "acertou " + n + " vezes a " + high + " blocos de altura");
        s.stop();
    }
}
