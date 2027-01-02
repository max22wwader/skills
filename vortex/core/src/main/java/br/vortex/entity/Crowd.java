package br.vortex.entity;

import br.vortex.util.MathX;
import java.util.List;

/**
 * Quem esta por perto, sem percorrer o mundo inteiro. Vale durante o tick das entidades: refeito no comeco dele e
 * corrigido depois que cada uma anda. A resposta sai na ordem da lista de entidades, entao quem escolhe
 * "o primeiro que servir" escolhe o mesmo que escolheria percorrendo a lista.
 */
public final class Crowd {
    /** Lado da casa em blocos (potencia de 2) e folga para quem foi empurrado fora da propria vez. */
    private static final int SIDE = 3, SLACK = 2, SLOTS = 1024;
    private final Entity[] heads = new Entity[SLOTS];
    /** Resultado da ultima busca; a proxima busca o sobrescreve. */
    public Entity[] found = new Entity[64];
    /** Entidades visitadas pelas buscas; medida de trabalho para os testes. */
    public long visits;
    private List<Entity> all = List.of();
    private boolean live;

    public void begin(List<Entity> l) {
        java.util.Arrays.fill(heads, null);
        all = l;
        live = true;
        for (int i = 0; i < l.size(); i++) {
            Entity e = l.get(i);
            e.order = i;
            link(e);
        }
    }

    /** Fora do tick as posicoes mudam sem aviso: a busca volta a olhar todos. */
    public void end() {
        live = false;
        java.util.Arrays.fill(heads, null);
        java.util.Arrays.fill(found, null);
    }

    public void moved(Entity e) {
        if (cell(e.x) == e.cellX && cell(e.z) == e.cellZ) return;
        if (e.prev != null) e.prev.next = e.next;
        else heads[slot(e.cellX, e.cellZ)] = e.next;
        if (e.next != null) e.next.prev = e.prev;
        link(e);
    }

    private void link(Entity e) {
        e.cellX = cell(e.x);
        e.cellZ = cell(e.z);
        int s = slot(e.cellX, e.cellZ);
        e.prev = null;
        e.next = heads[s];
        if (e.next != null) e.next.prev = e;
        heads[s] = e;
    }

    private static int cell(double v) { return MathX.floor(v) >> SIDE; }
    private static int slot(int x, int z) { return (x * 31 + z) & SLOTS - 1; }

    /** Todos a ate r de (x,z) na horizontal, e alguns a mais: quem chama confere a distancia. Devolve quantos ha em found. */
    public int around(double x, double z, double r) {
        int n = 0;
        if (!live) {
            if (found.length < all.size()) found = new Entity[all.size() * 2];
            for (int i = 0; i < all.size(); i++) found[n++] = all.get(i);
            visits += n;
            return n;
        }
        int x0 = cell(x - r - SLACK), x1 = cell(x + r + SLACK), z0 = cell(z - r - SLACK), z1 = cell(z + r + SLACK);
        for (int cx = x0; cx <= x1; cx++)
            for (int cz = z0; cz <= z1; cz++)
                for (Entity e = heads[slot(cx, cz)]; e != null; e = e.next) {
                    visits++;
                    if (e.cellX != cx || e.cellZ != cz) continue;
                    if (n == found.length) found = java.util.Arrays.copyOf(found, n * 2);
                    int i = n++;
                    for (; i > 0 && found[i - 1].order > e.order; i--) found[i] = found[i - 1];
                    found[i] = e;
                }
        return n;
    }
}
