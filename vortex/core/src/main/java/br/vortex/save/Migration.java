package br.vortex.save;

import br.vortex.world.Blocks;
import br.vortex.world.Chunk;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Mundos do formato 1 tinham 128 blocos de altura e mar em 50. Ao abrir, a superficie sobe LIFT blocos
 * para o mar ficar em 64; o Braseiro so ganha espaco vazio em cima.
 */
public final class Migration {
    /** Formato atual de mundo.dat, chunks, seres e jogadores. */
    public static final int VERSION = 2;
    public static final int LIFT = 14;
    public static final String BACKUP = "antes-da-0.11.zip";

    private Migration() {}

    public static int lift(int dim) { return dim == 0 ? LIFT : 0; }

    /** Copia de seguranca inteira do mundo antigo, feita uma vez so, antes de qualquer gravacao. */
    public static void backup(Path dir) throws IOException {
        Path zip = dir.resolve(BACKUP), tmp = dir.resolve(BACKUP + ".tmp");
        if (Files.exists(zip)) return;
        List<Path> all;
        try (Stream<Path> s = Files.walk(dir)) {
            all = s.filter(f -> Files.isRegularFile(f) && !f.equals(tmp) && !f.endsWith("sessao.lock")).toList();
        }
        try (ZipOutputStream o = new ZipOutputStream(Files.newOutputStream(tmp))) {
            for (Path f : all) {
                o.putNextEntry(new ZipEntry(dir.relativize(f).toString().replace('\\', '/')));
                Files.copy(f, o);
                o.closeEntry();
            }
        }
        Files.move(tmp, zip, StandardCopyOption.ATOMIC_MOVE);
    }

    /** Sobe um ser ou jogador gravado no formato antigo. */
    public static Tag entity(Tag t, int dim) {
        int up = lift(dim);
        if (up > 0) {
            t.put("y", t.d("y", 0) + up);
            if (t.has("hy")) t.put("hy", t.d("hy", 0) + up);
        }
        return t;
    }

    public static Tag player(Tag t) {
        if (t.i("formato", 1) >= VERSION) return t;
        entity(t, t.i("dim", 0));
        int[] bed = t.ints("cama").clone();
        if (bed.length == 4) {
            bed[2] += lift(bed[0]);
            t.put("cama", bed);
        }
        return t.put("formato", VERSION);
    }

    /** Preenche o vao aberto embaixo da coluna que subiu; a rocha-raiz antiga vira basalto. */
    static void floor(Chunk c, int lift) {
        for (int i = 0; i < lift + 3 << 8; i++) {
            int y = i >> 8;
            if (y < 5) c.blocks[i] = (short) Blocks.ROCHA_RAIZ.id;
            else if (y < lift || Blocks.id(c.blocks[i]) == Blocks.ROCHA_RAIZ.id) c.blocks[i] = (short) Blocks.BASALTO.id;
        }
    }
}
