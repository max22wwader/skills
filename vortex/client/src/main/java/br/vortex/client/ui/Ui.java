package br.vortex.client.ui;

import br.vortex.client.audio.Sounds;
import br.vortex.client.engine.Gpu;
import br.vortex.client.engine.IntList;
import br.vortex.client.engine.Mesh;
import br.vortex.client.engine.Shader;
import br.vortex.client.input.Action;
import br.vortex.client.input.Input;
import br.vortex.client.render.Textures;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.world.Shape;
import java.util.ArrayList;
import java.util.List;
import org.lwjgl.glfw.GLFW;

/** Interface de modo imediato com identidade de xilogravura: verde-noite, ipe e barro, cantos cortados. */
public final class Ui {
    public static final int NOITE = 0xff10211c, MATA = 0xff1c3a30, FOLHA = 0xff2f6b54, IPE = 0xfff2c14e, BARRO = 0xffc2553a, PAPEL = 0xfff4ead2, CINZA = 0xffa9b8a8, PRETO = 0xff0a1210, CEU = 0xff6fc7d6;

    private final Shader shader = new Shader("gui", "gui");
    private final Mesh mesh = new Mesh(Mesh.Format.TELA, true);
    private final IntList l = new IntList(1 << 15);
    private final Font.Atlas atlas = new Font.Atlas();
    private final Font body = new Font(atlas, 0, "ChakraPetch-SemiBold.ttf"), title = new Font(atlas, 1, "Bungee-Regular.ttf");
    private final Textures tex;
    private final int texArray;
    public final Input in;
    public Sounds sounds = Sounds.SILENCE;
    /** Medidas virtuais da tela e pixels por unidade. */
    public float w, h, scale = 2;
    private int pw, ph;
    public float mx, my;
    public double time;
    public boolean clicked, rightClicked, down;

    private record Rect(float x, float y, float w, float h) {}

    private List<Rect> focus = new ArrayList<>(), lastFocus = new ArrayList<>();
    private String active = "", editing = "";
    private int caret;
    private double navWait;
    private final List<String> tip = new ArrayList<>();
    private float[] clip;
    /** Transformacao em uso: referencia de origem e destino, e tamanho. */
    private float fromX, fromY, toX, toY, mk = 1;
    private float[] bounds;
    private int chartTex;
    /** A camada de cima recebe os cliques; a de baixo so desenha. */
    public boolean enabled = true;

    public Ui(Textures t, int array, Input in) {
        tex = t;
        texArray = array;
        this.in = in;
    }

    public static float autoScale(int w, int h) { return Math.max(1, (float) Math.floor(Math.min(w / 640f, h / 360f) * 4) / 4); }

    public void begin(int pw, int ph, int setting, double dt, boolean pointer) {
        this.pw = pw;
        this.ph = ph;
        if (atlas.full) atlas.reset();
        float auto = autoScale(pw, ph);
        scale = setting == 0 ? auto : Math.min(auto, .75f + setting * .5f);
        w = pw / scale;
        h = ph / scale;
        time += dt;
        l.clear();
        tip.clear();
        List<Rect> k = lastFocus;
        lastFocus = focus;
        focus = k;
        focus.clear();
        enabled = true;
        if (pointer) navigate(dt);
        mx = (float) in.mouseX / scale;
        my = (float) in.mouseY / scale;
        boolean pad = in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_A));
        clicked = pointer && (in.codeHit(Action.Code.mouse(0)) || pad);
        rightClicked = pointer && (in.codeHit(Action.Code.mouse(1)) || in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_X)));
        down = pointer && (in.code(Action.Code.mouse(0)) || in.code(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_A)));
        if (!down) active = "";
    }

    /** Controle: direcional e analogico saltam entre elementos; o analogico direito move livremente. */
    private void navigate(double dt) {
        double[] s = in.stick(0), r = in.stick(1);
        if (Math.hypot(r[0], r[1]) > 0) in.warp(clamp(in.mouseX + r[0] * 900 * dt * scale / 2, 0, pw), clamp(in.mouseY + r[1] * 900 * dt * scale / 2, 0, ph));
        boolean keys = editing.isEmpty();
        int dx = (in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_DPAD_RIGHT)) || keys && in.codeHit(GLFW.GLFW_KEY_RIGHT) ? 1 : 0) - (in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_DPAD_LEFT)) || keys && in.codeHit(GLFW.GLFW_KEY_LEFT) ? 1 : 0);
        int dy = (in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_DPAD_DOWN)) || in.codeHit(GLFW.GLFW_KEY_DOWN) ? 1 : 0) - (in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_DPAD_UP)) || in.codeHit(GLFW.GLFW_KEY_UP) ? 1 : 0);
        navWait -= dt;
        if (Math.hypot(s[0], s[1]) > .55) {
            if (navWait <= 0) {
                if (Math.abs(s[0]) > Math.abs(s[1])) dx = s[0] > 0 ? 1 : -1;
                else dy = s[1] > 0 ? 1 : -1;
                navWait = .19;
            }
        } else navWait = 0;
        if (dx == 0 && dy == 0 || lastFocus.isEmpty()) return;
        double cx = in.mouseX / scale, cy = in.mouseY / scale, best = 1e9;
        Rect to = null;
        for (Rect q : lastFocus) {
            double ex = q.x + q.w / 2 - cx, ey = q.y + q.h / 2 - cy, along = ex * dx + ey * dy, across = Math.abs(ex * dy) + Math.abs(ey * dx);
            if (cx >= q.x && cx < q.x + q.w && cy >= q.y && cy < q.y + q.h || along < 3) continue;
            double score = along + across * 2.4;
            if (score < best) {
                best = score;
                to = q;
            }
        }
        if (to != null) {
            in.warp((to.x + to.w / 2) * scale, (to.y + to.h / 2) * scale);
            sounds.ui("passa");
        }
    }

    private static double clamp(double v, double a, double b) { return Math.max(a, Math.min(b, v)); }

    // ---- desenho

    private void v(float x, float y, float u, float t, float layer, int argb) {
        x = (x - fromX) * mk + toX;
        y = (y - fromY) * mk + toY;
        if (bounds != null) {
            bounds[0] = Math.min(bounds[0], x);
            bounds[1] = Math.min(bounds[1], y);
            bounds[2] = Math.max(bounds[2], x);
            bounds[3] = Math.max(bounds[3], y);
        }
        l.f(x * scale);
        l.f(y * scale);
        l.f(u);
        l.f(t);
        l.f(layer);
        l.i(argb & 0xff00ff00 | (argb & 255) << 16 | argb >> 16 & 255);
    }

    /** O que vier ate leave sai no lugar e tamanho escolhidos pelo jogador. */
    public void enter(Layout.Part p, Layout.Place q) {
        fromX = p.ax * w;
        fromY = p.ay * h;
        mk = q.k;
        // em pontos inteiros, para o texto continuar nitido
        toX = Math.round((q.ax * w + q.dx - fromX * mk) * scale) / scale + fromX * mk;
        toY = Math.round((q.ay * h + q.dy - fromY * mk) * scale) / scale + fromY * mk;
        bounds = new float[]{1e9f, 1e9f, -1e9f, -1e9f};
    }

    public void leave(Layout.Place q) {
        q.x = bounds[0];
        q.y = bounds[1];
        q.w = Math.max(0, bounds[2] - bounds[0]);
        q.h = Math.max(0, bounds[3] - bounds[1]);
        if (q.w == 0) q.x = q.y = 0;
        bounds = null;
        fromX = fromY = toX = toY = 0;
        mk = 1;
    }

    /** Nada foi desenhado desde enter. */
    public boolean blank() { return bounds != null && bounds[2] < bounds[0]; }

    /** Textura que chart mostra daqui em diante. */
    public void canvas(int tex) {
        if (tex != chartTex) flush();
        chartTex = tex;
    }

    /** Pedaco da textura livre, com uv proprio em cada canto. */
    public void chart(float[] p, float[] t, int c) {
        l.need(24);
        for (int i = 0; i < 4; i++) v(p[i * 2], p[i * 2 + 1], t[i * 2], t[i * 2 + 1], -3, c);
    }

    /** Quadrilatero livre: cantos na ordem, com uv dos quatro cantos da textura. */
    public void quad(float[] p, float layer, float u0, float v0, float u1, float v1, int c) {
        l.need(24);
        v(p[0], p[1], u0, v0, layer, c);
        v(p[2], p[3], u1, v0, layer, c);
        v(p[4], p[5], u1, v1, layer, c);
        v(p[6], p[7], u0, v1, layer, c);
    }

    public void rect(float x, float y, float w, float h, int c) { quad(new float[]{x, y, x + w, y, x + w, y + h, x, y + h}, -1, 0, 0, 0, 0, c); }

    public void gradient(float x, float y, float w, float h, int top, int bottom) {
        l.need(24);
        v(x, y, 0, 0, -1, top);
        v(x + w, y, 0, 0, -1, top);
        v(x + w, y + h, 0, 0, -1, bottom);
        v(x, y + h, 0, 0, -1, bottom);
    }

    public void fade(float x, float y, float w, float h, int left, int right) {
        l.need(24);
        v(x, y, 0, 0, -1, left);
        v(x + w, y, 0, 0, -1, right);
        v(x + w, y + h, 0, 0, -1, right);
        v(x, y + h, 0, 0, -1, left);
    }

    public void tri(float x0, float y0, float x1, float y1, float x2, float y2, int c) { quad(new float[]{x0, y0, x1, y1, x2, y2, x2, y2}, -1, 0, 0, 0, 0, c); }

    public static int alpha(int c, double a) { return (int) ((c >>> 24) * clamp(a, 0, 1)) << 24 | c & 0xffffff; }

    /** Retangulo com cantos chanfrados. */
    public void plate(float x, float y, float w, float h, float k, int c) {
        rect(x + k, y, w - 2 * k, h, c);
        quad(new float[]{x + k, y, x + k, y + h, x, y + h - k, x, y + k}, -1, 0, 0, 0, 0, c);
        quad(new float[]{x + w - k, y, x + w, y + k, x + w, y + h - k, x + w - k, y + h}, -1, 0, 0, 0, 0, c);
    }

    /** Painel com friso de dentes entalhados no topo, como capa de cordel. */
    public void panel(float x, float y, float w, float h) {
        plate(x - 2, y - 2, w + 4, h + 4, 7, PRETO);
        plate(x - 1, y - 1, w + 2, h + 2, 6.5f, alpha(IPE, .75));
        plate(x, y, w, h, 6, alpha(NOITE, .97));
        gradient(x + 6, y + 1, w - 12, Math.min(h * .5f, 60), alpha(MATA, .8), alpha(MATA, 0));
        int n = Math.max(1, (int) ((w - 24) / 8));
        float s = (w - 24) / n;
        for (int i = 0; i < n; i++) tri(x + 12 + i * s, y + 3, x + 12 + (i + 1) * s, y + 3, x + 12 + (i + .5f) * s, y + 6.5f, i % 2 == 0 ? alpha(IPE, .8) : alpha(BARRO, .9));
    }

    public void header(String s, float x, float y, float w) {
        // um nome de mundo comprido encolhe: as setas dos lados tambem ficam dentro do painel
        float z = Math.min(13, 13 * (w - 80) / Math.max(1, titleWidth(s, 13)));
        title(s, x + w / 2, y + (13 - z) / 2, z, IPE, 1);
        float t = titleWidth(s, z) / 2 + 8;
        for (int i = 0; i < 2; i++) {
            float d = i == 0 ? -1 : 1, cx = x + w / 2 + d * t;
            tri(cx, y + 5.5f, cx + d * 5, y + 3, cx + d * 5, y + 8, BARRO);
            rect(d < 0 ? cx - 5 - 22 : cx + 5, y + 5, 22, 1, alpha(IPE, .5));
        }
    }

    public void image(String key, float x, float y, float s, int c) { quad(new float[]{x, y, x + s, y, x + s, y + s, x, y + s}, tex.get(key), 0, 0, 1, 1, c); }

    /** Item: icone, ou bloco em perspectiva isometrica. */
    public void item(Item i, float x, float y, float s) {
        int ic = tex.icon[i.id];
        if (ic >= 0) {
            quad(new float[]{x, y, x + s, y, x + s, y + s, x, y + s}, ic, 0, 0, 1, 1, -1);
            return;
        }
        int b = i.block.id * 3;
        boolean grass = i.block.key.startsWith("grama");
        int tint = grass ? i.block.key.equals("grama_seca") ? 0xffa49c4c : 0xff6fb54a : i.block.key.equals("folha_mata") ? 0xff5fa540 : -1;
        float cx = x + s / 2, k = s * .46f, q = s * .24f;
        float[][] box = i.block.shape == Shape.BOXES ? i.block.model.boxes(0, 0) : new float[][]{{0, 0, 0, 1, 1, 1}};
        for (float[] o : box) {
            // projeta (x,y,z) do bloco: x para a direita-baixo, z para a esquerda-baixo
            float top = o[4], bot = o[1];
            float[] a = iso(cx, y + s * .02f, k, q, s, o[0], top, o[2]), bb = iso(cx, y + s * .02f, k, q, s, o[3], top, o[2]), c = iso(cx, y + s * .02f, k, q, s, o[3], top, o[5]), d = iso(cx, y + s * .02f, k, q, s, o[0], top, o[5]);
            float[] c2 = iso(cx, y + s * .02f, k, q, s, o[3], bot, o[5]), d2 = iso(cx, y + s * .02f, k, q, s, o[0], bot, o[5]), b2 = iso(cx, y + s * .02f, k, q, s, o[3], bot, o[2]);
            quad(new float[]{d[0], d[1], c[0], c[1], c2[0], c2[1], d2[0], d2[1]}, tex.block[b + 2], o[0], 1 - top, o[3], 1 - bot, mul(grass ? -1 : tint, .78));
            quad(new float[]{c[0], c[1], bb[0], bb[1], b2[0], b2[1], c2[0], c2[1]}, tex.block[b + 2], 1 - o[5], 1 - top, 1 - o[2], 1 - bot, mul(grass ? -1 : tint, .58));
            if (grass) {
                int f = tex.get("franja");
                quad(new float[]{d[0], d[1], c[0], c[1], c2[0], c2[1], d2[0], d2[1]}, f, 0, 0, 1, 1, mul(tint, .78));
                quad(new float[]{c[0], c[1], bb[0], bb[1], b2[0], b2[1], c2[0], c2[1]}, f, 0, 0, 1, 1, mul(tint, .58));
            }
            quad(new float[]{a[0], a[1], bb[0], bb[1], c[0], c[1], d[0], d[1]}, tex.block[b], o[0], o[2], o[3], o[5], tint);
        }
    }

    private static float[] iso(float cx, float y, float k, float q, float s, float bx, float by, float bz) { return new float[]{cx + (bx - bz) * k, y + (bx + bz) * q + (1 - by) * s * .5f}; }

    private static int mul(int c, double k) { return c & 0xff000000 | (int) ((c >> 16 & 255) * k) << 16 | (int) ((c >> 8 & 255) * k) << 8 | (int) ((c & 255) * k); }

    public void stack(ItemStack s, float x, float y, float size) {
        if (s == null) return;
        item(s.item(), x + size * .08f, y + size * .08f, size * .84f);
        if (s.count() > 1) text(String.valueOf(s.count()), x + size - 1, y + size - 8, 8, PAPEL, 2);
        if (s.plus() > 0) text("+" + s.plus(), x + 1.5f, y + .5f, 7, IPE, 0);
        if (s.wear() > 0) {
            float k = 1 - s.wear() / (float) s.maxWear();
            rect(x + 2, y + size - 3, size - 4, 1.6f, PRETO);
            rect(x + 2, y + size - 3, (size - 4) * k, 1.2f, k > .5 ? 0xff7ac74f : k > .22 ? IPE : BARRO);
        }
    }

    // ---- texto

    private float write(Font f, String s, float x, float y, float size, int c, boolean draw) {
        float scale = this.scale * mk;
        int px = Math.max(6, Math.round(size * scale));
        float cx = Math.round(x * scale), base = Math.round(y * scale + f.ascent * px);
        for (int i = 0; i < s.length(); ) {
            int cp = s.codePointAt(i);
            i += Character.charCount(cp);
            Font.Glyph g = f.glyph(cp, px);
            if (draw && g.w() > 0) {
                float gx = (cx + g.ox()) / scale, gy = (base + g.oy()) / scale, gw = g.w() / scale, gh = g.h() / scale;
                quad(new float[]{gx, gy, gx + gw, gy, gx + gw, gy + gh, gx, gy + gh}, -2, g.u0(), g.v0(), g.u1(), g.v1(), c);
            }
            cx += g.adv();
        }
        return (cx - Math.round(x * scale)) / scale;
    }

    public float width(String s, float size) { return write(body, s, 0, 0, size, 0, false); }
    public float titleWidth(String s, float size) { return write(title, s, 0, 0, size, 0, false); }

    /** align 0 esquerda, 1 centro, 2 direita. */
    public void text(String s, float x, float y, float size, int c, int align) {
        float ox = align == 0 ? x : x - width(s, size) * (align == 1 ? .5f : 1), d = Math.max(.6f, size * .08f);
        write(body, s, ox + d, y + d, size, alpha(PRETO, (c >>> 24) / 255.0 * .85), true);
        write(body, s, ox, y, size, c, true);
    }

    public void title(String s, float x, float y, float size, int c, int align) {
        float ox = align == 0 ? x : x - titleWidth(s, size) * (align == 1 ? .5f : 1), d = size * .09f;
        write(title, s, ox + d, y + d, size, alpha(PRETO, (c >>> 24) / 255.0 * .9), true);
        write(title, s, ox, y, size, c, true);
    }

    /** Quebra em linhas que cabem em max. */
    public List<String> wrap(String s, float size, float max) {
        List<String> o = new ArrayList<>();
        StringBuilder b = new StringBuilder();
        for (String p : s.split(" ")) {
            if (!b.isEmpty() && width(b + " " + p, size) > max) {
                o.add(b.toString());
                b.setLength(0);
            }
            if (!b.isEmpty()) b.append(' ');
            b.append(p);
        }
        o.add(b.toString());
        return o;
    }

    public float paragraph(String s, float x, float y, float size, int c, float max) {
        for (String k : wrap(s, size, max)) {
            text(k, x, y, size, c, 0);
            y += size * 1.25f;
        }
        return y;
    }

    // ---- interacao

    public boolean hover(float x, float y, float w, float h) {
        return enabled && mx >= x && my >= y && mx < x + w && my < y + h && (clip == null || mx >= clip[0] && my >= clip[1] && mx < clip[0] + clip[2] && my < clip[1] + clip[3]);
    }

    /** Registra o alvo para o controle e diz se o ponteiro esta nele. */
    public boolean target(float x, float y, float w, float h) {
        if (enabled && (clip == null || y + h / 2 > clip[1] && y + h / 2 < clip[1] + clip[3])) focus.add(new Rect(x, y, w, h));
        return hover(x, y, w, h);
    }

    /** Meio de cada botao, fresta e campo do ultimo quadro, em unidades da interface. */
    public List<float[]> targets() { return focus.stream().map(r -> new float[]{r.x + r.w / 2, r.y + r.h / 2}).toList(); }

    public boolean button(String s, float x, float y, float w, float h) { return button(s, x, y, w, h, true, false); }

    public boolean button(String s, float x, float y, float w, float h, boolean on, boolean selected) {
        boolean o = target(x, y, w, h) && on;
        float k = Math.min(4, h / 4);
        plate(x - 1, y - 1, w + 2, h + 2, k + .5f, selected ? IPE : o ? alpha(IPE, .95) : PRETO);
        plate(x, y, w, h, k, !on ? 0xff1a2622 : selected ? 0xff3d5a2c : o ? 0xff3a7a60 : MATA);
        gradient(x + k, y + .5f, w - 2 * k, h * .45f, alpha(0xffffffff, o ? .16 : .08), 0);
        float size = Math.min(10, h * .55f);
        while (size > 6 && width(s, size) > w - 8) size -= .5f;
        text(s, x + w / 2, y + h / 2 - size * .62f, size, !on ? 0xff66746c : o || selected ? 0xffffffff : PAPEL, 1);
        if (o && clicked) {
            clicked = false;
            sounds.ui("clique");
            return true;
        }
        return false;
    }

    public boolean toggle(String s, boolean v, float x, float y, float w, float h) {
        if (button("", x, y, w, h)) v = !v;
        text(s, x + 6, y + h / 2 - 5.2f, 8.5f, PAPEL, 0);
        text(v ? "Sim" : "Não", x + w - 6, y + h / 2 - 5.2f, 8.5f, v ? IPE : CINZA, 2);
        return v;
    }

    /** Valor inteiro arrastavel; LB e RB ajustam no controle. */
    public int slider(String id, String s, int v, int lo, int hi, int step, String shown, float x, float y, float w, float h) {
        boolean o = target(x, y, w, h);
        plate(x - 1, y - 1, w + 2, h + 2, 4, o ? IPE : PRETO);
        plate(x, y, w, h, 3.5f, 0xff14281f);
        float t = (v - lo) / (float) (hi - lo);
        rect(x + 3, y + h - 4.5f, w - 6, 2, 0xff0c1613);
        rect(x + 3, y + h - 4.5f, (w - 6) * t, 2, IPE);
        rect(x + 3 + (w - 6) * t - 1.5f, y + h - 6.5f, 3, 6, PAPEL);
        text(s, x + 6, y + h / 2 - 6.6f, 8.5f, PAPEL, 0);
        text(shown, x + w - 6, y + h / 2 - 6.6f, 8.5f, IPE, 2);
        if (o && clicked) {
            active = id;
            clicked = false;
        }
        if (active.equals(id) && !in.usingPad) {
            float q = Math.max(0, Math.min(1, (mx - x - 3) / (w - 6)));
            v = lo + Math.round(q * (hi - lo) / step) * step;
        }
        if (o) {
            if (in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_LEFT_BUMPER))) v -= step;
            if (in.codeHit(Action.Code.pad(GLFW.GLFW_GAMEPAD_BUTTON_RIGHT_BUMPER))) v += step;
        }
        return Math.max(lo, Math.min(hi, v));
    }

    public boolean typing() { return !editing.isEmpty(); }
    public void edit(String id) {
        editing = id;
        caret = 10000;
    }

    /** Campo de texto. Retorna true ao confirmar com Enter. */
    public boolean field(String id, StringBuilder b, String hint, int max, float x, float y, float w, float h) {
        boolean o = target(x, y, w, h), me = editing.equals(id);
        if (clicked && enabled) {
            if (o) {
                edit(id);
                me = true;
                clicked = false;
            } else if (me) {
                editing = "";
                me = false;
            }
        }
        plate(x - 1, y - 1, w + 2, h + 2, 4, me ? IPE : o ? FOLHA : PRETO);
        plate(x, y, w, h, 3.5f, 0xff0c1a15);
        boolean done = false;
        if (me && enabled) {
            caret = Math.min(caret, b.length());
            for (int k : in.keys) {
                int c = k & 0xffff;
                boolean ctrl = k >> 16 != 0;
                if (c == GLFW.GLFW_KEY_BACKSPACE && caret > 0) b.deleteCharAt(--caret);
                else if (c == GLFW.GLFW_KEY_DELETE && caret < b.length()) b.deleteCharAt(caret);
                else if (c == GLFW.GLFW_KEY_LEFT) caret = Math.max(0, caret - 1);
                else if (c == GLFW.GLFW_KEY_RIGHT) caret = Math.min(b.length(), caret + 1);
                else if (c == GLFW.GLFW_KEY_HOME) caret = 0;
                else if (c == GLFW.GLFW_KEY_END) caret = b.length();
                else if (c == GLFW.GLFW_KEY_ENTER || c == GLFW.GLFW_KEY_KP_ENTER) done = true;
                else if (ctrl && c == GLFW.GLFW_KEY_V) insert(b, in.clipboard(), max);
            }
            insert(b, in.typed.toString(), max);
            in.typed.setLength(0);
        }
        float size = Math.min(9.5f, h * .55f), ty = y + h / 2 - size * .62f;
        String s = b.toString();
        int cut = 0;
        while (width(s.substring(cut), size) > w - 12) cut++;
        if (s.isEmpty() && !me) text(hint, x + 6, ty, size, 0xff6d8078, 0);
        else text(s.substring(cut), x + 6, ty, size, PAPEL, 0);
        if (me && time % 1 < .55) rect(x + 6 + width(s.substring(cut, Math.max(cut, Math.min(caret, s.length()))), size), y + 3, 1, h - 6, IPE);
        return done;
    }

    private void insert(StringBuilder b, String s, int max) {
        for (char c : s.toCharArray()) if (c >= 32 && c != 127 && b.length() < max) b.insert(caret++, c);
    }

    /** Espaco de inventario; 0 nada, 1 clique, 2 clique direito. */
    public int slot(ItemStack s, float x, float y, float size, boolean selected, String ghost) {
        boolean o = target(x, y, size, size);
        plate(x, y, size, size, 2, selected ? IPE : 0xff2c4d40);
        plate(x + .8f, y + .8f, size - 1.6f, size - 1.6f, 1.6f, o ? 0xff33604e : 0xff122620);
        if (s == null && ghost != null) image(ghost, x + size * .18f, y + size * .18f, size * .64f, 0x40ffffff);
        stack(s, x, y, size);
        if (o && s != null) tip(s);
        if (!o) return 0;
        if (clicked) {
            clicked = false;
            return 1;
        }
        if (rightClicked) {
            rightClicked = false;
            return 2;
        }
        return 0;
    }

    public void tip(ItemStack s) {
        if (!tip.isEmpty()) return;
        Item i = s.item();
        tip.add(s.label());
        if (i.kind == Item.Kind.ARMA || i.kind == Item.Kind.FERRAMENTA || i.kind == Item.Kind.ARCO || i.kind == Item.Kind.MAGIA) tip.add("Dano " + String.format(java.util.Locale.ROOT, "%.1f", s.damage()).replace('.', ','));
        if (i.slot >= 0) tip.add("Defesa " + s.armor());
        if (i.durability > 0) tip.add("Resistência " + (s.maxWear() - s.wear()) + "/" + s.maxWear());
        if (i.food > 0) tip.add("Fome +" + i.food + (i.water > 0 ? "   Sede +" + i.water : ""));
        else if (i.water > 0) tip.add("Sede +" + i.water);
        if (i.heal > 0) tip.add("Cura " + i.heal);
        if (i.reviveHeal > 0) tip.add("Evita a morte: volta com " + Math.round(i.reviveHeal * 100) + "% da vida");
        else if (i.emitsLight()) tip.add("Ilumina na mão");
        if (i.fuel > 0) tip.add("Combustível");
        if (!i.desc.isEmpty()) tip.add(i.desc);
    }

    public void tip(String... s) { if (tip.isEmpty()) tip.addAll(List.of(s)); }

    private void drawTip() {
        if (tip.isEmpty()) return;
        List<String> k = new ArrayList<>();
        for (int i = 0; i < tip.size(); i++) k.addAll(wrap(tip.get(i), 8, 170));
        float tw = 0;
        for (String s : k) tw = Math.max(tw, width(s, 8));
        float th = k.size() * 10 + 7, x = mx + 10, y = my - 4;
        if (x + tw + 12 > w) x = Math.max(2, mx - tw - 18);
        y = Math.max(2, Math.min(y, h - th - 3));
        plate(x - 1, y - 1, tw + 14, th + 2, 3, IPE);
        plate(x, y, tw + 12, th, 2.6f, 0xf80c1814);
        for (int i = 0; i < k.size(); i++) text(k.get(i), x + 6, y + 3 + i * 10, 8, i == 0 ? IPE : PAPEL, 0);
    }

    /** Recorta o que vier ate unclip. */
    public void clip(float x, float y, float w, float h) {
        flush();
        clip = new float[]{x, y, w, h};
        Gpu.scissor(Math.round(x * scale), Math.round(ph - (y + h) * scale), Math.round(w * scale), Math.round(h * scale));
    }

    public void unclip() {
        flush();
        clip = null;
        Gpu.noScissor();
    }

    private void flush() {
        if (l.n == 0) return;
        Gpu.depth(false, false);
        Gpu.cull(false);
        Gpu.blend(Gpu.Blend.ALFA);
        Gpu.array(0, texArray);
        Gpu.texture(1, atlas.tex);
        Gpu.texture(2, chartTex);
        shader.use().set("screen", pw, ph).set("tex", 0).set("font", 1).set("chart", 2);
        mesh.upload(l).draw();
        l.clear();
    }

    public void end() {
        drawTip();
        if (in.usingPad && !in.captured()) {
            // ponteiro proprio para o controle
            tri(mx, my, mx + 7, my + 7, mx, my + 10, PRETO);
            tri(mx + .8f, my + 1.6f, mx + 5.4f, my + 6.4f, mx + .8f, my + 8.2f, IPE);
        }
        flush();
    }
}
