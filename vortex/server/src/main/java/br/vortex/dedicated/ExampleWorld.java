package br.vortex.dedicated;

import br.vortex.gen.OverworldGen;
import br.vortex.gen.Sites;
import br.vortex.item.Container;
import br.vortex.item.ItemStack;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.server.ServerWorld;
import br.vortex.world.Blocks;
import java.io.IOException;
import java.nio.file.Path;

/** Monta o mundo de exemplo que acompanha o jogo: uma aldeia, um terreiro com cada estacao, luzes e um redemoinho pronto. */
public final class ExampleWorld {
    private ExampleWorld() {}

    public static void main(String[] a) throws IOException {
        Path dir = Path.of(a[0]);
        ServerConfig c = new ServerConfig();
        c.name = "Mundo de Exemplo";
        c.seed = 42;
        c.difficulty = 1;
        GameServer s = new GameServer(c, dir);
        ServerWorld w = s.world(0);
        Sites.Site v = ((OverworldGen) w.gen).sites().nearest("aldeia", 0, 0, 4);
        // terreiro ao lado da aldeia, aplainado
        int x = v.x() - 34, z = v.z(), y = v.y() + 1;
        w.requireAround(x, z, 2);
        for (int dx = -11; dx <= 11; dx++) for (int dz = -11; dz <= 11; dz++) {
            for (int k = 0; k < 24; k++) w.set(x + dx, y + k, z + dz, Blocks.AR);
            boolean rim = Math.max(Math.abs(dx), Math.abs(dz)) == 11;
            for (int k = 1; k <= 7; k++) if (k == 1 || w.block(x + dx, y - k, z + dz) == Blocks.AR || w.block(x + dx, y - k, z + dz).fluid()) w.set(x + dx, y - k, z + dz, k > 1 ? Blocks.TERRA : rim ? Blocks.TIJOLO : Blocks.GRAMA);
        }
        String[] row = {"bancada", "fornalha", "forja", "altar", "bau", "rede"};
        for (int i = 0; i < row.length; i++) w.set(x - 8 + i * 3, y, z - 8, Blocks.byKey(row[i]));
        String[] lights = {"tocha", "lanterna", "lamparina", "tocha_ritual"};
        for (int i = 0; i < 4; i++) for (int k = 0; k < 2; k++) {
            int px = i < 2 ? -9 : 9, pz = i % 2 == 0 ? -5 : 5;
            w.set(x + px, y + k, z + pz, k == 0 ? Blocks.TIJOLO : Blocks.byKey(lights[i]));
        }
        for (int dx = -2; dx <= 2; dx++) for (int dz = -2; dz <= 2; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) == 2) w.set(x + dx, y, z + 7 + dz, Blocks.PEDRA_VORTICE);
        Container b = w.container(x + 4, y, z - 8);
        String[][] kit = {{"chama_redemoinho", "1"}, {"machado_ferro", "1"}, {"picareta_ferro", "1"}, {"espada_ferro", "1"}, {"arco", "1"}, {"flecha", "32"}, {"escudo_ferro", "1"}, {"totem_batata", "1"}, {"lanterna", "1"}, {"lamparina", "1"}, {"tocha", "16"},
            {"moqueca", "3"}, {"cabaca_agua", "2"}, {"moeda", "40"}, {"espiga_milho", "8"}, {"tronco_ipe", "16"}, {"turfa", "8"}};
        for (int i = 0; i < kit.length; i++) if (br.vortex.item.Items.find(kit[i][0]) != null) b.slots[i] = ItemStack.of(kit[i][0], Integer.parseInt(kit[i][1]));
            else System.err.println("sem item " + kit[i][0]);
        s.spawnAt(x + .5, y, z + .5);
        s.stop();
        System.out.println("pronto em " + x + " " + y + " " + z);
    }
}
