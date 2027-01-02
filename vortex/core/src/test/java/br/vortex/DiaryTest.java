package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.item.Items;
import br.vortex.rpg.Quest;
import br.vortex.rpg.Skill;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;

/** Figuras do diario. */
class DiaryTest {
    static Stream<Quest> quests() { return Quest.MAIN.stream(); }

    @ParameterizedTest
    @MethodSource("quests")
    void t72_missaoTemFigura(Quest q) { assertNotNull(Items.find(q.icon()), q.icon()); }

    @ParameterizedTest
    @EnumSource(Skill.class)
    void t72_habilidadeTemFigura(Skill k) { assertNotNull(Items.find(k.icon), k.icon); }

    @Test
    void t72_figurasDeHabilidadeNaoSeRepetem() {
        assertEquals(Skill.values().length, Stream.of(Skill.values()).map(k -> k.icon).distinct().count());
    }
}
