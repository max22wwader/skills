package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.audio.SoundForge;
import br.vortex.client.input.Action;
import br.vortex.client.ui.Dresser;
import br.vortex.client.ui.Play;
import br.vortex.client.world.Session;
import br.vortex.client.world.Wardrobe;
import br.vortex.item.Items;
import br.vortex.net.Packets;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Look;
import br.vortex.rpg.Look.Slot;
import java.awt.image.BufferedImage;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Editor de personagem, conquistas e avisos com o jogo rodando. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class LookTest extends Stage {
    private static final int LEFT = Action.Code.mouse(0);

    private void point(double x, double y) {
        in.mouseX = x * g.ui.scale;
        in.mouseY = y * g.ui.scale;
    }

    private void click(double x, double y) throws Exception {
        point(x, y);
        frames(1);
        tap(LEFT);
        frames(1);
    }

    private static Object get(Object o, String f) throws Exception {
        Field q = o.getClass().getDeclaredField(f);
        q.setAccessible(true);
        return q.get(o);
    }

    private static void set(Object o, String f, Object v) throws Exception {
        Field q = o.getClass().getDeclaredField(f);
        q.setAccessible(true);
        q.set(o, v);
    }

    // medidas do editor: painel no meio, partes 200 depois da borda, seis colunas
    private float cw() { return (Math.min(620, g.ui.w - 12) - 212) / 6; }
    private float px() { return g.ui.w / 2 - Math.min(620, g.ui.w - 12) / 2; }
    private float py() { return g.ui.h / 2 - Math.min(346, g.ui.h - 10) / 2; }
    private void tab(int i) throws Exception { click(px() + 200 + i % 6 * cw() + 30, py() + 28 + i / 6 * 18 + 8); }
    private void card(int i, float down) throws Exception { click(px() + 200 + i % 6 * cw() + 30, py() + 68 + down + i / 6 * 72 + 30); }

    private Dresser editor() throws Exception {
        while (g.wardrobe.saved.size() > 1) g.wardrobe.remove(1);
        g.wardrobe.set(0, "Meu personagem", Look.of("Ana"));
        Dresser d = new Dresser(null);
        g.open(d);
        frames(4);
        return d;
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10})
    void t63_cadaAbaAbreEDesenha(int i) throws Exception {
        Dresser d = editor();
        BufferedImage a = shot();
        tab(i);
        assertEquals(i, get(d, "tab"));
        frames(8);
        if (i > 0) assertTrue(diff(a, shot()) > .01, "aba " + i);
    }

    @Test
    void t63_escolherVesteNoMundo() throws Exception {
        editor();
        tab(2);
        card(1, 12);
        assertEquals(1, g.wardrobe.look().get(Slot.CHAPEU));
        until(60, () -> g.server.player("Ana").look.get(Slot.CHAPEU) == 1, "servidor recebe a aparencia");
        until(60, () -> g.wardrobe.look().equals(g.session.self.look), "e devolve a quem joga");
    }

    @Test
    void t63_corSeEscolheNoQuadrinho() throws Exception {
        editor();
        click(px() + 200 + 5 * 21 + 8, py() + 68 + 12 + 8);
        assertEquals(5, g.wardrobe.look().get(Slot.PELE));
    }

    @Test
    void t63_trancadoSoSeExperimenta() throws Exception {
        g.wardrobe.earned.clear();
        Dresser d = editor();
        tab(7);
        Look was = g.wardrobe.look();
        card(1, 12);
        assertEquals(was, g.wardrobe.look());
        assertEquals(1, ((Look) get(d, "trial")).get(Slot.CAPA));
        assertTrue(((String) get(d, "how")).startsWith("Conquista"));
        g.wardrobe.earn(Slot.CAPA.options[1].from());
        card(1, 12);
        assertEquals(1, g.wardrobe.look().get(Slot.CAPA));
        assertNull(get(d, "trial"));
    }

    @Test
    void t63_arrastarGiraERodaAproxima() throws Exception {
        Dresser d = editor();
        double was = (double) get(d, "turn");
        point(px() + 80, py() + 150);
        frames(1);
        script.then(i -> i.set(LEFT, true));
        frames(1);
        point(px() + 120, py() + 150);
        frames(2);
        script.then(i -> i.set(LEFT, false));
        frames(1);
        assertEquals(was + 56, (double) get(d, "turn"), 3);
        script.then(i -> i.scroll = 1);
        frames(1);
        assertTrue((double) get(d, "near") > .9);
    }

    @Test
    void t63_galeriaCriaDuplicaEApagaComConfirmacao() throws Exception {
        Dresser d = editor();
        tab(10);
        float y = py() + 68 + 12 + 72 + 8, right = px() + 200 + 6 * cw();
        click(right - 160, y);
        assertEquals(2, g.wardrobe.saved.size());
        click(right - 100, y);
        assertEquals(3, g.wardrobe.saved.size());
        click(right - 40, y);
        assertEquals(3, g.wardrobe.saved.size(), "primeiro clique so pergunta");
        assertEquals(true, get(d, "sure"));
        click(right - 40, y);
        assertEquals(2, g.wardrobe.saved.size());
        // prontas: a segunda vira uma aparencia nova
        click(px() + 200 + cw() + 30, y - 8 + 23 + 12 + 30);
        assertEquals(Wardrobe.READY.get(1).look(), g.wardrobe.look());
    }

    @Test
    void t63_ficaGuardadoAoLadoDasOpcoes() throws Exception {
        editor();
        g.wardrobe.add("Rio", Wardrobe.READY.get(3).look());
        frames(2);
        Wardrobe r = Wardrobe.parse(Files.readString(home.resolve("aparencias.txt")));
        assertEquals(g.wardrobe.saved, r.saved);
        assertEquals(g.wardrobe.look(), r.look());
        assertFalse(Files.exists(home.resolve("aparencias.tmp")));
    }

    @Test
    void t63_equipamentoAtualEConjuntos() throws Exception {
        Dresser d = editor();
        BufferedImage a = shot();
        for (int k = 1; k < 7; k++) {
            click(px() + 180, py() + Math.min(346, g.ui.h - 10) - 40 - 44 + 28 + 25 + 8);
            assertEquals(k, get(d, "kit"));
        }
        frames(2);
        assertTrue(diff(a, shot()) > .01, "armadura aparece");
    }

    private static Packets.Feats feats(Achievement... l) {
        int n = Achievement.values().length;
        int[] w = new int[n], h = new int[n];
        for (Achievement a : l) {
            w[a.ordinal()] = 1767225600;
            h[a.ordinal()] = a.goal;
        }
        return new Packets.Feats(w, h);
    }

    @Test
    void t63_conquistaDoMundoLiberaEnfeite() throws Exception {
        g.wardrobe.earned.clear();
        g.session.feats = feats(Achievement.POMAR, Achievement.MESTRE);
        frames(2);
        assertTrue(g.wardrobe.earned.contains(Achievement.POMAR) && g.wardrobe.earned.contains(Achievement.MESTRE));
        frames(1);
        assertTrue(Files.readString(home.resolve("aparencias.txt")).contains("tem POMAR"));
    }

    @SuppressWarnings("unchecked")
    private List<Achievement> list(Object board) throws Exception {
        Method m = board.getClass().getDeclaredMethod("list", Game.class);
        m.setAccessible(true);
        return (List<Achievement>) m.invoke(board, g);
    }

    @Test
    void t63_filtrosDasConquistas() throws Exception {
        g.session.feats = feats(Achievement.POMAR, Achievement.MESTRE);
        Play.Journal j = new Play.Journal(2);
        g.open(j);
        frames(2);
        Object b = get(j, "board");
        int all = Achievement.values().length;
        assertEquals(all, list(b).size());
        set(b, "show", 1);
        assertEquals(2, list(b).size());
        set(b, "show", 2);
        assertEquals(all - 2, list(b).size());
        set(b, "show", 0);
        set(b, "cat", Achievement.MESTRE.cat.ordinal());
        assertTrue(list(b).contains(Achievement.MESTRE) && list(b).stream().allMatch(a -> a.cat == Achievement.MESTRE.cat));
        set(b, "cat", -1);
        ((StringBuilder) get(b, "find")).append("pomar");
        assertEquals(List.of(Achievement.POMAR), list(b));
    }

    @Test
    void t63_secretaNaoSeEntregaNaBusca() throws Exception {
        Play.Journal j = new Play.Journal(2);
        g.session.feats = feats();
        g.open(j);
        frames(1);
        Object b = get(j, "board");
        for (Achievement a : Achievement.values()) if (a.secret) {
            StringBuilder q = (StringBuilder) get(b, "find");
            q.setLength(0);
            q.append(a.nome);
            assertFalse(list(b).contains(a), a.nome);
            g.session.feats = feats(a);
            assertTrue(list(b).contains(a), a.nome);
            g.session.feats = feats();
        }
        for (Slot s : Slot.values()) for (Look.Option o : s.options) if (o.from() != null && o.from().secret) assertFalse(Wardrobe.how(o).contains(o.from().nome) || Wardrobe.how(o).contains(o.from().desc));
    }

    @Test
    void t63_avisoApareceETeclaAbreAsConquistas() throws Exception {
        g.session.toasts.clear();
        frames(2);
        BufferedImage a = shot();
        on(() -> {
            p.toast(5, Achievement.POMAR.nome, Achievement.POMAR.desc, Items.get("laranja"));
            return 0;
        });
        until(40, () -> !g.session.toasts.isEmpty(), "aviso chega");
        frames(12);
        assertTrue(diff(a, shot()) > .01, "cartao na tela");
        assertNull(g.screen, "o jogo nao para");
        tap(in.binds.get(Action.HABILIDADES)[0]);
        frames(1);
        assertInstanceOf(Play.Journal.class, g.screen);
        assertEquals(2, get(g.screen, "tab"));
        g.session.toasts.clear();
        g.open(null);
        frames(2);
        tap(in.binds.get(Action.HABILIDADES)[0]);
        frames(1);
        assertEquals(0, get(g.screen, "tab"));
    }

    @Test
    void t63_clicarNoAvisoPorCimaDaMochila() throws Exception {
        g.session.toasts.clear();
        g.open(new Play.Bag(-1));
        g.session.toasts.add(new Session.Toast(5, Achievement.SENHOR.nome, Achievement.SENHOR.desc, Items.get("laranja").id, System.nanoTime()));
        frames(14);
        click(g.ui.w - 60, 24);
        assertInstanceOf(Play.Journal.class, g.screen);
        g.session.toasts.clear();
    }

    @Test
    void t63_somPorRaridade() {
        int was = 0;
        for (Achievement.Rarity r : Achievement.Rarity.values()) {
            String k = "feito_" + r.ordinal();
            assertTrue(SoundForge.keys().contains(k));
            int n = SoundForge.make(k, 0).length;
            assertTrue(n > was, "mais raro, mais longo");
            was = n;
        }
        for (Achievement a : Achievement.values()) assertEquals("feito_" + a.rarity.ordinal(), Wardrobe.chime(new Session.Toast(5, a.nome, a.desc, -1, 0)));
        assertEquals("aviso", Wardrobe.chime(new Session.Toast(6, Achievement.POMAR.nome, "", -1, 0)));
    }

    private static final int T = 30;

    private static double tile(BufferedImage a, BufferedImage b, int x, int y) { return diff(a.getSubimage(x, y, T, T), b.getSubimage(x, y, T, T)); }

    @Test
    void t63_brilhoAoFabricar() throws Exception {
        Play.Bag b = new Play.Bag(-1);
        g.open(b);
        frames(3);
        BufferedImage a = shot();
        set(b, "made", true);
        frames(4);
        // a luz e pequena: procura o ladrilho que mais mudou e acompanha so ele
        BufferedImage c = shot();
        int bx = 0, by = 0;
        for (int y = 0; y + T <= H; y += T / 2) for (int x = 0; x + T <= W; x += T / 2) if (tile(a, c, x, y) > tile(a, c, bx, by)) {
            bx = x;
            by = y;
        }
        double lit = tile(a, c, bx, by);
        assertTrue(lit > .1, "luz em volta do resultado: " + lit);
        frames(14);
        double after = tile(a, shot(), bx, by);
        assertTrue(after < .02, "e some logo: " + lit + " " + after);
    }

    @Test
    void t63_umLetreiroDeLugarPorVez() throws Exception {
        g.session.toasts.clear();
        on(() -> {
            p.toast(1, "Primeira", "a", null);
            p.toast(0, "Aviso", "b", null);
            p.toast(1, "Segunda", "c", null);
            return null;
        });
        until(40, () -> g.session.toasts.stream().anyMatch(t -> t.title().equals("Segunda")), "letreiro chega");
        assertEquals(java.util.List.of("Aviso", "Segunda"), g.session.toasts.stream().map(t -> t.title()).toList());
        g.session.toasts.clear();
    }
}
