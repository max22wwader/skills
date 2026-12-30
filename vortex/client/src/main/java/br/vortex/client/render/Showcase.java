package br.vortex.client.render;

import br.vortex.client.engine.Gpu;
import br.vortex.client.engine.Target;
import br.vortex.client.world.ClientEntity;
import br.vortex.rpg.Look;
import java.util.LinkedHashMap;
import java.util.Map;

/** Vitrine do programa: o boneco grande e as miniaturas das opcoes, em texturas que a interface mostra. */
public final class Showcase implements AutoCloseable {
    private static final int CW = 96, CH = 112, COLS = 10, ROWS = 9;
    private final Scene scene;
    private Target big, sheet;
    private final Map<String, Integer> cells = new LinkedHashMap<>(128, .75f, true);
    private int budget;

    public Showcase(Scene s) { scene = s; }

    /** Uma vez por quadro: poucas miniaturas novas de cada vez, para nao travar. */
    public void begin() { budget = 3; }

    /** Desenha o boneco no dobro do tamanho pedido em pixels e devolve a textura. */
    public int doll(Look l, ClientEntity self, int kit, double turn, double zoom, double focus, double time, int w, int h, int screenW, int screenH) {
        int tw = Math.clamp(w * 2L, 16, 2048), th = Math.clamp(h * 2L, 16, 2048);
        if (big == null || big.w != tw || big.h != th) {
            if (big != null) big.delete();
            big = new Target(tw, th, true, true, false);
        }
        big.bind();
        Gpu.cell(0, 0, tw, th);
        scene.renderer.portrait(scene.figure.doll(l, self, kit, turn, zoom, focus, time), (double) tw / th);
        Gpu.screen(screenW, screenH);
        return big.color;
    }

    public int sheet() { return sheet == null ? 0 : sheet.color; }

    /** Cantos u0, v0, u1, v1 da miniatura na folha, ou null enquanto ela nao foi desenhada. */
    public float[] thumb(Look l, Look.Slot s, int option, int screenW, int screenH) {
        String k = s.name() + option + l.code();
        Integer c = cells.get(k);
        if (c == null) {
            if (budget-- <= 0) return null;
            if (sheet == null) sheet = new Target(CW * COLS * 2, CH * ROWS * 2, true, true, false);
            if (cells.size() < COLS * ROWS) c = cells.size();
            else {
                var old = cells.entrySet().iterator();
                c = old.next().getValue();
                old.remove();
            }
            cells.put(k, c);
            double[] q = Figure.aim(s, option);
            sheet.bind();
            Gpu.cell(c % COLS * CW * 2, c / COLS * CH * 2, CW * 2, CH * 2);
            scene.renderer.portrait(scene.figure.doll(l, null, Figure.NADA, q[0], q[1], q[2], 0), (double) CW / CH);
            Gpu.screen(screenW, screenH);
        }
        float x = c % COLS / (float) COLS, y = c / COLS / (float) ROWS;
        return new float[]{x, y + 1f / ROWS, x + 1f / COLS, y};
    }

    @Override
    public void close() {
        if (big != null) big.delete();
        if (sheet != null) sheet.delete();
        big = sheet = null;
        cells.clear();
    }
}
