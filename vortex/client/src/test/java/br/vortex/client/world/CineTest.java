package br.vortex.client.world;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** O ceu da cena de sono chega na mesma hora em que o servidor acorda o jogador. */
class CineTest {
    private static Cine lie(long time) {
        Cine c = new Cine();
        c.sleep(0, 0, 0, time);
        return c;
    }

    @ParameterizedTest
    @ValueSource(longs = {0, 200, 3000, 6000, 12000, 12500, 24000 * 7 + 9000})
    void t64_cochiloTerminaNoEntardecer(long time) {
        Cine c = lie(time);
        assertTrue(c.nap);
        double was = 0;
        for (int i = 0; i <= Cine.NAP; i++) {
            double now = c.lapse(0);
            assertTrue(now >= was, "o ceu nao volta");
            was = now;
            c.tick();
        }
        assertEquals(12900, (time + was) % 24000, 1);
    }

    @ParameterizedTest
    @ValueSource(longs = {13001, 18000, 23100, 24000 * 3 + 14000})
    void t64_sonoTerminaNoAmanhecer(long time) {
        Cine c = lie(time);
        assertFalse(c.nap);
        for (int i = 0; i < Cine.NAP; i++) c.tick();
        assertEquals(200, (time + c.lapse(0)) % 24000, 1);
    }

    @Test
    void t64_cochiloEscureceAntesDeAcordar() {
        Cine c = lie(9000);
        for (int i = 0; i < Cine.NAP; i++) c.tick();
        assertTrue(c.dark(0) > .95 && c.holds());
    }
}
