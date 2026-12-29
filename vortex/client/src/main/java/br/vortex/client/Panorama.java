package br.vortex.client;

import br.vortex.client.world.ClientWorld;
import br.vortex.gen.OverworldGen;
import br.vortex.world.Chunk;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentLinkedQueue;

/** Paisagem verdadeira do jogo que gira atras do menu. */
public final class Panorama {
    public final ClientWorld world = new ClientWorld(0);
    public final double x, y, z, time;
    private final ConcurrentLinkedQueue<Chunk> done = new ConcurrentLinkedQueue<>();
    private volatile boolean stop;
    public double turn;

    public Panorama(long seed, int bx, double y, int bz, double yaw, double time, int view) {
        x = bx + .5;
        this.y = y;
        z = bz + .5;
        turn = yaw;
        this.time = time;
        List<int[]> l = new ArrayList<>();
        int r = view + 1;
        for (int c = -r; c <= r; c++) for (int a = -r; a <= r; a++) if (a * a + c * c <= (r + 1) * (r + 1)) l.add(new int[]{a, c});
        l.sort((p, q) -> Integer.compare(p[0] * p[0] + p[1] * p[1], q[0] * q[0] + q[1] * q[1]));
        Thread t = new Thread(() -> {
            OverworldGen g = new OverworldGen(seed);
            for (int[] p : l) {
                if (stop) return;
                done.add(g.generate((bx >> 4) + p[0], (bz >> 4) + p[1]).chunk());
            }
        }, "vortex-panorama");
        t.setDaemon(true);
        t.setPriority(Thread.MIN_PRIORITY);
        t.start();
    }

    public void update(double dt) {
        turn += dt * 1.4;
        for (int i = 0; i < 6; i++) {
            Chunk c = done.poll();
            if (c == null) return;
            world.addChunk(c);
        }
    }

    public void stop() { stop = true; }
}
