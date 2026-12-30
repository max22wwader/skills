package br.vortex.rpg;

import java.util.Arrays;

/** Aparencia do jogador: uma opcao por parte. So enfeite, nunca muda regra. Imutavel. */
public final class Look {
    /** Uma opcao; from = conquista que a libera, ou null se ja vem livre. */
    public record Option(String nome, int color, Achievement from) {}

    public enum Slot {
        PELE("Pele", true, tones(0xe8b48c, 0xd8a47a, 0xb07a52, 0x8a5a3c, 0x6a4230, 0x4e3022, 0xf4cfae, 0x3a231a)),
        ROSTO("Rosto", false, o("Liso"), o("Bigode"), o("Barba curta"), o("Barba cheia"), o("Cavanhaque"), o("Sardas"), o("Bochechas rosadas"), o("Pintura de guerra", Achievement.CEM_MONSTROS)),
        OLHOS("Olhos", true, tones(0x2a1a12, 0x6a4226, 0x3f7a4a, 0x3a6fa8, 0x8a8f96, 0xb8862a)),
        CABELO("Cabelo", false, o("Curto"), o("Careca"), o("Longo"), o("Rabo de cavalo"), o("Crespo volumoso"), o("Tranças"), o("Moicano"), o("Coque")),
        COR_CABELO("Cor do cabelo", true, tones(0x17100e, 0x3a2418, 0x6a4226, 0xa87238, 0x8a2f1c, 0xd8d0c8, 0xe0c070, 0x3a6fa8, 0xc04a7a)),
        ROUPA("Roupa de cima", false, o("Poncho tecido"), o("Camisa crua"), o("Colete de couro"), o("Listrada"), o("Bata bordada"), o("Gibão de vaqueiro", Achievement.CRIADOR), o("Casaco de mascate", Achievement.MASCATE), o("Manto do Breu", Achievement.BREU)),
        COR_ROUPA("Cor da roupa", true, CLOTH()),
        COR_DETALHE("Cor do detalhe", true, CLOTH()),
        CALCA("Calça", false, o("Curta de lida"), o("Comprida"), o("Bermuda"), o("Saia longa"), o("Remendada"), o("Perneira bordada", Achievement.ANDARILHO)),
        COR_CALCA("Cor da calça", true, tones(0x6a5638, 0x4a3a2e, 0x2e3a34, 0x5a5048, 0x3a3444, 0x2f4a6a, 0x8a3a2a, 0xe8dcc0)),
        CALCADO("Calçado", false, o("Botina"), o("Descalço"), o("Sandália"), o("Bota alta"), o("Galocha", Achievement.CANOEIRO)),
        COR_CALCADO("Cor do calçado", true, tones(0x6b4a30, 0x2a1c14, 0x9a6a40, 0x3a3a3e, 0xb8452a, 0x2f7f4b)),
        LUVA("Luvas", false, o("Sem luvas"), o("Sem dedos"), o("De couro"), o("De ferreiro", Achievement.FERREIRO)),
        COR_LUVA("Cor das luvas", true, tones(0x6b4a30, 0x2a1c14, 0xb8452a, 0x2f7f4b, 0xe8dcc0)),
        CHAPEU("Chapéu", false, o("Palha"), o("Sem chapéu"), o("Vaqueiro"), o("Boné"), o("Touca de lã"), o("Lenço"), o("Capacete de mina", Achievement.PROFUNDEZA), o("Coroa de flores", Achievement.POMAR), o("Chifres de brasa", Achievement.SENHOR)),
        COR_CHAPEU("Cor do chapéu", true, tones(0xe2c27c, 0x6b4a30, 0x2a1c14, 0xb8452a, 0x2f7f4b, 0x2f4a6a, 0xe8dcc0, 0x7a3a6a)),
        CAPA("Capa", false, o("Sem capa"), o("Curta", Achievement.PRIMEIRA_NOITE), o("De viagem", Achievement.LUGARES), o("De penas", Achievement.CUME), o("Do Guardião", Achievement.GUARDIAO), o("Da Lua de Brasa", Achievement.LUA_BRASA), o("Lendária", Achievement.INTOCADO)),
        COR_CAPA("Cor da capa", true, CLOTH()),
        ACESSORIO("Acessório", false, o("Embornal"), o("Nenhum"), o("Óculos"), o("Cachecol"), o("Mochila", Achievement.TRES_ALDEIAS), o("Colar de presas", Achievement.CACADOR), o("Bebê de Batata", Achievement.BATATA), o("Asas de mariposa", Achievement.TODAS_ESPECIES)),
        TITULO("Título", false, o("Sem título"), o("Viajante"), o("Lavrador", Achievement.LAVRADOR), o("Pedreiro", Achievement.PEDREIRO), o("Pescador de Lonjuras", Achievement.LUGARES_10), o("Mestre da Forja", Achievement.MESTRE), o("Mão Amiga", Achievement.MAO_AMIGA), o("Bicho do Mato", Achievement.ESPECIES), o("Lenda da Mata", Achievement.CEM_MONSTROS), o("Vento do Braseiro", Achievement.RETORNO), o("Intocado", Achievement.INTOCADO));

        public final String nome;
        /** Lista de cores em vez de formas. */
        public final boolean palette;
        public final Option[] options;

        Slot(String n, boolean palette, Option... o) {
            nome = n;
            this.palette = palette;
            options = o;
        }

        private static Option o(String n) { return new Option(n, 0, null); }
        private static Option o(String n, Achievement a) { return new Option(n, 0, a); }
        private static Option[] tones(int... c) { return Arrays.stream(c).mapToObj(x -> new Option("", x, null)).toArray(Option[]::new); }
        private static Option[] CLOTH() { return tones(0xb8452a, 0xe0a030, 0x2f7f4b, 0x7a3a6a, 0xd9572f, 0x8a2a3a, 0x5a7a3a, 0xf0e4c8, 0x2f4a6a, 0x3a8a9a, 0x2a2628, 0xc04a7a); }
    }

    private static final Slot[] SLOTS = Slot.values();
    private final byte[] v;

    private Look(byte[] v) { this.v = v; }

    public int get(Slot s) { return v[s.ordinal()]; }
    public Option option(Slot s) { return s.options[get(s)]; }
    public int color(Slot s) { return option(s).color; }

    public Look with(Slot s, int i) {
        byte[] n = v.clone();
        n[s.ordinal()] = (byte) Math.floorMod(i, s.options.length);
        return new Look(n);
    }

    /** Aparencia de quem nunca escolheu: sai do nome, igual a das versoes anteriores. */
    public static Look of(String name) {
        int h = name.hashCode() * 0x9E3779B1;
        h ^= h >>> 15;
        return new Look(new byte[SLOTS.length]).with(Slot.PELE, Math.floorMod(h, 6)).with(Slot.COR_CALCA, Math.floorMod(h >> 9, 5)).with(Slot.COR_CABELO, Math.floorMod(h >> 14, 6))
                .with(Slot.COR_ROUPA, Math.floorMod(h >> 4, 8)).with(Slot.COR_DETALHE, Math.floorMod((h >> 4) + 1 + Math.floorMod(h >> 19, 7), 8));
    }

    /** Texto curto: um caractere por parte. Partes novas entram no fim e valem 0 em textos antigos. */
    public String code() {
        StringBuilder b = new StringBuilder();
        for (byte x : v) b.append(Character.forDigit(x, 36));
        return b.toString();
    }

    /** Le um codigo de qualquer origem; o que nao existe vira a primeira opcao. Null se nao for um codigo. */
    public static Look parse(String s) {
        if (s == null || s.isEmpty() || s.length() > 64) return null;
        byte[] n = new byte[SLOTS.length];
        for (int i = 0; i < s.length(); i++) {
            int d = Character.digit(s.charAt(i), 36);
            if (d < 0) return null;
            if (i < n.length && d < SLOTS[i].options.length) n[i] = (byte) d;
        }
        return new Look(n);
    }

    @Override
    public boolean equals(Object o) { return o instanceof Look l && Arrays.equals(v, l.v); }
    @Override
    public int hashCode() { return Arrays.hashCode(v); }
    @Override
    public String toString() { return code(); }
}
