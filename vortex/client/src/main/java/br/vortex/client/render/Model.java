package br.vortex.client.render;

import br.vortex.client.engine.Mat4;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Modelo de caixas articuladas, de frente para +Z, em blocos. */
final class Model {
    static final class Part {
        final String name;
        final Part parent;
        final float px, py, pz;
        final List<Box> boxes = new ArrayList<>();
        /** Pose do quadro atual, em graus, e deslocamento. */
        float rx, ry, rz, dx, dy, dz;
        final Mat4 m = new Mat4();
        boolean hidden;

        Part(String n, Part parent, double x, double y, double z) {
            name = n;
            this.parent = parent;
            px = (float) x;
            py = (float) y;
            pz = (float) z;
        }

        boolean gone() { return hidden || parent != null && parent.gone(); }
    }

    record Box(float x0, float y0, float z0, float x1, float y1, float z1, int layer, int color, boolean glow) {}

    final Map<String, Part> parts = new LinkedHashMap<>();
    private final Textures tex;
    private final int hot;
    private Part cur;
    private int layer, color = 0xffffff;
    private boolean glow;
    /** Apaga as partes luminosas (criatura disfarcada). */
    boolean muted;

    Model(Textures t) {
        tex = t;
        hot = t.get("s_brasa");
        skin("s_liso", 0xffffff);
    }

    Model part(String name, double x, double y, double z) { return part(name, null, x, y, z); }

    Model part(String name, String parent, double x, double y, double z) {
        cur = new Part(name, parent == null ? null : parts.get(parent), x, y, z);
        parts.put(name, cur);
        return this;
    }

    Model on(String name) {
        cur = parts.get(name);
        return this;
    }

    Model skin(String s, int c) {
        layer = tex.get(s);
        color = c;
        glow = false;
        return this;
    }

    Model glow(int c) {
        layer = tex.get("s_liso");
        color = c;
        glow = true;
        return this;
    }

    /** Caixa pelo centro e tamanho, relativa ao pivo da parte. */
    Model box(double cx, double cy, double cz, double w, double h, double d) {
        cur.boxes.add(new Box((float) (cx - w / 2), (float) (cy - h / 2), (float) (cz - d / 2), (float) (cx + w / 2), (float) (cy + h / 2), (float) (cz + d / 2), layer, color, glow));
        return this;
    }

    /** Duas caixas espelhadas em X. */
    Model pair(double cx, double cy, double cz, double w, double h, double d) { return box(cx, cy, cz, w, h, d).box(-cx, cy, cz, w, h, d); }

    /** Pose rapida; ignora partes que o modelo nao tem. */
    void rot(String name, double x, double y, double z) {
        Part p = parts.get(name);
        if (p == null) return;
        p.rx += (float) x;
        p.ry += (float) y;
        p.rz += (float) z;
    }

    void shift(String name, double x, double y, double z) {
        Part p = parts.get(name);
        if (p == null) return;
        p.dx += (float) x;
        p.dy += (float) y;
        p.dz += (float) z;
    }

    void hide(String name, boolean on) {
        Part p = parts.get(name);
        if (p != null) p.hidden = on;
    }

    void rest() {
        for (Part p : parts.values()) p.rx = p.ry = p.rz = p.dx = p.dy = p.dz = 0;
    }

    void pose(Mat4 root) {
        for (Part p : parts.values()) {
            p.m.set(p.parent == null ? root : p.parent.m).translate(p.px + p.dx, p.py + p.dy, p.pz + p.dz);
            if (p.ry != 0) p.m.rotY(p.ry);
            if (p.rx != 0) p.m.rotX(p.rx);
            if (p.rz != 0) p.m.rotZ(p.rz);
        }
    }

    /** r,g,b multiplicam a cor de cada caixa (dano, raiva, idade). */
    void draw(Batch b, int light, float r, float g, float bl, float alpha) {
        for (Part p : parts.values())
            for (Box x : p.boxes) {
                if (p.gone() || muted && x.glow) continue;
                int c = x.color;
                b.color = Batch.rgba(Math.min(255, (int) ((c >> 16) * r)) << 16 | Math.min(255, (int) ((c >> 8 & 255) * g)) << 8 | Math.min(255, (int) ((c & 255) * bl)), alpha);
                b.light = light;
                b.glow = x.glow ? Batch.GLOW : x.layer == hot ? Batch.HOT : 0;
                b.box(p.m, x.x0, x.y0, x.z0, x.x1, x.y1, x.z1, x.layer, x.layer, x.layer, false);
            }
        b.glow = 0;
    }
}
