package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.server.GameServer;
import br.vortex.world.Blocks;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Random;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Um programa de verdade, morto a forca enquanto grava sem parar: o mundo reabre inteiro, de um instante so. */
class KillTest {
    private static final int CHESTS = 25, RUBIES = 60;
    private static final Item RUBI = ItemStack.of("rubi_brasa", 1).item(), MARK = ItemStack.of("pedra", 1).item();

    /** O programa que sera morto: a cada gravacao todos os baus e a mochila mudam juntos. */
    static final class Victim {
        public static void main(String[] a) throws Exception {
            GameServer s = Bot.server(Path.of(a[0]));
            Bot b = Bot.join(s, "Ana").arena();
            s.config.difficulty = 0;
            var w = s.world(0);
            int x = b.bx(), y = 200, z = b.bz();
            w.requireAround(x, z, 3);
            Random r = new Random();
            int old = w.block(x, y, z) == Blocks.BAU ? w.container(x, y, z).slots[0].count() : 0;
            for (int i = 0; i < CHESTS; i++) w.set(x + i % 5 * 16 - 32, y, z + i / 5 * 16 - 32, Blocks.BAU);
            for (int n = old; ; n = n % 60 + 1) {
                int[] k = new int[CHESTS + 1];
                for (int i = 0; i < RUBIES; i++) k[r.nextInt(CHESTS + 1)]++;
                for (int i = 0; i <= CHESTS; i++) {
                    var c = i == CHESTS ? b.p.inv : w.container(x + i % 5 * 16 - 32, y, z + i / 5 * 16 - 32);
                    c.slots[0] = new ItemStack(MARK, n % 60 + 1);
                    c.slots[1] = k[i] == 0 ? null : new ItemStack(RUBI, k[i]);
                    if (i < CHESTS) w.chunk(x + i % 5 * 16 - 32 >> 4, z + i / 5 * 16 - 32 >> 4).modified = true;
                }
                s.saveAll();
                s.store.flush();
                System.out.println("gravou " + x + " " + z);
                b.tick(1);
            }
        }
    }

    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10})
    void t07_mortoNoMeioDaGravacao(int seed, @TempDir Path d) throws Exception {
        Random r = new Random(seed * 7919L);
        for (int round = 0; round < 3; round++) {
            Process p = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(), "-Xmx512m", "-cp", System.getProperty("java.class.path"), Victim.class.getName(), d.toString())
                    .redirectErrorStream(true).start();
            int x = 0, z = 0;
            try (BufferedReader in = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                StringBuilder said = new StringBuilder();
                String l;
                for (int n = 2 + r.nextInt(4); n > 0; ) {
                    l = in.readLine();
                    if (l == null) fail("o programa parou sozinho: " + said);
                    said.append(l).append('\n');
                    if (!l.startsWith("gravou")) continue;
                    x = Integer.parseInt(l.split(" ")[1]);
                    z = Integer.parseInt(l.split(" ")[2]);
                    n--;
                }
                Thread.sleep(r.nextInt(60), r.nextInt(900_000));
            } finally {
                p.destroyForcibly();
                assertTrue(p.waitFor(20, TimeUnit.SECONDS));
            }
            boolean mid = Files.exists(d.resolve("troca.dat"));
            GameServer s = Bot.server(d);
            Bot b = Bot.join(s, "Ana");
            var w = s.world(0);
            w.requireAround(x, z, 3);
            int mark = b.p.inv.slots[0].count(), sum = b.p.inv.count(RUBI);
            for (int i = 0; i < CHESTS; i++) {
                var c = w.container(x + i % 5 * 16 - 32, 200, z + i / 5 * 16 - 32);
                assertEquals(mark, c.slots[0].count(), "bau " + i + " de outro instante, volta " + round + ", no meio da troca: " + mid);
                sum += c.count(RUBI);
            }
            assertEquals(RUBIES, sum, "rubis");
            s.stop();
        }
    }
}
