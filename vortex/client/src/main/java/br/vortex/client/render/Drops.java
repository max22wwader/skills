package br.vortex.client.render;

import br.vortex.client.engine.Mat4;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.ClientWorld;
import br.vortex.entity.EntityType;
import br.vortex.item.Item;
import br.vortex.item.Items;
import br.vortex.util.MathX;
import br.vortex.world.Fruit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/** Itens soltos: nascem crescendo ou vindos do galho, assentam no chao e voam para quem os apanha. */
final class Drops {
    /** Distancia do modelo fino, e onde o item comeca e termina de sumir. */
    static final double NEAR = 14, FADE = 34, FAR = 40;
    /** Segundos do voo ate quem apanhou e do sumico. */
    private static final double FLY = .24;

    /** Item que ja saiu do mundo e ainda esta na tela. */
    private static final class Ghost {
        ClientEntity e, to;
        double t;
    }

    private final ItemModels items;
    private final Map<Integer, ClientEntity> seen = new HashMap<>();
    private final List<Ghost> ghosts = new ArrayList<>();
    private ClientWorld world;

    Drops(ItemModels i) { items = i; }

    /** Confere quem sumiu desde o quadro passado; perto de alguem, foi apanhado. */
    void sweep(ClientWorld w, Map<Integer, ClientEntity> all, ClientEntity self, double dt) {
        if (w != world) {
            seen.clear();
            ghosts.clear();
            world = w;
        }
        for (Iterator<ClientEntity> it = seen.values().iterator(); it.hasNext();) {
            ClientEntity e = it.next();
            if (all.get(e.id) == e) continue;
            it.remove();
            Ghost g = new Ghost();
            g.e = e;
            double best = 2.6 * 2.6;
            if (self != null && gap(e, self) < best) {
                best = gap(e, self);
                g.to = self;
            }
            for (ClientEntity p : all.values()) if (p.type == EntityType.JOGADOR && p.dead == 0 && gap(e, p) < best) {
                best = gap(e, p);
                g.to = p;
            }
            ghosts.add(g);
        }
        for (ClientEntity e : all.values()) if (e.type == EntityType.ITEM) seen.putIfAbsent(e.id, e);
        ghosts.removeIf(g -> (g.t += dt) >= FLY);
    }

    private static double gap(ClientEntity a, ClientEntity b) {
        double x = a.x - b.x, y = a.y - b.y - .8, z = a.z - b.z;
        return x * x + y * y + z * z;
    }

    int leaving() { return ghosts.size(); }

    void ghosts(Batch b, double a, double cx, double cy, double cz, double time, boolean physics) {
        long now = System.nanoTime();
        for (ClientWorld.Loose l : world.loose()) {
            if (now - l.at() > 150_000_000L) continue;
            double[] h = l.hook();
            Clay.Solid q = Solids.hung(l.key(), l.stage());
            boolean flower = l.stage() == Fruit.FLOR;
            double s = flower ? h[4] / Fruit.SIZE[Fruit.FLOR] : h[4];
            b.light = EntityRenderer.light(world, l.x(), l.y(), l.z());
            b.solid(new Mat4().translate(h[0] - cx, h[1] - cy, h[2] - cz).rotY(h[3]).scale(s, s, s).translate(0, flower || Solids.palm(l.key()) ? 0 : -q.top, 0), q, items.skins);
        }
        for (Ghost g : ghosts) {
            double k = g.t / FLY, x = g.e.px(a), y = g.e.py(a), z = g.e.pz(a), s = 1 - k * k;
            b.light = EntityRenderer.light(world, x, y + .2, z);
            if (g.to != null) {
                double q = k * k * (3 - 2 * k);
                x = MathX.lerp(x, g.to.px(a), q);
                y = MathX.lerp(y, g.to.py(a) + g.to.type.h * .55, q) + Math.sin(k * Math.PI) * .22;
                z = MathX.lerp(z, g.to.pz(a), q);
                s = 1 - .82 * k * k;
            }
            draw(b, g.e, a, new Mat4().translate(x - cx, y - cy, z - cz), Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz)), s, time, physics, true);
        }
    }

    /** m ja esta na base do item; dist escolhe o detalhe. */
    void draw(Batch b, ClientEntity e, double a, Mat4 m, double dist, double grow, double time, boolean physics, boolean flying) {
        if (e.data < 0 || e.data >= Items.count()) return;
        Item i = Items.of(e.data);
        if (!e.looked && world != null) {
            e.looked = true;
            e.branch = world.plucked(Solids.name(i.key), e.x, e.y, e.z);
        }
        double age = e.age + a, back = e.branch == null || flying ? 0 : 1 - Math.min(1, age / 7), scale = grow * MathX.clamp((FAR - dist) / (FAR - FADE), 0, 1);
        if (e.branch == null) scale *= .25 + .75 * (1 - Math.pow(1 - Math.min(1, age / 5), 3));
        if (scale < .02) return;
        if (e.branch != null && Solids.palm(Solids.name(i.key))) {
            // o cacho cai inteiro e so no chao encolhe ate virar o item
            double k = flying ? 1 : MathX.lerp(e.oShed, e.shed, a);
            k = k * k * (3 - 2 * k);
            if (k < 1) bunch(b, Solids.hung(Solids.name(i.key), (int) e.branch[5]), e, a, m, scale * (1 - k), MathX.clamp(age / 5, 0, 1));
            if (k == 0) return;
            scale *= k;
            back = 0;
        }
        if (ItemModels.hot(i)) b.glow = Batch.HOT;
        int n = e.held > 32 ? 4 : e.held > 8 ? 3 : e.held > 1 ? 2 : 1;
        if (Solids.has(i)) solid(b, Solids.of(i.key, dist < NEAR ? 1 : 0), e, a, m, scale, back * back * (3 - 2 * back), n, time, physics);
        else plate(b, i, e, a, m, scale, n, time, physics);
        b.glow = 0;
    }

    /** Cacho em queda: parte do engaco no mesmo tamanho e giro, e desce em pe ate se apoiar. */
    private void bunch(Batch b, Clay.Solid q, ClientEntity e, double a, Mat4 m, double k, double off) {
        double[] o = e.branch;
        double s = o[4] * k, w = 1 - off;
        Mat4 r = new Mat4().rotY(o[3]).rotX(Math.sin(e.age + a) * 5 * off * (1 - MathX.lerp(e.oLie, e.lie, a)));
        Mat4 c = new Mat4().set(m).translate((o[0] - e.px(a)) * w, (o[1] - e.py(a)) * w + q.foot(r) * s * off, (o[2] - e.pz(a)) * w);
        b.solid(Mat4.mul(c, r).scale(s, s, s), q, items.skins);
    }

    private void solid(Batch b, Clay.Solid q, ClientEntity e, double a, Mat4 m, double scale, double back, int n, double time, boolean physics) {
        double wide = Math.max(q.x1 - q.x0, q.z1 - q.z0) * .58, lie = MathX.lerp(e.oLie, e.lie, a), t = (e.age + a) * 2.4 + e.id * 53;
        for (int k = 0; k < n; k++) {
            double g = Math.toRadians(e.id * 67 + k * 137.5), ring = n == 1 ? 0 : wide * (k == 0 && n > 3 ? 0 : 1);
            Mat4 r = new Mat4();
            if (physics && q.round) {
                r.set(e.ball(a)).rotY(e.id * 67 + k * 81);
                if (e.branch == null) r.rotX(k * 23);
            } else if (physics) r.rotY(e.id * 67 % 360 + k * 71).rotX(q.lay * lie + MathX.lerp(e.oRoll, e.roll, a));
            else r.rotY(t + k * 71).rotX(q.lay * .4);
            double s = scale * (1 - .06 * k), up = q.foot(r) * s + (physics ? 0 : .07 + Math.sin(t * .035) * .035);
            Mat4 c = new Mat4().set(m);
            if (back > 0 && k == 0) {
                // sai do mesmo ponto, giro e tamanho com que pendia
                double[] o = e.branch;
                double first = o[4] * s / scale;
                Mat4 h = new Mat4().rotY(o[3]);
                r = blend(r, h, back);
                s = MathX.lerp(s, first, back);
                c.translate((o[0] - e.px(a)) * back, (o[1] - q.top * o[4] - e.py(a)) * back + up * (1 - back), (o[2] - e.pz(a)) * back);
            } else c.translate(Math.cos(g) * ring * scale, up, Math.sin(g) * ring * scale);
            b.solid(Mat4.mul(c, r).scale(s, s, s), q, items.skins);
        }
    }

    /** Meio caminho entre duas voltas: mistura os eixos e os endireita. */
    private static Mat4 blend(Mat4 a, Mat4 b, double k) {
        Mat4 r = new Mat4();
        double[] x = new double[3], y = new double[3];
        for (int i = 0; i < 3; i++) {
            x[i] = MathX.lerp(a.m[i], b.m[i], k);
            y[i] = MathX.lerp(a.m[4 + i], b.m[4 + i], k);
        }
        double l = Math.sqrt(y[0] * y[0] + y[1] * y[1] + y[2] * y[2]), d = 0;
        if (l < .05) return k > .5 ? b : a;
        for (int i = 0; i < 3; i++) d += x[i] * (y[i] /= l);
        double w = 0;
        for (int i = 0; i < 3; i++) {
            x[i] -= y[i] * d;
            w += x[i] * x[i];
        }
        w = Math.sqrt(w);
        if (w < .05) return k > .5 ? b : a;
        for (int i = 0; i < 3; i++) {
            r.m[i] = (float) (x[i] /= w);
            r.m[4 + i] = (float) y[i];
        }
        for (int i = 0; i < 3; i++) r.m[8 + i] = (float) (x[(i + 1) % 3] * y[(i + 2) % 3] - x[(i + 2) % 3] * y[(i + 1) % 3]);
        return r;
    }

    /** Blocos em miniatura, ferramentas e plantas. */
    private void plate(Batch b, Item i, ClientEntity e, double a, Mat4 m, double scale, int n, double time, boolean physics) {
        boolean flat = items.flat(i);
        double t = e.age + a + e.id * 7;
        if (physics) {
            double lie = MathX.lerp(e.oLie, e.lie, a);
            m.translate(0, (flat ? .2 - lie * .17 : .15) * scale, 0).rotY(e.id * 67 % 360).rotX(MathX.lerp(e.oRoll, e.roll, a) - (flat ? 90 * lie : 0));
        } else m.translate(0, .22 * scale + Math.sin(t * .1) * .05, 0).rotY(t * 2.6);
        double s = (flat ? .44 : .27) * scale;
        for (int k = 0; k < n; k++) {
            Mat4 c = new Mat4().set(m).translate(k % 2 * .09 - (n > 1 ? .045 : 0), k * .05, k * .06 - (n - 1) * .03).scale(s, s, s);
            items.draw(b, c, i);
        }
    }

    /** Nome do item em palavras, com a quantidade. */
    static String label(ClientEntity e) {
        if (e.data < 0 || e.data >= Items.count()) return "";
        return Items.of(e.data).name + (e.held > 1 ? " x" + e.held : "");
    }
}
