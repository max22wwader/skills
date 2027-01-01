package br.vortex.net;

import br.vortex.world.Chunk;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;

/** Ponta de um canal ordenado e confiavel. O modo solo usa um par em memoria; a LAN usa TCP. */
public interface Connection {
    void send(Packet p);

    /** Envia um chunk inteiro. Quem partilha a memoria com o servidor pode dispensar a compressao. */
    default void chunk(int dim, Chunk c) { send(new Packets.ChunkData(dim, c.cx, c.cz, ChunkCodec.encode(c))); }

    /** Proximo pacote recebido ou null. Nunca bloqueia. */
    Packet poll();

    boolean open();

    void close(String reason);

    /** Mensagens que ainda nao sairam daqui; cresce quando a rede nao da conta. */
    default int behind() { return 0; }

    /** Quantos chunks cabem num ciclo sem atrapalhar quem recebe. */
    default int burst() { return 5; }

    /** Depois de fechar, espera ate ms para o que ja foi enviado chegar ao outro lado. */
    default void settle(long ms) {}

    /** Motivo do fechamento, se houver. */
    String reason();

    String address();

    /** Cria as duas pontas de um canal em memoria. */
    static Connection[] pair() {
        Queue<Packet> a = new ConcurrentLinkedQueue<>(), b = new ConcurrentLinkedQueue<>();
        String[] why = {null};
        return new Connection[]{new Local(a, b, why), new Local(b, a, why)};
    }

    final class Local implements Connection {
        private final Queue<Packet> in, out;
        private final String[] why;

        private Local(Queue<Packet> in, Queue<Packet> out, String[] why) {
            this.in = in;
            this.out = out;
            this.why = why;
        }

        @Override
        public int burst() { return 14; }

        @Override
        public void send(Packet p) {
            if (open()) out.add(p);
        }

        @Override
        public Packet poll() { return in.poll(); }

        @Override
        public boolean open() {
            synchronized (why) {
                return why[0] == null;
            }
        }

        @Override
        public void close(String r) {
            synchronized (why) {
                if (why[0] == null) why[0] = r;
            }
        }

        @Override
        public String reason() {
            synchronized (why) {
                return why[0];
            }
        }

        @Override
        public String address() { return "local"; }
    }
}
