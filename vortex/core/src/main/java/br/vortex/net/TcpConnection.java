package br.vortex.net;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Quadros [int tamanho][pacote] sobre TCP, com uma thread de leitura e uma de escrita. */
public final class TcpConnection implements Connection {
    private static final int MAX_FRAME = 1 << 21, MAX_QUEUE = 20000;
    private final Socket socket;
    private final ConcurrentLinkedQueue<Packet> in = new ConcurrentLinkedQueue<>();
    private final LinkedBlockingQueue<Packet> out = new LinkedBlockingQueue<>();
    private final AtomicReference<String> why = new AtomicReference<>();
    private final Thread reader, writer;
    private volatile int pending;

    public TcpConnection(Socket s) throws IOException {
        socket = s;
        s.setTcpNoDelay(true);
        // memoria grande do sistema esconderia a fila de quem tem rede lenta
        s.setSendBufferSize(1 << 14);
        s.setSoTimeout(30_000);
        reader = Thread.ofVirtual().name("vortex-leitura").unstarted(this::readLoop);
        writer = Thread.ofVirtual().name("vortex-escrita").unstarted(this::writeLoop);
        reader.start();
        writer.start();
    }

    public static TcpConnection connect(String host, int port) throws IOException {
        Socket s = new Socket();
        try {
            s.connect(new InetSocketAddress(host, port), 5000);
            return new TcpConnection(s);
        } catch (IOException e) {
            s.close();
            throw e;
        }
    }

    private void readLoop() {
        try (DataInputStream d = new DataInputStream(new BufferedInputStream(socket.getInputStream(), 1 << 16))) {
            while (open()) {
                int n = d.readInt();
                if (n <= 0 || n > MAX_FRAME) throw new IOException("quadro invalido");
                byte[] b = new byte[n];
                d.readFully(b);
                if (in.size() > MAX_QUEUE) throw new IOException("excesso de mensagens");
                in.add(Codec.read(new DataInputStream(new ByteArrayInputStream(b))));
            }
            // fechar com mensagens por ler derruba a conexao antes de a despedida chegar: escoa ate o outro lado sair
            byte[] rest = new byte[1 << 14];
            for (long end = System.nanoTime() + 5_000_000_000L; System.nanoTime() < end && d.read(rest) >= 0; ) { }
        } catch (IOException e) {
            close("Conexão perdida.");
        }
    }

    private void writeLoop() {
        try {
            DataOutputStream d = new DataOutputStream(new BufferedOutputStream(socket.getOutputStream(), 1 << 16));
            ByteArrayOutputStream b = new ByteArrayOutputStream(1 << 14);
            while (true) {
                Packet p = out.poll(100, TimeUnit.MILLISECONDS);
                if (p == null) {
                    d.flush();
                    if (!open()) break;
                    continue;
                }
                b.reset();
                Codec.write(new DataOutputStream(b), p);
                d.writeInt(b.size());
                b.writeTo(d);
                if (out.isEmpty()) d.flush();
            }
            socket.shutdownOutput();
            reader.join(2000);
        } catch (IOException e) {
            close("Conexão perdida.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        try {
            socket.close();
        } catch (IOException ignored) {
            // ja encerrado
        }
    }

    @Override
    public void send(Packet p) {
        if (!open()) return;
        out.add(p);
        if (++pending % 1024 == 0 && out.size() > MAX_QUEUE) close("O outro lado não acompanha.");
    }

    @Override
    public Packet poll() { return in.poll(); }

    @Override
    public boolean open() { return why.get() == null; }

    @Override
    public void close(String r) { why.compareAndSet(null, r); }

    @Override
    public int behind() { return out.size(); }

    /** Se o computador do outro lado nao da conta, quem segura e o Pace do servidor. */
    @Override
    public int burst() { return 14; }

    @Override
    public void settle(long ms) {
        try {
            if (ms > 0) writer.join(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    @Override
    public String reason() { return why.get(); }

    @Override
    public String address() { return String.valueOf(socket.getRemoteSocketAddress()); }
}
