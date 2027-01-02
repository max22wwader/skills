package br.vortex.client.world;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.item.Items;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Ferramenta guardada nas costas. */
class BackTest {
    private final ClientEntity e = new ClientEntity(1, EntityType.JOGADOR, 0, 0, 0, 0, "Ana", 0, 20, 20);

    private void hold(String key) {
        e.held = key == null ? -1 : id(key);
        e.tick();
    }

    private static int id(String key) { return Items.get(key).id; }

    @ParameterizedTest
    @ValueSource(strings = {"machado_ferro", "picareta_pedra", "espada_vortexita", "lanca_cobre", "arco", "cajado_lume", "marreta"})
    void t69_guardaAoTrocar(String key) {
        hold(key);
        assertEquals(-1, e.back, "na mao nao vai as costas");
        hold("maca");
        assertEquals(id(key), e.back);
        hold(null);
        assertEquals(id(key), e.back, "mao vazia tambem");
        hold(key);
        assertEquals(-1, e.back, "volta para a mao");
    }

    @ParameterizedTest
    @ValueSource(strings = {"maca", "tocha", "escudo", "peitoral_ferro", "galho"})
    void t69_oQueNaoEFerramentaNaoVai(String key) {
        hold(key);
        hold(null);
        assertEquals(-1, e.back);
    }

    @Test
    void t69_ficaSoAUltima() {
        hold("machado_ferro");
        hold("arco");
        assertEquals(id("machado_ferro"), e.back);
        hold("maca");
        assertEquals(id("arco"), e.back);
    }

    @Test
    void t69_quemLargouNaoCarrega() {
        hold("machado_ferro");
        hold("maca");
        e.owns(i -> false);
        assertEquals(-1, e.back);
        e.tick();
        assertEquals(-1, e.back, "nao volta sozinha");
    }

    @Test
    void t69_soJogadores() {
        ClientEntity n = new ClientEntity(2, EntityType.CAPIVARA, 0, 0, 0, 0, "", 0, 8, 8);
        n.held = id("machado_ferro");
        n.tick();
        n.held = -1;
        n.tick();
        assertEquals(-1, n.back);
    }
}
