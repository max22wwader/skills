package br.vortex.web.emu.java.util;

/**
 * Substitui java.util.SplittableRandom no navegador, com a mesma sequencia: a semente precisa dar o mesmo
 * mundo nos dois lados. Algoritmo SplitMix64.
 */
public final class TSplittableRandom {
    private final long gamma;
    private long seed;

    public TSplittableRandom(long seed) { this(seed, 0x9e3779b97f4a7c15L); }

    private TSplittableRandom(long seed, long gamma) {
        this.seed = seed;
        this.gamma = gamma;
    }

    private long next() { return seed += gamma; }

    public TSplittableRandom split() {
        long s = nextLong(), z = next();
        z = (z ^ z >>> 33) * 0xff51afd7ed558ccdL;
        z = (z ^ z >>> 33) * 0xc4ceb9fe1a85ec53L;
        z = z ^ z >>> 33 | 1;
        return new TSplittableRandom(s, Long.bitCount(z ^ z >>> 1) < 24 ? z ^ 0xaaaaaaaaaaaaaaaaL : z);
    }

    public long nextLong() {
        long z = next();
        z = (z ^ z >>> 30) * 0xbf58476d1ce4e5b9L;
        z = (z ^ z >>> 27) * 0x94d049bb133111ebL;
        return z ^ z >>> 31;
    }

    public int nextInt() {
        long z = next();
        z = (z ^ z >>> 33) * 0x62a9d9ed799705f5L;
        return (int) ((z ^ z >>> 28) * 0xcb24d0a5c88c35b3L >>> 32);
    }

    public int nextInt(int bound) {
        if (bound <= 0) throw new IllegalArgumentException("limite invalido");
        int r = nextInt(), m = bound - 1;
        if ((bound & m) == 0) return r & m;
        for (int u = r >>> 1; u + m - (r = u % bound) < 0; u = nextInt() >>> 1) { }
        return r;
    }

    public int nextInt(int lo, int hi) { return lo + nextInt(hi - lo); }
    public double nextDouble() { return (nextLong() >>> 11) * 0x1.0p-53; }
    public float nextFloat() { return (nextInt() >>> 8) * 0x1.0p-24f; }
    public boolean nextBoolean() { return nextInt() < 0; }
}
