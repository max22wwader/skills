package br.vortex.client.render;

import br.vortex.world.Blocks;
import br.vortex.world.Chunk;

/**
 * Por onde se ve atraves de uma secao: quais lados se comunicam por celulas que nao sao cubos opacos.
 * Quem desenha usa isto para pular o que esta fechado por rocha, sem mudar a imagem.
 */
public final class Hollow {
    public static final int ALL = (1 << 15) - 1;
    private final boolean[] shut = new boolean[4096];
    private final int[] stack = new int[4096];

    /** Bit do par de lados; lados: leste, oeste, cima, baixo, sul, norte. */
    public static int pair(int a, int b) {
        int lo = Math.min(a, b), hi = Math.max(a, b);
        return 1 << hi * (hi - 1) / 2 + lo;
    }

    public int of(Chunk c, int s) {
        short[] b = c.blocks;
        int from = s << 12, n = 0;
        if (from >= b.length) return ALL;
        for (int i = 0; i < 4096; i++) if (shut[i] = Blocks.of(b[from + i] & 0xffff).opaque) n++;
        // com menos de uma parede inteira quase nada se fecha: nao vale a conta
        if (n < 256) return ALL;
        int out = 0;
        for (int i = 0; i < 4096 && out != ALL; i++) {
            if (shut[i]) continue;
            int faces = 0, top = 0;
            stack[top++] = i;
            shut[i] = true;
            while (top > 0) {
                int k = stack[--top], x = k & 15, z = k >> 4 & 15, y = k >> 8;
                if (x == 15) faces |= 1; else top = go(k + 1, top);
                if (x == 0) faces |= 2; else top = go(k - 1, top);
                if (y == 15) faces |= 4; else top = go(k + 256, top);
                if (y == 0) faces |= 8; else top = go(k - 256, top);
                if (z == 15) faces |= 16; else top = go(k + 16, top);
                if (z == 0) faces |= 32; else top = go(k - 16, top);
            }
            for (int p = 1; p < 6; p++) for (int q = 0; q < p; q++) if ((faces >> p & faces >> q & 1) != 0) out |= pair(p, q);
        }
        return out;
    }

    private int go(int k, int top) {
        if (!shut[k]) {
            shut[k] = true;
            stack[top++] = k;
        }
        return top;
    }
}
