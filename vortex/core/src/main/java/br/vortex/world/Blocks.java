package br.vortex.world;

import static br.vortex.world.ToolType.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Registro de blocos. Estado empacotado em short: id nos 10 bits baixos, meta nos 6 altos. */
public final class Blocks {
    private Blocks() {}

    private static final List<Block> LIST = new ArrayList<>();
    private static final Map<String, Block> BY_KEY = new HashMap<>();

    private static Block b(String key, String name) {
        Block x = new Block(LIST.size(), key, name);
        LIST.add(x);
        BY_KEY.put(key, x);
        return x;
    }

    public static final Block AR = air();

    // ---- terreno
    public static final Block PEDRA = b("pedra", "Pedra").hard(1.6, PICARETA, 1).drop("pedra_solta");
    public static final Block ROCHA_MUSGO = b("rocha_musgo", "Rocha com Musgo").hard(1.8, PICARETA, 1).drop("pedra_solta");
    public static final Block PEDRA_SOLTA = b("pedra_solta", "Pedra Solta").hard(1.8, PICARETA, 1);
    public static final Block TERRA = b("terra", "Terra").hard(.55, PA, 0).mat(Mat.TERRA);
    public static final Block GRAMA = grass("grama", "Relva", "terra", "terra");
    public static final Block GRAMA_MATA = grass("grama_mata", "Relva da Mata", "terra", "terra");
    public static final Block GRAMA_SECA = grass("grama_seca", "Relva Dourada", "terra_roxa", "terra_roxa");
    public static final Block TERRA_ROXA = b("terra_roxa", "Terra Roxa").hard(.55, PA, 0).mat(Mat.TERRA);
    public static final Block TERRA_RACHADA = b("terra_rachada", "Terra Rachada").hard(.7, PA, 0).mat(Mat.TERRA);
    public static final Block AREIA = b("areia", "Areia").hard(.5, PA, 0).mat(Mat.AREIA).falls();
    public static final Block CASCALHO = b("cascalho", "Cascalho").hard(.6, PA, 0).mat(Mat.AREIA).falls().bonus("silex", .2);
    public static final Block ARGILA = b("argila", "Argila").hard(.6, PA, 0).mat(Mat.TERRA).drop("bola_argila", 2, 4);
    public static final Block LAMA = b("lama", "Lama de Mangue").hard(.6, PA, 0).mat(Mat.LAMA);
    public static final Block TRILHA = b("trilha", "Trilha Batida").hard(.6, PA, 0).mat(Mat.TERRA).tex("trilha", "terra", "terra").drop("terra");
    public static final Block TERRA_ARADA = b("terra_arada", "Terra Arada").hard(.6, PA, 0).mat(Mat.TERRA).tex("terra_arada", "terra", "terra").drop("terra");
    public static final Block GRANITO = b("granito", "Granito da Serra").hard(1.9, PICARETA, 1);
    public static final Block CALCARIO = b("calcario", "Calcário").hard(1.4, PICARETA, 1);
    public static final Block ARENITO = b("arenito", "Arenito Vermelho").hard(1.3, PICARETA, 1);
    public static final Block BASALTO = b("basalto", "Basalto").hard(2.2, PICARETA, 1);
    public static final Block ROCHA_RAIZ = b("rocha_raiz", "Rocha-Raiz").hard(-1, PICARETA, 99);
    public static final Block AGUA = fluid("agua", "Água", 2);
    public static final Block LAVA = fluid("lava", "Lava", 4).light(15, 7, 2).contact(3);

    // ---- minerios
    public static final Block MIN_TURFA = b("minerio_turfa", "Turfa-Negra").hard(2, PICARETA, 1).drop("turfa", 1, 2).xp(1);
    public static final Block MIN_COBRE = b("minerio_cobre", "Minério de Cobre").hard(2.2, PICARETA, 1).drop("cobre_bruto", 1, 2).xp(2);
    public static final Block MIN_FERRO = b("minerio_ferro", "Minério de Ferro").hard(2.6, PICARETA, 2).drop("ferro_bruto").xp(3);
    public static final Block MIN_OURO = b("minerio_ouro", "Minério de Ouro").hard(2.6, PICARETA, 3).drop("ouro_bruto").xp(4);
    public static final Block MIN_LUME = b("minerio_lume", "Quartzo-Lume").hard(2.4, PICARETA, 2).drop("po_lume", 2, 4).xp(4).light(2, 6, 7);
    public static final Block MIN_TURMALINA = b("minerio_turmalina", "Turmalina Melancia").hard(3.2, PICARETA, 4).drop("turmalina").xp(8);

    // ---- madeira e folhas
    public static final Block TRONCO_IPE = log("ipe", "Ipê");
    public static final Block TRONCO_PALMA = log("palma", "Palmeira");
    public static final Block TRONCO_MANGUE = log("mangue", "Mangue");
    public static final Block TRONCO_ARAUCARIA = log("araucaria", "Araucária");
    public static final Block TRONCO_SAMAUMA = log("samauma", "Samaúma");
    public static final Block TRONCO_BRASIL = log("brasil", "Pau-Brasa");
    public static final Block TABUA_IPE = plank("ipe", "Ipê");
    public static final Block TABUA_PALMA = plank("palma", "Palmeira");
    public static final Block TABUA_MANGUE = plank("mangue", "Mangue");
    public static final Block TABUA_ARAUCARIA = plank("araucaria", "Araucária");
    public static final Block TABUA_SAMAUMA = plank("samauma", "Samaúma");
    public static final Block TABUA_BRASIL = plank("brasil", "Pau-Brasa");
    public static final Block FOLHA_MATA = leaf("folha_mata", "Folhagem da Mata");
    public static final Block FOLHA_PALMA = leaf("folha_palma", "Folha de Palmeira").bonus("fibra", .3);
    public static final Block FOLHA_IPE_AMARELO = leaf("folha_ipe_amarelo", "Flor de Ipê-Amarelo");
    public static final Block FOLHA_IPE_ROXO = leaf("folha_ipe_roxo", "Flor de Ipê-Roxo");
    public static final Block FOLHA_IPE_ROSA = leaf("folha_ipe_rosa", "Flor de Ipê-Rosa");
    public static final Block FOLHA_MANGUE = leaf("folha_mangue", "Folhagem de Mangue");
    public static final Block FOLHA_ARAUCARIA = leaf("folha_araucaria", "Grimpa de Araucária").bonus("pinhao", .12);
    public static final Block FOLHA_CERRADO = leaf("folha_cerrado", "Folhagem do Cerrado");
    public static final Block CACTO = b("mandacaru", "Mandacaru").hard(.5, MACHADO, 0).mat(Mat.MADEIRA).contact(1)
            .boxes(.2, 0, .2, .8, 1, .8).tex("mandacaru_topo", "mandacaru_topo", "mandacaru");

    // ---- frutos pendurados
    public static final Block FR_ACAI = fruit("fruto_acai", "Cacho de Açaí", "acai");
    public static final Block FR_COCO = fruit("fruto_coco", "Coco Verde", "coco");
    public static final Block FR_CACAU = fruit("fruto_cacau", "Cacau Maduro", "cacau");
    public static final Block FR_CAJU = fruit("fruto_caju", "Caju Maduro", "caju");
    public static final Block FR_MANGA = fruit("fruto_manga", "Manga Madura", "manga");
    public static final Block FR_BANANA = fruit("fruto_banana", "Cacho de Banana", "banana");

    // ---- plantas
    public static final Block CAPIM = b("capim", "Capim").plant().drop("").bonus("fibra", .45);
    public static final Block CAPIM_DOURADO = b("capim_dourado", "Capim Dourado").plant().drop("fibra", 1, 2);
    public static final Block SAMAMBAIA = b("samambaia", "Samambaia").plant().drop("").bonus("fibra", .5);
    public static final Block BROMELIA = b("bromelia", "Bromélia").plant();
    public static final Block HELICONIA = b("heliconia", "Helicônia").plant();
    public static final Block ORQUIDEA = b("orquidea", "Orquídea").plant();
    public static final Block MARGARIDA = b("margarida", "Margarida-do-Campo").plant();
    public static final Block BOLDO = b("boldo", "Boldo").plant();
    public static final Block ARRUDA = b("arruda", "Arruda").plant();
    public static final Block COGUMELO_LUME = b("cogumelo_lume", "Cogumelo-Lume").plant().light(2, 8, 6);
    public static final Block ARBUSTO_SECO = b("arbusto_seco", "Arbusto Seco").plant().drop("galho", 1, 2);
    public static final Block XIQUE = b("xique_xique", "Xique-Xique").plant().contact(1);
    public static final Block TABOA = b("taboa", "Taboa").plant().drop("fibra", 1, 2);
    public static final Block GUARANA = b("guarana", "Guaraná").plant().drop("guarana_fruta", 1, 2);
    public static final Block VITORIA_REGIA = b("vitoria_regia", "Vitória-Régia").hard(.1, NENHUMA, 0).mat(Mat.FOLHA).boxes(.03, 0, .03, .97, .06, .97);
    public static final Block CANA = b("cana", "Cana-de-Açúcar").plant().drop("cana_colmo");
    public static final Block MILHO = crop("milho", "Pé de Milho", "espiga_milho");
    public static final Block MANDIOCA = crop("mandioca", "Pé de Mandioca", "raiz_mandioca");
    public static final Block CAFE = crop("cafe", "Pé de Café", "grao_cafe");
    public static final Block BATATA = crop("pe_batata", "Pé de Batata", "batata");

    // ---- construcao
    public static final Block PEDRA_LAVRADA = b("pedra_lavrada", "Pedra Lavrada").hard(2, PICARETA, 1);
    public static final Block PEDRA_MUSGO = b("pedra_musgo", "Pedra Lavrada com Musgo").hard(2, PICARETA, 1);
    public static final Block TIJOLO = b("tijolo", "Tijolo de Barro").hard(1.8, PICARETA, 1);
    public static final Block TELHA = b("telha", "Telha Colonial").hard(1.4, PICARETA, 0);
    public static final Block TAIPA = b("taipa", "Taipa de Barro").hard(1, PICARETA, 0).mat(Mat.TERRA);
    public static final Block CAIADO = b("caiado", "Parede Caiada").hard(1.2, PICARETA, 0);
    public static final Block PALHA = b("palha", "Palha Trançada").hard(.4, FOICE, 0).mat(Mat.FOLHA);
    public static final Block VIDRO = b("vidro", "Vidro").hard(.3, NENHUMA, 0).mat(Mat.VIDRO).cutout(0);
    public static final Block AZULEJO = b("azulejo", "Azulejo Azul").hard(1.4, PICARETA, 0);
    public static final Block CALCADA = b("calcada", "Calçada de Ondas").hard(1.5, PICARETA, 0);
    public static final Block LAJE_PEDRA = b("laje_pedra", "Laje de Pedra").hard(1.6, PICARETA, 1).tex("pedra_lavrada").boxes(Blocks::slab);
    public static final Block LAJE_MADEIRA = b("laje_madeira", "Laje de Madeira").hard(1, MACHADO, 0).mat(Mat.MADEIRA).tex("tabua_ipe").boxes(Blocks::slab);
    public static final Block DEGRAU_PEDRA = b("degrau_pedra", "Degrau de Pedra").hard(1.6, PICARETA, 1).tex("pedra_lavrada").boxes(Blocks::stair);
    public static final Block DEGRAU_MADEIRA = b("degrau_madeira", "Degrau de Madeira").hard(1, MACHADO, 0).mat(Mat.MADEIRA).tex("tabua_ipe").boxes(Blocks::stair);
    public static final Block DEGRAU_TELHA = b("degrau_telha", "Beiral de Telha").hard(1.2, PICARETA, 0).tex("telha").boxes(Blocks::stair);
    public static final Block CERCA = fence();
    public static final Block PORTA = b("porta", "Porta de Madeira").hard(1, MACHADO, 0).mat(Mat.MADEIRA).use().boxes(Blocks::door);
    public static final Block ESCADA_MAO = ladder();
    public static final Block BAU = b("bau", "Baú").hard(1.2, MACHADO, 0).mat(Mat.MADEIRA).use().tex("bau_topo", "bau_topo", "bau").boxes(.06, 0, .06, .94, .88, .94);
    public static final Block REDE = b("rede", "Rede de Dormir").hard(.4, NENHUMA, 0).mat(Mat.FOLHA).use().boxes(0, .2, .2, 1, .38, .8);
    public static final Block BANCADA = b("bancada", "Bancada de Ofício").hard(1.2, MACHADO, 0).mat(Mat.MADEIRA).use().tex("bancada_topo", "tabua_ipe", "bancada");
    public static final Block FORNALHA = b("fornalha", "Fornalha de Barro").hard(1.8, PICARETA, 1).use().tex("tijolo", "tijolo", "fornalha").light(7, 4, 1);
    public static final Block FORJA = b("forja", "Forja de Aprimoramento").hard(2.4, PICARETA, 1).use().mat(Mat.METAL).tex("forja_topo", "basalto", "forja");
    public static final Block ALTAR = b("altar", "Altar de Rezas").hard(2.4, PICARETA, 1).use().tex("altar_topo", "pedra_lavrada", "altar").light(4, 7, 5).boxes(0, 0, 0, 1, .8, 1);

    // ---- luzes
    public static final Block TOCHA = torch("tocha", "Tocha", 14, 9, 4);
    public static final Block TOCHA_RITUAL = torch("tocha_ritual", "Tocha Ritualística", 11, 5, 14);
    public static final Block LANTERNA = b("lanterna", "Lanterna").hard(.5, NENHUMA, 0).mat(Mat.METAL).light(15, 13, 9).boxes(.3, 0, .3, .7, .62, .7);
    public static final Block LAMPARINA = b("lamparina", "Lamparina").hard(.3, NENHUMA, 0).mat(Mat.METAL).light(13, 9, 4).boxes(.34, 0, .34, .66, .5, .66);
    public static final Block FOGUEIRA = b("fogueira", "Fogueira").hard(.6, MACHADO, 0).mat(Mat.MADEIRA).light(15, 9, 3).contact(1).ground().boxes(.1, 0, .1, .9, .3, .9).ghost();
    public static final Block LUME_AZUL = lamp("lume_azul", "Lume Azul", 5, 9, 15);
    public static final Block LUME_VERDE = lamp("lume_verde", "Lume Verde", 5, 15, 7);
    public static final Block LUME_ROSA = lamp("lume_rosa", "Lume Rosa", 15, 6, 12);

    // ---- Submundo do Braseiro
    public static final Block ROCHA_BRASA = b("rocha_brasa", "Rocha Tisnada").hard(1.5, PICARETA, 1);
    public static final Block SOLO_CINZA = b("solo_cinza", "Solo de Cinzas").hard(.6, PA, 0).mat(Mat.AREIA).tex("solo_cinza", "rocha_brasa", "solo_cinza");
    public static final Block CINZA = b("cinza", "Cinza Fofa").hard(.4, PA, 0).mat(Mat.AREIA).falls();
    public static final Block BRASA_VIVA = b("brasa_viva", "Brasa Viva").hard(1.2, PICARETA, 1).light(12, 5, 1).contact(1.5);
    public static final Block TRONCO_CARVAO = log("carvao", "Carvoeira");
    public static final Block FOLHA_BRASA = leaf("folha_brasa", "Folhagem em Brasa").light(7, 3, 1);
    public static final Block FLOR_BRASA = b("flor_brasa", "Flor-de-Brasa").plant().light(9, 4, 2);
    public static final Block CRISTAL_RUBRO = b("cristal_rubro", "Cristal Rubro").hard(1.6, PICARETA, 2).mat(Mat.VIDRO).light(12, 3, 6).drop("rubi_brasa", 0, 1);
    public static final Block MIN_RUBI = b("minerio_rubi", "Rubi-Brasa").hard(3, PICARETA, 3).drop("rubi_brasa", 1, 2).xp(6).light(5, 1, 1);
    public static final Block MIN_VORTEXITA = b("minerio_vortexita", "Vortexita").hard(4.5, PICARETA, 5).drop("vortexita").xp(14).light(4, 2, 9);
    public static final Block TIJOLO_BRASA = b("tijolo_brasa", "Tijolo Tisnado").hard(2.4, PICARETA, 1);
    public static final Block PEDRA_VORTICE = b("pedra_vortice", "Pedra-Vórtice").hard(3.5, PICARETA, 3).light(3, 2, 6);
    public static final Block PORTAL = portal();
    public static final Block ALTAR_BURITI = bossAltar("altar_buriti", "Altar do Guardião", 4, 10, 4);
    public static final Block ALTAR_BREU = bossAltar("altar_breu", "Altar do Breu", 7, 3, 12);
    public static final Block ALTAR_BRASEIRO = bossAltar("altar_braseiro", "Altar do Braseiro", 14, 5, 1);

    public static final Block ESTANTE = b("estante", "Estante de Cordéis").hard(1.2, MACHADO, 0).mat(Mat.MADEIRA).tex("tabua_ipe", "tabua_ipe", "estante");

    // ---- pomar (0.18.0), no fim da lista para nao mudar os numeros dos outros
    public static final Block FR_LARANJA = fruit("fruto_laranja", "Laranja no Pé", "laranja");
    public static final Block FR_MACA = fruit("fruto_maca", "Maçã no Pé", "maca");
    public static final Block FR_PERA = fruit("fruto_pera", "Pera no Pé", "pera");
    public static final Block MUDA_IPE = sapling("ipe", "Ipê"), MUDA_MANGUEIRA = sapling("mangueira", "Mangueira"), MUDA_LARANJEIRA = sapling("laranjeira", "Laranjeira"),
            MUDA_MACIEIRA = sapling("macieira", "Macieira"), MUDA_PEREIRA = sapling("pereira", "Pereira"), MUDA_CAJUEIRO = sapling("cajueiro", "Cajueiro"), MUDA_COQUEIRO = sapling("coqueiro", "Coqueiro");

    // ---- acampamento (0.18.0); texturas emprestadas ate terem as suas
    public static final Block SACO_DORMIR = b("saco_dormir", "Saco de Dormir").hard(.2, NENHUMA, 0).mat(Mat.FOLHA).use().ground().tex("rede").boxes(.02, 0, .2, .98, .16, .8);
    public static final Block FOGUEIRA_APAGADA = b("fogueira_apagada", "Fogueira Apagada").hard(.6, MACHADO, 0).mat(Mat.MADEIRA).use().ground().drop("fogueira").tex("tronco_ipe").boxes(.1, 0, .1, .9, .3, .9).ghost();

    /** Quem tocou nele viaja para la a partir de outro. */
    public static final Block MARCO = b("marco", "Marco de Viagem").hard(2.4, PICARETA, 1).use().light(3, 6, 5).tex("marco_topo", "pedra_lavrada", "marco")
            .boxes((m, c) -> new float[][]{{.12f, 0, .12f, .88f, .16f, .88f}, {.26f, .16f, .26f, .74f, .86f, .74f}, {.2f, .86f, .2f, .8f, 1, .8f}});

    private static final Block[] ARR = LIST.toArray(new Block[0]);

    private static Block air() {
        Block x = b("ar", "Ar");
        x.shape = Shape.AIR;
        x.solid = x.opaque = false;
        x.opacity = 0;
        x.replaceable = true;
        x.drop = "";
        return x;
    }

    private static Block grass(String k, String n, String bottom, String drop) {
        return b(k, n).hard(.65, PA, 0).mat(Mat.TERRA).tex(k + "_topo", bottom, k + "_lado").drop(drop);
    }

    private static Block fluid(String k, String n, int op) {
        Block x = b(k, n).hard(-1, NENHUMA, 0).mat(Mat.AGUA).drop("");
        x.shape = Shape.FLUID;
        x.solid = x.opaque = false;
        x.opacity = op;
        x.replaceable = true;
        x.translucent = k.equals("agua");
        return x;
    }

    private static Block log(String k, String n) {
        return b("tronco_" + k, "Tronco de " + n).hard(1.6, MACHADO, 0).mat(Mat.MADEIRA).tex("tronco_" + k + "_topo", "tronco_" + k + "_topo", "tronco_" + k);
    }

    private static Block plank(String k, String n) {
        return b("tabua_" + k, "Tábuas de " + n).hard(1.2, MACHADO, 0).mat(Mat.MADEIRA);
    }

    private static Block leaf(String k, String n) {
        Block x = b(k, n).hard(.2, FOICE, 0).mat(Mat.FOLHA).cutout(1).drop("").bonus("galho", .12);
        x.sway = true;
        return x;
    }

    private static Block fruit(String k, String n, String item) {
        return b(k, n).hard(.1, NENHUMA, 0).mat(Mat.FOLHA).drop(item, 1, 2).boxes(.28, .35, .28, .72, 1, .72).ghost();
    }

    private static Block sapling(String k, String n) {
        Block x = b("muda_" + k, "Muda de " + n).plant();
        x.replaceable = false;
        return x;
    }

    private static Block crop(String k, String n, String item) {
        Block x = b(k, n).plant().drop(item, 1, 1);
        x.stages = 4;
        x.replaceable = false;
        return x;
    }

    private static Block torch(String k, String n, int r, int g, int bl) {
        return b(k, n).hard(0, NENHUMA, 0).mat(Mat.MADEIRA).light(r, g, bl).ghost().boxes((m, c) -> switch (m) {
            case 1 -> new float[][]{{.43f, .2f, 0, .57f, .82f, .14f}};
            case 2 -> new float[][]{{.43f, .2f, .86f, .57f, .82f, 1}};
            case 3 -> new float[][]{{0, .2f, .43f, .14f, .82f, .57f}};
            case 4 -> new float[][]{{.86f, .2f, .43f, 1, .82f, .57f}};
            default -> new float[][]{{.43f, 0, .43f, .57f, .62f, .57f}};
        });
    }

    private static Block lamp(String k, String n, int r, int g, int bl) {
        return b(k, n).hard(.4, NENHUMA, 0).mat(Mat.VIDRO).light(r, g, bl);
    }

    private static Block fence() {
        Block x = b("cerca", "Cerca Rústica").hard(1.1, MACHADO, 0).mat(Mat.MADEIRA).tex("tronco_ipe");
        x.connects = true;
        return x.boxes((m, c) -> {
            List<float[]> l = new ArrayList<>();
            l.add(new float[]{.38f, 0, .38f, .62f, 1, .62f});
            for (float y : new float[]{.35f, .72f}) {
                if ((c & 1) != 0) l.add(new float[]{.44f, y, 0, .56f, y + .16f, .38f});
                if ((c & 2) != 0) l.add(new float[]{.44f, y, .62f, .56f, y + .16f, 1});
                if ((c & 4) != 0) l.add(new float[]{0, y, .44f, .38f, y + .16f, .56f});
                if ((c & 8) != 0) l.add(new float[]{.62f, y, .44f, 1, y + .16f, .56f});
            }
            return l.toArray(new float[0][]);
        });
    }

    private static Block ladder() {
        Block x = b("escada_mao", "Escada de Mão").hard(.5, MACHADO, 0).mat(Mat.MADEIRA).ghost();
        x.climb = true;
        return x.boxes((m, c) -> new float[][]{switch (m) {
            case 2 -> new float[]{0, 0, .9f, 1, 1, 1};
            case 3 -> new float[]{0, 0, 0, .1f, 1, 1};
            case 4 -> new float[]{.9f, 0, 0, 1, 1, 1};
            default -> new float[]{0, 0, 0, 1, 1, .1f};
        }});
    }

    private static Block portal() {
        Block x = b("portal", "Redemoinho").hard(-1, NENHUMA, 0).mat(Mat.AGUA).light(10, 5, 14).drop("").boxes(0, .55, 0, 1, .75, 1).ghost();
        x.translucent = true;
        return x;
    }

    private static Block bossAltar(String k, String n, int r, int g, int bl) {
        return b(k, n).hard(-1, NENHUMA, 0).use().light(r, g, bl).tex(k, "pedra_lavrada", "altar").boxes(0, 0, 0, 1, .8, 1);
    }

    private static float[][] slab(int m, int c) {
        return new float[][]{(m & 1) == 0 ? new float[]{0, 0, 0, 1, .5f, 1} : new float[]{0, .5f, 0, 1, 1, 1}};
    }

    /** Meta 0..3: lado alto voltado para N, L, S, O. */
    private static float[][] stair(int m, int c) {
        return Block.rot(new float[][]{{0, 0, 0, 1, .5f, 1}, {0, .5f, 0, 1, 1, .5f}}, m & 3);
    }

    /** Meta: bits 0-1 direcao, bit 2 aberta, bit 3 metade de cima. */
    private static float[][] door(int m, int c) {
        int dir = (m & 3) + ((m & 4) != 0 ? 1 : 0);
        return Block.rot(new float[][]{{0, 0, 0, 1, 1, .16f}}, dir);
    }

    // ---- consultas
    public static Block of(int state) { return ARR[state & 1023]; }
    public static int id(int state) { return state & 1023; }
    public static int meta(int state) { return (state >> 10) & 63; }
    /** Lavoura no ponto de colher. */
    public static boolean ripe(int state) { return of(state).stages > 0 && meta(state) >= of(state).stages - 1; }
    /** Posto por alguem. So estes guardam: ao quebrar, devolvem a si mesmos e ainda um extra, que so vale para o que e da natureza. */
    public static int laid(Block b) { return b == CASCALHO || b == SAMAMBAIA || b == CAPIM_DOURADO || b.key.startsWith("folha") ? 1 : 0; }
    public static boolean placed(int state) { return meta(state) == 1 && laid(of(state)) == 1; }

    public static int state(Block b, int meta) { return b.id | (meta & 63) << 10; }
    public static int count() { return ARR.length; }
    public static Block byKey(String k) { return BY_KEY.get(k); }
    public static List<Block> all() { return List.of(ARR); }
}
