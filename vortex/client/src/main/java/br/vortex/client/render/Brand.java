package br.vortex.client.render;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.zip.CRC32;
import java.util.zip.DeflaterOutputStream;

/** Marca do jogo: o redemoinho de tres bracos. Serve a janela e, pelo main, ao instalador. */
public final class Brand {
    private Brand() {}

    private static final int[] ARMS = {0x5fe0b0, 0xf2b84a, 0x9a6af0};

    /** ARGB, linha a linha, com bordas suavizadas por 4x4 amostras. */
    public static int[] icon(int size) {
        int[] o = new int[size * size];
        for (int i = 0; i < o.length; i++) {
            double r = 0, g = 0, b = 0, a = 0;
            for (int k = 0; k < 16; k++) {
                int c = at(((i % size) + (k % 4 + .5) / 4) / size * 2 - 1, ((i / size) + (k / 4 + .5) / 4) / size * 2 - 1);
                double q = (c >>> 24) / 255.0;
                a += q;
                r += (c >> 16 & 255) * q;
                g += (c >> 8 & 255) * q;
                b += (c & 255) * q;
            }
            if (a > 0) o[i] = (int) Math.round(a / 16 * 255) << 24 | (int) Math.round(r / a) << 16 | (int) Math.round(g / a) << 8 | (int) Math.round(b / a);
        }
        return o;
    }

    private static int at(double x, double y) {
        // quadrado de cantos cortados, como as placas da interface
        double m = Math.max(Math.abs(x), Math.abs(y)), cut = Math.abs(x) + Math.abs(y);
        if (m > .96 || cut > 1.62) return 0;
        if (m > .88 || cut > 1.5) return 0xffe0a840;
        double r = Math.hypot(x, y), t = Math.atan2(y, x) - 3.1 * Math.pow(r, .7);
        if (r < .8 && r > .06) {
            double s = (t / (2 * Math.PI) % 1 + 1) % 1 * 3, f = s - Math.floor(s), w = .3 + .34 * (1 - r / .8);
            if (Math.abs(f - .5) < w * .72) return Px.shade(Px.rgb(ARMS[(int) s % 3]), .72 + .42 * (1 - Math.abs(f - .5) / w));
        }
        return Px.mix(0xff17382f, 0xff0a1613, r);
    }

    static byte[] png(int size) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(), raw = new ByteArrayOutputStream();
        try (DataOutputStream z = new DataOutputStream(new DeflaterOutputStream(raw))) {
            int[] p = icon(size);
            for (int y = 0; y < size; y++) {
                z.writeByte(0);
                for (int x = 0; x < size; x++) z.writeInt(Integer.rotateLeft(p[y * size + x], 8));
            }
        }
        out.write(new byte[]{(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10});
        chunk(out, "IHDR", ByteBuffer.allocate(13).putInt(size).putInt(size).put((byte) 8).put((byte) 6).array());
        chunk(out, "IDAT", raw.toByteArray());
        chunk(out, "IEND", new byte[0]);
        return out.toByteArray();
    }

    private static void chunk(ByteArrayOutputStream o, String type, byte[] d) throws IOException {
        byte[] t = type.getBytes(StandardCharsets.US_ASCII);
        CRC32 c = new CRC32();
        c.update(t);
        c.update(d);
        DataOutputStream q = new DataOutputStream(o);
        q.writeInt(d.length);
        q.write(t);
        q.write(d);
        q.writeInt((int) c.getValue());
    }

    /** Grava vortex.png e vortex.ico na pasta dada (tarefa icone do Gradle). */
    public static void main(String[] a) throws IOException {
        Path dir = Files.createDirectories(Path.of(a[0]));
        Files.write(dir.resolve("vortex.png"), png(256));
        int[] sizes = {16, 24, 32, 48, 64, 128, 256};
        byte[][] img = new byte[sizes.length][];
        int at = 6 + 16 * sizes.length, total = at;
        for (int i = 0; i < sizes.length; i++) total += (img[i] = png(sizes[i])).length;
        ByteBuffer b = ByteBuffer.allocate(total).order(ByteOrder.LITTLE_ENDIAN).putShort((short) 0).putShort((short) 1).putShort((short) sizes.length);
        for (int i = 0; i < sizes.length; i++) {
            b.put((byte) sizes[i]).put((byte) sizes[i]).putShort((short) 0).putShort((short) 1).putShort((short) 32).putInt(img[i].length).putInt(at);
            at += img[i].length;
        }
        for (byte[] p : img) b.put(p);
        Files.write(dir.resolve("vortex.ico"), b.array());
    }
}
