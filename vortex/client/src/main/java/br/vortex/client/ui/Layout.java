package br.vortex.client.ui;

import java.util.EnumMap;
import java.util.Properties;

/** Onde cada parte da tela de jogo fica: canto de referencia, deslocamento, tamanho e se aparece. */
public final class Layout {
    public enum Part {
        BARRA("Barra de itens", .5f, 1, true), ESTADO("Vida, fome, sede e nível", .5f, 1, true), BUSSOLA("Bússola e posição", .5f, 0, true), MINIMAPA("Minimapa", 1, 0, true),
        MISSAO("Missão", 0, 0, true), EFEITOS("Efeitos ativos", 1, 0, true), CONVERSA("Conversa", 0, 1, true), AVISOS("Avisos", 1, 0, true), CHEFE("Vida do chefe", .5f, 0, true),
        EQUIPAMENTO("Armadura e desgaste", 0, .5f, false), MARCOS("Marcos no mundo", .5f, .5f, true);

        public final String nome;
        /** Referencia de fabrica, em fracao da tela. */
        public final float ax, ay;
        final boolean on;

        Part(String nome, float ax, float ay, boolean on) {
            this.nome = nome;
            this.ax = ax;
            this.ay = ay;
            this.on = on;
        }
    }

    public static final class Place {
        public boolean on;
        public float ax, ay, dx, dy, k = 1;
        /** Area ocupada no ultimo quadro, ja no lugar final; largura 0 = nao apareceu. */
        public float x, y, w, h;
    }

    private final EnumMap<Part, Place> all = new EnumMap<>(Part.class);

    public Layout() { for (Part p : Part.values()) reset(p); }

    public Place of(Part p) { return all.get(p); }
    public boolean on(Part p) { return of(p).on; }

    public void reset(Part p) {
        Place q = all.computeIfAbsent(p, k -> new Place());
        q.on = p.on;
        q.ax = p.ax;
        q.ay = p.ay;
        q.dx = q.dy = 0;
        q.k = 1;
    }

    /** Move a parte e troca a referencia pelo terco da tela em que ela ficou, para acompanhar outros tamanhos de janela. */
    public void move(Part p, float dx, float dy, float w, float h) {
        Place q = of(p);
        dx = Math.clamp(q.x + dx, 0, Math.max(0, w - q.w)) - q.x;
        dy = Math.clamp(q.y + dy, 0, Math.max(0, h - q.h)) - q.y;
        q.x += dx;
        q.y += dy;
        float nx = third(q.x + q.w / 2, w), ny = third(q.y + q.h / 2, h);
        q.dx += dx + (q.ax - nx) * w;
        q.dy += dy + (q.ay - ny) * h;
        q.ax = nx;
        q.ay = ny;
    }

    private static float third(float v, float all) { return v < all / 3 ? 0 : v > all * 2 / 3 ? 1 : .5f; }

    /** Muda o tamanho mantendo o centro. */
    public void size(Part p, float k, float w, float h) {
        Place q = of(p);
        k = Math.clamp(Math.round(k * 20) / 20f, .5f, 2f);
        if (k == q.k) return;
        float r = k / q.k, cx = q.x + q.w / 2, cy = q.y + q.h / 2, x0 = q.ax * w + q.dx, y0 = q.ay * h + q.dy;
        // o ponto de referencia fica parado na transformacao; compensa para o centro nao andar
        q.dx += (cx - x0) * (1 - r);
        q.dy += (cy - y0) * (1 - r);
        q.w *= r;
        q.h *= r;
        q.x = cx - q.w / 2;
        q.y = cy - q.h / 2;
        q.k = k;
        move(p, 0, 0, w, h);
    }

    public void load(Properties o) {
        for (Part p : Part.values()) {
            String s = o.getProperty("tela." + p.name());
            if (s == null) continue;
            try {
                String[] v = s.trim().split(";");
                float[] f = new float[5];
                for (int i = 0; i < 5; i++) {
                    f[i] = Float.parseFloat(v[i + 1]);
                    if (!Float.isFinite(f[i])) throw new NumberFormatException();
                }
                Place q = of(p);
                q.on = Boolean.parseBoolean(v[0]);
                q.ax = Math.clamp(f[0], 0, 1);
                q.ay = Math.clamp(f[1], 0, 1);
                q.dx = Math.clamp(f[2], -4000, 4000);
                q.dy = Math.clamp(f[3], -4000, 4000);
                q.k = Math.clamp(f[4], .5f, 2f);
            } catch (NumberFormatException | ArrayIndexOutOfBoundsException e) {
                reset(p);
            }
        }
    }

    public void save(Properties o) { all.forEach((p, q) -> o.setProperty("tela." + p.name(), q.on + ";" + q.ax + ";" + q.ay + ";" + q.dx + ";" + q.dy + ";" + q.k)); }
}
