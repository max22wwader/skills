package br.vortex.net;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Set;
import org.junit.jupiter.api.Test;

class ProtocolTest {
    /** Pacote fora da lista funciona sozinho no computador, mas trava a conexao em rede. */
    @Test
    void t28_todoPacoteEstaNoProtocolo() {
        Set<Class<?>> known = Set.of(Packets.ALL);
        for (Class<?> k : Packets.class.getDeclaredClasses()) if (Packet.class.isAssignableFrom(k)) assertTrue(known.contains(k), k.getSimpleName() + " falta em ALL");
    }
}
