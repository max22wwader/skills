package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.input.Action;
import br.vortex.client.input.Input;
import br.vortex.client.input.ScriptInput;
import br.vortex.client.map.WorldMap;
import br.vortex.client.ui.Layout;
import br.vortex.client.ui.Layout.Part;
import br.vortex.client.ui.LayoutEditor;
import br.vortex.client.ui.MapScreen;
import br.vortex.item.ItemStack;
import br.vortex.client.world.Ripples;
import br.vortex.world.Blocks;
import java.awt.image.BufferedImage;
import java.nio.file.Path;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Itens 48 e 49 com o jogo rodando: minimapa, tela do mapa e editor da interface. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class ScreenTest extends Stage {
    private void point(double x, double y) {
        in.mouseX = x * g.ui.scale;
        in.mouseY = y * g.ui.scale;
    }

    private void click(int code, double x, double y) throws Exception {
        point(x, y);
        tap(code);
    }

    /** Recorte da foto na area de uma parte. */
    private double changed(BufferedImage a, BufferedImage b, Layout.Place q) {
        int n = 0, all = 0;
        for (int y = Math.max(0, (int) (q.y * g.ui.scale)); y < Math.min(H, (q.y + q.h) * g.ui.scale); y++)
            for (int x = Math.max(0, (int) (q.x * g.ui.scale)); x < Math.min(W, (q.x + q.w) * g.ui.scale); x++, all++) if (a.getRGB(x, y) != b.getRGB(x, y)) n++;
        return n / (double) Math.max(1, all);
    }

    /** Marca-texto da cor pedida, em pixels, no canto direito de cima. */
    private int hued(int rgb) throws Exception {
        BufferedImage a = shot();
        int n = 0;
        for (int y = 0; y < H / 2; y++) for (int x = W / 2; x < W; x++) if ((a.getRGB(x, y) & 0xffffff) == rgb) n++;
        return n;
    }

    /** Numa janela 16:9 a linha de escrever chega ao meio da tela, onde ficam as barras. */
    @Test
    void t49_conversaNaoCobreAsBarras() throws Exception {
        frames(60);
        Layout.Place q = g.settings.layout.of(Layout.Part.ESTADO);
        BufferedImage a = shot();
        g.open(new br.vortex.client.ui.Play.Talk("oi"));
        frames(3);
        BufferedImage b = shot();
        g.open(null);
        assertTrue(q.w > 0);
        assertTrue(changed(a, b, q) < .05, "coberto: " + changed(a, b, q));
    }

    @Test
    void t49_nomeDeMundoCompridoCabeNaLista() throws Exception {
        frames(100);
        String old = g.session.worldName;
        int k = in.binds.get(br.vortex.client.input.Action.JOGADORES)[0];
        script.then(i -> i.set(k, true));
        BufferedImage[] f = new BufferedImage[2];
        for (int n = 0; n < 2; n++) {
            g.session.worldName = n == 0 ? "A" : "Mundo Maravilhoso Da Mamãe WWWWW";
            frames(3);
            f[n] = shot();
        }
        script.then(i -> i.set(k, false));
        g.session.worldName = old;
        frames(2);
        // painel de 230 no meio, titulo na altura 39: ao lado dele nada muda
        Layout.Place q = new Layout.Place();
        q.y = 34;
        q.w = 50;
        q.h = 18;
        for (float x : new float[]{g.ui.w / 2 - 168, g.ui.w / 2 + 118}) {
            q.x = x;
            assertTrue(changed(f[0], f[1], q) < .01, "saiu do painel em " + x);
        }
        q.x = g.ui.w / 2 - 60;
        assertTrue(changed(f[0], f[1], q) > .05, "o nome aparece");
    }

    /** Avisos demais para a tela: nenhum passa por cima da legenda de sons nem some antes de aparecer. */
    @ParameterizedTest(name = "{displayName} {0} efeitos")
    @ValueSource(ints = {0, 1, 2, 4, 6, 7})
    void t49_avisoSemLugarEsperaAVez(int effects) throws Exception {
        br.vortex.combat.Effect[] all = {br.vortex.combat.Effect.REGENERACAO, br.vortex.combat.Effect.FORCA, br.vortex.combat.Effect.VELOCIDADE, br.vortex.combat.Effect.PROTECAO,
            br.vortex.combat.Effect.FRESCOR, br.vortex.combat.Effect.LENTIDAO, br.vortex.combat.Effect.FRAQUEZA};
        on(() -> {
            p.effects.clear();
            for (int i = 0; i < effects; i++) p.effect(all[i], 6000, 1);
            return 0;
        });
        until(100, () -> g.session.stats.effects().length == effects * 3, "efeitos chegarem");
        g.session.toasts.clear();
        frames(3);
        for (int i = 0; i < 9; i++) g.session.toasts.add(new br.vortex.client.world.Session.Toast(2, "Aviso " + i, "Um aviso comum de teste", -1, System.nanoTime() - 500_000_000L));
        frames(2);
        assertTrue(g.hud.noticesEnd() > 20 && g.hud.noticesEnd() <= g.ui.h - 72, "aviso sobre a legenda: " + g.hud.noticesEnd() + " de " + g.ui.h);
        long now = System.nanoTime(), wait = g.session.toasts.stream().filter(t -> now - t.at() < 300_000_000L).count();
        assertTrue(wait >= 3 && wait <= 8, "esperando: " + wait);
        // os de cima saem, os que esperavam entram
        for (int round = 0; round < 9 && g.session.toasts.size() > 1; round++) {
            int had = g.session.toasts.size();
            g.session.toasts.removeFirst();
            frames(1);
            assertEquals(had - 1, g.session.toasts.size(), "aviso sumiu sem aparecer");
        }
        g.session.toasts.clear();
        on(() -> {
            p.effects.clear();
            return 0;
        });
        until(100, () -> g.session.stats.effects().length == 0, "efeitos sairem");
    }

    @Test
    void t78_efeitoTemBarraQueDiminui() throws Exception {
        var e = br.vortex.combat.Effect.VELOCIDADE;
        on(() -> {
            p.effects.clear();
            p.effect(e, 400, 1);
            return 0;
        });
        until(60, () -> g.session.stats.effects().length == 3, "efeito chegar");
        frames(2);
        int full = hued(e.color);
        until(400, () -> g.session.stats.effects().length == 3 && g.session.stats.effects()[1] < 180, "efeito gastar");
        frames(2);
        int half = hued(e.color);
        assertTrue(full > 30 && half < full * .75 && half > full * .2, full + " " + half);
        on(() -> {
            p.effects.clear();
            return 0;
        });
        until(60, () -> g.session.stats.effects().length == 0, "efeito acabar");
    }

    @ParameterizedTest
    @ValueSource(strings = {"espada_ferro", "picareta_ferro", "machado_ferro", "peitoral_ferro", "escudo_ferro"})
    void t78_forjaMostraOsGanhosDentroDoPainel(String k) throws Exception {
        on(() -> {
            p.inv.slots[9] = ItemStack.of(k, 1);
            p.invDirty = true;
            return 0;
        });
        until(60, () -> g.session.inv.slots[9] != null, "item chegar");
        g.open(new br.vortex.client.ui.Play.Forge());
        frames(2);
        float w = 9 * 22 + 22, x = g.ui.w / 2 - w / 2, y = g.ui.h / 2 - 115;
        BufferedImage a = shot();
        click(Action.Code.mouse(0), x + 20, y + 125);
        frames(2);
        assertTrue(diff(a, shot()) > .002, "nada mudou");
        assertTrue(g.ui.width(g.session.inv.slots[9].gains(), 7.5f) < w - 12, "texto maior que o painel");
        assertTrue(g.ui.width("→", 7.5f) > 2, "a fonte nao tem a seta");
        g.open(null);
    }

    /** Clicar em Desfazer so pergunta; em Confirmar, a peca volta um nivel e a metade do material chega. */
    @ParameterizedTest
    @ValueSource(ints = {1, 3, 5})
    void t79_desfazerNaTelaDaForja(int plus) throws Exception {
        on(() -> {
            p.world.set(10, 100, 8, Blocks.FORJA);
            p.inv.slots[9] = new ItemStack(br.vortex.item.Items.get("espada_ferro"), 1, 0, plus);
            p.invDirty = true;
            return 0;
        });
        until(60, () -> g.session.inv.slots[9] != null, "item chegar");
        g.open(new br.vortex.client.ui.Play.Forge());
        frames(2);
        float w = 9 * 22 + 22, x = g.ui.w / 2 - w / 2, y = g.ui.h / 2 - 115;
        click(Action.Code.mouse(0), x + 20, y + 125);
        frames(2);
        click(Action.Code.mouse(0), x + w - 40, y + 88);
        frames(12);
        assertEquals(plus, g.session.inv.slots[9].plus(), "um clique so pergunta");
        click(Action.Code.mouse(0), x + w - 40, y + 88);
        until(60, () -> g.session.inv.slots[9].plus() == plus - 1, "voltar um nivel");
        ItemStack c = br.vortex.server.Actions.upgradeCost(g.session.inv.slots[9]);
        until(60, () -> g.session.inv.count(c.item()) == c.count() / 2, "material de volta");
        g.open(null);
    }

    @Test
    void t48_minimapaAcompanhaOMundo() throws Exception {
        until(200, () -> g.mini.map.at(0, 8, 8) != 0, "chão no mapa");
        int before = g.mini.map.at(0, 12, 8);
        on(() -> {
            p.world.set(12, 100, 8, Blocks.AREIA);
            return 0;
        });
        until(60, () -> g.mini.map.at(0, 12, 8) != before, "bloco novo aparece no mapa");
        frames(8);
        BufferedImage a = shot();
        g.settings.layout.of(Part.MINIMAPA).on = false;
        frames(2);
        BufferedImage b = shot();
        g.settings.layout.of(Part.MINIMAPA).on = true;
        frames(2);
        assertTrue(changed(a, b, g.settings.layout.of(Part.MINIMAPA)) > .5, "o minimapa ocupa o canto");
    }

    @ParameterizedTest
    @CsvSource({"0,0,true,false", "1,1,true,true", "2,2,false,true", "2,0,false,false"})
    void t48_minimapaEmTodosOsFormatos(int size, int zoom, boolean round, boolean turn) throws Exception {
        Settings s = g.settings;
        s.mapSize = size;
        s.mapZoom = zoom;
        s.mapRound = round;
        s.mapTurn = turn;
        g.session.me.yaw = 57;
        frames(8);
        Layout.Place q = s.layout.of(Part.MINIMAPA);
        assertTrue(q.w > 60 && q.x + q.w <= g.ui.w + 1 && q.y >= -1, q.x + " " + q.w);
        assertFalse(g.mini.under());
        s.mapSize = s.mapZoom = 1;
        s.mapRound = true;
        s.mapTurn = false;
    }

    @Test
    void t48_telaDoMapaMarcaEditaERemove() throws Exception {
        g.mini.map.marks.clear();
        tap(Action.MAPA.key);
        MapScreen m = assertInstanceOf(MapScreen.class, g.screen);
        frames(2);
        click(Action.Code.mouse(1), 100, 120);
        assertEquals(1, g.mini.map.marks.size());
        WorldMap.Mark k = g.mini.map.marks.get(0);
        assertEquals(m.centerX() + (100 - (g.ui.w - 142) / 2) * m.step(), k.x + .5, 1.01);
        assertEquals(m.centerZ() + (120 - (g.ui.h - 24) / 2) * m.step(), k.z + .5, 1.01);
        script.then(i -> i.typed.append("Roça"));
        frames(1);
        script.then(i -> i.keys.add(257));
        frames(2);
        assertEquals("Marco 1Roça", k.name);
        assertNull(m.editing());
        assertInstanceOf(MapScreen.class, g.screen, "Enter só fecha a edição");
        // clicar no marco reabre; Remover apaga
        click(Action.Code.mouse(0), 100, 120);
        assertSame(k, m.editing());
        float x = (g.ui.w - 142) / 2 - 100;
        click(Action.Code.mouse(0), x + 20 + 4 * 22.6, 47);
        assertEquals(4, k.color);
        click(Action.Code.mouse(0), x + 50, 66);
        assertTrue(g.mini.map.marks.isEmpty());
        tap(Action.MAPA.key);
        assertNull(g.screen);
    }

    private void receive(br.vortex.net.Packet p) throws Exception {
        var m = g.session.getClass().getDeclaredMethod("handle", br.vortex.net.Packet.class);
        m.setAccessible(true);
        m.invoke(g.session, p);
    }

    /** Companheiro longe, lugar mostrado e botao de mostrar ao grupo. */
    @Test
    void t75_grupoNoMapa() throws Exception {
        g.mini.map.marks.clear();
        tap(Action.MAPA.key);
        MapScreen m = assertInstanceOf(MapScreen.class, g.screen);
        frames(3);
        var empty = shot();
        int dim = g.session.world.dim, x = (int) Math.floor(m.centerX()), z = (int) Math.floor(m.centerZ());
        receive(new br.vortex.net.Packets.Mates(new String[]{"Beto", "Caio"}, new int[]{dim, x + 30, 70, z + 30, 40, 1 - dim, 0, 70, 0, 100}));
        frames(2);
        var one = shot();
        assertTrue(diff(empty, one) > 0, "companheiro desenhado");
        assertNotNull(g.session.where(g.session.mates.get(0)));
        assertNull(g.session.where(g.session.mates.get(1)), "outra dimensao fica fora do mapa");
        receive(new br.vortex.net.Packets.Shown("Beto", dim, x - 40, 70, z - 20, "Mina"));
        receive(new br.vortex.net.Packets.Shown("Beto", dim, x - 40, 70, z - 20, "Mina"));
        assertEquals(1, g.session.places.size(), "o mesmo lugar nao repete");
        frames(2);
        assertTrue(diff(one, shot()) > 0, "lugar desenhado");
        // clicar nele guarda como marco proprio
        click(Action.Code.mouse(0), (g.ui.w - 142) / 2 - 39.5 / m.step(), (g.ui.h - 24) / 2 - 19.5 / m.step());
        assertEquals(1, g.mini.map.marks.size());
        assertEquals("Mina", g.mini.map.marks.get(0).name);
        assertTrue(g.session.places.isEmpty());
        assertNotNull(m.editing());
        // com mais alguem no mundo aparece o botao do meio
        // o servidor reenvia a lista verdadeira a cada 5 s: fica parado enquanto vale a de mentira
        var held = new java.util.concurrent.CountDownLatch(1);
        var go = new java.util.concurrent.CountDownLatch(1);
        g.server.run(() -> {
            held.countDown();
            try {
                go.await(20, java.util.concurrent.TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        try {
            assertTrue(held.await(20, java.util.concurrent.TimeUnit.SECONDS), "servidor parado");
            frames(3);
            g.session.roster = new br.vortex.net.Packets.Roster(new String[]{"Ana", "Beto"}, new int[]{1, 1});
            frames(2);
            click(Action.Code.mouse(0), (g.ui.w - 142) / 2, 66);
        } finally {
            go.countDown();
        }
        assertNull(m.editing());
        assertEquals(1, g.mini.map.marks.size(), "mostrar nao apaga");
        tap(Action.MAPA.key);
        assertNull(g.screen);
        g.session.mates.clear();
        g.session.roster = new br.vortex.net.Packets.Roster(new String[0], new int[0]);
        g.mini.map.marks.clear();
    }

    @Test
    void t48_telaDoMapaArrastaEAproxima() throws Exception {
        tap(Action.MAPA.key);
        MapScreen m = (MapScreen) g.screen;
        frames(2);
        double x = m.centerX(), z = m.centerZ();
        point(150, 100);
        script.then(i -> i.set(1000, true));
        frames(1);
        point(110, 130);
        frames(2);
        script.then(i -> i.set(1000, false));
        frames(2);
        assertEquals(x + 40 * m.step(), m.centerX(), .6);
        assertEquals(z - 30 * m.step(), m.centerZ(), .6);
        assertNull(m.editing());
        point(60, 60);
        double s = m.step(), wx = m.centerX() + (60 - (g.ui.w - 142) / 2) * s;
        script.then(i -> i.scroll = 1);
        frames(1);
        assertTrue(m.step() < s);
        assertEquals(wx, m.centerX() + (60 - (g.ui.w - 142) / 2) * m.step(), .01, "o ponto sob o mouse fica parado");
        for (int i = 0; i < 9; i++) {
            script.then(q -> q.scroll = -1);
            frames(1);
        }
        assertEquals(4, m.step());
        tap(Action.PAUSA.key);
        assertNull(g.screen);
    }

    @Test
    void t48_quedaViraMarco() throws Exception {
        g.mini.map.marks.clear();
        on(() -> {
            p.hurt(br.vortex.combat.DamageType.VENENO, 1000, null, 0);
            return 0;
        });
        until(100, () -> g.session.dead, "morrer");
        frames(3);
        assertEquals(1, g.mini.map.marks.size());
        assertEquals(WorldMap.DEATH, g.mini.map.marks.get(0).name);
        g.session.conn.send(new br.vortex.net.Packets.RespawnReq());
        until(200, () -> !g.session.dead && g.screen == null, "voltar");
    }

    // ---- editor da interface

    @ParameterizedTest
    @EnumSource(value = Part.class, names = "MARCOS", mode = EnumSource.Mode.EXCLUDE)
    void t49_cadaParteMoveEVolta(Part q) throws Exception {
        g.open(new LayoutEditor(null));
        frames(2);
        Layout l = g.settings.layout;
        Layout.Place v = l.of(q);
        assertTrue(v.w > 0 && v.h > 0, "aparece no editor");
        float x = v.x, y = v.y, dx = v.x + v.w / 2 > g.ui.w / 2 ? -31 : 31, dy = v.y + v.h / 2 > g.ui.h / 2 ? -17 : 17;
        l.move(q, dx, dy, g.ui.w, g.ui.h);
        frames(2);
        assertEquals(x + dx, v.x, 1.1);
        assertEquals(y + dy, v.y, 1.1);
        l.reset(q);
        frames(2);
        assertEquals(x, v.x, 1.1);
        assertEquals(y, v.y, 1.1);
        g.screen.back();
        assertNull(g.screen);
    }

    @Test
    void t49_arrastaComOMouseEscondeERestaura() throws Exception {
        g.open(new LayoutEditor(null));
        LayoutEditor e = (LayoutEditor) g.screen;
        frames(2);
        Layout.Place v = g.settings.layout.of(Part.MISSAO);
        float x = v.x, y = v.y;
        point(v.x + 10, v.y + 8);
        script.then(i -> i.set(1000, true));
        frames(1);
        assertEquals(Part.MISSAO, e.picked());
        point(v.x + 50, v.y + 28);
        frames(1);
        script.then(i -> i.set(1000, false));
        frames(2);
        assertEquals(x + 40, v.x, 1.1);
        assertEquals(y + 20, v.y, 1.1);
        script.then(i -> i.scroll = 1);
        frames(2);
        assertEquals(1.05f, v.k, .001);
        click(1001, v.x + 10, v.y + 8);
        assertFalse(v.on);
        frames(2);
        assertTrue(v.w > 0, "oculta continua ao alcance no editor");
        float px = g.ui.w / 2 - 118, py = g.ui.h / 2 - 51;
        click(1000, px + 100, py + 59);
        assertTrue(v.on);
        assertEquals(1, v.k);
        assertEquals(0, v.dx);
        click(1000, px + 190, py + 59);
        assertNull(g.screen);
    }

    @Test
    void t49_escondidaSomeDoJogo() throws Exception {
        Layout.Place v = g.settings.layout.of(Part.BARRA);
        frames(2);
        assertTrue(v.w > 100);
        v.on = false;
        frames(2);
        assertEquals(0, v.w);
        v.on = true;
        frames(2);
        assertTrue(v.w > 100);
    }

    @Test
    void t49_equipamentoMostraDesgaste() throws Exception {
        Layout.Place v = g.settings.layout.of(Part.EQUIPAMENTO);
        assertFalse(v.on, "de fábrica desligado");
        v.on = true;
        frames(2);
        assertEquals(0, v.w, "nada vestido, nada na tela");
        on(() -> {
            p.inv.slots[0] = ItemStack.of("machado_madeira", 1);
            p.invDirty = true;
            return 0;
        });
        until(40, () -> v.w > 15, "item na mão aparece");
        v.on = false;
    }

    @ParameterizedTest
    @CsvSource({"640,360", "853,480", "1280,360", "400,700"})
    void t49_nuncaSaiDaTelaESegueOTamanho(float w, float h) {
        Layout l = new Layout();
        Layout.Place q = l.of(Part.MINIMAPA);
        q.w = q.h = 90;
        q.x = 640 - 98;
        q.y = 8;
        l.move(Part.MINIMAPA, 500, -500, 640, 360);
        assertEquals(550, q.x, .01);
        assertEquals(0, q.y, .01);
        // canto direito continua no canto direito em outra janela
        assertEquals(1, q.ax);
        assertEquals(w, q.ax * w + q.dx - 8, .01);
        l.move(Part.MINIMAPA, -900, 900, 640, 360);
        assertEquals(0, q.ax);
        assertEquals(1, q.ay);
        l.size(Part.MINIMAPA, 9, 640, 360);
        assertEquals(2, q.k);
        assertTrue(q.x >= 0 && q.y >= 0 && q.x + q.w <= 640.01 && q.y + q.h <= 360.01);
        l.size(Part.MINIMAPA, 0, 640, 360);
        assertEquals(.5f, q.k);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "sim", "true;1;2", "true;NaN;0;0;0;1", "true;1;0;Infinity;0;1", "x;y;z;w;k;q"})
    void t49_arquivoEstragadoVoltaAoPadrao(String s) {
        Properties o = new Properties();
        o.setProperty("tela.BARRA", s);
        Layout l = new Layout();
        l.load(o);
        assertTrue(l.on(Part.BARRA));
        assertEquals(.5f, l.of(Part.BARRA).ax);
        assertEquals(1, l.of(Part.BARRA).k);
    }

    @Test
    void t49_opcoesGuardamAOrganizacao(@TempDir Path d) {
        Input i = new Input(new ScriptInput());
        Settings a = new Settings(d).load(i);
        Layout.Place q = a.layout.of(Part.MISSAO);
        q.on = false;
        q.dx = 12.5f;
        q.k = 1.35f;
        a.mapZoom = 2;
        a.mapRound = false;
        a.save(i);
        Settings b = new Settings(d).load(i);
        assertFalse(b.layout.on(Part.MISSAO));
        assertEquals(12.5f, b.layout.of(Part.MISSAO).dx);
        assertEquals(1.35f, b.layout.of(Part.MISSAO).k);
        assertEquals(2, b.mapZoom);
        assertFalse(b.mapRound);
        assertTrue(b.layout.on(Part.BUSSOLA));
    }

    @Test
    void t49_opcaoAntigaDaBussolaVale(@TempDir Path d) throws Exception {
        java.nio.file.Files.writeString(d.resolve("opcoes.properties"), "bussola=false\n");
        assertFalse(new Settings(d).load(new Input(new ScriptInput())).layout.on(Part.BUSSOLA));
    }

    // ---- fisica visual

    private BufferedImage still() throws Exception {
        for (int i = 0; i < 2; i++) {
            g.frame(0, System.nanoTime());
            w.swap();
        }
        return shot();
    }

    @Test
    void t51_anelApareceNaAgua() throws Exception {
        var q = g.settings.quality;
        int old = q.water;
        q.water = 1;
        g.applyVideo();
        on(() -> {
            for (int x = 1; x < 16; x++) for (int z = 1; z < 16; z++) p.world.set(x, 99, z, Blocks.AGUA);
            for (int x = 1; x < 16; x++) for (int z = 1; z < 16; z++) p.world.set(x, 98, z, Blocks.PEDRA);
            for (int z = 6; z < 9; z++) p.world.set(8, 99, z, Blocks.PEDRA);
            return 0;
        });
        frames(12);
        g.session.me.pitch = 40;
        g.hideHud = true;
        frames(10);
        g.session.ripples.add(8.5, 11, 99.9, 1.5);
        frames(8);
        // o tempo parado (dt 0) deixa o anel como unica diferenca entre as imagens
        // se o servidor manda a hora entre as duas, o sol anda e o reflexo muda: espera uma dupla sem aviso no meio
        BufferedImage a = still(), b = still();
        for (int i = 0; i < 20 && diff(a, b) > 0; i++) {
            a = b;
            b = still();
        }
        for (int i = 0; i < Ripples.LIFE; i++) g.session.ripples.tick();
        BufferedImage c = still();
        g.hideHud = false;
        q.water = old;
        g.applyVideo();
        double same = diff(a, b), ring = diff(b, c);
        assertTrue(same < .001 && ring > .005, "mesmo instante " + same + ", sem o anel " + ring);
    }

    @Test
    void t51_animalAbatidoTombaESome() throws Exception {
        on(() -> {
            // ha porcos soltos no terreno la embaixo: so interessa o da plataforma
            var e = new br.vortex.entity.Mob(p.world, br.vortex.entity.EntityType.PORCO);
            e.pos(8.5, 100, 11.5);
            p.world.spawn(e);
            return 0;
        });
        until(60, () -> g.session.entities.values().stream().anyMatch(e -> e.type == br.vortex.entity.EntityType.PORCO && e.y > 98), "aparecer");
        on(() -> {
            for (var e : p.world.entities()) if (e.type == br.vortex.entity.EntityType.PORCO && e.y > 98) ((br.vortex.entity.Living) e).hurt(br.vortex.combat.DamageType.CORPO, 1000, p, .5);
            return 0;
        });
        // la embaixo uma raposa pode abater outro animal na mesma hora: vale so o da plataforma
        until(60, () -> g.session.entities.values().stream().anyMatch(e -> e.corpse != null && e.y > 98), "tombar");
        var e = g.session.entities.values().stream().filter(k -> k.corpse != null && k.y > 98).findFirst().orElseThrow();
        frames(30);
        assertEquals(90, e.corpse.lean, 1);
        assertEquals(100, e.corpse.y, .05);
        until(60, () -> !g.session.entities.containsValue(e), "sumir");
    }
}
