package br.vortex.server;

import br.vortex.net.Connection;
import br.vortex.net.Identity;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.concurrent.ConcurrentLinkedQueue;

/** Porta de entrada: confere versao e identidade antes de deixar alguem virar jogador. */
final class Door implements Runnable {
    /** Conexao ainda sem jogador. hello e nonce so existem depois da apresentacao. */
    private static final class Pending {
        final Connection c;
        final long since;
        Packets.Hello hello;
        byte[] nonce;

        Pending(Connection c, long since) {
            this.c = c;
            this.since = since;
        }
    }

    private final GameServer server;
    private final ConcurrentLinkedQueue<Pending> joining = new ConcurrentLinkedQueue<>();
    private final List<Pending> handshakes = new ArrayList<>();
    private final SecureRandom dice = new SecureRandom();

    Door(GameServer s) { server = s; }

    void knock(Connection c) { joining.add(new Pending(c, System.nanoTime())); }

    @Override
    public void run() {
        for (Pending p = joining.poll(); p != null; p = joining.poll()) handshakes.add(p);
        handshakes.removeIf(h -> {
            Packet p = h.c.poll();
            if (p == null) {
                if (System.nanoTime() - h.since > 10_000_000_000L) h.c.close("Tempo esgotado.");
                return !h.c.open();
            }
            if (h.hello == null && p instanceof Packets.Hello m) {
                if (m.protocol() != Packets.PROTOCOL) {
                    GameServer.refuse(h.c, "Versão diferente do jogo. Use a mesma versão do anfitrião.");
                    return true;
                }
                h.hello = m;
                h.nonce = new byte[32];
                dice.nextBytes(h.nonce);
                h.c.send(new Packets.Challenge(h.nonce));
                return false;
            }
            if (h.hello != null && p instanceof Packets.Proof m) {
                if (!h.hello.name().trim().matches("[\\p{L}\\p{N}_-]{2,16}")) GameServer.refuse(h.c, "Nome inválido: use de 2 a 16 letras, números, _ ou -.");
                else if (Identity.verify(h.hello.key(), h.nonce, m.signature())) server.join(h.c, h.hello.name(), h.hello.view(), hash(h.hello.key()));
                else GameServer.refuse(h.c, "Não foi possível confirmar sua identidade.");
            } else h.c.close("Apresentação inválida.");
            return true;
        });
    }

    static String hash(byte[] key) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(key));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
