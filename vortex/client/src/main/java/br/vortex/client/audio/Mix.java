package br.vortex.client.audio;

import br.vortex.client.world.Ambience;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.Session;
import br.vortex.entity.EntityType;
import java.util.List;

/** Decide o que se ouve em cada momento. A mesma mistura no computador e no navegador. */
public final class Mix {
    private Mix() {}

    /** Camas de ambiente, na ordem de {@link #beds}. */
    public static final List<String> BEDS = List.of("amb_dia", "amb_noite", "amb_chuva", "amb_rio", "amb_fogo", "amb_caverna", "amb_vento", "amb_braseiro");

    private static boolean night(Session s) {
        long t = (long) s.time % 24000;
        return t > 12600 && t < 23400;
    }

    /** Peso de cada cama, 0 a 1. Sem mundo aberto toca o fundo do menu. */
    public static double[] beds(Session s, Ambience b) {
        if (s == null) return new double[]{.17, 0, 0, .1, 0, 0, 0, 0};
        if (s.world.dim == 1) return new double[]{0, 0, 0, 0, b.fire * .7, 0, 0, .8};
        double open = 1 - b.cave, dry = 1 - s.rain * .8, life = .3 + b.forest * .7;
        boolean night = night(s);
        return new double[]{night ? 0 : open * dry * life * .55, night ? open * dry * (.4 + life * .4) : 0, s.rain * (1 - b.cave * .85) * .8, b.water * .75, b.fire * .7, b.cave * .8,
            Math.max(b.wind * .7, s.rain * .25 * open), 0};
    }

    public static Composer.Mood mood(Session s, Ambience b) {
        if (s == null) return Composer.Mood.MENU;
        for (ClientEntity e : s.entities.values()) if (e.type.cat == EntityType.Cat.CHEFE && e.dead == 0 && s.me.dist2(e.x, e.y, e.z) < 45 * 45) return Composer.Mood.CHEFE;
        return s.world.dim == 1 ? Composer.Mood.BRASEIRO : b.cave > .6 ? Composer.Mood.CAVERNA : night(s) ? Composer.Mood.NOITE : Composer.Mood.DIA;
    }
}
