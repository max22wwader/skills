package br.vortex.server;

import br.vortex.item.Items;
import java.io.IOException;
import java.io.Reader;
import java.io.StringReader;
import java.io.Writer;
import java.nio.ByteBuffer;
import java.nio.channels.Channels;
import java.nio.channels.FileChannel;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Properties;
import java.util.Set;

/** Regras do mundo. Ficam em regras.properties dentro da pasta do mundo e podem ser editadas a mao. */
public final class ServerConfig {
    public String name = "Novo Mundo";
    public long seed;
    public GameMode mode = GameMode.SOBREVIVENCIA;
    /** 0 pacifico, 1 facil, 2 normal, 3 dificil. */
    public int difficulty = 2;
    public boolean thirst = true, temperature = true, keepInventory, pvp = true;
    /** Cada um ve os outros no mapa e na bussola; quem se agacha some. */
    public boolean friends = true;
    public int viewDistance = 12, maxPlayers = 8;
    /** Itens que evitam a morte, na ordem de preferencia, e o descanso entre usos em segundos. */
    public List<String> reviveItems = new ArrayList<>(List.of("figa_guine", "tocha_ritual", "escudo_sentinela", "lanterna_almas", "lamparina_vo", "totem_batata"));
    public int reviveRest = 300;
    public final Set<String> ops = new LinkedHashSet<>(), banned = new LinkedHashSet<>();

    /** Arquivo que alguem pode ter editado: UTF-8, com ou sem marca no comeco, ou a codificacao antiga do Windows. */
    public static Reader text(Path f) throws IOException {
        byte[] b = Files.readAllBytes(f);
        String s;
        try {
            s = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(b)).toString();
        } catch (CharacterCodingException e) {
            s = new String(b, StandardCharsets.ISO_8859_1);
        }
        return new StringReader(s.startsWith("\ufeff") ? s.substring(1) : s);
    }

    public static ServerConfig load(Path dir) throws IOException {
        Path f = dir.resolve("regras.properties");
        if (!Files.exists(f)) return new ServerConfig();
        Properties p = new Properties();
        try (Reader r = text(f)) {
            p.load(r);
        } catch (IllegalArgumentException e) {
            throw new IOException("regras.properties ilegível", e);
        }
        return read(p);
    }

    /** Regras ja lidas; o que falta ou esta errado vale o padrao. */
    public static ServerConfig read(Properties p) {
        ServerConfig c = new ServerConfig();
        c.name = p.getProperty("nome", c.name);
        c.seed = num(p, "semente", 0);
        c.mode = GameMode.of((int) num(p, "modo", 0));
        c.difficulty = Math.clamp(num(p, "dificuldade", 2), 0, 3);
        c.thirst = flag(p, "sede", true);
        c.temperature = flag(p, "temperatura", true);
        c.keepInventory = flag(p, "manter_inventario", false);
        c.pvp = flag(p, "pvp", true);
        c.friends = flag(p, "amigos_no_mapa", true);
        c.viewDistance = Math.clamp(num(p, "distancia_visao", 12), 3, 24);
        c.maxPlayers = Math.clamp(num(p, "max_jogadores", 8), 1, 64);
        if (p.containsKey("renascimento.itens")) {
            c.reviveItems = new ArrayList<>(split(p.getProperty("renascimento.itens")));
            c.reviveItems.removeIf(k -> Items.find(k) == null);
        }
        c.reviveRest = Math.clamp(num(p, "renascimento.descanso", 300), 0, 86400);
        c.ops.addAll(split(p.getProperty("operadores", "")));
        c.banned.addAll(split(p.getProperty("banidos", "")));
        return c;
    }

    public void save(Path dir) throws IOException {
        Properties p = new Properties();
        p.setProperty("nome", name);
        p.setProperty("semente", String.valueOf(seed));
        p.setProperty("modo", String.valueOf(mode.ordinal()));
        p.setProperty("dificuldade", String.valueOf(difficulty));
        p.setProperty("sede", String.valueOf(thirst));
        p.setProperty("temperatura", String.valueOf(temperature));
        p.setProperty("manter_inventario", String.valueOf(keepInventory));
        p.setProperty("pvp", String.valueOf(pvp));
        p.setProperty("amigos_no_mapa", String.valueOf(friends));
        p.setProperty("distancia_visao", String.valueOf(viewDistance));
        p.setProperty("max_jogadores", String.valueOf(maxPlayers));
        p.setProperty("renascimento.itens", String.join(",", reviveItems));
        p.setProperty("renascimento.descanso", String.valueOf(reviveRest));
        p.setProperty("operadores", String.join(",", ops));
        p.setProperty("banidos", String.join(",", banned));
        Files.createDirectories(dir);
        Path t = dir.resolve("regras.properties.tmp");
        try (FileChannel k = FileChannel.open(t, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING, StandardOpenOption.WRITE)) {
            Writer w = Channels.newWriter(k, StandardCharsets.UTF_8);
            p.store(w, "Regras deste mundo de Vortex");
            w.flush();
            // no disco antes da troca: uma queda de energia nao pode deixar as regras vazias
            k.force(false);
        }
        Files.move(t, dir.resolve("regras.properties"), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
    }

    private static List<String> split(String s) {
        List<String> l = new ArrayList<>();
        for (String x : s.split(",")) if (!x.isBlank()) l.add(x.trim());
        return l;
    }

    private static long num(Properties p, String k, long d) {
        try {
            return Long.parseLong(p.getProperty(k, String.valueOf(d)).trim());
        } catch (NumberFormatException e) {
            return d;
        }
    }

    private static boolean flag(Properties p, String k, boolean d) {
        return Boolean.parseBoolean(p.getProperty(k, String.valueOf(d)).trim());
    }
}
