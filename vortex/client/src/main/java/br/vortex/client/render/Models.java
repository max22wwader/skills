package br.vortex.client.render;

import br.vortex.entity.EntityType;
import java.util.EnumMap;
import java.util.Map;

/** Desenho de cada criatura. Proporcoes inspiradas nos bichos reais e no imaginario brasileiro. */
final class Models {
    private final Map<EntityType, Model> cache = new EnumMap<>(EntityType.class);
    private final Textures tex;

    Models(Textures t) { tex = t; }

    Model get(EntityType t) { return cache.computeIfAbsent(t, this::make); }

    private Model model() { return new Model(tex); }

    /** Tronco e quatro patas: pe0 frente-esq, pe1 frente-dir, pe2 tras-esq, pe3 tras-dir. */
    private Model quad(String skin, int color, double w, double h, double len, double leg, double lw, String legSkin, int legColor) {
        Model m = model().part("corpo", 0, leg + h / 2, 0).skin(skin, color).box(0, 0, 0, w, h, len);
        for (int i = 0; i < 4; i++) m.part("pe" + i, (i & 1) == 0 ? w / 2 - lw / 2 : -w / 2 + lw / 2, leg + .06, i < 2 ? len / 2 - lw * .7 : -len / 2 + lw * .7).skin(legSkin, legColor).box(0, -leg / 2 - .03, 0, lw, leg + .06, lw);
        return m;
    }

    private static Model eyes(Model m, double x, double y, double z, double s, int white, int pupil) {
        m.skin("s_liso", white).pair(x, y, z, s, s, .02);
        return m.skin("s_liso", pupil).pair(x - s * .12, y - s * .05, z + .008, s * .55, s * .7, .02);
    }

    private static Model glowEyes(Model m, double x, double y, double z, double w, double h, int c) { return m.glow(c).pair(x, y, z, w, h, .03); }

    private Model cat(String skin, int belly, int eye) {
        Model m = quad(skin, 0xffffff, .46, .42, 1.05, .46, .17, skin, 0xffffff);
        m.on("corpo").skin(skin, 0xffffff).box(0, .06, .34, .5, .44, .36).skin("s_pelo", belly).box(0, -.2, 0, .34, .06, .8);
        m.part("cabeca", 0, .84, .55).skin(skin, 0xffffff).box(0, .06, .14, .4, .36, .34).box(0, .24, .02, .36, .06, .2);
        m.skin("s_pelo", belly).box(0, -.03, .35, .24, .17, .12).skin("s_liso", 0x2a1a1a).box(0, .04, .415, .1, .05, .02);
        m.skin(skin, 0xffffff).pair(.15, .29, .06, .1, .11, .06).skin("s_liso", 0xf2ecd9).pair(.07, -.12, .38, .03, .06, .03);
        eyes(m, .11, .11, .315, .08, eye, 0x120c0c);
        m.part("cauda", 0, .8, -.52).skin(skin, 0xffffff).box(0, 0, -.22, .09, .09, .46);
        m.part("cauda2", "cauda", 0, 0, -.44).box(0, 0, -.16, .08, .08, .34).skin("s_liso", 0x17100e).box(0, 0, -.33, .09, .09, .05);
        return m;
    }

    private Model bird(int body, int belly, int wing, int tip, int beak, double beakLen, int face) {
        Model m = model().part("corpo", 0, .26, 0).skin("s_pena", body).box(0, 0, 0, .22, .26, .34).skin("s_pena", belly).box(0, -.03, .1, .18, .2, .18);
        m.part("cabeca", 0, .42, .13).skin("s_pena", body).box(0, .07, .02, .19, .19, .19).skin("s_liso", face).pair(.085, .06, .07, .03, .1, .1);
        m.skin("s_liso", beak).box(0, .05, .12 + beakLen / 2, .08, .1, beakLen).skin("s_liso", 0x1a1414).box(0, .02, .12 + beakLen * .85, .082, .06, beakLen * .3);
        m.skin("s_liso", 0x111111).pair(.098, .1, .08, .015, .035, .035);
        m.part("asaE", .11, .34, .04).skin("s_pena", wing).box(.15, 0, -.03, .3, .035, .26);
        m.part("asaE2", "asaE", .3, 0, 0).skin("s_pena", tip).box(.13, 0, -.05, .26, .03, .2);
        m.part("asaD", -.11, .34, .04).skin("s_pena", wing).box(-.15, 0, -.03, .3, .035, .26);
        m.part("asaD2", "asaD", -.3, 0, 0).skin("s_pena", tip).box(-.13, 0, -.05, .26, .03, .2);
        m.part("cauda", 0, .22, -.15).skin("s_pena", tip).box(0, 0, -.2, .12, .035, .42).skin("s_pena", wing).box(0, .02, -.12, .15, .03, .26);
        for (int i = 0; i < 2; i++) m.part("pe" + i, i == 0 ? .06 : -.06, .14, 0).skin("s_liso", 0x3a3430).box(0, -.06, 0, .03, .14, .03).box(0, -.125, .03, .07, .02, .09);
        return m;
    }

    private Model hen() {
        Model m = model().part("corpo", 0, .32, 0).skin("s_pena", 0xb8602c).box(0, 0, -.02, .28, .26, .36).box(0, .02, 0, .31, .18, .28).skin("s_pena", 0xd88a48).box(0, -.02, .15, .22, .22, .1).skin("s_pena", 0x9a4a20).box(0, .1, -.17, .2, .16, .12);
        m.part("cabeca", 0, .42, .14).skin("s_pena", 0xd88a48).box(0, .03, .01, .15, .2, .14).skin("s_pena", 0xe0a058).box(0, .15, .02, .14, .13, .15);
        m.skin("s_liso", 0xd8281e).box(0, .24, .03, .03, .07, .14).box(0, .285, .04, .03, .03, .035).box(0, .28, -.01, .03, .025, .03).pair(.022, .065, .1, .03, .07, .03).skin("s_liso", 0xf0b030).box(0, .15, .12, .055, .04, .075).box(0, .125, .11, .04, .02, .05);
        m.skin("s_liso", 0xffffff).pair(.071, .17, .05, .006, .035, .035).skin("s_liso", 0x140e0a).pair(.074, .17, .055, .006, .022, .022);
        for (int i = 0; i < 2; i++) {
            double s = i == 0 ? 1 : -1;
            m.part(i == 0 ? "asaE" : "asaD", s * .155, .41, .03).skin("s_pena", 0x9a4a20).box(s * .012, -.08, -.04, .035, .18, .25).skin("s_pena", 0x5a2c18).box(s * .014, -.13, -.12, .03, .09, .16);
            m.part("pe" + i, s * .07, .2, -.01).skin("s_liso", 0xe8a030).box(0, -.095, 0, .03, .19, .03).box(0, -.188, .035, .03, .02, .1).pair(.03, -.188, .03, .022, .02, .07).box(0, -.188, -.03, .02, .02, .05);
        }
        m.part("cauda", 0, .42, -.19).skin("s_pena", 0x5a2c18).box(0, .08, -.05, .05, .24, .1).pair(.045, .06, -.04, .04, .19, .09).skin("s_pena", 0x2f3a34).box(0, .17, -.09, .04, .14, .07);
        return m;
    }

    /** Gente: cabeca, tronco, bracoE/D, pernaE/D. */
    Model person(int skin, int shirt, int pants, int hair, int trim) {
        Model m = model().part("corpo", 0, .72, 0).skin("s_pano", shirt).box(0, .32, 0, .5, .64, .27).skin("s_pano", trim).box(0, .02, 0, .52, .07, .29).box(0, .6, 0, .3, .06, .28);
        m.part("cabeca", 0, 1.36, 0).skin("s_liso", skin).box(0, .22, 0, .42, .42, .42).skin("s_pelo", hair).box(0, .42, -.01, .45, .08, .45).box(0, .25, -.2, .45, .32, .06).pair(.21, .3, -.05, .04, .22, .3);
        eyes(m, .1, .22, .213, .085, 0xffffff, 0x2a1a12);
        m.skin("s_liso", Px.shade(skin, .82) & 0xffffff).box(0, .15, .225, .07, .07, .04).skin("s_liso", 0x8a4a3a).box(0, .075, .213, .13, .025, .015);
        for (int i = 0; i < 2; i++) {
            double s = i == 0 ? 1 : -1;
            m.part(i == 0 ? "bracoE" : "bracoD", s * .33, 1.3, 0).skin("s_pano", shirt).box(0, -.12, 0, .17, .32, .21).skin("s_liso", skin).box(0, -.42, 0, .15, .32, .17);
            m.part(i == 0 ? "pernaE" : "pernaD", s * .125, .72, 0).skin("s_pano", pants).box(0, -.28, 0, .22, .56, .23).skin("s_casca", 0x6b4a30).box(0, -.64, .02, .23, .16, .28);
        }
        return m;
    }

    private static Model hat(Model m, int c, double brim, double h) {
        return m.on("cabeca").skin("s_pano", c).box(0, .46, 0, brim, .05, brim).box(0, .46 + h / 2, 0, .4, h, .4).skin("s_liso", 0xd9572f).box(0, .5, 0, .42, .05, .42);
    }

    private Model make(EntityType t) {
        switch (t) {
            case PORCO -> {
                Model m = quad("s_pelo", 0xf0a0a0, .62, .5, .92, .28, .19, "s_pelo", 0xe08c8c);
                m.on("corpo").skin("s_pelo", 0xc97878).box(0, .02, -.12, .64, .3, .2);
                m.part("cabeca", 0, .58, .46).skin("s_pelo", 0xf0a0a0).box(0, .04, .14, .42, .4, .36).skin("s_liso", 0xd97a80).box(0, -.04, .35, .22, .16, .1).skin("s_liso", 0x7a3a40).pair(.05, -.04, .402, .04, .06, .01);
                m.skin("s_pelo", 0xd98888).pair(.16, .25, .1, .13, .13, .05);
                eyes(m, .13, .08, .322, .075, 0xffffff, 0x1a1010);
                return m.part("cauda", 0, .66, -.47).skin("s_liso", 0xe08c8c).box(0, 0, -.05, .05, .05, .1).box(.05, .05, -.09, .05, .1, .05);
            }
            case VACA -> {
                Model m = quad("s_vaca", 0xffffff, .78, .68, 1.3, .55, .22, "s_vaca", 0xf0e8e0);
                m.on("corpo").skin("s_liso", 0xf0b0a8).box(0, -.37, -.32, .34, .12, .3).skin("s_vaca", 0xffffff).box(0, .36, .4, .4, .14, .3);
                m.part("cabeca", 0, 1.12, .66).skin("s_vaca", 0xffffff).box(0, .02, .2, .44, .44, .44).skin("s_liso", 0xe0b0a0).box(0, -.1, .44, .34, .22, .1).skin("s_liso", 0x5a3a34).pair(.09, -.08, .495, .06, .05, .01);
                m.skin("s_osso", 0xf2ecd9).pair(.27, .22, .12, .12, .08, .08).pair(.32, .31, .12, .06, .14, .06).skin("s_pelo", 0x7a4a34).pair(.29, .08, .1, .16, .09, .06);
                eyes(m, .17, .08, .425, .08, 0xffffff, 0x1a1010);
                return m.part("cauda", 0, 1.15, -.66).skin("s_pelo", 0x7a4a34).box(0, -.28, -.02, .05, .56, .05).box(0, -.6, -.02, .1, .16, .1);
            }
            case GALINHA -> { return hen(); }
            case OVELHA -> {
                Model m = quad("s_pelo", 0xe8d8c4, .44, .38, .76, .4, .13, "s_pelo", 0x3a302c);
                m.part("cabeca", 0, .84, .4).skin("s_pelo", 0x453a35).box(0, .02, .13, .24, .28, .32).box(0, -.06, .3, .18, .15, .1).skin("s_pelo", 0x5a4c45).pair(.17, .07, .06, .14, .06, .08).skin("s_liso", 0x1a1212).pair(.045, -.03, .352, .025, .02, .01).box(0, -.09, .352, .06, .012, .01);
                m.skin("s_liso", 0xf4e8c0).pair(.115, .07, .2, .02, .055, .06).skin("s_liso", 0x120c0a).pair(.122, .07, .21, .014, .02, .05);
                m.part("cauda", 0, .72, -.36).skin("s_pelo", 0xd8c8b4).box(0, -.05, -.03, .08, .16, .06);
                // a la fica em pecas a parte: some na tosquia
                m.part("la", "corpo", 0, 0, 0).skin("s_la", 0xf6f0e2).box(0, .05, 0, .66, .5, .92).box(0, .1, 0, .74, .34, .78).box(0, .2, .02, .5, .3, .7).box(0, .02, 0, .56, .42, 1.0);
                m.part("la2", "cabeca", 0, 0, 0).skin("s_la", 0xf6f0e2).box(0, .17, .06, .28, .14, .26).box(0, .21, .03, .2, .12, .2);
                m.part("la3", "cauda", 0, 0, 0).skin("s_la", 0xf6f0e2).box(0, -.05, -.04, .15, .2, .13);
                for (int i = 0; i < 4; i++) m.part("la" + (4 + i), "pe" + i, 0, 0, 0).skin("s_la", 0xeee6d6).box(0, -.05, 0, .19, .2, .19);
                return m;
            }
            case CAPIVARA -> {
                Model m = quad("s_pelo", 0x96683c, .56, .5, .98, .26, .17, "s_pelo", 0x7a5230);
                m.on("corpo").box(0, .02, -.2, .6, .52, .5);
                m.part("cabeca", 0, .68, .48).skin("s_pelo", 0x9c6e40).box(0, .04, .18, .32, .32, .46).skin("s_pelo", 0x6e4a2c).box(0, .02, .42, .3, .26, .08).skin("s_liso", 0x2a1a12).pair(.07, .09, .462, .04, .04, .01);
                m.skin("s_pelo", 0x6e4a2c).pair(.13, .23, .02, .07, .08, .05).skin("s_liso", 0xf0e6d0).box(0, -.13, .42, .08, .06, .02);
                return m.skin("s_liso", 0x140e0a).pair(.165, .11, .17, .02, .05, .07);
            }
            case ANTA -> {
                Model m = quad("s_pelo", 0x5a5050, .66, .6, 1.16, .44, .2, "s_pelo", 0x453c3c);
                m.on("corpo").skin("s_pelo", 0x4a4242).box(0, .3, .2, .2, .1, .7);
                m.part("cabeca", 0, .98, .58).skin("s_pelo", 0x625858).box(0, .02, .18, .36, .38, .46).skin("s_pelo", 0x8a7c78).box(0, -.13, .2, .3, .14, .42).skin("s_pelo", 0xf0e8e0).pair(.15, .26, 0, .1, .03, .06).skin("s_pelo", 0x4a4242).pair(.15, .2, 0, .11, .13, .05);
                eyes(m, .13, .1, .415, .06, 0x3a2a20, 0x0c0808);
                return m.part("tromba", "cabeca", 0, 0, .42).skin("s_pelo", 0x534949).box(0, -.05, .08, .17, .17, .2).box(0, -.13, .17, .14, .16, .1);
            }
            case TAMANDUA -> {
                Model m = quad("s_pelo", 0x6b5c50, .5, .46, .96, .38, .18, "s_pelo", 0xd8ccb8);
                m.on("corpo").skin("s_pelo", 0x1f1a1a).pair(.255, .02, .24, .02, .3, .5).skin("s_pelo", 0xe8dcc8).pair(.257, .19, .16, .02, .05, .6);
                m.part("cabeca", 0, .72, .46).skin("s_pelo", 0x8a7868).box(0, 0, .14, .22, .22, .28).box(0, -.05, .44, .13, .14, .4).skin("s_pelo", 0x5a4c42).box(0, -.08, .72, .09, .1, .22).skin("s_pelo", 0x4a3e36).pair(.09, .13, .06, .06, .06, .04);
                m.skin("s_liso", 0x120c0c).pair(.112, .03, .2, .01, .04, .04);
                m.part("lingua", "cabeca", 0, -.09, .82).skin("s_liso", 0xe07a8a).box(0, 0, .06, .03, .02, .14);
                return m.part("cauda", 0, .74, -.46).skin("s_pelo", 0x4f443c).box(0, -.08, -.36, .14, .5, .8).skin("s_pelo", 0x6b5c50).box(0, .12, -.3, .18, .14, .6);
            }
            case MACACO -> {
                Model m = model().part("corpo", 0, .3, 0).skin("s_pelo", 0x6e4a2a).box(0, .14, 0, .26, .34, .2).skin("s_pelo", 0xd8b888).box(0, .13, .09, .18, .26, .04);
                m.part("cabeca", 0, .6, .03).skin("s_pelo", 0x5a3a20).box(0, .1, 0, .26, .25, .24).skin("s_liso", 0xe0bc92).box(0, .07, .115, .2, .16, .03).pair(.15, .1, 0, .06, .09, .04);
                eyes(m, .055, .1, .132, .05, 0xffffff, 0x1a100a);
                m.skin("s_liso", 0x6a3a2a).box(0, .03, .135, .08, .015, .01);
                for (int i = 0; i < 2; i++) {
                    double s = i == 0 ? 1 : -1;
                    m.part(i == 0 ? "bracoE" : "bracoD", s * .16, .56, 0).skin("s_pelo", 0x6e4a2a).box(0, -.17, 0, .08, .36, .09).skin("s_liso", 0xc99e74).box(0, -.37, .01, .08, .07, .1);
                    m.part(i == 0 ? "pernaE" : "pernaD", s * .08, .3, 0).skin("s_pelo", 0x5a3a20).box(0, -.13, 0, .1, .28, .11).skin("s_liso", 0xc99e74).box(0, -.27, .04, .1, .05, .17);
                }
                m.part("cauda", 0, .32, -.1).skin("s_pelo", 0x5a3a20).box(0, .02, -.18, .055, .055, .36);
                return m.part("cauda2", "cauda", 0, .02, -.35).box(0, .15, 0, .05, .32, .05).box(0, .3, .06, .05, .05, .14);
            }
            case ARARA -> { return bird(0x1f6fd0, 0xf5b81e, 0x2a86e8, 0x123f9a, 0x2a2628, .13, 0xf4ead2); }
            case TUCANO -> { return bird(0x17161c, 0xf8f0e0, 0x201f28, 0x0c0b10, 0xf28a1e, .3, 0xf5a83a); }
            case LOBO_GUARA -> {
                Model m = quad("s_pelo", 0xc96a2a, .36, .38, .82, .68, .11, "s_pelo", 0x221a18);
                m.on("corpo").skin("s_pelo", 0x2a201c).box(0, .2, .2, .12, .08, .44);
                m.part("cabeca", 0, 1.16, .42).skin("s_pelo", 0xcf7030).box(0, .06, .1, .27, .26, .26).skin("s_pelo", 0xf0e4d4).box(0, -.04, .16, .22, .1, .2).skin("s_pelo", 0x3a2620).box(0, -.01, .3, .13, .12, .2).skin("s_liso", 0x120c0c).box(0, .03, .405, .06, .04, .02);
                m.skin("s_pelo", 0xb05a24).pair(.1, .3, .03, .11, .26, .05).skin("s_pelo", 0xf0e4d4).pair(.1, .29, .06, .06, .18, .01);
                eyes(m, .08, .09, .235, .055, 0xf0c040, 0x120c0c);
                m.part("pescoco", 0, 1, .34).skin("s_pelo", 0xc96a2a).box(0, .05, .02, .22, .32, .2);
                return m.part("cauda", 0, 1.02, -.4).skin("s_pelo", 0xc96a2a).box(0, -.16, -.08, .13, .4, .13).skin("s_pelo", 0xf4ecdc).box(0, -.4, -.08, .11, .12, .11);
            }
            case ONCA -> { return cat("s_onca", 0xf6e4c4, 0xf0c83a); }
            case PANTERA -> { return cat("s_pantera", 0x26242c, 0x8ae04a); }
            case JACARE -> {
                Model m = quad("s_escama", 0x5a6b3a, .62, .26, 1.1, .18, .16, "s_escama", 0x4a5a30);
                m.on("corpo").skin("s_escama", 0xc8bc88).box(0, -.1, 0, .54, .1, 1.05).skin("s_escama", 0x3e4c28).pair(.13, .16, 0, .08, .08, .95).pair(.24, .14, 0, .06, .05, .8);
                m.part("cabeca", 0, .34, .55).skin("s_escama", 0x5a6b3a).box(0, .05, .14, .4, .18, .3).box(0, .03, .48, .28, .11, .5).skin("s_escama", 0x4a5a30).pair(.12, .17, .12, .11, .1, .12);
                m.glow(0xf0d040).pair(.13, .19, .185, .06, .05, .02);
                m.part("boca", "cabeca", 0, -.02, .05).skin("s_escama", 0xb8ac78).box(0, -.05, .36, .3, .07, .68).skin("s_osso", 0xffffff).pair(.12, .005, .45, .02, .05, .4);
                m.part("cauda", 0, .32, -.54).skin("s_escama", 0x5a6b3a).box(0, 0, -.25, .42, .22, .52).skin("s_escama", 0x3e4c28).pair(.1, .13, -.25, .05, .08, .5);
                return m.part("cauda2", "cauda", 0, 0, -.5).skin("s_escama", 0x52633a).box(0, 0, -.28, .22, .16, .58).skin("s_escama", 0x3e4c28).box(0, .11, -.28, .04, .1, .55);
            }
            case PEIXE -> {
                Model m = model().part("corpo", 0, .2, 0).skin("s_escama", 0x8a9a78).box(0, 0, 0, .14, .3, .46).skin("s_escama", 0xe8b060).box(0, -.1, .02, .142, .1, .4).skin("s_liso", 0x4a5a48).box(0, .18, -.02, .03, .1, .24);
                m.skin("s_liso", 0xf4f0e0).pair(.073, .05, .15, .01, .06, .06).skin("s_liso", 0x101010).pair(.078, .05, .155, .01, .035, .035);
                return m.part("cauda", 0, .2, -.22).skin("s_liso", 0x5a6a50).box(0, 0, -.09, .03, .28, .16);
            }
            case SAPO -> {
                Model m = model().part("corpo", 0, .14, 0).skin("s_liso", 0x5f8a34).box(0, .02, 0, .32, .2, .34).skin("s_liso", 0xe8dfa8).box(0, -.06, .03, .28, .1, .3).skin("s_liso", 0x46682a).pair(.08, .13, -.06, .06, .02, .16);
                m.part("cabeca", 0, .2, .12).skin("s_liso", 0x6a983a).box(0, .02, .08, .32, .15, .18).pair(.1, .12, .06, .1, .09, .1);
                m.skin("s_liso", 0xf0c040).pair(.1, .13, .115, .07, .06, .01).skin("s_liso", 0x101010).pair(.1, .13, .122, .05, .025, .01);
                m.part("papo", 0, .13, .2).skin("s_liso", 0xf0e8b8).box(0, 0, 0, .2, .1, .08);
                for (int i = 0; i < 4; i++) m.part("pe" + i, (i & 1) == 0 ? .17 : -.17, .1, i < 2 ? .1 : -.1).skin("s_liso", 0x527a2e).box(0, -.04, i < 2 ? .02 : 0, .09, .1, i < 2 ? .1 : .22);
                return m;
            }
            case TARTARUGA -> {
                Model m = quad("s_casco", 0x7a7a3a, .7, .2, .84, .12, .2, "s_escama", 0x6a7a3a);
                m.on("corpo").box(0, .13, 0, .56, .12, .66).skin("s_liso", 0xd8c888).box(0, -.1, 0, .62, .05, .76);
                m.part("cabeca", 0, .24, .42).skin("s_escama", 0x7a8a42).box(0, .02, .12, .2, .19, .28).skin("s_liso", 0xe8c040).pair(.102, .05, .14, .01, .05, .1);
                m.skin("s_liso", 0x101010).pair(.104, .06, .18, .01, .04, .04);
                return m.part("cauda", 0, .18, -.42).skin("s_escama", 0x6a7a3a).box(0, 0, -.05, .07, .06, .12);
            }

            case TOCO_VIVO -> {
                Model m = model().part("corpo", 0, .3, 0).skin("s_casca", 0x7a5a3c).box(0, .5, 0, .7, 1, .66).skin("s_casca", 0xb08a5c).box(0, 1.01, 0, .58, .05, .54).skin("s_liso", 0x1a100a).pair(.17, .66, .335, .16, .14, .02).box(0, .4, .335, .4, .1, .02);
                m.skin("s_osso", 0xf0e0b8).pair(.12, .43, .345, .06, .06, .02);
                glowEyes(m, .17, .65, .35, .07, .07, 0xffc83a);
                m.skin("s_pelo", 0x5a8a34).box(.12, 1.1, -.05, .3, .16, .3).box(-.2, 1.07, .1, .18, .1, .2);
                for (int i = 0; i < 2; i++) {
                    double s = i == 0 ? 1 : -1;
                    m.part(i == 0 ? "bracoE" : "bracoD", s * .38, .95, 0).skin("s_casca", 0x6a4c32).box(s * .06, -.26, 0, .16, .6, .16).box(s * .1, -.58, .06, .08, .16, .08).box(s * .02, -.58, .08, .07, .14, .07).skin("s_pelo", 0x5a8a34).box(s * .12, -.1, 0, .14, .12, .16);
                    m.part(i == 0 ? "pernaE" : "pernaD", s * .2, .34, 0).skin("s_casca", 0x5a4028).box(0, -.17, 0, .22, .34, .26).box(0, -.3, .1, .28, .08, .3);
                }
                return m;
            }
            case VULTO -> {
                Model m = model().part("corpo", 0, .5, 0).skin("s_breu", 0xffffff).box(0, .5, 0, .44, .9, .2).box(0, -.05, 0, .34, .5, .16).box(0, -.34, 0, .2, .3, .1);
                m.part("cabeca", 0, 1.48, .02).skin("s_breu", 0xffffff).box(0, .2, 0, .34, .42, .3).box(0, .46, -.05, .2, .16, .2);
                glowEyes(m, .08, .22, .155, .07, .1, 0xf4f8ff);
                for (int i = 0; i < 2; i++) m.part(i == 0 ? "bracoE" : "bracoD", i == 0 ? .28 : -.28, 1.4, 0).skin("s_breu", 0xffffff).box(0, -.45, 0, .1, .95, .1).box(0, -1, .03, .05, .22, .05).box(.05, -.98, .03, .04, .18, .04).box(-.05, -.98, .03, .04, .18, .04);
                return m;
            }
            case ESPINHACO -> {
                Model m = quad("s_casca", 0x5a6a34, .74, .46, .8, .24, .16, "s_casca", 0x46522a);
                m.on("corpo").box(0, .24, 0, .5, .1, .56).skin("s_osso", 0xf0e6c4);
                for (int i = 0; i < 14; i++) m.box(((i * 5) % 7 - 3) * .1, .33 - Math.abs((i * 5) % 7 - 3) * .03, (i / 14.0 - .5) * .7, .045, .26, .045);
                m.part("cabeca", 0, .4, .4).skin("s_casca", 0x6a7a3c).box(0, 0, .12, .42, .3, .26).skin("s_osso", 0xf0e6c4).pair(.13, -.13, .24, .05, .12, .05);
                return glowEyes(m, .11, .04, .255, .07, .05, 0xff4a2a);
            }
            case LAMACENTO -> {
                Model m = model().part("corpo", 0, .02, 0).skin("s_barro", 0x6b5138).box(0, .2, 0, .96, .4, .96).box(0, .5, 0, .76, .3, .76).box(0, .72, 0, .5, .2, .5).skin("s_barro", 0x54402c).box(.2, .42, .2, .5, .16, .5);
                m.skin("s_pelo", 0x5a7a34).box(-.16, .84, -.05, .24, .06, .22).skin("s_liso", 0x1c130c).box(0, .4, .485, .36, .12, .02);
                return glowEyes(m, .15, .62, .39, .1, .08, 0xe8e06a);
            }
            case MARIPOSA_LUME -> {
                Model m = model().part("corpo", 0, .3, 0).skin("s_pelo", 0xd8d0b0).box(0, 0, 0, .14, .16, .44).glow(0xa8ffe0).box(0, -.01, -.16, .13, .13, .18);
                m.part("cabeca", 0, .33, .22).skin("s_pelo", 0xe8e0c4).box(0, .02, .05, .16, .15, .13).skin("s_liso", 0x1a2a2a).pair(.06, .04, .115, .06, .07, .02).skin("s_pena", 0xd8d0b0).pair(.05, .16, .08, .02, .18, .05);
                for (int i = 0; i < 2; i++) {
                    double s = i == 0 ? 1 : -1;
                    m.part(i == 0 ? "asaE" : "asaD", s * .06, .37, .03).skin("s_pena", 0x7ab8a0).box(s * .3, 0, .06, .56, .02, .4).skin("s_pena", 0xd8f0d0).box(s * .24, 0, -.24, .4, .02, .3).glow(0x9affd8).box(s * .36, .012, .08, .15, .01, .15);
                }
                return m;
            }
            case PEIXE_BREU -> {
                Model m = model().part("corpo", 0, .32, 0).skin("s_breu", 0xffffff).box(0, 0, 0, .42, .5, .7).skin("s_liso", 0x3a2a5a).box(0, .32, -.05, .05, .2, .4);
                glowEyes(m, .16, .12, .355, .09, .07, 0xb0f0ff);
                m.part("boca", 0, .2, .2).skin("s_breu", 0xffffff).box(0, -.06, .12, .44, .12, .36).skin("s_osso", 0xffffff).pair(.15, .04, .28, .04, .12, .03).pair(.05, .03, .29, .04, .1, .03);
                m.part("isca", 0, .58, .25).skin("s_liso", 0x3a2a5a).box(0, .1, .1, .03, .24, .03).box(0, .21, .22, .03, .03, .26).glow(0x8affff).box(0, .15, .36, .1, .1, .1);
                return m.part("cauda", 0, .32, -.34).skin("s_liso", 0x3a2a5a).box(0, 0, -.14, .04, .44, .28);
            }
            case CASCA_OCA -> {
                Model m = person(0x9a8a6a, 0x5a4a38, 0x463a2e, 0x4a5a34, 0x3a3028);
                m.on("cabeca").skin("s_casca", 0xc8b48a).box(0, .2, .215, .46, .5, .06).skin("s_liso", 0x0e0a08).pair(.1, .24, .247, .12, .1, .01).box(0, .06, .247, .2, .05, .01).skin("s_liso", 0xb04a2a).box(0, .36, .248, .34, .04, .01).pair(.17, .12, .248, .05, .12, .01);
                return glowEyes(m, .1, .24, .25, .05, .04, 0x9af07a);
            }
            case BRASINO -> {
                Model m = model().part("corpo", 0, .36, 0).skin("s_brasa", 0xffffff).box(0, .2, 0, .36, .42, .26);
                m.part("cabeca", 0, .78, 0).skin("s_brasa", 0xffffff).box(0, .16, 0, .36, .32, .32).glow(0xffc040).pair(.09, .18, .165, .08, .09, .02).box(0, .06, .165, .16, .04, .02);
                m.part("chama", "cabeca", 0, .32, 0).glow(0xff8a2a).box(0, .06, 0, .28, .14, .24).glow(0xffd060).box(0, .18, 0, .16, .16, .14).glow(0xfff0b0).box(0, .29, 0, .07, .1, .07);
                for (int i = 0; i < 2; i++) {
                    double s = i == 0 ? 1 : -1;
                    m.part(i == 0 ? "bracoE" : "bracoD", s * .23, .74, 0).skin("s_brasa", 0xffffff).box(0, -.18, 0, .11, .4, .12).glow(0xffa030).box(0, -.4, 0, .13, .08, .14);
                    m.part(i == 0 ? "pernaE" : "pernaD", s * .1, .38, 0).skin("s_brasa", 0xc0b0b0).box(0, -.19, 0, .13, .38, .15);
                }
                return m;
            }
            case CARCARA_CINZA -> {
                Model m = bird(0x5a5254, 0x8a807c, 0x453e42, 0x2a2428, 0xf0a030, .12, 0xe0502a);
                m.on("cabeca").skin("s_pena", 0x1f1a1e).box(0, .18, -.02, .16, .06, .2);
                return m.glow(0xff7a2a).pair(.1, .1, .08, .02, .04, .04);
            }
            case FORNALHEIRO -> {
                Model m = model().part("corpo", 0, .8, 0).skin("s_barro", 0xa05a3c).box(0, .5, 0, 1.2, 1.05, .86).skin("s_barro", 0x7a4028).box(0, 1.05, 0, 1.3, .16, .96).box(0, 0, 0, 1.26, .14, .92).skin("s_liso", 0x140a08).box(0, .42, .435, .62, .5, .02);
                m.glow(0xff8a2a).box(0, .3, .44, .52, .2, .02).glow(0xffd060).box(0, .24, .447, .34, .1, .02);
                m.part("cabeca", 0, 1.95, .05).skin("s_barro", 0x8a4a30).box(0, .16, 0, .5, .36, .46).skin("s_barro", 0x6a3622).box(0, .42, -.05, .26, .24, .26);
                glowEyes(m, .12, .17, .24, .11, .06, 0xffc040);
                for (int i = 0; i < 2; i++) {
                    double s = i == 0 ? 1 : -1;
                    m.part(i == 0 ? "bracoE" : "bracoD", s * .76, 1.7, 0).skin("s_barro", 0x9a5538).box(0, -.35, 0, .32, .8, .36).skin("s_casca", 0x4a4a52).box(0, -.86, .04, .42, .36, .46).glow(0xff7a20).box(0, -.72, .04, .44, .04, .48);
                    m.part(i == 0 ? "pernaE" : "pernaD", s * .32, .78, 0).skin("s_barro", 0x7a4028).box(0, -.38, 0, .4, .78, .46);
                }
                return m;
            }
            case ALMA_PENADA -> {
                Model m = model().part("corpo", 0, .5, 0).skin("s_pano", 0xe0d8c8).box(0, .4, 0, .46, .7, .3).skin("s_pano", 0xc8bca8).box(0, -.05, 0, .54, .3, .36);
                m.part("barra", 0, .34, 0).skin("s_pano", 0xb0a490).box(.14, -.06, 0, .16, .3, .3).box(-.12, -.02, 0, .2, .22, .3);
                m.part("cabeca", 0, 1.28, .02).skin("s_pano", 0xe8e0d0).box(0, .16, -.02, .42, .4, .4).skin("s_liso", 0x120a10).box(0, .14, .185, .3, .28, .02);
                glowEyes(m, .07, .17, .2, .06, .08, 0xff9a4a);
                for (int i = 0; i < 2; i++) m.part(i == 0 ? "bracoE" : "bracoD", i == 0 ? .28 : -.28, 1.18, .04).skin("s_pano", 0xd8cebc).box(0, -.24, 0, .18, .52, .2).skin("s_osso", 0xffffff).box(0, -.54, 0, .08, .12, .08);
                return m;
            }

            case GUARDIAO_BURITI -> {
                Model m = model().part("corpo", 0, 1.3, 0).skin("s_casca", 0x8a6a44).box(0, .7, 0, 1.3, 1.5, .95).skin("s_casca", 0x6a4e32).box(0, .1, 0, 1.1, .4, .85).skin("s_pelo", 0x5a8a34).box(0, 1.4, -.05, 1.5, .24, 1.1).pair(.6, .9, .1, .24, .5, .9);
                m.glow(0x9aff6a).box(0, .75, .485, .34, .34, .03).skin("s_casca", 0x5a4028).box(0, .75, .49, .1, .36, .04).box(0, .75, .49, .36, .1, .04);
                m.part("cabeca", 0, 2.8, .15).skin("s_casca", 0x9a7a50).box(0, .3, 0, .74, .66, .64).skin("s_casca", 0x6a4e32).box(0, .1, .33, .5, .1, .1).pair(.2, .5, .33, .24, .07, .06);
                glowEyes(m, .19, .38, .33, .14, .12, 0xc8ff7a);
                for (int i = 0; i < 9; i++) {
                    double a = i * .698;
                    m.part("folha" + i, "cabeca", Math.sin(a) * .15, .62, Math.cos(a) * .15).skin("s_pelo", i % 2 == 0 ? 0x5a9a34 : 0x77b844).box(0, .1, .42, .24, .05, .9).box(0, -.02, .95, .18, .05, .4);
                }
                for (int i = 0; i < 2; i++) {
                    double s = i == 0 ? 1 : -1;
                    m.part(i == 0 ? "bracoE" : "bracoD", s * .86, 2.65, 0).skin("s_casca", 0x7a5c3a).box(0, -.6, 0, .4, 1.3, .42).skin("s_barro", 0x8a8a80).box(0, -1.45, .05, .62, .6, .66).skin("s_pelo", 0x5a8a34).box(0, -1.16, .05, .64, .1, .68);
                    m.part(i == 0 ? "pernaE" : "pernaD", s * .38, 1.3, 0).skin("s_casca", 0x6a4e32).box(0, -.6, 0, .5, 1.25, .56).box(0, -1.18, .12, .6, .24, .8);
                }
                return m;
            }
            case MAE_BREU -> {
                Model m = model().part("corpo", 0, 1, 0).skin("s_breu", 0xffffff).box(0, .75, 0, .8, 1.1, .5).box(0, .05, 0, 1.1, .6, .8).skin("s_breu", 0xc0b0ff).box(0, -.35, 0, .8, .4, .6).box(0, -.7, 0, .5, .4, .4);
                m.glow(0xb07af0).box(0, .85, .26, .16, .4, .02);
                m.part("cabeca", 0, 2.35, .05).skin("s_osso", 0xf4ecf8).box(0, .22, .06, .44, .56, .4).skin("s_breu", 0xffffff).box(0, .34, -.12, .7, .7, .3).pair(.32, .1, -.05, .14, .9, .24).skin("s_liso", 0x120818).pair(.1, .26, .265, .11, .15, .01);
                glowEyes(m, .1, .26, .27, .05, .08, 0xd8a0ff);
                m.skin("s_osso", 0x6a5a8a);
                for (int i = 0; i < 5; i++) m.box((i - 2) * .16, .76 + (2 - Math.abs(i - 2)) * .09, -.08, .06, .34, .06);
                for (int k = 0; k < 6; k++) {
                    double s = k % 2 == 0 ? 1 : -1;
                    m.part(k == 0 ? "bracoE" : k == 1 ? "bracoD" : "tentaculo" + k, s * (.46 + k / 2 * .06), 2.1 - k / 2 * .38, -k / 2 * .1).skin("s_breu", 0xe0d0ff).box(s * .06, -.5, .02, .13, 1.1, .13).skin("s_osso", 0xd8c8e8).box(s * .06, -1.14, .04, .07, .28, .07).box(s * .13, -1.1, .04, .05, .2, .05);
                }
                return m;
            }
            case SENHOR_BRASEIRO -> {
                Model m = model().part("corpo", 0, 1.7, 0).skin("s_brasa", 0xffffff).box(0, .9, 0, 1.5, 1.4, 1).box(0, .15, 0, 1.2, .5, .85).skin("s_casca", 0x3a3038).box(0, 1.55, -.05, 1.8, .3, 1.2).box(0, -.05, 0, 1.3, .22, .95).skin("s_osso", 0xe0c8a0).box(0, 1.1, .52, .5, .5, .08);
                m.glow(0xffa030).box(0, 1.1, .565, .26, .26, .02);
                m.part("cabeca", 0, 3.4, .2).skin("s_brasa", 0xffffff).box(0, .32, 0, .76, .7, .68).skin("s_osso", 0xe8d8b8).box(0, .22, .33, .56, .5, .12).skin("s_liso", 0x120806).pair(.15, .3, .395, .15, .13, .01).box(0, .07, .395, .32, .08, .01);
                glowEyes(m, .15, .3, .4, .08, .08, 0xffd040);
                for (int i = 0; i < 2; i++) {
                    double s = i == 0 ? 1 : -1;
                    m.part(i == 0 ? "chifreE" : "chifreD", "cabeca", s * .36, .55, 0).skin("s_osso", 0x5a4438).box(s * .2, .04, 0, .44, .2, .2).box(s * .4, .3, 0, .18, .5, .18).glow(0xff7a20).box(s * .4, .6, 0, .12, .16, .12);
                    m.part(i == 0 ? "bracoE" : "bracoD", s * 1.02, 3.1, 0).skin("s_brasa", 0xffffff).box(0, -.7, 0, .46, 1.5, .5).skin("s_casca", 0x3a3038).box(0, -.05, 0, .62, .4, .66).box(0, -1.3, 0, .56, .44, .6).glow(0xff8a2a).box(0, -1.6, .04, .4, .2, .44);
                    m.part(i == 0 ? "pernaE" : "pernaD", s * .42, 1.7, 0).skin("s_brasa", 0xc0a8a0).box(0, -.8, 0, .56, 1.65, .62).skin("s_casca", 0x3a3038).box(0, -1.5, .08, .66, .4, .84);
                }
                m.part("chama", "cabeca", 0, .68, -.05).glow(0xff6a1a).box(0, .1, 0, .5, .24, .44).glow(0xffb040).box(0, .3, 0, .3, .26, .28).glow(0xfff0a0).box(0, .5, 0, .14, .2, .14);
                m.part("capa", 0, 3.2, -.55).skin("s_pano", 0x5a1a16).box(0, -1.05, 0, 1.5, 2.2, .06).glow(0xd0420c).box(0, -2.14, 0, 1.5, .06, .07);
                return m;
            }

            case NPC_MASCATE -> { return hat(person(0x8a5a3c, 0xd9a441, 0x4a5a6a, 0x1f1612, 0xb8452a), 0xd8b878, .8, .2).on("corpo").skin("s_pano", 0x8a5a3a).box(0, .35, -.26, .44, .5, .24).skin("s_pano", 0xb8452a).box(0, .62, -.26, .5, .12, .3); }
            case NPC_FERREIRA -> { return person(0x6a4230, 0x8a3a2a, 0x3a3434, 0x17100e, 0x2a2628).on("corpo").skin("s_casca", 0x6a4a34).box(0, .1, .145, .4, .7, .03).on("cabeca").skin("s_pano", 0xe0503a).box(0, .4, 0, .47, .1, .47).box(.12, .47, .1, .14, .1, .12); }
            case NPC_CURANDEIRA -> { return person(0x9a6a48, 0xf0ead8, 0xf0ead8, 0xd8d8d8, 0x3a8a6a).on("corpo").skin("s_pano", 0xf4eede).box(0, -.2, 0, .56, .5, .36).skin("s_liso", 0xd9572f).box(0, .56, .14, .26, .05, .02).on("cabeca").skin("s_pano", 0xf4eede).box(0, .42, 0, .48, .16, .48); }
            case NPC_LAVRADOR -> { return hat(person(0xb07a52, 0x6a8ab0, 0x5a4634, 0x3a2418, 0x8a6a3a), 0xe0c070, .86, .18); }
            case NPC_CONTADOR -> { return person(0x7a4e34, 0x9a4ab0, 0x2a5a7a, 0x120c0a, 0xf2c14e).on("cabeca").skin("s_pelo", 0x120c0a).box(0, .4, -.04, .6, .3, .54).pair(.27, .2, -.04, .12, .3, .4).skin("s_liso", 0xf2c14e).pair(.24, .06, .02, .04, .08, .04).box(.16, .5, .2, .12, .12, .06); }
            case NPC_GUARDA -> { return hat(person(0x8a5a3c, 0x7a5a3a, 0x5a4030, 0x1f1612, 0x3a2a1c), 0x8a5c38, .7, .16).on("corpo").skin("s_casca", 0x9a6a40).box(0, .36, 0, .54, .5, .31).skin("s_liso", 0xd8a040).box(0, .4, .16, .12, .12, .02); }

            case FLECHA, ESPINHO -> { return model().part("corpo", 0, .12, 0).skin("s_casca", t == EntityType.FLECHA ? 0xa07a4a : 0xf0e6c4).box(0, 0, 0, .035, .035, .7).skin("s_osso", 0xd8d8d8).box(0, 0, .36, .07, .07, .08).skin("s_pena", 0xd9572f).box(0, 0, -.3, .13, .02, .14).box(0, 0, -.3, .02, .13, .14); }
            case CANOA -> {
                Model m = model().part("corpo", 0, 0, 0).skin("s_casca", 0x9a6640);
                // casco: quilha, assoalho acima da linha d'agua, bordas e pontas que sobem e afinam
                m.box(0, .06, 0, .5, .12, 2).box(0, .19, 0, .82, .1, 2.1);
                m.skin("s_casca", 0xb07c4c).pair(.42, .33, 0, .1, .3, 2.02).skin("s_liso", 0xb98a55).pair(.42, .5, 0, .13, .05, 2.06);
                for (int s = -1; s <= 1; s += 2) {
                    double lift = 0;
                    for (int k = 0; k < 4; k++) {
                        double z = s * (1.07 + k * .115), w = .82 - k * .19;
                        lift = k * k * .018;
                        m.skin("s_casca", 0xa87246).box(0, .27 + lift, z, w, .34 - k * .03, .125);
                        m.skin("s_liso", 0xb98a55).box(0, .47 + lift, z, w + .06, .06, .125);
                    }
                    m.skin("s_liso", 0xd9932f).box(0, .56 + lift, s * 1.46, .1, .2, .09);
                }
                m.skin("s_liso", 0x8a5c36).box(0, .42, -.5, .78, .05, .24).box(0, .42, .62, .78, .05, .2);
                m.part("remo", 0, .95, .28).skin("s_liso", 0xc89a5c).box(0, 0, 0, .05, 1.5, .05).skin("s_liso", 0xb8452a).box(0, -.72, 0, .2, .42, .045).skin("s_liso", 0xf0d8a0).box(0, -.62, 0, .205, .05, .05).skin("s_liso", 0x6a4226).box(0, .74, 0, .2, .06, .06);
                return m;
            }
            case LUME -> { return model().part("corpo", 0, .17, 0).glow(0x8df3f2).box(0, 0, 0, .2, .2, .2).glow(0xffffff).box(0, 0, 0, .12, .24, .12); }
            case BRASA -> { return model().part("corpo", 0, .2, 0).skin("s_brasa", 0xffffff).box(0, 0, 0, .34, .34, .34).glow(0xffb040).box(0, 0, 0, .24, .38, .24); }
            default -> { return Dress.make(tex, br.vortex.rpg.Look.of("")); }
        }
    }
}
