package br.vortex.client.render;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.world.ClientWorld;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Item 50: vidro, estante e arenito seguem de um bloco ao outro. */
class JoinsTest {
    private static final Textures TEX = new Textures();

    private static ClientWorld world() {
        ClientWorld w = new ClientWorld(0);
        for (int x = -1; x <= 1; x++) for (int z = -1; z <= 1; z++) {
            Chunk c = new Chunk(x, z);
            c.set(0, 95, 0, Blocks.PEDRA.id);
            w.addChunk(c);
        }
        return w;
    }

    /** Camada usada na face d (normal) do bloco (x,y,z) do chunk 0,0. */
    private static int layer(ClientWorld w, int x, int y, int z, int d) {
        Mesher m = new Mesher(TEX);
        assertTrue(m.build(w, 0, y >> 4, 0));
        for (var l : List.of(m.solid, m.cut)) for (int q = 0; q < l.n; q += 24) {
            float[] lo = {99, 99, 99}, hi = {-99, -99, -99};
            for (int c = 0; c < 4; c++) for (int a = 0; a < 3; a++) {
                float v = Float.intBitsToFloat(l.a[q + c * 6 + a]);
                lo[a] = Math.min(lo[a], v);
                hi[a] = Math.max(hi[a], v);
            }
            if ((l.a[q + 3] >> 10 & 7) != d) continue;
            float[] at = {x, y & 15, z};
            at[d >> 1] += d & 1;
            if (Arrays.equals(lo, at) && hi[0] + hi[1] + hi[2] == lo[0] + lo[1] + lo[2] + 2) return l.a[q + 3] & 1023;
        }
        return -1;
    }

    private static int mask(int layer) { return Joins.MASKS[layer - TEX.join[Blocks.VIDRO.id]]; }

    /** Estado que nenhuma jogada produz (arquivo editado, versao nova): desenha alguma coisa em vez de derrubar o jogo. */
    @Test
    void t50_todoBlocoEmTodoEstadoDesenha() {
        ClientWorld w = world();
        Mesher m = new Mesher(TEX);
        for (int id = 1; id < Blocks.count(); id++) for (int k = 0; k < 64; k++) {
            int s = Blocks.state(Blocks.of(id), k);
            w.chunk(0, 0).set(7, 98, 7, s);
            w.chunk(0, 0).set(8, 98, 7, s);
            w.chunk(0, 0).set(7, 99, 7, s);
            String who = Blocks.of(id).key + " " + k;
            assertDoesNotThrow(() -> m.build(w, 0, 6, 0), who);
            for (var l : List.of(m.solid, m.cut, m.water)) for (int q = 0; q < l.n; q += 6) for (int a = 0; a < 3; a++) {
                float v = Float.intBitsToFloat(l.a[q + a]);
                assertTrue(v >= -2 && v <= 18, who + " vertice " + v);
            }
        }
    }

    @Test
    void t50_quarentaESeteDesenhosCobremTudo() {
        Set<Integer> seen = new HashSet<>();
        for (int m = 0; m < 256; m++) {
            assertEquals(Joins.reduce(m), Joins.MASKS[Joins.TILE[m]]);
            seen.add(Joins.TILE[m]);
        }
        assertEquals(47, seen.size());
        List<int[]> all = new ArrayList<>();
        for (int k : Joins.MASKS) {
            int[] p = Joins.glass(k);
            for (int[] o : all) assertFalse(Arrays.equals(o, p), "desenho repetido");
            all.add(p);
        }
    }

    @Test
    void t50_vidroSozinhoTemMolduraInteira() {
        ClientWorld w = world();
        w.set(5, 85, 5, Blocks.VIDRO);
        for (int d = 0; d < 6; d++) assertEquals(0, mask(layer(w, 5, 85, 5, d)));
        int[] p = Joins.glass(0);
        for (int i = 0; i < 32; i++) assertTrue(p[i] != 0 && p[31 * 32 + i] != 0 && p[i * 32] != 0 && p[i * 32 + 31] != 0);
    }

    @ParameterizedTest
    @CsvSource({"0", "1", "2", "3", "4", "5"})
    void t50_vidracaTresPorTresEmCadaFace(int d) {
        ClientWorld w = world();
        int[] n = Mesher.DIR[d];
        for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
            int[] o = d < 2 ? new int[]{0, a, b} : d < 4 ? new int[]{a, 0, b} : new int[]{a, b, 0};
            w.set(6 + o[0], 86 + o[1], 6 + o[2], Blocks.VIDRO);
        }
        assertEquals(255, mask(layer(w, 6, 86, 6, d)), "meio sem moldura");
        int[] sum = new int[256];
        for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
            int[] o = d < 2 ? new int[]{0, a, b} : d < 4 ? new int[]{a, 0, b} : new int[]{a, b, 0};
            sum[mask(layer(w, 6 + o[0], 86 + o[1], 6 + o[2], d))]++;
        }
        for (int m : new int[]{Joins.R | Joins.B | Joins.BR, Joins.L | Joins.B | Joins.BL, Joins.R | Joins.T | Joins.TR, Joins.L | Joins.T | Joins.TL}) assertEquals(1, sum[m], "um canto de cada");
        assertEquals(n[0] + n[1] + n[2], (d & 1) * 2 - 1);
    }

    @Test
    void t50_direitaEEsquerdaCertasVistasDeFrente() {
        // olhando para o sul (+z) ve-se a face norte (d=4): a direita de quem olha e -x
        ClientWorld w = world();
        w.set(5, 85, 5, Blocks.VIDRO);
        w.set(4, 85, 5, Blocks.VIDRO);
        assertEquals(Joins.R, mask(layer(w, 5, 85, 5, 4)));
        assertEquals(Joins.L, mask(layer(w, 5, 85, 5, 5)));
        w.set(5, 86, 5, Blocks.VIDRO);
        assertEquals(Joins.R | Joins.T, mask(layer(w, 5, 85, 5, 4)), "quina de dentro");
        w.set(4, 86, 5, Blocks.VIDRO);
        assertEquals(Joins.R | Joins.T | Joins.TR, mask(layer(w, 5, 85, 5, 4)));
    }

    @Test
    void t50_vizinhoTapadoNaoConta() {
        ClientWorld w = world();
        w.set(5, 85, 5, Blocks.VIDRO);
        w.set(6, 85, 5, Blocks.VIDRO);
        assertEquals(Joins.L, mask(layer(w, 5, 85, 5, 4)));
        w.set(6, 85, 4, Blocks.PEDRA);
        assertEquals(0, mask(layer(w, 5, 85, 5, 4)), "a face do vizinho está coberta");
        assertEquals(Joins.R, mask(layer(w, 5, 85, 5, 5)), "do outro lado continua");
    }

    @Test
    void t50_emendaAtravessaABordaDoChunk() {
        ClientWorld w = world();
        w.set(15, 85, 5, Blocks.VIDRO);
        w.set(16, 85, 5, Blocks.VIDRO);
        assertEquals(Joins.R, mask(layer(w, 15, 85, 5, 5)));
        w.set(15, 79, 5, Blocks.VIDRO);
        w.set(15, 80, 5, Blocks.VIDRO);
        assertEquals(Joins.T, mask(layer(w, 15, 79, 5, 5)), "entre seções");
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2, 3})
    void t50_estanteEmendaDosLados(int m) {
        ClientWorld w = world();
        w.set(7, 85, 7, Blocks.ESTANTE);
        // face sul: esquerda e -x, direita e +x
        if ((m & 1) != 0) w.set(6, 85, 7, Blocks.ESTANTE);
        if ((m & 2) != 0) w.set(8, 85, 7, Blocks.ESTANTE);
        w.set(7, 86, 7, Blocks.ESTANTE);
        assertEquals(m, (layer(w, 7, 85, 7, 5) - TEX.join[Blocks.ESTANTE.id]) & 3);
        assertEquals(TEX.block[Blocks.ESTANTE.id * 3], layer(w, 7, 86, 7, 3), "em cima é tábua");
        for (int k = 0; k < Joins.SHELVES; k++) {
            int[] p = Joins.shelf(m, k), open = Joins.shelf(3, k);
            assertEquals((m & 1) != 0, p[8 * 32] == open[8 * 32] && p[9 * 32] == open[9 * 32] && p[10 * 32] == open[10 * 32]);
            for (int c : p) assertEquals(255, c >>> 24);
        }
    }

    @ParameterizedTest
    @CsvSource({"0,1", "1,1", "4,1", "5,1", "3,1"})
    void t50_arenitoSegueAParede(int d, int s) {
        ClientWorld w = world();
        int[] a = d < 2 ? new int[]{0, 0, 1} : new int[]{1, 0, 0}, b = d == 3 ? new int[]{0, 0, 1} : new int[]{0, 1, 0};
        for (int i = 0; i < 5; i++) for (int j = 0; j < 5; j++) w.set(4 + a[0] * i + b[0] * j, 84 + a[1] * i + b[1] * j, 4 + a[2] * i + b[2] * j, Blocks.ARENITO);
        int[][] l = new int[5][5];
        Set<Integer> seen = new HashSet<>();
        for (int i = 0; i < 5; i++) for (int j = 0; j < 5; j++) {
            l[i][j] = layer(w, 4 + a[0] * i + b[0] * j, 84 + a[1] * i + b[1] * j, 4 + a[2] * i + b[2] * j, d) - TEX.join[Blocks.ARENITO.id];
            seen.add(l[i][j]);
        }
        assertEquals(16, seen.size(), "16 pedaços antes de repetir");
        assertEquals(l[0][0], l[4][4]);
        // pedacos vizinhos na pintura sao vizinhos na parede
        int dx = Math.floorMod(l[1][0] % 4 - l[0][0] % 4, 4), dy = Math.floorMod(l[0][1] / 4 - l[0][0] / 4, 4);
        assertEquals(l[0][0] / 4, l[1][0] / 4);
        assertEquals(d == 0 || d == 5 || d == 3 ? 1 : 3, dx);
        assertEquals(d == 3 ? 1 : 3, dy);
    }

    @Test
    void t50_arenitoNaoTemEmendaVisivel() {
        double in = 0, seam = 0;
        for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
            int[] p = Joins.sandstone(i, j), r = Joins.sandstone((i + 1) % 4, j), b = Joins.sandstone(i, (j + 1) % 4);
            for (int k = 0; k < 32; k++) {
                seam += gap(p[k * 32 + 31], r[k * 32]) + gap(p[31 * 32 + k], b[k]);
                in += gap(p[k * 32 + 15], p[k * 32 + 16]) + gap(p[15 * 32 + k], p[16 * 32 + k]);
            }
        }
        assertTrue(seam < in * 1.35, "emenda " + seam + " miolo " + in);
    }

    private static int gap(int a, int b) { return Math.abs((a >> 8 & 255) - (b >> 8 & 255)); }

    @Test
    void t50_camadasCabemEMaterialVale() {
        int max = 0;
        for (Block b : Blocks.all()) if (b.id != 0) max = Math.max(max, Math.max(TEX.block[b.id * 3], TEX.join[b.id] + Joins.count(Joins.mode(b))));
        assertTrue(max < 1023, "camadas " + max);
        var m = TEX.materials();
        int j = TEX.join[Blocks.VIDRO.id];
        assertArrayEquals(m.get(TEX.block[Blocks.VIDRO.id * 3]), m.get(j), "vidro isolado tem o mesmo material");
    }
}
