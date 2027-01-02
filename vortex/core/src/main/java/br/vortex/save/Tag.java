package br.vortex.save;

import br.vortex.item.Container;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import java.io.DataInput;
import java.io.DataOutput;
import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Arvore de dados com nomes, tolerante a campos novos ou ausentes entre versoes. */
public final class Tag {
    private final Map<String, Object> m = new LinkedHashMap<>();

    public Tag put(String k, Object v) {
        if (v != null) m.put(k, v);
        return this;
    }

    public Tag drop(String k) {
        m.remove(k);
        return this;
    }

    public int i(String k, int d) { return m.get(k) instanceof Number n ? n.intValue() : d; }
    public long l(String k, long d) { return m.get(k) instanceof Number n ? n.longValue() : d; }
    /** Numero invalido no arquivo vale o padrao: solto no mundo, ele se espalharia por quem chega perto. */
    public double d(String k, double d) { return m.get(k) instanceof Number n && Double.isFinite(n.doubleValue()) ? n.doubleValue() : d; }
    public float f(String k, float d) { return m.get(k) instanceof Number n && Float.isFinite(n.floatValue()) ? n.floatValue() : d; }
    public String s(String k, String d) { return m.get(k) instanceof String s ? s : d; }
    public boolean b(String k, boolean d) { return m.get(k) instanceof Boolean b ? b : d; }
    public byte[] bytes(String k) { return m.get(k) instanceof byte[] b ? b : null; }
    public int[] ints(String k) { return m.get(k) instanceof int[] b ? b : new int[0]; }
    public Tag tag(String k) { return m.get(k) instanceof Tag t ? t : null; }
    public boolean has(String k) { return m.containsKey(k); }

    public List<Tag> list(String k) {
        List<Tag> o = new ArrayList<>();
        if (m.get(k) instanceof List<?> l) for (Object e : l) if (e instanceof Tag t) o.add(t);
        return o;
    }

    public void write(DataOutput o) throws IOException {
        o.writeShort(m.size());
        for (var e : m.entrySet()) {
            o.writeUTF(e.getKey());
            Object v = e.getValue();
            switch (v) {
                case Integer x -> { o.writeByte(1); o.writeInt(x); }
                case Long x -> { o.writeByte(2); o.writeLong(x); }
                case Double x -> { o.writeByte(3); o.writeDouble(x); }
                case Float x -> { o.writeByte(4); o.writeFloat(x); }
                case String x -> { o.writeByte(5); o.writeUTF(x); }
                case Boolean x -> { o.writeByte(6); o.writeBoolean(x); }
                case byte[] x -> { o.writeByte(7); o.writeInt(x.length); o.write(x); }
                case int[] x -> { o.writeByte(8); o.writeInt(x.length); for (int q : x) o.writeInt(q); }
                case Tag x -> { o.writeByte(9); x.write(o); }
                case List<?> x -> { o.writeByte(10); o.writeInt(x.size()); for (Object q : x) ((Tag) q).write(o); }
                default -> throw new IOException("tipo nao suportado: " + v.getClass());
            }
        }
    }

    public static Tag read(DataInput in) throws IOException {
        Tag t = new Tag();
        int n = in.readUnsignedShort();
        for (int i = 0; i < n; i++) {
            String k = in.readUTF();
            Object v = switch (in.readByte()) {
                case 1 -> in.readInt();
                case 2 -> in.readLong();
                case 3 -> in.readDouble();
                case 4 -> in.readFloat();
                case 5 -> in.readUTF();
                case 6 -> in.readBoolean();
                case 7 -> { byte[] b = new byte[size(in)]; in.readFully(b); yield b; }
                case 8 -> { int[] b = new int[size(in)]; for (int j = 0; j < b.length; j++) b[j] = in.readInt(); yield b; }
                case 9 -> read(in);
                case 10 -> { int c = size(in); List<Tag> l = new ArrayList<>(); for (int j = 0; j < c; j++) l.add(read(in)); yield l; }
                default -> throw new IOException("salvamento com tipo desconhecido em " + k);
            };
            t.m.put(k, v);
        }
        return t;
    }

    private static int size(DataInput in) throws IOException {
        int n = in.readInt();
        if (n < 0 || n > 1 << 26) throw new IOException("tamanho invalido: " + n);
        return n;
    }

    // ---- itens, gravados pela chave textual para sobreviver a mudancas de ids

    public static Tag stack(ItemStack s) {
        Tag t = new Tag().put("i", s.item().key).put("n", s.count());
        if (s.wear() > 0) t.put("w", s.wear());
        if (s.plus() > 0) t.put("p", s.plus());
        return t;
    }

    public static ItemStack stack(Tag t) {
        Item it = t == null ? null : Items.find(t.s("i", ""));
        int n = t == null ? 0 : t.i("n", 1);
        if (it == null || n <= 0) return null;
        // o arquivo pode ter sido editado: nivel que a forja nao conhece derrubaria quem a abrisse
        ItemStack s = new ItemStack(it, Math.min(n, it.maxStack), Math.max(0, t.i("w", 0)), it.durability > 0 ? Math.clamp(t.i("p", 0), 0, ItemStack.MAX_PLUS) : 0);
        return it.durability > 0 && s.wear() >= s.maxWear() ? new ItemStack(it, s.count(), s.maxWear() - 1, s.plus()) : s;
    }

    public static List<Tag> items(Container c) {
        List<Tag> l = new ArrayList<>();
        for (int i = 0; i < c.slots.length; i++) if (c.slots[i] != null) l.add(stack(c.slots[i]).put("s", i));
        return l;
    }

    public static void items(Container c, List<Tag> l) {
        for (Tag t : l) {
            int s = t.i("s", -1);
            if (s >= 0 && s < c.slots.length) c.slots[s] = stack(t);
        }
    }
}
