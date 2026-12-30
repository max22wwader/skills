package br.vortex.client.render;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.Wardrobe;
import br.vortex.entity.EntityType;
import br.vortex.rpg.Look;
import br.vortex.rpg.Look.Slot;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** O boneco desenhado muda com cada escolha da aparencia. */
class FigureTest {
    private static final Figure FIG = new Figure(new EntityRenderer(new Textures()));

    private static int[] draw(Look l, int kit) { return FIG.doll(l, null, kit, 0, 1, .98, 0).data().copy(); }

    /** Limites do que foi desenhado: x0, y0, z0, x1, y1, z1. */
    private static float[] box(int[] a) {
        float[] b = {99, 99, 99, -99, -99, -99};
        for (int i = 0; i < a.length; i += 9) for (int k = 0; k < 3; k++) {
            float v = Float.intBitsToFloat(a[i + k]);
            b[k] = Math.min(b[k], v);
            b[k + 3] = Math.max(b[k + 3], v);
        }
        return b;
    }

    /** Uma aparencia em que toda cor tem onde aparecer. */
    private static Look full() {
        Look l = Look.of("Ana");
        for (Slot s : List.of(Slot.CABELO, Slot.CHAPEU, Slot.ROUPA, Slot.CALCA, Slot.CALCADO, Slot.LUVA, Slot.CAPA)) l = l.with(s, 3 % s.options.length);
        return l;
    }

    @ParameterizedTest
    @EnumSource(value = Slot.class, mode = EnumSource.Mode.EXCLUDE, names = "TITULO")
    void t62_cadaOpcaoMudaODesenho(Slot s) {
        Set<Integer> seen = new HashSet<>();
        for (int i = 0; i < s.options.length; i++) assertTrue(seen.add(Arrays.hashCode(draw(full().with(s, i), Figure.NADA))), s + " " + s.options[i].nome());
    }

    @Test
    void t62_tituloNaoMexeNoCorpo() {
        int[] a = draw(full(), Figure.NADA);
        for (int i = 0; i < Slot.TITULO.options.length; i++) assertArrayEquals(a, draw(full().with(Slot.TITULO, i), Figure.NADA));
    }

    @ParameterizedTest
    @ValueSource(strings = {"Ana", "Rui", "Viajante", "", "Zé do Brejo"})
    void t62_quemNaoEscolheuContinuaComARoupaDoNome(String n) {
        ClientEntity old = new ClientEntity(3, EntityType.JOGADOR, 0, 0, 0, 180, n, 0, 20, 20);
        assertEquals(Look.of(n), EntityRenderer.look(old, new java.util.HashMap<>()));
        Wardrobe w = new Wardrobe();
        w.greet(n);
        assertEquals(Look.of(n), w.look());
        w.greet("Outro");
        if (!n.isEmpty()) assertEquals(Look.of(n), w.look(), "so vale na primeira vez");
    }

    @Test
    void t62_cadaArmaduraMudaODesenho() {
        Set<Integer> seen = new HashSet<>();
        for (int k = 0; k < Figure.kits(); k++) if (k != Figure.ATUAL) assertTrue(seen.add(Arrays.hashCode(draw(full(), k))), Figure.kit(k));
        assertEquals(6, seen.size());
    }

    @Test
    void t62_elmoGuardaOChapeu() {
        int[] a = draw(full().with(Slot.CHAPEU, 1), Figure.CONJUNTO);
        for (int i = 0; i < Slot.CHAPEU.options.length; i++) assertArrayEquals(a, draw(full().with(Slot.CHAPEU, i), Figure.CONJUNTO), "chapeu " + i);
    }

    @Test
    void t62_corpoTemTamanhoDeGenteComQualquerRoupa() {
        for (Slot s : Slot.values()) for (int i = 0; i < s.options.length; i++) {
            float[] b = box(draw(full().with(s, i), Figure.NADA));
            assertTrue(b[4] - b[1] > 1.7 && b[4] - b[1] < 2.7 && b[3] - b[0] > .7 && b[3] - b[0] < 2.1 && b[5] - b[2] > .25 && b[5] - b[2] < 1.5, s + " " + i + " " + Arrays.toString(b));
            assertEquals(-.98, b[1], .06, "pes no chao com " + s + " " + i);
        }
    }

    @Test
    void t62_giroAproximacaoEAltura() {
        int[] a = draw(full(), Figure.NADA);
        assertFalse(Arrays.equals(a, FIG.doll(full(), null, Figure.NADA, 90, 1, .98, 0).data().copy()));
        float[] p = box(a), q = box(FIG.doll(full(), null, Figure.NADA, 0, 2, .5, 0).data().copy());
        assertEquals(p[1] + .48, q[1], .01);
        assertEquals(p[2] - 1.5, q[2], .02);
    }

    @Test
    void t62_vitrineNaoDependeDaLuzNemGuardaResto() {
        int[] a = draw(full(), Figure.NADA);
        for (int i = 8; i < a.length; i += 9) assertEquals(0xff000000, a[i]);
        draw(Look.of("Rui"), Figure.kits() - 1);
        assertArrayEquals(a, draw(full(), Figure.NADA));
    }

    @Test
    void t62_equipamentoDeAgoraVemDoJogador() {
        ClientEntity me = new ClientEntity(1, EntityType.JOGADOR, 0, 0, 0, 0, "Ana", 0, 20, 20);
        Arrays.fill(me.armor, -1);
        me.held = me.off = -1;
        assertArrayEquals(draw(full(), Figure.NADA), FIG.doll(full(), me, Figure.ATUAL, 0, 1, .98, 0).data().copy());
        me.armor[1] = br.vortex.item.Items.get("peitoral_ferro").id;
        me.held = br.vortex.item.Items.get("espada_ferro").id;
        assertTrue(FIG.doll(full(), me, Figure.ATUAL, 0, 1, .98, 0).data().n > draw(full(), Figure.NADA).length);
    }

    @Test
    void t62_prontasSaoLivresEDiferentes() {
        Set<Integer> seen = new HashSet<>();
        Set<String> names = new HashSet<>();
        for (Wardrobe.Outfit o : Wardrobe.READY) {
            for (Slot s : Slot.values()) assertNull(o.look().option(s).from(), o.name() + " " + s + " " + o.look().option(s).nome());
            assertTrue(seen.add(Arrays.hashCode(draw(o.look(), Figure.NADA))) && names.add(o.name()), o.name());
        }
        assertTrue(seen.size() >= 6);
    }

    @Test
    void t62_abasCobremTodasAsPartesUmaVez() {
        Set<Slot> all = EnumSet.noneOf(Slot.class);
        for (Wardrobe.Tab t : Wardrobe.TABS) for (Slot s : t.slots()) assertTrue(all.add(s), s.name());
        assertEquals(EnumSet.allOf(Slot.class), all);
    }

    @Test
    void t62_miniaturaMostraAParteEmQuestao() {
        for (Slot s : Slot.values()) for (int i = 0; i < s.options.length; i++) {
            double[] q = Figure.aim(s, i);
            assertEquals(3, q.length);
            assertTrue(Math.abs(q[0]) <= 180 && q[1] >= .9 && q[1] <= 4 && q[2] >= 0 && q[2] <= 2, s + " " + i);
        }
        assertTrue(Math.abs(Figure.aim(Slot.CAPA)[0]) > 100, "capa se ve por tras");
    }
}
