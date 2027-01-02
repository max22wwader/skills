package br.vortex.dedicated;

import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.LanHost;
import br.vortex.server.ServerConfig;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

/** Servidor sem janela. Uso: vortex-servidor [pasta-do-mundo] [porta]. Console: salvar, lista, parar. */
public final class DedicatedServer {
    private DedicatedServer() {}

    public static void main(String[] a) throws IOException {
        java.util.Locale.setDefault(java.util.Locale.of("pt", "BR"));
        Path dir = Path.of(a.length > 0 ? a[0] : "mundo-servidor");
        int port = a.length > 1 ? Integer.parseInt(a[1]) : Packets.PORT;
        ServerConfig c = ServerConfig.load(dir);
        GameServer s = new GameServer(c, dir);
        s.start();
        System.out.println("Vortex: \"" + c.name + "\" na porta " + s.openLan(port) + "  endereços: " + LanHost.addresses());
        Runtime.getRuntime().addShutdownHook(new Thread(s::stop));
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        for (String l = in.readLine(); l != null && s.running(); l = in.readLine()) {
            switch (l.trim()) {
                case "parar" -> {
                    s.stop();
                    return;
                }
                case "salvar" -> s.run(s::saveAll);
                case "lista" -> s.run(() -> System.out.println(s.players().stream().map(p -> p.name).toList() + String.format("  %.1f ms/tick", s.mspt())));
                default -> System.out.println("Comandos: salvar, lista, parar");
            }
        }
        // entrada fechada (servico em segundo plano): continua ate receber sinal
        while (s.running()) {
            try {
                Thread.sleep(1000);
            } catch (InterruptedException e) {
                s.stop();
                return;
            }
        }
    }
}
