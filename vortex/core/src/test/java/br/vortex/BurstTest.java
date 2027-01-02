package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Passos que a rede segura e entrega de uma vez: valem como se tivessem chegado um a um. */
class BurstTest {
    private static Bot top(GameServer s, int steps) {
        Bot b = Bot.join(s, "Ana").arena();
        s.config.difficulty = 0;
        for (int i = 0; i <= 11; i++) for (int dz = -1; dz <= 1; dz++) for (int y = 0; y < 10; y++) b.p.world.set(b.bx() + i, b.by() + y, b.bz() + dz, y < steps - i ? Blocks.PEDRA : Blocks.AR);
        b.p.pos(b.p.x, b.p.y + steps, b.p.z);
        b.p.resetFall();
        b.tick(10);
        b.p.hp = b.p.maxHp;
        return b;
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {1, 2, 3, 4, 5, 6})
    void t30_descerAEscadaDeUmaVezNaoMachuca(int steps, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = top(s, steps);
        double x = b.p.x, y = b.p.y, z = b.p.z;
        for (int i = 1; i <= steps; i++) {
            b.send(new Packets.Move(x + i - .1, y - i + 1, z, 0, 0, 0));
            b.send(new Packets.Move(x + i, y - i, z, 0, 0, 1));
        }
        b.tick(3);
        assertEquals(x + steps, b.p.x, .01, "andou");
        assertEquals(b.p.maxHp, b.p.hp, .01, "degrau nao e tombo");
        s.stop();
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {4, 5, 6, 7})
    void t30_tomboDeVerdadeMachucaUmaVez(int high, @TempDir Path d) throws Exception {
        float[] lost = new float[2];
        for (int k = 0; k < 2; k++) {
            GameServer s = Bot.server(d.resolve("" + k));
            Bot b = top(s, high);
            double x = b.p.x, y = b.p.y, z = b.p.z;
            for (int i = 1; i <= 2; i++) {
                b.send(new Packets.Move(x + i * 5, y, z, 0, 0, 0));
                b.tick(8);
            }
            for (int i = 1; i <= high; i++) {
                b.send(new Packets.Move(x + 10, y - i, z, 0, 0, i == high ? 1 : 0));
                if (k == 0) b.tick(1);
            }
            b.tick(3);
            lost[k] = b.p.maxHp - b.p.hp;
            s.stop();
        }
        assertTrue(lost[0] > 0, "machuca");
        assertEquals(lost[0], lost[1], .3, "em rajada, o mesmo dano");
    }
}
