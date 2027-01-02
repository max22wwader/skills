package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.entity.EntityType;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Resistencia: quatro jogadores agem ao acaso por cinco minutos de jogo. Nada pode derrubar o servidor nem uma conexao. */
class SoakTest {
    @ParameterizedTest
    @ValueSource(longs = {1, 2, 3})
    void t28_t32_jogadoresAoAcaso(long seed, @TempDir Path d) throws Exception {
        GameServer s = Bot.server(d);
        List<Bot> bots = new ArrayList<>();
        for (String n : new String[]{"Ana", "Beto", "Caio", "Dora"}) bots.add(Bot.join(s, n));
        Random r = new Random(seed);
        for (int t = 0; t < 6000; t++) {
            s.tick();
            for (Bot b : bots) {
                b.pump();
                if (b.got.size() > 400) b.got.clear();
                act(b, r);
            }
        }
        for (Bot b : bots) assertTrue(b.c.open(), b.p.name + " caiu: " + b.c.reason());
        s.stop();
        // o que sobrou no disco precisa abrir
        GameServer again = new GameServer(ServerConfig.load(d), d);
        for (Bot b : bots) assertEquals(b.p.level, Bot.join(again, b.p.name).p.level);
        again.stop();
    }

    private static void act(Bot b, Random r) {
        if (!b.p.alive()) {
            if (r.nextInt(40) == 0) b.send(new Packets.RespawnReq());
            return;
        }
        int x = b.bx() + r.nextInt(7) - 3, y = b.by() + r.nextInt(5) - 2, z = b.bz() + r.nextInt(7) - 3;
        switch (r.nextInt(16)) {
            case 0 -> b.send(new Packets.BreakStart(x, y, z));
            case 1 -> b.send(new Packets.BreakEnd(x, y, z));
            case 2, 3 -> b.use(x, y, z, 0, 1, 0);
            case 4 -> b.p.inv.slots[r.nextInt(9)] = ItemStack.of(Items.all().get(1 + r.nextInt(Items.all().size() - 1)).key, 1);
            case 5 -> b.send(new Packets.Select(r.nextInt(9)));
            case 6 -> b.send(new Packets.Craft(r.nextInt(170), 1));
            case 7 -> b.send(new Packets.SwapHands());
            case 8 -> b.send(new Packets.UseItem());
            case 9 -> b.send(new Packets.Click(r.nextInt(2), r.nextInt(45), r.nextInt(2), r.nextBoolean()));
            case 10 -> {
                int n = r.nextInt(300);
                b.p.op = true;
                if (n < 3) b.tp(b.p.world, b.p.x + r.nextInt(400) - 200, 90, b.p.z + r.nextInt(400) - 200);
                else if (n < 5) b.send(new Packets.Say("/dimensao"));
            }
            case 11 -> {
                EntityType k = EntityType.values()[r.nextInt(EntityType.values().length)];
                if (r.nextInt(30) == 0 && (k.monster() || k.cat == EntityType.Cat.ANIMAL)) b.mob(k, r.nextInt(9) - 4, r.nextInt(9) - 4);
            }
            default -> b.send(new Packets.Move(b.p.x + r.nextDouble() * .3 - .15, b.p.y, b.p.z + r.nextDouble() * .3 - .15, r.nextFloat() * 360, 0, 1));
        }
    }
}
