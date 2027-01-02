package br.vortex.client.engine;

import java.util.Arrays;

/** Vetor de inteiros que cresce; vertices sao escritos aqui antes de ir para a GPU. */
public final class IntList {
    public int[] a;
    public int n;

    public IntList(int cap) { a = new int[cap]; }

    public void need(int k) { if (n + k > a.length) a = Arrays.copyOf(a, Math.max(a.length * 2, n + k)); }
    public void i(int v) { a[n++] = v; }
    public void f(float v) { a[n++] = Float.floatToRawIntBits(v); }
    public void clear() { n = 0; }
    public int[] copy() { return Arrays.copyOf(a, n); }
}
