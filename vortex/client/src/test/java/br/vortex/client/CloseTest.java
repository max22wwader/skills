package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.input.Action;
import br.vortex.client.ui.MapScreen;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;

/** Item 102: fechar a janela com o nome de um marco ainda sendo escrito. */
class CloseTest extends Stage {
    @Override
    @AfterAll
    void end() { if (w != null) w.close(); }

    @Test
    void t102_fecharAJanelaGuardaOMarco() throws Exception {
        g.open(new MapScreen());
        frames(3);
        float s = g.ui.scale;
        script.then(i -> {
            i.mouseX = g.ui.w / 2 * s;
            i.mouseY = g.ui.h / 2 * s;
        }).tap(Action.Code.mouse(1));
        frames(4);
        assertNotNull(((MapScreen) g.screen).editing(), "marco em edicao");
        script.then(i -> i.typed.append("Tapera"));
        frames(3);
        g.shutdown();
        boolean kept = false;
        try (var l = Files.walk(home)) {
            for (Path f : l.filter(Files::isRegularFile).filter(q -> q.toString().contains("mapa-")).toList()) kept |= new String(Files.readAllBytes(f), java.nio.charset.StandardCharsets.UTF_8).contains("Tapera");
        }
        assertTrue(kept, "nome do marco no disco");
    }
}
