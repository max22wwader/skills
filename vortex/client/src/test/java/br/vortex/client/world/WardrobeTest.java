package br.vortex.client.world;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Packets;
import br.vortex.rpg.Achievement;
import br.vortex.rpg.Look;
import br.vortex.rpg.Look.Slot;
import org.junit.jupiter.api.Test;

/** Guarda-roupa do computador e codigo de aparencia. */
class WardrobeTest {
    @Test
    void t58_codigoVaiEVolta() {
        for (Slot s : Slot.values()) for (int i = 0; i < s.options.length; i++) {
            Look l = Look.of("Ana").with(s, i);
            assertEquals(l, Look.parse(l.code()));
            assertEquals(i, Look.parse(l.code()).get(s));
        }
        assertEquals(Slot.values().length, Look.of("Ana").code().length());
    }

    @Test
    void t58_codigoRuimNaoPassa() {
        for (String c : new String[]{null, "", "0 1", "-1", "\n", "0".repeat(65)}) assertNull(Look.parse(c));
        // opcao que nao existe vira a primeira; partes que faltam tambem
        assertEquals(0, Look.parse("z").get(Slot.PELE));
        assertEquals(Look.parse("3"), Look.parse("3" + "0".repeat(40)));
    }

    @Test
    void t58_nomeSempreDaAMesmaCaraESemEnfeiteTrancado() {
        for (String n : new String[]{"", "Ana", "Zé do Brejo", "x".repeat(40)}) {
            assertEquals(Look.of(n), Look.of(n));
            for (Slot s : Slot.values()) assertNull(Look.of(n).option(s).from());
        }
        assertNotEquals(Look.of("Ana"), Look.of("Rui"));
    }

    @Test
    void t58_trocarParteNaoMexeNoOriginal() {
        Look a = Look.of("Ana"), b = a.with(Slot.CHAPEU, -1);
        assertEquals(Slot.CHAPEU.options.length - 1, b.get(Slot.CHAPEU));
        assertEquals(0, a.get(Slot.CHAPEU));
        assertEquals(a, b.with(Slot.CHAPEU, Slot.CHAPEU.options.length));
    }

    @Test
    void t58_copiarProntaSoPerdeOTrancado() {
        Wardrobe w = new Wardrobe();
        for (Wardrobe.Outfit o : Wardrobe.READY) {
            assertTrue(w.add(o.name(), o.look()));
            for (Slot s : Slot.values()) assertEquals(o.look().option(s).from() == null ? o.look().get(s) : 0, w.look().get(s), o.name() + " " + s);
        }
    }

    @Test
    void t58_conquistaLiberaEnfeite() {
        Wardrobe w = new Wardrobe();
        Look l = null;
        for (Slot s : Slot.values()) for (int i = 0; l == null && i < s.options.length; i++) if (s.options[i].from() == Achievement.GUARDIAO) l = Look.of("").with(s, i);
        assertNotNull(l);
        assertTrue(w.add("Capa", l));
        assertNotEquals(l, w.look(), "vestiu enfeite trancado");
        w.earn(Achievement.GUARDIAO);
        int v = w.version;
        w.earn(Achievement.GUARDIAO);
        assertEquals(v, w.version);
        w.set(w.current(), "Capa", l);
        assertEquals(l, w.look());
        assertEquals(l, Wardrobe.parse(w.text()).look());
    }

    @Test
    void t58_galeriaTemLimiteENuncaFicaVazia() {
        Wardrobe w = new Wardrobe();
        assertFalse(w.remove(0));
        while (w.saved.size() < Wardrobe.MAX) assertTrue(w.add("n" + w.saved.size(), Look.of("")));
        assertFalse(w.add("a mais", Look.of("")));
        assertEquals(Wardrobe.MAX - 1, w.current());
        assertTrue(w.remove(0));
        assertEquals(Wardrobe.MAX - 2, w.current());
        assertEquals("n" + (Wardrobe.MAX - 1), w.saved.get(w.current()).name());
        w.use(3);
        assertTrue(w.remove(3));
        assertEquals(3, w.current());
        while (w.remove(0)) assertTrue(w.current() >= 0 && w.current() < w.saved.size());
        assertEquals(1, w.saved.size());
    }

    @Test
    void t58_apagarAUltimaDaListaAjustaAEscolha() {
        Wardrobe w = new Wardrobe();
        w.add("b", Look.of("b"));
        assertTrue(w.remove(1));
        assertEquals(0, w.current());
        w.use(9);
        w.use(-1);
        assertEquals(0, w.current());
        assertFalse(w.remove(5));
    }

    @Test
    void t58_textoVaiEVolta() {
        Wardrobe w = new Wardrobe();
        w.add("Festa de São João", Look.of("x"));
        w.add("Roça", Look.of("y"));
        w.earn(Achievement.CUME);
        w.use(1);
        Wardrobe r = Wardrobe.parse(w.text());
        assertEquals(w.saved, r.saved);
        assertEquals(1, r.current());
        assertEquals(w.earned, r.earned);
        assertEquals(w.text(), r.text());
    }

    @Test
    void t58_textoEstragado() {
        for (String t : new String[]{null, "", "lixo", "usa abc\nveste !!! x\ntem NADA\n", "usa 99999999999"}) {
            Wardrobe w = Wardrobe.parse(t);
            assertEquals(1, w.saved.size());
            assertEquals(0, w.current());
        }
        Wardrobe w = Wardrobe.parse("usa 77\r\nveste 1\r\nveste ? Ruim\r\nveste 2 Boa\r\n");
        assertEquals(2, w.saved.size());
        assertEquals("Sem nome", w.saved.get(0).name());
        assertEquals(1, w.current());
        assertEquals(2, w.look().get(Slot.PELE));
    }

    @Test
    void t58_nomeLimpo() {
        Wardrobe w = new Wardrobe();
        w.add("a\nveste 1 intruso", Look.of(""));
        assertEquals(2, Wardrobe.parse(w.text()).saved.size());
        w.add("n".repeat(90), Look.of(""));
        assertEquals(Wardrobe.NAME, w.saved.get(2).name().length());
        w.add("  ", Look.of(""));
        assertEquals("Sem nome", w.saved.get(3).name());
    }

    @Test
    void t58_vestirMandaOPacote() {
        var k = br.vortex.net.Connection.pair();
        Look l = Look.of("Ana").with(Slot.ROSTO, 2);
        k[0].send(new Packets.Dress(l.code()));
        assertEquals(l, Look.parse(((Packets.Dress) k[1].poll()).look()));
    }
}
