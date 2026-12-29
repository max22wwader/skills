package br.vortex.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import br.vortex.gen.Generator;
import br.vortex.net.ChunkCodec;
import br.vortex.util.Hash;
import br.vortex.world.Chunk;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Compara, chunk por chunk, o mundo do Java com o do JavaScript gerado, rodando no Node. */
class ParityTest {
    private static final String SCRIPT = """
            const fs = require('fs'), V = {};
            new Function('exports', fs.readFileSync(process.argv[2], 'utf8'))(V);
            const cx = +process.argv[3], cz = +process.argv[4];
            V.openWorkshop('SEMENTE');
            let out = '';
            for (let x = cx; x < cx + 3; x++) for (let z = cz; z < cz + 3; z++) {
              V.produce(x, z, null);
              const b = V.blocks(x, z);
              let h = 0;
              for (let i = 0; i < b.length; i++) h = Math.imul(h, 31) + b[i] | 0;
              const e = V.encode(x, z);
              V.drop(x, z);
              V.produce(x, z, e);
              const c = V.blocks(x, z);
              let same = b.length === c.length;
              for (let i = 0; same && i < b.length; i++) same = b[i] === c[i];
              out += h + (same ? ' ' : '! ');
            }
            console.log(out.trim());
            """;

    @ParameterizedTest
    @CsvSource({"42,0,0", "42,-4,-3", "42,-160,-369", "7,100,-50", "floresta,12,9", "0,-1,-1", "vortex,3000,3000", "-15,-77,40", "ação,5,5", "99999999999,-900,1200", "42,60000,-60000"})
    void t47_mesmosBlocosQueOJava(String seed, int cx, int cz) throws Exception {
        Path f = Files.createTempFile("paridade", ".js");
        try {
            // a semente vai no arquivo: argumentos perdem acentos em alguns sistemas
            Files.writeString(f, SCRIPT.replace("SEMENTE", seed), StandardCharsets.UTF_8);
            Process p;
            try {
                p = new ProcessBuilder("node", f.toString(), System.getProperty("nucleo"), "" + cx, "" + cz).redirectErrorStream(true).start();
            } catch (java.io.IOException e) {
                Assumptions.abort("Node ausente: " + e.getMessage());
                return;
            }
            String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            assertTrue(p.waitFor(60, TimeUnit.SECONDS));
            Generator g = Generator.of(0, Hash.seedFromText(seed));
            StringBuilder s = new StringBuilder();
            for (int x = cx; x < cx + 3; x++)
                for (int z = cz; z < cz + 3; z++) {
                    Chunk c = g.generate(x, z).chunk();
                    int h = 0;
                    for (short b : ChunkCodec.decode(x, z, ChunkCodec.encode(c)).blocks) h = h * 31 + b;
                    s.append(h).append(' ');
                }
            assertEquals(s.toString().trim(), out);
        } finally {
            Files.delete(f);
        }
    }
}
