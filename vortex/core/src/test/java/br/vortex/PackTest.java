package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.ItemDrop;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Embornal: 18 vagas a mais, do jogador. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PackTest {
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
        java.util.Arrays.fill(b.p.pack.slots, null);
        b.send(new Packets.CloseScreen());
        b.tick(1);
        b.got.clear();
    }

    private void click(int area, int slot, int button, boolean shift) {
        b.send(new Packets.Click(area, slot, button, shift));
        b.tick(1);
    }

    private void unpack() {
        b.hold("embornal", 1);
        b.send(new Packets.UseItem());
        b.tick(1);
    }

    private int in(String k) { return b.p.pack.count(Items.get(k)); }
    private int all(String k) { return in(k) + b.has(k) + (b.p.cursor != null && b.p.cursor.item().key.equals(k) ? b.p.cursor.count() : 0); }

    @Test
    void t70_abreComDezoitoVagas() {
        unpack();
        assertEquals("Embornal", b.last(Packets.Open.class).title());
        assertEquals(18, b.last(Packets.Slots.class).slots().length);
        assertEquals(1, b.has("embornal"), "abrir nao gasta");
    }

    @Test
    void t70_guardaETiraComAMao() {
        unpack();
        b.p.inv.slots[5] = ItemStack.of("tocha", 10);
        click(0, 5, 0, false);
        click(1, 17, 1, false);
        assertEquals(1, in("tocha"));
        click(1, 3, 0, false);
        assertEquals(10, in("tocha"));
        assertNull(b.p.cursor);
        assertEquals(10, java.util.Arrays.stream(b.last(Packets.Slots.class).slots()).filter(java.util.Objects::nonNull).mapToInt(ItemStack::count).sum(), "a tela mostra o que ha dentro");
        click(1, 3, 1, false);
        assertEquals(10, all("tocha"));
    }

    @Test
    void t70_atalhoLevaETraz() {
        unpack();
        b.p.inv.slots[5] = ItemStack.of("tocha", 10);
        click(0, 5, 0, true);
        assertEquals(10, in("tocha"));
        assertEquals(0, b.has("tocha"));
        click(1, 0, 0, true);
        assertEquals(10, b.has("tocha"));
        assertEquals(0, in("tocha"));
    }

    @Test
    void t70_cheioDevolveASobra() {
        unpack();
        for (int i = 0; i < 18; i++) b.p.pack.slots[i] = ItemStack.of("berrante", 1);
        b.p.inv.slots[5] = ItemStack.of("tocha", 10);
        click(0, 5, 0, true);
        assertEquals(10, b.has("tocha"));
    }

    @Test
    void t70_embornalNaoEntraNoEmbornal() {
        unpack();
        click(0, 0, 0, true);
        assertEquals(0, in("embornal"));
        click(0, 0, 0, false);
        click(1, 0, 0, false);
        assertEquals(0, in("embornal"));
        click(0, 0, 0, false);
        assertEquals(1, b.has("embornal"));
    }

    @Test
    void t70_fechadoNaoAceitaCliques() {
        b.p.pack.slots[0] = ItemStack.of("tocha", 5);
        click(1, 0, 0, true);
        assertEquals(5, in("tocha"));
        unpack();
        b.send(new Packets.CloseScreen());
        b.tick(1);
        click(1, 0, 0, true);
        assertEquals(5, in("tocha"));
    }

    @Test
    void t70_semOItemNaoAlcancaAsVagas() {
        unpack();
        b.p.pack.slots[0] = ItemStack.of("tocha", 5);
        b.send(new Packets.Throw(true));
        b.tick(1);
        assertEquals(0, b.has("embornal"));
        click(1, 0, 0, true);
        assertEquals(5, in("tocha"));
        assertEquals(0, b.has("tocha"));
        unpack();
        click(1, 0, 0, true);
        assertEquals(5, b.has("tocha"), "outro embornal abre as mesmas vagas");
    }

    @Test
    void t70_salvaECarrega() {
        b.p.pack.slots[4] = ItemStack.of("tocha", 7);
        b.p.pack.slots[17] = ItemStack.of("machado_ferro", 1).wear(9);
        var t = b.p.save();
        java.util.Arrays.fill(b.p.pack.slots, null);
        b.p.load(t);
        assertEquals(7, b.p.pack.slots[4].count());
        assertEquals(9, b.p.pack.slots[17].wear());
    }

    @Test
    void t70_mundoAntigoSemEmbornal() {
        var t = b.p.save();
        assertTrue(t.list("embornal").isEmpty(), "vazio nao pesa no arquivo");
        b.p.load(t);
        assertTrue(b.p.pack.isEmpty());
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void t70_naMorte(boolean keep) {
        s.config.keepInventory = keep;
        b.p.pack.slots[2] = ItemStack.of("moeda", 6);
        b.p.hurt(DamageType.QUEDA, 1000, null, 0);
        b.tick(1);
        assertFalse(b.p.alive());
        int floor = b.p.world.entities().stream().filter(e -> !e.removed && e instanceof ItemDrop d && d.stack.item().key.equals("moeda")).mapToInt(e -> ((ItemDrop) e).stack.count()).sum();
        assertEquals(keep ? 0 : 6, floor);
        assertEquals(keep ? 6 : 0, in("moeda"));
    }

    @Test
    void t70_bauEEmbornalNaoSeMisturam() {
        unpack();
        int x = b.bx() + 2, y = b.by(), z = b.bz();
        b.p.world.set(x, y, z, Blocks.BAU);
        b.use(x, y, z, 0, 1, 0);
        b.tick(1);
        assertEquals("Baú", b.last(Packets.Open.class).title());
        b.p.inv.slots[5] = ItemStack.of("tocha", 10);
        click(0, 5, 0, true);
        assertEquals(0, in("tocha"));
        assertEquals(10, b.p.world.container(x, y, z).count(Items.get("tocha")));
        unpack();
        assertEquals("Embornal", b.last(Packets.Open.class).title());
        b.p.inv.slots[6] = ItemStack.of("pena", 3);
        click(0, 6, 0, true);
        assertEquals(3, in("pena"));
        assertEquals(0, b.p.world.container(x, y, z).count(Items.get("pena")));
    }

    @Test
    void t70_temReceita() {
        assertTrue(Recipes.all().stream().anyMatch(r -> r.out().item().key.equals("embornal")));
    }

    /** Cliques ao acaso: nada some e nada se multiplica. */
    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3})
    void t70_nadaSomeNemSeMultiplica(long seed) {
        unpack();
        b.p.inv.slots[5] = ItemStack.of("tocha", 40);
        b.p.inv.slots[12] = ItemStack.of("pena", 33);
        b.p.inv.slots[20] = ItemStack.of("moeda", 21);
        var r = new java.util.Random(seed);
        for (int i = 0; i < 400; i++) {
            int a = r.nextInt(2);
            click(a, r.nextInt(a == 0 ? 36 : 18), r.nextInt(2), r.nextInt(4) == 0);
            if (r.nextInt(12) == 0) {
                b.p.inv.selected = 0;
                b.send(new Packets.CloseScreen());
                b.tick(1);
                b.p.inv.selected = java.util.stream.IntStream.range(0, 9).filter(k -> b.p.inv.slots[k] != null && b.p.inv.slots[k].item().key.equals("embornal")).findFirst().orElse(0);
                b.send(new Packets.UseItem());
                b.tick(1);
            }
            assertEquals(40, all("tocha"), "passo " + i);
            assertEquals(33, all("pena"), "passo " + i);
            assertEquals(21, all("moeda"), "passo " + i);
            assertEquals(1, all("embornal"), "passo " + i);
        }
    }
}
