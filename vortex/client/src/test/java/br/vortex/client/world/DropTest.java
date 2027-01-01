package br.vortex.client.world;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.audio.Sounds;
import br.vortex.net.ChunkCodec;
import br.vortex.net.Connection;
import br.vortex.net.Packets;
import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** A conexao cai com terreno ainda na fila: a queda aparece logo, com o motivo, e nao depois de tratar tudo. */
class DropTest {
    @ParameterizedTest(name = "{displayName} {0} na fila")
    @ValueSource(ints = {0, 1, 2, 5, 14, 40, 100, 200, 400, 800})
    void t28_quedaNaoEsperaOTerreno(int n) {
        Connection[] k = Connection.pair();
        Session s = new Session(k[1], Sounds.SILENCE);
        k[0].send(new Packets.Welcome(1, "mundo", new String[0]));
        s.receive(1000);
        Chunk c = new Chunk(0, 0);
        for (int i = 0; i < 4096; i++) c.set(i & 15, i >> 8, i >> 4 & 15, Blocks.PEDRA.id);
        byte[] b = ChunkCodec.encode(c);
        for (int i = 0; i < n; i++) k[0].send(new Packets.ChunkData(0, i % 30, i / 30, b));
        k[0].send(new Packets.Kick("fim"));
        k[0].close("fim");
        int calls = 0;
        // cada chamada e um quadro; orcamento minimo, como num computador muito lento
        for (; s.open() && calls < 1000; calls++) s.receive(0);
        assertTrue(calls <= 3, "so percebeu depois de " + calls + " quadros");
        assertEquals("fim", s.kick);
        assertEquals(0, s.world == null ? 0 : s.world.chunks().size(), "terreno de uma conexao que ja caiu");
    }
}
