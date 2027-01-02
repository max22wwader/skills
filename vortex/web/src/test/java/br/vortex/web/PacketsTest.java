package br.vortex.web;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Codec;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.lang.reflect.RecordComponent;
import java.util.Arrays;
import java.util.Random;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** O codificador gerado para o navegador fala exatamente o formato do programa, em todos os pacotes. */
class PacketsTest {
    static Stream<Class<?>> kinds() { return Arrays.stream(Packets.class.getDeclaredClasses()).filter(Packet.class::isAssignableFrom); }

    private static ItemStack stack(Random r) { return r.nextInt(4) == 0 ? null : new ItemStack(Items.of(1 + r.nextInt(Items.count() - 1)), 1 + r.nextInt(60), r.nextInt(9), r.nextInt(5)); }

    private static Object value(Class<?> t, Random r) {
        int n = r.nextInt(6);
        if (t == int.class) return r.nextInt();
        if (t == double.class) return r.nextGaussian() * 1000;
        if (t == float.class) return r.nextFloat() * 100;
        if (t == boolean.class) return r.nextBoolean();
        if (t == long.class) return r.nextLong();
        if (t == String.class) return "ação " + r.nextInt(999);
        if (t == ItemStack.class) return stack(r);
        if (t == byte[].class) {
            byte[] b = new byte[n];
            r.nextBytes(b);
            return b;
        }
        if (t == int[].class) return r.ints(n).toArray();
        if (t == double[].class) return r.doubles(n).toArray();
        if (t == String[].class) return r.ints(n).mapToObj(i -> "ç" + i).toArray(String[]::new);
        if (t == ItemStack[].class) return r.ints(n).mapToObj(i -> stack(r)).toArray(ItemStack[]::new);
        throw new AssertionError(t);
    }

    private interface Write { void to(DataOutputStream o, Packet p) throws Exception; }

    private static byte[] bytes(Write w, Packet p) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        w.to(new DataOutputStream(b), p);
        return b.toByteArray();
    }

    @ParameterizedTest
    @MethodSource("kinds")
    void t53_mesmoFormatoDoPrograma(Class<?> k) throws Exception {
        Random r = new Random(k.getSimpleName().hashCode());
        RecordComponent[] f = k.getRecordComponents();
        Class<?>[] types = Arrays.stream(f).map(RecordComponent::getType).toArray(Class<?>[]::new);
        for (int i = 0; i < 30; i++) {
            Packet p = (Packet) k.getDeclaredConstructor(types).newInstance(Arrays.stream(types).map(t -> value(t, r)).toArray());
            byte[] java = bytes(Codec::write, p);
            assertArrayEquals(java, bytes(Pacotes::write, p));
            DataInputStream in = new DataInputStream(new ByteArrayInputStream(java));
            Packet back = Pacotes.read(in);
            assertEquals(k, back.getClass());
            assertEquals(0, in.available());
            assertArrayEquals(java, bytes(Codec::write, back));
        }
        assertTrue(k.isRecord());
    }
}
