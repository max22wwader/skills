package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.combat.DamageType;
import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.item.ItemStack;
import br.vortex.item.Recipes;
import br.vortex.net.Packets;
import br.vortex.rpg.Stat;
import br.vortex.server.GameServer;
import br.vortex.server.ServerWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import java.nio.file.Path;
import java.util.Arrays;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Saco de dormir, cochilo na rede e fogueira. */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class CampTest {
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
        b.p.bed = null;
    }

    private Block at(int dx, int dy) { return b.p.world.block(b.bx() + dx, b.by() + dy, b.bz()); }
    private int rest() { return b.last(Packets.Rest.class) == null ? -1 : b.last(Packets.Rest.class).state(); }

    /** Poe o saco pela mao, deita e devolve o x dele. */
    private int lie() {
        s.time = 14000;
        b.hold("saco_dormir", 1);
        int x = b.bx() + 2, y = b.by(), z = b.bz();
        b.use(x, y - 1, z, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.SACO_DORMIR, b.p.world.block(x, y, z));
        assertEquals(0, b.has("saco_dormir"));
        b.use(x, y, z, 0, 1, 0);
        b.tick(1);
        assertEquals(1, rest());
        return x;
    }

    /** Passa os ticks sem deixar bicho chegar perto. */
    private void quiet(int n) {
        for (int i = 0; i < n; i++) {
            b.clear();
            b.tick(1);
        }
    }

    private void dawn() { for (int i = 0; i < 90 && rest() == 1; i++) quiet(1); }

    // ---- saco de dormir

    @Test
    void t64_sacoDormeGuardaERenasceNoLugarDeSempre() {
        double[] bed = b.p.bed = new double[]{0, 1.5, 70, 1.5};
        int n = b.p.counts[Stat.SONOS.ordinal()], x = lie();
        dawn();
        assertEquals(2, rest());
        assertTrue(Math.floorMod(s.time, 24000) < 2000);
        assertEquals(Blocks.AR, b.p.world.block(x, b.by(), b.bz()));
        assertEquals(1, b.has("saco_dormir"));
        assertSame(bed, b.p.bed);
        assertEquals(n + 1, b.p.counts[Stat.SONOS.ordinal()]);
    }

    @Test
    void t64_mochilaCheiaDeixaOSacoNoChao() {
        lie();
        Arrays.setAll(b.p.inv.slots, i -> i < 36 ? ItemStack.of("osso", 64) : null);
        for (int i = 36; i < b.p.inv.slots.length; i++) if (b.p.inv.slots[i] == null) b.p.inv.slots[i] = ItemStack.of("osso", 64);
        dawn();
        b.tick(1);
        assertEquals(2, rest());
        assertEquals(1, b.near().filter(e -> e instanceof ItemDrop d && d.stack.item().key.equals("saco_dormir")).count() + b.has("saco_dormir"));
        assertEquals(Blocks.AR, at(2, 0));
    }

    @Test
    void t64_levantarAntesDeixaOSacoArmado() {
        lie();
        quiet(20);
        b.send(new Packets.CloseScreen());
        b.tick(1);
        assertEquals(0, rest());
        quiet(80);
        assertTrue(s.time < 15000);
        assertEquals(Blocks.SACO_DORMIR, at(2, 0));
        assertEquals(0, b.has("saco_dormir"));
    }

    @Test
    void t64_quebrarOSacoAcordaESoltaUmItemSo() {
        int x = lie();
        b.p.world.breakNaturally(x, b.by(), b.bz());
        b.tick(2);
        assertEquals(0, rest());
        b.tick(60);
        assertEquals(1, b.has("saco_dormir") + b.near().filter(e -> e instanceof ItemDrop d && d.stack.item().key.equals("saco_dormir")).count());
    }

    @Test
    void t64_sacoNaoServeDeDiaNemComMonstroPerto() {
        b.p.world.set(b.bx() + 2, b.by(), b.bz(), Blocks.SACO_DORMIR);
        b.use(b.bx() + 2, b.by(), b.bz(), 0, 1, 0);
        b.tick(1);
        assertEquals(-1, rest());
        s.time = 14000;
        b.mob(EntityType.TOCO_VIVO, 4, 4);
        b.tick(1);
        b.use(b.bx() + 2, b.by(), b.bz(), 0, 1, 0);
        b.tick(1);
        assertEquals(-1, rest());
        assertNull(b.p.bed);
    }

    @ParameterizedTest
    @ValueSource(strings = {"folha_mata", "laje_pedra", "cerca", "ar"})
    void t64_sacoPedeChaoFirme(String under) {
        int x = b.bx() + 2, y = b.by(), z = b.bz();
        b.p.world.set(x, y - 1, z, Blocks.byKey(under));
        b.p.world.set(x + 1, y, z, Blocks.PEDRA);
        b.hold("saco_dormir", 1);
        // clica na parede ao lado, para tentar por sobre qualquer apoio
        b.use(x + 1, y, z, -1, 0, 0);
        b.tick(1);
        assertNotEquals(Blocks.SACO_DORMIR, b.p.world.block(x, y, z));
        assertEquals(1, b.has("saco_dormir"));
    }

    @Test
    void t64_receitaDeLaECouro() {
        var r = Recipes.all().stream().filter(q -> q.out().item().key.equals("saco_dormir")).toList();
        assertEquals(1, r.size());
        assertEquals(java.util.Set.of("la", "couro"), new java.util.HashSet<>(Arrays.stream(r.get(0).in()).map(i -> i.item().key).toList()));
    }

    // ---- cochilo

    private void hammock() {
        b.p.world.set(b.bx() + 1, b.by(), b.bz(), Blocks.REDE);
        for (int i = 0; i < 2; i++) {
            b.use(b.bx() + 1, b.by(), b.bz(), 0, 1, 0);
            b.tick(1);
            assertEquals(i == 0 ? -1 : 1, rest(), "a primeira vez so marca a rede");
        }
    }

    @Test
    void t64_cochiloVaiAteOAnoitecerSemContarSono() {
        int n = b.p.counts[Stat.SONOS.ordinal()];
        b.p.stamina = 5;
        b.p.food = b.p.water = 2;
        hammock();
        dawn();
        assertEquals(2, rest());
        assertTrue(s.time >= 12900 && s.time < 13000, "hora " + s.time);
        assertEquals(n, b.p.counts[Stat.SONOS.ordinal()]);
        assertTrue(b.p.stamina > 90);
        assertTrue(b.p.food <= 2 && b.p.water <= 2, "cochilo nao alimenta");
        quiet(150);
        assertTrue(b.p.world.night());
    }

    @Test
    void t64_cochiloTemAsMesmasProtecoes() {
        hammock();
        b.p.hurt(DamageType.CORPO, 2, null, 0);
        b.tick(2);
        assertEquals(0, rest());
        assertTrue(s.time < 7000);
        b.got.clear();
        b.mob(EntityType.TOCO_VIVO, 5, 0);
        b.tick(1);
        b.use(b.bx() + 1, b.by(), b.bz(), 0, 1, 0);
        b.tick(1);
        assertEquals(-1, rest());
    }

    @Test
    void t64_cochiloEsperaOsOutrosJogadores() {
        Bot c = Bot.join(s, "Bia");
        try {
            hammock();
            quiet(100);
            assertTrue(s.time < 7000, "pulou o dia com gente acordada");
        } finally {
            c.c.close("fim");
            b.tick(2);
        }
        dawn();
        assertTrue(s.time >= 12900);
    }

    // ---- fogueira

    private int fire(int dx) {
        int x = b.bx() + dx;
        b.p.world.set(x, b.by(), b.bz(), Blocks.FOGUEIRA);
        return x;
    }

    @Test
    void t64_descansarNoFogoRecuperaComLimite() {
        fire(3);
        b.p.hp = 6;
        b.p.food = 8;
        quiet(400);
        assertTrue(b.p.hp >= 9 && b.p.hp <= 12, "vida " + b.p.hp);
        assertTrue(b.p.food > 9 && b.p.food <= 10, "fome " + b.p.food);
        quiet(1600);
        assertEquals(14, b.p.hp, .01, "teto de 70% da vida");
        assertTrue(b.p.food <= 10);
        b.p.food = 1;
        quiet(3000);
        assertTrue(b.p.food < 5, "o fogo nao substitui comida: " + b.p.food);
    }

    @ParameterizedTest
    @ValueSource(strings = {"longe", "apagada", "andando", "apanhou", "sem"})
    void t64_semDescansoNaoRecupera(String how) {
        if (how.equals("longe")) fire(6);
        else if (how.equals("apagada")) b.p.world.set(b.bx() + 3, b.by(), b.bz(), Blocks.FOGUEIRA_APAGADA);
        else if (!how.equals("sem")) fire(3);
        b.p.hp = 6;
        b.p.food = 8;
        double x = b.p.x;
        for (int i = 0; i < 300; i++) {
            b.clear();
            if (how.equals("andando")) b.send(new Packets.Move(x + (i / 10 % 2) * .5, b.p.y, b.p.z, 0, 0, 1));
            if (how.equals("apanhou")) b.p.sinceHurt = Math.min(b.p.sinceHurt, 50);
            b.tick(1);
        }
        assertEquals(6, b.p.hp, .01);
        assertTrue(b.p.food <= 8);
    }

    @Test
    void t64_bichoMansoMelhoraEMonstroNunca() {
        fire(3);
        Mob cow = b.mob(EntityType.VACA, 2, 1), foe = b.mob(EntityType.TOCO_VIVO, 3, 2);
        cow.hp = 3;
        cow.sinceHurt = foe.sinceHurt = 1000;
        foe.hp = 3;
        b.p.mode = br.vortex.server.GameMode.CRIATIVO;
        for (int i = 0; i < 330; i++) {
            cow.pos(b.p.x + 2, b.p.y, b.p.z + 1.5);
            foe.pos(b.p.x + 3, b.p.y, b.p.z + 2.5);
            foe.target = null;
            cow.sinceHurt = Math.max(cow.sinceHurt, 200);
            b.tick(1);
        }
        assertTrue(cow.hp > 5, "vaca " + cow.hp);
        assertTrue(foe.hp <= 3, "monstro " + foe.hp);
    }

    @Test
    void t64_chuvaApagaSoADescobertaEDaParaReacender() {
        ServerWorld w = b.p.world;
        int y = b.by(), z = b.bz(), open = fire(3), roofed = fire(-3);
        w.set(roofed, y + 3, z, Blocks.PEDRA);
        s.setWeather(1);
        quiet(100);
        assertEquals(Blocks.FOGUEIRA_APAGADA, w.block(open, y, z));
        assertEquals(Blocks.FOGUEIRA, w.block(roofed, y, z));
        assertEquals(0, Blocks.FOGUEIRA_APAGADA.lr);
        // na chuva nao pega
        b.hold("tocha", 2);
        b.use(open, y, z, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.FOGUEIRA_APAGADA, w.block(open, y, z));
        s.setWeather(0);
        b.p.inv.slots[0] = null;
        b.use(open, y, z, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.FOGUEIRA_APAGADA, w.block(open, y, z), "sem nada na mao nao acende");
        b.hold("galho", 2);
        b.use(open, y, z, 0, 1, 0);
        b.tick(1);
        assertEquals(Blocks.FOGUEIRA, w.block(open, y, z));
        assertEquals(1, b.has("galho"));
        assertTrue(w.blockLight(open + 1, y, z) > 10);
    }

    @Test
    void t64_moradorReacendeNoTempoSeco() {
        int x = b.bx() + 3;
        b.p.world.set(x, b.by(), b.bz(), Blocks.FOGUEIRA_APAGADA);
        quiet(100);
        assertEquals(Blocks.FOGUEIRA_APAGADA, b.p.world.block(x, b.by(), b.bz()));
        b.mob(EntityType.NPC_LAVRADOR, -3, 0);
        b.tick(100);
        assertEquals(Blocks.FOGUEIRA, b.p.world.block(x, b.by(), b.bz()));
    }

    @Test
    void t64_fogueiraApagadaDevolveFogueira() {
        int x = b.bx() + 2;
        b.p.world.set(x, b.by(), b.bz(), Blocks.FOGUEIRA_APAGADA);
        b.p.world.breakNaturally(x, b.by(), b.bz());
        b.tick(1);
        assertTrue(b.near().anyMatch(e -> e instanceof ItemDrop d && d.stack.item().key.equals("fogueira")));
    }
}
