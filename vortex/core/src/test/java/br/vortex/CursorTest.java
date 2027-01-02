package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.Entity;
import br.vortex.entity.ItemDrop;
import br.vortex.item.Container;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.server.GameServer;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Item preso no cursor quando o mundo fecha: volta para a mochila ou, sem lugar, para o chao. */
class CursorTest {
    private static int have(GameServer s, Bot b, Item it) {
        int n = b.p.inv.count(it) + (b.p.cursor != null && b.p.cursor.item() == it ? b.p.cursor.count() : 0);
        for (Container c : new Container[]{b.p.pack, b.p.grid}) n += c.count(it);
        for (Entity e : b.p.world.entities()) if (!e.removed && e instanceof ItemDrop d && d.stack.item() == it) n += d.stack.count();
        return n;
    }

    /** room = lugares livres na mochila; crash = o programa caiu depois da gravacao automatica. */
    @ParameterizedTest(name = "{displayName} {0} {1}")
    @CsvSource({"0,false", "1,false", "5,false", "36,false", "0,true", "1,true", "5,true", "36,true"})
    void t09_itemNoCursorNaoSome(int room, boolean crash, @TempDir Path d) throws Exception {
        Path a = d.resolve("a"), copy = d.resolve("b");
        GameServer s = Bot.server(a);
        Bot b = Bot.join(s, "Ana").arena();
        java.util.Arrays.fill(b.p.inv.slots, null);
        for (int i = room; i < b.p.inv.slots.length; i++) b.p.inv.slots[i] = ItemStack.of("pedra", 64);
        b.p.cursor = ItemStack.of("rubi_brasa", 7);
        b.tick(2);
        if (crash) {
            s.saveAll();
            s.store.flush();
            try (var w = Files.walk(a)) {
                for (Path p : w.toList()) {
                    Path to = copy.resolve(a.relativize(p).toString());
                    if (Files.isDirectory(p)) Files.createDirectories(to);
                    else if (!p.getFileName().toString().endsWith(".lock")) Files.copy(p, to);
                }
            }
        }
        s.stop();
        GameServer z = Bot.server(crash ? copy : a);
        Bot q = Bot.join(z, "Ana");
        q.tick(3);
        assertEquals(7, have(z, q, ItemStack.of("rubi_brasa", 1).item()), "rubis");
        assertNull(q.p.cursor);
        z.stop();
    }
}
