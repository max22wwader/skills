package br.vortex.client;

import br.vortex.client.input.Action;
import br.vortex.client.input.Input;
import br.vortex.client.render.Quality;
import br.vortex.net.Identity;
import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Properties;

/** Preferencias do jogador, guardadas em opcoes.properties. */
public final class Settings {
    public final Quality quality = new Quality().preset(2);
    public boolean fullscreen, vsync = true, bob = true, autoJump, hints = true, shake = true, subtitles;
    /** Minimapa: aproximacao 0 a 2, tamanho 0 a 2, redondo, gira com o olhar. */
    public int mapZoom = 1, mapSize = 1;
    public boolean mapRound = true, mapTurn;
    /** Cacos com volume, tombos, itens que rolam, aneis na agua. */
    public boolean physics = true;
    public final br.vortex.client.ui.Layout layout = new br.vortex.client.ui.Layout();
    public int fps = 120, fov = 75, gui, brightness = 50;
    /** Volumes de 0 a 100. */
    public int master = 80, music = 55, effects = 85, ambient = 70;
    public double sensitivity = 1, padSensitivity = 1, deadZone = .18;
    public boolean invertX, invertY, padInvertY;
    public String name = "", lastHost = "";
    /** Segredo local que prova a identidade ao reconectar; nunca aparece na tela. */
    public Identity identity;
    private final Path file;
    private Properties extra = new Properties();

    public Settings(Path dir) {
        file = dir.resolve("opcoes.properties");
    }

    /** Pasta do jogo conforme o sistema. */
    public static Path home() {
        String over = System.getProperty("vortex.dir"), os = System.getProperty("os.name", "").toLowerCase(java.util.Locale.ROOT), user = System.getProperty("user.home", ".");
        if (over != null) return Path.of(over);
        if (os.contains("win")) return Path.of(System.getenv("APPDATA") != null ? System.getenv("APPDATA") : user, "Vortex");
        if (os.contains("mac")) return Path.of(user, "Library", "Application Support", "Vortex");
        return Path.of(user, ".local", "share", "vortex");
    }

    private static int num(Properties p, String k, int d, int lo, int hi) {
        try {
            return Math.clamp(Integer.parseInt(p.getProperty(k, "" + d).trim()), lo, hi);
        } catch (NumberFormatException e) {
            return d;
        }
    }

    private static double dec(Properties p, String k, double d, double lo, double hi) {
        try {
            double v = Double.parseDouble(p.getProperty(k, "" + d).trim());
            return Double.isNaN(v) ? d : Math.clamp(v, lo, hi);
        } catch (NumberFormatException e) {
            return d;
        }
    }

    private static boolean flag(Properties p, String k, boolean d) { return Boolean.parseBoolean(p.getProperty(k, "" + d).trim()); }

    /** Le o arquivo; valores ausentes ou estragados ficam no padrao. */
    public Settings load(Input in) {
        Properties p = new Properties();
        if (Files.exists(file)) try (Reader r = Files.newBufferedReader(file)) {
            p.load(r);
        } catch (IOException | IllegalArgumentException e) {
            System.err.println("opcoes.properties ilegível, usando o padrão: " + e.getMessage());
        }
        extra = p;
        Quality q = quality;
        q.preset(num(p, "qualidade", 2, 0, 4));
        q.view = num(p, "alcance", q.view, 3, 24);
        q.shadow = num(p, "sombras", q.shadow, 0, 4096);
        q.water = num(p, "agua", q.water, 0, 2);
        q.clouds = num(p, "nuvens", q.clouds, 0, 2);
        q.bloom = flag(p, "brilho_difuso", q.bloom);
        q.rays = flag(p, "raios_sol", q.rays);
        q.sway = flag(p, "vento", q.sway);
        q.lush = flag(p, "copas_cheias", q.lush);
        q.fxaa = flag(p, "suavizar", q.fxaa);
        q.materials = num(p, "materiais", q.materials, 0, 2);
        q.indirect = num(p, "luz_indireta", q.indirect, 0, 2);
        q.volume = flag(p, "luz_volumetrica", q.volume);
        q.blur = flag(p, "desfoque", q.blur);
        q.lights = num(p, "luzes", q.lights, 0, 16);
        q.particles = num(p, "particulas", q.particles, 0, 3);
        q.scale = num(p, "escala", q.scale, 50, 150);
        fullscreen = flag(p, "tela_cheia", false);
        vsync = flag(p, "vsync", true);
        bob = flag(p, "balanco", true);
        shake = flag(p, "tremor", true);
        autoJump = flag(p, "pulo_automatico", false);
        hints = flag(p, "dicas", true);
        subtitles = flag(p, "legendas", false);
        physics = flag(p, "fisica", true);
        mapZoom = num(p, "mapa_aproximacao", 1, 0, 2);
        mapSize = num(p, "mapa_tamanho", 1, 0, 2);
        mapRound = flag(p, "mapa_redondo", true);
        mapTurn = flag(p, "mapa_gira", false);
        layout.load(p);
        // opcao antiga da bussola
        if (p.getProperty("tela.BUSSOLA") == null) layout.of(br.vortex.client.ui.Layout.Part.BUSSOLA).on = flag(p, "bussola", true);
        fps = num(p, "fps", 120, 20, 1000);
        fov = num(p, "campo_visao", 75, 50, 110);
        gui = num(p, "tamanho_interface", 0, 0, 6);
        brightness = num(p, "brilho", 50, 0, 100);
        master = num(p, "volume", 80, 0, 100);
        music = num(p, "musica", 55, 0, 100);
        effects = num(p, "efeitos", 85, 0, 100);
        ambient = num(p, "ambiente", 70, 0, 100);
        sensitivity = dec(p, "sensibilidade", 1, .1, 5);
        padSensitivity = dec(p, "sensibilidade_controle", 1, .1, 5);
        deadZone = dec(p, "zona_morta", .18, 0, .6);
        invertX = flag(p, "inverter_x", false);
        invertY = flag(p, "inverter_y", false);
        padInvertY = flag(p, "inverter_y_controle", false);
        name = p.getProperty("nome", "");
        lastHost = p.getProperty("ultimo_servidor", "");
        identity = Identity.parse(p.getProperty("chave", ""));
        if (identity == null) identity = Identity.create();
        for (Action a : Action.values()) {
            int[] b = in.binds.get(a);
            b[0] = num(p, "tecla." + a.name(), a.key, 0, Input.CODES - 1);
            b[1] = num(p, "controle." + a.name(), a.pad, 0, Input.CODES - 1);
        }
        apply(in);
        return this;
    }

    public void apply(Input in) {
        in.sensitivity = sensitivity;
        in.padSensitivity = padSensitivity;
        in.deadZone = deadZone;
        in.invertX = invertX;
        in.invertY = invertY;
        in.padInvertY = padInvertY;
    }

    public void save(Input in) {
        Properties p = extra;
        Quality q = quality;
        Object[] kv = {"qualidade", q.preset, "alcance", q.view, "sombras", q.shadow, "agua", q.water, "nuvens", q.clouds, "brilho_difuso", q.bloom, "raios_sol", q.rays, "vento", q.sway, "copas_cheias", q.lush,
                "suavizar", q.fxaa, "materiais", q.materials, "luz_indireta", q.indirect, "luz_volumetrica", q.volume, "desfoque", q.blur, "luzes", q.lights, "particulas", q.particles, "escala", q.scale, "tela_cheia", fullscreen, "vsync", vsync, "balanco", bob, "tremor", shake, "pulo_automatico", autoJump, "dicas", hints, 
                "legendas", subtitles, "fps", fps, "campo_visao", fov, "tamanho_interface", gui, "brilho", brightness, "volume", master, "musica", music, "efeitos", effects, "ambiente", ambient,
                "sensibilidade", sensitivity, "sensibilidade_controle", padSensitivity, "zona_morta", deadZone, "inverter_x", invertX, "inverter_y", invertY, "inverter_y_controle", padInvertY,
                "fisica", physics, "mapa_aproximacao", mapZoom, "mapa_tamanho", mapSize, "mapa_redondo", mapRound, "mapa_gira", mapTurn,
                "nome", name, "ultimo_servidor", lastHost, "chave", identity.save()};
        for (int i = 0; i < kv.length; i += 2) p.setProperty((String) kv[i], String.valueOf(kv[i + 1]));
        layout.save(p);
        in.binds.forEach((a, b) -> {
            p.setProperty("tecla." + a.name(), "" + b[0]);
            p.setProperty("controle." + a.name(), "" + b[1]);
        });
        try {
            Files.createDirectories(file.getParent());
            Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
            try (Writer w = Files.newBufferedWriter(tmp)) {
                p.store(w, "Opcoes de VORTEX");
            }
            try {
                Files.move(tmp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            System.err.println("Não foi possível guardar as opções: " + e.getMessage());
        }
    }
}
