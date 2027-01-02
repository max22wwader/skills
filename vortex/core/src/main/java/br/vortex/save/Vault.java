package br.vortex.save;

import br.vortex.server.ServerConfig;
import br.vortex.world.Chunk;
import java.io.IOException;

/** Onde um mundo fica guardado. No computador e uma pasta ({@link SaveStore}); no navegador, o banco da pagina. */
public interface Vault {
    /** Grava em segundo plano. O Tag nao pode ser alterado depois da chamada. */
    void writeLater(String name, Tag t);

    /** O que f gravar chega ao disco inteiro ou nao chega: uma queda no meio deixa tudo como antes ou tudo novo. */
    default void together(Runnable f) { f.run(); }

    /** null se nao existe ou se nada pode ser aproveitado. */
    Tag read(String name);

    boolean has(String name);

    /** Guarda as regras do mundo. */
    void rules(ServerConfig c) throws IOException;

    /** Espera as gravacoes pendentes e relata a primeira falha. */
    void flush() throws IOException;

    /** Falha de gravacao ainda nao relatada, ou null. */
    IOException takeFailure();

    void close() throws IOException;

    default boolean hasChunk(int dim, int cx, int cz) { return has(SaveStore.chunkName(dim, cx, cz)); }

    default Chunk readChunk(int dim, int cx, int cz) {
        Tag t = read(SaveStore.chunkName(dim, cx, cz));
        return t == null ? null : SaveStore.decode(t, dim, cx, cz);
    }
}
