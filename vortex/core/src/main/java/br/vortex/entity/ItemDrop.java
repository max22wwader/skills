package br.vortex.entity;

import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.net.Fx;
import br.vortex.save.Tag;
import br.vortex.server.ServerPlayer;
import br.vortex.server.ServerWorld;
import br.vortex.util.MathX;
import br.vortex.world.BlockView;
import br.vortex.world.Blocks;
import java.util.Set;

public final class ItemDrop extends Entity {
    private static final Set<String> RARE = Set.of("turmalina", "rubi_brasa", "vortexita", "barra_vortexita", "barra_ouro", "ouro_bruto", "coracao_brasa", "seiva_guardia", "essencia_breu", "presa", "moeda");

    public ItemStack stack;
    private final boolean floats;
    public int pickDelay = 8;
    /** Caiu da mochila de quem morreu: nunca e descartado por falta de espaco. */
    public boolean kept;
    /** Unidades que nenhum jogador pegou ainda (ovo recem-posto); largar e pegar de novo nao conta. */
    public int fresh;

    public ItemDrop(ServerWorld w, ItemStack s) {
        super(w, EntityType.ITEM);
        stack = s;
        floats = s.item().floats();
    }

    @Override
    public int data() { return stack.item().id; }
    @Override
    public String name() { return String.valueOf(stack.count()); }

    /** Raro, aprimorado, com desgaste proprio ou de quem morreu. */
    public boolean precious() {
        Item i = stack.item();
        return kept || stack.plus() > 0 || i.durability > 0 || i.reviveHeal > 0 || i.kind == Item.Kind.ESPECIAL || RARE.contains(i.key);
    }

    /** Os primeiros a sair quando falta espaco: blocos, galho e fibra. */
    public boolean plain() { return stack.item().block != null || stack.item().key.equals("galho") || stack.item().key.equals("fibra"); }

    @Override
    public void tick() {
        age++;
        if (pickDelay > 0) pickDelay--;
        // parado no chao: basta conferir de vez em quando se o apoio continua la
        if (!onGround || Math.abs(vx) + Math.abs(vz) > 1e-3 || (age + id) % 4 == 0) {
            physics(.04, .98);
            if (inWater) swim();
            if (collides(world)) free();
        }
        if (inLava && !stack.item().key.contains("brasa") && !stack.item().key.contains("vortexita")) {
            world.fx(Fx.FUMACA, x, y, z, 0);
            removed = true;
            return;
        }
        if (age > 20 * 300) {
            removed = true;
            return;
        }
        if (age % 20 == 0) merge();
        if (pickDelay > 0) return;
        for (ServerPlayer p : world.players()) {
            if (!p.alive() || p.spectator()) continue;
            double d = p.dist2(x, y - .6, z);
            if (d < 1.7) {
                ItemStack rest = p.inv.add(stack);
                int got = stack.count() - (rest == null ? 0 : rest.count());
                if (got == 0) continue;
                p.collected(stack.withCount(got), Math.min(got, fresh));
                fresh -= Math.min(got, fresh);
                p.invDirty = true;
                world.sound("coleta", x, y, z, .5f, 1);
                if (rest == null) {
                    stack = stack.withCount(1);
                    removed = true;
                    return;
                }
                stack = rest;
                stateVersion++;
            } else if (d < 7 && p.inv.fits(stack)) {
                double s = .05 / Math.sqrt(d);
                vx += (p.x - x) * s;
                vz += (p.z - z) * s;
            }
        }
    }

    /** O leve sobe e descansa na superficie; o pesado vai logo ao fundo. */
    private void swim() {
        if (!floats) {
            vy = Math.max(vy - .03, -.3);
            return;
        }
        int bx = MathX.floor(x), by = MathX.floor(y + .1), bz = MathX.floor(z);
        if (world.block(bx, by, bz) != Blocks.AGUA) return;
        if (world.block(bx, by + 1, bz) == Blocks.AGUA) {
            vy = Math.min(.12, vy + .03);
            return;
        }
        // a gravidade do proximo passo ja entra na conta: parado e parado mesmo
        double want = by + .62 - y;
        vy = (MathX.clamp(want * .25, -.1, .1) + .01) / .8;
        if (Math.abs(want) < .02) vy = .01 / .8;
    }

    /** Dentro de algo firme (bloco posto em cima, porta que fechou): sobe para o topo dele ou sai pelo lado. */
    private void free() {
        double ox = x, oy = y, oz = z;
        for (int side = 0; side < 5; side++) {
            pos(side == 1 ? MathX.floor(ox) - .2 : side == 2 ? MathX.floor(ox) + 1.2 : ox, oy, side == 3 ? MathX.floor(oz) - .2 : side == 4 ? MathX.floor(oz) + 1.2 : oz);
            for (int i = 0; side == 0 && i < 4 && collides(world); i++) y = top(world);
            if (!collides(world)) {
                vx = vy = vz = 0;
                return;
            }
        }
        // soterrado: sobe aos poucos ate achar um vao
        pos(ox, Math.floor(oy) + 1, oz);
        vx = vy = vz = 0;
    }

    /** Face de cima da caixa mais alta em que o item esta metido. */
    private double top(BlockView v) {
        double r = w / 2, t = y;
        for (int by = MathX.floor(y); by <= MathX.floor(y + h - 1e-4); by++)
            for (int bz = MathX.floor(z - r); bz <= MathX.floor(z + r); bz++)
                for (int bx = MathX.floor(x - r); bx <= MathX.floor(x + r); bx++)
                    for (float[] b : v.collision(bx, by, bz)) if (intersects(bx, by, bz, new float[][]{b})) t = Math.max(t, by + b[4] + 1e-6);
        return t;
    }

    private void merge() {
        if (stack.count() >= stack.item().maxStack) return;
        for (int i = 0, n = world.crowd.around(x, z, 1.3); i < n; i++)
            if (world.crowd.found[i] instanceof ItemDrop o && o != this && !o.removed && o.stack.count() + stack.count() <= stack.item().maxStack && dist2(o) < 1.5) absorb(o);
    }

    /** Puxa para esta pilha o que couber da outra, se for igual. */
    public void absorb(ItemDrop o) {
        int n = o.stack.stacks(stack) ? Math.min(o.stack.count(), stack.item().maxStack - stack.count()) : 0;
        if (n <= 0) return;
        stack = stack.withCount(stack.count() + n);
        int f = Math.min(n, o.fresh);
        fresh += f;
        o.fresh -= f;
        kept |= o.kept;
        age = Math.min(age, o.age);
        stateVersion++;
        if (n == o.stack.count()) o.removed = true;
        else {
            o.stack = o.stack.withCount(o.stack.count() - n);
            o.stateVersion++;
        }
    }

    @Override
    public Tag save() {
        Tag t = super.save().put("item", Tag.stack(stack)).put("age", age);
        if (kept) t.put("morte", true);
        if (fresh > 0) t.put("novos", fresh);
        return t;
    }

    @Override
    public void load(Tag t) {
        super.load(t);
        age = t.i("age", 0);
        kept = t.b("morte", false);
        fresh = Math.min(stack.count(), Math.max(0, t.i("novos", 0)));
    }
}
