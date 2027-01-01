package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.net.Connection;
import br.vortex.net.Packet;
import br.vortex.net.Packets;
import br.vortex.server.GameServer;
import br.vortex.server.ServerConfig;
import br.vortex.world.Chunk;
import java.nio.file.Path;
import java.util.ArrayDeque;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** O terreno em volta de quem entra: chega depressa, sem encher uma rede lenta. */
class ArrivalTest {
    /** Fio que conta os chunks; os que a rede ainda nao levou contam como fila. */
    private static final class Wire implements Connection {
        final Connection in;
        final int burst, rate;
        int sent, queue, most;

        Wire(Connection in, int burst, int rate) {
            this.in = in;
            this.burst = burst;
            this.rate = rate;
        }

        @Override public void send(Packet p) { in.send(p); }
        @Override public void chunk(int dim, Chunk c) {
            sent++;
            most = Math.max(most, ++queue);
            if (burst < 0) in.chunk(dim, c);
        }
        @Override public Packet poll() { return in.poll(); }
        @Override public boolean open() { return in.open(); }
        @Override public void close(String r) { in.close(r); }
        @Override public String reason() { return in.reason(); }
        @Override public String address() { return in.address(); }
        @Override public int behind() { return burst < 0 ? in.behind() : queue; }
        @Override public int burst() { return burst == -1 ? in.burst() : Math.abs(burst); }
    }

    /** Quem trata poucos chunks por ciclo recebe no proprio ritmo, e a fila nao cresce. */
    @ParameterizedTest(name = "{displayName} trata {0} por ciclo")
    @ValueSource(ints = {1, 2, 3, 5, 6, 7, 8, 9, 10, 12, 14, 16, 100})
    void t02_computadorLentoNaoAcumulaTerreno(int pace, @TempDir Path d) throws Exception {
        ServerConfig f = Bot.config(42);
        f.viewDistance = 12;
        ArrayDeque<Runnable> jobs = new ArrayDeque<>();
        GameServer s = new GameServer(f, new br.vortex.save.SaveStore(d), jobs::add, jobs::clear);
        Connection[] k = Connection.pair();
        // limite negativo: vale o da propria conexao, e aqui so se conta
        Wire w = new Wire(k[0], -1, 0);
        s.enter(w, "Ana", 12);
        int got = 0, most = 0;
        for (int t = 0; t < 600 && got < 489; t++) {
            s.tick();
            for (Runnable r; (r = jobs.poll()) != null; ) r.run();
            int land = 0;
            // trata so o que cabe; o resto fica para o ciclo seguinte
            for (Packet p; land < pace && (p = k[1].poll()) != null; ) if (p instanceof Packets.ChunkData) land++;
            got += land;
            most = Math.max(most, w.sent - got);
        }
        assertEquals(489, got);
        if (pace >= 14) assertEquals(0, most, "quem da conta nao tem fila");
        assertTrue(most <= 14, "fila de " + most);
        s.stop();
    }

    /**
     * Em rede so se sabe do outro lado pelas respostas dele: quem trata pouco ve o mundo com menos de um segundo
     * e meio de atraso, e quem esta longe mas da conta nao espera mais por isso.
     */
    @ParameterizedTest(name = "{displayName} trata {0} por ciclo, ida e volta de {1} ciclos")
    @CsvSource({"1,1", "2,1", "3,1", "5,1", "7,1", "100,1", "100,3", "100,6", "100,10", "2,6", "4,10"})
    void t02_emRedeOTerrenoSegueOComputadorDoOutroLado(int pace, int trip, @TempDir Path d) throws Exception {
        ServerConfig f = Bot.config(42);
        f.viewDistance = 12;
        ArrayDeque<Runnable> jobs = new ArrayDeque<>();
        GameServer s = new GameServer(f, new br.vortex.save.SaveStore(d), jobs::add, jobs::clear);
        Connection[] k = Connection.pair();
        Wire w = new Wire(k[0], -14, 0);
        s.enter(w, "Ana", 12);
        record Late(int at, Packet p) {}
        ArrayDeque<Late> there = new ArrayDeque<>(), back = new ArrayDeque<>();
        int got = 0, worst = 0, ticks = 0;
        for (; ticks < 700 && got < 489; ticks++) {
            s.tick();
            for (Runnable r; (r = jobs.poll()) != null; ) r.run();
            for (Packet p; (p = k[1].poll()) != null; ) there.add(new Late(ticks + trip / 2, p));
            int land = 0;
            while (land < pace && !there.isEmpty() && there.peek().at <= ticks) {
                Late l = there.poll();
                worst = Math.max(worst, ticks - l.at);
                if (l.p instanceof Packets.ChunkData) land++;
                if (l.p instanceof Packets.Ping q) back.add(new Late(ticks + trip - trip / 2, new Packets.Pong(q.stamp())));
            }
            got += land;
            while (!back.isEmpty() && back.peek().at <= ticks) k[1].send(back.poll().p);
        }
        assertEquals(489, got);
        assertTrue(worst <= 30, "atraso de " + worst + " ciclos");
        if (pace == 100) assertTrue(ticks <= 489 / 14 + 45 + 5 * trip, "longe mas rapido: " + ticks + " ciclos");
        s.stop();
    }

    @ParameterizedTest(name = "{displayName} limite {0}, rede leva {1} por ciclo, visao {2}")
    @CsvSource({"5,100,6", "5,100,8", "5,100,12", "14,100,6", "14,100,8", "14,100,12", "14,0,8", "14,1,8", "14,3,8", "5,0,8", "5,2,6", "14,8,12"})
    void t02_terrenoChegaSemEncherARede(int burst, int rate, int view, @TempDir Path d) throws Exception {
        ServerConfig f = Bot.config(42);
        f.viewDistance = view;
        // tudo na mesma linha, para a conta nao depender da maquina
        ArrayDeque<Runnable> jobs = new ArrayDeque<>();
        GameServer s = new GameServer(f, new br.vortex.save.SaveStore(d), jobs::add, jobs::clear);
        Connection[] k = Connection.pair();
        Wire w = new Wire(k[0], burst, rate);
        s.enter(w, "Ana", view);
        w.sent = w.queue = w.most = 0;
        int all = 0;
        for (int x = -view; x <= view; x++) for (int z = -view; z <= view; z++) if (x * x + z * z <= (view + .5) * (view + .5)) all++;
        int ticks = 0, ready = -1;
        for (; ticks < 400 && w.sent < all; ticks++) {
            int before = w.sent, had = w.queue;
            s.tick();
            for (Runnable r; (r = jobs.poll()) != null; ) r.run();
            int now = w.sent - before;
            assertTrue(now <= burst, now + " num ciclo");
            if (had > 8) assertEquals(0, now, "fila de " + had + " e ainda mandou");
            w.queue = Math.max(0, w.queue - rate);
            if (ready < 0 && s.world(0).chunks().size() >= all) ready = ticks;
            if (rate == 0 && ticks > 60) break;
        }
        // no pior caso a fila passa do limite so pelo minimo de um ciclo
        assertTrue(rate == 100 || w.most <= 13, "fila chegou a " + w.most);
        if (rate == 0) {
            assertTrue(w.sent >= 9 && w.sent <= 13, "rede parada: " + w.sent);
        } else assertEquals(all, w.sent, "faltou terreno depois de " + ticks);
        if (rate == 100) {
            // folga: instalar um chunk tem teto de tempo por ciclo, e a maquina pode ser lenta
            assertTrue(ticks <= all / burst + 40, ticks + " ciclos para " + all);
            // o servidor prepara os proximos sem esperar o envio
            assertTrue(ready >= 0 && ready <= all / 20 + 40, "pronto so em " + ready);
        }
        s.stop();
    }
}
