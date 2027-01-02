package br.vortex.server;

import java.util.ArrayDeque;

/**
 * Ritmo de quem recebe o terreno. Cada leva e seguida de um Ping; a resposta vem na ordem da fila e diz ate onde
 * o outro lado ja tratou. Sem isso, um computador lento acumula segundos de terreno e ve o mundo atrasado.
 * O que conta e o atraso alem da ida e volta normal: quem so esta longe nao espera por isso.
 */
final class Pace {
    /** Minimo de chunks em viagem, e quantos ciclos de atraso a mais se aceitam. */
    static final int LEAST = 16, LATE = 4, MOST = 400;
    /** Por ciclo, enquanto o outro lado nao respondeu nenhuma vez. */
    private static final int BLIND = 8;

    private record Lot(long stamp, long tick, int n) {}

    private final ArrayDeque<Lot> out = new ArrayDeque<>();
    private int away, window = LEAST;
    private long trip = Long.MAX_VALUE;

    /** Quantos chunks ainda cabem neste ciclo. */
    int room() { return trip == Long.MAX_VALUE ? BLIND : Math.max(0, window - away); }

    /** Falta medir a ida e volta sem terreno no caminho. */
    boolean fresh() { return trip == Long.MAX_VALUE && out.isEmpty(); }

    void sent(long stamp, long tick, int n) {
        out.add(new Lot(stamp, tick, n));
        away += n;
    }

    void answered(long stamp, long tick) {
        for (Lot l; (l = out.peek()) != null && l.stamp - stamp <= 0; ) {
            out.poll();
            away -= l.n;
            long took = tick - l.tick;
            trip = Math.min(trip, took);
            window = took - trip <= LATE ? Math.min(MOST, window + 2 * l.n) : Math.max(LEAST, window / 2);
        }
    }
}
