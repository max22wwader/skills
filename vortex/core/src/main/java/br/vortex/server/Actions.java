package br.vortex.server;

import br.vortex.combat.DamageType;
import br.vortex.combat.Effect;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.Living;
import br.vortex.entity.Mob;
import br.vortex.entity.Projectile;
import br.vortex.gen.Portals;
import br.vortex.item.Container;
import br.vortex.item.Inventory;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.item.Mining;
import br.vortex.item.Recipe;
import br.vortex.item.Recipes;
import br.vortex.net.Fx;
import br.vortex.net.Packets;
import br.vortex.rpg.Blessing;
import br.vortex.rpg.Quest;
import br.vortex.rpg.Skill;
import br.vortex.rpg.Stat;
import br.vortex.world.Fruit;
import br.vortex.util.MathX;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Shape;
import br.vortex.world.Timber;
import br.vortex.world.ToolType;
import br.vortex.world.World;
import java.util.List;

/** Tudo o que um jogador pede para fazer. O cliente so sugere: alcance, tempo, custo e posse sao conferidos aqui. */
public final class Actions {
    private static final double REACH = 6.2;
    private final GameServer server;

    Actions(GameServer s) {
        server = s;
    }

    private static boolean near(ServerPlayer p, int x, int y, int z, double r) {
        return y >= 0 && y < World.H && p.dist2(x + .5, y + .5 - 1.6, z + .5) < r * r;
    }

    private static boolean canBuild(ServerPlayer p) {
        return p.alive() && (p.mode == GameMode.SOBREVIVENCIA || p.mode == GameMode.CRIATIVO);
    }

    // ---- quebrar

    void breakStart(ServerPlayer p, int x, int y, int z) {
        p.breakX = x;
        p.breakY = y;
        p.breakZ = z;
        p.breakAt = p.age;
    }

    void breakEnd(ServerPlayer p, int x, int y, int z) {
        Block b = p.world.block(x, y, z);
        boolean ok = canBuild(p) && near(p, x, y, z, REACH) && p.world.loaded(x, z) && b.shape != Shape.AIR && !b.fluid() && (b.hardness >= 0 || p.creative() && b != Blocks.ROCHA_RAIZ);
        ItemStack tool = p.inv.held();
        if (ok && !p.creative()) {
            double need = Mining.ticks(b, tool, p.skill(Skill.GARIMPO));
            ok = need <= 2 || p.breakX == x && p.breakY == y && p.breakZ == z && p.age - p.breakAt >= need * .7 - 3;
        }
        if (!ok) {
            // desfaz a previsao do cliente
            if (p.world.loaded(x, z) && y >= 0 && y < World.H) p.send(new Packets.BlockSet(x, y, z, p.world.get(x, y, z)));
            return;
        }
        breakOne(p, x, y, z);
        if (p.creative() || tool == null) return;
        if (tool.item().key.equals("marreta") && Mining.suits(b, tool)) {
            boolean flat = Math.abs(p.pitch) > 50, alongZ = Math.abs(MathX.wrap(p.yaw)) < 45 || Math.abs(MathX.wrap(p.yaw)) > 135;
            for (int a = -1; a <= 1; a++)
                for (int c = -1; c <= 1; c++) {
                    if (a == 0 && c == 0) continue;
                    int nx = x + (flat || alongZ ? a : 0), ny = y + (flat ? 0 : c), nz = z + (flat ? c : alongZ ? 0 : a);
                    Block o = p.world.block(nx, ny, nz);
                    if (p.inv.held() != null && Mining.suits(o, tool) && o.hardness >= 0 && o.hardness <= b.hardness * 2 && tool.item().tier >= o.tier) breakOne(p, nx, ny, nz);
                }
        } else if (tool.item().tool == ToolType.MACHADO && ServerWorld.isLog(b) && p.sneaking()) fell(p, x, y, z, b);
    }

    private void breakOne(ServerPlayer p, int x, int y, int z) { breakOne(p, x, y, z, false); }

    private void breakOne(ServerPlayer p, int x, int y, int z, boolean quiet) {
        ServerWorld w = p.world;
        int s = w.get(x, y, z), meta = Blocks.meta(s);
        Block b = Blocks.of(s);
        if (Fruit.is(b) && Fruit.ripe(s) && !p.creative()) {
            w.pick(x, y, z, p);
            return;
        }
        if (b == Blocks.PORTA && (meta & 8) != 0) {
            y--;
            s = w.get(x, y, z);
        }
        ItemStack tool = p.inv.held();
        if (!quiet) w.fx(Fx.QUEBRA, x + .5, y + .5, z + .5, b.id);
        if (!p.creative()) {
            double extra = b.stages > 0 ? .1 * p.skill(Skill.ROCA) : .05 * p.skill(Skill.GARIMPO);
            List<ItemStack> l = w.drops(b, meta, tool, extra);
            for (ItemStack i : l) w.drop(i, x + .5, y + .3, z + .5);
            w.drop(w.seedling(x, y, z), x + .5, y + .3, z + .5);
            if (b.xp > 0 && !l.isEmpty()) p.gainXp(b.xp);
            if (b.hardness > 0) p.wearHeld(Mining.suits(b, tool) ? 1 : 2);
            if (b.stages > 0 && meta >= b.stages - 1) harvested(p);
            p.journal.count(Stat.BLOCOS_QUEBRADOS, 1);
        }
        w.set(x, y, z, Blocks.AR);
        for (ServerPlayer q : server.players()) q.journal.gone(w, x, y, z);
        if (ServerWorld.isLog(b)) w.logRemoved(x, y, z);
    }

    private void harvested(ServerPlayer p) {
        p.gainXp(1);
        p.journal.count(Stat.COLHEITAS, 1);
    }

    private void fell(ServerPlayer p, int x, int y, int z, Block log) {
        ServerWorld w = p.world;
        ItemStack axe = p.inv.held();
        Timber t = Timber.of(w, x, y, z, log);
        // o machado aguenta a arvore toda? entao ela tomba inteira; senao fica o que faltou cortar
        boolean whole = !t.logs.isEmpty() && axe != null && axe.maxWear() - axe.wear() > t.logs.size();
        if (whole) w.fx(Fx.TOMBA, x + .5, y + .5, z + .5, Timber.pack(p.yaw, log));
        for (int[] c : t.logs) {
            if (p.inv.held() == null) return;
            breakOne(p, c[0], c[1], c[2], whole);
        }
        // com a copa ainda inteira, para saber de quem e cada ponta
        w.thin();
        if (whole) for (int[] c : t.leaves) w.fallen(c[0], c[1], c[2]);
    }

    // ---- usar em um bloco

    void useBlock(ServerPlayer p, Packets.UseBlock m) {
        int x = m.x(), y = m.y(), z = m.z();
        ServerWorld w = p.world;
        if (!p.alive() || p.spectator() || !near(p, x, y, z, REACH) || !w.loaded(x, z)) return;
        if (Math.abs(m.nx()) + Math.abs(m.ny()) + Math.abs(m.nz()) != 1) return;
        Block b = w.block(x, y, z);
        if (b.usable && !p.sneaking()) {
            activate(p, x, y, z, b);
            return;
        }
        if (b == Blocks.ALTAR && p.inv.held() != null && Blessing.of(p.inv.held().item()) != null) {
            bless(p, x, y, z);
            return;
        }
        if (!canBuild(p)) return;
        ItemStack held = p.inv.held();
        if (Fruit.is(b) && Fruit.ripe(w.get(x, y, z)) && !p.sneaking()) {
            if (held == null || held.item().tool != ToolType.FOICE) {
                w.pick(x, y, z, p);
                return;
            }
            for (int dy = -1; dy <= 1; dy++) for (int dz = -1; dz <= 1; dz++) for (int dx = -1; dx <= 1; dx++) w.pick(x + dx, y + dy, z + dz, p);
            p.wearHeld(1);
            return;
        }
        if (Blocks.ripe(w.get(x, y, z)) && (!p.sneaking() || held == null || held.item().tool == ToolType.FOICE || held.item().block != null)) {
            harvest(p, x, y, z, held != null && held.item().tool == ToolType.FOICE ? 1 : 0);
            return;
        }
        if (held == null) return;
        Item it = held.item();
        if (it.tool == ToolType.ENXADA && b.mat == br.vortex.world.Mat.TERRA && !b.falls && b != Blocks.TERRA_ARADA && !w.block(x, y + 1, z).solid && !w.block(x, y + 1, z).fluid()) {
            if (w.block(x, y + 1, z) != Blocks.AR) w.breakNaturally(x, y + 1, z);
            w.set(x, y, z, Blocks.TERRA_ARADA);
            w.sound("passo_terra", x, y, z, 1, .8f);
            p.wearHeld(1);
            return;
        }
        if (it.tool == ToolType.PA && p.sneaking() && b.key.startsWith("grama")) {
            w.set(x, y, z, Blocks.TRILHA);
            w.sound("passo_terra", x, y, z, 1, .9f);
            p.wearHeld(1);
            return;
        }
        if (it.key.equals("canoa")) {
            launch(p);
            return;
        }
        if (it.key.equals("chama_redemoinho")) {
            if (b == Blocks.PEDRA_VORTICE || w.block(x, y - 1, z) == Blocks.PEDRA_VORTICE) {
                if (Portals.ignite(w, x + m.nx(), b == Blocks.PEDRA_VORTICE && m.ny() == 1 ? y : y + m.ny(), z + m.nz()) || Portals.ignite(w, x, y, z)) {
                    w.fx(Fx.PORTAL, x + .5, y + 1, z + .5, 1);
                    w.sound("portal", x, y, z, 1.5f, 1);
                    p.wearHeld(1);
                } else p.message("Nada a acender aqui: o anel é um 5x5 de Pedra-Vórtice deitada, com o meio 3x3 vazio.", 0xe0b46a);
            }
            return;
        }
        if (it.key.startsWith("cabaca")) {
            gourd(p, x, y, z, m, it);
            return;
        }
        Block crop = seed(it);
        if (crop != null && b == Blocks.TERRA_ARADA && m.ny() == 1 && w.block(x, y + 1, z) == Blocks.AR) {
            w.set(x, y + 1, z, Blocks.state(crop, 0));
            w.sound("passo_folha", x, y, z, .8f, 1.2f);
            p.spendHeld(1);
            return;
        }
        if (it.block != null) place(p, m, it.block);
        else useItem(p);
    }

    private static Block seed(Item i) {
        return switch (i.key) {
            case "espiga_milho" -> Blocks.MILHO;
            case "raiz_mandioca" -> Blocks.MANDIOCA;
            case "grao_cafe" -> Blocks.CAFE;
            case "batata" -> Blocks.BATATA;
            default -> null;
        };
    }

    private void harvest(ServerPlayer p, int x, int y, int z, int r) {
        for (int dx = -r; dx <= r; dx++)
            for (int dz = -r; dz <= r; dz++) {
                int s = p.world.get(x + dx, y, z + dz);
                Block b = Blocks.of(s);
                if (b.stages == 0 || Blocks.meta(s) < b.stages - 1) continue;
                for (ItemStack i : p.world.drops(b, Blocks.meta(s), null, .1 * p.skill(Skill.ROCA))) p.world.drop(i.withCount(Math.max(1, i.count() - 1)), x + dx + .5, y + .3, z + dz + .5);
                p.world.fx(Fx.QUEBRA, x + dx + .5, y + .5, z + dz + .5, b.id);
                p.world.set(x + dx, y, z + dz, Blocks.state(b, 0));
                harvested(p);
            }
        if (r > 0) p.wearHeld(1);
    }

    private void gourd(ServerPlayer p, int x, int y, int z, Packets.UseBlock m, Item it) {
        ServerWorld w = p.world;
        int nx = x + m.nx(), ny = y + m.ny(), nz = z + m.nz();
        if (it.key.equals("cabaca")) {
            // em agua rasa a mira passa por ela e para no fundo
            World.Hit f = fluidRay(p);
            if (!scoop(p, x, y, z) && f != null) scoop(p, f.x(), f.y(), f.z());
            return;
        }
        if (!w.block(nx, ny, nz).replaceable || ny >= World.H) return;
        boolean water = it.key.equals("cabaca_agua");
        if (w.block(nx, ny, nz) != Blocks.AR && !w.block(nx, ny, nz).fluid()) w.breakNaturally(nx, ny, nz);
        w.set(nx, ny, nz, water ? Blocks.AGUA : Blocks.LAVA);
        w.sound(water ? "agua" : "lava", nx, ny, nz, 1, 1);
        if (!p.creative()) p.inv.slots[p.inv.selected] = ItemStack.of("cabaca", 1);
        p.invDirty = true;
    }

    /** Poe a canoa na primeira agua que a mira encontra. */
    private void launch(ServerPlayer p) {
        ServerWorld w = p.world;
        double a = Math.toRadians(p.yaw), q = Math.toRadians(p.pitch), dx = -Math.sin(a) * Math.cos(q), dy = -Math.sin(q), dz = Math.cos(a) * Math.cos(q);
        for (double t = .4; t < 5.5; t += .1) {
            double x = p.x + dx * t, y = p.y + 1.62 + dy * t, z = p.z + dz * t;
            Block b = w.block(MathX.floor(x), MathX.floor(y), MathX.floor(z));
            if (b.solid) break;
            if (b != Blocks.AGUA) continue;
            br.vortex.entity.Canoe c = new br.vortex.entity.Canoe(w);
            // junto da margem, empurra para a agua livre adiante
            double out = 0;
            do c.place(x - Math.sin(a) * out, MathX.floor(y) + .75, z + Math.cos(a) * out, p.yaw);
            while ((c.hull.collides(w) || w.block(MathX.floor(c.x), MathX.floor(y), MathX.floor(c.z)) != Blocks.AGUA) && (out += .2) < 2.1);
            if (out >= 2.1) break;
            w.spawn(c);
            w.sound("agua", x, y, z, 1, .8f);
            p.spendHeld(1);
            return;
        }
        p.message("A canoa precisa de água aberta.", 0xe0b46a);
    }

    private boolean scoop(ServerPlayer p, int x, int y, int z) {
        int s = p.world.get(x, y, z);
        Block b = Blocks.of(s);
        if (!b.fluid() || Blocks.meta(s) != 0) return false;
        p.world.set(x, y, z, Blocks.AR);
        p.inv.slots[p.inv.selected] = ItemStack.of(b == Blocks.AGUA ? "cabaca_agua" : "cabaca_lava", 1);
        p.invDirty = true;
        p.world.sound(b == Blocks.AGUA ? "agua" : "lava", x, y, z, 1, 1.2f);
        return true;
    }

    private void place(ServerPlayer p, Packets.UseBlock m, Block b) {
        ServerWorld w = p.world;
        int x = m.x(), y = m.y(), z = m.z(), nx = m.nx(), ny = m.ny(), nz = m.nz();
        Block at = w.block(x, y, z);
        if (b.hardness < 0 && !p.creative()) return;
        if (!at.replaceable || at == Blocks.AR) {
            x += nx;
            y += ny;
            z += nz;
        }
        if (y < 1 || y >= World.H || !w.loaded(x, z) || !w.block(x, y, z).replaceable) {
            refresh(p, x, y, z);
            return;
        }
        int quarter = Math.floorMod(Math.round(p.yaw / 90), 4), dir = new int[]{2, 3, 0, 1}[quarter], meta = 0;
        if (b == Blocks.TOCHA || b == Blocks.TOCHA_RITUAL || b == Blocks.ESCADA_MAO) {
            meta = nz == 1 ? 1 : nz == -1 ? 2 : nx == 1 ? 3 : nx == -1 ? 4 : 0;
            boolean ok = meta == 0 ? b != Blocks.ESCADA_MAO && w.block(x, y - 1, z).solid : w.block(x - nx, y, z - nz).opaque;
            if (!ok) {
                refresh(p, x, y, z);
                return;
            }
        } else if (b.shape == Shape.BOXES && b.key.startsWith("laje")) meta = ny == -1 || ny == 0 && m.hy() > .5f ? 1 : 0;
        else if (b.shape == Shape.BOXES && b.key.startsWith("degrau")) meta = dir;
        else if (b == Blocks.PORTA) {
            meta = new int[]{0, 1, 2, 3}[(dir + 2) & 3];
            if (y + 1 >= World.H || !w.block(x, y + 1, z).replaceable || !w.block(x, y - 1, z).solid) {
                refresh(p, x, y, z);
                return;
            }
        }
        if (b.needsGround && !(w.block(x, y - 1, z).solid || b == Blocks.CANA && w.block(x, y - 1, z) == Blocks.CANA)) {
            refresh(p, x, y, z);
            return;
        }
        if (b.key.startsWith("muda_") && !br.vortex.gen.Saplings.soil(b, w.block(x, y - 1, z))) {
            p.message("A muda precisa de terra ou relva.", 0xe0b46a);
            refresh(p, x, y, z);
            return;
        }
        if (b == Blocks.SACO_DORMIR && !(w.block(x, y - 1, z).solid && w.block(x, y - 1, z).shape == Shape.CUBE && w.block(x, y - 1, z).mat != br.vortex.world.Mat.FOLHA)) {
            p.message("O saco de dormir precisa de chão firme.", 0xe0b46a);
            refresh(p, x, y, z);
            return;
        }
        if (b.stages > 0) meta = 0;
        if (Blocks.laid(b) > 0) meta = 1;
        float[][] boxes = b.collision(meta, 0);
        for (Entity e : w.entities()) if (e instanceof Living l && l.alive() && !(e instanceof ServerPlayer q && q.spectator()) && e.intersects(x, y, z, boxes)) {
            refresh(p, x, y, z);
            return;
        }
        if (w.block(x, y, z) != Blocks.AR && !w.block(x, y, z).fluid()) w.breakNaturally(x, y, z);
        w.set(x, y, z, Blocks.state(b, meta));
        if (b == Blocks.PORTA) w.set(x, y + 1, z, Blocks.state(b, meta | 8));
        w.fx(Fx.COLOCA, x + .5, y + .5, z + .5, b.id);
        p.spendHeld(1);
        p.journal.placed(x, y, z, b);
    }

    private static void refresh(ServerPlayer p, int x, int y, int z) {
        if (y >= 0 && y < World.H && p.world.loaded(x, z)) p.send(new Packets.BlockSet(x, y, z, p.world.get(x, y, z)));
        p.invDirty = true;
    }

    private void activate(ServerPlayer p, int x, int y, int z, Block b) {
        ServerWorld w = p.world;
        switch (b.key) {
            case "bau" -> {
                p.chest = new int[]{x, y, z};
                p.packOpen = false;
                p.at = null;
                p.screen = Packets.SCR_BAU;
                w.sound("bau", x, y, z, 1, 1);
                p.send(new Packets.Open(Packets.SCR_BAU, "Baú", w.container(x, y, z).slots.clone()));
            }
            case "marco" -> waypoint(p, x, y, z);
            case "bancada" -> open(p, Packets.SCR_BANCADA, "Bancada de Ofício");
            case "fornalha" -> open(p, Packets.SCR_FORNALHA, "Fornalha de Barro");
            case "altar" -> {
                Blessing o = p.inv.held() == null ? null : Blessing.of(p.inv.held().item());
                if (o != null && !p.blessed()) p.message("Agachado, use o altar para oferecer " + o.amount + "x " + p.inv.held().item().name + ": " + o.nome + ", " + o.effect.nome + " por " + o.time() + ".", 0x8fe3b0);
                open(p, Packets.SCR_ALTAR, "Altar de Rezas");
            }
            case "forja" -> open(p, Packets.SCR_FORJA, "Forja de Aprimoramento");
            case "porta" -> {
                int s = w.get(x, y, z), n = Blocks.meta(s) ^ 4, oy = (n & 8) != 0 ? y - 1 : y + 1;
                w.set(x, y, z, Blocks.state(b, n));
                if (w.block(x, oy, z) == Blocks.PORTA) w.set(x, oy, z, Blocks.state(b, n ^ 8));
                w.sound("porta", x, y, z, 1, (n & 4) != 0 ? 1.1f : .9f);
            }
            case "rede" -> p.lieDown(x, y, z);
            case "saco_dormir" -> p.camp(x, y, z);
            case "fogueira_apagada" -> kindle(p, x, y, z);
            case "altar_buriti" -> server.wakeBoss(p, EntityType.GUARDIAO_BURITI, x, y, z);
            case "altar_breu" -> server.wakeBoss(p, EntityType.MAE_BREU, x, y, z);
            case "altar_braseiro" -> server.wakeBoss(p, EntityType.SENHOR_BRASEIRO, x, y, z);
            default -> { }
        }
    }

    static final int MAX_MARKS = 64;
    private static final int TOLL = 2, WARN = 0xe0b46a;

    /** Guarda o marco tocado e mostra os outros da mesma dimensao. */
    private void waypoint(ServerPlayer p, int x, int y, int z) {
        ServerWorld w = p.world;
        ServerPlayer.Mark m = null;
        for (ServerPlayer.Mark q : p.marks) if (q.is(w.dim, x, y, z)) m = q;
        boolean fresh = m == null;
        if (fresh) {
            if (p.marks.size() >= MAX_MARKS) {
                p.message("Você já guarda " + MAX_MARKS + " marcos. Quebre um que não use e tente viajar até ele para esquecê-lo.", WARN);
                return;
            }
            String base = w.biome(x, z).nome, n = base;
            for (int i = 2; named(p, n); i++) n = base + " " + i;
            p.marks.add(m = new ServerPlayer.Mark(w.dim, x, y, z, n));
            p.message("Marco guardado: " + n + ".", 0x8fe3d0);
            w.fx(Fx.PORTAL, x + .5, y + 1, z + .5, 1);
        }
        p.screen = -1;
        p.chest = null;
        p.packOpen = false;
        p.at = m;
        w.sound("combina", x, y, z, .7f, 1.3f);
        List<ServerPlayer.Mark> l = route(p);
        int[] at = new int[l.size() * 3];
        for (int i = 0; i < l.size(); i++) {
            at[i * 3] = l.get(i).x();
            at[i * 3 + 1] = l.get(i).y();
            at[i * 3 + 2] = l.get(i).z();
        }
        p.send(new Packets.Marks(l.indexOf(m), at, l.stream().map(ServerPlayer.Mark::name).toArray(String[]::new), fresh));
    }

    private static boolean named(ServerPlayer p, String n) {
        for (ServerPlayer.Mark q : p.marks) if (q.name().equals(n)) return true;
        return false;
    }

    private static List<ServerPlayer.Mark> route(ServerPlayer p) { return p.marks.stream().filter(q -> q.dim() == p.world.dim).toList(); }

    void travel(ServerPlayer p, int index) {
        ServerPlayer.Mark from = p.at;
        ServerWorld w = p.world;
        if (!p.alive() || from == null || from.dim() != w.dim || !near(p, from.x(), from.y(), from.z(), 8) || w.block(from.x(), from.y(), from.z()) != Blocks.MARCO) return;
        List<ServerPlayer.Mark> l = route(p);
        if (index < 0 || index >= l.size() || l.get(index) == from) return;
        ServerPlayer.Mark to = l.get(index);
        boolean pays = !p.creative() && !p.spectator();
        if (pays && p.sinceHurt < 100) {
            p.message("Espere o susto passar antes de viajar.", WARN);
            return;
        }
        if (pays && (p.food <= TOLL || server.config.thirst && p.water <= TOLL)) {
            p.message(server.config.thirst ? "A viagem cansa: coma e beba antes." : "A viagem cansa: coma antes.", WARN);
            return;
        }
        w.requireAround(to.x(), to.z(), 1);
        if (w.block(to.x(), to.y(), to.z()) != Blocks.MARCO) {
            p.marks.remove(to);
            p.message("O marco " + to.name() + " não existe mais.", WARN);
            return;
        }
        int[] s = landing(w, to.x(), to.y(), to.z());
        if (s == null) {
            p.message("O marco " + to.name() + " está cercado: não há onde chegar.", WARN);
            return;
        }
        if (pays) {
            p.food -= TOLL;
            if (server.config.thirst) p.water -= TOLL;
        }
        w.fx(Fx.PORTAL, p.x, p.y + 1, p.z, 1);
        w.sound("portal", p.x, p.y, p.z, 1, 1.2f);
        close(p);
        p.teleport(w, s[0] + .5, s[1], s[2] + .5);
        w.fx(Fx.PORTAL, p.x, p.y + 1, p.z, 1);
        w.sound("portal", p.x, p.y, p.z, 1, 1.4f);
    }

    /** Chao firme e livre ao lado do marco; na falta, em cima dele. */
    private static int[] landing(ServerWorld w, int x, int y, int z) {
        for (int dy : new int[]{0, 1, -1})
            for (int[] d : new int[][]{{0, 1}, {1, 0}, {0, -1}, {-1, 0}, {1, 1}, {-1, 1}, {1, -1}, {-1, -1}})
                if (stands(w, x + d[0], y + dy, z + d[1])) return new int[]{x + d[0], y + dy, z + d[1]};
        return stands(w, x, y + 1, z) ? new int[]{x, y + 1, z} : null;
    }

    private static boolean stands(ServerWorld w, int x, int y, int z) {
        Block f = w.block(x, y - 1, z);
        return f.solid && f.contact == 0 && free(w.block(x, y, z)) && free(w.block(x, y + 1, z));
    }

    private static boolean free(Block b) { return !b.solid && !b.fluid() && b.contact == 0; }

    /** Tocha na mao acende de graca; sem ela, gasta um punhado de galho, fibra ou turfa. */
    private void kindle(ServerPlayer p, int x, int y, int z) {
        ServerWorld w = p.world;
        if (w.rained(x, y, z)) {
            p.message("Com essa chuva o fogo não pega. Cubra a fogueira.", 0xe0b46a);
            return;
        }
        ItemStack h = p.inv.held(), o = p.inv.offhand();
        boolean torch = h != null && h.item().key.startsWith("tocha") || o != null && o.item().key.startsWith("tocha");
        boolean fuel = h != null && (h.item().key.equals("galho") || h.item().key.equals("fibra") || h.item().key.equals("turfa"));
        if (!torch && !fuel && !p.creative()) {
            p.message("Acenda com uma tocha na mão, ou com galho, fibra ou turfa.", 0xe0b46a);
            return;
        }
        w.set(x, y, z, Blocks.FOGUEIRA);
        w.fx(Fx.CHAMA, x + .5, y + .4, z + .5, 0);
        w.sound("fogo", x, y, z, 1, 1);
        if (!torch) p.spendHeld(1);
    }

    private static void open(ServerPlayer p, int kind, String title) {
        p.screen = kind;
        p.chest = null;
        p.packOpen = false;
        p.at = null;
        p.send(new Packets.Open(kind, title, new ItemStack[0]));
    }

    // ---- usar item no ar

    void useItem(ServerPlayer p) {
        ItemStack h = p.inv.held();
        if (!p.alive() || p.spectator() || h == null) return;
        Item it = h.item();
        ServerWorld w = p.world;
        switch (it.kind) {
            case COMIDA, BEBIDA, CURA -> {
                // quem esta cheio ou sao nao gasta o item a toa
                if (!it.helps(p.food, p.water, p.hp, p.maxHp) || !p.useReady(12)) return;
                p.food = Math.min(20, p.food + it.food);
                p.water = Math.min(20, p.water + it.water);
                p.heal(it.heal);
                if (it.effect != null) {
                    String[] f = it.effect.split(":");
                    if (f[0].equals("limpar")) {
                        p.effects.remove(Effect.VENENO);
                        p.effects.remove(Effect.FRAQUEZA);
                        p.effects.remove(Effect.LENTIDAO);
                    } else p.effect(Effect.byKey(f[0]), Integer.parseInt(f[1]) * 20, Integer.parseInt(f[2]));
                }
                w.sound(it.kind == Item.Kind.BEBIDA ? "beber" : "comer", p.x, p.y, p.z, .8f, 1);
                boolean gourd = it.key.equals("cabaca_agua");
                p.spendHeld(1);
                if (gourd && !p.creative()) p.inv.slots[p.inv.selected] = ItemStack.of("cabaca", 1);
            }
            case ARMADURA -> {
                int s = Inventory.ARMOR + it.slot;
                ItemStack old = p.inv.slots[s];
                p.inv.slots[s] = h;
                p.inv.slots[p.inv.selected] = old;
                p.invDirty = true;
                w.sound("vestir", p.x, p.y, p.z, .8f, 1);
            }
            case MAGIA -> {
                if (!p.useReady(it.cooldown) || p.stamina < 10 && !p.creative()) return;
                p.stamina = Math.max(0, p.stamina - 10);
                boolean crit = p.world.rng.nextDouble() < .05 + .02 * p.skill(Skill.PONTARIA);
                shoot(p, EntityType.LUME, h.damage() * (1 + .07f * p.skill(Skill.PONTARIA)) * (crit ? 1.6f : 1), 1.1, 0).crit = crit;
                w.sound("magia", p.x, p.y + 1.5, p.z, 1, 1.2f);
                p.wearHeld(1);
            }
            case ESPECIAL -> {
                if (it.key.equals("canoa")) launch(p);
                if (it.key.equals("embornal")) {
                    open(p, Packets.SCR_BAU, it.name);
                    p.packOpen = true;
                    p.send(new Packets.Slots(p.pack.slots.clone()));
                    w.sound("vestir", p.x, p.y, p.z, .6f, 1.2f);
                }
                if (it.key.equals("berrante")) {
                    if (!p.useReady(60)) return;
                    w.sound("berrante", p.x, p.y, p.z, 2, 1);
                    for (Entity e : w.entities()) if (e instanceof Mob m && m.owner == null && m.dist2(p) < 24 * 24) {
                        if (m.type.temper == EntityType.Temper.PREDADOR || m.type == EntityType.VULTO) m.scare(p);
                        else m.call(p);
                    }
                } else if (it.key.equals("cabaca") && canBuild(p)) {
                    World.Hit hit = fluidRay(p);
                    if (hit != null) scoop(p, hit.x(), hit.y(), hit.z());
                }
            }
            default -> {
                if (it.key.equals("batata")) eatRaw(p, it);
            }
        }
    }

    private static void eatRaw(ServerPlayer p, Item it) {
        if (p.food < 20 && p.useReady(12)) {
            p.food = Math.min(20, p.food + it.food);
            p.spendHeld(1);
        }
    }

    private static World.Hit fluidRay(ServerPlayer p) {
        double a = Math.toRadians(p.yaw), b = Math.toRadians(p.pitch), dx = -Math.sin(a) * Math.cos(b), dy = -Math.sin(b), dz = Math.cos(a) * Math.cos(b);
        World.Hit wall = p.world.raycast(p.x, p.y + 1.62, p.z, dx, dy, dz, 5, true);
        double max = wall == null ? 5 : wall.dist();
        for (double t = 0; t < max; t += .1) {
            int x = MathX.floor(p.x + dx * t), y = MathX.floor(p.y + 1.62 + dy * t), z = MathX.floor(p.z + dz * t), s = p.world.get(x, y, z);
            if (Blocks.of(s).fluid() && Blocks.meta(s) == 0) return new World.Hit(x, y, z, 0, 1, 0, t);
        }
        return null;
    }

    void release(ServerPlayer p, float power) {
        ItemStack h = p.inv.held();
        if (!p.alive() || h == null || h.item().kind != Item.Kind.ARCO || !Float.isFinite(power)) return;
        power = MathX.clamp(power, 0, 1);
        if (power < .15f || !p.useReady(8)) return;
        if (!p.creative() && !p.inv.take(Items.get("flecha"), 1)) {
            p.message("Sem flechas.", 0xe0876a);
            return;
        }
        boolean crit = p.world.rng.nextDouble() < .05 + .02 * p.skill(Skill.PONTARIA);
        Projectile a = shoot(p, EntityType.FLECHA, h.damage() * (.3f + .9f * power) * (1 + .07f * p.skill(Skill.PONTARIA)) * (crit ? 1.6f : 1), .8 + 1.7 * power, .02);
        a.crit = crit;
        p.world.sound("arco", p.x, p.y + 1.5, p.z, 1, .8f + power * .4f);
        p.wearHeld(1);
        p.invDirty = true;
    }

    private static Projectile shoot(ServerPlayer p, EntityType t, float dmg, double speed, double spread) {
        double a = Math.toRadians(p.yaw), b = Math.toRadians(p.pitch), dx = -Math.sin(a) * Math.cos(b), dy = -Math.sin(b), dz = Math.cos(a) * Math.cos(b);
        Projectile q = new Projectile(p.world, t, p, dmg);
        q.pos(p.x + dx * .3, p.y + 1.5 + dy * .3, p.z + dz * .3);
        q.shoot(dx, dy, dz, speed, spread);
        p.world.spawn(q);
        return q;
    }

    void interact(ServerPlayer p, int id) {
        Entity e = p.world.entity(id);
        if (!p.alive() || p.spectator() || e == null || p.dist2(e) > 6 * 6) return;
        if (e instanceof br.vortex.entity.Canoe c) {
            p.board(c);
            return;
        }
        if (e instanceof Mob m) {
            if (m.type.cat == EntityType.Cat.NPC) {
                p.goal(Quest.Goal.CONVERSAR, m.type.key, 1);
                chat(p, m);
            } else if (p.inv.held() != null && p.inv.held().item().tool == ToolType.FOICE && m.shear()) {
                p.wearHeld(1);
                p.journal.count(Stat.TOSQUIAS, 1);
            } else if (m.sated(p.inv.held())) p.message(m.type.nome + (m.loveTicks > 0 ? " já comeu e procura um par." : " está de barriga cheia."), 0xe8d9a0);
            else if (p.inv.held() != null && m.feed(p, p.inv.held())) p.spendHeld(1);
            else if (p.inv.held() == null && m.command(p)) return;
            else useItem(p);
        }
    }

    /** Fala, trocas e encomenda do morador. */
    private void chat(ServerPlayer p, Mob m) {
        List<Trades.Offer> o = Trades.of(m.type);
        ItemStack[] f = new ItemStack[o.size() * 3];
        for (int i = 0; i < o.size(); i++) {
            f[i * 3] = o.get(i).a();
            f[i * 3 + 1] = o.get(i).b();
            f[i * 3 + 2] = o.get(i).out();
        }
        p.send(new Packets.Trades(m.id, m.type.nome, p.tired() ? "Por hoje chega de favor. Volte amanhã." : Trades.line(m.type, p.age / 60), f, p.show(m.type)));
    }

    void favor(ServerPlayer p, int npc, int action) {
        if (!p.alive() || p.spectator()) return;
        if (action == Packets.FAVOR_DESISTIR) {
            p.errand(-1);
            return;
        }
        if (!(p.world.entity(npc) instanceof Mob m) || !m.alive() || m.type.cat != EntityType.Cat.NPC || p.dist2(m) > 64) return;
        if (action == Packets.FAVOR_ACEITAR) p.accept(m.type);
        else if (action == Packets.FAVOR_ENTREGAR && p.deliver(m.type)) {
            p.world.sound("moeda", p.x, p.y, p.z, .7f, 1);
            chat(p, m);
        }
    }

    void trade(ServerPlayer p, int npc, int index) {
        if (!p.alive() || p.spectator() || !(p.world.entity(npc) instanceof Mob m) || !m.alive() || m.type.cat != EntityType.Cat.NPC || p.dist2(m) > 64) return;
        List<Trades.Offer> l = Trades.of(m.type);
        if (index < 0 || index >= l.size()) return;
        Trades.Offer o = l.get(index);
        if (p.inv.count(o.a().item()) < o.a().count() || o.b() != null && p.inv.count(o.b().item()) < o.b().count()) return;
        p.inv.take(o.a().item(), o.a().count());
        if (o.b() != null) p.inv.take(o.b().item(), o.b().count());
        p.give(o.out());
        p.gainXp(2);
        p.journal.count(Stat.TROCAS, 1);
        p.world.sound("moeda", p.x, p.y, p.z, .7f, 1);
    }

    // ---- inventario

    void click(ServerPlayer p, int area, int slot, int button, boolean shift) {
        if (!p.alive() || area < 0 || area > 2) return;
        if (area == 2 && slot == 9) {
            build(p, shift);
            return;
        }
        Container c = p.inv;
        Container open = p.chest == null ? null : p.world.container(p.chest[0], p.chest[1], p.chest[2]);
        if (open != null && !near(p, p.chest[0], p.chest[1], p.chest[2], 8)) open = null;
        if (p.packOpen) open = bag(p.cursor) || p.inv.count(Items.get("embornal")) > 0 ? p.pack : null;
        // um embornal dentro do outro trancaria os dois
        if (open == p.pack && (area == 1 && bag(p.cursor) || area == 0 && shift && slot >= 0 && slot < p.inv.slots.length && bag(p.inv.slots[slot]))) return;
        if (area == 1) c = open;
        if (area == 2) c = p.grid;
        if (c == null || slot < 0 || slot >= c.slots.length) return;
        ItemStack in = c.slots[slot], cur = p.cursor;
        if (shift) {
            if (in == null) return;
            ItemStack rest;
            if (area > 0) rest = p.inv.add(in);
            else if (open != null) rest = open.add(in);
            else if (slot < Inventory.ARMOR && in.item().slot >= 0 && p.inv.slots[Inventory.ARMOR + in.item().slot] == null) {
                p.inv.slots[Inventory.ARMOR + in.item().slot] = in;
                rest = null;
            } else rest = slot < Inventory.HOTBAR ? p.inv.add(in, Inventory.HOTBAR, Inventory.MAIN) : slot < Inventory.MAIN ? p.inv.add(in, 0, Inventory.HOTBAR) : p.inv.add(in);
            c.slots[slot] = rest;
        } else if (area == 0 && !Inventory.accepts(slot, cur)) return;
        else if (cur == null) {
            if (in == null) return;
            int n = button == 1 ? (in.count() + 1) / 2 : in.count();
            p.cursor = in.withCount(n);
            c.slots[slot] = in.withCount(in.count() - n);
        } else if (in == null) {
            int n = button == 1 ? 1 : cur.count();
            c.slots[slot] = cur.withCount(n);
            p.cursor = cur.withCount(cur.count() - n);
        } else if (in.stacks(cur)) {
            int n = Math.min(button == 1 ? 1 : cur.count(), in.item().maxStack - in.count());
            if (n <= 0) return;
            c.slots[slot] = in.withCount(in.count() + n);
            p.cursor = cur.withCount(cur.count() - n);
        } else {
            c.slots[slot] = cur;
            p.cursor = in;
        }
        p.invDirty = true;
        if (open != null && open != p.pack) {
            p.world.touch(p.chest[0], p.chest[2]);
            for (ServerPlayer q : p.world.players()) if (q != p && q.chest != null && java.util.Arrays.equals(q.chest, p.chest)) q.invDirty = true;
        }
    }

    private static boolean bag(ItemStack s) { return s != null && s.item().key.equals("embornal"); }

    void swapHands(ServerPlayer p) {
        if (!p.alive()) return;
        ItemStack a = p.inv.held();
        p.inv.slots[p.inv.selected] = p.inv.offhand();
        p.inv.slots[Inventory.OFFHAND] = a;
        p.invDirty = true;
    }

    void toss(ServerPlayer p, boolean all) {
        if (!p.alive()) return;
        ItemStack s = p.cursor != null ? p.cursor : p.inv.held();
        if (s == null) return;
        int n = all ? s.count() : 1;
        if (p.cursor != null) p.cursor = s.withCount(s.count() - n);
        else p.inv.slots[p.inv.selected] = s.withCount(s.count() - n);
        double a = Math.toRadians(p.yaw);
        var d = p.world.drop(s.withCount(n), p.x, p.y + 1.3, p.z);
        d.vx = -Math.sin(a) * .3;
        d.vz = Math.cos(a) * .3;
        d.pickDelay = 30;
        p.invDirty = true;
    }

    void close(ServerPlayer p) {
        p.chest = null;
        p.packOpen = false;
        p.at = null;
        p.screen = -1;
        p.stowCursor();
        p.stowGrid();
        p.standUp();
        p.invDirty = true;
    }

    /** Arruma a grade para uma receita, ou a esvazia. */
    void arrange(ServerPlayer p, int id, int times) {
        if (!p.alive() || p.spectator()) return;
        p.stowGrid();
        Recipe r = Recipes.of(id);
        if (r == null || !r.grid() || !p.creative() && !r.canCraft(p.inv)) return;
        int[] plan = r.plan(), need = r.need();
        int most = p.creative() ? 1 : r.times(p.inv);
        for (int i = 0; i < 9; i++) if (need[i] > 0) most = Math.min(most, r.in()[plan[i]].item().maxStack / need[i]);
        times = MathX.clamp(times, 1, Math.max(1, most));
        for (int i = 0; i < 9; i++) {
            if (need[i] == 0) continue;
            Item it = r.in()[plan[i]].item();
            int n = need[i] * times;
            if (p.creative()) p.grid.slots[i] = new ItemStack(it, Math.min(n, it.maxStack));
            else if (it.durability > 0) {
                int k = p.inv.worst(it);
                p.grid.slots[i] = p.inv.slots[k];
                p.inv.slots[k] = null;
            } else if (p.inv.take(it, n)) p.grid.slots[i] = new ItemStack(it, n);
        }
        p.world.sound("item", p.x, p.y, p.z, .6f, 1);
    }

    /** Tira o resultado da grade: uma peca para o cursor ou, com all, tudo que der para a mochila. */
    private void build(ServerPlayer p, boolean all) {
        Recipes.Match m = Recipes.match(p.grid);
        if (m == null || !m.enough() || p.spectator()) return;
        Recipe r = m.recipe();
        if (!stationNear(p, r.station())) {
            p.message("Precisa de " + r.station().name + " por perto.", 0xe0b46a);
            return;
        }
        if (p.level < r.level() && !p.creative()) {
            p.message("Essa receita pede nível " + r.level() + ".", 0xe0b46a);
            return;
        }
        ItemStack out = r.out();
        if (out.item().durability > 0) for (int i = 0; i < 9; i++) if (m.cost()[i] > 0 && p.grid.slots[i].item().durability > 0) out = new ItemStack(out.item(), out.count(), 0, p.grid.slots[i].plus());
        int n = all ? m.times(p.grid) : 1;
        if (!all && p.cursor != null && (!p.cursor.stacks(out) || p.cursor.count() + out.count() > out.item().maxStack)) return;
        for (int i = 0; i < 9; i++) if (m.cost()[i] > 0) p.grid.slots[i] = p.grid.slots[i].withCount(p.grid.slots[i].count() - m.cost()[i] * n);
        for (int k = 0; k < n; k++) {
            if (all) p.give(out);
            else p.cursor = p.cursor == null ? out : p.cursor.withCount(p.cursor.count() + out.count());
            p.crafted(r);
        }
        p.gainXp(Math.min(20, n * (r.level() + 1) / 2));
        p.world.sound(r.station() == Blocks.ALTAR ? "magia" : "fabrica", p.x, p.y, p.z, .8f, 1);
        p.invDirty = true;
    }

    private static boolean stationNear(ServerPlayer p, Block st) {
        if (st == null) return true;
        int bx = MathX.floor(p.x), by = MathX.floor(p.y), bz = MathX.floor(p.z);
        for (int dy = -3; dy <= 3; dy++) for (int dz = -5; dz <= 5; dz++) for (int dx = -5; dx <= 5; dx++) if (p.world.block(bx + dx, by + dy, bz + dz) == st) return true;
        return false;
    }

    void craft(ServerPlayer p, int id, int times) {
        Recipe r = Recipes.of(id);
        if (r == null || !p.alive() || p.spectator()) return;
        if (!stationNear(p, r.station())) {
            p.message("Precisa de " + r.station().name + " por perto.", 0xe0b46a);
            return;
        }
        if (p.level < r.level() && !p.creative()) {
            p.message("Essa receita pede nível " + r.level() + ".", 0xe0b46a);
            return;
        }
        times = MathX.clamp(times, 1, 64);
        boolean fire = r.station() == Blocks.FORNALHA;
        int made = 0;
        for (; made < times; made++) {
            ItemStack out = r.out();
            if (!p.creative()) {
                if (!r.canCraft(p.inv)) break;
                if (fire && !burn(p, r)) {
                    if (made == 0) p.message("Falta combustível: turfa, tronco, tábua, galho ou cabaça com lava.", 0xe0b46a);
                    break;
                }
                // o arco melhorado que vira outro arco leva a melhoria junto
                for (ItemStack s : r.in()) {
                    if (s.item().durability > 0 && out.item().durability > 0) out = new ItemStack(out.item(), out.count(), 0, p.inv.slots[p.inv.worst(s.item())].plus());
                    p.inv.take(s.item(), s.count());
                }
            }
            p.give(out);
            p.crafted(r);
        }
        if (made == 0) return;
        p.gainXp(Math.min(20, made * (r.level() + 1) / 2));
        p.world.sound(fire ? "fogo" : r.station() == Blocks.ALTAR ? "magia" : "fabrica", p.x, p.y, p.z, .8f, 1);
        p.invDirty = true;
    }

    /** Gasta um ponto de combustivel; o troco fica guardado no jogador ate acabar. */
    private boolean burn(ServerPlayer p, Recipe r) {
        if (p.heat >= 1) {
            p.heat--;
            return true;
        }
        int best = -1, lava = -1;
        for (int i = 0; i < Inventory.MAIN; i++) {
            ItemStack s = p.inv.slots[i];
            if (s == null || s.item().fuel == 0) continue;
            if (s.item().key.equals("cabaca_lava")) {
                lava = i;
                continue;
            }
            boolean needed = false;
            for (ItemStack n : r.in()) needed |= n.item() == s.item();
            if (!needed && (best < 0 || s.item().fuel > p.inv.slots[best].item().fuel)) best = i;
        }
        // a lava dura muito: so entra quando nao ha outro combustivel, e devolve a cabaca
        if (best < 0) best = lava;
        if (best < 0) return false;
        ItemStack f = p.inv.slots[best];
        p.inv.slots[best] = best == lava ? ItemStack.of("cabaca", 1) : f.withCount(f.count() - 1);
        p.heat += f.item().fuel - 1;
        return true;
    }

    /** Oferenda no Altar de Rezas: so gasta quando a bencao vale. */
    private void bless(ServerPlayer p, int x, int y, int z) {
        ItemStack held = p.inv.held();
        Blessing o = Blessing.of(held.item());
        if (p.blessed()) {
            p.message("O altar já atendeu você hoje. Volte amanhã.", 0xe0b46a);
            return;
        }
        if (p.level(o.effect) > 1) {
            p.message("Um efeito mais forte já está em você. Espere ele passar.", 0xe0b46a);
            return;
        }
        if (!p.creative() && held.count() < o.amount) {
            p.message("A oferenda pede " + o.amount + "x " + held.item().name + " na mão.", 0xe0b46a);
            return;
        }
        p.spendHeld(o.amount);
        p.bless();
        p.effect(o.effect, o.secs * 20, 1);
        p.message(o.nome + ": " + o.effect.nome + " por " + o.time() + ".", 0x8fe3b0);
        p.world.fx(Fx.LUME, x + .5, y + 1.1, z + .5, 0);
        p.world.sound("magia", x, y, z, 1, 1.1f);
    }

    /** Material da forja conforme o nivel do item. */
    public static ItemStack upgradeCost(ItemStack s) {
        String[] m = {"barra_cobre", "barra_ferro", "barra_ouro", "turmalina", "rubi_brasa"};
        return s.plus() >= ItemStack.MAX_PLUS ? null : ItemStack.of(m[s.plus()], 2 + s.plus());
    }

    /** O que volta ao desfazer o ultimo aprimoramento: metade do material dele. Nulo se nao ha o que desfazer. */
    public static ItemStack undoGain(ItemStack s) {
        if (s == null || s.item().durability == 0 || s.plus() < 1) return null;
        ItemStack c = upgradeCost(new ItemStack(s.item(), 1, 0, s.plus() - 1));
        return c.withCount(c.count() / 2);
    }

    /** Aprimorar deixa a peca nova; se a gasta pudesse voltar atras, desfazer e refazer seria um conserto quase de graca. */
    public static boolean undoFit(ItemStack s) { return s.wear() * 4 <= s.maxWear(); }

    private void undo(ServerPlayer p, int slot) {
        if (!p.alive() || slot >= Inventory.SIZE || !stationNear(p, Blocks.FORJA)) return;
        ItemStack s = p.inv.slots[slot], back = undoGain(s);
        if (back == null) return;
        if (!undoFit(s)) {
            p.message("A peça está gasta demais para desfazer.", 0xe0b46a);
            return;
        }
        ItemStack o = new ItemStack(s.item(), 1, 0, s.plus() - 1);
        // a mesma parte gasta, arredondada contra o jogador
        p.inv.slots[slot] = new ItemStack(s.item(), 1, (s.wear() * o.maxWear() + s.maxWear() - 1) / s.maxWear(), s.plus() - 1);
        p.invDirty = true;
        if (!p.creative()) p.give(back);
        p.world.fx(Fx.APRIMORA, p.x, p.y + 1, p.z, 0);
    }

    /** slot negativo (~vaga) desfaz o ultimo aprimoramento. */
    void upgrade(ServerPlayer p, int slot) {
        if (slot < 0) {
            undo(p, ~slot);
            return;
        }
        if (!p.alive() || slot >= Inventory.SIZE || !stationNear(p, Blocks.FORJA)) return;
        ItemStack s = p.inv.slots[slot];
        if (s == null || s.item().durability == 0 || s.plus() >= ItemStack.MAX_PLUS) return;
        ItemStack cost = upgradeCost(s);
        int lv = 2 + s.plus() * 2;
        if (!p.creative()) {
            if (p.level < lv) {
                p.message("A forja pede nível " + lv + " para esse aprimoramento.", 0xe0b46a);
                return;
            }
            if (!p.inv.take(cost.item(), cost.count())) {
                p.message("Falta " + cost.count() + "x " + cost.item().name + ".", 0xe0b46a);
                return;
            }
        }
        p.inv.slots[slot] = new ItemStack(s.item(), 1, 0, s.plus() + 1);
        p.invDirty = true;
        p.world.fx(Fx.APRIMORA, p.x, p.y + 1, p.z, 0);
        p.journal.count(Stat.APRIMOROS, 1);
        p.journal.reach(Stat.MAIOR_APRIMORO, s.plus() + 1);
    }

    void creativeTake(ServerPlayer p, int id) {
        if (!p.creative() || id < 0 || id >= Items.count()) return;
        Item it = Items.of(id);
        p.cursor = it.key.equals("ar") ? null : new ItemStack(it, it.maxStack);
        p.invDirty = true;
    }

    /** Dano em area dos raios. */
    void lightning(ServerWorld w, double x, double y, double z) {
        w.fx(Fx.RAIO, x, y, z, 0);
        for (Entity e : w.entities()) if (e instanceof Living l && l.dist2(x, y, z) < 9) {
            l.hurt(DamageType.MAGIA, 6, null, 0);
            l.effect(Effect.FOGO, 60, 1);
        }
    }

}
