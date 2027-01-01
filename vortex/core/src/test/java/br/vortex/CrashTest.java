package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.ItemDrop;
import br.vortex.entity.Mob;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.save.SaveStore;
import br.vortex.save.Tag;
import br.vortex.server.GameServer;
import br.vortex.world.Blocks;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** O programa cai entre duas gravacoes automaticas: o mundo volta ao mesmo instante em tudo, sem perder nem dobrar nada. */
class CrashTest {
    private static final Item RUBI = ItemStack.of("rubi_brasa", 1).item();

    /** O que estaria no disco se a energia acabasse agora. */
    private static Path now(GameServer s, Path a, Path copy) throws Exception {
        s.store.flush();
        try (var w = Files.walk(a)) {
            for (Path p : w.toList()) {
                Path to = copy.resolve(a.relativize(p).toString());
                if (Files.isDirectory(p)) Files.createDirectories(to);
                else if (!p.getFileName().toString().endsWith(".lock")) Files.copy(p, to);
            }
        }
        return copy;
    }

    private static int rubies(GameServer s, Bot b, int x, int y, int z) {
        s.world(0).requireAround(x, z, 1);
        b.tick(2);
        int n = b.p.inv.count(RUBI);
        if (s.world(0).block(x, y, z) == Blocks.BAU) n += s.world(0).container(x, y, z).count(RUBI);
        for (Entity e : s.world(0).entities()) if (!e.removed && e instanceof ItemDrop d && d.stack.item() == RUBI) n += d.stack.count();
        return n;
    }

    /** how: 0 tira do bau, 1 poe no bau, 2 quebra o bau e deixa no chao, 3 tira do bau e sai do jogo. */
    @ParameterizedTest(name = "{displayName} {0} {1}")
    @CsvSource({"0,0", "0,100", "0,400", "0,900", "1,100", "1,400", "1,900", "2,100", "2,400", "2,900", "3,0", "3,1", "3,100"})
    void t07_quedaEntreGravacoesNaoPerdeNemDobra(int how, int wait, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d.resolve("a"));
        Bot b = Bot.join(s, "Ana").arena(), other = Bot.join(s, "Beto");
        int x = b.bx() + 1, y = b.by(), z = b.bz();
        other.p.teleport(s.world(0), x + 800, 100, z);
        s.world(0).set(x, y, z, Blocks.BAU);
        var chest = s.world(0).container(x, y, z);
        if (how == 1) b.p.inv.slots[5] = new ItemStack(RUBI, 7);
        else chest.slots[3] = new ItemStack(RUBI, 7);
        s.saveAll();
        if (how == 2) s.world(0).set(x, y, z, Blocks.AR);
        else {
            b.p.inv.slots[5] = how == 1 ? null : new ItemStack(RUBI, 7);
            chest.slots[3] = how == 1 ? new ItemStack(RUBI, 7) : null;
            s.world(0).chunk(x >> 4, z >> 4).modified = true;
        }
        if (how == 2) s.world(0).drop(new ItemStack(RUBI, 7), x + .5, y, z + .5);
        if (how == 3) b.p.conn.close("saiu");
        else b.p.teleport(s.world(0), x + 700, 100, z);
        while (s.ticks() % 1200 > 200) s.tick();
        for (int i = 0; i < wait; i++) s.tick();
        Path copy = now(s, d.resolve("a"), d.resolve("b"));
        s.stop();
        GameServer t = Bot.server(copy);
        assertEquals(7, rubies(t, Bot.join(t, "Ana"), x, y, z), "rubis");
        t.stop();
    }

    /** Bicho com dono perto de uma obra recente: a obra nao pode ficar gravada sem ele. */
    @ParameterizedTest(name = "{displayName} {0}")
    @ValueSource(ints = {0, 50, 100, 200, 300, 400, 500, 600, 700, 900})
    void t07_quedaNaoSomeComMorador(int wait, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d.resolve("a"));
        Bot b = Bot.join(s, "Ana").arena();
        int x = b.bx() + 1, y = b.by(), z = b.bz();
        while (s.ticks() % 1200 != 5) s.tick();
        Mob m = new Mob(s.world(0), EntityType.NPC_FERREIRA);
        m.pos(x + .5, y, z + .5);
        s.world(0).spawn(m);
        s.world(0).set(x + 2, y, z, Blocks.BAU);
        b.p.teleport(s.world(0), x + 700, 100, z);
        for (int i = 0; i < wait; i++) s.tick();
        Path copy = now(s, d.resolve("a"), d.resolve("b"));
        s.stop();
        GameServer t = Bot.server(copy);
        t.world(0).requireAround(x, z, 2);
        t.tick();
        boolean built = t.world(0).block(x + 2, y, z) == Blocks.BAU, there = false;
        for (Entity e : t.world(0).entities()) there |= e.type == EntityType.NPC_FERREIRA && e.dist2(x, y, z) < 400;
        assertEquals(built, there, "a obra ficou: " + built + ", o morador ficou: " + there);
        t.stop();
    }

    private static final String[] FILES = {"mundo.dat", "dim0/estado.dat", "dim0/c.0.0.vxc", "dim0/c.1.0.vxc", "jogadores/ana.dat"};

    /** Queda no meio da troca dos arquivos: done = quantos ja tinham sido trocados; half = o seguinte ficou sem o atual. */
    @ParameterizedTest(name = "{displayName} {0} {1}")
    @CsvSource({"0,false", "1,false", "2,false", "3,false", "4,false", "5,false", "0,true", "1,true", "2,true", "3,true", "4,true"})
    void t07_trocaInterrompidaTermina(int done, boolean half, @TempDir Path d) throws Exception {
        try (SaveStore v = new SaveStore(d)) {
            for (String f : FILES) v.write(f, new Tag().put("v", 1));
            for (String f : FILES) v.write(f + ".novo", new Tag().put("v", 2));
            v.write("troca.dat", new Tag().put("nomes", java.util.Arrays.stream(FILES).map(f -> new Tag().put("n", f)).toList()));
        }
        for (int i = 0; i < FILES.length; i++) {
            Path f = d.resolve(FILES[i]), fresh = d.resolve(FILES[i] + ".novo"), bak = d.resolve(FILES[i] + ".bak");
            if (i < done || i == done && half) Files.move(f, bak);
            Files.move(fresh, i < done ? f : d.resolve(FILES[i] + ".tmp"));
        }
        try (SaveStore v = new SaveStore(d)) {
            for (String f : FILES) assertEquals(2, v.read(f).i("v", 0), f);
            assertEquals(0, v.lost());
        }
        assertFalse(Files.exists(d.resolve("troca.dat")));
        for (String f : FILES) assertFalse(Files.exists(d.resolve(f + ".tmp")), f);
    }

    /** Queda antes de a lista existir, ou com a lista pela metade: vale tudo o que era antes. */
    @ParameterizedTest(name = "{displayName} {0} {1}")
    @CsvSource({"0,-1", "1,-1", "3,-1", "5,-1", "5,0", "5,5", "5,12", "5,30", "5,60", "2,20"})
    void t07_trocaNaoComecadaNaoVale(int ready, int list, @TempDir Path d) throws Exception {
        try (SaveStore v = new SaveStore(d)) {
            for (String f : FILES) v.write(f, new Tag().put("v", 1));
            v.write("x.dat", new Tag().put("nomes", java.util.Arrays.stream(FILES).map(f -> new Tag().put("n", f)).toList()));
            for (int i = 0; i < ready; i++) {
                v.write(FILES[i] + ".novo", new Tag().put("v", 2));
                Files.move(d.resolve(FILES[i] + ".novo"), d.resolve(FILES[i] + ".tmp"));
            }
        }
        if (list >= 0) Files.write(d.resolve("troca.dat.tmp"), java.util.Arrays.copyOf(Files.readAllBytes(d.resolve("x.dat")), list));
        if (list > 20) Files.move(d.resolve("troca.dat.tmp"), d.resolve("troca.dat"));
        try (SaveStore v = new SaveStore(d)) {
            for (String f : FILES) assertEquals(1, v.read(f).i("v", 0), f);
            // e a gravacao seguinte funciona
            v.together(() -> { for (String f : FILES) v.writeLater(f, new Tag().put("v", 3)); });
            v.flush();
            for (String f : FILES) assertEquals(3, v.read(f).i("v", 0), f);
        }
        assertFalse(Files.exists(d.resolve("troca.dat")));
    }
}
