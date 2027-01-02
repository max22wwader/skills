package br.vortex.net;

import br.vortex.world.Chunk;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.zip.DataFormatException;
import java.util.zip.Deflater;
import java.util.zip.Inflater;

/** Compacta blocos e biomas de um chunk para a rede; o primeiro byte diz quantas faixas de 16 blocos vem. A luz e recalculada no cliente. */
public final class ChunkCodec {
    private ChunkCodec() {}

    public static byte[] encode(Chunk c) {
        short[] blocks = c.blocks;
        int size = (Math.max(0, c.highest()) >> 4) + 1 << 12;
        byte[] raw = new byte[size * 2 + 256];
        for (int i = 0; i < size; i++) {
            raw[i] = (byte) blocks[i];
            raw[size + i] = (byte) (blocks[i] >> 8);
        }
        System.arraycopy(c.biomes, 0, raw, size * 2, 256);
        Deflater d = new Deflater(Deflater.BEST_SPEED);
        try {
            d.setInput(raw);
            d.finish();
            ByteArrayOutputStream o = new ByteArrayOutputStream(8192);
            o.write(size >> 12);
            byte[] b = new byte[8192];
            while (!d.finished()) o.write(b, 0, d.deflate(b));
            return o.toByteArray();
        } finally {
            d.end();
        }
    }

    public static Chunk decode(int cx, int cz, byte[] data) throws IOException {
        int bands = data.length == 0 ? 0 : data[0];
        if (bands < 1 || bands > Chunk.SECTIONS) throw new IOException("altura de chunk invalida");
        int size = bands << 12, total = size * 2 + 256;
        byte[] raw = new byte[total];
        Inflater f = new Inflater();
        try {
            f.setInput(data, 1, data.length - 1);
            int n = 0;
            while (n < total) {
                int k = f.inflate(raw, n, total - n);
                if (k == 0) throw new IOException("chunk truncado");
                n += k;
            }
        } catch (DataFormatException e) {
            throw new IOException("chunk ilegivel", e);
        } finally {
            f.end();
        }
        Chunk c = new Chunk(cx, cz, new short[size], new byte[256]);
        for (int i = 0; i < size; i++) c.blocks[i] = (short) (raw[i] & 0xff | raw[size + i] << 8);
        System.arraycopy(raw, size * 2, c.biomes, 0, 256);
        return c;
    }
}
