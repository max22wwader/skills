package br.vortex.client.render;

import br.vortex.client.world.Ripples;
import java.util.ArrayList;
import java.util.List;

/** Tudo o que varia por quadro: a cena preenche, o renderizador desenha. */
public final class View {
    /** Luz pontual em coordenadas do mundo. */
    public record Light(double x, double y, double z, double radius, double r, double g, double b) {}

    public double x, y, z, yaw, pitch, roll, fov = 75, time;
    public double wind = 1, wet, flash, skyExposure = 1, buried, blockExposure, hurt, portal, heat, sepia, minLight = .018;
    /** 0 ar, 1 agua, 2 lava. */
    public int submerged;
    public int waterTint = 0x2a7596;
    /** Aneis na agua: ver Ripples.pack. */
    public float[] ripples = new float[Ripples.MAX * 4];
    public final List<Light> lights = new ArrayList<>();
    public final Batch solid = new Batch(), blend = new Batch(), hand = new Batch();
    /** So projeta sombra (o proprio corpo em primeira pessoa). */
    public final Batch shade = new Batch();
    /** Matriz de projecao propria da mao: nao entra em paredes. */
    public double handFov = 62;

    /** Eixos da camera no mundo. */
    public void axes(float[] right, float[] up, float[] forward) {
        double a = Math.toRadians(yaw), p = Math.toRadians(pitch), r = Math.toRadians(roll);
        double fx = -Math.sin(a) * Math.cos(p), fy = -Math.sin(p), fz = Math.cos(a) * Math.cos(p);
        double rx = -Math.cos(a), rz = -Math.sin(a), ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
        double c = Math.cos(r), s = Math.sin(r);
        forward[0] = (float) fx;
        forward[1] = (float) fy;
        forward[2] = (float) fz;
        right[0] = (float) (rx * c + ux * s);
        right[1] = (float) (uy * s);
        right[2] = (float) (rz * c + uz * s);
        up[0] = (float) (ux * c - rx * s);
        up[1] = (float) (uy * c);
        up[2] = (float) (uz * c - rz * s);
    }
}
