package br.vortex.client.render;

import br.vortex.client.engine.Gpu;
import br.vortex.client.engine.Mat4;
import br.vortex.client.engine.Mesh;
import br.vortex.client.engine.Shader;
import br.vortex.client.engine.Target;
import br.vortex.util.MathX;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;

/** Monta o quadro 3D: sombras, cena opaca, agua, transparencias e pos-processamento. */
public final class Renderer {
    public final Textures tex;
    public final Sections sections;
    public final Sky sky = new Sky();
    public final int texArray;
    private final int matArray;
    private Quality q;
    private Shader solid, cut, shSolid, shCut, shSer, ser, serBlend, hand, ceu, agua, reduz, amplia, fin, fxaa, doll, indirect, blendAll, volume, dust;
    private Target scene, copy, ldr, shadow, half, beams;
    private Mat4 lastVp;
    private double lastX, lastY, lastZ;
    private Target[] mips = {};
    private int outW, outH;
    private double exposure = 1;
    public final float[] right = new float[3], up = new float[3], forward = new float[3];
    public Mat4 viewProj = new Mat4();

    public Renderer(Textures t, Quality q) {
        tex = t;
        texArray = Gpu.textureArray(32, t.layers);
        matArray = Gpu.materialArray(32, t.materials());
        sections = new Sections(t);
        apply(q);
    }

    /** Recompila os shaders e recria os alvos para a qualidade escolhida. */
    public void apply(Quality n) {
        q = n.copy();
        for (Shader s : new Shader[]{solid, cut, shSolid, shCut, shSer, ser, serBlend, hand, ceu, agua, reduz, amplia, fin, fxaa, indirect, blendAll, volume, dust}) if (s != null) s.delete();
        String sh = "SHADOW " + (q.shadow == 0 ? 0 : q.shadow <= 1024 ? 4 : q.shadow <= 2048 ? 8 : 12);
        // descartar pixels custa caro em placas fracas: so do nivel Alto para cima
        String melt = q.clouds > 1 ? "DISSOLVE" : "MELT 0";
        String pbr = "PBR " + q.materials;
        solid = new Shader("bloco", "bloco", sh, melt, pbr);
        cut = new Shader("bloco", "bloco", sh, melt, pbr, "CUT");
        shSolid = new Shader("sombra", "sombra");
        shCut = new Shader("sombra", "sombra", "CUT");
        shSer = new Shader("sombraser", "sombra", "CUT");
        ser = new Shader("ser", "ser", sh, pbr);
        serBlend = new Shader("ser", "ser", sh, "PBR 0", "BLEND");
        doll = new Shader("ser", "ser", "SHADOW 0", pbr, "DOLL");
        hand = new Shader("ser", "ser", "SHADOW 0", pbr, "HAND");
        ceu = new Shader("tela", "ceu", "CLOUDS " + q.clouds);
        agua = new Shader("bloco", "agua", sh, "PBR 0", "WATER " + q.water);
        reduz = new Shader("tela", "reduz");
        amplia = new Shader("tela", "amplia");
        List<String> d = new ArrayList<>();
        if (q.bloom) d.add("BLOOM");
        boolean beam = q.rays && q.volume && q.shadow > 0;
        if (q.rays && !beam) d.add("RAYS");
        if (beam) d.add("VOLUME");
        if (q.blur) d.add("BLUR");
        volume = beam ? new Shader("tela", "volume", "SHADOW 1", "PBR 0") : null;
        indirect = q.indirect > 0 ? new Shader("tela", "indireta", "SAMPLES " + (q.indirect > 1 ? 18 : 9)) : null;
        blendAll = q.indirect > 0 ? new Shader("tela", "compoe") : null;
        dust = q.particles > 0 ? new Shader("poeira", "poeira", "SHADOW " + (q.shadow == 0 ? 0 : 1), "PBR 0") : null;
        fin = new Shader("tela", "final", d.toArray(new String[0]));
        fxaa = new Shader("tela", "fxaa");
        if (shadow != null) shadow.delete();
        shadow = q.shadow > 0 ? new Target(q.shadow, q.shadow, false, true, true) : null;
        sections.setLush(q.lush);
        outW = 0;
    }

    private void size(int w, int h) {
        if (w == outW && h == outH) return;
        outW = w;
        outH = h;
        for (Target t : new Target[]{scene, copy, ldr, half, beams}) if (t != null) t.delete();
        for (Target t : mips) t.delete();
        int sw = Math.max(1, w * q.scale / 100), sh = Math.max(1, h * q.scale / 100);
        scene = new Target(sw, sh, true, true, false);
        if (indirect != null) scene.withNormals();
        half = indirect != null ? new Target(sw / 2, sh / 2, true, false, false) : null;
        beams = volume != null ? new Target(sw / 2, sh / 2, true, false, false) : null;
        lastVp = null;
        copy = q.water > 1 || indirect != null ? new Target(sw, sh, true, true, false) : null;
        ldr = q.fxaa ? new Target(w, h, true, false, false) : null;
        mips = new Target[q.bloom ? 5 : 0];
        for (int i = 0; i < mips.length; i++) mips[i] = new Target(sw >> i + 1, sh >> i + 1, true, false, false);
    }

    private final Map<Batch, Mesh> meshes = new IdentityHashMap<>();

    /** Envia o lote e desenha. */
    private void draw(Batch b) { if (!b.empty()) meshes.computeIfAbsent(b, k -> new Mesh(Mesh.Format.SER, true)).upload(b.data()).draw(); }

    private double reach() { return Math.min(q.view * 16.0, loaded); }

    private Shader frame(Shader s, View v, Mat4 vp, Mat4 inv, Mat4 shadowMat, double radius, List<View.Light> near) {
        s.use().set("viewProj", vp).set("invViewProj", inv).set("time", v.time % LAP).set("wind", v.wind).set("camMod", mod(v.x), v.y, mod(v.z));
        s.set("sunDir", sky.sunDir).set("lightDir", sky.lightDir).set("sunCol", sky.sun).set("ambCol", sky.amb).set("skyTop", sky.top).set("skyHor", sky.hor).set("glowCol", sky.glow);
        s.set("braseiro", sky.braseiro ? 1. : 0.);
        if (v.submerged > 0) {
            double k = .12 + v.skyExposure * sky.day * .9;
            double[] c = v.submerged == 2 ? new double[]{1.6, .4, .04} : new double[]{lin(v.waterTint >> 16) * k, lin(v.waterTint >> 8) * k, lin(v.waterTint) * k};
            s.set("fogCol", c[0], c[1], c[2]).set("fog", reach(), v.submerged == 2 ? 1.6 : .07, v.skyExposure - v.buried * .0417, 1);
        } else s.set("fogCol", sky.fog).set("fog", reach(), sky.density, v.skyExposure - v.buried * .0417, 0);
        s.set("tex", 0).set("mat", 4).set("wet", v.wet).set("minLight", v.minLight).set("flash", v.flash);
        if (shadow != null) s.set("shadowMap", 1).set("shadowMat", shadowMat).set("shadowInfo", radius * 2 * .15 / q.shadow, 1.0 / q.shadow);
        float[] a = new float[near.size() * 4], b = new float[near.size() * 4];
        for (int i = 0; i < near.size(); i++) {
            View.Light l = near.get(i);
            a[i * 4] = (float) (l.x() - v.x);
            a[i * 4 + 1] = (float) (l.y() - v.y);
            a[i * 4 + 2] = (float) (l.z() - v.z);
            a[i * 4 + 3] = (float) l.radius();
            b[i * 4] = (float) l.r();
            b[i * 4 + 1] = (float) l.g();
            b[i * 4 + 2] = (float) l.b();
        }
        return s.vec4s("lp", a).vec4s("lc", b).set("nl", near.size());
    }

    private static double lin(int c) { return Math.pow((c & 255) / 255.0, 2.2); }
    /**
     * Posicao reduzida para caber na precisao da placa. O ruido dos shaders repete a cada 1024 e seus coeficientes tem ate
     * duas casas: so num multiplo de 102400 blocos o desenho emenda. Com 1024 o ceu trocava ao cruzar x = 0.
     */
    private static double mod(double v) { return v - Math.rint(v / 102400) * 102400; }
    /** Quase 10 horas, e volta inteira de todo seno com duas casas. */
    private static final double LAP = 200 * Math.PI * 57;

    /** Eixos da camera; chamado antes de preencher os lotes, que usam esses eixos nos sprites. */
    public void camera(View v) { v.axes(right, up, forward); }

    private Mat4 viewMatrix() {
        Mat4 m = new Mat4();
        for (int i = 0; i < 3; i++) {
            m.m[i * 4] = right[i];
            m.m[i * 4 + 1] = up[i];
            m.m[i * 4 + 2] = -forward[i];
        }
        return m;
    }

    private double loaded = 48;

    /** A neblina acompanha o que ja foi montado do mundo, para nunca mostrar a borda. */
    private void open(View v, double dt) {
        double r = Math.max(28, sections.open(v.x, v.z, q.view));
        loaded += (r - loaded) * Math.min(1, dt * (r < loaded ? 6 : 1.5));
    }

    /** Boneco da vitrine no alvo atual, ja na cor final. aspect = largura sobre altura. */
    void portrait(Batch b, double aspect) {
        double n = Math.sqrt(.16 + .49 + .64);
        double[] l = {-.4 / n, .7 / n, -.8 / n};
        Mat4 look = new Mat4();
        look.m[0] = look.m[10] = -1;
        Mat4 vp = Mat4.mul(Mat4.perspective(Figure.FOV, aspect, .06, 20), look);
        Gpu.array(0, texArray);
        Gpu.array(4, matArray);
        Gpu.depth(true, true);
        Gpu.blend(Gpu.Blend.NENHUM);
        Gpu.cull(false);
        doll.use().set("viewProj", vp).set("invViewProj", vp.inverse()).set("time", 0.).set("wind", 0.).set("camMod", 0, 0, 0).set("sunDir", l[0], l[1], l[2]).set("lightDir", l[0], l[1], l[2]);
        doll.set("sunCol", 1.5, 1.35, 1.1).set("ambCol", .62, .7, .78).set("skyTop", .3, .5, .8).set("skyHor", .6, .7, .8).set("glowCol", 0, 0, 0).set("braseiro", 0.).set("fogCol", 0, 0, 0).set("fog", 500, 0, 1, 0);
        doll.set("tex", 0).set("mat", 4).set("wet", 0.).set("minLight", .02).set("flash", 0.).set("nl", 0);
        draw(b);
    }

    public void render(View v, int w, int h, double dt) {
        open(v, dt);
        size(w, h);
        camera(v);
        double far = reach() + 260;
        Mat4 view = viewMatrix(), vp = Mat4.mul(Mat4.perspective(Math.toRadians(v.fov), (double) w / h, .06, far), view), inv = vp.inverse();
        viewProj = vp;
        List<View.Light> near = new ArrayList<>(v.lights);
        near.sort((a, b) -> Double.compare(rank(a, v), rank(b, v)));
        while (near.size() > Math.min(16, q.lights)) near.removeLast();
        sections.cull(vp, v.x, v.y, v.z, reach());
        Gpu.array(0, texArray);
        Gpu.array(4, matArray);

        double radius = Math.min(q.shadow >= 4096 ? 150 : q.shadow >= 2048 ? 110 : 70, reach());
        Mat4 sm = Mat4.mul(Mat4.ortho(-radius, radius, -radius, radius, -230, 230), Mat4.look(-sky.lightDir[0], -sky.lightDir[1], -sky.lightDir[2], 0, 0, 1));
        boolean uploaded = false;
        if (shadow != null) {
            shadow.bind();
            Gpu.clear(false, true);
            if (v.skyExposure > .02 && sky.sun[1] + sky.sun[0] > .01) {
                Gpu.depth(true, true);
                Gpu.blend(Gpu.Blend.NENHUM);
                Gpu.cull(false);
                Gpu.offset(1.6, 2);
                shSolid.use().set("shadowMat", sm).set("tex", 0);
                shCut.use().set("shadowMat", sm).set("tex", 0);
                sections.drawShadow(shSolid, shCut, sm, sky.lightDir, v.x, v.y, v.z, radius);
                shSer.use().set("shadowMat", sm).set("tex", 0);
                draw(v.solid);
                draw(v.shade);
                uploaded = true;
                Gpu.offset(0, 0);
            }
            Gpu.texture(1, shadow.depth);
        }

        scene.bind();
        Gpu.clear(true, true);
        scene.writeNormals(true);
        Gpu.blend(Gpu.Blend.NENHUM);
        Gpu.depth(true, true);
        Gpu.cull(true);
        frame(solid, v, vp, inv, sm, radius, near).set("swayOn", q.sway ? 1. : 0.).set("lavaLayer", tex.get("lava")).set("veins", tex.get("minerio_lume"), tex.get("minerio_rubi"), tex.get("minerio_vortexita"));
        sections.draw(solid, false, v.x, v.y, v.z);
        Gpu.cull(false);
        frame(cut, v, vp, inv, sm, radius, near).set("swayOn", q.sway ? 1. : 0.).set("lavaLayer", -1);
        sections.draw(cut, true, v.x, v.y, v.z);
        if (!v.solid.empty()) {
            frame(ser, v, vp, inv, sm, radius, near);
            if (uploaded) meshes.get(v.solid).draw();
            else draw(v.solid);
        }
        scene.writeNormals(false);
        // ceu por ultimo: so pinta onde nada foi desenhado
        Gpu.depth(true, false);
        frame(ceu, v, vp, inv, sm, radius, near).set("moonDir", -sky.sunDir[0], -sky.sunDir[1], -sky.sunDir[2]).set("moonCol", sky.moon).set("cloudLit", sky.cloudLit).set("cloudDark", sky.cloudDark);
        ceu.set("stars", sky.stars).set("cover", MathX.clamp(.42 + v.wet * .5, 0., 1.)).set("moonPhase", sky.phase).set("discs", .99965, sky.sunDisc, sky.moonK, 0);
        Gpu.fullscreen();

        if (indirect != null) {
            scene.copyTo(copy);
            Gpu.depth(false, false);
            Gpu.texture(2, copy.color);
            Gpu.texture(3, copy.depth);
            Gpu.texture(5, scene.normals());
            half.bind();
            frame(indirect, v, vp, inv, sm, radius, near).set("sceneCol", 2).set("sceneDepth", 3).set("normals", 5);
            Gpu.fullscreen();
            scene.bind();
            Gpu.texture(6, half.color);
            frame(blendAll, v, vp, inv, sm, radius, near).set("sceneCol", 2).set("sceneDepth", 3).set("normals", 5).set("indirect", 6).set("halfPx", 1.0 / half.w, 1.0 / half.h);
            Gpu.fullscreen();
        }
        if (sections.hasWater()) {
            if (q.water > 1) {
                scene.copyTo(copy);
                Gpu.texture(2, copy.color);
                Gpu.texture(3, copy.depth);
                scene.bind();
            }
            Gpu.depth(true, true);
            Gpu.blend(Gpu.Blend.ALFA);
            frame(agua, v, vp, inv, sm, radius, near).vec4s("rip", v.ripples).set("swayOn", q.water > 0 ? 1. : 0.).set("sceneCol", 2).set("sceneDepth", 3).set("screen", scene.w, scene.h);
            sections.drawWater(agua, v.x, v.y, v.z);
        }
        if (!v.blend.empty()) {
            Gpu.depth(true, false);
            Gpu.blend(Gpu.Blend.ALFA);
            frame(serBlend, v, vp, inv, sm, radius, near);
            draw(v.blend);
        }
        if (dust != null && v.submerged == 0 && (sky.braseiro || v.wet < .3 && sky.day > .2 && v.skyExposure > .02)) {
            Gpu.depth(true, false);
            Gpu.blend(Gpu.Blend.SOMA);
            frame(dust, v, vp, inv, sm, radius, near).set("kind", sky.braseiro ? 1 : 0).set("amount", sky.braseiro ? 1. : 1 - v.wet / .3).set("axisX", right).set("axisY", up);
            Gpu.points(q.particles == 1 ? 500 : q.particles == 2 ? 1400 : 3200);
        }
        if (beams != null) {
            Gpu.depth(false, false);
            Gpu.blend(Gpu.Blend.NENHUM);
            beams.bind();
            Gpu.texture(3, scene.depth);
            frame(volume, v, vp, inv, sm, radius, near).set("sceneDepth", 3).set("sceneCol", 2).set("sunOn", uploaded && !sky.braseiro ? v.submerged == 2 ? 0. : 1. : 0.);
            Gpu.fullscreen();
            scene.bind();
        }
        if (!v.hand.empty()) {
            // a mao usa uma fatia propria da profundidade: a cena continua disponivel ao pos-processamento
            Gpu.depthRange(0, .01);
            Gpu.depth(true, true);
            Gpu.blend(Gpu.Blend.NENHUM);
            // vertices da mao ja estao no espaco da camera, alinhados aos eixos do mundo
            frame(hand, v, vp, inv, sm, radius, near).set("model", Mat4.mul(Mat4.perspective(Math.toRadians(v.handFov), (double) w / h, .02, 10), view));
            draw(v.hand);
            Gpu.depthRange(0, 1);
        }
        post(v, w, h, vp, inv, dt);
        lastVp = vp;
        lastX = v.x;
        lastY = v.y;
        lastZ = v.z;
    }

    private static double rank(View.Light l, View v) { return Math.hypot(Math.hypot(l.x() - v.x, l.y() - v.y), l.z() - v.z) - l.radius(); }

    private void post(View v, int w, int h, Mat4 vp, Mat4 inv, double dt) {
        Gpu.depth(false, false);
        Gpu.cull(false);
        Gpu.blend(Gpu.Blend.NENHUM);
        if (q.bloom) {
            reduz.use().set("src", 0);
            for (int i = 0; i < mips.length; i++) {
                Target s = i == 0 ? scene : mips[i - 1];
                mips[i].bind();
                Gpu.texture(0, s.color);
                reduz.set("px", 1.0 / s.w, 1.0 / s.h).set("cut", i == 0 ? .95 : 0.);
                Gpu.fullscreen();
            }
            Gpu.blend(Gpu.Blend.SOMA);
            amplia.use().set("src", 0).set("k", .85);
            for (int i = mips.length - 1; i > 0; i--) {
                mips[i - 1].bind();
                Gpu.texture(0, mips[i].color);
                amplia.set("px", 1.0 / mips[i].w, 1.0 / mips[i].h);
                Gpu.fullscreen();
            }
            Gpu.blend(Gpu.Blend.NENHUM);
        }
        // o olho se acostuma: abre no escuro, fecha no sol
        double lit = Math.max(v.skyExposure * (sky.braseiro ? .55 : .12 + .88 * sky.day), v.blockExposure * .55), want = 1.7 - .98 * MathX.clamp(lit, 0., 1.);
        exposure += (want - exposure) * (1 - Math.exp(-dt * 1.6));
        if (q.fxaa) ldr.bind();
        else Gpu.screen(w, h);
        Gpu.texture(0, scene.color);
        Gpu.texture(1, scene.depth);
        if (q.bloom) Gpu.texture(2, mips[0].color);
        fin.use().set("scene", 0).set("depth", 1).set("bloom", 2).set("exposure", exposure).set("bloomK", .1).set("time", v.time % LAP).set("hurt", v.hurt).set("under", v.submerged == 1 ? 1. : 0.);
        fin.set("portal", v.portal).set("heat", v.heat).set("sepia", v.sepia).set("aspect", (double) w / h);
        if (beams != null) {
            Gpu.texture(7, beams.color);
            fin.set("beams", 7).set("beamPx", 1.0 / beams.w, 1.0 / beams.h);
        }
        // teletransporte e troca de mundo nao borram
        boolean near = lastVp != null && Math.abs(v.x - lastX) + Math.abs(v.y - lastY) + Math.abs(v.z - lastZ) < 4;
        fin.set("inv", inv).set("prev", near ? lastVp : vp).set("moved", near ? v.x - lastX : 0, near ? v.y - lastY : 0, near ? v.z - lastZ : 0);
        fin.set("shutter", near ? .5 * Math.min(1, 1 / 60.0 / Math.max(dt, 1e-4)) : 0.);
        float[] s = sky.lightDir;
        float cw = vp.m[3] * s[0] + vp.m[7] * s[1] + vp.m[11] * s[2];
        double k = cw > .05 && !sky.braseiro && v.submerged == 0 ? MathX.smooth(.05, .5, cw) : 0;
        fin.set("raysK", k * .5 * v.skyExposure).set("raysCol", sky.sun[0] * .25, sky.sun[1] * .25, sky.sun[2] * .25);
        fin.set("sunUv", (vp.m[0] * s[0] + vp.m[4] * s[1] + vp.m[8] * s[2]) / Math.max(cw, .05) * .5 + .5, (vp.m[1] * s[0] + vp.m[5] * s[1] + vp.m[9] * s[2]) / Math.max(cw, .05) * .5 + .5);
        Gpu.fullscreen();
        if (q.fxaa) {
            Gpu.screen(w, h);
            Gpu.texture(0, ldr.color);
            fxaa.use().set("src", 0).set("px", 1.0 / w, 1.0 / h);
            Gpu.fullscreen();
        }
        // nenhum alvo pode seguir ligado como textura no proximo quadro
        Gpu.texture(1, 0);
        Gpu.texture(2, 0);
        for (int i = 3; i < 8; i++) if (i != 4) Gpu.texture(i, 0);
    }

    /** Pula a adaptacao do olho (entrada no mundo, testes). */
    public void settle() {
        loaded = 48;
        exposure = 1;
    }

    public Quality quality() { return q; }

    public void close() { sections.close(); }
}
