package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.ui.Menus;
import br.vortex.client.ui.Play;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerPlayer;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 102: sair da partida pelos botoes, voltar a ela e desistir de reconectar. */
class LeaveTest extends Stage {
    private GameServer far;
    private int port;
    private @TempDir Path there;

    @AfterAll
    void shut() { if (far != null) far.stop(); }

    /** Clica em um ponto da tela, em unidades da interface. */
    private void click(float x, float y) throws Exception {
        float s = g.ui.scale;
        script.click(x * s, y * s);
        frames(3);
    }

    /** Quadros de um quarto de segundo: cem deles cobrem as seis tentativas. */
    private void pass(int n) throws Exception {
        for (int i = 0; i < n; i++) {
            g.frame(.25, System.nanoTime());
            w.swap();
            Thread.sleep(10);
        }
    }

    private void back() throws Exception {
        g.play(g.worlds.list().get(0).dir());
        until(900, () -> g.session != null && g.session.spawned && g.screen == null, "voltar ao mundo");
        p = g.server.player("Ana");
    }

    /** Entra no mundo de outra pessoa e perde a conexao no meio do jogo. */
    private void drop() throws Exception {
        visit();
        g.session.conn.close("queda");
        until(20, () -> g.session == null && g.screen instanceof Menus.Wait, "esperar para reconectar");
    }

    private void visit() throws Exception {
        if (far == null) {
            ServerConfig c = new ServerConfig();
            c.seed = 7;
            c.difficulty = 0;
            far = new GameServer(c, there);
            far.start();
            port = far.openLan(0);
        }
        g.leave();
        g.join("127.0.0.1", port);
        until(900, () -> g.session != null && g.session.spawned && g.screen == null, "entrar no mundo alheio");
    }

    @Test
    void t102_salvarESairPelaPausa() throws Exception {
        g.open(new Play.Pause());
        frames(3);
        click(g.ui.w / 2, g.ui.h / 2 - 98 + 38 + 119);
        assertInstanceOf(Menus.Main.class, g.screen);
        assertNull(g.session);
        assertNull(g.server);
        frames(5);
        back();
    }

    @Test
    void t102_sairPelaTelaDeQueda() throws Exception {
        on(() -> {
            p.mode = br.vortex.server.GameMode.SOBREVIVENCIA;
            p.invuln = 0;
            return p.hurt(br.vortex.combat.DamageType.VAZIO, 1000, null, 0);
        });
        until(600, () -> g.screen instanceof Play.Death, "tela de queda");
        // a tela abre os botoes aos poucos
        frames(25);
        assertInstanceOf(Play.Death.class, g.screen);
        click(g.ui.w / 2, g.ui.h * .62f + 40);
        assertInstanceOf(Menus.Main.class, g.screen);
        back();
        frames(20);
        assertFalse(g.session.dead);
        assertTrue(p.alive(), "volta de pe");
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 1, 3, 6, 9})
    void t102_cancelarAReconexaoFicaNoMenu(int wait) throws Exception {
        drop();
        frames(wait);
        g.leave();
        for (int i = 0; i < 100; i++) {
            pass(1);
            assertInstanceOf(Menus.Main.class, g.screen, "quadro " + i);
            assertNull(g.session);
        }
        back();
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 2, 5})
    void t102_cancelarEJogarOutroMundo(int wait) throws Exception {
        drop();
        frames(wait);
        g.leave();
        back();
        ServerPlayer me = p;
        pass(100);
        assertNotNull(g.server, "ainda no proprio mundo");
        assertNull(g.screen);
        assertSame(me, g.server.player("Ana"));
        assertNull(far.player("Ana"));
    }

    /** Expulsao e fim do mundo dizem o motivo; so queda de verdade tenta voltar sozinha. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(strings = {"expulsar", "outro lugar", "fim"})
    void t102_motivoDaSaidaApareceNaTela(String how) throws Exception {
        for (int i = 0; i < 5; i++) {
            visit();
            GameServer s = far;
            if (how.equals("fim")) {
                s.stop();
                far = null;
            } else s.run(() -> {
                var c = s.player("Ana").conn;
                c.send(new Packets.Kick(how));
                c.close(how);
            });
            for (int f = 0; f < 200 && g.session != null; f++) frames(1);
            assertInstanceOf(Menus.Problem.class, g.screen, "vez " + i);
            frames(10);
            assertNull(g.session);
        }
        back();
    }

    /** Desistir de abrir um mundo e abrir o mesmo de novo logo em seguida. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 1, 2, 5, 12})
    void t102_cancelarAAberturaEAbrirDeNovo(int wait) throws Exception {
        g.leave();
        for (int i = 0; i < 4; i++) {
            g.play(g.worlds.list().get(0).dir());
            frames(wait);
            g.leave();
        }
        g.play(g.worlds.list().get(0).dir());
        for (int i = 0; i < 900 && !(g.session != null && g.session.spawned && g.screen == null); i++) {
            assertFalse(g.screen instanceof Menus.Problem, "o mundo nao abriu");
            frames(1);
        }
        p = g.server.player("Ana");
    }

    /** Com cada tela aberta, inclusive o mapa no meio da edicao de um marco. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(strings = {"mapa", "mochila", "opcoes", "conversa", "personagem"})
    void t102_quedaDaConexaoComTelaAberta(String k) throws Exception {
        for (boolean lost : new boolean[]{true, false}) {
            g.open(switch (k) {
                case "mapa" -> new br.vortex.client.ui.MapScreen();
                case "mochila" -> new Play.Bag(-1);
                case "opcoes" -> new Menus.Options(new Play.Pause());
                case "conversa" -> new Play.Talk("oi");
                default -> new br.vortex.client.ui.Dresser(new Play.Pause());
            });
            frames(2);
            if (k.equals("mapa")) {
                // clique direito cria um marco e abre a edicao
                float s = g.ui.scale;
                script.then(i -> {
                    i.mouseX = g.ui.w / 2 * s;
                    i.mouseY = g.ui.h / 2 * s;
                }).tap(br.vortex.client.input.Action.Code.mouse(1));
                frames(4);
            }
            if (lost) {
                g.session.conn.close("queda");
                until(20, () -> g.screen instanceof Menus.Problem, "avisar que acabou");
            } else g.leave();
            frames(2);
            assertNull(g.session);
            back();
        }
    }

    @Test
    void t102_semCancelarReconecta() throws Exception {
        drop();
        until(200, () -> g.session != null && g.session.spawned && g.screen == null, "reconectar");
        assertNull(g.server);
        g.leave();
        back();
    }
}
