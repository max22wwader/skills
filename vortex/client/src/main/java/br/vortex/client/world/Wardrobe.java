package br.vortex.client.world;

import br.vortex.rpg.Achievement;
import br.vortex.rpg.Look;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/** Aparencias guardadas neste computador, valendo em todos os mundos. Quem grava o texto e o programa ou a pagina. */
public final class Wardrobe {
    public static final int MAX = 40, NAME = 24;

    public record Outfit(String name, Look look) {}

    /** Prontas, so para copiar. */
    public static final List<Outfit> READY = List.of(new Outfit("Tropeiro", Look.of("")), ready("Vaqueiro", "21001210103120210001"), ready("Lavradora", "3515047b362200530000"), ready("Pescador", "43315387241014450010"),
            ready("Mascate", "14523131410200370021"), ready("Cantadora", "56540413171400100030"));

    /** Abas do editor e as partes de cada uma. */
    public record Tab(String nome, Look.Slot... slots) {}

    public static final List<Tab> TABS = List.of(new Tab("Rosto", Look.Slot.PELE, Look.Slot.ROSTO, Look.Slot.OLHOS), new Tab("Cabelo", Look.Slot.CABELO, Look.Slot.COR_CABELO), new Tab("Chapéu", Look.Slot.CHAPEU, Look.Slot.COR_CHAPEU),
            new Tab("Roupa", Look.Slot.ROUPA, Look.Slot.COR_ROUPA, Look.Slot.COR_DETALHE), new Tab("Calça", Look.Slot.CALCA, Look.Slot.COR_CALCA), new Tab("Calçado", Look.Slot.CALCADO, Look.Slot.COR_CALCADO), new Tab("Luvas", Look.Slot.LUVA, Look.Slot.COR_LUVA),
            new Tab("Capa", Look.Slot.CAPA, Look.Slot.COR_CAPA), new Tab("Acessório", Look.Slot.ACESSORIO), new Tab("Título", Look.Slot.TITULO));

    /** Como obter uma opcao trancada; a conquista secreta nao se revela. */
    public static String how(Look.Option o) {
        Achievement a = o.from();
        return a == null ? "" : a.secret ? "Conquista secreta: descubra jogando." : "Conquista “" + a.nome + "”: " + a.desc;
    }

    /** O que a conquista libera, em palavras; vazio se nada. */
    public static String gift(Achievement a) {
        StringBuilder b = new StringBuilder();
        for (Look.Slot s : Look.Slot.values()) for (Look.Option o : s.options) if (o.from() == a) b.append(b.isEmpty() ? "" : ", ").append(s.nome).append(": ").append(o.nome());
        return b.toString();
    }

    /** Som do aviso: conquista toca conforme a raridade, o resto como sempre. */
    public static String chime(Session s, String key) {
        if (s == null) return key;
        if (key.equals("amanhece") && s.cine.nap) return "entardece";
        return key.equals("aviso") && !s.toasts.isEmpty() ? chime(s.toasts.getLast()) : key;
    }

    public static String chime(Session.Toast t) {
        if (t.kind() == 5) for (Achievement a : Achievement.values()) if (a.nome.equals(t.title())) return "feito_" + a.rarity.ordinal();
        return "aviso";
    }

    /** Quem nunca mexeu continua com a roupa que sai do proprio nome. */
    public void greet(String name) { if (version == 0 && saved.size() == 1 && look().equals(Look.of(""))) set(0, saved.get(0).name, Look.of(name)); }

    private static Outfit ready(String n, String code) { return new Outfit(n, Look.parse(code)); }

    public final List<Outfit> saved = new ArrayList<>();
    /** Conquistas ja obtidas em qualquer mundo: liberam enfeites em todos. */
    public final Set<Achievement> earned = EnumSet.noneOf(Achievement.class);
    private int current;
    /** Sobe a cada mudanca que precisa ser gravada. */
    public int version;

    public Wardrobe() { saved.add(new Outfit("Meu personagem", Look.of(""))); }

    public int current() { return current; }
    public Look look() { return saved.get(current).look; }
    public boolean free(Look.Option o) { return o.from() == null || earned.contains(o.from()); }

    /** Tira o que ainda esta trancado. */
    public Look allowed(Look l) {
        for (Look.Slot s : Look.Slot.values()) if (!free(l.option(s))) l = l.with(s, 0);
        return l;
    }

    public void use(int i) {
        if (i < 0 || i >= saved.size() || i == current) return;
        current = i;
        version++;
    }

    /** Guarda uma nova e passa a usa-la. Devolve false se a galeria esta cheia. */
    public boolean add(String name, Look l) {
        if (saved.size() >= MAX) return false;
        saved.add(new Outfit(clean(name), allowed(l)));
        current = saved.size() - 1;
        version++;
        return true;
    }

    public void set(int i, String name, Look l) {
        Outfit o = new Outfit(clean(name), allowed(l));
        if (i < 0 || i >= saved.size() || o.equals(saved.get(i))) return;
        saved.set(i, o);
        version++;
    }

    /** A ultima que sobra nao pode ser apagada. */
    public boolean remove(int i) {
        if (i < 0 || i >= saved.size() || saved.size() == 1) return false;
        saved.remove(i);
        if (current > i || current == saved.size()) current--;
        version++;
        return true;
    }

    public void earn(Achievement a) { if (earned.add(a)) version++; }

    private static String clean(String n) {
        n = n == null ? "" : n.replaceAll("\\p{Cntrl}", " ").strip();
        return n.isEmpty() ? "Sem nome" : n.length() > NAME ? n.substring(0, NAME) : n;
    }

    /** Uma linha por informacao; linha estragada e ignorada na leitura. */
    public String text() {
        StringBuilder b = new StringBuilder("vortex-aparencias 1\nusa " + current + "\n");
        for (Outfit o : saved) b.append("veste ").append(o.look.code()).append(' ').append(o.name).append('\n');
        for (Achievement a : earned) b.append("tem ").append(a.name()).append('\n');
        return b.toString();
    }

    public static Wardrobe parse(String text) {
        Wardrobe w = new Wardrobe();
        if (text == null) return w;
        List<Outfit> l = new ArrayList<>();
        int use = 0;
        for (String line : text.split("\n")) {
            String[] f = line.strip().split(" ", 3);
            if (f.length < 2) continue;
            switch (f[0]) {
                case "usa" -> { if (f[1].matches("\\d{1,3}")) use = Integer.parseInt(f[1]); }
                case "veste" -> {
                    Look k = Look.parse(f[1]);
                    if (k != null && l.size() < MAX) l.add(new Outfit(clean(f.length > 2 ? f[2] : ""), k));
                }
                case "tem" -> {
                    Achievement a = Achievement.find(f[1]);
                    if (a != null) w.earned.add(a);
                }
                default -> { }
            }
        }
        if (!l.isEmpty()) {
            w.saved.clear();
            for (Outfit o : l) w.saved.add(new Outfit(o.name, w.allowed(o.look)));
            w.current = Math.min(use, w.saved.size() - 1);
        }
        return w;
    }
}
