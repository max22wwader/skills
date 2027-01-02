package br.vortex;

import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.Arrays;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Quem persegue da a volta em cacto, lava, buraco e parede, e passa onde o corpo cabe. */
class ChaseTest {
    private GameServer s;
    private Bot b;
    private ServerWorld w;
    private int x, y, z;

    private void open(Path d) throws Exception {
        s = Bot.server(d);
        b = Bot.join(s, "Ana").arena();
        w = b.p.world;
        x = b.bx();
        y = b.by();
        z = b.bz();
        Arrays.fill(b.p.inv.slots, null);
        s.time = 6000;
    }

    /** Sem isto o fio do disco segue gravando enquanto a pasta do teste e apagada. */
    @AfterEach
    void close() { if (s != null) s.stop(); }

    private void box(int x0, int x1, int y0, int y1, int z0, int z1, Block k) {
        for (int i = x0; i <= x1; i++) for (int j = y0; j <= y1; j++) for (int l = z0; l <= z1; l++) w.set(x + i, y + j, z + l, k);
    }

    /** Ciclos ate o jogador parado em (px, py, pz) apanhar; -1 se nunca. */
    private int chase(EntityType k, double mx, int my, int py) {
        Mob m = b.mob(k, 0, 0);
        m.pos(x + mx + .5, y + my, z + .5);
        m.persistent = true;
        for (int t = 0; t < (k.move == EntityType.Move.VOO ? 1600 : 700); t++) {
            b.p.hp = b.p.maxHp;
            b.p.food = b.p.water = 20;
            m.hp = m.maxHp;
            m.target = b.p;
            b.p.pos(x + .5, y + py, z + .5);
            b.tick(1);
            if (b.p.hp < b.p.maxHp && b.p.lastAttacker == m) return t;
        }
        return -1;
    }

    @ParameterizedTest
    @CsvSource({"VULTO,xique_xique", "TOCO_VIVO,xique_xique", "CASCA_OCA,xique_xique", "LAMACENTO,xique_xique", "VULTO,lava", "TOCO_VIVO,lava", "ONCA,lava", "VULTO,buraco", "CASCA_OCA,buraco",
        "LAMACENTO,buraco", "PANTERA,buraco"})
    void t114_perigoNoMeioNaoParaQuemPersegue(EntityType k, String what, @TempDir Path d) throws Exception {
        open(d);
        if (what.equals("buraco")) box(4, 4, -9, -1, -2, 2, Blocks.AR);
        else if (what.equals("lava")) {
            box(3, 5, -2, -1, -3, 3, Blocks.PEDRA);
            box(4, 4, -1, -1, -2, 2, Blocks.LAVA);
        } else {
            box(4, 4, -1, -1, -2, 2, Blocks.AREIA);
            box(4, 4, 0, 0, -2, 2, Blocks.byKey(what));
        }
        assertTrue(chase(k, 8, 0, 0) >= 0, k + " nao deu a volta");
    }

    @ParameterizedTest
    @CsvSource({"VULTO", "CASCA_OCA"})
    void t114_sobeDegrauSobTetoDeDois(EntityType k, @TempDir Path d) throws Exception {
        open(d);
        box(-2, 10, 0, 3, -1, 1, Blocks.PEDRA);
        box(-1, 9, 1, 2, 0, 0, Blocks.AR);
        box(4, 9, 0, 0, 0, 0, Blocks.AR);
        assertTrue(chase(k, 8, 0, 1) >= 0, k + " nao subiu");
    }

    @ParameterizedTest
    @CsvSource({"VULTO", "CASCA_OCA", "TOCO_VIVO"})
    void t114_naoDesceDeCabecaNaCopa(EntityType k, @TempDir Path d) throws Exception {
        open(d);
        // patamar alto do lado do monstro; em frente o degrau tem copa baixa, duas colunas adiante esta livre
        box(4, 9, 0, 0, -4, 4, Blocks.PEDRA);
        box(1, 3, 2, 4, -4, 2, Blocks.byKey("folha_mata"));
        assertTrue(chase(k, 8, 1, 0) >= 0, k + " nao desceu");
    }

    @ParameterizedTest
    @CsvSource({"ONCA,1", "PANTERA,1", "LAMACENTO,1", "TOCO_VIVO,2", "VULTO,2", "CASCA_OCA,2"})
    void t114_passaNoTunelDoSeuTamanho(EntityType k, int tall, @TempDir Path d) throws Exception {
        open(d);
        box(-2, 10, 0, 4, -2, 2, Blocks.PEDRA);
        box(-1, 1, 0, 2, 0, 0, Blocks.AR);
        box(7, 9, 0, 2, 0, 0, Blocks.AR);
        box(2, 6, 0, tall - 1, 0, 0, Blocks.AR);
        assertTrue(chase(k, 8, 0, 0) >= 0, k + " nao passou");
    }

    @ParameterizedTest
    @CsvSource({"MARIPOSA_LUME", "ALMA_PENADA", "CARCARA_CINZA"})
    void t114_voadorContornaAParede(EntityType k, @TempDir Path d) throws Exception {
        open(d);
        box(-3, 10, 0, 4, -7, 7, Blocks.PEDRA);
        box(-2, 9, 0, 3, -6, 6, Blocks.AR);
        box(4, 4, 0, 3, -6, 3, Blocks.PEDRA);
        assertTrue(chase(k, 7, 1, 0) >= 0, k + " nao contornou");
    }

    @ParameterizedTest
    @CsvSource({"VACA", "ANTA", "OVELHA", "PORCO"})
    void t114_gadoPassaPelaPorteiraDeUm(EntityType k, @TempDir Path d) throws Exception {
        open(d);
        box(4, 4, 0, 1, -12, 12, Blocks.PEDRA);
        box(4, 4, 0, 1, 0, 0, Blocks.AR);
        b.hold(k.foods[0], 5);
        Mob m = b.mob(k, 7, 0);
        for (int t = 0; t < 600 && m.x > x + 3; t++) {
            b.p.food = b.p.water = 20;
            b.p.pos(x + .5, y, z + .5);
            b.tick(1);
        }
        assertTrue(m.x <= x + 3, k + " nao passou: " + (m.x - x));
    }

    /** Uma fresta de um bloco bem em frente e um vao largo ao lado: quem e largo escolhe o vao. */
    @ParameterizedTest
    @CsvSource({"FORNALHEIRO,5", "FORNALHEIRO,-5", "GUARDIAO_BURITI,5", "GUARDIAO_BURITI,-5", "SENHOR_BRASEIRO,5", "SENHOR_BRASEIRO,-5", "JACARE,5", "JACARE,-5", "FORNALHEIRO,7", "JACARE,-7"})
    void t115_largoNaoSeMeteNaFresta(EntityType k, int side, @TempDir Path d) throws Exception {
        open(d);
        box(4, 4, 0, 5, -12, 12, Blocks.PEDRA);
        box(4, 4, 0, 5, 0, 0, Blocks.AR);
        box(4, 4, 0, 5, side - 1, side + 1, Blocks.AR);
        Mob m = b.mob(k, 8, 0);
        m.persistent = true;
        boolean in = false;
        for (int t = 0; t < 700 && !in; t++) {
            b.p.hp = b.p.maxHp;
            b.p.food = b.p.water = 20;
            m.hp = m.maxHp;
            m.target = b.p;
            b.p.pos(x + .5, y, z + .5);
            b.tick(1);
            in = m.x < x + 3;
        }
        assertTrue(in, k + " ficou em " + (m.x - x) + " " + (m.z - z));
    }

    @ParameterizedTest
    @CsvSource({"FORNALHEIRO,3", "GUARDIAO_BURITI,4", "SENHOR_BRASEIRO,5", "JACARE,1"})
    void t115_largoPassaNoCorredorDeDois(EntityType k, int tall, @TempDir Path d) throws Exception {
        open(d);
        box(3, 7, 0, 7, -12, 12, Blocks.PEDRA);
        // entra de um lado, vira a quina e sai do outro
        box(5, 7, 0, tall - 1, 4, 5, Blocks.AR);
        box(5, 6, 0, tall - 1, -4, 5, Blocks.AR);
        box(3, 6, 0, tall - 1, -5, -4, Blocks.AR);
        Mob m = b.mob(k, 10, 0);
        m.persistent = true;
        boolean in = false;
        for (int t = 0; t < 1200 && !in; t++) {
            b.p.hp = b.p.maxHp;
            b.p.food = b.p.water = 20;
            m.hp = m.maxHp;
            m.target = b.p;
            b.p.pos(x + .5, y, z + .5);
            b.tick(1);
            in = m.x < x + 2;
        }
        assertTrue(in, k + " ficou em " + (m.x - x) + " " + (m.z - z));
    }
}
