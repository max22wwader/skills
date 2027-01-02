package br.vortex.client.map;

import java.io.IOException;

/** Onde as folhas do mapa ficam guardadas: uma pasta no computador, o banco da pagina no navegador. */
public interface Shelf {
    boolean has(String name);

    byte[] get(String name) throws IOException;

    /** Troca o conteudo inteiro; quem le nunca ve metade. */
    void put(String name, byte[] b) throws IOException;
}
