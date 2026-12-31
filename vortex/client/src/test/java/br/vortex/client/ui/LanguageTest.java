package br.vortex.client.ui;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.Main;
import java.util.Locale;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 84: o idioma do sistema nao muda o que o jogo escreve. */
class LanguageTest {
    @ParameterizedTest
    @ValueSource(strings = {"pt-BR", "pt-PT", "en-US", "tr-TR", "de-CH", "ar-EG", "ar-EG-u-nu-arab", "fa-IR", "hi-IN-u-nu-deva", "th-TH-u-nu-thai", "ja-JP", "ru-RU"})
    void t84_numerosEmPortugues(String system) {
        Locale was = Locale.getDefault();
        try {
            Locale.setDefault(Locale.forLanguageTag(system));
            Main.portuguese();
            assertEquals("1,5 km", Hud.distance(1500));
            assertEquals("007", String.format("%03d", 7));
        } finally {
            Locale.setDefault(was);
        }
    }
}
