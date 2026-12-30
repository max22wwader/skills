package br.vortex.client.render;

import br.vortex.rpg.Look;
import br.vortex.rpg.Look.Slot;

/** Monta o boneco do jogador a partir da aparencia. A primeira opcao de cada parte repete o tropeiro de sempre. */
final class Dress {
    private static final int CRU = 0xeadfc6, COURO = 0x7a4a2a, OURO = 0xf2c14e;

    private Dress() {}

    static Model make(Textures tex, Look l) {
        Model m = new Model(tex);
        int skin = l.color(Slot.PELE), hair = l.color(Slot.COR_CABELO), cloth = l.color(Slot.COR_ROUPA), trim = l.color(Slot.COR_DETALHE);
        torso(m, l.get(Slot.ROUPA), cloth, trim);
        extras(m, l, trim);
        head(m, l, skin, hair, trim);
        for (int i = 0; i < 2; i++) {
            arm(m, i, l, skin, cloth, trim);
            leg(m, i, l, skin, trim);
        }
        hat(m, l.get(Slot.CHAPEU), l.color(Slot.COR_CHAPEU), trim);
        cape(m, l.get(Slot.CAPA), l.color(Slot.COR_CAPA), l.get(Slot.ACESSORIO));
        return m;
    }

    private static int mix(int a, int b, double k) { return Clay.mix(a, b, k); }
    private static int dark(int c, double k) { return Px.shade(c, k) & 0xffffff; }

    private static void torso(Model m, int kind, int c, int d) {
        int shirt = kind == 0 || kind == 2 || kind == 5 ? CRU : kind == 3 ? mix(c, 0xffffff, .72) : kind == 7 ? mix(c, 0x181226, .8) : c, belt = kind == 1 || kind == 3 ? dark(d, .8) : COURO;
        m.part("corpo", 0, .72, 0).skin("s_pano", shirt).box(0, .32, 0, .5, .64, .27).skin("s_pano", belt).box(0, .02, 0, .52, .07, .29).box(0, .6, 0, .3, .06, .28);
        switch (kind) {
            case 0 -> m.skin("s_trama", c).box(0, .47, 0, .56, .34, .33).skin("s_liso", d).box(0, .29, 0, .565, .035, .335);
            case 1 -> {
                // camisa aberta no peito, gola virada e botoes
                m.skin("s_pano", mix(c, 0xffffff, .25)).pair(.085, .585, .13, .12, .1, .05).skin("s_pano", dark(c, .72)).box(0, .31, .138, .05, .5, .012);
                m.skin("s_osso", d).box(0, .46, .147, .035, .035, .012).box(0, .33, .147, .035, .035, .012).box(0, .2, .147, .035, .035, .012);
                m.skin("s_pano", dark(c, .82)).box(.14, .42, .139, .12, .12, .012);
            }
            case 2 -> {
                m.skin("s_pelo", c).pair(.175, .33, 0, .2, .58, .31).box(0, .33, -.145, .5, .58, .03);
                m.skin("s_liso", d).pair(.082, .33, .152, .018, .58, .016).pair(.18, .16, .158, .13, .025, .012).skin("s_metal", OURO).pair(.055, .42, .15, .035, .035, .02).pair(.055, .26, .15, .035, .035, .02);
            }
            case 3 -> {
                for (int i = 0; i < 4; i++) m.skin("s_pano", i % 2 == 0 ? c : d).box(0, .11 + i * .145, 0, .512, .07, .282);
            }
            case 4 -> {
                m.skin("s_pano", c).box(0, .2, 0, .54, .8, .32).skin("s_trama", d).box(0, -.17, 0, .55, .07, .33).box(0, .59, 0, .34, .05, .33);
                m.skin("s_liso", mix(d, 0xffffff, .35)).box(0, .4, .163, .05, .3, .012).box(0, .43, .166, .2, .045, .012);
                for (int i = 0; i < 5; i++) m.skin("s_liso", i % 2 == 0 ? OURO : 0xffffff).box(-.2 + i * .1, -.1, .163, .045, .045, .012);
            }
            case 5 -> {
                m.skin("s_pelo", c).box(0, .3, 0, .55, .7, .32).skin("s_pelo", dark(c, .72)).box(0, .55, 0, .56, .12, .335).box(0, .3, .163, .035, .58, .012);
                for (int i = 0; i < 7; i++) m.skin("s_pelo", dark(c, .84)).box(-.24 + i * .08, -.1, 0, .045, .12, .315);
                for (int i = 0; i < 3; i++) m.skin("s_liso", d).pair(.06, .17 + i * .13, .168, .09, .025, .012);
                m.skin("s_metal", OURO).pair(.17, .4, .168, .05, .05, .014);
            }
            case 6 -> {
                m.skin("s_pano", c).box(0, .3, 0, .56, .68, .33).box(0, -.2, -.14, .55, .42, .05).pair(.255, -.2, -.02, .045, .42, .27);
                m.skin("s_pano", d).pair(.1, .5, .168, .11, .24, .016).box(0, .62, -.06, .4, .1, .24).box(0, -.4, -.143, .555, .035, .055);
                for (int i = 0; i < 3; i++) m.skin("s_metal", OURO).pair(.05, .08 + i * .13, .17, .035, .035, .014);
                m.skin("s_casca", COURO).box(0, .06, 0, .57, .06, .34).skin("s_metal", OURO).box(0, .06, .173, .08, .08, .014);
            }
            default -> {
                int robe = mix(c, 0x120c20, .78);
                m.skin("s_breu", mix(robe, 0xffffff, .28)).box(0, .14, 0, .56, 1.02, .34).skin("s_pano", robe).box(0, .64, -.05, .5, .14, .36);
                for (int i = 0; i < 5; i++) m.skin("s_pano", robe).box(-.22 + i * .11, -.41, 0, .07, i % 2 == 0 ? .14 : .08, .33);
                m.skin("s_liso", d).box(0, .3, .173, .05, .66, .012).glow(0xb58aff).box(0, .44, .18, .09, .09, .01).box(0, .24, .18, .05, .05, .01).box(0, .08, .18, .035, .035, .01);
            }
        }
    }

    private static void extras(Model m, Look l, int d) {
        int k = l.get(Slot.ACESSORIO), cape = l.get(Slot.CAPA);
        m.on("corpo");
        switch (k) {
            case 0 -> {
                // com capa, o embornal passa para o quadril
                if (cape == 0) m.skin("s_casca", 0x8a5c38).box(.2, .1, -.19, .26, .24, .12).box(-.02, .4, .172, .06, .42, .012);
                else m.skin("s_casca", 0x8a5c38).box(.33, .0, 0, .1, .22, .25).skin("s_casca", 0x6e4628).box(.335, .07, 0, .105, .08, .26).box(-.02, .4, .172, .06, .42, .012);
            }
            case 3 -> m.skin("s_la", d).box(0, .635, 0, .44, .13, .4).box(.1, .4, .195, .13, .4, .05).skin("s_la", mix(d, 0xffffff, .5)).box(.1, .22, .197, .135, .06, .052);
            case 4 -> {
                m.skin("s_casca", COURO).box(0, .34, -.285, .42, .48, .22).skin("s_casca", 0x5a3620).box(0, .5, -.29, .44, .18, .24).skin("s_pano", d).box(0, .64, -.28, .5, .12, .14);
                m.skin("s_metal", OURO).pair(.11, .4, -.405, .05, .06, .02).skin("s_casca", COURO).pair(.17, .38, .172, .06, .46, .014).pair(.17, .615, 0, .06, .03, .36);
            }
            case 5 -> {
                m.skin("s_casca", 0x3a2418).pair(.11, .53, .182, .16, .025, .02).box(0, .49, .184, .1, .025, .02);
                m.skin("s_osso", 0xfff6dc).box(0, .43, .188, .04, .11, .025).pair(.075, .455, .187, .036, .09, .025).pair(.145, .49, .186, .032, .07, .025);
            }
            case 6 -> {
                // na faixa das costas, espiando por cima do ombro
                m.skin("s_trama", d).box(0, .4, -.2, .36, .3, .14).box(-.02, .4, .172, .06, .42, .012);
                m.part("bebe", "corpo", .16, .6, -.2).skin("s_batata", 0xffffff).box(0, .1, 0, .2, .24, .19).box(0, .1, 0, .22, .16, .17).skin("s_liso", 0x1a1010).pair(.045, .13, .098, .03, .04, .012);
                m.skin("s_liso", 0xe88878).box(0, .07, .098, .05, .018, .012).skin("s_pelo", 0x5a9a3a).box(0, .24, 0, .03, .07, .03).box(.035, .28, 0, .06, .03, .04);
            }
            case 7 -> {
                for (int i = 0; i < 2; i++) {
                    double s = i == 0 ? 1 : -1;
                    m.part(i == 0 ? "asaE" : "asaD", "corpo", s * .06, .4, cape == 0 ? -.19 : -.3).skin("s_pena", 0xcfe8dc).box(s * .26, .16, 0, .5, .42, .025).box(s * .2, -.2, .004, .36, .36, .025).skin("s_pena", 0x5f8f86).box(s * .5, .28, -.002, .1, .24, .03);
                    m.glow(0x8df3e2).box(s * .32, .18, 0, .12, .12, .034).box(s * .22, -.2, .004, .08, .08, .034);
                }
            }
            default -> { }
        }
    }

    private static void head(Model m, Look l, int skin, int hair, int d) {
        int cut = l.get(Slot.CABELO), face = l.get(Slot.ROSTO), eye = l.color(Slot.OLHOS);
        boolean hat = l.get(Slot.CHAPEU) != 1;
        m.part("cabeca", 0, 1.36, 0).skin("s_liso", skin).box(0, .22, 0, .42, .42, .42);
        if (cut == 6) m.skin("s_pelo", mix(skin, hair, .45)).box(0, .37, -.03, .425, .13, .37);
        else if (cut != 1) m.skin("s_pelo", hair).box(0, .42, -.01, .45, .08, .45).box(0, .25, -.2, .45, .32, .06).pair(.21, .3, -.05, .04, .22, .3);
        switch (cut) {
            case 2 -> m.box(0, .02, -.225, .46, .5, .09).pair(.215, .08, -.07, .055, .46, .22);
            case 3 -> m.skin("s_liso", d).box(0, .29, -.255, .13, .1, .06);
            case 4 -> m.box(0, .24, -.245, .54, .42, .12).pair(.25, .25, -.04, .1, .36, .36).pair(.2, .4, .19, .14, .1, .08);
            case 5 -> {
                m.pair(.235, .02, .06, .075, .34, .08).pair(.235, -.2, .07, .06, .12, .065).skin("s_liso", d).pair(.235, -.14, .065, .085, .045, .09);
            }
            case 6 -> m.skin("s_pelo", hair).box(0, .28, -.235, .1, .34, .08);
            case 7 -> m.box(0, .3, -.31, .2, .2, .17).box(0, .3, -.315, .22, .13, .13).box(0, .3, -.31, .13, .22, .14).skin("s_osso", OURO).box(0, .33, -.315, .32, .03, .03);
            default -> { }
        }
        // so aparece sem chapeu nem elmo
        m.part("topete", "cabeca", 0, .42, 0).skin("s_pelo", hair);
        if (!hat && cut == 4) m.box(0, .06, -.02, .54, .2, .52).box(0, .15, -.02, .42, .08, .4);
        if (!hat && cut == 6) for (int i = 0; i < 5; i++) m.box(0, .08 + (i == 1 || i == 2 ? .05 : i == 3 ? .03 : 0), .15 - i * .09, .08, .22, .1);
        if (cut == 3) m.part("rabo", "cabeca", 0, .27, -.27).skin("s_pelo", hair).box(0, -.02, -.05, .13, .12, .1).box(0, -.2, -.07, .11, .34, .09).box(0, -.4, -.07, .07, .1, .06);
        m.on("cabeca");
        m.skin("s_liso", 0xffffff).pair(.1, .22, .213, .085, .085, .02).skin("s_liso", eye).pair(.1 - .085 * .12, .22 - .085 * .05, .221, .085 * .55, .085 * .7, .02);
        if (l.get(Slot.OLHOS) != 0) m.skin("s_liso", 0x120c0a).pair(.09, .216, .2225, .02, .03, .02);
        m.skin("s_liso", dark(skin, .82)).box(0, .15, .225, .07, .07, .04).skin("s_liso", 0x8a4a3a).box(0, .075, .213, .13, .025, .015);
        int beard = mix(hair, skin, .12);
        switch (face) {
            case 1 -> m.skin("s_pelo", hair).box(0, .11, .226, .19, .04, .035).pair(.1, .092, .222, .04, .055, .03);
            case 2 -> m.skin("s_pelo", mix(hair, skin, .38)).box(0, .055, .012, .434, .085, .418).box(0, .108, .214, .19, .025, .012).skin("s_liso", 0x8a4a3a).box(0, .072, .222, .12, .022, .012);
            case 3 -> m.skin("s_pelo", beard).box(0, .045, .02, .445, .15, .43).box(0, -.06, .13, .32, .12, .2).box(0, -.13, .15, .18, .08, .13).box(0, .112, .232, .2, .04, .03).skin("s_liso", 0x9a4a3c).box(0, .075, .237, .11, .024, .014);
            case 4 -> m.skin("s_pelo", hair).box(0, .025, .215, .11, .085, .045).box(0, -.02, .21, .07, .04, .04).box(0, .112, .22, .15, .02, .02);
            case 5 -> m.skin("s_liso", dark(mix(skin, 0xa0522d, .5), .86)).pair(.1, .145, .2105, .02, .02, .004).pair(.145, .125, .2105, .02, .02, .004).pair(.075, .115, .2105, .018, .018, .004).pair(.165, .155, .2105, .016, .016, .004).box(0, .2, .2105, .018, .018, .004);
            case 6 -> m.skin("s_liso", mix(skin, 0xf0584c, .55)).pair(.145, .13, .2105, .085, .055, .004);
            case 7 -> {
                m.skin("s_liso", 0xc8301e).pair(.135, .15, .211, .13, .028, .005).box(0, .335, .211, .42, .03, .005).skin("s_liso", 0x17100e).pair(.135, .108, .211, .1, .024, .005).box(0, .3, .211, .26, .02, .005);
                m.skin("s_liso", 0xf0e4c8).box(0, .02, .211, .03, .05, .005);
            }
            default -> { }
        }
        if (l.get(Slot.ACESSORIO) == 2) {
            m.skin("s_metal", 0x4a3a2a).pair(.1, .285, .232, .15, .022, .02).pair(.1, .16, .232, .15, .022, .02).pair(.172, .222, .232, .022, .13, .02).pair(.03, .222, .232, .022, .13, .02).box(0, .24, .234, .05, .02, .02).pair(.217, .25, .1, .015, .022, .26);
        }
    }

    private static void arm(Model m, int i, Look l, int skin, int c, int d) {
        int kind = l.get(Slot.ROUPA), glove = l.get(Slot.LUVA), g = l.color(Slot.COR_LUVA);
        int shirt = kind == 0 || kind == 2 || kind == 5 ? CRU : kind == 3 ? mix(c, 0xffffff, .72) : kind == 7 ? mix(c, 0x181226, .8) : c;
        m.part(i == 0 ? "bracoE" : "bracoD", (i == 0 ? 1 : -1) * .33, 1.3, 0).skin("s_pano", shirt).box(0, -.12, 0, .17, .32, .21).skin("s_liso", skin).box(0, -.42, 0, .15, .32, .17);
        switch (kind) {
            case 0 -> m.skin("s_trama", c).box(0, -.02, 0, .2, .16, .25).skin("s_liso", d).box(0, -.1, 0, .205, .03, .255);
            case 1 -> m.skin("s_pano", mix(c, 0xffffff, .25)).box(0, -.27, 0, .185, .06, .225);
            case 3 -> {
                for (int j = 0; j < 2; j++) m.skin("s_pano", j == 0 ? c : d).box(0, -.05 - j * .13, 0, .176, .06, .216);
            }
            case 4 -> m.skin("s_pano", c).box(0, -.2, 0, .2, .46, .25).skin("s_trama", d).box(0, -.41, 0, .215, .06, .265);
            case 5 -> {
                m.skin("s_pelo", c).box(0, -.19, 0, .19, .46, .235).skin("s_pelo", dark(c, .72)).box(0, .01, 0, .21, .1, .26).box(0, -.4, 0, .2, .05, .245);
                for (int j = 0; j < 4; j++) m.skin("s_pelo", dark(c, .84)).box((i == 0 ? 1 : -1) * .1, -.1 - j * .08, -.02, .035, .04, .05);
            }
            case 6 -> m.skin("s_pano", c).box(0, -.2, 0, .195, .48, .24).skin("s_pano", d).box(0, -.41, 0, .21, .08, .255).skin("s_metal", OURO).box((i == 0 ? 1 : -1) * .106, -.41, .05, .01, .035, .035);
            case 7 -> m.skin("s_breu", mix(shirt, 0xffffff, .28)).box(0, -.18, 0, .2, .44, .25).box(0, -.42, -.02, .22, .12, .3).glow(0xb58aff).box(0, -.35, 0, .222, .016, .25);
            default -> { }
        }
        switch (glove) {
            case 1 -> m.skin("s_casca", g).box(0, -.485, 0, .165, .1, .185);
            case 2 -> m.skin("s_casca", g).box(0, -.5, 0, .172, .19, .192).skin("s_casca", dark(g, .75)).box(0, -.41, 0, .19, .045, .21);
            case 3 -> m.skin("s_casca", g).box(0, -.47, 0, .185, .26, .205).skin("s_metal", 0x9aa2a8).box((i == 0 ? 1 : -1) * .08, -.47, 0, .05, .14, .17).skin("s_casca", dark(g, .75)).box(0, -.34, 0, .235, .07, .265);
            default -> { }
        }
    }

    private static void leg(Model m, int i, Look l, int skin, int d) {
        int kind = l.get(Slot.CALCA), c = l.color(Slot.COR_CALCA), foot = l.get(Slot.CALCADO), f = l.color(Slot.COR_CALCADO);
        double s = i == 0 ? 1 : -1;
        m.part(i == 0 ? "pernaE" : "pernaD", s * .125, .72, 0);
        switch (kind) {
            case 1 -> m.skin("s_pano", c).box(0, -.33, 0, .236, .66, .25).skin("s_pano", dark(c, .74)).box(0, -.655, 0, .242, .05, .262).box(s * .119, -.3, 0, .008, .6, .03);
            case 2 -> m.skin("s_pano", c).box(0, -.17, 0, .24, .34, .25).skin("s_pano", dark(c, .74)).box(0, -.34, 0, .246, .04, .256).skin("s_liso", skin).box(0, -.42, 0, .18, .3, .19);
            case 3 -> {
                m.skin("s_liso", skin).box(0, -.5, 0, .17, .2, .18).skin("s_pano", c).box(0, -.12, 0, .25, .26, .29).box(s * .01, -.38, 0, .27, .34, .36).skin("s_trama", d).box(s * .01, -.54, 0, .275, .06, .37).skin("s_pano", dark(c, .8)).box(s * .06, -.32, .181, .02, .38, .006).box(s * -.04, -.32, .181, .02, .38, .006);
            }
            default -> m.skin("s_pano", c).box(0, -.28, 0, .22, .56, .23);
        }
        if (kind == 4) m.skin("s_trama", d).box(s * .02, i == 0 ? -.34 : -.2, .116, .12, .12, .012).skin("s_trama", mix(d, 0xffffff, .45)).box(s * .111, -.42, 0, .012, .11, .11).skin("s_pano", dark(c, .7)).box(-s * .02, i == 0 ? -.12 : -.46, .116, .09, .08, .01);
        if (kind == 5) {
            m.skin("s_pelo", COURO).box(0, -.33, .015, .25, .46, .25).skin("s_pelo", dark(COURO, .7)).box(0, -.12, .015, .256, .04, .256);
            for (int j = 0; j < 3; j++) m.skin("s_liso", j == 1 ? OURO : d).box(0, -.22 - j * .11, .144, .07, .07, .01).skin("s_liso", 0xf0e4c8).box(0, -.22 - j * .11, .148, .03, .03, .01);
            for (int j = 0; j < 5; j++) m.skin("s_pelo", dark(COURO, .84)).box(s * .14, -.16 - j * .085, 0, .05, .04, .03);
        }
        switch (foot) {
            case 0 -> m.skin("s_casca", f).box(0, -.64, .02, .23, .16, .28);
            case 1 -> barefoot(m, skin);
            case 2 -> {
                barefoot(m, skin);
                m.skin("s_casca", f).box(0, -.71, .035, .22, .026, .31).box(0, -.668, .09, .2, .03, .05).box(0, -.62, -.03, .178, .03, .19).skin("s_metal", OURO).box(s * .09, -.62, 0, .012, .035, .035);
            }
            case 3 -> m.skin("s_casca", f).box(0, -.52, 0, .262, .36, .275).box(0, -.66, .035, .262, .12, .33).skin("s_casca", mix(f, 0xffffff, .22)).box(0, -.355, 0, .28, .06, .295).skin("s_liso", dark(f, .5)).box(0, -.71, .035, .268, .022, .336);
            default -> m.skin("s_cera", f).box(0, -.57, 0, .256, .24, .272).box(0, -.655, .04, .256, .11, .33).skin("s_cera", 0xf0ece0).box(0, -.708, .04, .264, .026, .338).box(0, -.455, 0, .262, .025, .278);
        }
        if (kind == 0) m.skin("s_liso", skin).box(0, -.5, 0, .19, .14, .2);
    }

    private static void barefoot(Model m, int skin) {
        m.skin("s_liso", skin).box(0, -.6, 0, .165, .14, .18).box(0, -.685, .035, .19, .07, .27).skin("s_liso", mix(skin, 0xffffff, .35)).box(-.06, -.672, .168, .035, .02, .01).box(-.015, -.672, .168, .03, .02, .01).box(.03, -.672, .168, .03, .02, .01).box(.07, -.672, .168, .025, .02, .01);
    }

    private static void hat(Model m, int kind, int c, int d) {
        if (kind == 1) return;
        m.part("chapeu", "cabeca", 0, .46, 0);
        switch (kind) {
            case 0 -> m.skin("s_trama", c).box(0, 0, 0, .74, .045, .74).box(0, .11, 0, .43, .18, .43).skin("s_liso", d).box(0, .05, 0, .445, .06, .445);
            case 2 -> m.skin("s_pelo", c).box(0, 0, 0, .6, .04, .74).pair(.325, .05, 0, .06, .1, .62).box(0, .12, 0, .43, .2, .45).pair(.13, .24, 0, .14, .07, .42).skin("s_liso", d).box(0, .055, 0, .445, .05, .465).skin("s_metal", OURO).box(0, .055, .235, .06, .055, .012);
            case 3 -> m.skin("s_pano", c).box(0, .06, -.01, .46, .16, .46).box(0, .15, -.01, .36, .05, .36).skin("s_pano", dark(c, .8)).box(0, 0, .32, .36, .035, .24).skin("s_liso", d).box(0, .08, .222, .16, .1, .012).box(0, .185, -.01, .05, .025, .05);
            case 4 -> m.skin("s_la", c).box(0, .06, -.01, .48, .2, .48).box(0, .18, -.01, .36, .08, .36).skin("s_la", d).box(0, -.03, -.01, .5, .1, .5).box(0, .28, -.01, .16, .14, .16);
            case 5 -> {
                m.skin("s_pano", c).box(0, -.01, -.01, .475, .11, .475).box(0, .06, -.02, .38, .04, .38).box(0, -.08, -.26, .13, .12, .07).box(.05, -.2, -.28, .07, .2, .03).box(-.06, -.18, -.28, .07, .16, .03);
                for (int i = 0; i < 4; i++) m.skin("s_liso", d).box(-.165 + i * .11, -.01, .23, .04, .04, .01).pair(.238, -.01, -.18 + i * .11, .008, .04, .04);
            }
            case 6 -> m.skin("s_metal", c).box(0, .07, 0, .5, .16, .54).box(0, .16, 0, .38, .06, .42).box(0, .13, 0, .07, .16, .5).box(0, -.02, .03, .56, .035, .64).skin("s_casca", 0x3a2a20).box(0, .08, .28, .16, .15, .05).glow(0xfff0b8).box(0, .08, .31, .1, .1, .02);
            case 7 -> {
                m.skin("s_trama", 0x4f8038).box(0, -.02, 0, .49, .05, .49);
                int[] q = {c, 0xf6f0dc, d, 0xf4d020};
                for (int i = 0; i < 12; i++) {
                    double a = i * Math.PI / 6, x = Math.cos(a) * .25, z = Math.sin(a) * .25, k = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
                    m.skin("s_pano", q[i % 4]).box(x / k, .005, z / k, .1, .085, .1).skin("s_liso", i % 4 == 3 ? 0xb8602a : OURO).box(x / k * 1.18, .01, z / k * 1.18, .04, .04, .04);
                }
            }
            default -> {
                m.skin("s_casca", mix(c, 0x1a1010, .72)).box(0, -.02, 0, .47, .06, .47);
                m.pair(.2, .05, .03, .12, .12, .12).pair(.27, .14, .04, .1, .12, .1).pair(.3, .25, .06, .08, .14, .08).skin("s_brasa", 0xffffff).pair(.29, .35, .09, .06, .1, .06).glow(0xffa040).pair(.27, .42, .12, .035, .06, .035);
            }
        }
    }

    /** Dois panos seguidos, para a barra dobrar mais que os ombros. */
    private static void cape(Model m, int kind, int c, int extra) {
        if (kind == 0) return;
        double z = extra == 4 ? -.42 : extra == 6 ? -.31 : -.185, len = kind == 1 ? .28 : .46, w = kind == 1 ? .52 : .58;
        m.on("corpo").skin(kind == 6 ? "s_metal" : "s_pano", kind == 6 ? OURO : kind == 4 ? 0x6a4a2a : dark(c, .7)).pair(.22, .6, z / 2, .1, .07, -z + .06);
        if (kind != 1) m.skin("s_metal", OURO).pair(.17, .58, .175, .06, .06, .02);
        m.part("capa", "corpo", 0, .62, z);
        cloth(m, kind, c, w, len, 0);
        m.part("capa2", "capa", 0, -len, 0);
        cloth(m, kind, c, w + .04, len, 1);
    }

    private static void cloth(Model m, int kind, int c, double w, double len, int part) {
        double y = -len / 2;
        switch (kind) {
            case 1 -> {
                m.skin("s_pano", c).box(0, y, 0, w, len, .035);
                if (part == 1) m.skin("s_pano", dark(c, .7)).box(0, -len + .02, 0, w + .01, .04, .04);
            }
            case 2 -> {
                m.skin("s_trama", c).box(0, y, 0, w, len, .04);
                if (part == 0) m.skin("s_trama", dark(c, .74)).box(0, .02, -.02, .4, .14, .12);
                else m.skin("s_trama", dark(c, .66)).box(0, -len + .05, 0, w + .01, .1, .046).skin("s_trama", mix(c, 0xffffff, .4)).box(.12, -.18, -.022, .13, .13, .01);
            }
            case 3 -> {
                m.skin("s_pano", dark(c, .6)).box(0, y, .005, w - .04, len, .03);
                for (int r = 0; r < 4; r++) for (int i = 0; i < 6; i++) m.skin("s_pena", (r + i) % 3 == 0 ? mix(c, 0xffffff, .45) : (r + i) % 3 == 1 ? c : dark(c, .74)).box((i - 2.5) * w / 6 + (r % 2 == 0 ? .012 : -.012), -.06 - r * len / 4, -.018 - (i % 2) * .008, w / 6.3, len / 4 + .06, .02);
            }
            case 4 -> {
                m.skin("s_trama", mix(c, 0x3a6a2a, .6)).box(0, y, 0, w, len, .04);
                for (int r = 0; r < 3; r++) for (int i = 0; i < 4; i++) m.skin("s_pano", (r + i) % 2 == 0 ? 0x5f9a3c : 0x7cb850).box((i - 1.5) * w / 4 + (r % 2) * .04 - .02, -.1 - r * len / 3, -.026, .11, .13, .02);
                m.glow(0xc8ff9a);
                if (part == 0) m.box(0, -.2, -.04, .05, .2, .01).box(0, -.2, -.04, .16, .04, .01);
                else m.pair(.1, -.12, -.04, .03, .12, .01);
            }
            case 5 -> {
                m.skin("s_pano", mix(c, 0x24101c, .72)).box(0, y, 0, w, len, .04);
                if (part == 0) m.glow(0xff8a3a).box(0, -.24, -.024, .2, .14, .01).box(0, -.24, -.024, .14, .2, .01).glow(0xffd08a).box(.02, -.22, -.03, .09, .09, .01);
                else m.skin("s_brasa", 0xffffff).box(0, -len + .03, 0, w + .01, .06, .046).glow(0xff8a3a).box(-.18, -.1, -.024, .03, .03, .01).box(.2, -.2, -.024, .03, .03, .01).box(.05, -.08, -.024, .02, .02, .01);
            }
            default -> {
                m.skin("s_pano", c).box(0, y, 0, w, len, .04).skin("s_metal", OURO).pair(w / 2 - .02, y, 0, .04, len, .046);
                if (part == 0) m.skin("s_la", 0xffffff).box(0, .02, -.01, .56, .13, .14).glow(0xfff0b0).box(0, -.26, -.024, .06, .24, .01).box(0, -.26, -.024, .24, .06, .01).box(0, -.26, -.024, .13, .13, .01);
                else m.box(0, -len + .03, 0, w + .02, .06, .05).skin("s_metal", 0xffe9a0).pair(.12, -.16, -.024, .05, .05, .01).box(0, -.24, -.024, .05, .05, .01);
            }
        }
    }
}
