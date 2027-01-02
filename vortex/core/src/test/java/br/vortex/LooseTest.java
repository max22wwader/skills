package br.vortex;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Projectile;
import br.vortex.item.Inventory;
import br.vortex.item.ItemStack;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.util.MathX;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** O que fica solto no mundo: flecha cravada e item no chao. */
class LooseTest {
    private static long drops(ServerWorld w, String key) { return w.entities().stream().filter(e -> e instanceof ItemDrop d && !e.removed && d.stack.item().key.equals(key)).count(); }

    @ParameterizedTest
    @CsvSource({"1,0,0", "-1,0,0", "0,0,1", "0,0,-1", "1,0,1", "-1,0,1", "1,.2,0", "0,-.3,1", "-1,-.1,-1", ".3,.1,-1"})
    void t111_flechaCaiQuandoOBlocoSai(double dx, double dy, double dz, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        int cx = MathX.floor(b.p.x), cy = (int) b.p.y, cz = MathX.floor(b.p.z);
        for (int y = 0; y < 5; y++) for (int k = -4; k <= 4; k++) for (int q : new int[]{-4, 4}) {
            w.set(cx + q, cy + y, cz + k, Blocks.PEDRA);
            w.set(cx + k, cy + y, cz + q, Blocks.PEDRA);
        }
        Projectile a = new Projectile(w, EntityType.FLECHA, b.p, 1);
        a.pos(cx + .5, cy + 1.6, cz + .5);
        a.shoot(dx, dy, dz, 1.5, 0);
        w.spawn(a);
        b.p.pos(cx + .5, cy, cz + .5);
        b.tick(60);
        assertFalse(a.removed, "cravada, fica enquanto o bloco estiver la");
        assertEquals(0, drops(w, "flecha"));
        double x = a.x, z = a.z;
        b.tick(200);
        assertFalse(a.removed);
        assertEquals(x, a.x);
        assertEquals(z, a.z);
        for (int y = 0; y < 5; y++) for (int k = -4; k <= 4; k++) for (int q : new int[]{-4, 4}) {
            w.set(cx + q, cy + y, cz + k, Blocks.AR);
            w.set(cx + k, cy + y, cz + q, Blocks.AR);
        }
        b.tick(40);
        assertTrue(a.removed, "nao fica suspensa no ar");
        assertEquals(1, drops(w, "flecha"), "vira uma flecha no chao, sem sumir nem dobrar");
        for (Entity e : w.entities()) if (e instanceof ItemDrop i && i.stack.item().key.equals("flecha")) assertTrue(i.onGround, "chegou ao chao");
        s.stop();
    }

    @ParameterizedTest
    @ValueSource(strings = {"galho", "fibra", "terra", "pedra", "turfa", "moeda", "turmalina", "batata", "flecha", "espada_ferro"})
    void t111_mochilaCheiaNaoArrastaItem(String key, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        Bot b = Bot.join(s, "Ana").arena();
        ServerWorld w = b.p.world;
        double x = b.p.x, y = b.p.y, z = b.p.z;
        for (int i = 0; i < Inventory.MAIN; i++) b.p.inv.slots[i] = ItemStack.of("picareta_ferro", 1);
        ItemDrop o = w.drop(ItemStack.of(key, 1), x + 2, y + .1, z);
        o.vx = o.vy = o.vz = 0;
        b.tick(40);
        double at = o.x;
        b.tick(60);
        assertFalse(o.removed);
        assertEquals(at, o.x, .01, "sem espaco, o item fica onde esta");
        assertTrue(o.x > x + 1.5, "nem veio para perto: " + (o.x - x));
        b.p.inv.slots[5] = null;
        b.tick(60);
        assertTrue(o.removed, "abriu espaco, o item vem");
        assertEquals(key, b.p.inv.slots[5].item().key);
        s.stop();
    }
}
