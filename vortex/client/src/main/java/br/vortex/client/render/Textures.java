package br.vortex.client.render;

import static br.vortex.client.render.Px.*;

import br.vortex.item.Item;
import br.vortex.item.Items;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Shape;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Pinta por codigo todas as texturas do jogo: blocos, peles, icones e particulas. */
public final class Textures {
    private final Map<String, Integer> index = new HashMap<>();
    /** Os icones que sao foto de um modelo 3D custam caro: so sao pintados quando alguem pede. */
    public final List<int[]> layers = new Late();
    private final Map<Integer, Item> late = new HashMap<>();

    private final class Late extends java.util.AbstractList<int[]> {
        private final List<int[]> made = new ArrayList<>();

        @Override
        public int[] get(int i) {
            int[] px = made.get(i);
            if (px == null) {
                made.set(i, px = Icons.paint(late.get(i)));
                late.remove(i);
            }
            return px;
        }

        @Override
        public boolean add(int[] px) { return made.add(px); }

        @Override
        public int size() { return made.size(); }
    }

    /** Ainda nao foi pintada; pedir a camada a pinta. */
    public boolean late(int layer) { return late.containsKey(layer); }
    /** Camadas por bloco: [id*3] topo, base, lado. */
    public final int[] block;
    /** Icone de cada item, ou -1 se o item e desenhado como bloco. */
    public final int[] icon;
    public final int[] stages;
    /** Primeira das camadas que emendam (ver Joins), ou -1. */
    public final int[] join;

    public Textures() { this(true); }

    /** all falso: so as camadas de bloco, com os mesmos numeros. E tudo que a montagem de malhas usa. */
    public Textures(boolean all) {
        block = new int[Blocks.count() * 3];
        stages = new int[Blocks.count()];
        join = new int[Blocks.count()];
        java.util.Arrays.fill(join, -1);
        // blocos primeiro: a malha guarda a camada em 10 bits
        for (Block b : Blocks.all()) {
            if (b.shape == Shape.AIR) continue;
            if (b.stages > 0) {
                for (int s = 0; s < b.stages; s++) {
                    int l = layer(b.key + "_" + s);
                    if (s == 0) stages[b.id] = l;
                }
                block[b.id * 3] = block[b.id * 3 + 1] = block[b.id * 3 + 2] = stages[b.id];
                continue;
            }
            if (b == Blocks.SACO_DORMIR || b == Blocks.FOGUEIRA_APAGADA) {
                // o nucleo ainda aponta para desenhos emprestados
                block[b.id * 3] = block[b.id * 3 + 1] = block[b.id * 3 + 2] = layer(b.key);
                continue;
            }
            block[b.id * 3] = layer(b.top);
            block[b.id * 3 + 1] = layer(b.bottom);
            block[b.id * 3 + 2] = layer(b.side);
        }
        for (Block b : Blocks.all()) {
            Joins.Mode m = Joins.mode(b);
            for (int i = 0; i < Joins.count(m); i++) {
                int l = add(b.side + "+" + i, Joins.paint(m, i));
                if (i == 0) join[b.id] = l;
            }
        }
        for (String k : new String[]{"franja", "polpa", "racha_0", "racha_1", "racha_2", "racha_3", "racha_4"}) layer(k);
        if (layers.size() > 1023) throw new IllegalStateException("texturas de bloco demais: " + layers.size());
        icon = new int[Items.count()];
        if (!all) return;
        for (String k : Skins.ALL) add(k, Skins.paint(k));
        for (String k : new String[]{"ponto", "brilho", "fumaca", "chama", "coracao", "estrela", "gota"}) add("fx_" + k, Icons.particle(k));
        for (Item i : Items.all()) {
            if (Solids.has(i)) {
                late.put(icon[i.id] = add("i_" + i.key, null), i);
                continue;
            }
            int[] px = i.key.equals("ar") ? null : Icons.paint(i);
            icon[i.id] = px == null ? -1 : add("i_" + i.key, px);
        }
    }

    private int add(String k, int[] px) {
        index.put(k, layers.size());
        layers.add(px);
        return layers.size() - 1;
    }

    public int layer(String k) {
        Integer i = index.get(k);
        return i != null ? i : add(k, paint(k));
    }

    /** Relevo, aspereza e metal de cada camada. */
    public List<int[]> materials() { return Materials.all(layers, index); }

    private String[] names;

    public int[] material(int layer) {
        if (names == null) {
            names = new String[layers.size()];
            index.forEach((k, i) -> names[i] = k);
        }
        return Materials.of(names[layer], layers.get(layer));
    }

    public int get(String k) {
        Integer i = index.get(k);
        if (i == null) throw new IllegalArgumentException("textura ausente: " + k);
        return i;
    }

    static int[] paint(String k) {
        switch (k) {
            case "vidro" -> { return Joins.glass(0); }
            case "arenito" -> { return Joins.sandstone(0, 0); }
            case "estante" -> { return Joins.shelf(0, 0); }
            default -> { }
        }
        Px t = new Px(k);
        if (k.startsWith("tronco_")) return k.endsWith("_topo") ? rings(t, k.substring(7, k.length() - 5)) : bark(t, k.substring(7));
        if (k.startsWith("tabua_")) return planks(t, wood(k.substring(6)));
        if (k.startsWith("folha_")) return leaves(t, k);
        if (k.startsWith("minerio_")) return ore(t, k);
        if (k.startsWith("fruto_")) return fruit(t, k);
        if (k.startsWith("racha_")) return cracks(t, k.charAt(6) - '0');
        if (k.matches(".*_[0-3]")) return crop(t, k.substring(0, k.length() - 2), k.charAt(k.length() - 1) - '0');
        int[] plant = Plants.paint(t, k);
        if (plant != null) return plant;
        switch (k) {
            // branca: a cor da fruta vem no vertice
            case "polpa" -> t.fill(0xffffff);
            case "pedra" -> stone(t, 0x6f7478, 0x7c8184, 0x888d8f, 0x959a9a);
            case "rocha_musgo" -> {
                stone(t, 0x5c625f, 0x686f6b, 0x747b76, 0x818883);
                for (int y = 0; y < 32; y++) for (int x = 0; x < 32; x++) if (t.fbm(x, y, 4, 9) > .5) t.set(x, y, steps(t.grain(x, y, 16, 5), 0x35552a, 0x446a30, 0x57813b));
            }
            case "granito" -> speck(stone(t, 0x7f7d85, 0x8f8d93, 0x9f9ca0, 0xaeaaac), 0x55525c, 0xcfc8c6, 60);
            case "calcario" -> stone(t, 0xb9ae95, 0xc6bca3, 0xd2c9b1, 0xddd5bf);
            case "basalto" -> stone(t, 0x33343c, 0x3d3e47, 0x474852, 0x53545e);
            case "rocha_raiz" -> roots(t);
            case "pedra_solta" -> cobble(t, 0x5d6165, 0x7a7f82, 0x8f9495, 0xa3a7a6);
            case "terra" -> soil(t, 0x5a3c27, 0x694730, 0x785339, 0x876044);
            case "terra_roxa" -> soil(t, 0x6d3222, 0x7e3b28, 0x8f4730, 0x9f553b);
            case "terra_rachada" -> cracked(t, 0xb38d63, 0xc19c71, 0xcda97f, 0x7c5c3d);
            case "terra_arada" -> t.fill((x, y) -> {
                int row = y % 8;
                return shade(ramp(t.grain(x, y, 8, 0), 0x3f2a1b, 0x553825, 0x674630), row < 3 ? .72 : row == 4 ? 1.18 : 1);
            });
            case "trilha" -> speck(soil(t, 0x8d6c48, 0x9a7852, 0xa7855d, 0xb3916a), 0x6d5236, 0xc9ab84, 40);
            case "lama" -> t.fill((x, y) -> {
                double n = t.grain(x, y, 4, 0);
                return n > .8 ? rgb(0x7a6f5c) : steps(n, 0x352d26, 0x40372e, 0x4b4136, 0x57503f);
            });
            case "areia" -> t.fill((x, y) -> {
                double w = Math.sin((y + t.noise(x, y, 4, 4, 3) * 7) * Math.PI / 4) * .5 + .5;
                return ramp(t.grain(x, y, 8, 0) * .65 + w * .35, 0xd9bd86, 0xe5cc97, 0xeed8a8, 0xf5e4bb);
            });
            case "cascalho" -> pebbles(t, 0x5f5a55, new int[]{0x8d8780, 0x9b938a, 0x7b7672, 0xa89e90, 0x857468});
            case "argila" -> t.fill((x, y) -> ramp(t.grain(x, y, 4, 0) * .6 + t.noise(x, y, 2, 16, 4) * .4, 0x9a7f77, 0xa98d83, 0xb89c91));
            case "agua" -> t.fill((x, y) -> ramp(t.grain(x, y, 4, 0), 0xb8c8cc, 0xd5e2e4, 0xf2fafa));
            case "lava" -> t.fill((x, y) -> {
                double n = Math.abs(t.fbm(x, y, 4, 0) - .5) * 5;
                return ramp(1 - n, 0x5a1206, 0xa52a08, 0xe8590c, 0xffa726, 0xffe082);
            });
            case "grama_topo", "grama_mata_topo", "grama_seca_topo" -> t.fill((x, y) -> {
                double n = t.grain(x, y, 8, 0) * .7 + t.r.nextDouble() * .3;
                return steps(n, 0xa9a9a9, 0xbdbdbd, 0xcdcdcd, 0xdedede, 0xf0f0f0);
            });
            case "grama_lado", "grama_mata_lado" -> soil(t, 0x5a3c27, 0x694730, 0x785339, 0x876044);
            case "grama_seca_lado" -> soil(t, 0x6d3222, 0x7e3b28, 0x8f4730, 0x9f553b);
            case "franja" -> {
                for (int x = 0; x < 32; x++) {
                    int h = 5 + (int) (t.noise(x, 0, 16, 1, 0) * 8);
                    for (int y = 0; y < h; y++) t.put(x, y, steps(1 - (double) y / h * .6 - t.r.nextDouble() * .25, 0x8c8c8c, 0xb0b0b0, 0xcfcfcf, 0xe8e8e8));
                }
            }
            case "pedra_lavrada" -> bricks(t, 16, 8, 0x4f5357, 0x7d8285, 0x8c9193, 0x9ba09f);
            case "pedra_musgo" -> {
                bricks(t, 16, 8, 0x434a43, 0x757c79, 0x848b87, 0x929994);
                for (int y = 0; y < 32; y++) for (int x = 0; x < 32; x++) if (t.fbm(x, y, 4, 9) + (y % 8 < 2 ? .1 : 0) > .58) t.set(x, y, steps(t.grain(x, y, 16, 5), 0x3e5f2c, 0x4f7535, 0x648d41));
            }
            case "tijolo" -> bricks(t, 16, 8, 0xcdb9a0, 0x9c4a31, 0xaa5538, 0xb96343);
            case "tijolo_brasa" -> {
                bricks(t, 16, 8, 0x1c1214, 0x4a2a2a, 0x573132, 0x64393a);
                for (int i = 0; i < 46; i++) {
                    int x = t.r.nextInt(32), y = t.r.nextInt(4) * 8;
                    t.set(x, y, rgb(0xff7a2a));
                }
            }
            case "telha" -> t.fill((x, y) -> {
                int row = y / 8, cx = (x + (row & 1) * 4) % 8;
                double c = Math.sin((cx + .5) / 8 * Math.PI);
                return shade(ramp(t.noise(x / 8, row, 8, 4, 2), 0xa8492c, 0xbd5a36, 0xcc6d45), .55 + c * .55 - (y % 8 == 7 ? .3 : 0) + (y % 8 == 0 ? .12 : 0));
            });
            case "taipa" -> {
                t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), 0xa9764a, 0xb88557, 0xc69566));
                for (int i = 0; i < 26; i++) {
                    int x = t.r.nextInt(32), y = t.r.nextInt(32), l = 2 + t.r.nextInt(4);
                    for (int j = 0; j < l; j++) t.set(x + j, y + (j >> 2), rgb(i % 3 == 0 ? 0x8a5d38 : 0xd9b27c));
                }
            }
            case "caiado" -> {
                t.fill((x, y) -> ramp(t.grain(x, y, 4, 0) * .7 + .3, 0xd8d0c0, 0xe9e3d5, 0xf6f2e8));
                for (int i = 0; i < 2; i++) crack(t, t.r.nextInt(32), t.r.nextInt(32), 7, 0xc2b8a6);
            }
            case "palha" -> t.fill((x, y) -> {
                int band = y / 8;
                double s = t.noise(x, band * 5, 32, 8, 1);
                return shade(ramp(s, 0xa98440, 0xc39b4f, 0xd8b464, 0xe6c97c), y % 8 == 7 ? .6 : y % 8 == 0 ? 1.1 : 1);
            });
            case "azulejo" -> tile(t);
            case "calcada" -> t.fill((x, y) -> {
                double w = Math.sin(x / 32.0 * Math.PI * 2) * 5;
                boolean dark = Math.floorMod((int) Math.floor(y + w), 16) < 8;
                int c = steps(t.lat2(x / 4, y / 4), dark ? 0x2b2d33 : 0xd6cfbf, dark ? 0x363941 : 0xe2dccd, dark ? 0x42454e : 0xeee9dc);
                return x % 4 == 3 || y % 4 == 3 ? shade(c, .8) : c;
            });
            case "mandacaru" -> t.fill((x, y) -> {
                double c = Math.abs(x % 8 - 3.5) / 4;
                int g = shade(ramp(t.grain(x, y, 8, 0), 0x3f7a45, 0x4d8c50, 0x5d9c5b), 1.12 - c * .5);
                return x % 8 == 0 && y % 5 == 2 ? rgb(0xf3ead0) : g;
            });
            case "mandacaru_topo" -> t.fill((x, y) -> {
                double d = Math.hypot(x - 15.5, y - 15.5), a = Math.atan2(y - 15.5, x - 15.5);
                return shade(rgb(0x5d9c5b), .75 + .35 * Math.abs(Math.cos(a * 4)) - (d > 11 ? .2 : 0));
            });
            case "bau" -> {
                planksInto(t, wood("ipe"));
                t.rect(0, 4, 31, 5, 0x33241a).rect(0, 12, 31, 13, 0x33241a).rect(0, 4, 1, 31, 0x8a7a5c).rect(30, 4, 31, 31, 0x8a7a5c).rect(0, 30, 31, 31, 0x33241a);
                t.rect(13, 9, 18, 17, 0xc9a24a).rect(14, 10, 17, 16, 0xe3c169).rect(15, 12, 16, 15, 0x3a2a1c);
            }
            case "bau_topo" -> {
                planksInto(t, wood("ipe"));
                t.rect(0, 0, 31, 1, 0x33241a).rect(0, 30, 31, 31, 0x33241a).rect(0, 0, 1, 31, 0x8a7a5c).rect(30, 0, 31, 31, 0x8a7a5c);
            }
            case "bancada" -> {
                planksInto(t, wood("ipe"));
                t.rect(0, 0, 31, 6, 0x6b4427).rect(0, 6, 31, 6, 0x3b2415).rect(2, 7, 5, 31, 0x7d5233).rect(26, 7, 29, 31, 0x7d5233);
                t.line(9, 12, 9, 24, 2, 0x8c6239).rect(7, 11, 12, 14, 0x9aa0a4).line(17, 12, 23, 24, 1.4, 0xb9bec2).line(17, 11, 19, 14, 2, 0x6b4427);
            }
            case "bancada_topo" -> {
                planksInto(t, wood("brasil"));
                t.rect(0, 0, 31, 1, 0x4a2a18).rect(0, 30, 31, 31, 0x4a2a18).rect(0, 0, 1, 31, 0x4a2a18).rect(30, 0, 31, 31, 0x4a2a18);
                for (int i = 0; i < 9; i++) t.line(4 + i * 3, 5, 4 + i * 3, i % 2 == 0 ? 9 : 7, .8, 0x2d1a10);
                t.line(8, 16, 22, 25, 1, 0x3b2415).line(20, 14, 10, 26, .8, 0x3b2415);
            }
            case "fornalha" -> {
                bricks(t, 16, 8, 0xb79c80, 0x8d4a35, 0x9b563c, 0xa96348);
                t.disc(16, 22, 10, 0x1d1210).rect(6, 22, 25, 30, 0x1d1210);
                for (int x = 8; x < 24; x++) {
                    int h = 3 + (int) (t.noise(x, 0, 10, 1, 4) * 8);
                    for (int y = 30 - h; y <= 30; y++) t.put(x, y, ramp((double) (30 - y) / h, 0xfff1a8, 0xffa726, 0xe8590c, 0x8c2407));
                }
            }
            case "forja" -> {
                stone(t, 0x33343c, 0x3d3e47, 0x474852, 0x53545e);
                t.rect(0, 0, 31, 9, 0x5b6068).rect(0, 0, 31, 1, 0x8b9199).rect(0, 9, 31, 9, 0x23242a).rect(10, 10, 21, 25, 0x4b5058).rect(5, 26, 26, 31, 0x5b6068).rect(5, 26, 26, 26, 0x8b9199);
                t.rect(14, 15, 17, 19, 0xff8f2e).rect(15, 16, 16, 18, 0xffd98a);
            }
            case "forja_topo" -> {
                t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), 0x535860, 0x626770, 0x737982));
                t.rect(0, 0, 31, 1, 0x8b9199).rect(0, 0, 1, 31, 0x8b9199).rect(30, 0, 31, 31, 0x2f3238).rect(0, 30, 31, 31, 0x2f3238).rect(11, 11, 20, 20, 0x3d4047);
            }
            case "altar" -> {
                bricks(t, 32, 16, 0x3c4147, 0x6d7377, 0x7b8184, 0x898f90);
                sigil(t, 16, 17, 8, 0x8fe3b0);
            }
            case "marco" -> {
                t.fill((x, y) -> shade(rgb(0x7b8184), .74 + t.fbm(x, y, 8, 3) * .5 - (x < 9 || x > 22 ? .1 : 0)));
                // rosa dos ventos entalhada, com o norte mais longo
                t.poly(0x2f6f68, 16, 5, 19, 15, 16, 26, 13, 15).poly(0x8ff0dc, 16, 6, 18, 15, 16, 16, 14, 15).poly(0x4fb8a6, 16, 25, 18, 16, 16, 15, 14, 16).line(10, 15.5, 22, 15.5, 1.4, 0x8ff0dc).disc(16, 15.5, 1.5, 0xffffff);
            }
            case "marco_topo" -> altarTop(t, 0x7b8184, 0x8ff0dc);
            case "altar_topo" -> altarTop(t, 0x7b8184, 0x8fe3b0);
            case "altar_buriti" -> altarTop(t, 0x6c7a5c, 0xa6f07a);
            case "altar_breu" -> altarTop(t, 0x35323f, 0xb07af0);
            case "altar_braseiro" -> altarTop(t, 0x40282a, 0xff8f2e);
            case "tocha", "tocha_ritual" -> torch(t, k.equals("tocha_ritual"));
            case "lanterna" -> lantern(t);
            case "lamparina" -> oilLamp(t);
            case "fogueira" -> t.fill((x, y) -> {
                int c = shade(rgb((x / 5 & 1) == 0 ? 0x5b3a22 : 0x493020), .8 + t.noise(x, y, 8, 16, 0) * .4);
                double f = t.fbm(x, y, 4, 7);
                return f > .56 ? ramp((f - .56) * 5, 0xe8590c, 0xffa726, 0xffe082) : c;
            });
            case "fogueira_apagada" -> t.fill((x, y) -> {
                double f = t.fbm(x, y, 4, 7);
                int c = shade(rgb((x / 5 & 1) == 0 ? 0x2c2523 : 0x1f1a19), .8 + t.noise(x, y, 8, 16, 0) * .5);
                return f > .54 ? ramp((f - .54) * 5, 0x6b6663, 0x8f8985, 0xb8b2ac) : c;
            });
            case "saco_dormir" -> t.fill((x, y) -> {
                int s = y & 15, c = s < 2 ? 0xeadfc2 : s < 4 ? 0x3f6f4a : s < 6 ? 0xeadfc2 : 0xb5482c;
                // costura em losango
                return shade(rgb(c), ((x + y & 7) == 0 || (x - y & 7) == 0 ? .8 : 1) * (.94 + t.noise(x, y, 8, 16, 0) * .1));
            });
            case "lume_azul" -> glow(t, 0x4aa3ff, 0xd6ecff);
            case "lume_verde" -> glow(t, 0x4fe07a, 0xe0ffe6);
            case "lume_rosa" -> glow(t, 0xff6fc0, 0xffe3f3);
            case "rocha_brasa" -> stone(t, 0x3a2426, 0x482d2e, 0x563637, 0x654142);
            case "solo_cinza" -> speck(t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), 0x4a4142, 0x5a5050, 0x6b605f, 0x7a6f6d)).p, 0x2d2526, 0xe07b3a, 26);
            case "cinza" -> t.fill((x, y) -> ramp(t.grain(x, y, 8, 0), 0x8b8583, 0x9b9592, 0xaba5a1));
            case "brasa_viva" -> t.fill((x, y) -> {
                double n = Math.abs(t.fbm(x, y, 4, 0) - .5) * 9;
                return n < 1 ? ramp(1 - n, 0xc03a0a, 0xff8f2e, 0xffe082) : ramp(t.grain(x, y, 8, 5), 0x2a1614, 0x3d201b, 0x522a22);
            });
            case "cristal_rubro" -> crystal(t, 0x7a1233, 0xb01e4a, 0xe04570, 0xff9bb4);
            case "pedra_vortice" -> t.fill((x, y) -> {
                double dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), s = Math.sin(a * 2 + d * .55);
                int base = ramp(t.grain(x, y, 8, 0), 0x2b2740, 0x373252, 0x453f66);
                return x == 0 || y == 0 || x == 31 || y == 31 ? shade(base, .65) : s > .82 && d < 15 ? ramp((s - .82) * 5, 0x6d55b8, 0xb79cff) : base;
            });
            case "portal" -> t.fill((x, y) -> ramp(t.grain(x, y, 4, 0), 0x3a1f78, 0x7a4fe0, 0xc9a8ff));
            case "rede" -> t.fill((x, y) -> {
                int s = (x / 4) % 5;
                int c = s == 0 ? 0xd9572f : s == 1 ? 0xf2c14e : s == 2 ? 0x2f8f6b : s == 3 ? 0xf4ead2 : 0x2f5f9a;
                return shade(rgb(c), (x + y & 1) == 0 ? 1 : .86);
            });
            case "porta" -> {
                planksInto(t, wood("brasil"));
                for (int x = 0; x < 32; x += 8) t.rect(x, 0, x, 31, 0x3b1d14);
                t.rect(0, 0, 31, 1, 0x3b1d14).rect(0, 14, 31, 17, 0x5a2c1d).rect(24, 20, 27, 23, 0xc9a24a);
            }
            case "escada_mao" -> {
                t.rect(4, 0, 7, 31, 0x8c6239).rect(24, 0, 27, 31, 0x8c6239).rect(4, 0, 4, 31, 0xa97b4c).rect(24, 0, 24, 31, 0xa97b4c);
                for (int y = 3; y < 32; y += 8) t.rect(2, y, 29, y + 2, 0xa97b4c).rect(2, y + 2, 29, y + 2, 0x6b4427);
            }
            default -> throw new IllegalArgumentException("sem receita de textura: " + k);
        }
        return t.p;
    }

    // ---- receitas

    static int[] wood(String k) {
        return switch (k) {
            case "ipe" -> new int[]{0x7a5230, 0x8f6239, 0xa27345, 0xb48552};
            case "palma" -> new int[]{0x9b7b4e, 0xae8d5c, 0xc09f6c, 0xcfb07e};
            case "mangue" -> new int[]{0x6a3b2c, 0x7c4735, 0x8e5540, 0x9f644d};
            case "araucaria" -> new int[]{0xa3825e, 0xb5946d, 0xc6a67e, 0xd6b98f};
            case "samauma" -> new int[]{0x8a8168, 0x9b9277, 0xaca388, 0xbdb499};
            case "carvao" -> new int[]{0x1f1a1c, 0x2a2426, 0x352e30, 0x42393a};
            default -> new int[]{0x8a2f1c, 0x9f3a24, 0xb3482f, 0xc65b3f};
        };
    }

    private static int[] stone(Px t, int... c) {
        t.fill((x, y) -> {
            double n = t.grain(x, y, 4, 0) * .75 + t.noise(x, y, 16, 16, 9) * .25;
            return steps(n, c);
        });
        for (int i = 0; i < 4; i++) crack(t, t.r.nextInt(32), t.r.nextInt(32), 5 + t.r.nextInt(6), Px.shade(c[0], .82) & 0xffffff);
        return t.p;
    }

    private static void crack(Px t, int x, int y, int n, int c) {
        for (int i = 0; i < n; i++) {
            t.set(x, y, rgb(c));
            t.set(x, y + 1, Px.shade(t.get(x, y + 1), 1.1));
            x += t.r.nextInt(2);
            y += t.r.nextInt(3) - 1;
        }
    }

    private static int[] speck(int[] p, int a, int b, int n) {
        java.util.SplittableRandom r = new java.util.SplittableRandom(a * 31L + b);
        for (int i = 0; i < n; i++) p[r.nextInt(p.length)] = rgb(i % 2 == 0 ? a : b);
        return p;
    }

    private static int[] soil(Px t, int... c) {
        t.fill((x, y) -> steps(t.grain(x, y, 8, 0) * .8 + t.r.nextDouble() * .2, c));
        for (int i = 0; i < 7; i++) {
            int x = t.r.nextInt(32), y = t.r.nextInt(32);
            t.set(x, y, rgb(0xa08a72));
            t.set(x + 1, y, rgb(0x8d7862));
            t.set(x, y + 1, Px.shade(rgb(c[0]), .8));
        }
        return t.p;
    }

    /** Celulas de Voronoi repetiveis; devolve {dist1, dist2, id}. */
    private static double[] cell(double[][] pts, int x, int y) {
        double a = 1e9, b = 1e9;
        int id = 0;
        for (int i = 0; i < pts.length; i++) {
            double dx = Math.abs(x - pts[i][0]), dy = Math.abs(y - pts[i][1]);
            dx = Math.min(dx, 32 - dx);
            dy = Math.min(dy, 32 - dy);
            double d = Math.hypot(dx, dy);
            if (d < a) {
                b = a;
                a = d;
                id = i;
            } else if (d < b) b = d;
        }
        return new double[]{a, b, id};
    }

    private static double[][] points(Px t, int g) {
        double[][] p = new double[g * g][];
        double s = 32.0 / g;
        for (int i = 0; i < g * g; i++) p[i] = new double[]{(i % g + .15 + t.r.nextDouble() * .7) * s, (i / g + .15 + t.r.nextDouble() * .7) * s};
        return p;
    }

    private static int[] cobble(Px t, int gap, int... c) {
        double[][] p = points(t, 4);
        return t.fill((x, y) -> {
            double[] d = cell(p, x, y);
            if (d[1] - d[0] < 1.5) return shade(rgb(gap), .7);
            double lx = x - p[(int) d[2]][0], ly = y - p[(int) d[2]][1];
            return shade(steps(((int) d[2] * 37 % 11) / 11.0, c), 1.06 - (lx + ly) * .022 + (t.noise(x, y, 16, 16, 3) - .5) * .16);
        }).p;
    }

    private static int[] pebbles(Px t, int gap, int[] c) {
        double[][] p = points(t, 7);
        return t.fill((x, y) -> {
            double[] d = cell(p, x, y);
            return d[1] - d[0] < .9 ? rgb(gap) : shade(rgb(c[(int) d[2] % c.length]), 1.15 - d[0] * .09);
        }).p;
    }

    private static int[] cracked(Px t, int a, int b, int c, int gap) {
        double[][] p = points(t, 3);
        return t.fill((x, y) -> {
            double[] d = cell(p, x, y);
            double e = d[1] - d[0];
            return e < 1.1 ? rgb(gap) : shade(ramp(t.grain(x, y, 8, 0), a, b, c), e < 2.4 ? 1.12 : 1);
        }).p;
    }

    private static int[] roots(Px t) {
        return t.fill((x, y) -> {
            double n = Math.sin((x + t.fbm(x, y, 4, 0) * 22) * Math.PI / 8) * Math.sin((y + t.fbm(x, y, 4, 5) * 22) * Math.PI / 8);
            return steps(n * .5 + .5, 0x17151c, 0x221f29, 0x2f2b38, 0x443e50, 0x5b5468);
        }).p;
    }

    private static int[] bricks(Px t, int w, int h, int mortar, int... c) {
        return t.fill((x, y) -> {
            int row = y / h, ox = (x + (row & 1) * w / 2) & 31, bx = ox % w, by = y % h;
            if (bx == 0 || by == 0) return shade(rgb(mortar), .92 + t.noise(x, y, 16, 16, 7) * .16);
            double tone = t.lat2(ox / w, row);
            double e = bx == 1 || by == 1 ? 1.13 : bx == w - 1 || by == h - 1 ? .84 : 1;
            return shade(steps(tone * .7 + t.grain(x, y, 8, 0) * .3, c), e);
        }).p;
    }

    private static void planksInto(Px t, int[] c) {
        t.fill((x, y) -> {
            int b = y / 8, by = y % 8;
            double g = t.noise(x + b * 9, y, 3, 32, b) * .7 + t.noise(x, y, 8, 32, 5) * .3;
            int seam = (b * 13 + 5) % 32;
            double e = by == 7 ? .6 : by == 0 ? 1.12 : x == seam ? .65 : 1;
            return shade(steps(g, c), e * (.93 + t.lat2(b, 3) * .14));
        });
        for (int b = 0; b < 4; b++) {
            int s = (b * 13 + 5) % 32;
            t.set(s + 2, b * 8 + 3, rgb(0x3a2a20));
            t.set(s - 2, b * 8 + 3, rgb(0x3a2a20));
        }
    }

    private static int[] planks(Px t, int[] c) {
        planksInto(t, c);
        return t.p;
    }

    private static int[] bark(Px t, String k) {
        int[] c = switch (k) {
            case "ipe" -> new int[]{0x4d3a2b, 0x5f4937, 0x705845, 0x836a55};
            case "palma" -> new int[]{0x6e5c42, 0x82704f, 0x95835f, 0xa79572};
            case "mangue" -> new int[]{0x4a2e27, 0x5b3a31, 0x6c473c, 0x7e5649};
            case "araucaria" -> new int[]{0x4e4038, 0x605047, 0x726157, 0x857368};
            case "samauma" -> new int[]{0x7d7867, 0x8f8a78, 0xa09b89, 0xb2ad9b};
            case "carvao" -> new int[]{0x141113, 0x1f1b1d, 0x2b2628, 0x3a3335};
            default -> new int[]{0x5e2f22, 0x72392a, 0x864535, 0x9a5443};
        };
        if (k.equals("palma")) return t.fill((x, y) -> {
            double w = y + Math.sin(x / 32.0 * Math.PI * 4) * 1.5;
            int r = Math.floorMod((int) w, 8);
            return shade(steps(t.noise(x, y, 16, 8, 0), c), r == 0 ? .55 : r == 1 ? 1.15 : 1);
        }).p;
        t.fill((x, y) -> {
            double n = t.noise(x + Math.sin(y * .4) * .8, y, 11, 3, 0) * .65 + t.noise(x, y, 22, 6, 3) * .35;
            return n < .3 ? shade(rgb(c[0]), .75) : steps((n - .3) * 1.5, c);
        });
        if (k.equals("carvao")) for (int i = 0; i < 16; i++) {
            int x = t.r.nextInt(32), y = t.r.nextInt(32);
            t.set(x, y, rgb(0xff7a2a));
            t.set(x, y + 1, rgb(0xb8380a));
        }
        if (k.equals("samauma")) for (int i = 0; i < 9; i++) {
            int x = t.r.nextInt(32), y = t.r.nextInt(32);
            t.set(x, y, rgb(0x5a5546));
            t.set(x, y - 1, rgb(0xd0cbb8));
        }
        return t.p;
    }

    private static int[] rings(Px t, String k) {
        int[] c = wood(k), b = {k.equals("carvao") ? 0x141113 : 0x4d3a2b};
        return t.fill((x, y) -> {
            double d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)) * .5 + Math.hypot(x - 15.5, y - 15.5) * .5 + t.noise(x, y, 4, 4, 0) * 2.4;
            return d > 14.6 ? shade(rgb(b[0]), .8 + t.noise(x, y, 16, 16, 1) * .5) : steps(Math.sin(d * 1.75) * .4 + .5, c);
        }).p;
    }

    private static int[] leaves(Px t, String k) {
        int[] c = switch (k) {
            case "folha_ipe_amarelo" -> new int[]{0xb9860f, 0xdba514, 0xf5c52a, 0xffe06a};
            case "folha_ipe_roxo" -> new int[]{0x6d2a86, 0x8d3fa8, 0xad5cc6, 0xcf8be0};
            case "folha_ipe_rosa" -> new int[]{0xb04a78, 0xd0648f, 0xe985ab, 0xfab4cc};
            case "folha_palma" -> new int[]{0x34601f, 0x477a29, 0x5c9435, 0x7bb04a};
            case "folha_mangue" -> new int[]{0x3a5a22, 0x4c6e2c, 0x5f8438, 0x789b4b};
            case "folha_araucaria" -> new int[]{0x1f4230, 0x2a553c, 0x376949, 0x4a7f5a};
            case "folha_cerrado" -> new int[]{0x5b6a2a, 0x707f35, 0x879543, 0xa1ac59};
            case "folha_brasa" -> new int[]{0x5a1a10, 0x9a2d0e, 0xdd5a14, 0xffa63a};
            // tingida pelo bioma
            default -> new int[]{0x7e7e7e, 0xa0a0a0, 0xc4c4c4, 0xe8e8e8};
        };
        boolean palm = k.equals("folha_palma"), needle = k.equals("folha_araucaria");
        for (int i = 0; i < (palm ? 60 : 118); i++) {
            int x = t.r.nextInt(32), y = t.r.nextInt(32);
            double tone = (double) i / (palm ? 60 : 118);
            int col = steps(tone * .8 + t.r.nextDouble() * .2, c), dark = shade(col, .75);
            if (palm || needle) {
                int dx = t.r.nextInt(3) - 1, l = palm ? 7 : 4;
                for (int j = 0; j < l; j++) t.set(x + dx * j / (needle ? 1 : 2), y + j, j == 0 ? shade(col, 1.15) : col);
            } else {
                t.set(x, y, col);
                t.set(x + 1, y, col);
                t.set(x, y + 1, col);
                t.set(x + 1, y + 1, dark);
                t.set(x + 2, y + 1, dark);
                t.set(x - 1, y, shade(col, 1.12));
            }
        }
        return t.p;
    }

    private static int[] ore(Px t, String k) {
        boolean hell = k.endsWith("rubi") || k.endsWith("vortexita");
        if (hell) stone(t, 0x3a2426, 0x482d2e, 0x563637, 0x654142);
        else stone(t, 0x6f7478, 0x7c8184, 0x888d8f, 0x959a9a);
        int[] c = switch (k) {
            case "minerio_turfa" -> new int[]{0x17151a, 0x262329, 0x3a363f};
            case "minerio_cobre" -> new int[]{0x8f4a24, 0xc86f3a, 0xf0a06a};
            case "minerio_ferro" -> new int[]{0x8a6a58, 0xb8927a, 0xe0c0a8};
            case "minerio_ouro" -> new int[]{0xa87a12, 0xe3b52c, 0xffe57a};
            case "minerio_lume" -> new int[]{0x2f8f9a, 0x66d6dc, 0xd8ffff};
            case "minerio_turmalina" -> new int[]{0x1f7a45, 0xe8488a, 0xffc4de};
            case "minerio_rubi" -> new int[]{0x8a1030, 0xd9264e, 0xff8a9e};
            default -> new int[]{0x4a2fa0, 0x8a62ee, 0xdac6ff};
        };
        for (int i = 0; i < 6; i++) {
            int x = 3 + t.r.nextInt(26), y = 3 + t.r.nextInt(26), n = 2 + t.r.nextInt(2);
            for (int dy = -n; dy <= n; dy++)
                for (int dx = -n; dx <= n; dx++) {
                    int m = Math.abs(dx) + Math.abs(dy);
                    if (m > n) continue;
                    t.set(x + dx, y + dy, rgb(m == n ? shade(rgb(c[0]), .7) & 0xffffff : dx + dy < 0 ? c[2] : dx + dy == 0 ? c[1] : c[0]));
                }
        }
        return t.p;
    }

    private static int[] fruit(Px t, String k) {
        // a fruta e desenhada como modelo; daqui saem os pedacinhos de quando ela se parte
        int[] c = switch (k) {
            case "fruto_acai" -> new int[]{0x2a1433, 0x45204f, 0x6a3a78};
            case "fruto_coco" -> new int[]{0x4d7a24, 0x6a9b34, 0x94c255};
            case "fruto_cacau" -> new int[]{0x8a3a12, 0xc06018, 0xeb9a35};
            case "fruto_caju" -> new int[]{0xb82a18, 0xe8542a, 0xffa552};
            case "fruto_manga" -> new int[]{0x9a8a1a, 0xe0a52a, 0xf0603a};
            case "fruto_laranja" -> new int[]{0xc86a0c, 0xf08a14, 0xffb04a};
            case "fruto_maca" -> new int[]{0x7a1416, 0xb8201f, 0xe85a40};
            case "fruto_pera" -> new int[]{0x8a8a2a, 0xc4b840, 0xe8dc70};
            default -> new int[]{0xb58a12, 0xf0c830, 0xfff08a};
        };
        if (k.equals("fruto_acai") || k.equals("fruto_banana")) {
            double[][] p = points(t, 7);
            return t.fill((x, y) -> {
                double[] d = cell(p, x, y);
                return d[1] - d[0] < .7 ? shade(rgb(c[0]), .6) : steps(1 - d[0] / 4, c);
            }).p;
        }
        return t.fill((x, y) -> y < 3 ? rgb(0x4a6a24) : ramp(1.1 - Math.hypot(x - 13, y - 14) / 20 + t.noise(x, y, 16, 16, 0) * .1, c)).p;
    }

    private static int[] crop(Px t, String k, int s) {
        int h = new int[]{6, 13, 21, 29}[s];
        if (k.equals("milho")) {
            for (int x : new int[]{8, 23}) {
                t.line(x, 31, x, 32 - h, 1.6, 0x6a9b34);
                for (int i = 1; i <= s + 1; i++) {
                    double y = 32 - h * i / (s + 1.6);
                    t.line(x, y, x - 6, y - 3 + i % 2, 1.4, 0x7fb544).line(x, y - 1, x + 6, y - 4, 1.4, 0x5a8a2c);
                }
                if (s == 3) t.rect(x + 1, 12, x + 4, 19, 0xf0c830).rect(x + 1, 11, x + 3, 12, 0xfff08a).line(x, 3, x, 0, 1.5, 0xd8b464);
            }
        } else if (k.equals("cafe")) {
            for (int i = 0; i < 10 + s * 16; i++) {
                int x = 5 + t.r.nextInt(22), y = 31 - t.r.nextInt(h);
                t.line(x, y, x + 3, y - 1, 1.6, i % 2 == 0 ? 0x2f6b2c : 0x43863a);
            }
            if (s == 3) for (int i = 0; i < 14; i++) t.ball(6 + t.r.nextInt(20), 8 + t.r.nextInt(20), 1.5, 0x9a1a1a, 0xd8322a, 0xff8a70);
        } else {
            boolean m = k.equals("mandioca");
            for (int i = 0; i < 3 + s; i++) {
                double x = 5 + i * (22.0 / (2 + s)), top = 32 - h * (.7 + t.r.nextDouble() * .3) * (m ? 1 : .72);
                t.line(x, 31, x, top, 1.2, m ? 0x8a4a3a : 0x5a8a3a);
                for (int a = 0; a < (m ? 7 : 5); a++) {
                    double g = Math.PI * (m ? a / 6.0 : .15 + a * .18);
                    t.line(x, top + 1, x + Math.cos(g) * (3 + s), top + 1 - Math.sin(g) * (2 + s), m ? 1 : 1.8, a % 2 == 0 ? 0x4f9a40 : 0x3b7d33);
                }
            }
            if (s == 3 && !m) for (int i = 0; i < 5; i++) t.disc(5 + t.r.nextInt(22), 12 + t.r.nextInt(8), 1.6, 0xf4ead2);
            if (s == 3) for (int i = 0; i < 4; i++) t.ball(5 + i * 7, 30, 2.6, m ? 0x5a3a24 : 0xa9793f, m ? 0x7a5236 : 0xcf9f5a, m ? 0x9a6e4c : 0xecc486);
        }
        return t.p;
    }

    private static int[] cracks(Px t, int s) {
        Px b = new Px("racha");
        for (int i = 0; i < 3 + s * 3; i++) {
            double x = 16, y = 16, a = b.r.nextDouble() * 6.28;
            int n = 4 + s * 4;
            for (int j = 0; j < n; j++) {
                x += Math.cos(a) * 1.4;
                y += Math.sin(a) * 1.4;
                a += (b.r.nextDouble() - .5) * 1.3;
                t.put((int) x, (int) y, 0xc0100c0a);
            }
        }
        return t.p;
    }

    /** Desenho proprio: quatro quartos de flor que formam rosaceas entre blocos vizinhos. */
    private static void tile(Px t) {
        t.fill((x, y) -> {
            int qx = Math.min(x, 31 - x), qy = Math.min(y, 31 - y);
            double corner = Math.hypot(qx, qy), mid = Math.hypot(x - 15.5, y - 15.5), a = Math.atan2(y - 15.5, x - 15.5);
            double petal = 7.5 + 3 * Math.cos(a * 4);
            int white = 0xeef2f4, blue = 0x2b5fa8, light = 0x7fa8d6;
            int c = x == 0 || y == 0 ? 0xc9d2d8 : corner > 8 && corner < 9.6 ? blue : corner < 3 ? blue : corner < 5 ? light : mid < 2.2 ? 0xe3b52c : mid < petal && mid > petal - 1.7 ? blue : mid < petal - 1.7 ? light : white;
            return shade(rgb(c), .95 + t.noise(x, y, 8, 8, 0) * .1);
        });
    }

    private static void sigil(Px t, int cx, int cy, int r, int c) {
        for (int a = 0; a < 200; a++) {
            double g = a * .0628, d = r * (1 - a / 200.0 * .85);
            t.put((int) (cx + Math.cos(g * 2.4) * d), (int) (cy + Math.sin(g * 2.4) * d), rgb(c));
        }
    }

    private static void altarTop(Px t, int stone, int glow) {
        t.fill((x, y) -> {
            double d = Math.hypot(x - 15.5, y - 15.5);
            return d > 13 && d < 14.4 ? rgb(glow) : shade(rgb(stone), .8 + t.fbm(x, y, 8, 0) * .4 - (x < 2 || y < 2 || x > 29 || y > 29 ? .2 : 0));
        });
        sigil(t, 16, 16, 11, glow);
        t.disc(16, 16, 2.4, 0xffffff);
    }

    private static void torch(Px t, boolean ritual) {
        t.rect(13, 17, 18, 31, 0x6b4427).rect(13, 17, 14, 31, 0x8c6239).rect(13, 19, 18, 20, ritual ? 0x3a2a5a : 0x4a2f1c);
        t.rect(13, 12, 18, 18, ritual ? 0x9a5af0 : 0xff9a2e).rect(14, 12, 17, 16, ritual ? 0xd9b8ff : 0xffd36a).rect(15, 13, 16, 15, 0xffffff);
        // topo e base da caixa usam a faixa central
        t.rect(13, 0, 18, 11, ritual ? 0xd9b8ff : 0xffd36a);
    }

    private static void lantern(Px t) {
        t.fill(0x3a3d44);
        t.rect(9, 12, 22, 13, 0x5d626b).rect(9, 14, 22, 29, 0xffe9b0).rect(12, 17, 19, 27, 0xfff8dc).rect(9, 14, 10, 29, 0x4a4e57).rect(21, 14, 22, 29, 0x4a4e57).rect(15, 14, 16, 29, 0x4a4e57).rect(9, 30, 22, 31, 0x2d3036);
    }

    private static void oilLamp(Px t) {
        t.fill(0xa8652e);
        t.rect(10, 16, 21, 17, 0x7a4520).rect(10, 18, 21, 24, 0xffcf7a).rect(13, 19, 18, 24, 0xfff0b8).rect(10, 25, 21, 31, 0xb8713a).rect(10, 25, 21, 25, 0xdb9a5c);
    }

    private static void glow(Px t, int c, int lite) {
        t.fill((x, y) -> {
            double d = Math.hypot(x - 15.5, y - 15.5);
            boolean e = x < 2 || y < 2 || x > 29 || y > 29;
            return e ? shade(rgb(c), .55) : ramp(1 - d / 22 + t.noise(x, y, 8, 8, 0) * .2, c, c, lite, 0xffffff);
        });
    }

    private static int[] crystal(Px t, int... c) {
        double[][] p = points(t, 4);
        return t.fill((x, y) -> {
            double[] d = cell(p, x, y);
            int id = (int) d[2];
            double g = ((x - p[id][0]) * Math.cos(id) + (y - p[id][1]) * Math.sin(id)) * .06 + .5;
            return d[1] - d[0] < .8 ? rgb(c[3]) : steps(g, c);
        }).p;
    }
}
