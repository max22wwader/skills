package br.vortex.web;

import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import java.io.DataInput;
import java.io.DataOutput;
import java.io.IOException;

/** Campos compostos de Pacotes, no mesmo formato de br.vortex.net.Codec. */
final class Fields {
    private Fields() {}

    static void put(DataOutput o, byte[] v) throws IOException {
        o.writeInt(v.length);
        o.write(v);
    }

    static void put(DataOutput o, int[] v) throws IOException {
        o.writeInt(v.length);
        for (int x : v) o.writeInt(x);
    }

    static void put(DataOutput o, double[] v) throws IOException {
        o.writeInt(v.length);
        for (double x : v) o.writeDouble(x);
    }

    static void put(DataOutput o, String[] v) throws IOException {
        o.writeInt(v.length);
        for (String x : v) o.writeUTF(x);
    }

    static void put(DataOutput o, ItemStack[] v) throws IOException {
        o.writeInt(v.length);
        for (ItemStack x : v) put(o, x);
    }

    static void put(DataOutput o, ItemStack s) throws IOException {
        o.writeShort(s == null ? -1 : s.item().id);
        if (s == null) return;
        o.writeByte(s.count());
        o.writeShort(s.wear());
        o.writeByte(s.plus());
    }

    static byte[] bytes(DataInput in) throws IOException {
        byte[] b = new byte[in.readInt()];
        in.readFully(b);
        return b;
    }

    static int[] ints(DataInput in) throws IOException {
        int[] b = new int[in.readInt()];
        for (int i = 0; i < b.length; i++) b[i] = in.readInt();
        return b;
    }

    static double[] doubles(DataInput in) throws IOException {
        double[] b = new double[in.readInt()];
        for (int i = 0; i < b.length; i++) b[i] = in.readDouble();
        return b;
    }

    static String[] texts(DataInput in) throws IOException {
        String[] b = new String[in.readInt()];
        for (int i = 0; i < b.length; i++) b[i] = in.readUTF();
        return b;
    }

    static ItemStack[] stacks(DataInput in) throws IOException {
        ItemStack[] b = new ItemStack[in.readInt()];
        for (int i = 0; i < b.length; i++) b[i] = stack(in);
        return b;
    }

    static ItemStack stack(DataInput in) throws IOException {
        int id = in.readShort();
        return id < 0 ? null : new ItemStack(Items.of(id), in.readUnsignedByte(), in.readUnsignedShort(), in.readUnsignedByte());
    }
}
