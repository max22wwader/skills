package br.vortex.client.render;

import br.vortex.client.engine.Mat4;
import br.vortex.client.world.ClientWorld;

/**
 * Lado do navegador do renderizador: a cena e a mesma do programa, mas quem fala com a placa de video e o
 * JavaScript, que le daqui a camera, os lotes e o ceu.
 */
public final class Renderer {
    public final Textures tex;
    public final Sky sky = new Sky();
    public final Quality q = new Quality();
    public final float[] right = new float[3], up = new float[3], forward = new float[3];
    public Mat4 viewProj = new Mat4();
    public final Sections sections = new Sections();

    /** As malhas dos blocos ficam na oficina. */
    public static final class Sections {
        void reset(ClientWorld w) {}

        void update(double x, double y, double z, double ms) {}
    }

    public Renderer(Textures t) { tex = t; }

    public void camera(View v) { v.axes(right, up, forward); }

    public void render(View v, int w, int h, double dt) {}

    void settle() {}

    public Quality quality() { return q; }
}
