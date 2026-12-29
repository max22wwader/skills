package br.vortex.net;

import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import java.io.DataInput;
import java.io.DataOutput;
import java.io.IOException;
import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.reflect.RecordComponent;
import java.util.Map;
import java.util.HashMap;

/** Serializa os registros de {@link Packets} campo a campo. O indice da classe e o byte de tipo. */
public final class Codec {
    private Codec() {}

    /** Limite de elementos por vetor, contra mensagens maliciosas. */
    private static final int MAX = 1 << 20;

    private record Shape(int id, Class<?>[] types, MethodHandle[] get, MethodHandle make) {}

    private static final Shape[] SHAPES;
    private static final Map<Class<?>, Shape> BY_CLASS = new HashMap<>();

    static {
        try {
            var lookup = MethodHandles.lookup();
            Class<?>[] all = Packets.ALL;
            SHAPES = new Shape[all.length];
            for (int i = 0; i < all.length; i++) {
                RecordComponent[] rc = all[i].getRecordComponents();
                Class<?>[] t = new Class<?>[rc.length];
                MethodHandle[] g = new MethodHandle[rc.length];
                for (int j = 0; j < rc.length; j++) {
                    t[j] = rc[j].getType();
                    g[j] = lookup.unreflect(rc[j].getAccessor());
                }
                SHAPES[i] = new Shape(i, t, g, lookup.unreflectConstructor(all[i].getDeclaredConstructor(t)));
                BY_CLASS.put(all[i], SHAPES[i]);
            }
        } catch (ReflectiveOperationException e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    public static void write(DataOutput o, Packet p) throws IOException {
        Shape s = BY_CLASS.get(p.getClass());
        o.writeByte(s.id);
        try {
            for (int i = 0; i < s.types.length; i++) put(o, s.types[i], s.get[i].invoke(p));
        } catch (IOException e) {
            throw e;
        } catch (Throwable e) {
            throw new IOException("falha ao serializar " + p.getClass().getSimpleName(), e);
        }
    }

    public static Packet read(DataInput in) throws IOException {
        int id = in.readUnsignedByte();
        if (id >= SHAPES.length) throw new IOException("pacote desconhecido: " + id);
        Shape s = SHAPES[id];
        Object[] a = new Object[s.types.length];
        for (int i = 0; i < a.length; i++) a[i] = get(in, s.types[i]);
        try {
            return (Packet) s.make.invokeWithArguments(a);
        } catch (Throwable e) {
            throw new IOException("pacote invalido: " + id, e);
        }
    }

    private static void put(DataOutput o, Class<?> t, Object v) throws IOException {
        if (t == int.class) o.writeInt((Integer) v);
        else if (t == double.class) o.writeDouble((Double) v);
        else if (t == float.class) o.writeFloat((Float) v);
        else if (t == boolean.class) o.writeBoolean((Boolean) v);
        else if (t == long.class) o.writeLong((Long) v);
        else if (t == String.class) o.writeUTF((String) v);
        else if (t == byte[].class) {
            byte[] b = (byte[]) v;
            o.writeInt(b.length);
            o.write(b);
        } else if (t == int[].class) {
            int[] b = (int[]) v;
            o.writeInt(b.length);
            for (int x : b) o.writeInt(x);
        } else if (t == double[].class) {
            double[] b = (double[]) v;
            o.writeInt(b.length);
            for (double x : b) o.writeDouble(x);
        } else if (t == String[].class) {
            String[] b = (String[]) v;
            o.writeInt(b.length);
            for (String x : b) o.writeUTF(x);
        } else if (t == ItemStack.class) item(o, (ItemStack) v);
        else if (t == ItemStack[].class) {
            ItemStack[] b = (ItemStack[]) v;
            o.writeInt(b.length);
            for (ItemStack x : b) item(o, x);
        } else throw new IOException("tipo sem codec: " + t);
    }

    private static Object get(DataInput in, Class<?> t) throws IOException {
        if (t == int.class) return in.readInt();
        if (t == double.class) return in.readDouble();
        if (t == float.class) return in.readFloat();
        if (t == boolean.class) return in.readBoolean();
        if (t == long.class) return in.readLong();
        if (t == String.class) return in.readUTF();
        if (t == ItemStack.class) return item(in);
        int n = in.readInt();
        if (n < 0 || n > MAX) throw new IOException("vetor invalido: " + n);
        if (t == byte[].class) {
            byte[] b = new byte[n];
            in.readFully(b);
            return b;
        }
        if (t == int[].class) {
            int[] b = new int[n];
            for (int i = 0; i < n; i++) b[i] = in.readInt();
            return b;
        }
        if (t == double[].class) {
            double[] b = new double[n];
            for (int i = 0; i < n; i++) b[i] = in.readDouble();
            return b;
        }
        if (t == String[].class) {
            String[] b = new String[n];
            for (int i = 0; i < n; i++) b[i] = in.readUTF();
            return b;
        }
        if (t == ItemStack[].class) {
            ItemStack[] b = new ItemStack[n];
            for (int i = 0; i < n; i++) b[i] = item(in);
            return b;
        }
        throw new IOException("tipo sem codec: " + t);
    }

    private static void item(DataOutput o, ItemStack s) throws IOException {
        o.writeShort(s == null ? -1 : s.item().id);
        if (s == null) return;
        o.writeByte(s.count());
        o.writeShort(s.wear());
        o.writeByte(s.plus());
    }

    private static ItemStack item(DataInput in) throws IOException {
        int id = in.readShort();
        if (id < 0) return null;
        if (id >= Items.count()) throw new IOException("item invalido: " + id);
        return new ItemStack(Items.of(id), in.readUnsignedByte(), in.readUnsignedShort(), in.readUnsignedByte());
    }
}
