package br.vortex.client.world;

import br.vortex.net.Packets;
import br.vortex.server.LanHost;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Escuta os anuncios de mundos na rede local. */
public final class LanFinder implements AutoCloseable {
    public record Found(String host, int port, String name, int players, int max, long seen) {}

    private final Map<String, Found> found = new ConcurrentHashMap<>();
    private DatagramSocket socket;
    private volatile String problem;

    public LanFinder() {
        try {
            DatagramSocket s = new DatagramSocket(null);
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(Packets.DISCOVERY_PORT));
            socket = s;
            Thread.ofVirtual().name("vortex-busca").start(() -> listen(s));
        } catch (IOException e) {
            problem = "Busca automática indisponível: " + e.getMessage();
        }
    }

    private void listen(DatagramSocket s) {
        byte[] b = new byte[512];
        while (!s.isClosed()) {
            try {
                DatagramPacket p = new DatagramPacket(b, b.length);
                s.receive(p);
                Found f = parse(new String(b, 0, p.getLength(), StandardCharsets.UTF_8), p.getAddress().getHostAddress());
                if (f != null) found.put(f.host + ":" + f.port, f);
            } catch (IOException e) {
                if (!s.isClosed()) problem = "Busca interrompida: " + e.getMessage();
                return;
            }
        }
    }

    /** Anuncio valido ou null; o texto vem da rede e nao e confiavel. */
    public static Found parse(String t, String host) {
        if (!t.startsWith(LanHost.PREFIX)) return null;
        String[] a = t.split("\\|");
        if (a.length != 5) return null;
        try {
            int port = Integer.parseInt(a[1]), n = Integer.parseInt(a[3]), max = Integer.parseInt(a[4]);
            if (port < 1 || port > 65535 || n < 0 || max < 1) return null;
            return new Found(host, port, a[2].length() > 40 ? a[2].substring(0, 40) : a[2], n, max, System.nanoTime());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public List<Found> list() {
        found.values().removeIf(f -> System.nanoTime() - f.seen > 6_000_000_000L);
        List<Found> l = new ArrayList<>();
        // a mesma partida chega por varias interfaces: fica uma entrada por porta e nome
        for (Found f : found.values()) if (l.stream().noneMatch(o -> o.port == f.port && o.name.equals(f.name))) l.add(f);
        l.sort((a, b) -> a.name.compareTo(b.name));
        return l;
    }

    public String problem() { return problem; }

    @Override
    public void close() { if (socket != null) socket.close(); }
}
