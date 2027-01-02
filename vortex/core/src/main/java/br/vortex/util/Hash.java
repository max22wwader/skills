package br.vortex.util;

import java.util.SplittableRandom;

/** Espalhamento deterministico: mesma semente e coordenadas geram sempre o mesmo valor. */
public final class Hash {
    private Hash() {}

    public static long mix(long z) {
        z = (z ^ (z >>> 30)) * 0xbf58476d1ce4e5b9L;
        z = (z ^ (z >>> 27)) * 0x94d049bb133111ebL;
        return z ^ (z >>> 31);
    }

    public static long of(long seed, int a, int b, int salt) {
        return mix(mix(mix(seed + salt * 0x9E3779B97F4A7C15L) + a * 0x632BE59BD9B4E019L) + b * 0xD1342543DE82EF95L);
    }

    public static SplittableRandom rng(long seed, int a, int b, int salt) {
        return new SplittableRandom(of(seed, a, b, salt));
    }

    /** Valor em [0,1). */
    public static float unit(long seed, int a, int b, int salt) {
        return (of(seed, a, b, salt) >>> 40) / (float) (1 << 24);
    }

    /** Converte o texto digitado pelo jogador em semente numerica. */
    public static long seedFromText(String s) {
        if (s == null || s.isBlank()) return mix(System.nanoTime());
        try {
            return Long.parseLong(s.trim());
        } catch (NumberFormatException e) {
            long h = 1125899906842597L;
            for (char c : s.trim().toCharArray()) h = 31 * h + c;
            return mix(h);
        }
    }
}
