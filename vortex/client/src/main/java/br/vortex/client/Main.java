package br.vortex.client;

import br.vortex.client.audio.AudioEngine;
import br.vortex.client.audio.Sounds;
import br.vortex.client.engine.Gpu;
import br.vortex.client.engine.Window;
import br.vortex.client.input.GlfwInput;
import br.vortex.client.input.Input;
import br.vortex.client.render.Brand;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.file.Files;
import java.nio.file.Path;

/** Entrada do jogo. */
public final class Main {
    private Main() {}

    /** O jogo so fala portugues: virgula e algarismos nao dependem do idioma do sistema. */
    public static void portuguese() { java.util.Locale.setDefault(java.util.Locale.of("pt", "BR")); }

    public static void main(String[] args) {
        portuguese();
        Path home = Settings.home();
        Window w = null;
        try {
            Files.createDirectories(home);
            w = new Window("VORTEX", 1280, 720, true);
            // abaixo disto as telas nao cabem
            w.least(640, 360);
            w.icon(Brand.icon(64), 64);
            Input in = new Input(new GlfwInput(w));
            Settings s = new Settings(home).load(in);
            System.out.println("Vídeo: " + Gpu.describe());
            AutoCloseable audio = AudioEngine.open();
            Game g = audio instanceof AudioEngine e ? new Game(home, w, in, s, e, e, e) : new Game(home, w, in, s, Sounds.SILENCE, (a, b) -> { }, audio);
            g.worlds.welcome();
            // desligar o computador com o jogo aberto tambem salva o mundo
            Runtime.getRuntime().addShutdownHook(new Thread(() -> {
                br.vortex.server.GameServer q = g.server;
                if (q != null) q.stop();
            }));
            if (s.fullscreen) w.fullscreen(true);
            try {
                g.run();
            } finally {
                g.shutdown();
            }
        } catch (Exception | Error e) {
            report(home, e);
        } finally {
            if (w != null) w.close();
        }
    }

    /** Sem terminal, o jogador precisa ver o erro numa janela e achar o relatorio. */
    private static void report(Path home, Throwable e) {
        StringWriter t = new StringWriter();
        e.printStackTrace(new PrintWriter(t));
        System.err.println(t);
        try {
            Files.writeString(home.resolve("erro.txt"), "VORTEX " + Game.VERSION + "\nJava " + System.getProperty("java.version") + "\n" + System.getProperty("os.name") + "\n\n" + t);
        } catch (java.io.IOException x) {
            System.err.println("Relatório não gravado: " + x.getMessage());
        }
        try {
            org.lwjgl.util.tinyfd.TinyFileDialogs.tinyfd_messageBox("VORTEX parou", "O jogo encontrou um erro e precisou fechar.\n" + String.valueOf(e.getMessage()).replace('"', ' ').replace('\'', ' ') + "\nRelatório: " + home.resolve("erro.txt"), "ok", "error", true);
        } catch (Throwable x) {
            System.err.println("Sem janela de erro: " + x);
        }
    }
}
