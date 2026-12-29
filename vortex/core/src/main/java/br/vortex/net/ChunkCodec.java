package br.vortex.net;

import br.vortex.world.Chunk;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.zip.DataFormatException;
import java.util.zip.Deflater;
import java.util.zip.Inflater;

/** Compacta blocos e biomas de um chunk para a rede. A luz e recalculada no cliente. */
public final class ChunkCodec {
    private ChunkCodec() {}

    private static final int RAW = Chunk.SIZE * 2 + 256;

    public static byte[] encode(Chunk c) {
        byte[] raw = new byte[RAW];
        for (int i = 0; i < Chunk.SIZE; i++) {
            raw[i] = (byte) c.blocks[i];
            raw[Chunk.SIZE + i] = (byte) (c.blocks[i] >> 8);
        }
        System.arraycopy(c.biomes, 0, raw, Chunk.SIZE * 2, 256);
        Deflater d = new Deflater(Deflater.BEST_SPEED);
        try {
            d.setInput(raw);
            d.finish();
            ByteArrayOutputStream o = new ByteArrayOutputStream(8192);
            byte[] b = new byte[8192];
            while (!d.finished()) o.write(b, 0, d.deflate(b));
            return o.toByteArray();
        } finally {
            d.end();
        }
    }

    public static Chunk decode(int cx, int cz, byte[] data) throws IOException {
        byte[] raw = new byte[RAW];
        Inflater f = new Inflater();
        try {
            f.setInput(data);
            int n = 0;
            while (n < RAW) {
                int k = f.inflate(raw, n, RAW - n);
                if (k == 0) throw new IOException("chunk truncado");
                n += k;
            }
        } catch (DataFormatException e) {
            throw new IOException("chunk ilegivel", e);
        } finally {
            f.end();
        }
        Chunk c = new Chunk(cx, cz);
        for (int i = 0; i < Chunk.SIZE; i++) c.blocks[i] = (short) (raw[i] & 0xff | raw[Chunk.SIZE + i] << 8);
        System.arraycopy(raw, Chunk.SIZE * 2, c.biomes, 0, 256);
        return c;
    }
}
