package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.input.Action;
import br.vortex.client.ui.Menus;
import br.vortex.client.world.Cine;
import br.vortex.client.ui.Play;
import br.vortex.client.ui.Screen;
import br.vortex.item.ItemStack;
import br.vortex.net.Packets;
import br.vortex.world.Blocks;
import java.awt.image.BufferedImage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Itens 33 e 34 e todas as telas, com o jogo de verdade rodando. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ControlTest extends Stage {
    // ---- teclado e mouse

    @ParameterizedTest
    @CsvSource({"FRENTE,0,1", "TRAS,0,-1", "ESQUERDA,1,0", "DIREITA,-1,0"})
    void t33_andaPeloTeclado(Action a, double dx, double dz) throws Exception {
        double x = g.session.me.x, z = g.session.me.z;
        hold(a.key, 14);
        double mx = g.session.me.x - x, mz = g.session.me.z - z;
        assertTrue(mx * dx + mz * dz > 1.5, a + " andou " + mx + " " + mz);
        assertTrue(Math.abs(mx * dz) + Math.abs(mz * dx) < .1);
        frames(6);
        assertEquals(g.session.me.x, p.x, .1, "servidor aceitou");
        assertEquals(g.session.me.z, p.z, .1);
    }

    @Test
    void t33_puloCorridaAgacharEMouse() throws Exception {
        script.tap(Action.PULAR.key);
        double top = 0;
        for (int i = 0; i < 10; i++) {
            frames(1);
            top = Math.max(top, g.session.me.y);
        }
        assertTrue(top > 101.1 && top < 101.4, "altura " + top);
        frames(8);
        in.set(Action.CORRER.key, true);
        double z = g.session.me.z;
        hold(Action.FRENTE.key, 10);
        double run = g.session.me.z - z;
        in.set(Action.CORRER.key, false);
        frames(6);
        in.set(Action.AGACHAR.key, true);
        z = g.session.me.z;
        hold(Action.TRAS.key, 10);
        double sneak = z - g.session.me.z;
        in.set(Action.AGACHAR.key, false);
        assertTrue(run > 2.1 && sneak < 1 && sneak > .4, run + " " + sneak);
        script.then(i -> {
            i.rawDx = 100;
            i.rawDy = 50;
        });
        frames(1);
        assertEquals(13, g.session.me.yaw, .01);
        assertEquals(6.5, g.session.me.pitch, .01);
    }

    @Test
    void t33_quebraEConstroiComOMouse() throws Exception {
        on(() -> {
            p.world.set(8, 101, 10, Blocks.TERRA);
            p.inv.slots[2] = ItemStack.of("tijolo", 3);
            p.invDirty = true;
            return 0;
        });
        frames(5);
        g.session.me.pitch = 0;
        in.set(Action.ATACAR.key, true);
        until(120, () -> g.session.world.block(8, 101, 10) == Blocks.AR, "quebrar segurando o botao");
        in.set(Action.ATACAR.key, false);
        frames(4);
        assertEquals(Blocks.AR, p.world.block(8, 101, 10));
        tap(Action.SLOT3.key);
        frames(10);
        assertEquals(2, g.session.inv.selected);
        g.session.me.pitch = 45;
        frames(2);
        tap(Action.USAR.key);
        until(20, () -> p.inv.slots[2].count() == 2, "construir");
        until(20, () -> g.session.inv.slots[2].count() == 2, "contagem na tela");
        // roda do mouse
        for (int i = 1; i <= 9; i++) {
            script.then(q -> q.scroll = -1);
            frames(1);
            assertEquals((2 + i) % 9, g.session.inv.selected);
        }
    }

    @Test
    void t33_telasAbremEFechamPeloTeclado() throws Exception {
        for (Object[] k : new Object[][]{{Action.INVENTARIO, Play.Bag.class}, {Action.HABILIDADES, Play.Journal.class}, {Action.CHAT, Play.Talk.class}, {Action.COMANDO, Play.Talk.class}, {Action.PAUSA, Play.Pause.class}}) {
            tap(((Action) k[0]).key);
            assertInstanceOf((Class<?>) k[1], g.screen);
            frames(3);
            tap(Action.PAUSA.key);
            assertNull(g.screen, "Esc fecha " + k[1]);
            frames(2);
        }
        tap(Action.CHAT.key);
        frames(2);
        for (String s : "olá!".split("")) {
            script.then(i -> i.typed.append(s));
            frames(1);
        }
        script.then(i -> {
            i.keys.add(257);
            i.set(257, true);
        }).then(i -> i.set(257, false));
        frames(6);
        assertTrue(g.session.chat.stream().anyMatch(l -> l.text().equals("<Ana> olá!")), g.session.chat.toString());
    }

    // ---- cenas

    /** A queda prende o controle, espera antes de mostrar a tela, aceita pular e some ao renascer. */
    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void t57_cenaDeQueda(boolean skip) throws Exception {
        on(() -> {
            p.invuln = 0;
            p.hurt(br.vortex.combat.DamageType.VAZIO, 1000, null, 0);
            return 0;
        });
        until(20, () -> g.session.cine.kind == Cine.Kind.MORTE, "cena");
        assertNull(g.screen);
        BufferedImage a = shot();
        double x = g.session.me.x, z = g.session.me.z;
        in.set(Action.FRENTE.key, true);
        frames(16);
        in.set(Action.FRENTE.key, false);
        assertEquals(0, Math.hypot(g.session.me.x - x, g.session.me.z - z), .3);
        assertTrue(g.session.cine.lean(0) > .5);
        assertTrue(diff(a, shot()) > .1, "camera parada");
        if (skip) tap(Action.PULAR.key);
        until(skip ? 6 : 80, () -> g.screen instanceof Play.Death, "tela de morte");
        frames(20);
        assertTrue(g.session.cine.over());
        g.session.conn.send(new Packets.RespawnReq());
        until(30, () -> g.screen == null && g.session.cine.kind == Cine.Kind.NADA, "renascer");
        assertEquals(0, g.session.self.recline);
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void t57_cenaDeSono(boolean early) throws Exception {
        on(() -> {
            g.server.time = 14000;
            for (var e : p.world.entities()) if (e instanceof br.vortex.entity.Mob) e.removed = true;
            p.world.set(9, 100, 8, Blocks.REDE);
            return 0;
        });
        frames(3);
        g.session.conn.send(new Packets.UseBlock(9, 100, 8, 0, 1, 0, .3f));
        until(20, () -> g.session.cine.kind == Cine.Kind.SONO, "deitar");
        frames(18);
        assertTrue(g.session.self.recline > .5);
        assertTrue(g.session.cine.bars(0) > .9);
        if (early) tap(Action.PULAR.key);
        until(early ? 10 : 90, () -> g.session.cine.kind == Cine.Kind.DESPERTA, "levantar");
        until(60, () -> g.session.cine.kind == Cine.Kind.NADA, "fim");
        frames(2);
        assertEquals(0, g.session.cine.dark(0));
        assertEquals(early, g.session.time % 24000 > 13000);
        assertNull(g.screen);
        frames(2);
        assertEquals(0, g.session.self.recline);
        on(() -> g.server.time = 6000);
    }

    /** A grade na tela mostra o que o servidor diz e o resultado aparece. */
    @Test
    void t57_gradeNaTela() throws Exception {
        g.open(new Play.Bag(-1));
        frames(3);
        BufferedImage a = shot();
        on(() -> {
            p.inv.slots[5] = ItemStack.of("tronco_ipe", 4);
            p.invDirty = true;
            return 0;
        });
        frames(3);
        int id = br.vortex.item.Recipes.find("tabua_ipe").id();
        g.session.conn.send(new Packets.Arrange(id, 4));
        until(20, () -> g.session.match != null, "receita");
        assertEquals("tabua_ipe", g.session.match.recipe().out().item().key);
        assertEquals(4, g.session.grid.total());
        frames(2);
        assertTrue(diff(a, shot()) > .005);
        g.session.conn.send(new Packets.Click(2, 9, 0, true));
        until(20, () -> g.session.grid.isEmpty(), "tirar");
        assertTrue(java.util.Arrays.stream(g.session.inv.slots).anyMatch(q -> q != null && q.item().key.equals("tabua_ipe") && q.count() == 16));
        tap(Action.PAUSA.key);
    }

    // ---- controle

    @Test
    void t34_jogaSoComOControle() throws Exception {
        in.padConnected = true;
        double z = g.session.me.z;
        in.axes[1] = -1;
        frames(12);
        in.axes[1] = 0;
        assertTrue(g.session.me.z - z > 1.5);
        assertTrue(in.usingPad);
        in.axes[2] = 1;
        frames(4);
        in.axes[2] = 0;
        assertTrue(g.session.me.yaw > 20);
        tap(Action.PULAR.pad);
        frames(2);
        assertTrue(g.session.me.y > 100.3);
        frames(12);
        for (int i = 1; i <= 9; i++) {
            tap(Action.PROXIMO.pad);
            assertEquals(i % 9, g.session.inv.selected);
        }
        tap(Action.ANTERIOR.pad);
        assertEquals(8, g.session.inv.selected);
        g.session.me.yaw = 0;
        on(() -> p.world.set(8, 101, (int) Math.floor(p.z) + 2, Blocks.TERRA));
        frames(4);
        int bz = (int) Math.floor(p.z) + 2;
        g.session.me.pitch = 0;
        in.set(Action.ATACAR.pad, true);
        until(120, () -> g.session.world.block(8, 101, bz) == Blocks.AR, "minerar com o gatilho");
        in.set(Action.ATACAR.pad, false);
        frames(2);
        // telas: abrir a mochila, mover o ponteiro com o analogico e fechar com B
        tap(Action.INVENTARIO.pad);
        assertInstanceOf(Play.Bag.class, g.screen);
        double mx = in.mouseX;
        in.axes[0] = 1;
        frames(6);
        in.axes[0] = 0;
        assertTrue(in.mouseX > mx + 5, "ponteiro nao andou");
        tap(Action.Code.pad(1));
        assertNull(g.screen);
        tap(Action.PAUSA.pad);
        assertInstanceOf(Play.Pause.class, g.screen);
        tap(Action.Code.pad(1));
        // controle desconectado pausa
        in.padLost = true;
        frames(1);
        assertInstanceOf(Play.Pause.class, g.screen);
        in.padConnected = false;
    }

    // ---- telas

    @ParameterizedTest
    @ValueSource(strings = {"bag", "bancada", "bau", "forja", "diario", "pausa", "morte", "mercado", "marco", "marcoSo", "conversa", "opcoes", "erro", "mundos", "copias", "criar", "rede", "creditos"})
    void t30_t33_todaTelaDesenha(String k) throws Exception {
        BufferedImage before = shot();
        Screen s = switch (k) {
            case "bag" -> new Play.Bag(-1);
            case "bancada" -> new Play.Bag(Packets.SCR_BANCADA);
            case "bau" -> new Play.Bag(Packets.SCR_BAU);
            case "forja" -> new Play.Forge();
            case "diario" -> new Play.Journal();
            case "pausa" -> new Play.Pause();
            case "morte" -> new Play.Death();
            case "mercado" -> new Play.Market(new Packets.Trades(1, "Zefa", "Bom dia!", new ItemStack[]{ItemStack.of("moeda", 2), null, ItemStack.of("manga", 3)}, 0));
            case "marco" -> new Play.Route(new Packets.Marks(1, java.util.stream.IntStream.range(0, 36).map(i -> i * i * 7 % 900 - 300).toArray(), java.util.stream.IntStream.range(0, 12).mapToObj(i -> "Chapada Dourada " + i).toArray(String[]::new), false));
            case "marcoSo" -> new Play.Route(new Packets.Marks(0, new int[]{1, 2, 3}, new String[]{"Só"}, false));
            case "conversa" -> new Play.Talk("oi");
            case "opcoes" -> new Menus.Options(new Play.Pause());
            case "erro" -> new Menus.Problem("Título", "Motivo", () -> { });
            case "mundos" -> new Menus.Saves();
            case "copias" -> new Menus.Receive();
            case "criar" -> new Menus.Create();
            case "rede" -> new Menus.Network();
            default -> new Menus.Credits();
        };
        if (k.equals("bau")) g.session.chest = new ItemStack[27];
        g.open(s);
        g.session.dead = k.equals("morte");
        frames(3);
        assertTrue(diff(before, shot()) > (k.equals("conversa") ? .01 : .1), "tela vazia");
        // ponteiro por toda parte, sem clicar, em varios tamanhos de interface
        for (int i = 0; i < 6 && g.screen == s; i++) {
            in.mouseX = W * (i + 1) / 7.0;
            in.mouseY = H * (6 - i) / 7.0;
            g.settings.gui = i % 3;
            frames(1);
        }
        g.settings.gui = 0;
        g.session.dead = false;
    }

    /** Outra pessoa no mesmo servidor: roupa, item na mao, ferramenta nas costas e lugar no mapa chegam a tela. */
    @Test
    void t75_vejoAOutraPessoaDoServidor() throws Exception {
        br.vortex.net.Connection[] k = br.vortex.net.Connection.pair();
        g.session.me.yaw = 0;
        g.session.me.pitch = 0;
        br.vortex.server.ServerPlayer q = on(() -> {
            p.world.server.enter(k[0], "Beto", 4);
            var b = p.world.server.player("Beto");
            b.pos(p.x, p.y, p.z + 3);
            b.inv.slots[0] = ItemStack.of("machado_ferro", 1);
            b.inv.slots[1] = ItemStack.of("tocha", 5);
            b.inv.selected = 0;
            b.stateVersion++;
            return b;
        });
        java.util.function.Supplier<br.vortex.client.world.ClientEntity> it = () -> g.session.entities.values().stream().filter(e -> e.name.equals("Beto")).findFirst().orElse(null);
        until(60, () -> it.get() != null && it.get().held == br.vortex.item.Items.get("machado_ferro").id, "ver o machado na mao");
        assertEquals(-1, it.get().back);
        until(60, () -> g.session.mates.size() == 1 && g.session.where(g.session.mates.get(0)) != null, "companheiro no mapa");
        k[1].send(new Packets.Select(1));
        until(60, () -> it.get().back == br.vortex.item.Items.get("machado_ferro").id, "machado nas costas");
        assertEquals(br.vortex.item.Items.get("tocha").id, it.get().held);
        frames(10);
        k[1].send(new Packets.Select(0));
        until(60, () -> it.get().back == -1, "volta para a mao");
        k[1].close("saiu");
        until(80, () -> it.get() == null && g.session.mates.isEmpty(), "sumir ao sair");
    }

    @Test
    void t71_viajaPelaTela() throws Exception {
        int x = (int) Math.floor(p.x), y = (int) Math.floor(p.y), z = (int) Math.floor(p.z);
        on(() -> {
            p.world.set(x + 2, y, z, Blocks.MARCO);
            p.world.set(x - 5, y, z, Blocks.MARCO);
            p.marks.add(new br.vortex.server.ServerPlayer.Mark(0, x - 5, y, z, "Roça"));
            p.sinceHurt = 1000;
            return 0;
        });
        frames(4);
        g.session.conn.send(new Packets.UseBlock(x + 2, y, z, 0, 1, 0, .2f));
        until(40, () -> g.screen instanceof Play.Route, "abrir a lista");
        frames(3);
        in.mouseX = (g.ui.w / 2 + 95) * g.ui.scale;
        in.mouseY = (g.ui.h / 2 + 5) * g.ui.scale;
        tap(Action.Code.mouse(0));
        until(60, () -> Math.abs(g.session.me.x - (x - 4.5)) < 1.6, "chegar ao outro marco");
        assertNull(g.screen);
        assertEquals(1, g.mini.map.marks.stream().filter(m -> m.x == x + 2 && m.y == y && m.z == z).count(), "o marco novo vai para o mapa");
        g.mini.map.marks.clear();
        on(() -> {
            p.world.set(x + 2, y, z, Blocks.AR);
            p.world.set(x - 5, y, z, Blocks.AR);
            p.marks.clear();
            return 0;
        });
    }

    @Test
    void t41_embarcaRemaEDesceComOTeclado() throws Exception {
        on(() -> {
            for (int dx = -8; dx <= 8; dx++) for (int dz = 1; dz <= 8; dz++) for (int y = 97; y < 100; y++) p.world.set(8 + dx, y, 8 + dz, y == 97 ? Blocks.PEDRA : Blocks.AGUA);
            var c = new br.vortex.entity.Canoe(p.world);
            c.place(8.5, 99.75, 10.6, 0);
            p.world.spawn(c);
            return 0;
        });
        g.session.me.pitch = 40;
        until(60, () -> g.session.aimEntity != null && g.session.aimEntity.type == br.vortex.entity.EntityType.CANOA, "mirar a canoa");
        tap(in.binds.get(Action.USAR)[0]);
        until(60, () -> g.session.mount != 0, "embarcar");
        frames(5);
        double z = g.session.me.z;
        hold(in.binds.get(Action.FRENTE)[0], 25);
        assertTrue(g.session.me.z > z + 1, "remou " + (g.session.me.z - z));
        frames(4);
        assertEquals(g.session.me.z, on(() -> p.z), .6);
        assertTrue(on(() -> p.canoe != null));
        hold(in.binds.get(Action.AGACHAR)[0], 4);
        until(60, () -> g.session.mount == 0, "descer");
        assertNull(on(() -> p.canoe));
    }

    /** Enche em agua rasa; em pe bebe, agachado derrama. Segurar o botao nao enche e derrama sem parar. */
    @Test
    void t90_cabacaEncheDerramaEBebe() throws Exception {
        int use = in.binds.get(Action.USAR)[0], sneak = in.binds.get(Action.AGACHAR)[0];
        on(() -> {
            p.world.set(8, 98, 9, Blocks.PEDRA);
            p.world.set(8, 99, 9, Blocks.AGUA);
            p.inv.slots[0] = ItemStack.of("cabaca", 1);
            p.water = 5;
            p.invDirty = true;
            return 0;
        });
        java.util.function.Supplier<String> held = () -> g.session.held() == null ? "" : g.session.held().item().key;
        until(60, () -> held.get().equals("cabaca") && g.session.world.block(8, 99, 9) == Blocks.AGUA, "cabaca na mao");
        g.session.me.pitch = 58;
        frames(3);
        hold(use, 15);
        frames(6);
        assertEquals("cabaca_agua", held.get());
        assertEquals(Blocks.AR, on(() -> p.world.block(8, 99, 9)));
        in.set(sneak, true);
        frames(4);
        hold(use, 15);
        frames(6);
        assertEquals("cabaca", held.get());
        assertEquals(Blocks.AGUA, on(() -> p.world.block(8, 99, 9)));
        in.set(sneak, false);
        frames(6);
        tap(use);
        until(40, () -> held.get().equals("cabaca_agua"), "encher de novo");
        hold(use, 32);
        until(40, () -> held.get().equals("cabaca"), "beber");
        assertTrue(on(() -> p.water) > 10);
        assertEquals(Blocks.AR, on(() -> p.world.block(8, 99, 9)));
        on(() -> p.world.set(8, 99, 9, Blocks.PEDRA));
    }

    /** Segurar o botao vale um uso so. */
    @Test
    void t90_segurarNaoRepetePortaNemArmadura() throws Exception {
        int use = in.binds.get(Action.USAR)[0];
        on(() -> {
            p.world.set(8, 100, 10, Blocks.state(Blocks.PORTA, 0));
            p.world.set(8, 101, 10, Blocks.state(Blocks.PORTA, 8));
            return 0;
        });
        until(60, () -> g.session.world.block(8, 101, 10) == Blocks.PORTA, "porta");
        frames(3);
        hold(use, 14);
        frames(6);
        assertEquals(4, on(() -> Blocks.meta(p.world.get(8, 100, 10))) & 4, "abriu uma vez");
        on(() -> {
            p.world.set(8, 101, 10, Blocks.AR);
            p.world.set(8, 100, 10, Blocks.AR);
            p.inv.slots[0] = ItemStack.of("peitoral_ferro", 1);
            p.inv.slots[br.vortex.item.Inventory.ARMOR + ItemStack.of("peitoral_ferro", 1).item().slot] = ItemStack.of("peitoral_couro", 1);
            p.invDirty = true;
            return 0;
        });
        until(60, () -> g.session.held() != null, "peitoral na mao");
        g.session.me.pitch = 58;
        frames(3);
        hold(use, 9);
        frames(6);
        assertEquals("peitoral_couro", on(() -> p.inv.held().item().key), "trocou uma vez");
        on(() -> {
            java.util.Arrays.fill(p.inv.slots, null);
            return 0;
        });
    }

    @Test
    void t41_coiceDoArcoVoltaSozinho() throws Exception {
        on(() -> {
            p.inv.slots[0] = br.vortex.item.ItemStack.of("arco", 1);
            p.inv.slots[1] = br.vortex.item.ItemStack.of("flecha", 4);
            p.invDirty = true;
            return 0;
        });
        until(60, () -> g.session.held() != null && g.session.held().item().key.equals("arco"), "arco na mao");
        float pitch = g.session.me.pitch;
        hold(in.binds.get(Action.USAR)[0], 22);
        double top = 0;
        for (int i = 0; i < 6; i++) {
            top = Math.max(top, g.session.jolt);
            frames(1);
        }
        assertTrue(top > .5, "coice " + top);
        frames(30);
        assertEquals(0, g.session.jolt, .05);
        assertEquals(pitch, g.session.me.pitch, .01, "a mira nao pode sair do lugar");
    }

    @Test
    void t42_opcoesNovasSobrevivemAoReinicio() throws Exception {
        java.nio.file.Path d = java.nio.file.Files.createTempDirectory("vortex-op");
        Settings a = new Settings(d).load(new br.vortex.client.input.Input(new br.vortex.client.input.ScriptInput()));
        a.quality.preset(0);
        a.quality.materials = 2;
        a.quality.indirect = 1;
        a.quality.volume = a.quality.blur = true;
        a.save(in);
        Settings b = new Settings(d).load(new br.vortex.client.input.Input(new br.vortex.client.input.ScriptInput()));
        assertEquals(2, b.quality.materials);
        assertEquals(1, b.quality.indirect);
        assertTrue(b.quality.volume && b.quality.blur);
    }

    /** Item 99: o botao de usar colhe mesmo com a semente na mao e fome. */
    @ParameterizedTest
    @ValueSource(strings = {"batata", "espiga_milho"})
    void t99_colheSegurandoASemente(String hand) throws Exception {
        on(() -> {
            p.world.set(8, 100, 10, Blocks.TERRA_ARADA);
            p.world.set(8, 101, 10, Blocks.state(Blocks.MILHO, Blocks.MILHO.stages - 1));
            p.inv.slots[0] = ItemStack.of(hand, 1);
            p.food = 5;
            p.invDirty = true;
            return null;
        });
        until(100, () -> g.session.held() != null && g.session.stats.food() == 5 && g.session.world.block(8, 101, 10) == Blocks.MILHO, "milho maduro");
        frames(3);
        assertTrue(g.session.aim != null && g.session.aim.y() == 101, "mira no pe de milho");
        tap(Action.USAR.key);
        until(60, () -> g.session.world.get(8, 101, 10) == Blocks.state(Blocks.MILHO, 0), "colheita");
        assertEquals(5, g.session.stats.food());
    }
}
