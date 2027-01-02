package br.vortex.client;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.client.ui.Menus;
import br.vortex.item.ItemStack;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Item 81 pela tela: guardar, soltar o arquivo na janela e jogar no mundo trazido. */
class CopyScreenTest extends Stage {
    @Test
    void t81_guardaSoltaEJoga() throws Exception {
        on(() -> {
            p.inv.slots[5] = ItemStack.of("moeda", 7);
            p.invDirty = true;
            return null;
        });
        until(100, () -> g.session.inv.slots[5] != null, "receber as moedas");
        g.leave();
        g.open(new Menus.Saves());
        frames(2);
        float s = g.ui.scale, bw = Math.min(430, g.ui.w - 30), h = Math.min(290, g.ui.h - 24), x = g.ui.w / 2 - bw / 2, y = g.ui.h / 2 - h / 2;
        script.click((x + 60) * s, (y + h - 46) * s);
        until(200, () -> !Copies.found(g.copies.folder()).isEmpty(), "guardar a cópia");
        until(200, () -> g.notice.startsWith("Cópia guardada"), "avisar onde ficou");
        Path z = Copies.found(g.copies.folder()).get(0);
        script.then(i -> i.files.add(z));
        until(200, () -> g.worlds.list().size() == 2, "trazer a cópia");
        until(200, () -> g.notice.equals("Mundo trazido da cópia"), "avisar que trouxe");
        // a do navegador: o personagem vem com a chave de la e precisa deixar o dono daqui entrar
        Path web = home.resolve("navegador.zip");
        try (var in = CopyScreenTest.class.getResourceAsStream("/copia-navegador.zip")) {
            Files.copy(in, web);
        }
        script.then(i -> i.files.add(web));
        until(200, () -> g.worlds.list().size() == 3, "trazer a cópia do navegador");
        until(200, () -> g.screen instanceof Menus.Saves v && v.idle(), "terminar");
        g.notice("");
        Path bad = Files.writeString(home.resolve("ruim.zip"), "nada");
        script.then(i -> i.files.add(bad));
        until(200, () -> g.screen instanceof Menus.Problem, "recusar arquivo ruim");
        assertEquals(3, g.worlds.list().size());
        for (var e : List.copyOf(g.worlds.list())) {
            g.play(e.dir());
            until(900, () -> g.session != null && g.session.spawned && g.screen == null, "entrar no mundo trazido");
            int want = e.config().name.equals("Quintal") ? 12 : 7;
            until(200, () -> java.util.Arrays.stream(g.session.inv.slots).anyMatch(q -> q != null && q.item().key.equals("moeda") && q.count() == want), "ter o que carregava em " + e.config().name);
            g.leave();
        }
    }
}
