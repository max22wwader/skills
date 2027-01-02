package br.vortex.client.map;

import br.vortex.client.Settings;
import br.vortex.client.engine.Gpu;
import br.vortex.client.render.Textures;
import br.vortex.client.world.Session;
import java.nio.file.Path;

/** Mantem a imagem do minimapa na placa de video. */
public final class Minimap {
    public static final int TEX = MapFrame.TEX;
    public static final int[] REACH = MapFrame.REACH;
    public final MapFrame frame;
    public final WorldMap map;
    public final int texture;

    public Minimap(Path dir, Textures t) {
        frame = new MapFrame(new Folder(dir), t);
        map = frame.map;
        texture = Gpu.canvas(TEX);
    }

    public void update(Session s, Settings o, double dt, boolean show) {
        if (frame.update(s, o.mapZoom, dt, show)) Gpu.paint(texture, frame.side(), frame.side(), frame.px);
    }

    /** Subsolo a mostra. */
    public boolean under() { return frame.under; }

    /** Vetores "direita" e "frente" do minimapa, em blocos: fixo no norte ou girando com o olhar. */
    public static double[] axes(boolean turn, double yaw) {
        double a = Math.toRadians(turn ? yaw : 180);
        return new double[]{-Math.cos(a), -Math.sin(a), -Math.sin(a), Math.cos(a)};
    }

    /** Coordenada de textura do bloco (x,z). */
    public float u(double x) { return (float) ((x - frame.ox + frame.side() / 2) / TEX); }
    public float v(double z) { return (float) ((z - frame.oz + frame.side() / 2) / TEX); }

    public void close() {
        map.close();
        Gpu.delete(texture);
    }
}
