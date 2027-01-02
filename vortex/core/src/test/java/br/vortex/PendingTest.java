package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** O que ia mudar sozinho no mundo muda tambem para quem fecha o mundo, ou vai embora, antes da hora. */
class PendingTest {
    private static final Block LOG = find("tronco");

    private static Block find(String start) {
        for (br.vortex.item.Item i : br.vortex.item.Items.all()) if (i.key.startsWith(start)) return Blocks.byKey(i.key);
        throw new AssertionError(start);
    }

    private static int count(ServerWorld w, int x, int y, int z, Block b) {
        int n = 0;
        for (int i = -8; i <= 8; i++) for (int j = -8; j <= 8; j++) for (int h = 0; h < 6; h++) if (w.block(x + i, y + h, z + j) == b) n++;
        return n;
    }

    /** how: 0 fica, 1 fecha e reabre, 2 fecha e reabre duas vezes, 3 vai para longe ate o lugar sair da memoria. wait: ciclos antes disso. */
    @ParameterizedTest(name = "{displayName} {0} modo {1} depois de {2}")
    @CsvSource({"copa,0,0", "copa,1,0", "copa,1,60", "copa,2,20", "copa,3,0", "agua,0,0", "agua,1,0", "agua,1,2", "agua,2,0", "areia,1,0", "areia,0,0", "tocha,1,0", "tocha,2,0", "porta,1,0"})
    void t06_oQueIaMudarMudaAoVoltar(String what, int how, int wait, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").fresh();
        ServerWorld w = s.world(0);
        int x = b.bx() + 4, y = b.by(), z = b.bz();
        switch (what) {
            case "copa" -> {
                w.set(x, y, z, LOG);
                for (int h = 1; h < 4; h++) for (int k = -2; k <= 2; k++) w.set(x + k, y + h, z, Blocks.FOLHA_MATA);
                b.tick(30);
                assertEquals(15, count(w, x, y, z, Blocks.FOLHA_MATA));
                w.set(x, y, z, Blocks.AR);
                w.logRemoved(x, y, z);
            }
            case "agua" -> w.set(x, y, z, Blocks.AGUA);
            case "areia" -> {
                w.set(x, y + 3, z, Blocks.PEDRA);
                w.set(x, y + 4, z, Blocks.AREIA);
                b.tick(20);
                w.set(x, y + 3, z, Blocks.AR);
            }
            case "tocha" -> {
                w.set(x, y, z, Blocks.PEDRA);
                w.set(x, y + 1, z, Blocks.TOCHA);
                b.tick(20);
                w.set(x, y, z, Blocks.AR);
            }
            default -> {
                w.set(x, y, z, Blocks.PEDRA);
                w.set(x, y + 1, z, Blocks.state(Blocks.PORTA, 0));
                w.set(x, y + 2, z, Blocks.state(Blocks.PORTA, 8));
                b.tick(20);
                assertEquals(2, count(w, x, y, z, Blocks.PORTA));
                w.set(x, y, z, Blocks.AR);
            }
        }
        b.tick(wait);
        for (int i = 0; i < (how == 3 ? 0 : how); i++) {
            s.stop();
            s = Bot.server(d);
            b = Bot.join(s, "Ana");
            w = s.world(0);
        }
        if (how == 3) {
            double px = b.p.x, pz = b.p.z;
            b.tp(w, px + 900, 120, pz);
            for (int i = 0; i < 400 && w.loaded(x, z); i++) b.tick(1);
            b.tick(200);
            assertFalse(w.loaded(x, z));
            b.tp(w, px, y, pz);
        }
        b.tick(400);
        switch (what) {
            case "copa" -> assertEquals(0, count(w, x, y, z, Blocks.FOLHA_MATA), "folhas no ar");
            case "agua" -> assertEquals(113, count(w, x, y, z, Blocks.AGUA), "agua espalhada");
            case "areia" -> {
                assertEquals(0, count(w, x, y + 1, z, Blocks.AREIA), "areia no ar");
                assertEquals(Blocks.AREIA, w.block(x, y, z));
            }
            case "tocha" -> assertEquals(0, count(w, x, y, z, Blocks.TOCHA), "tocha sem apoio");
            default -> assertEquals(0, count(w, x, y, z, Blocks.PORTA), "porta sem chao");
        }
        s.stop();
    }

    /** Deu comida a dois bichos e fechou o mundo antes de eles se encontrarem: a cria nasce, e o merito e de quem deu. */
    @ParameterizedTest(name = "{displayName} {0} {1} vezes")
    @CsvSource({"vaca,0", "vaca,1", "porco,1", "capivara,1", "ovelha,1", "galinha,1", "vaca,2"})
    void t24_oParAlimentadoContinuaPar(String kind, int times, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").fresh();
        EntityType t = EntityType.byKey(kind);
        for (int i = 0; i < 2; i++) {
            Mob m = new Mob(s.world(0), t);
            m.pos(b.p.x + 3, b.p.y, b.p.z + (i == 0 ? -3 : 3));
            m.loveTicks = 590;
            m.persistent = true;
            var f = Mob.class.getDeclaredField("fedBy");
            f.setAccessible(true);
            f.set(m, "Ana");
            s.world(0).spawn(m);
        }
        b.tick(2);
        for (int i = 0; i < times; i++) {
            s.stop();
            s = Bot.server(d);
            b = Bot.join(s, "Ana");
        }
        int young = 0;
        for (int i = 0; i < 580 && young == 0; i++) {
            b.tick(1);
            for (var e : s.world(0).entities()) if (e instanceof Mob m && m.type == t && m.baby()) young++;
        }
        assertEquals(1, young, "filhotes");
        s.stop();
    }
}
