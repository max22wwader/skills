package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.map.CaveView;
import br.vortex.client.map.Minimap;
import br.vortex.client.map.WorldMap;
import br.vortex.client.map.WorldMap.Mark;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import br.vortex.world.World;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 48: o que o mapa anota, guarda e le, sem precisar de tela. */
class MapTest {
    @TempDir Path dir;

    private static final class Flat extends World { Flat(int dim) { super(dim); } }

    /** Cada bloco com uma cor propria e facil de conferir. */
    private static int[] top() {
        int[] t = new int[1024];
        for (Block b : Blocks.all()) if (WorldMap.drawn(b)) t[b.id] = 0xff000000 | 0x404040 + b.id * 0x010203 % 0x707070;
        return t;
    }

    private static Flat world(int dim, int cx, int cz, int y, Block b) {
        Flat w = new Flat(dim);
        fill(w, cx, cz, y, b);
        return w;
    }

    private static void fill(World w, int cx, int cz, int y, Block b) {
        Chunk c = new Chunk(cx, cz);
        for (int x = 0; x < 16; x++) for (int z = 0; z < 16; z++) for (int k = 0; k <= y; k++) c.set(x, k, z, k == y ? b.id : Blocks.PEDRA.id);
        w.addChunk(c);
    }

    private WorldMap map() { return new WorldMap(new br.vortex.client.map.Folder(dir), top(), new boolean[1024]); }

    private static Set<Long> all(long... k) {
        Set<Long> s = new LinkedHashSet<>();
        for (long v : k) s.add(v);
        return s;
    }

    private static long key(int x, int z) { return br.vortex.util.MathX.key(x, z); }

    @ParameterizedTest
    @CsvSource({"0,0,0", "-1,-1,0", "15,16,0", "-17,40,0", "1874999,-1874999,0", "3,-8,1"})
    void t48_guardaELeEmQualquerLugar(int cx, int cz, int dim) {
        WorldMap m = map();
        assertEquals(0, m.at(dim, cx * 16, cz * 16), "nunca visto");
        m.absorb(world(dim, cx, cz, 70, Blocks.AREIA), all(key(cx, cz)), 9);
        int c = m.at(dim, cx * 16 + 5, cz * 16 + 9);
        assertEquals(255, c >>> 24);
        assertEquals(0, m.at(dim, cx * 16 + 16, cz * 16), "vizinho segue desconhecido");
        assertEquals(0, m.at(1 - dim, cx * 16, cz * 16), "outra dimensão é outro mapa");
        m.close();
        assertEquals(c, map().at(dim, cx * 16 + 5, cz * 16 + 9));
    }

    @Test
    void t48_folhaEstragadaNaoImpedeOJogo() throws Exception {
        WorldMap m = map();
        m.absorb(world(0, 0, 0, 70, Blocks.AREIA), all(key(0, 0)), 9);
        m.close();
        Files.write(dir.resolve("d0.0.0.map"), new byte[]{1, 2, 3, 4});
        WorldMap n = map();
        assertEquals(0, n.at(0, 1, 1));
        n.absorb(world(0, 0, 0, 70, Blocks.AREIA), all(key(0, 0)), 9);
        n.close();
        assertNotEquals(0, map().at(0, 1, 1), "visitar de novo refaz a folha");
        try (var s = Files.list(dir)) {
            assertTrue(s.noneMatch(f -> f.toString().endsWith(".tmp")));
        }
    }

    @Test
    void t48_plantaNaoCobreOChaoEAguaFundaEscurece() {
        Flat w = world(0, 0, 0, 70, Blocks.AREIA);
        WorldMap m = map();
        m.absorb(w, all(key(0, 0)), 9);
        int sand = m.at(0, 8, 8);
        w.set(8, 71, 8, Blocks.CAPIM);
        w.set(8, 72, 8, Blocks.TOCHA);
        m.absorb(w, all(key(0, 0)), 9);
        assertEquals(sand, m.at(0, 8, 8));
        for (int y = 60; y <= 71; y++) w.set(3, y, 3, Blocks.AGUA);
        w.set(12, 71, 12, Blocks.AGUA);
        m.absorb(w, all(key(0, 0)), 9);
        assertTrue((m.at(0, 3, 3) & 255) < (m.at(0, 12, 12) & 255), "funda mais escura");
    }

    @Test
    void t48_encostaTemLuzESombra() {
        Flat w = world(0, 0, 0, 70, Blocks.AREIA);
        for (int x = 0; x < 16; x++) for (int z = 8; z < 12; z++) for (int y = 71; y < 74; y++) w.set(x, y, z, Blocks.AREIA);
        WorldMap m = map();
        m.absorb(w, all(key(0, 0)), 9);
        int flat = m.at(0, 4, 4) & 255, up = m.at(0, 4, 8) & 255, down = m.at(0, 4, 12) & 255;
        assertTrue(up > flat && down < flat, up + " " + flat + " " + down);
    }

    @Test
    void t48_filaRespeitaOTetoPorQuadro() {
        Flat w = new Flat(0);
        Set<Long> q = new LinkedHashSet<>();
        for (int i = 0; i < 10; i++) {
            fill(w, i, 0, 65, Blocks.AREIA);
            q.add(key(i, 0));
        }
        q.add(key(99, 99));
        WorldMap m = map();
        assertEquals(4, m.absorb(w, q, 4));
        assertEquals(7, q.size());
        int v = m.version;
        while (!q.isEmpty()) m.absorb(w, q, 4);
        assertTrue(m.version > v);
        for (int i = 0; i < 10; i++) assertNotEquals(0, m.at(0, i * 16, 0));
    }

    @Test
    void t48_vistaAmpliadaEReduzida() {
        WorldMap m = map();
        Flat w = world(0, 0, 0, 65, Blocks.AREIA);
        w.set(4, 65, 4, Blocks.PEDRA);
        m.absorb(w, all(key(0, 0)), 9);
        int[] o = new int[64 * 64];
        m.view(o, 64, 64, 0, 0, 0, .25, .25);
        for (int j = 0; j < 64; j++) for (int i = 0; i < 64; i++) assertEquals(m.at(0, i / 4, j / 4), o[j * 64 + i]);
        m.view(o, 32, 32, 0, -8, -8, 1, 1);
        assertEquals(0, o[0]);
        assertEquals(m.at(0, 0, 0), o[8 * 32 + 8]);
    }

    @Test
    void t48_mapaGrandeLeAosPoucosETermina() {
        WorldMap m = map();
        for (int i = 0; i < 30; i++) m.absorb(world(0, i * 16, 0, 65, Blocks.AREIA), all(key(i * 16, 0)), 9);
        m.close();
        WorldMap n = map();
        int[] o = new int[30 * 16];
        int k = 0;
        do n.view(o, 30 * 16, 1, 0, 0, 0, 16, 16);
        while (n.partial && ++k < 20);
        assertTrue(k >= 2 && k < 20, "voltas " + k);
        for (int i = 0; i < 30; i++) assertNotEquals(0, o[i * 16], "folha " + i);
    }

    @Test
    void t48_marcosSobrevivemComNomeCorELugar() {
        WorldMap m = map();
        Mark a = m.mark(new Mark(0, -30000000, 64, 29999999, "Casa da ponte; 2º andar\n", 3));
        a.shown = false;
        m.saveMarks();
        m.mark(new Mark(1, 5, 40, -9, "  ", -1));
        WorldMap n = map();
        assertEquals(2, n.marks.size());
        Mark b = n.marks.get(0);
        assertEquals("Casa da ponte  2º andar", b.name);
        assertEquals(-30000000, b.x);
        assertEquals(29999999, b.z);
        assertEquals(3, b.color);
        assertFalse(b.shown);
        assertEquals("Marco", n.marks.get(1).name);
        assertEquals(WorldMap.PALETTE[7], n.marks.get(1).argb());
        n.remove(b);
        assertEquals(1, map().marks.size());
    }

    @ParameterizedTest
    @ValueSource(strings = {"lixo", "0;1;2", "0;x;2;3;1;true;A", "\n\n;;;;;;", "0;1;2;3;99;talvez;Bom"})
    void t48_arquivoDeMarcosEstragado(String s) throws Exception {
        Files.write(dir.resolve("marcos.txt"), (s + "\n0;1;2;3;1;true;Certo\n").getBytes(StandardCharsets.UTF_8));
        WorldMap m = map();
        assertEquals("Certo", m.marks.get(m.marks.size() - 1).name);
        for (Mark k : m.marks) assertNotEquals(0, k.argb());
    }

    @Test
    void t48_limiteDeMarcosEUltimaQueda() {
        WorldMap m = map();
        m.death(0, 1, 2, 3);
        m.death(0, 7, 8, 9);
        assertEquals(1, m.marks.size());
        assertEquals(7, m.marks.get(0).x);
        while (m.marks.size() < WorldMap.MAX_MARKS) m.marks.add(new Mark(0, 0, 0, 0, "x", 0));
        assertNull(m.mark(new Mark(0, 0, 0, 0, "demais", 0)));
    }

    @Test
    void t48_subsoloSoMostraOQueEstaLigado() {
        Flat w = new Flat(0);
        for (int x = -4; x <= 4; x++) for (int z = -4; z <= 4; z++) fill(w, x, z, 90, Blocks.PEDRA);
        // tunel do jogador e uma sala fechada ao lado
        for (int x = 0; x < 20; x++) for (int y = 40; y < 43; y++) w.set(x, y, 0, Blocks.AR);
        for (int x = 0; x < 6; x++) for (int y = 40; y < 43; y++) w.set(x, y, 10, Blocks.AR);
        for (int x = 15; x < 18; x++) w.set(x, 40, 0, Blocks.AGUA);
        CaveView v = new CaveView();
        v.scan(w, 2.5, 41.6, .5, top());
        assertNotEquals(0, v.at(10, 0), "túnel");
        assertNotEquals(0, v.at(10, 1), "parede");
        assertEquals(0, v.at(3, 10), "sala fechada não é revelada");
        assertEquals(0, v.at(30, 0));
        assertEquals(0, v.at(2 + CaveView.R + 1, 0), "fora do alcance");
        assertNotEquals(v.at(10, 0), v.at(16, 0), "água aparece");
    }

    @ParameterizedTest
    @CsvSource({"false,37,1,0,0,1", "false,-120,1,0,0,1", "true,180,1,0,0,1", "true,0,-1,0,0,-1", "true,90,0,-1,1,0"})
    void t48_nortePraCimaOuGirando(boolean turn, double yaw, double rx, double rz, double dx, double dz) {
        double[] a = Minimap.axes(turn, yaw);
        // direita da tela e baixo da tela, em blocos
        assertEquals(rx, a[0], 1e-9);
        assertEquals(rz, a[1], 1e-9);
        assertEquals(dx, -a[2], 1e-9);
        assertEquals(dz, -a[3], 1e-9);
    }
}
