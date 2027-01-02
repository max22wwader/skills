package br.vortex.client.ui;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Lugares que dependem uns dos outros na tela de jogo. */
class HudTest {
    /** x, y, largura e altura da vida do chefe; centro da tela em 320. */
    @ParameterizedTest
    @CsvSource({"0,0,0,0,28", "209,30,222,20,55", "209,12,222,20,37", "209,30,222,50,85", "4,30,222,20,28", "209,200,222,20,28", "209,2,222,20,28"})
    void t49_nomeDaMiraFicaDebaixoDoChefe(float x, float y, float w, float h, float want) {
        Layout.Place q = new Layout.Place();
        q.x = x;
        q.y = y;
        q.w = w;
        q.h = h;
        assertEquals(want, Hud.below(q, 320));
    }
}
