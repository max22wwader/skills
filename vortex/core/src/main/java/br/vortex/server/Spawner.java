package br.vortex.server;

import static br.vortex.entity.EntityType.*;

import br.vortex.entity.Entity;
import br.vortex.entity.EntityType;
import br.vortex.entity.EntityType.Cat;
import br.vortex.entity.EntityType.Move;
import br.vortex.entity.Mob;
import br.vortex.util.MathX;
import br.vortex.world.Biome;
import br.vortex.world.Block;
import br.vortex.world.Blocks;
import br.vortex.world.World;
import java.util.EnumMap;
import java.util.Map;
import java.util.SplittableRandom;

/** Povoa os arredores de cada jogador conforme bioma, luz, hora e dificuldade. */
public final class Spawner {
    /** Repetir uma especie aumenta o peso. */
    private static final Map<Biome, EntityType[]> LAND = new EnumMap<>(Biome.class), MONSTERS = new EnumMap<>(Biome.class);

    static {
        LAND.put(Biome.MATA_YBYRA, new EntityType[]{ONCA, PANTERA, ARARA, ARARA, TUCANO, TUCANO, MACACO, MACACO, ANTA, ANTA, SAPO, PORCO});
        LAND.put(Biome.CHAPADA, new EntityType[]{TAMANDUA, TAMANDUA, LOBO_GUARA, VACA, VACA, ARARA, ANTA, PORCO, GALINHA});
        LAND.put(Biome.ALAGADOS, new EntityType[]{CAPIVARA, CAPIVARA, CAPIVARA, JACARE, JACARE, ONCA, ARARA, VACA, SAPO, TARTARUGA});
        LAND.put(Biome.SERTAO, new EntityType[]{LOBO_GUARA, PORCO, PORCO, VACA, TAMANDUA, GALINHA});
        LAND.put(Biome.MATA_NEBLINA, new EntityType[]{MACACO, MACACO, TUCANO, TUCANO, PANTERA, ANTA, PORCO, PORCO, SAPO});
        LAND.put(Biome.COXILHAS, new EntityType[]{VACA, VACA, VACA, PORCO, PORCO, CAPIVARA, LOBO_GUARA, OVELHA, OVELHA, OVELHA, GALINHA, GALINHA});
        LAND.put(Biome.MANGUE, new EntityType[]{JACARE, SAPO, SAPO, TARTARUGA, CAPIVARA});
        LAND.put(Biome.COSTA, new EntityType[]{TARTARUGA, TARTARUGA, PORCO, ARARA});
        LAND.put(Biome.SERRA, new EntityType[]{LOBO_GUARA, PANTERA, VACA, ANTA, OVELHA, OVELHA});
        LAND.put(Biome.VALE, new EntityType[]{CAPIVARA, CAPIVARA, MACACO, TUCANO, VACA, PORCO, ONCA, SAPO, GALINHA});
        LAND.put(Biome.MAR, new EntityType[]{TARTARUGA});

        EntityType[] base = {TOCO_VIVO, TOCO_VIVO, VULTO, VULTO, ESPINHACO, CASCA_OCA, MARIPOSA_LUME};
        for (Biome b : Biome.values()) if (!b.braseiro()) MONSTERS.put(b, base);
        MONSTERS.put(Biome.ALAGADOS, new EntityType[]{LAMACENTO, LAMACENTO, LAMACENTO, VULTO, MARIPOSA_LUME, MARIPOSA_LUME, TOCO_VIVO});
        MONSTERS.put(Biome.MANGUE, new EntityType[]{LAMACENTO, LAMACENTO, VULTO, MARIPOSA_LUME});
        MONSTERS.put(Biome.SERTAO, new EntityType[]{ESPINHACO, ESPINHACO, ESPINHACO, CASCA_OCA, VULTO});
        MONSTERS.put(Biome.CAATINGA_CINZAS, new EntityType[]{BRASINO, BRASINO, BRASINO, CARCARA_CINZA, CASCA_OCA});
        MONSTERS.put(Biome.MATA_CARVAO, new EntityType[]{BRASINO, BRASINO, ALMA_PENADA, ALMA_PENADA, FORNALHEIRO});
        MONSTERS.put(Biome.CAMPOS_RUBROS, new EntityType[]{CARCARA_CINZA, CARCARA_CINZA, BRASINO, FORNALHEIRO, ALMA_PENADA});
        MONSTERS.put(Biome.MAR_BRASA, new EntityType[]{CARCARA_CINZA, CARCARA_CINZA, BRASINO});
    }

    private final ServerWorld w;

    Spawner(ServerWorld w) {
        this.w = w;
    }

    public static EntityType[] animals(Biome b) { return LAND.getOrDefault(b, new EntityType[0]); }
    public static EntityType[] monsters(Biome b) { return MONSTERS.getOrDefault(b, new EntityType[0]); }

    void run() {
        SplittableRandom r = w.rng;
        for (ServerPlayer p : w.players()) {
            if (!p.alive() || p.spectator()) continue;
            int animals = 0, fish = 0, monsters = 0;
            for (Entity e : w.entities())
                if (e instanceof Mob m && m.dist2(p) < 100 * 100) {
                    // quem mora numa mina ou ruina perto nao esvazia a noite la fora
                    if (m.type.monster()) monsters += m.persistent ? 0 : 1;
                    else if (m.type == PEIXE) fish++;
                    // nem o curral cheio espanta os bichos do mato
                    else if (m.type.cat == Cat.ANIMAL && !m.persistent && m.owner == null) animals++;
                }
            if (w.dim == 0) {
                for (int i = 0; i < 3 && animals < 14; i++) if (animal(p, r)) animals += 2;
                if (fish < 6) aquatic(p, r, PEIXE, false);
            }
            int diff = w.server.config.difficulty;
            if (diff == 0 || p.age < 200) continue;
            int cap = 4 + diff * 3 + (w.server.event == WorldEvent.LUA_BRASA ? 10 : 0);
            for (int i = 0; i < 6 && monsters < cap; i++) if (monster(p, r)) monsters++;
            if (monsters < cap && w.night() && r.nextInt(6) == 0) aquatic(p, r, PEIXE_BREU, true);
        }
    }

    private double[] ring(ServerPlayer p, SplittableRandom r, int min, int max) {
        double a = r.nextDouble() * Math.PI * 2, d = min + r.nextDouble() * (max - min);
        return new double[]{p.x + Math.cos(a) * d, p.z + Math.sin(a) * d};
    }

    /** O anel e de um jogador; ninguem mais pode ver o bicho brotar do seu lado. */
    private boolean crowded(int x, int z) {
        for (ServerPlayer q : w.players()) if (q.alive() && !q.spectator() && Math.hypot(q.x - x, q.z - z) < 14) return true;
        return false;
    }

    private boolean animal(ServerPlayer p, SplittableRandom r) {
        double[] o = ring(p, r, 24, 72);
        int x = MathX.floor(o[0]), z = MathX.floor(o[1]);
        if (!w.loaded(x, z) || crowded(x, z)) return false;
        EntityType[] t = animals(w.biome(x, z));
        if (t.length == 0) return false;
        EntityType k = t[r.nextInt(t.length)];
        int y = w.ground(x, z);
        if (y < 0 || w.block(x, y - 1, z).key.startsWith("tronco") || w.block(x, y - 1, z).contact > 0) return false;
        int n = k.temper == Temper.PREDADOR ? 1 : 1 + r.nextInt(3);
        for (int i = 0; i < n; i++) {
            int gx = x + r.nextInt(5) - 2, gz = z + r.nextInt(5) - 2, gy = w.loaded(gx, gz) ? w.ground(gx, gz) : -1;
            if (gy < 0 || Math.abs(gy - y) > 3) continue;
            Mob m = place(k, gx + .5, gy + (k.move == Move.VOO ? 4 : 0), gz + .5);
            if (m != null && i == 2) m.makeBaby();
        }
        return true;
    }

    private void aquatic(ServerPlayer p, SplittableRandom r, EntityType k, boolean dark) {
        double[] o = ring(p, r, 16, 48);
        int x = MathX.floor(o[0]), z = MathX.floor(o[1]);
        if (!w.loaded(x, z) || crowded(x, z)) return;
        int y = World.SEA - 1 - r.nextInt(5);
        if (w.block(x, y, z) == Blocks.AGUA && w.block(x, y + 1, z) == Blocks.AGUA && (!dark || w.blockLight(x, y, z) < 5)) place(k, x + .5, y, z + .5);
    }

    private boolean monster(ServerPlayer p, SplittableRandom r) {
        double[] o = ring(p, r, 20, 52);
        int x = MathX.floor(o[0]), z = MathX.floor(o[1]);
        if (!w.loaded(x, z) || crowded(x, z)) return false;
        Biome b = w.biome(x, z);
        EntityType[] t = monsters(b);
        if (t.length == 0) return false;
        EntityType k = t[r.nextInt(t.length)];
        int y = r.nextInt(3) == 0 || w.dim == 1 || p.y > World.SEA && w.night() ? w.ground(x, z) : MathX.clamp((int) p.y + r.nextInt(25) - 12, 4, World.H - 4);
        if (y < 4) return false;
        // desce ate achar piso
        for (int i = 0; i < 8 && !w.block(x, y - 1, z).solid; i++) y--;
        if (!spawnable(x, y, z, k)) return false;
        return place(k, x + .5, y + (k.move == Move.VOO ? 2 : 0), z + .5) != null;
    }

    /** Regras de lugar: piso firme, espaco livre e escuridao. */
    public boolean spawnable(int x, int y, int z, EntityType k) {
        Block f = w.block(x, y - 1, z);
        if (!f.solid || f.mat == br.vortex.world.Mat.FOLHA || f.contact > 0) return false;
        for (int i = 0; i < Math.ceil(k.h); i++) {
            Block a = w.block(x, y + i, z);
            if (a.solid || a.fluid()) return false;
        }
        if (w.blockLight(x, y, z) > 5) return false;
        return w.dim == 1 || w.night() || w.skyLight(x, y, z) <= 3;
    }

    public Mob place(EntityType k, double x, double y, double z) {
        Mob m = new Mob(w, k);
        m.pos(x, y + .02, z);
        if (m.collides(w)) return null;
        m.yaw = w.rng.nextInt(360) - 180;
        if (k.monster()) m.scale(w.biome(MathX.floor(x), MathX.floor(z)).danger);
        w.spawn(m);
        return m;
    }
}
