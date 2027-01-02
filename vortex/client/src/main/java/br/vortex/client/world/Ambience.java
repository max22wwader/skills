package br.vortex.client.world;

import br.vortex.client.world.Particles.Look;
import br.vortex.client.world.Particles.P;
import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.server.WorldEvent;
import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.Mat;

/** Vida do cenario: chamas, folhas caindo, vaga-lumes, brasas no ar, respingos de chuva. */
public final class Ambience {
    /** Quanto o ouvinte esta perto de cada coisa, 0 a 1; alimenta os sons de ambiente. */
    public double water, fire, forest, cave, wind;
    private double wAcc, fAcc, lAcc;
    private int scans;

    public void tick(Session s) {
        ClientWorld w = s.world;
        Particles q = s.particles;
        PlayerController me = s.me;
        int px = MathX.floor(me.x), py = MathX.floor(me.y + 1), pz = MathX.floor(me.z);
        if (!w.loaded(px, pz)) return;
        int n = 120 + q.amount * 60;
        for (int i = 0; i < n; i++) {
            int r = i % 3 == 0 ? 24 : 12, x = px + q.r.nextInt(-r, r + 1), y = py + q.r.nextInt(-r / 2, r / 2 + 1), z = pz + q.r.nextInt(-r, r + 1);
            Block b = w.block(x, y, z);
            if (b == Blocks.AR) continue;
            double near = 1 - Math.sqrt(me.dist2(x, y, z)) / 24;
            if (b == Blocks.AGUA) wAcc += Math.max(0, near) * (w.block(x, y + 1, z) == Blocks.AR ? 1 : .1);
            if (b.mat == Mat.FOLHA) lAcc += Math.max(0, near);
            block(s, b, x, y, z);
        }
        // chamas proximas sao varridas por inteiro em quatro fatias, uma por passo, para nao piscarem
        int R = 9, slice = (int) (s.ticks % 4);
        if (q.amount > 0) for (int y = py - 4; y <= py + 5; y++)
            for (int z = pz - R; z <= pz + R; z++)
                for (int x = px - R + slice; x <= px + R; x += 4) {
                    int st = w.get(x, y, z);
                    if (st == 0) continue;
                    Block b = Blocks.of(st);
                    if (b.lr > 9 && b.shape == br.vortex.world.Shape.BOXES) flame(s, b, st >> 10 & 63, x, y, z);
                }
        if (++scans >= 10) {
            double t = scans * n;
            water += (Math.min(1, wAcc / t * 24) - water) * .3;
            fire += (Math.min(1, fAcc / scans * 3) - fire) * .3;
            forest += (Math.min(1, lAcc / t * 30) - forest) * .3;
            boolean under = w.skyLight(px, py, pz) < 2 && py < w.top(px, pz) - 6;
            cave += ((under ? 1 : 0) - cave) * .2;
            wind += (MathX.clamp((me.y - 76) / 40, 0, 1) * (under ? 0 : 1) - wind) * .2;
            scans = 0;
            wAcc = fAcc = lAcc = 0;
        }
        air(s, w, q, me);
        for (ClientEntity e : s.entities.values()) entity(s, e);
        if (s.effect(br.vortex.combat.Effect.FOGO) > 0) s.flames(me.x, me.y + .8, me.z, 2, .4);
    }

    private void flame(Session s, Block b, int meta, int x, int y, int z) {
        Particles q = s.particles;
        fAcc += b == Blocks.FOGUEIRA ? .6 : .02;
        if (b == Blocks.FOGUEIRA) {
            s.flames(x + .5, y + .35, z + .5, 3, .24);
            if (q.r.nextInt(3) == 0) smoke(q, x + .5, y + .9, z + .5, .2f, 60);
            if (q.r.nextInt(16) == 0) s.sounds.play("crepita", x + .5, y + .5, z + .5, .6, .9 + q.r.nextDouble() * .2);
        } else if (b == Blocks.TOCHA || b.key.equals("tocha_ritual")) {
            if (q.r.nextInt(2) == 0) return;
            float[] c = b.outline(meta, 0)[0];
            double fx = x + (c[0] + c[3]) / 2, fy = y + c[4] + .04, fz = z + (c[2] + c[5]) / 2;
            P p = q.add(Look.CHAMA, fx + q.rnd(.02), fy, fz + q.rnd(.02));
            p.color = b == Blocks.TOCHA ? 0xffa43a : 0x7af0d0;
            p.vy = .012;
            p.gravity = 0;
            p.size = .065f;
            p.grow = -.004f;
            p.life = 10 + q.r.nextInt(6);
            p.glow = true;
            if (q.r.nextInt(6) == 0) smoke(q, fx, fy + .1, fz, .05f, 24);
        }
    }

    private static void smoke(Particles q, double x, double y, double z, float size, int life) {
        P p = q.add(Look.FUMACA, x, y, z);
        p.color = 0x6a6662;
        p.vy = .035;
        p.vx = q.rnd(.006);
        p.vz = q.rnd(.006);
        p.gravity = -.0004f;
        p.size = size;
        p.grow = size * .04f;
        p.alpha = .45f;
        p.life = life;
        p.turn = (float) q.rnd(.05);
    }

    private void block(Session s, Block b, int x, int y, int z) {
        Particles q = s.particles;
        ClientWorld w = s.world;
        if (b == Blocks.LAVA && w.block(x, y + 1, z) == Blocks.AR) {
            if (q.r.nextInt(8) == 0) {
                P p = q.add(Look.BRILHO, x + q.r.nextDouble(), y + 1, z + q.r.nextDouble());
                p.color = 0xff8a2a;
                p.vy = .12 + q.r.nextDouble() * .16;
                p.vx = q.rnd(.05);
                p.vz = q.rnd(.05);
                p.gravity = .012f;
                p.size = .07f;
                p.glow = true;
                p.life = 40;
            }
            fAcc += .05;
        } else if (b == Blocks.PORTAL) {
            for (int i = 0; i < 2; i++) {
                double a = q.r.nextDouble() * 6.28, d = 1 + q.r.nextDouble();
                P p = q.add(Look.BRILHO, x + .5 + Math.cos(a) * d, y + .7 + q.r.nextDouble() * 1.6, z + .5 + Math.sin(a) * d);
                p.color = q.r.nextBoolean() ? 0xa07aff : 0x6fe8f0;
                p.vx = -Math.sin(a) * .09 - Math.cos(a) * .03;
                p.vz = Math.cos(a) * .09 - Math.sin(a) * .03;
                p.vy = -.02;
                p.gravity = 0;
                p.drag = .99f;
                p.size = .09f;
                p.glow = true;
                p.life = 34;
            }
            if (q.r.nextInt(5) == 0) s.sounds.play("portal", x, y, z, .35, .8);
        } else if (b == Blocks.ALTAR && q.r.nextInt(2) == 0) {
            P p = q.add(Look.ESTRELA, x + q.r.nextDouble(), y + .9, z + q.r.nextDouble());
            p.color = 0x8af0c8;
            p.vy = .02;
            p.gravity = 0;
            p.size = .05f;
            p.glow = true;
            p.life = 40;
        } else if (b.key.startsWith("folha_") && b != Blocks.FOLHA_BRASA && q.r.nextInt(26) == 0 && w.block(x, y - 1, z) == Blocks.AR) {
            P p = q.add(Look.BLOCO, x + q.r.nextDouble(), y - .1, z + q.r.nextDouble());
            p.texture = b.id;
            p.vx = q.rnd(.02) + .015;
            p.vz = q.rnd(.02);
            p.gravity = .0022f;
            p.drag = .97f;
            p.size = .05f;
            p.u = q.r.nextFloat() * .8f;
            p.v = q.r.nextFloat() * .8f;
            p.turn = (float) q.rnd(.12);
            p.collide = true;
            p.life = 150;
        } else if (b == Blocks.COGUMELO_LUME && q.r.nextInt(3) == 0) {
            P p = q.add(Look.BRILHO, x + q.r.nextDouble(), y + .5, z + q.r.nextDouble());
            p.color = 0x7af0d8;
            p.vy = .01;
            p.gravity = 0;
            p.size = .035f;
            p.glow = true;
            p.life = 60;
        }
    }

    private void air(Session s, ClientWorld w, Particles q, PlayerController me) {
        double x = me.x + q.rnd(16), y = me.y + q.rnd(6) + 2, z = me.z + q.rnd(16);
        int ix = MathX.floor(x), iy = MathX.floor(y), iz = MathX.floor(z);
        if (w.dim == 1) {
            for (int i = q.count(2); i > 0; i--) {
                P p = q.add(Look.PONTO, me.x + q.rnd(18), me.y + q.rnd(9), me.z + q.rnd(18));
                boolean ember = q.r.nextInt(3) != 0;
                p.color = ember ? 0xff8a3a : 0x7a7074;
                p.glow = ember;
                p.vx = .02 + q.rnd(.02);
                p.vy = ember ? .015 : -.02;
                p.vz = q.rnd(.02);
                p.gravity = 0;
                p.drag = 1;
                p.size = .028f;
                p.life = 120;
            }
            return;
        }
        long t = (long) s.time % 24000;
        Biome b = w.biome(ix, iz);
        boolean fair = s.env.event() == WorldEvent.VAGALUMES.ordinal(), night = t > 12800 && t < 23000;
        if (night && s.rain < .3 && (fair || q.r.nextInt(7) == 0) && w.skyLight(ix, iy, iz) > 6 && w.get(ix, iy, iz) == 0 && iy - w.ground(ix, iz) < 5) {
            P p = q.add(Look.BRILHO, x, y, z);
            p.color = fair ? 0xfff07a : 0xd8f06a;
            p.vx = q.rnd(.03);
            p.vy = q.rnd(.015);
            p.vz = q.rnd(.03);
            p.gravity = 0;
            p.drag = .995f;
            p.size = .05f;
            p.glow = true;
            p.life = 90;
        }
        if (!night && s.rain < .2 && (b == Biome.MATA_YBYRA || b == Biome.VALE || b == Biome.MATA_NEBLINA) && q.r.nextInt(5) == 0 && w.skyLight(ix, iy, iz) > 10 && w.get(ix, iy, iz) == 0) {
            // polen contra o sol
            P p = q.add(Look.PONTO, x, y, z);
            p.color = 0xfff6d0;
            p.vx = .01;
            p.gravity = 0;
            p.drag = 1;
            p.size = .014f;
            p.alpha = .6f;
            p.life = 110;
        }
        if (s.rain > .2) for (int i = q.count((int) (6 * s.rain)); i > 0; i--) {
            int rx = ix + q.r.nextInt(-8, 9), rz = iz + q.r.nextInt(-8, 9), g = w.top(rx, rz);
            if (g < me.y - 12 || g > me.y + 8 || w.biome(rx, rz) == null) continue;
            P p = q.add(Look.GOTA, rx + q.r.nextDouble(), g + 1.02, rz + q.r.nextDouble());
            p.color = 0xc8dce6;
            p.vy = .06;
            p.vx = q.rnd(.03);
            p.vz = q.rnd(.03);
            p.gravity = .02f;
            p.size = .025f;
            p.life = 6;
        }
    }

    private static void entity(Session s, ClientEntity e) {
        Particles q = s.particles;
        double h = e.type.h, k = e.baby() ? .5 : 1;
        if (e.flag(Entity.F_FOGO)) s.flames(e.x, e.y + h * .5 * k, e.z, 2, e.type.w * .6);
        if (e.flag(Entity.F_AMOR) && s.ticks % 12 == 0) q.burst(Look.CORACAO, 0xffffff, e.x, e.y + h * k + .2, e.z, 2, .3, .03, false);
        if (e.revive > 0 && e.revive % 3 == 0) q.spiral(0xffd27a, e.x, e.y, e.z, .7, 1.8, 6);
        if (e.dead > 0) {
            int c = e.type.monster() ? e.type.name().equals("BRASINO") || e.type.name().contains("BRASEIRO") || e.type == EntityType.FORNALHEIRO ? 0xff8a3a : 0x9a7ae0 : 0xfff0d0;
            q.burst(Look.BRILHO, c, e.x, e.y + h * .5, e.z, 2, h * .4, .05, true);
        }
        if (e.dead == 0) switch (e.type) {
            case VULTO, MAE_BREU -> {
                if (s.ticks % 3 == 0) {
                    P p = q.add(Look.FUMACA, e.x + q.rnd(e.type.w * .5), e.y + q.r.nextDouble() * h, e.z + q.rnd(e.type.w * .5));
                    p.color = 0x2a1a40;
                    p.gravity = -.001f;
                    p.size = .22f;
                    p.alpha = .5f;
                    p.life = 24;
                    p.turn = (float) q.rnd(.08);
                }
            }
            case LUME -> q.burst(Look.BRILHO, 0x8df3f2, e.x, e.y + .15, e.z, 2, .06, .01, true);
            case BRASA -> s.flames(e.x, e.y + .2, e.z, 3, .12);
            case BRASINO, SENHOR_BRASEIRO, FORNALHEIRO -> {
                if (s.ticks % 3 == 0) s.flames(e.x, e.y + h, e.z, e.type.h > 2 ? 4 : 1, e.type.w * .3);
            }
            case MARIPOSA_LUME -> {
                if (s.ticks % 4 == 0) q.burst(Look.BRILHO, 0xa8ffe0, e.x, e.y + .3, e.z, 1, .2, .01, true);
            }
            case ALMA_PENADA -> {
                if (s.ticks % 5 == 0) q.burst(Look.PONTO, 0xff9a4a, e.x, e.y + .4, e.z, 1, .3, .01, true);
            }
            default -> { }
        }
    }
}
