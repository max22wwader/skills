package br.vortex.server;

import br.vortex.net.Packets;
import br.vortex.net.TcpConnection;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/** Aceita jogadores por TCP e anuncia o mundo na rede local por UDP. */
public final class LanHost {
    public static final String PREFIX = "VORTEX1|";
    private final ServerSocket socket;
    private volatile boolean open = true;

    LanHost(GameServer s, int port) throws IOException {
        ServerSocket k;
        try {
            k = new ServerSocket(port);
        } catch (IOException e) {
            if (port == 0) throw e;
            // porta ocupada: usa qualquer uma livre
            k = new ServerSocket(0);
        }
        socket = k;
        Thread.ofVirtual().name("vortex-lan").start(() -> {
            while (open) {
                try {
                    Socket c = socket.accept();
                    s.connect(new TcpConnection(c));
                } catch (IOException e) {
                    if (open) s.log("Falha ao aceitar conexão: " + e.getMessage());
                }
            }
        });
        Thread.ofVirtual().name("vortex-anuncio").start(() -> announce(s));
    }

    private void announce(GameServer s) {
        try (DatagramSocket u = new DatagramSocket()) {
            u.setBroadcast(true);
            while (open) {
                byte[] b = (PREFIX + port() + "|" + s.config.name.replace('|', ' ') + "|" + s.players().size() + "|" + s.config.maxPlayers).getBytes(StandardCharsets.UTF_8);
                for (InetAddress a : targets()) {
                    try {
                        u.send(new DatagramPacket(b, b.length, a, Packets.DISCOVERY_PORT));
                    } catch (IOException ignored) {
                        // interface sem broadcast
                    }
                }
                Thread.sleep(1500);
            }
        } catch (IOException e) {
            s.log("Anúncio na LAN indisponível: " + e.getMessage());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static Set<InetAddress> targets() throws IOException {
        Set<InetAddress> l = new LinkedHashSet<>();
        l.add(InetAddress.getByName("255.255.255.255"));
        l.add(InetAddress.getLoopbackAddress());
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) if (n.isUp() && !n.isLoopback()) for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getBroadcast() != null) l.add(a.getBroadcast());
        return l;
    }

    /** Enderecos IPv4 desta maquina na rede local, para mostrar ao anfitriao. */
    public static List<String> addresses() {
        List<String> l = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces()))
                if (n.isUp() && !n.isLoopback()) for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getAddress().getAddress().length == 4) l.add(a.getAddress().getHostAddress());
        } catch (IOException e) {
            l.clear();
        }
        return l;
    }

    int port() { return socket.getLocalPort(); }

    void close() {
        open = false;
        try {
            socket.close();
        } catch (IOException ignored) {
            // ja fechado
        }
    }
}
