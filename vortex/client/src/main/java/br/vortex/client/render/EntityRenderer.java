package br.vortex.client.render;

import br.vortex.client.engine.Mat4;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.Corpse;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.item.Item;
import br.vortex.item.Items;
import br.vortex.util.MathX;
import br.vortex.world.Blocks;
import br.vortex.world.World;
import java.util.HashMap;
import java.util.Map;

/** Poe em pose e desenha entidades. Coordenadas saem relativas a camera. */
final class EntityRenderer {
    private final Textures tex;
    private final Models models;
    final ItemModels items;
    /** Fisica visual ligada. */
    boolean physics = true;
    private final Map<String, Model> people = new HashMap<>();
    private static final int[] SKIN = {0xe8b48c, 0xd8a47a, 0xb07a52, 0x8a5a3c, 0x6a4230, 0x4e3022}, HAIR = {0x17100e, 0x3a2418, 0x6a4226, 0xa87238, 0x8a2f1c, 0xd8d0c8};
    private static final int[] PONCHO = {0xb8452a, 0xe0a030, 0x2f7f4b, 0x7a3a6a, 0xd9572f, 0x8a2a3a, 0x5a7a3a, 0xf0e4c8}, PANTS = {0x6a5638, 0x4a3a2e, 0x2e3a34, 0x5a5048, 0x3a3444};
    /** Cor de cada material de armadura, na ordem de Items.ARMOR_KEY. */
    private static final int[] METAL = {0x9a6a40, 0xc8804a, 0xc4ccd2, 0xe8588f, 0x8a5ad8};

    EntityRenderer(Textures t) {
        tex = t;
        models = new Models(t);
        items = new ItemModels(t);
    }

    /** Luz do mundo no formato dos lotes (0-255 por canal). */
    static int light(World w, double x, double y, double z) {
        int l = w.light(MathX.floor(x), MathX.floor(y), MathX.floor(z)) & 0xffff;
        return (l & 15) * 17 | (l >> 4 & 15) * 17 << 8 | (l >> 8 & 15) * 17 << 16 | (l >> 12 & 15) * 17 << 24;
    }

    Model player(String name) {
        return people.computeIfAbsent(name, n -> {
            int h = n.hashCode() * 0x9E3779B1;
            h ^= h >>> 15;
            return models.tropeiro(SKIN[Math.floorMod(h, 6)], PANTS[Math.floorMod(h >> 9, 5)], HAIR[Math.floorMod(h >> 14, 6)], PONCHO[Math.floorMod(h >> 4, 8)], PONCHO[Math.floorMod((h >> 4) + 1 + Math.floorMod(h >> 19, 7), 8)]);
        });
    }

    void draw(Batch b, World w, ClientEntity e, double a, double cx, double cy, double cz, double time) {
        Corpse fall = e.dead > 0 ? e.corpse : null;
        float x = (float) ((fall == null ? e.px(a) : MathX.lerp(fall.ox, fall.x, a)) - cx), y = (float) ((fall == null ? e.py(a) : MathX.lerp(fall.oy, fall.y, a)) - cy), z = (float) ((fall == null ? e.pz(a) : MathX.lerp(fall.oz, fall.z, a)) - cz);
        int light = light(w, e.px(a), e.py(a) + Math.min(e.type.h * .7, 1.4), e.pz(a));
        Mat4 m = new Mat4().translate(x, y, z);
        b.color = -1;
        b.glow = 0;
        b.light = light;
        switch (e.type) {
            case ITEM -> {
                Item i = Items.of(e.data);
                double t = e.age + a + e.id * 7;
                boolean flat = items.flat(i);
                if (physics) {
                    double lie = MathX.lerp(e.oLie, e.lie, a);
                    m.translate(0, flat ? .2 - lie * .17 : .15, 0).rotY(e.id * 67 % 360).rotX(MathX.lerp(e.oRoll, e.roll, a) - (flat ? 90 * lie : 0));
                } else m.translate(0, .22 + Math.sin(t * .1) * .05, 0).rotY(t * 2.6);
                int n = e.held > 32 ? 4 : e.held > 8 ? 3 : e.held > 1 ? 2 : 1;
                double s = flat ? .44 : .27;
                if (ItemModels.hot(i)) b.glow = Batch.HOT;
                for (int k = 0; k < n; k++) {
                    Mat4 c = new Mat4().set(m).translate(k % 2 * .09 - (n > 1 ? .045 : 0), k * .05, k * .06 - (n - 1) * .03).scale(s, s, s);
                    items.draw(b, c, i);
                }
                b.glow = 0;
            }
            case BLOCO -> items.block(b, m.translate(0, .5, 0), Blocks.of(e.data), e.data >> 10 & 63);
            case CANOA -> {
                Model k = models.get(e.type);
                k.rest();
                double s = MathX.lerp(e.oStroke, e.stroke, a), q = Math.sin(time * 1.3 + e.id);
                m.translate(0, q * .012, 0).rotY(-MathX.lerpAngle(e.oyaw, e.yaw, (float) a)).rotZ(MathX.lerp(e.opitch, e.pitch, a) + q * 1.2).rotX(Math.sin(time * .9 + e.id) * .8);
                if (e.stroke == 0 && e.oStroke == 0) {
                    // sem remador, o remo descansa no fundo
                    k.shift("remo", .1, -.62, -.2);
                    k.rot("remo", 90, 6, 0);
                } else {
                    k.shift("remo", s * .32, 0, 0);
                    k.rot("remo", Math.cos(s * 1.6) * 26, 0, s * 17);
                }
                k.pose(m);
                k.draw(b, light, 1, 1, 1, 1);
            }
            case FLECHA, ESPINHO, LUME, BRASA -> {
                Model k = models.get(e.type);
                k.rest();
                m.rotY(-MathX.lerpAngle(e.oyaw, e.yaw, (float) a)).rotX(MathX.lerp(e.opitch, e.pitch, a));
                if (e.type == EntityType.LUME || e.type == EntityType.BRASA) m.translate(0, .15, 0).rotY(time * 400).rotX(time * 260).translate(0, -.17, 0);
                k.pose(m);
                k.draw(b, light, 1, 1, 1, 1);
            }
            default -> living(b, w, m, e, a, time, light);
        }
    }

    private void living(Batch b, World w, Mat4 m, ClientEntity e, double a, double time, int light) {
        EntityType t = e.type;
        Model k = t == EntityType.JOGADOR ? player(e.name) : models.get(t);
        k.rest();
        k.hide("chapeu", t == EntityType.JOGADOR && e.armor[0] >= 0);
        float body = MathX.lerpAngle(e.oBodyYaw, e.bodyYaw, (float) a), yaw = MathX.lerpAngle(e.oyaw, e.yaw, (float) a);
        float turn = MathX.clamp(MathX.wrap(yaw - body), -70, 70), pitch = (float) MathX.lerp(e.opitch, e.pitch, a);
        m.rotY(-body);
        double s = e.baby() ? .52 : 1;
        // cada bicho tem um porte ligeiramente diferente
        if (t.living() && t != EntityType.JOGADOR && t.cat != EntityType.Cat.CHEFE) s *= .95 + (Math.floorMod(e.id * 37, 11)) * .01;
        if (e.dead > 0 && e.corpse != null) {
            Corpse c = e.corpse;
            double lean = MathX.lerp(c.oLean, c.lean, a), to = Math.toDegrees(Math.atan2(c.sx, c.sz)), f = Math.max(.02, Corpse.fade(e.dead + a));
            // deitado, o corpo se apoia no flanco e nao no meio
            double rest = (Math.abs(c.sx) > .7 ? t.w * .42 : .16) * s;
            m.translate(0, rest * Math.sin(Math.toRadians(lean)), 0).rotY(to).rotX(lean).rotY(-to).scale(f, f, f);
        } else if (e.dead > 0) {
            double d = Math.min(1, (e.dead + a) / 16);
            boolean soul = t.monster();
            m.rotZ(soul ? 0 : 88 * Math.min(1, d * 1.8));
            double f = soul ? 1 - d * .9 : 1 - Math.max(0, d - .7) * 2.6;
            m.scale(f, soul ? 1 + d * .4 : f, f);
        }
        if (e.recline > 0) m.translate(0, .16 * e.recline, 0).rotX(-88 * e.recline);
        if (s != 1) m.scale(s, s, s);
        pose(k, e, a, time, turn, pitch);
        if (e.dead > 0 && e.corpse != null) limp(k, MathX.lerp(e.corpse.oSwing, e.corpse.swing, a), MathX.lerp(e.corpse.oSway, e.corpse.sway, a));
        if (e.recline > 0) limp(k, e.recline * 14, e.recline * 10);
        if (w != null && e.dead == 0 && e.recline == 0) plant(k, w, e, a, body, s);
        if (e.baby()) {
            Model.Part h = k.parts.get("cabeca");
            if (h != null) h.dz -= .02f;
        }
        k.pose(m);
        float r = 1, g = 1, bl = 1;
        if (e.hurt > 0 || e.dead > 0 && !t.monster() && (e.corpse == null || e.dead < 9)) {
            r = 1.55f;
            g = bl = .52f;
        }
        if (e.flag(Entity.F_BRAVO) && t.cat == EntityType.Cat.CHEFE) {
            float p = (float) (1.15 + Math.sin(time * 8) * .2);
            r *= p;
        }
        if (e.flag(Entity.F_PROTEGIDO)) {
            float p = (float) (1.2 + Math.sin(time * 5) * .25);
            r *= p;
            g *= p;
        }
        k.muted = e.flag(Entity.F_DISFARCE);
        k.draw(b, light, r, g, bl, 1);
        k.muted = false;
        if (t == EntityType.JOGADOR) armor(b, k, e, light, r, g, bl);
        held(b, k, e, light);
    }

    /** Membros soltos: cada um responde ao tranco com sua propria folga. */
    private static void limp(Model k, double swing, double sway) {
        for (Model.Part p : k.parts.values()) {
            if (p.name.equals("corpo") || p.name.equals("chapeu")) continue;
            int h = p.name.hashCode() * 0x9E3779B1 >>> 8;
            double u = .45 + (h & 15) / 20., v = ((h >> 4 & 15) - 7.5) / 7.5;
            p.rx += (float) (swing * u * ((h >> 9 & 1) * 2 - 1) * .8);
            p.rz += (float) (sway * v * .9 + v * 9);
        }
    }

    /**
     * Cinematica inversa simples: cada pe procura o chao debaixo dele, o corpo desce ate o mais baixo
     * alcancar e os outros encolhem; quadrupedes ainda inclinam o tronco na ladeira.
     */
    private static void plant(Model k, World w, ClientEntity e, double a, float yaw, double scale) {
        if (e.type.move != EntityType.Move.CHAO || e.flag(Entity.F_SENTADO) || Math.abs(e.y - e.oy) > .06) return;
        boolean four = k.parts.containsKey("pe3");
        String[] feet = four ? FOUR : TWO;
        double c = Math.cos(Math.toRadians(yaw)), n = Math.sin(Math.toRadians(yaw)), low = 0, x = e.px(a), y = e.py(a), z = e.pz(a);
        double[] h = new double[feet.length];
        for (int i = 0; i < h.length; i++) {
            Model.Part p = k.parts.get(feet[i]);
            if (p == null) return;
            double fx = p.px * scale, fz = p.pz * scale;
            h[i] = ground(w, x + fx * c - fz * n, y, z + fx * n + fz * c) - y;
            low = Math.min(low, h[i]);
        }
        low = Math.max(low, four ? -.22 : -.3);
        double tilt = 0;
        if (four) {
            double run = Math.max(.3, (k.parts.get("pe0").pz - k.parts.get("pe2").pz) * scale);
            tilt = MathX.clamp((h[0] + h[1] - h[2] - h[3]) / 2 / run, -.45, .45);
        }
        for (Model.Part p : k.parts.values()) {
            if (p.parent != null) continue;
            p.dy += (float) (low / scale + tilt * p.pz * .5);
        }
        for (int i = 0; i < h.length; i++) {
            Model.Part p = k.parts.get(feet[i]);
            p.dy += (float) ((MathX.clamp(h[i], low, .3) - low) / scale - tilt * p.pz * .5);
        }
        k.rot("corpo", -Math.toDegrees(Math.atan(tilt)) * .5, 0, 0);
    }

    private static final String[] FOUR = {"pe0", "pe1", "pe2", "pe3"}, TWO = {"pernaE", "pernaD"};

    /** Topo da caixa de colisao mais alta sob o ponto, ate meio bloco acima ou abaixo de y. */
    private static double ground(World w, double x, double y, double z) {
        int bx = MathX.floor(x), bz = MathX.floor(z);
        double fx = x - bx, fz = z - bz, best = y - .5;
        boolean any = false;
        for (int by = MathX.floor(y - .5); by <= MathX.floor(y + .3); by++)
            for (float[] q : w.collision(bx, by, bz)) {
                double t = by + q[4];
                if (fx < q[0] || fx > q[3] || fz < q[2] || fz > q[5] || t > y + .56 || t < best) continue;
                best = t;
                any = true;
            }
        return any ? best : y;
    }

    private static double wave(double v) { return Math.sin(v); }

    private void pose(Model k, ClientEntity e, double a, double time, float turn, float pitch) {
        double w = MathX.lerp(e.oWalk, e.walk, a) * 3.2, p = MathX.lerp(e.oPace, e.pace, a), sw = wave(w) * p, cw = Math.cos(w) * p;
        double hit = e.swing > 0 ? Math.sin(Math.PI * (e.swing - a) / 8) : 0, idle = wave(time * 1.7 + e.id), roar = e.roar > 0 ? 1 : 0;
        k.rot("cabeca", pitch, -turn, 0);
        switch (e.type) {
            case PORCO, VACA, CAPIVARA, ANTA, TAMANDUA, ONCA, PANTERA, LOBO_GUARA, JACARE, TARTARUGA, ESPINHACO -> {
                double amp = e.type == EntityType.TARTARUGA || e.type == EntityType.JACARE ? 24 : 38;
                k.rot("pe0", sw * amp, 0, 0);
                k.rot("pe3", sw * amp, 0, 0);
                k.rot("pe1", -sw * amp, 0, 0);
                k.rot("pe2", -sw * amp, 0, 0);
                k.shift("corpo", 0, Math.abs(cw) * .025, 0);
                k.shift("cabeca", 0, Math.abs(cw) * .025 + idle * .008, hit * .16);
                k.rot("cabeca", -hit * 22, 0, 0);
                k.rot("cauda", e.type == EntityType.VACA ? 0 : idle * 5, wave(time * 2.3 + e.id) * (e.type == EntityType.JACARE ? 8 + p * 18 : 14), 0);
                k.rot("cauda2", e.type == EntityType.JACARE ? 0 : 24 + idle * 8, wave(time * 2.3 + e.id - .8) * 18, 0);
                k.rot("tromba", 12 + idle * 14, 0, 0);
                k.rot("boca", 2 + hit * 34 + Math.max(0, wave(time * .35 + e.id) - .93) * 260, 0, 0);
                k.shift("lingua", 0, 0, Math.max(-.12, wave(time * 5 + e.id) * wave(time * .6 + e.id) * .16));
                if (e.type == EntityType.ONCA || e.type == EntityType.PANTERA) {
                    k.rot("cauda", -30, 0, 0);
                    if (e.flag(Entity.F_BRAVO)) {
                        // espreita: corpo baixo
                        k.shift("corpo", 0, -.06, 0);
                        k.shift("cabeca", 0, -.14, .04);
                    }
                }
            }
            case MACACO -> {
                k.rot("bracoE", sw * 55 - 12, 0, 8);
                k.rot("bracoD", -sw * 55 - 12 - hit * 80, 0, -8);
                k.rot("pernaE", -sw * 45, 0, 0);
                k.rot("pernaD", sw * 45, 0, 0);
                k.rot("cauda", -18, wave(time * 2 + e.id) * 22, 0);
                k.rot("cabeca", 0, 0, idle * 6);
            }
            case ARARA, TUCANO, CARCARA_CINZA -> {
                double dy = e.y - e.oy;
                boolean air = Math.abs(dy) > .01 || p > .25;
                double f = air ? wave(time * 17 + e.id) * 52 - 6 : 0;
                if (air) {
                    k.rot("asaE", 0, 0, f);
                    k.rot("asaD", 0, 0, -f);
                    k.rot("asaE2", 0, 0, wave(time * 17 + e.id - .9) * 34);
                    k.rot("asaD2", 0, 0, -wave(time * 17 + e.id - .9) * 34);
                    k.rot("corpo", 18, 0, 0);
                    k.rot("pe0", 60, 0, 0);
                    k.rot("pe1", 60, 0, 0);
                } else {
                    // asas dobradas junto ao corpo
                    k.rot("asaE", 0, -70, -78);
                    k.rot("asaD", 0, 70, 78);
                    k.rot("asaE2", 0, -8, 0);
                    k.rot("asaD2", 0, 8, 0);
                    k.shift("asaE", 0, .06, .05);
                    k.shift("asaD", 0, .06, .05);
                    k.rot("cauda", 18 + idle * 3, 0, 0);
                    k.rot("pe0", sw * 40, 0, 0);
                    k.rot("pe1", -sw * 40, 0, 0);
                    k.rot("cabeca", 0, wave(time * .7 + e.id) * 24, 0);
                }
            }
            case PEIXE, PEIXE_BREU -> {
                double f = wave(time * (6 + p * 8) + e.id);
                k.rot("corpo", 0, f * 6, 0);
                k.rot("cauda", 0, f * 30, 0);
                k.rot("boca", 10 + idle * 8 + hit * 30, 0, 0);
                k.rot("isca", idle * 10, f * 6, 0);
            }
            case SAPO -> {
                double hop = Math.min(1, Math.abs(e.y - e.oy) * 5);
                k.rot("pe2", hop * 70, 0, 0);
                k.rot("pe3", hop * 70, 0, 0);
                k.rot("corpo", -hop * 14, 0, 0);
                double c = Math.max(0, wave(time * 5 + e.id));
                k.shift("papo", 0, -c * .02, c * .05);
            }
            case TOCO_VIVO, BRASINO, FORNALHEIRO, CASCA_OCA, GUARDIAO_BURITI, SENHOR_BRASEIRO -> {
                biped(k, sw, idle, hit, e.type.h > 2 ? 26 : 40);
                if (e.type == EntityType.CASCA_OCA) k.rot("bracoD", -50, 0, 0);
                if (e.type == EntityType.TOCO_VIVO && e.flag(Entity.F_DISFARCE)) {
                    k.shift("corpo", 0, -.3, 0);
                    k.shift("bracoE", -.3, -.45, 0);
                    k.shift("bracoD", .3, -.45, 0);
                    k.shift("pernaE", 0, -.4, 0);
                    k.shift("pernaD", 0, -.4, 0);
                }
                if (e.type == EntityType.GUARDIAO_BURITI) for (int i = 0; i < 9; i++) k.rot("folha" + i, 8 + wave(time * 1.4 + i) * 6, i * 40, 0);
                k.rot("capa", 6 + p * 24 + idle * 4, 0, 0);
                k.shift("chama", 0, Math.abs(wave(time * 9)) * .03, 0);
                k.rot("chama", wave(time * 7) * 5, time * 90 % 360, wave(time * 8.3) * 5);
                if (roar > 0) {
                    k.rot("bracoE", -140, 0, 24);
                    k.rot("bracoD", -140, 0, -24);
                    k.rot("cabeca", -30, 0, 0);
                }
            }
            case VULTO, ALMA_PENADA, MAE_BREU -> {
                double fl = wave(time * 1.8 + e.id) * .08;
                for (Model.Part q : k.parts.values()) if (q.parent == null) q.dy += (float) (fl + .06);
                k.rot("corpo", p * 14, 0, 0);
                k.rot("barra", p * 30 + wave(time * 3) * 8, 0, 0);
                double r = e.flag(Entity.F_BRAVO) ? -75 : -10;
                k.rot("bracoE", r + idle * 7 - hit * 60, 0, 6);
                k.rot("bracoD", r - idle * 7 - hit * 60, 0, -6);
                for (int i = 2; i < 6; i++) k.rot("tentaculo" + i, -20 + wave(time * 2.2 + i) * 16 - hit * 40, 0, (i % 2 == 0 ? 1 : -1) * (24 + wave(time * 1.7 + i * 2) * 12));
                if (roar > 0) {
                    k.rot("bracoE", -120, 0, 0);
                    k.rot("bracoD", -120, 0, 0);
                }
            }
            case LAMACENTO -> {
                double q = wave(time * 3 + e.id) * .04 + cw * .03;
                k.shift("corpo", 0, q, 0);
                k.rot("corpo", hit * 16, 0, wave(time * 2 + e.id) * 2);
            }
            case MARIPOSA_LUME -> {
                double f = wave(time * 13 + e.id) * 46;
                k.rot("asaE", 0, 0, f);
                k.rot("asaD", 0, 0, -f);
            }
            default -> {
                boolean run = e.flag(Entity.F_CORRENDO), sneak = e.flag(Entity.F_AGACHADO);
                biped(k, sw, idle, hit, run ? 58 : 40);
                if (e.flag(Entity.F_SENTADO)) {
                    double r = wave(time * 3.4);
                    for (String q : new String[]{"corpo", "cabeca", "bracoE", "bracoD", "pernaE", "pernaD"}) k.shift(q, 0, -.42, -.12);
                    k.rot("pernaE", -84, 14, 0);
                    k.rot("pernaD", -84, -14, 0);
                    k.rot("bracoE", -58 + r * 16, 0, 0);
                    k.rot("bracoD", -58 - r * 16, 0, 0);
                } else if (sneak) {
                    k.rot("corpo", 22, 0, 0);
                    k.shift("corpo", 0, -.08, -.1);
                    k.shift("cabeca", 0, -.2, .1);
                    k.shift("bracoE", 0, -.18, .08);
                    k.shift("bracoD", 0, -.18, .08);
                }
                if (e.flag(Entity.F_BLOQUEIO)) {
                    boolean right = e.held >= 0 && e.held < Items.count() && Items.of(e.held).kind == Item.Kind.ESCUDO;
                    k.rot(right ? "bracoD" : "bracoE", -66, right ? -24 : 24, 0);
                    k.rot(right ? "bracoE" : "bracoD", -20, 0, 0);
                }
                if (e.held >= 0 && hit == 0) k.rot("bracoD", -14, 0, 0);
                if (e.off >= 0 && e.off < Items.count() && Items.of(e.off).emitsLight()) k.rot("bracoE", -52, 0, 0);
                if (e.held >= 0 && e.held < Items.count() && Items.of(e.held).emitsLight() && hit == 0) k.rot("bracoD", -40, 0, 0);
                if (e.revive > 0) {
                    k.rot("bracoE", -150, 0, 18);
                    k.rot("bracoD", -150, 0, -18);
                }
            }
        }
    }

    private static void biped(Model k, double sw, double idle, double hit, double amp) {
        k.rot("bracoE", sw * amp, 0, 3 + idle * 1.6);
        k.rot("bracoD", -sw * amp - hit * 95, hit * 20, -3 - idle * 1.6);
        k.rot("pernaE", -sw * amp, 0, 0);
        k.rot("pernaD", sw * amp, 0, 0);
        k.rot("corpo", 0, hit * 10, 0);
    }

    static Mat4 at(Model k, String part) {
        Model.Part p = k.parts.get(part);
        return p == null ? null : new Mat4().set(p.m);
    }

    private void held(Batch b, Model k, ClientEntity e, int light) {
        b.color = -1;
        b.light = light;
        double drop = switch (e.type) {
            case MACACO -> -.36;
            default -> -.56;
        };
        for (int side = 0; side < 2; side++) {
            int id = side == 0 ? e.held : e.off;
            Mat4 m = at(k, side == 0 ? "bracoD" : "bracoE");
            if (id < 0 || id >= Items.count() || m == null) continue;
            Item i = Items.of(id);
            b.glow = ItemModels.hot(i) ? Batch.HOT : 0;
            boolean guard = i.kind == Item.Kind.ESCUDO && e.flag(Entity.F_BLOQUEIO);
            m.translate(0, drop, .06);
            // na guarda o escudo cobre a frente do braco erguido
            if (guard) m.translate(side == 0 ? .1 : -.1, -.1, 0).rotX(90).scale(.95, .95, .95);
            else if (!items.flat(i)) m.translate(0, -.02, .14).rotY(20).scale(.28, .28, .28);
            else if (i.kind == Item.Kind.ESCUDO) m.translate(side == 0 ? -.1 : .1, .1, .06).rotY(side == 0 ? -80 : 80).scale(.85, .85, .85);
            else if (tool(i)) m.translate(0, .02, .3).rotY(-90).rotZ(-8).scale(.85, .85, .85);
            else m.translate(0, -.02, .14).rotY(-90).scale(.42, .42, .42);
            items.draw(b, m, i);
        }
        b.glow = 0;
    }

    static boolean tool(Item i) {
        return i.kind == Item.Kind.FERRAMENTA || i.kind == Item.Kind.ARMA || i.kind == Item.Kind.ARCO || i.kind == Item.Kind.MAGIA || i.kind == Item.Kind.ESCUDO;
    }

    private void armor(Batch b, Model k, ClientEntity e, int light, float r, float g, float bl) {
        int layer = tex.get("s_liso"), scale = tex.get("s_escama");
        for (int s = 0; s < 4; s++) {
            int id = e.armor[s];
            if (id < 0 || id >= Items.count()) continue;
            Item i = Items.of(id);
            int m = 0;
            for (int q = 0; q < Items.ARMOR_KEY.length; q++) if (i.key.endsWith("_" + Items.ARMOR_KEY[q])) m = q;
            int c = METAL[Math.min(m, METAL.length - 1)], dark = shade(c, .7);
            b.light = light;
            int skin = m == 0 ? layer : scale;
            switch (s) {
                case 0 -> {
                    plate(b, at(k, "cabeca"), 0, .4, -.02, .5, .18, .5, skin, c, r, g, bl);
                    plate(b, at(k, "cabeca"), 0, .24, -.21, .5, .34, .1, skin, c, r, g, bl);
                    plate(b, at(k, "cabeca"), 0, .32, .23, .5, .06, .04, layer, dark, r, g, bl);
                    plate(b, at(k, "cabeca"), 0, .52, -.02, .08, .1, .42, layer, m >= 3 ? 0xf2c14e : dark, r, g, bl);
                }
                case 1 -> {
                    plate(b, at(k, "corpo"), 0, .38, 0, .56, .52, .34, skin, c, r, g, bl);
                    plate(b, at(k, "corpo"), 0, .42, .175, .2, .2, .02, layer, dark, r, g, bl);
                    plate(b, at(k, "bracoE"), .01, -.05, 0, .24, .22, .28, skin, c, r, g, bl);
                    plate(b, at(k, "bracoD"), -.01, -.05, 0, .24, .22, .28, skin, c, r, g, bl);
                }
                case 2 -> {
                    plate(b, at(k, "corpo"), 0, .06, 0, .55, .14, .32, layer, dark, r, g, bl);
                    plate(b, at(k, "pernaE"), 0, -.24, 0, .26, .4, .28, skin, c, r, g, bl);
                    plate(b, at(k, "pernaD"), 0, -.24, 0, .26, .4, .28, skin, c, r, g, bl);
                }
                default -> {
                    plate(b, at(k, "pernaE"), 0, -.61, .02, .27, .24, .33, skin, c, r, g, bl);
                    plate(b, at(k, "pernaD"), 0, -.61, .02, .27, .24, .33, skin, c, r, g, bl);
                }
            }
        }
    }

    private static int shade(int c, double k) { return (int) ((c >> 16 & 255) * k) << 16 | (int) ((c >> 8 & 255) * k) << 8 | (int) ((c & 255) * k); }

    private static void plate(Batch b, Mat4 m, double x, double y, double z, double w, double h, double d, int layer, int c, float r, float g, float bl) {
        b.color = Batch.rgb(Math.min(255, (int) ((c >> 16 & 255) * r)) << 16 | Math.min(255, (int) ((c >> 8 & 255) * g)) << 8 | Math.min(255, (int) ((c & 255) * bl)));
        b.box(m, (float) (x - w / 2), (float) (y - h / 2), (float) (z - d / 2), (float) (x + w / 2), (float) (y + h / 2), (float) (z + d / 2), layer, layer, layer, false);
    }

    /** Boneco do proprio jogador na tela de inventario ou no menu. */
    void portrait(Batch b, Mat4 root, ClientEntity e, double time, float turn, float pitch) {
        Model k = e.type == EntityType.JOGADOR ? player(e.name) : models.get(e.type);
        k.rest();
        pose(k, e, 1, time, turn, pitch);
        k.pose(root);
        k.draw(b, -1, 1, 1, 1, 1);
        if (e.type == EntityType.JOGADOR) armor(b, k, e, -1, 1, 1, 1);
        held(b, k, e, -1);
    }
}
