package br.vortex.client.map;

import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.Shape;
import br.vortex.world.World;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.Deflater;
import java.util.zip.DeflaterOutputStream;
import java.util.zip.InflaterInputStream;

/** Mapa do que o jogador ja viu: folhas de 256x256 blocos, uma cor por coluna, guardadas numa Shelf. */
public final class WorldMap {
    public static final int SIDE = 256;
    /** Cores dos marcos, na ordem mostrada na tela. */
    public static final int[] PALETTE = {0xfff2c14e, 0xffe0553a, 0xff5fbf5a, 0xff4ab0d8, 0xffb07ae0, 0xfff08ac0, 0xfff4ead2, 0xff8a94a0};
    public static final int MAX_MARKS = 500, MAX_NAME = 24;
    private static final String MARKS = "marcos.txt";
    public static final String DEATH = "Última queda";
    private static final int MAGIC = 0x56584d32, OLD = 0x56584d31, KEEP = 160;
    private static final int WATER = 0x3f86b4;

    /** Lugar marcado pelo jogador. */
    public static final class Mark {
        public final int dim, x, y, z;
        public String name;
        public int color;
        public boolean shown = true;

        public Mark(int dim, int x, int y, int z, String name, int color) {
            this.dim = dim;
            this.x = x;
            this.y = y;
            this.z = z;
            this.name = clean(name);
            this.color = Math.floorMod(color, PALETTE.length);
        }

        public int argb() { return PALETTE[color]; }
    }

    private static final class Sheet {
        final int[] px;
        /** Bioma de cada chunk mais um; 0 = nao se sabe. */
        final byte[] land;
        boolean dirty;

        Sheet(int[] px, byte[] land) {
            this.px = px;
            this.land = land;
        }
    }

    private record Key(int dim, int x, int z) {}

    private final Shelf shelf;
    private final int[] top;
    private final boolean[] tinted;
    private final LinkedHashMap<Key, Sheet> sheets = new LinkedHashMap<>(64, .75f, true);
    public final List<Mark> marks = new ArrayList<>();
    /** Sobe a cada mudanca visivel. */
    public int version;
    /** A ultima vista ficou com folhas por ler; chame de novo. */
    public boolean partial;
    private int budget = Integer.MAX_VALUE;
    private long nextSave;

    /** top: cor media do topo de cada bloco (alfa 0 = nao aparece no mapa); tinted: multiplica pela cor do capim do bioma. */
    public WorldMap(Shelf shelf, int[] top, boolean[] tinted) {
        this.shelf = shelf;
        this.top = top;
        this.tinted = tinted;
        readMarks();
    }

    // ---- desenho das colunas

    /** Anota os chunks novos ou alterados, no maximo max por chamada. */
    public int absorb(World w, java.util.Set<Long> queue, int max) {
        int n = 0;
        for (var i = queue.iterator(); i.hasNext() && n < max; ) {
            long k = i.next();
            i.remove();
            Chunk c = w.chunk(MathX.keyX(k), MathX.keyZ(k));
            if (c == null) continue;
            paint(w, c);
            n++;
        }
        if (n > 0) version++;
        return n;
    }

    private void paint(World w, Chunk c) {
        Sheet s = sheet(w.dim, c.cx >> 4, c.cz >> 4, true);
        Chunk north = w.chunk(c.cx, c.cz - 1);
        int ox = (c.cx & 15) << 4, oz = (c.cz & 15) << 4;
        for (int x = 0; x < 16; x++) {
            int before = north == null ? -1 : surface(north, x, 15);
            for (int z = 0; z < 16; z++) {
                int y = surface(c, x, z);
                s.px[(oz + z) * SIDE + ox + x] = color(c, x, y, z, before);
                before = y;
            }
        }
        s.land[(c.cz & 15) << 4 | c.cx & 15] = (byte) (c.biome(8, 8).ordinal() + 1);
        s.dirty = true;
    }

    /** Bloco mais alto que aparece no mapa, ou -1. */
    public int surface(Chunk c, int x, int z) {
        int y = c.height() - 1;
        while (y >= 0 && top[c.get(x, y, z) & 1023] >>> 24 == 0) y--;
        return y;
    }

    private int color(Chunk c, int x, int y, int z, int north) {
        if (y < 0) return 0xff0a0d0c;
        int id = c.get(x, y, z) & 1023, rgb = top[id];
        double k = 1;
        if (id == Blocks.AGUA.id) {
            int depth = 0;
            while (depth < 24 && y - depth > 0 && (c.get(x, y - depth, z) & 1023) == Blocks.AGUA.id) depth++;
            rgb = WATER;
            k = 1.12 - depth * .024;
        } else {
            if (tinted[id]) rgb = mul(rgb, c.biome(x, z).grass);
            // encosta voltada para o norte clara, para o sul escura
            if (north >= 0) k += MathX.clamp((y - north) * .09, -.32, .26);
            k *= .86 + MathX.clamp((y - 64) / 420., -.12, .24);
        }
        return 0xff000000 | scale(rgb, k);
    }

    static int mul(int a, int b) { return (a >> 16 & 255) * (b >> 16 & 255) / 255 << 16 | (a >> 8 & 255) * (b >> 8 & 255) / 255 << 8 | (a & 255) * (b & 255) / 255; }

    static int scale(int c, double k) { return (int) MathX.clamp((c >> 16 & 255) * k, 0, 255) << 16 | (int) MathX.clamp((c >> 8 & 255) * k, 0, 255) << 8 | (int) MathX.clamp((c & 255) * k, 0, 255); }

    // ---- leitura

    /** Cor da coluna; 0 se nunca foi vista. */
    public int at(int dim, int x, int z) {
        Sheet s = sheet(dim, x >> 8, z >> 8, false);
        return s == null ? 0 : s.px[(z & 255) << 8 | x & 255];
    }

    /** Bioma do chunk que contem a coluna, ou null se nunca foi visto (ou veio de um mapa antigo). */
    public Biome biome(int dim, int x, int z) {
        Sheet s = sheet(dim, x >> 8, z >> 8, false);
        int b = s == null ? 0 : s.land[(z >> 4 & 15) << 4 | x >> 4 & 15];
        return b < 1 || b > Biome.values().length ? null : Biome.of(b - 1);
    }

    /** Uma mancha continua do mesmo bioma dentro da vista; (x,z) fica sempre dentro dela. */
    public record Region(Biome biome, int x, int z, int chunks) {}

    /** Manchas com ao menos min chunks na janela, da maior para a menor. */
    public List<Region> regions(int dim, double x0, double z0, double x1, double z1, int min) {
        int cx = MathX.floor(x0) >> 4, cz = MathX.floor(z0) >> 4, w = (MathX.floor(x1) >> 4) - cx + 1, h = (MathX.floor(z1) >> 4) - cz + 1;
        List<Region> out = new ArrayList<>();
        if (w < 1 || h < 1 || (long) w * h > 1 << 18) return out;
        byte[] g = new byte[w * h];
        for (int j = 0; j < h; j++) {
            Sheet s = null;
            for (int i = 0; i < w; i++) {
                if (i == 0 || (cx + i & 15) == 0) s = sheet(dim, cx + i >> 4, cz + j >> 4, false);
                if (s != null) g[j * w + i] = s.land[(cz + j & 15) << 4 | cx + i & 15];
            }
        }
        int[] q = new int[w * h];
        for (int k = 0; k < g.length; k++) {
            byte b = g[k];
            if (b < 1 || b > Biome.values().length) continue;
            int n = 0;
            long sx = 0, sz = 0;
            q[n++] = k;
            g[k] = 0;
            for (int i = 0; i < n; i++) {
                int x = q[i] % w, z = q[i] / w;
                sx += x;
                sz += z;
                if (x > 0 && g[q[i] - 1] == b) g[q[n++] = q[i] - 1] = 0;
                if (x < w - 1 && g[q[i] + 1] == b) g[q[n++] = q[i] + 1] = 0;
                if (z > 0 && g[q[i] - w] == b) g[q[n++] = q[i] - w] = 0;
                if (z < h - 1 && g[q[i] + w] == b) g[q[n++] = q[i] + w] = 0;
            }
            if (n < min) continue;
            double mx = (double) sx / n, mz = (double) sz / n, best = 1e18;
            int at = k;
            for (int i = 0; i < n; i++) {
                double d = Math.pow(q[i] % w - mx, 2) + Math.pow(q[i] / w - mz, 2);
                if (d < best) {
                    best = d;
                    at = q[i];
                }
            }
            out.add(new Region(Biome.of(b - 1), (cx + at % w << 4) + 8, (cz + at / w << 4) + 8, n));
        }
        out.sort((a, b) -> b.chunks - a.chunks);
        return out;
    }

    /** Quantos chunks uma mancha precisa ter para o nome caber nela, com step blocos por ponto. */
    public static int fits(double step) { return Math.max(4, (int) Math.ceil(5200 * step * step / 256)); }

    /** Preenche uma imagem de w por h, com o canto superior esquerdo em (x0,z0) e step/down blocos por ponto na horizontal/vertical. */
    public void view(int[] out, int w, int h, int dim, double x0, double z0, double step, double down) {
        Arrays.fill(out, 0, w * h, 0);
        budget = 8;
        partial = false;
        for (int j = 0; j < h; j++) {
            int z = MathX.floor(z0 + (j + .5) * down), last = Integer.MIN_VALUE;
            Sheet s = null;
            for (int i = 0; i < w; i++) {
                int x = MathX.floor(x0 + (i + .5) * step);
                if (x >> 8 != last) {
                    last = x >> 8;
                    s = sheet(dim, last, z >> 8, false);
                }
                if (s != null) out[j * w + i] = s.px[(z & 255) << 8 | x & 255];
            }
        }
        budget = Integer.MAX_VALUE;
    }

    /** Folha da memoria ou do disco. As que nao existem tambem ficam lembradas, para nao procurar de novo. */
    private Sheet sheet(int dim, int x, int z, boolean create) {
        Key k = new Key(dim, x, z);
        Sheet s = sheets.get(k);
        if (s == null && !sheets.containsKey(k)) {
            boolean there = shelf.has(file(k));
            if (there && budget-- <= 0) {
                partial = true;
                return null;
            }
            s = there ? read(k) : null;
            sheets.put(k, s);
            trim();
        }
        if (s == null && create) {
            s = new Sheet(new int[SIDE * SIDE], new byte[256]);
            sheets.put(k, s);
        }
        return s;
    }

    private void trim() {
        // ausentes custam quase nada; so as folhas de verdade contam
        int real = 0;
        for (Sheet s : sheets.values()) if (s != null) real++;
        for (var i = sheets.entrySet().iterator(); i.hasNext() && (real > KEEP || sheets.size() > 20000); ) {
            Map.Entry<Key, Sheet> e = i.next();
            if (e.getValue() != null) {
                write(e.getKey(), e.getValue());
                real--;
            }
            i.remove();
        }
    }

    // ---- disco

    private static String file(Key k) { return "d" + k.dim + "." + k.x + "." + k.z + ".map"; }

    private Sheet read(Key k) {
        String f = file(k);
        try (var in = new DataInputStream(new InflaterInputStream(new ByteArrayInputStream(shelf.get(f))))) {
            int kind = in.readInt();
            if (kind != MAGIC && kind != OLD) throw new IOException("formato desconhecido");
            byte[] b = in.readNBytes(SIDE * SIDE * 3);
            byte[] land = kind == MAGIC ? in.readNBytes(256) : new byte[256];
            if (b.length != SIDE * SIDE * 3 || land.length != 256 || in.read() != -1) throw new IOException("tamanho errado");
            int[] px = new int[SIDE * SIDE];
            for (int i = 0; i < px.length; i++) {
                int c = (b[i * 3] & 255) << 16 | (b[i * 3 + 1] & 255) << 8 | b[i * 3 + 2] & 255;
                px[i] = c == 0 ? 0 : 0xff000000 | c;
            }
            return new Sheet(px, land);
        } catch (IOException e) {
            // so um desenho: a area volta a aparecer quando for visitada
            System.err.println("Folha do mapa ignorada (" + f + "): " + e.getMessage());
            return null;
        }
    }

    private void write(Key k, Sheet s) {
        if (!s.dirty) return;
        byte[] b = new byte[SIDE * SIDE * 3];
        for (int i = 0; i < s.px.length; i++) {
            b[i * 3] = (byte) (s.px[i] >> 16);
            b[i * 3 + 1] = (byte) (s.px[i] >> 8);
            b[i * 3 + 2] = (byte) s.px[i];
        }
        Deflater d = new Deflater(Deflater.BEST_SPEED);
        try {
            var o = new ByteArrayOutputStream(1 << 15);
            try (var out = new DataOutputStream(new DeflaterOutputStream(o, d))) {
                out.writeInt(MAGIC);
                out.write(b);
                out.write(s.land);
            }
            shelf.put(file(k), o.toByteArray());
            s.dirty = false;
        } catch (IOException e) {
            System.err.println("Mapa não guardado: " + e.getMessage());
        } finally {
            d.end();
        }
    }

    /** Guarda no maximo uma folha por chamada, a cada dois segundos, para nao prender o quadro. */
    public void idle(long now) {
        if (now < nextSave) return;
        nextSave = now + 2_000_000_000L;
        for (var e : sheets.entrySet()) if (e.getValue() != null && e.getValue().dirty) {
            write(e.getKey(), e.getValue());
            return;
        }
    }

    public void close() {
        sheets.forEach((k, s) -> { if (s != null) write(k, s); });
    }

    // ---- marcos

    static String clean(String s) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) b.append(s.charAt(i) < ' ' || s.charAt(i) == 127 || s.charAt(i) == ';' ? ' ' : s.charAt(i));
        s = b.toString().strip();
        if (s.isEmpty()) s = "Marco";
        return s.length() > MAX_NAME ? s.substring(0, MAX_NAME) : s;
    }

    /** Altura de um marco novo: a de quem marca, no proprio lugar, na agua ou onde o chao ainda nao chegou; a do chao, no resto. */
    public static int level(World w, double px, double py, double pz, int x, int z) {
        int g = MathX.floor(px) == x && MathX.floor(pz) == z ? -1 : w.ground(x, z);
        return g < 1 ? MathX.floor(py) : g;
    }

    public Mark mark(Mark m) {
        if (marks.size() >= MAX_MARKS) return null;
        marks.add(m);
        saveMarks();
        return m;
    }

    /** Guarda so o ultimo lugar em que o jogador caiu. */
    public void death(int dim, int x, int y, int z) {
        marks.removeIf(m -> m.name.equals(DEATH));
        mark(new Mark(dim, x, y, z, DEATH, 1));
    }

    /** Marco de viagem tocado pela primeira vez. */
    public void travel(int dim, int x, int y, int z, String name) {
        for (Mark m : marks) if (m.dim == dim && m.x == x && m.y == y && m.z == z) return;
        mark(new Mark(dim, x, y, z, name, 3));
    }

    public void remove(Mark m) {
        marks.remove(m);
        saveMarks();
    }

    public void saveMarks() {
        StringBuilder b = new StringBuilder();
        for (Mark m : marks) {
            m.name = clean(m.name);
            b.append(m.dim).append(';').append(m.x).append(';').append(m.y).append(';').append(m.z).append(';').append(m.color).append(';').append(m.shown).append(';').append(m.name).append('\n');
        }
        version++;
        try {
            shelf.put(MARKS, b.toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            System.err.println("Marcos não guardados: " + e.getMessage());
        }
    }

    private void readMarks() {
        if (!shelf.has(MARKS)) return;
        try {
            for (String l : new String(shelf.get(MARKS), StandardCharsets.UTF_8).split("\n")) {
                String[] p = l.split(";", 7);
                if (p.length < 7 || marks.size() >= MAX_MARKS) continue;
                try {
                    Mark m = new Mark(Integer.parseInt(p[0]), Integer.parseInt(p[1]), Integer.parseInt(p[2]), Integer.parseInt(p[3]), p[6], Integer.parseInt(p[4]));
                    m.shown = Boolean.parseBoolean(p[5]);
                    marks.add(m);
                } catch (NumberFormatException e) {
                    System.err.println("Marco ilegível ignorado");
                }
            }
        } catch (IOException e) {
            System.err.println("Marcos não lidos: " + e.getMessage());
        }
    }

    /** Bloco que o mapa mostra: plantas, tochas e o ar ficam de fora. */
    public static boolean drawn(br.vortex.world.Block b) { return b.shape != Shape.AIR && b.shape != Shape.CROSS && (b.solid || b.fluid()); }
}
