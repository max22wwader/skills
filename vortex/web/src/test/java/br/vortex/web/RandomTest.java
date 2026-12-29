package br.vortex.web;

import static org.junit.jupiter.api.Assertions.assertEquals;

import br.vortex.web.emu.java.util.TSplittableRandom;
import java.util.SplittableRandom;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** O sorteio do navegador precisa repetir o do Java numero por numero. */
class RandomTest {
    @ParameterizedTest
    @ValueSource(longs = {0, 1, -1, 42, 7, 31337, Long.MIN_VALUE, Long.MAX_VALUE, 123456789012345L, -987654321L})
    void t47_mesmaSequenciaDoJava(long seed) {
        var a = new SplittableRandom(seed);
        var b = new TSplittableRandom(seed);
        for (int i = 1; i < 5000; i++) {
            assertEquals(a.nextLong(), b.nextLong());
            assertEquals(a.nextInt(), b.nextInt());
            assertEquals(a.nextInt(i), b.nextInt(i));
            assertEquals(a.nextInt(1 << 30 | i), b.nextInt(1 << 30 | i));
            assertEquals(a.nextInt(-i, i * 3), b.nextInt(-i, i * 3));
            assertEquals(a.nextDouble(), b.nextDouble());
            assertEquals(a.nextFloat(), b.nextFloat());
            assertEquals(a.nextBoolean(), b.nextBoolean());
            if (i % 50 == 0) {
                a = a.split();
                b = b.split();
            }
        }
    }
}
