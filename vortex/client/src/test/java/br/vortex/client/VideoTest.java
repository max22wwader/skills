package br.vortex.client;

import br.vortex.server.GameMode;
import br.vortex.world.Fruit;
import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.engine.Gpu;
import br.vortex.client.ui.Play;
import br.vortex.entity.EntityType;
import br.vortex.item.ItemStack;
import br.vortex.net.Packets;
import br.vortex.world.Blocks;
import java.awt.image.BufferedImage;
import java.nio.file.Files;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Itens 14, 35 e 36: niveis graficos, efeitos, criaturas e luz na mao, conferidos em pixels. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class VideoTest extends Stage {
    @ParameterizedTest
    @CsvSource({"0,6000", "0,18000", "1,6000", "1,18000", "2,6000", "2,12200", "2,18000", "3,6000", "3,12200", "3,18000"})
    void t35_t36_niveisGraficos(int preset, long time) throws Exception {
        on(() -> {
            g.server.time = time;
            p.world.set(6, 100, 11, Blocks.AGUA);
            p.world.set(10, 100, 12, Blocks.LANTERNA);
            p.world.set(8, 100, 13, Blocks.TIJOLO);
            return 0;
        });
        g.settings.quality.preset(preset);
        g.settings.quality.view = 3;
        g.applyVideo();
        frames(8);
        BufferedImage i = shot();
        double l = light(i);
        assertTrue(l > 4 && l < 235, "luz media " + l);
        g.settings.quality.preset(0);
        g.settings.quality.view = 3;
        g.applyVideo();
        frames(3);
        if (preset > 1) assertTrue(diff(i, shot()) > .02, "o nivel nao muda a imagem");
    }

    /** Janela minimizada no Windows tem 0 x 0 pixels: o quadro sai em 1 x 1, em qualquer nivel, e depois volta. */
    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2, 3})
    void t35_janelaMinimizada(int preset) throws Exception {
        g.settings.quality.preset(preset).view = 3;
        g.applyVideo();
        for (int[] k : new int[][]{{1, 1}, {1, 200}, {300, 1}, {W, H}}) {
            g.scene.render(g.session, g.settings, 1, .05, k[0], k[1]);
            assertEquals(0, Gpu.error(), k[0] + " x " + k[1]);
        }
        frames(2);
        assertTrue(light(shot()) > 4);
        g.settings.quality.preset(0).view = 3;
        g.applyVideo();
    }

    /** Mexer nas opcoes com a partida ao fundo: a escolha so chega ao desenho quando a tela fecha. */
    @ParameterizedTest
    @CsvSource({"0,1", "0,2", "0,3", "1,0", "1,2", "1,3", "2,0", "2,1", "2,3", "3,0", "3,2"})
    void t35_trocaDeNivelComAsOpcoesAbertas(int from, int to) throws Exception {
        g.settings.quality.preset(from).view = 3;
        g.applyVideo();
        frames(2);
        g.open(new br.vortex.client.ui.Menus.Options(new Play.Pause()));
        frames(1);
        g.settings.quality.preset(to).view = 3;
        frames(3);
        g.screen.back();
        assertInstanceOf(Play.Pause.class, g.screen);
        frames(2);
        assertEquals(0, Gpu.error());
        assertTrue(Files.readString(home.resolve("opcoes.properties")).contains("sombras=" + g.settings.quality.shadow), "gravou");
        g.settings.quality.preset(0).view = 3;
        g.applyVideo();
    }

    @ParameterizedTest
    @ValueSource(strings = {"sombras", "agua", "nuvens", "brilho", "raios", "vento", "copas", "suavizar", "luzes", "escala"})
    void t35_t36_cadaEfeitoDesligaSozinho(String k) throws Exception {
        var q = g.settings.quality.preset(2);
        q.view = 3;
        switch (k) {
            case "sombras" -> q.shadow = 0;
            case "agua" -> q.water = 0;
            case "nuvens" -> q.clouds = 0;
            case "brilho" -> q.bloom = false;
            case "raios" -> q.rays = false;
            case "vento" -> q.sway = false;
            case "copas" -> q.lush = false;
            case "suavizar" -> q.fxaa = false;
            case "luzes" -> q.lights = 0;
            default -> q.scale = 50;
        }
        g.applyVideo();
        frames(2);
        assertTrue(light(shot()) > 4);
        assertEquals(0, Gpu.error());
        q.preset(0).view = 3;
        g.applyVideo();
    }

    @ParameterizedTest
    @ValueSource(strings = {"tocha", "lanterna", "lamparina", "lamparina_vo", "tocha_ritual"})
    void t14_luzNaMaoIluminaACena(String key) throws Exception {
        for (int preset = 0; preset < 2; preset++) {
            on(() -> {
                g.server.time = 18000;
                for (int x = 0; x <= 16; x++) for (int z = 0; z <= 16; z++) p.world.set(x, 106, z, Blocks.PEDRA);
                p.inv.slots[0] = null;
                p.invDirty = true;
                return 0;
            });
            g.settings.quality.preset(preset).view = 3;
            g.applyVideo();
            g.session.me.pitch = 30;
            frames(10);
            double dark = light(shot());
            on(() -> {
                p.inv.slots[0] = ItemStack.of(key, 1);
                p.invDirty = true;
                return 0;
            });
            frames(12);
            double lit = light(shot());
            assertTrue(lit > dark * 1.8 && lit > dark + 6, key + " nivel " + preset + ": " + dark + " -> " + lit);
        }
        g.settings.quality.preset(0).view = 3;
        g.applyVideo();
    }

    /** Toda combinacao precisa compilar, desenhar e mudar alguma coisa. */
    @ParameterizedTest
    @CsvSource({"0,0,false,false,1024", "1,0,false,false,1024", "2,0,false,false,1024", "1,1,false,false,1024", "1,2,true,false,1024", "0,1,true,true,2048", "2,2,true,true,2048", "2,1,true,true,0", "1,2,false,true,0"})
    void t42_combinacoesDeLuzEMaterial(int mat, int ind, boolean vol, boolean blur, int shadow) throws Exception {
        on(() -> {
            for (int i = 0; i < 4; i++) p.world.set(6 + i, 100, 12, new br.vortex.world.Block[]{Blocks.TIJOLO, Blocks.MIN_FERRO, Blocks.LANTERNA, Blocks.TABUA_IPE}[i]);
            p.world.set(7, 100, 11, Blocks.AGUA);
            return 0;
        });
        var q = g.settings.quality.preset(0);
        q.view = 3;
        g.applyVideo();
        frames(4);
        BufferedImage plain = shot();
        q.materials = mat;
        q.indirect = ind;
        q.rays = q.volume = vol;
        q.blur = blur;
        q.shadow = shadow;
        q.water = 2;
        g.applyVideo();
        frames(4);
        BufferedImage i = shot();
        assertEquals(0, Gpu.error());
        double l = light(i);
        assertTrue(l > 4 && l < 235, "luz media " + l);
        assertTrue(diff(plain, i) > .01, "nada mudou");
        q.preset(0).view = 3;
        g.applyVideo();
    }

    @Test
    void t42_molhadoReflete() throws Exception {
        var q = g.settings.quality.preset(2);
        q.view = 3;
        g.applyVideo();
        g.session.me.pitch = 30;
        frames(3);
        BufferedImage dry = shot();
        on(() -> {
            g.server.setWeather(2);
            return 0;
        });
        frames(90);
        assertTrue(diff(dry, shot()) > .02);
        assertEquals(0, Gpu.error());
        on(() -> {
            g.server.setWeather(0);
            return 0;
        });
        g.session.me.pitch = 0;
        q.preset(0).view = 3;
        g.applyVideo();
        frames(80);
    }

    @Test
    void t35_redimensionaETiraFoto() throws Exception {
        for (int[] s : new int[][]{{320, 200}, {900, 300}, {200, 400}, {W, H}}) {
            org.lwjgl.glfw.GLFW.glfwSetWindowSize(w.handle, s[0], s[1]);
            for (int i = 0; i < 40 && (w.width() != s[0] || w.height() != s[1]); i++) {
                org.lwjgl.glfw.GLFW.glfwPollEvents();
                frames(1);
            }
            frames(2);
            assertEquals(0, Gpu.error());
        }
        g.photo();
        try (var l = Files.list(home.resolve("fotos"))) {
            assertTrue(l.count() > 0);
        }
    }

    // ---- criaturas e efeitos na tela

    @Test
    void t23_t25_todasAsCriaturasDesenham() throws Exception {
        int[] base = new int[1];
        frames(2);
        base[0] = Gpu.quads();
        for (EntityType t : EntityType.values()) {
            if (!t.living() || t == EntityType.JOGADOR) continue;
            int id = on(() -> {
                var m = new br.vortex.entity.Mob(p.world, t);
                m.pos(8.5, 100, 13.5);
                p.world.spawn(m);
                return m.id;
            });
            until(30, () -> g.session.entities.containsKey(id), t + " chegar ao cliente");
            frames(2);
            on(() -> {
                for (var e : p.world.entities()) if (e.id == id) e.removed = true;
                return 0;
            });
            until(30, () -> !g.session.entities.containsKey(id), t + " sumir");
            assertEquals(0, Gpu.error(), t.key);
        }
    }

    @Test
    void t16_t17_morreERenasceNaTela() throws Exception {
        on(() -> {
            p.age += 1000;
            p.effects.clear();
            p.invuln = 0;
            p.hurt(br.vortex.combat.DamageType.QUEDA, 500, null, 0);
            return 0;
        });
        until(90, () -> g.screen instanceof Play.Death, "tela de morte");
        assertFalse(g.session.deathCause.isBlank());
        frames(4);
        g.session.conn.send(new Packets.RespawnReq());
        until(100, () -> g.screen == null && !g.session.dead, "voltar");
        assertTrue(p.alive());
    }

    @Test
    void t15_totemAnimaNaTela() throws Exception {
        on(() -> {
            p.age += 1000;
            p.effects.clear();
            p.invuln = 0;
            p.inv.slots[0] = ItemStack.of("totem_batata", 1);
            p.hurt(br.vortex.combat.DamageType.CORPO, 500, null, 0);
            return 0;
        });
        until(30, () -> g.session.reviveTime > 0, "animacao");
        frames(10);
        assertFalse(g.session.dead);
        assertNull(g.screen);
    }

    @Test
    void t66_frutaFinaAcompanhaOJogador() throws Exception {
        int view = g.settings.quality.view;
        g.settings.quality.view = 6;
        g.applyVideo();
        on(() -> {
            p.mode = GameMode.ESPECTADOR;
            for (int x = 4; x < 12; x += 2) {
                p.world.set(x, 104, 6, Blocks.FOLHA_MATA.id);
                p.world.set(x, 103, 6, Blocks.state(Blocks.FR_MACA, Fruit.VERDE));
            }
            return null;
        });
        var s = g.renderer.sections;
        until(200, () -> s.fruits(0, 0)[0] > 0 && s.fruits(0, 0)[1] == s.fruits(0, 0)[0], "fruta fina perto");
        on(() -> { p.teleport(p.world, 56.5, 110, 8.5); return null; });
        until(400, () -> s.fruits(0, 0)[0] > 0 && s.fruits(0, 0)[1] == 0, "so a simples de longe");
        on(() -> { p.teleport(p.world, 8.5, 110, 8.5); return null; });
        until(400, () -> s.fruits(0, 0)[1] == s.fruits(0, 0)[0], "fina outra vez");
        g.settings.quality.view = view;
        g.applyVideo();
    }

    /**
     * O desenho das nuvens, das ondas, das pocas e do vento segue o mundo e o relogio sem emenda: um passo minusculo
     * muda a imagem tao pouco ali quanto em qualquer outro lugar. what: 0 ceu, 1 mar, 2 chao molhado.
     */
    @ParameterizedTest(name = "{displayName} {0} em {1},{2} aos {3} s")
    @CsvSource({"0,0,40,100", "0,40,0,100", "0,1024,40,100", "0,40,-1024,100", "0,-2048,3072,100", "0,40,40,3600", "0,40,40,7200", "0,51000,-51000,100", "1,51000,40,30000",
        "1,0,40,100", "1,40,1024,100", "1,40,40,3600", "2,0,40,100", "2,40,0,100", "2,-1024,40,100", "2,40,40,3600"})
    void t35_semEmendaNoDesenho(int what, int x, int z, double time) throws Exception {
        g.settings.quality.preset(2);
        g.settings.quality.view = 3;
        g.applyVideo();
        on(() -> {
            p.mode = GameMode.ESPECTADOR;
            p.world.requireAround(x, z, 2);
            for (int dx = -14; dx <= 14; dx++) for (int dz = -14; dz <= 14; dz++) for (int y = 150; y < 153; y++)
                p.world.set(x + dx, y, z + dz, what == 1 && y > 150 ? Blocks.AGUA : Blocks.PEDRA);
            p.teleport(p.world, x + .5, 157, z + .5);
            return null;
        });
        g.server.run(() -> g.server.time = 6000);
        frames(60);
        var v = g.scene.view;
        g.session.me.yaw = 45;
        g.session.me.pitch = what == 0 ? -50 : 50;
        frames(2);
        v.wet = what == 2 ? 1 : 0;
        boolean clock = time > 1000;
        double a = step(v, clock ? x + .5 : x, clock ? z + .5 : z, time, clock), b = step(v, x + 3.3, z + 3.7, time + 50, clock);
        System.err.printf("EMENDA %d %d,%d %.0f: %.3f, comum %.3f%n", what, x, z, time, a, b);
        g.settings.quality.preset(0);
        g.settings.quality.view = 3;
        g.applyVideo();
        assertTrue(a <= b * 2 + .002, "salto de " + a + " contra " + b);
    }

    /** Quanto a imagem muda em um decimo de milimetro para o sudeste, ou de milissegundo. */
    private double step(br.vortex.client.render.View v, double x, double z, double time, boolean clock) throws Exception {
        BufferedImage[] o = new BufferedImage[2];
        for (int i = 0; i < 2; i++) {
            double d = (i - .5) * 1e-4;
            v.x = clock ? x : x + d;
            v.z = clock ? z : z + d;
            v.time = clock ? time + d : time;
            br.vortex.client.render.Prova.again(g.renderer, v, W, H, true);
            o[i] = shot();
        }
        return diff(o[0], o[1]);
    }

    @Test
    void t66_descarteNaoMudaAImagem() throws Exception {
        int view = g.settings.quality.view, shade = g.settings.quality.shadow;
        g.settings.quality.shadow = 1024;
        g.settings.quality.view = 5;
        g.applyVideo();
        on(() -> { p.mode = GameMode.ESPECTADOR; return null; });
        java.util.Random r = new java.util.Random(66);
        int[] all = new int[2], some = new int[2];
        int n = 0;
        for (int i = 0; i < 60 && n < 12; i++) {
            int x = r.nextInt(60) - 22, y = i % 3 != 0 ? 64 + r.nextInt(36) : 8 + r.nextInt(55), z = r.nextInt(60) - 22;
            boolean ok = on(() -> {
                if (!p.world.loaded(x, z) || Blocks.of(p.world.get(x, y, z)) != Blocks.AR) return false;
                p.teleport(p.world, x + .5, y - 1.1, z + .5);
                return true;
            });
            if (!ok) continue;
            n++;
            frames(25);
            g.session.me.yaw = r.nextInt(360);
            g.session.me.pitch = r.nextInt(120) - 60;
            frames(2);
            var v = g.scene.view;
            int[] a = br.vortex.client.render.Prova.again(g.renderer, v, W, H, false);
            BufferedImage one = shot();
            int[] b = br.vortex.client.render.Prova.again(g.renderer, v, W, H, true);
            BufferedImage two = shot();
            int bad = 0;
            for (int py = 0; py < H; py++) for (int px = 0; px < W; px++) if (one.getRGB(px, py) != two.getRGB(px, py)) bad++;
            assertEquals(0, bad, "pixels diferentes em " + x + " " + y + " " + z);
            for (int k = 0; k < 2; k++) {
                all[k] += a[k];
                some[k] += b[k];
            }
        }
        System.err.println("DESCARTE quadros " + n + " secoes " + all[0] + " -> " + some[0] + ", sombra " + all[1] + " -> " + some[1]);
        assertTrue(n >= 10 && some[0] < all[0] && all[1] > 0 && some[1] <= all[1], n + " quadros, " + all[0] + " -> " + some[0]);
        g.settings.quality.view = view;
        g.settings.quality.shadow = shade;
        g.applyVideo();
    }

    @Test
    void t68_arvoreTombaNaTela() throws Exception {
        int bx = 8, by = 100, bz = 13;
        on(() -> {
            for (int h = 0; h < 5; h++) p.world.set(bx, by + h, bz, Blocks.TRONCO_IPE);
            for (int x = -1; x <= 1; x++) for (int z = -1; z <= 1; z++) for (int h = 4; h < 6; h++) if (p.world.block(bx + x, by + h, bz + z) == Blocks.AR) p.world.set(bx + x, by + h, bz + z, Blocks.FOLHA_IPE_ROXO);
            return null;
        });
        until(60, () -> g.session.world.block(bx, by + 4, bz) == Blocks.TRONCO_IPE, "arvore chegar");
        on(() -> {
            p.world.set(bx, by, bz, Blocks.AR);
            p.world.fx(br.vortex.net.Fx.TOMBA, bx + .5, by + .5, bz + .5, br.vortex.world.Timber.pack(90, Blocks.TRONCO_IPE));
            for (int h = 1; h < 6; h++) for (int x = -1; x <= 1; x++) for (int z = -1; z <= 1; z++) p.world.set(bx + x, by + h, bz + z, Blocks.AR);
            return null;
        });
        until(40, () -> !g.session.falls.isEmpty(), "tombo comecar");
        until(60, () -> g.session.falls.isEmpty() || g.session.falls.getFirst().lean > 45, "inclinar");
        assertEquals(1, g.session.falls.size());
        BufferedImage mid = shot();
        until(60, () -> g.session.falls.isEmpty(), "sumir");
        frames(60);
        BufferedImage end = shot();
        int moved = 0;
        for (int y = 0; y < H * 2 / 3; y++) for (int x = 0; x < W; x++) if (Math.abs((mid.getRGB(x, y) >> 8 & 255) - (end.getRGB(x, y) >> 8 & 255)) > 24) moved++;
        assertTrue(moved > 1500, "a arvore aparece caindo: " + moved);
        assertEquals(0, org.lwjgl.opengl.GL11.glGetError());
    }
}
