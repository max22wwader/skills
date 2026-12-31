package br.vortex.item;

import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.SplittableRandom;

/** Tabelas de saque configuraveis: "chave = item:min:max:chance, ...". */
public final class Loot {
    private Loot() {}

    public record Entry(Item item, int min, int max, float chance) {}

    private static volatile Map<String, List<Entry>> tables = load(null);

    /** Tabela embutida, com substituicoes opcionais de um arquivo externo. */
    public static Map<String, List<Entry>> load(Path override) {
        Properties p = new Properties();
        try (Reader r = new InputStreamReader(Loot.class.getResourceAsStream("/drops.properties"), StandardCharsets.UTF_8)) {
            p.load(r);
            if (override != null && Files.exists(override)) try (Reader o = br.vortex.server.ServerConfig.text(override)) {
                p.load(o);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        Map<String, List<Entry>> m = new HashMap<>();
        for (String k : p.stringPropertyNames()) try {
            m.put(k, parse(p.getProperty(k)));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("drops.properties, linha \"" + k + "\": " + (e instanceof NumberFormatException ? "há um número inválido" : e.getMessage()), e);
        }
        return m;
    }

    public static void configure(Path override) {
        tables = load(override);
    }

    static List<Entry> parse(String v) {
        List<Entry> l = new ArrayList<>();
        for (String e : v.split(",")) {
            String[] f = e.trim().split(":");
            if (f.length < 4) continue;
            Item it = Items.find(f[0]);
            if (it == null) throw new IllegalArgumentException("item desconhecido na tabela de saque: " + f[0]);
            int a = Integer.parseInt(f[1]), b = Integer.parseInt(f[2]);
            l.add(new Entry(it, Math.min(a, b), Math.max(a, b), Float.parseFloat(f[3])));
        }
        return l;
    }

    public static List<Entry> table(String key) {
        return tables.getOrDefault(key, List.of());
    }

    public static List<ItemStack> roll(String key, SplittableRandom r) {
        List<ItemStack> l = new ArrayList<>();
        for (Entry e : table(key)) {
            if (r.nextDouble() >= e.chance) continue;
            int n = e.min + r.nextInt(e.max - e.min + 1);
            if (n > 0) l.add(new ItemStack(e.item, n));
        }
        return l;
    }

    public static void fill(Container c, String key, SplittableRandom r) {
        List<ItemStack> l = roll(key, r);
        // bau de construcao nunca decepciona por completo
        if (l.isEmpty() && !table(key).isEmpty()) l = List.of(new ItemStack(table(key).get(0).item, Math.max(1, table(key).get(0).min)));
        for (ItemStack s : l) {
            while (s != null) {
                int n = Math.min(s.count(), s.item().maxStack), i = r.nextInt(c.slots.length);
                for (int t = 0; t < c.slots.length && c.slots[i] != null; t++) i = (i + 1) % c.slots.length;
                if (c.slots[i] != null) return;
                c.slots[i] = s.withCount(n);
                s = s.withCount(s.count() - n);
            }
        }
    }
}
