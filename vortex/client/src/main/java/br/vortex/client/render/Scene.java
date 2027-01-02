package br.vortex.client.render;

import br.vortex.client.Settings;
import br.vortex.client.engine.Mat4;
import br.vortex.client.world.Cine;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.ClientWorld;
import br.vortex.client.world.Particles;
import br.vortex.client.world.PlayerController;
import br.vortex.client.world.Session;
import br.vortex.combat.Effect;
import br.vortex.entity.EntityType;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.server.WorldEvent;
import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Fruit;
import br.vortex.world.World;

/** Monta cada quadro a partir da sessao: camera, luzes, entidades, mao, clima. */
public final class Scene {
    public final Renderer renderer;
    final EntityRenderer ents;
    /** Boneco das telas de aparencia. */
    public final Figure figure;
    public final View view = new View();
    /** 0 primeira pessoa, 1 atras, 2 de frente. */
    public int camera;
    public boolean hideHand;
    private int serial = -1;
    private double swayX, swayY, equip = 1, bobAmp, fovNow = 75, heat, exposure = 1, buried;
    private Item last;
    private Biome biome = Biome.values()[0];
    private double biomeAge;
    private final int[] fx = new int[8];

    public Scene(Renderer r) {
        renderer = r;
        ents = new EntityRenderer(r.tex);
        figure = new Figure(ents);
        String[] k = {"fx_ponto", "fx_ponto", "fx_brilho", "fx_fumaca", "fx_chama", "fx_coracao", "fx_estrela", "fx_gota"};
        for (int i = 0; i < 8; i++) fx[i] = r.tex.get(k[i]);
    }

    /** Ha luz do dia a alguns passos? Sem ela, o que passa do alcance de visao e escuridao, nao ceu. */
    private static boolean daylight(World world, double x, double y, double z) {
        for (int dy = -1; dy <= 2; dy++) for (int dz = -2; dz <= 2; dz++) for (int dx = -2; dx <= 2; dx++)
            if (world.skyLight(MathX.floor(x) + dx * 7, MathX.floor(y) + dy * 7, MathX.floor(z) + dz * 7) > 0) return true;
        return false;
    }

    /** Recua a camera, sem atravessar parede. */
    private static void orbit(World world, View v, double d) {
        double ya = Math.toRadians(v.yaw), pa = Math.toRadians(v.pitch), dx = Math.sin(ya) * Math.cos(pa), dy = Math.sin(pa), dz = -Math.cos(ya) * Math.cos(pa);
        World.Hit hit = world.raycast(v.x, v.y, v.z, dx, dy, dz, d + .3, true);
        if (hit != null) d = Math.max(.1, hit.dist() - .3);
        v.x += dx * d;
        v.y += dy * d;
        v.z += dz * d;
    }

    public void forget() { serial = -1; }

    /** a = fracao do tick; dt em segundos. */
    public void render(Session s, Settings o, double a, double dt, int w, int h) {
        PlayerController me = s.me;
        ClientWorld world = s.world;
        View v = view;
        if (serial != s.worldSerial * 31 + System.identityHashCode(s)) {
            serial = s.worldSerial * 31 + System.identityHashCode(s);
            renderer.sections.reset(world);
            renderer.settle();
        }
        v.time += dt;
        v.solid.clear();
        v.blend.clear();
        v.hand.clear();
        v.shade.clear();
        v.lights.clear();

        // ---- camera
        double walk = MathX.lerp(s.self == null ? 0 : s.self.oWalk, s.self == null ? 0 : s.self.walk, a) * 3.2, want = me.onGround && !me.flying && s.self != null ? s.self.pace : 0;
        bobAmp += (want - bobAmp) * Math.min(1, dt * 9);
        double bob = o.bob ? bobAmp : 0;
        v.x = me.px(a);
        v.y = me.py(a) + me.peye(a) + Math.abs(Math.sin(walk)) * .055 * bob;
        v.z = me.pz(a);
        v.yaw = me.yaw;
        v.pitch = me.pitch;
        v.roll = Math.sin(walk) * .35 * bob;
        v.pitch -= (s.oJolt + (s.jolt - s.oJolt) * a) * (o.shake ? 1 : .3);
        if (s.mount != 0) v.roll += s.hull.lean * .35;
        if (o.shake && s.shake > 0) {
            v.roll += Math.sin(v.time * 61) * s.shake * 2.6;
            v.pitch += Math.sin(v.time * 47) * s.shake * 1.4;
        }
        Cine cine = s.cine;
        double away = cine.away(a), low = cine.low(a);
        v.y -= low * .95;
        v.pitch -= low * 34;
        v.roll += low * 9;
        if (away > 0) {
            // cena: a camera sai dos olhos, sobe e da a volta devagar no corpo
            boolean nap = cine.kind == Cine.Kind.SONO;
            double fx = nap ? cine.bedX : me.px(a), fy = nap ? cine.bedY + .5 : me.py(a) + .35, fz = nap ? cine.bedZ : me.pz(a), seat = camera > 0 ? 1 : away;
            v.x += (fx - v.x) * seat;
            v.y += (fy - v.y) * seat;
            v.z += (fz - v.z) * seat;
            v.yaw += cine.orbit(a) + (nap ? 30 * away : 0);
            v.pitch += (34 - v.pitch) * away;
            v.roll *= 1 - away;
            orbit(world, v, camera > 0 ? 4.2 : 4 * away);
        } else if (camera > 0) {
            if (camera == 2) {
                v.yaw += 180;
                v.pitch = -v.pitch;
            }
            orbit(world, v, 4.2);
        }
        v.submerged = camera == 0 ? me.submerged(world, a) : 0;
        double fov = o.fov * (me.running ? 1.09 : 1) * (s.charge > 0 ? 1 - s.charge * .16 : 1) * (s.effect(Effect.VELOCIDADE) > 0 ? 1.05 : 1) * (v.submerged > 0 ? .94 : 1) + s.portal * 14 * Math.sin(v.time * 3);
        fovNow += (fov - fovNow) * Math.min(1, dt * 9);
        v.fov = fovNow;
        renderer.camera(v);

        // ---- clima e olhos
        int bx = MathX.floor(v.x), by = MathX.floor(v.y), bz = MathX.floor(v.z);
        if ((biomeAge -= dt) <= 0) {
            biomeAge = .5;
            if (world.loaded(bx, bz)) biome = world.biome(bx, bz);
        }
        renderer.sky.update(s.time + a + cine.lapse(a), s.rain, biome, s.env.event() == WorldEvent.LUA_BRASA.ordinal(), dt);
        v.waterTint = switch (biome.name()) {
            case "ALAGADOS", "MANGUE" -> 0x4a6a48;
            case "MAR", "COSTA" -> 0x2a8aa8;
            case "MATA_NEBLINA", "MATA_YBYRA" -> 0x2f6a62;
            default -> 0x2a7596;
        };
        v.wet = s.rain;
        v.flash = o.shake ? s.flash : s.flash * .4;
        v.wind = 1 + s.rain * 1.6;
        double k = Math.min(1, dt * 2.2), sk = world.skyLight(bx, by, bz) / 15.0;
        exposure += ((world.dim == 1 ? 1 : Math.pow(sk, 1.5)) - exposure) * k;
        v.skyExposure = exposure;
        buried += ((exposure < .02 && world.dim == 0 && !daylight(world, v.x, v.y, v.z) ? 1 : 0) - buried) * k;
        v.buried = buried;
        v.blockExposure += (world.blockLight(bx, by, bz) / 15.0 - v.blockExposure) * k;
        v.hurt = Math.max(s.hurtTime, s.survival() && s.stats.hp() < 6 && !s.dead ? .25 + .15 * Math.sin(v.time * 5) : 0);
        heat += ((s.stats.temp() > 75 || v.submerged == 2 ? 1 : world.dim == 1 ? .5 : 0) - heat) * k;
        v.heat = heat;
        v.portal = s.portal;
        v.sepia = s.dead ? cine.kind == Cine.Kind.MORTE ? Math.min(.85, cine.t(a) / 34) : .85 : 0;
        v.minLight = .006 + o.brightness / 100.0 * .03 + (cine.kind == Cine.Kind.SONO ? .05 * away : 0);

        v.ripples = s.ripples.pack(v.x, v.z, a);
        ents.physics = o.physics;

        // ---- entidades
        double far = renderer.quality().view * 16 * .8;
        for (br.vortex.client.world.Treefall t : s.falls) ents.tree(v.solid, world, t, a, v.x, v.y, v.z);
        ents.drops.sweep(world, s.entities, s.ghost() ? null : s.self, dt);
        ents.drops.ghosts(v.solid, a, v.x, v.y, v.z, v.time, o.physics);
        for (ClientEntity e : s.entities.values()) {
            double dx = e.px(a) - v.x, dy = e.py(a) - v.y, dz = e.pz(a) - v.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (d > (e.type.living() || e.type == EntityType.CANOA ? far : 40)) continue;
            glowOf(e, a);
            if (dx * renderer.forward[0] + dy * renderer.forward[1] + dz * renderer.forward[2] < -6 && d > 8) continue;
            ents.draw(v.solid, world, e, a, v.x, v.y, v.z, v.time);
        }
        if (s.self != null && s.spawned && !s.ghost()) {
            glowOf(s.self, a);
            boolean nap = cine.kind == Cine.Kind.SONO;
            double bed = nap ? cine.lean(a) : 0, lx = 0, ly = 0, lz = 0;
            if (nap) {
                // o corpo vai ate a rede e deita ao comprido dela
                double go = Math.min(1, cine.t(a) / 12);
                lx = (cine.bedX - s.self.px(a) + .85 * bed) * go;
                ly = (cine.bedY + (world.block(MathX.floor(cine.bedX), MathX.floor(cine.bedY), MathX.floor(cine.bedZ)) == Blocks.SACO_DORMIR ? .06 : .3) * bed - s.self.py(a)) * go;
                lz = (cine.bedZ - s.self.pz(a)) * go;
                s.self.bodyYaw = s.self.oBodyYaw = s.self.yaw = s.self.oyaw = -90;
                s.self.pitch = s.self.opitch = 0;
                s.self.held = s.self.off = -1;
            }
            s.self.recline = cine.lean(a);
            ents.draw(camera > 0 || away > .25 ? v.solid : v.shade, world, s.self, a, v.x - lx, v.y - ly, v.z - lz, v.time);
        }
        particles(s.particles, world, a);
        cracks(s);
        rain(world, s.rain, renderer.quality().particles);
        if (camera == 0 && !hideHand && !s.ghost() && !s.dead && s.joined && !cine.holds()) hand(s, a, dt, walk, bob);
        renderer.sections.update(v.x, v.y, v.z, 5);
        renderer.render(v, w, h, dt);
    }

    /** O proprio personagem de corpo inteiro, tres blocos a frente da camera, com o que veste e segura. */
    public Batch figure(Session s, float turn, Batch b) {
        b.clear();
        ClientEntity e = s.self;
        if (e == null) return b;
        float yaw = e.yaw, oyaw = e.oyaw, body = e.bodyYaw, obody = e.oBodyYaw, pitch = e.pitch, opitch = e.opitch;
        e.yaw = e.oyaw = e.bodyYaw = e.oBodyYaw = 180 + turn;
        e.pitch = e.opitch = 0;
        ents.draw(b, s.world, e, 1, e.x, e.y + .98, e.z - 3, view.time);
        e.yaw = yaw;
        e.oyaw = oyaw;
        e.bodyYaw = body;
        e.oBodyYaw = obody;
        e.pitch = pitch;
        e.opitch = opitch;
        // luz de vitrine: a mochila aberta no escuro continua mostrando a roupa
        for (int i = 8; i < b.data().n; i += 9) b.data().a[i] = 0xff000000;
        return b;
    }

    /** Paisagem do menu, sem jogador. */
    public void panorama(br.vortex.client.Panorama p, double dt, int w, int h) {
        View v = view;
        if (serial != System.identityHashCode(p)) {
            serial = System.identityHashCode(p);
            renderer.sections.reset(p.world);
            renderer.settle();
        }
        v.time += dt;
        for (Batch b : new Batch[]{v.solid, v.blend, v.hand, v.shade}) b.clear();
        v.lights.clear();
        v.x = p.x;
        v.y = p.y + Math.sin(v.time * .3) * .15;
        v.z = p.z;
        v.yaw = p.turn;
        v.pitch = 6;
        v.roll = v.wet = v.flash = v.hurt = v.portal = v.heat = v.sepia = v.blockExposure = 0;
        v.fov = 68;
        v.submerged = 0;
        v.skyExposure = 1;
        v.buried = 0;
        v.minLight = .018;
        renderer.sky.update(p.time, 0, p.world.loaded((int) p.x, (int) p.z) ? p.world.biome(MathX.floor(p.x), MathX.floor(p.z)) : biome, false, dt);
        renderer.sections.update(v.x, v.y, v.z, 6);
        renderer.render(v, w, h, dt);
    }

    /** Luz de quem carrega fogo, ou da propria criatura. */
    private void glowOf(ClientEntity e, double a) {
        double x = e.px(a), y = e.py(a), z = e.pz(a), yaw = Math.toRadians(e.yaw), fl = 1 + Math.sin(view.time * 11 + e.id) * .035 + Math.sin(view.time * 23.7 + e.id) * .025;
        if (e.type == EntityType.JOGADOR || e.held >= 0 && e.type.cat == EntityType.Cat.NPC) {
            for (int s = 0; s < 2; s++) {
                int id = s == 0 ? e.held : e.off;
                if (id < 0 || id >= Items.count() || !Items.of(id).emitsLight()) continue;
                // a luz fica na mao, a frente e ao lado do corpo
                double side = s == 0 ? .38 : -.38;
                torch(Items.of(id), x - Math.sin(yaw) * .5 - Math.cos(yaw) * side, y + 1.25, z + Math.cos(yaw) * .5 - Math.sin(yaw) * side, fl);
            }
        } else if (e.type == EntityType.ITEM && e.data >= 0 && Items.of(e.data).emitsLight()) torch(Items.of(e.data), x, y + .4, z, fl * .7);
        else switch (e.type) {
            case LUME -> light(x, y + .2, z, 8, .5, 1.2, 1.25);
            case BRASA -> light(x, y + .2, z, 9, 1.6, .7, .2);
            case BRASINO -> light(x, y + 1, z, 7, 1.1 * fl, .5, .14);
            case MARIPOSA_LUME -> light(x, y + .4, z, 7, .4, .95, .75);
            case SENHOR_BRASEIRO -> light(x, y + 3, z, 16, 2 * fl, .8, .2);
            case FORNALHEIRO -> light(x, y + 1.2, z, 9, 1.4 * fl, .6, .16);
            case PEIXE_BREU -> light(x, y + .7, z, 6, .3, .8, .85);
            case MAE_BREU -> light(x, y + 2, z, 11, .8, .4, 1.3);
            default -> { }
        }
        if (e.revive > 0) light(x, y + 1.2, z, 12, 2, 1.5, .7);
    }

    private void torch(Item i, double x, double y, double z, double k) {
        int m = Math.max(i.lr, Math.max(i.lg, i.lb));
        double q = k * 2.3 * Math.pow(m / 15.0, 1.2);
        light(x, y, z, 3 + m * .95, q * Math.pow(i.lr / (double) m, 1.5), q * Math.pow(i.lg / (double) m, 1.5), q * Math.pow(i.lb / (double) m, 1.5));
    }

    private void light(double x, double y, double z, double r, double lr, double lg, double lb) { view.lights.add(new View.Light(x, y, z, r, lr, lg, lb)); }

    private void particles(Particles q, World world, double a) {
        Batch b = view.blend;
        for (Particles.P p : q.list) {
            float x = (float) (MathX.lerp(p.px, p.x, a) - view.x), y = (float) (MathX.lerp(p.py, p.y, a) - view.y), z = (float) (MathX.lerp(p.pz, p.z, a) - view.z);
            float t = p.age + (float) a, size = Math.max(0, p.size + p.grow * t);
            if (size <= 0 || x * renderer.forward[0] + y * renderer.forward[1] + z * renderer.forward[2] < 0) continue;
            double fade = Math.min(1, (p.life - t) / (p.life * .35)) * Math.min(1, (t + 1) / 3) * p.alpha;
            b.glow = p.glow ? Batch.GLOW : 0;
            b.light = p.glow ? -1 : EntityRenderer.light(world, p.x, p.y, p.z);
            if (p.cube) rubble(p, x, y, z, a, Math.min(1, (p.life - t) / 12), world);
            else if (p.look == Particles.Look.BLOCO) {
                Block k = Blocks.of(p.texture);
                boolean tint = k.key.startsWith("grama") || k.key.equals("folha_mata");
                b.color = Batch.rgba(tint ? biome.grass : 0xffffff, 1);
                bit(b, x, y, z, size, p.spin, renderer.tex.block[k.id * 3 + (k.key.startsWith("grama") ? 0 : 2)], p.u, p.v);
            } else {
                b.color = Batch.rgba(p.color, fade);
                b.sprite(x, y, z, size, p.spin, renderer.right, renderer.up, fx[p.look.ordinal()]);
            }
        }
        b.glow = 0;
        b.color = -1;
    }

    /** Caco com volume, no lote opaco: recebe sombra e projeta a sua. */
    private void rubble(Particles.P p, float x, float y, float z, double a, double k, World world) {
        Batch b = view.solid;
        Block q = Blocks.of(p.texture);
        boolean grass = q.key.startsWith("grama");
        // o ponto pode estar encostado em um bloco opaco, que nao tem luz: olha um pouco acima
        b.light = EntityRenderer.light(world, p.x, p.y + .12, p.z);
        b.glow = q.isLight() ? Batch.GLOW : 0;
        float s = (float) (p.size * k), u = p.u, v = p.v;
        Mat4 m = new Mat4().translate(x, y - p.size * (1 - k), z).rotY(MathX.lerp(p.ory, p.ry, a)).rotX(MathX.lerp(p.orx, p.rx, a));
        float[] c = new float[12];
        for (int d = 0; d < 6; d++) {
            for (int i = 0; i < 4; i++) for (int j = 0; j < 3; j++) c[i * 3 + j] = (Mesher.CORNER[d][i][j] * 2 - 1) * s;
            boolean top = grass && d == 3;
            b.color = Batch.rgba(top || q.key.equals("folha_mata") ? biome.grass : 0xffffff, 1);
            b.quad(m, c, renderer.tex.block[q.id * 3 + (top ? 0 : 2)], u, v, u + .22f, v + .22f);
        }
        b.color = -1;
        b.glow = 0;
    }

    /** Pedacinho da textura do bloco virado para a camera. */
    private void bit(Batch b, float x, float y, float z, float s, float spin, int layer, float u, float v) {
        float c = (float) Math.cos(spin) * s, n = (float) Math.sin(spin) * s;
        float[] r = renderer.right, q = renderer.up, p = new float[12];
        float[][] k = {{-1, -1}, {1, -1}, {1, 1}, {-1, 1}};
        for (int i = 0; i < 4; i++) {
            float e = k[i][0] * c - k[i][1] * n, f = k[i][0] * n + k[i][1] * c;
            p[i * 3] = x + r[0] * e + q[0] * f;
            p[i * 3 + 1] = y + r[1] * e + q[1] * f;
            p[i * 3 + 2] = z + r[2] * e + q[2] * f;
        }
        b.quad(ID, p, layer, u, v, u + .19f, v + .19f);
    }

    private static float[][] fruit(ClientWorld w, World.Hit h, int st) {
        String key = Blocks.of(st).key.substring(6);
        double[] o = w.hook(st, h.x(), h.y(), h.z());
        boolean flower = Fruit.stage(st) == Fruit.FLOR;
        Clay.Solid q = Solids.hung(key, Fruit.stage(st));
        float s = (float) o[4] / (flower ? Fruit.SIZE[Fruit.FLOR] : 1), r = Math.max(Math.max(-q.x0, q.x1), Math.max(-q.z0, q.z1)) * s + .02f;
        float x = (float) o[0] - h.x(), y = (float) o[1] - h.y(), z = (float) o[2] - h.z(), low = y + (q.y0 - (flower || Solids.palm(key) ? 0 : q.top)) * s - .02f;
        return new float[][]{{x - r, low, z - r, x + r, y, z + r}};
    }

    private static final Mat4 ID = new Mat4();

    private void cracks(Session s) {
        World.Hit h = s.aim;
        Batch b = view.blend;
        if (h == null || s.aimEntity != null || hideHand || s.cine.holds()) return;
        int st = s.world.get(h.x(), h.y(), h.z());
        Block k = Blocks.of(st);
        Mat4 m = new Mat4().translate(h.x() - view.x, h.y() - view.y, h.z() - view.z);
        float[][] boxes = k.outline(st >> 10 & 63, 0);
        // a fruta nao e caixa: quem a segue e o contorno justo
        boolean fruit = Fruit.is(k);
        if (fruit) boxes = fruit(s.world, h, st);
        b.light = -1;
        b.glow = Batch.GLOW;
        int[] c = s.cracking();
        if (!fruit && c != null && c[0] == h.x() && c[1] == h.y() && c[2] == h.z()) {
            b.color = Batch.rgba(0x0c0808, .85);
            int layer = renderer.tex.get("racha_" + MathX.clamp((int) (s.breaking * 5), 0, 4));
            float e = .003f;
            for (float[] x : boxes) b.box(m, x[0] - e, x[1] - e, x[2] - e, x[3] + e, x[4] + e, x[5] + e, layer, layer, layer, true);
        }
        // contorno fino em arestas
        b.color = Batch.rgba(0x120c10, .62);
        int flat = renderer.tex.get("s_liso");
        float t = .0045f + (float) h.dist() * .0011f;
        float x0 = 1, y0 = 1, z0 = 1, x1 = 0, y1 = 0, z1 = 0;
        for (float[] x : boxes) {
            x0 = Math.min(x0, x[0]);
            y0 = Math.min(y0, x[1]);
            z0 = Math.min(z0, x[2]);
            x1 = Math.max(x1, x[3]);
            y1 = Math.max(y1, x[4]);
            z1 = Math.max(z1, x[5]);
        }
        if (x1 <= x0) return;
        float[] xs = {x0, x1}, ys = {y0, y1}, zs = {z0, z1};
        for (float p : xs) for (float q : ys) b.box(m, p - t, q - t, z0 - t, p + t, q + t, z1 + t, flat, flat, flat, false);
        for (float p : xs) for (float q : zs) b.box(m, p - t, y0 - t, q - t, p + t, y1 + t, q + t, flat, flat, flat, false);
        for (float p : ys) for (float q : zs) b.box(m, x0 - t, p - t, q - t, x1 + t, p + t, q + t, flat, flat, flat, false);
        b.glow = 0;
        b.color = -1;
    }

    /** Cortina de chuva em volta da camera; cada coluna para no primeiro teto. */
    private void rain(World w, double k, int amount) {
        if (k < .05 || w.dim == 1) return;
        Batch b = view.blend;
        int R = amount == 0 ? 5 : amount == 1 ? 7 : 10, cx = MathX.floor(view.x), cz = MathX.floor(view.z), layer = renderer.tex.get("s_liso");
        // cor pronta conforme a hora: a tocha na mao nao deve dourar a chuva inteira
        b.glow = Batch.GLOW;
        double wind = .07 * view.wind, day = .14 + .86 * renderer.sky.day;
        int grey = (int) (128 * day) << 16 | (int) (140 * day) << 8 | (int) (150 * day);
        for (int z = cz - R; z <= cz + R; z++)
            for (int x = cx - R; x <= cx + R; x++) {
                int h = (x * 73856093 ^ z * 19349663) >>> 4;
                double d = Math.hypot(x + .5 - view.x, z + .5 - view.z);
                if (d > R || d < 1.4 || !w.loaded(x, z)) continue;
                double floor = Math.max(w.top(x, z) + 1, view.y - 12);
                if (floor > view.y + 9) continue;
                b.light = 0xd0000000;
                b.color = Batch.rgba(grey, .62 * k * (1 - d / R * .6));
                for (int i = 0; i < 3; i++) {
                    double fx = x + (h >> i * 5 & 31) / 32.0, fz = z + (h >> i * 5 + 3 & 31) / 32.0, span = 18, sp = 19 + (h >> i & 7);
                    double y = view.y + 9 - ((view.time * sp + (h & 1023) * .37 + i * 9) % span);
                    if (y < floor) continue;
                    float len = 1.15f, th = .011f + (float) d * .0016f;
                    float px = (float) (fx - view.x + (y - floor) * wind), py = (float) (y - view.y), pz = (float) (fz - view.z);
                    float rx = renderer.right[0] * th, rz = renderer.right[2] * th, lean = (float) (len * wind);
                    b.quad(ID, new float[]{px - rx, py, pz - rz, px + rx, py, pz + rz, px + rx + lean, py + len, pz + rz, px - rx + lean, py + len, pz - rz}, layer, 0, 0, 1, 1);
                }
            }
        b.glow = 0;
        b.color = -1;
    }

    // ---- primeira pessoa

    private Mat4 eye() {
        Mat4 m = new Mat4();
        for (int i = 0; i < 3; i++) {
            m.m[i] = renderer.right[i];
            m.m[4 + i] = renderer.up[i];
            m.m[8 + i] = -renderer.forward[i];
        }
        return m;
    }

    private double lastYaw, lastPitch;

    private void hand(Session s, double a, double dt, double walk, double bob) {
        PlayerController me = s.me;
        double dy = MathX.wrap((float) (me.yaw - lastYaw)), dp = me.pitch - lastPitch;
        lastYaw = me.yaw;
        lastPitch = me.pitch;
        if (Math.abs(dy) > 60) dy = 0;
        swayX += (MathX.clamp(-dy * .012, -.06, .06) - swayX) * Math.min(1, dt * 10);
        swayY += (MathX.clamp(dp * .012, -.06, .06) - swayY) * Math.min(1, dt * 10);
        ItemStack h = s.held();
        Item i = h == null ? null : h.item();
        if (i != last) {
            equip -= dt * 9;
            if (equip <= 0) last = i;
        } else equip = Math.min(1, equip + dt * 6);
        double drop = (1 - Math.max(0, equip)) * .5, hit = s.swing > 0 ? 1 - (s.swing - a) / 8.0 : 0, sw = Math.sin(hit * Math.PI), sq = Math.sin(Math.sqrt(hit) * Math.PI);
        double bx = Math.sin(walk) * .022 * bob, by = -Math.abs(Math.cos(walk)) * .024 * bob + Math.sin(view.time * 1.6) * .004;
        Batch b = view.hand;
        b.light = EntityRenderer.light(s.world, view.x, view.y, view.z);
        b.color = -1;
        b.glow = 0;
        double block = me.blocking ? 1 : 0;
        Mat4 m = eye().translate(swayX + bx, swayY + by - drop, 0);
        arm(b, new Mat4().set(m), last, s, sw, sq, 1, block);
        ItemStack off = s.inv.offhand();
        if (off != null) arm(b, eye().translate(swayX - bx, swayY + by, 0), off.item(), s, 0, 0, -1, block);
    }

    private void arm(Batch b, Mat4 m, Item i, Session s, double sw, double sq, int side, double block) {
        double eat = side > 0 ? s.eat : 0;
        if (i == null) {
            m.translate(side * (.46 - sq * .3), -.42 + sw * .22, -.62 - sw * .2).rotY(side * (22 + sq * 34)).rotX(-14 + sw * 20);
            sleeve(b, m, s);
            return;
        }
        boolean shield = i.kind == Item.Kind.ESCUDO, bow = i.kind == Item.Kind.ARCO, tool = EntityRenderer.tool(i) && !shield;
        b.glow = ItemModels.hot(i) ? Batch.HOT : 0;
        if (shield) {
            m.translate(side * (.56 - block * .34), -.4 + block * .16, -.78 + block * .08).rotY(side * (-34 + block * 26)).rotZ(side * -4).scale(.72, .72, .72);
            if (sw > 0) m.translate(0, 0, -sw * .4);
        } else if (bow) {
            double c = side > 0 ? s.charge : 0, q = c >= 1 ? Math.sin(view.time * 60) * .004 : 0;
            m.translate(side * (.44 - c * .24) + q, -.3 + c * .1, -.8 + c * .1).rotY(24 + c * 40).rotZ(-40 + c * 4).scale(.7, .7, .7);
        } else if (tool) {
            m.translate(side * (.48 - sq * .34), -.31 + Math.sin(sq * Math.PI) * .1, -.84 - sw * .16);
            m.rotX(-sw * 62).rotZ(side * sq * 22).rotY(side > 0 ? 100 : 80).rotZ(-6).scale(.72, .72, .72);
        } else if (ents.items.flat(i)) {
            if (eat > 0) m.translate(side * .1, -.2 + Math.sin(view.time * 26) * .014, -.6).rotY(-12).rotX(20).scale(.4, .4, .4);
            else m.translate(side * (.46 - sq * .24), -.34 + sw * .12, -.8 - sw * .2).rotX(-sw * 40).rotY(side * -24).scale(.42, .42, .42);
        } else {
            boolean cube = i.block != null && i.block.shape == br.vortex.world.Shape.CUBE;
            double z = cube ? .32 : .52;
            m.translate(side * (.5 - sq * .28), (cube ? -.4 : -.3) + sw * .16, -.84 - sw * .2).rotX(-sw * 34).rotY(side * (cube ? 42 : 18)).scale(z, z, z);
        }
        ents.items.draw(b, m, i);
        b.glow = 0;
    }

    private void sleeve(Batch b, Mat4 m, Session s) {
        // o mesmo braco do boneco, com pele, manga e luva, deitado para a frente
        Model.Part p = ents.player(s.self).parts.get("bracoD");
        Mat4 q = new Mat4().set(m).translate(0, -.01, .5).rotX(90).scale(1, 1.05, 1);
        for (Model.Box x : p.boxes) {
            b.color = Batch.rgb(Px.shade(x.color(), .9) & 0xffffff);
            b.glow = x.glow() ? Batch.GLOW : 0;
            b.box(q, x.x0(), x.y0(), x.z0(), x.x1(), x.y1(), x.z1(), x.layer(), x.layer(), x.layer(), false);
        }
        b.glow = 0;
        b.color = -1;
    }

    /** Item solto a menos de 4 blocos mais perto do centro da vista, ou null. */
    public ClientEntity near(Session s) {
        ClientEntity best = null;
        double top = .86;
        if (s.dead || hideHand || s.cine.holds()) return null;
        for (ClientEntity e : s.entities.values()) {
            double x = e.x - view.x, y = e.y + .15 - view.y, z = e.z - view.z, d = Math.sqrt(x * x + y * y + z * z);
            if (e.type != EntityType.ITEM || d > 4 || d < .1) continue;
            double k = (x * renderer.forward[0] + y * renderer.forward[1] + z * renderer.forward[2]) / d;
            if (k > top) {
                top = k;
                best = e;
            }
        }
        return best;
    }

    public static String label(ClientEntity e) { return Drops.label(e); }

    /** Posicao na tela (pixels) de um ponto do mundo, ou null se atras da camera. */
    public double[] project(double x, double y, double z, int w, int h) {
        float dx = (float) (x - view.x), dy = (float) (y - view.y), dz = (float) (z - view.z);
        float[] m = renderer.viewProj.m;
        float cw = m[3] * dx + m[7] * dy + m[11] * dz + m[15];
        if (cw < .1) return null;
        float cx = renderer.viewProj.tx(dx, dy, dz) / cw, cy = renderer.viewProj.ty(dx, dy, dz) / cw;
        return new double[]{(cx * .5 + .5) * w, (.5 - cy * .5) * h, cw};
    }
}
