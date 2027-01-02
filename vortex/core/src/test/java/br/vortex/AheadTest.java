package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.rpg.Quest;
import br.vortex.rpg.Stat;
import br.vortex.save.Tag;
import br.vortex.server.GameMode;
import br.vortex.server.GameServer;
import br.vortex.server.WorldEvent;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Quem fez antes de a missao aparecer nao repete. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class AheadTest {
    GameServer s;
    Bot b;

    @BeforeAll
    void open(@TempDir Path d) throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana");
    }

    @AfterAll
    void close() { s.stop(); }

    @BeforeEach
    void fresh() {
        b.fresh();
        b.p.questIndex = b.p.questProgress = 0;
        Arrays.fill(b.p.ahead, 0);
        Arrays.fill(b.p.counts, 0);
        Arrays.fill(b.p.feats, 0);
    }

    static IntStream later() { return IntStream.range(1, Quest.MAIN.size()); }

    private void fulfil(Quest q) { b.p.goal(q.goal(), q.target().replace("*", "x"), q.amount()); }

    @ParameterizedTest
    @MethodSource("later")
    void t87_feitoAntesValeQuandoChegaAVez(int i) {
        Quest q = Quest.MAIN.get(i);
        fulfil(q);
        assertEquals(0, b.p.questIndex, "a primeira continua");
        b.p.questIndex = i - 1;
        fulfil(Quest.MAIN.get(i - 1));
        assertTrue(b.p.questIndex > i, q.title());
    }

    @Test
    void t87_tudoAdiantadoTerminaDeUmaVez() {
        for (int i = Quest.MAIN.size() - 1; i > 0; i--) fulfil(Quest.MAIN.get(i));
        assertEquals(0, b.p.questIndex);
        fulfil(Quest.MAIN.get(0));
        assertNull(b.p.quest());
        assertTrue(b.has("barra_vortexita") + b.near().filter(e -> e instanceof br.vortex.entity.ItemDrop d && d.stack.item().key.equals("barra_vortexita")).count() > 0, "premio da ultima");
    }

    @Test
    void t87_parteFeitaTambemConta() {
        b.p.goal(Quest.Goal.FABRICAR, "barra_cobre", 3);
        b.p.questIndex = 4;
        fulfil(Quest.MAIN.get(4));
        assertEquals("cobre", b.p.quest().key());
        assertEquals(3, b.p.questProgress);
        b.p.goal(Quest.Goal.FABRICAR, "barra_cobre", 2);
        assertEquals("monstro", b.p.quest().key());
    }

    @Test
    void t87_criativoNaoAdianta() {
        b.p.mode = GameMode.CRIATIVO;
        fulfil(Quest.MAIN.get(10));
        assertEquals(0, Arrays.stream(b.p.ahead).sum());
    }

    @Test
    void t87_ficaGravado() {
        fulfil(Quest.MAIN.get(10));
        Tag t = b.p.save();
        Arrays.fill(b.p.ahead, 0);
        b.p.load(t);
        assertEquals(1, b.p.ahead[10]);
    }

    /** Mundo antigo nao tem a conta: aproveita o diario. */
    @ParameterizedTest
    @ValueSource(strings = {"GUARDIAO", "SENHOR", "CRIAS", "BRASEIRO"})
    void t87_mundoAntigoAproveitaODiario(String stat) {
        b.p.counts[Stat.valueOf(stat).ordinal()] = 1;
        Tag t = b.p.save().put("missaoAdiante", new int[0]);
        b.p.load(t);
        assertEquals(1, Arrays.stream(b.p.ahead).sum());
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void t87_naLuaDeBrasaOVultoPerdeOMedo(boolean moon) {
        int hits = 0;
        // sem a lua ele ainda ataca em cerca de 21% das vezes: com poucas tentativas o azar passava do limite
        for (int k = 0; k < 120; k++) {
            b.fresh();
            s.setEvent(moon ? WorldEvent.LUA_BRASA : WorldEvent.NENHUM);
            b.hold("lanterna", 1);
            b.mob(EntityType.VULTO, 0, 7);
            for (int i = 0; i < 100 && b.p.lastAttacker == null; i++) {
                s.time = 18000;
                b.tick(1);
            }
            if (b.p.lastAttacker != null) hits++;
        }
        s.setEvent(WorldEvent.NENHUM);
        assertTrue(moon ? hits >= 110 : hits <= 48, "ataques: " + hits);
    }

    @Test
    void t87_monstroVencidoContaParaAMissaoDosCinco() {
        for (int i = 0; i < 5; i++) b.mob(EntityType.TOCO_VIVO, 2, 0).hurt(DamageType.CORPO, 10000, b.p, 0);
        assertEquals(5, b.p.ahead[6]);
        assertEquals(0, b.p.ahead[11], "nao vale pelo Guardiao");
    }
}
