package br.vortex.client.engine;

import static org.lwjgl.glfw.GLFW.*;

import java.nio.ByteBuffer;
import org.lwjgl.glfw.GLFWErrorCallback;
import org.lwjgl.glfw.GLFWImage;
import org.lwjgl.glfw.GLFWVidMode;
import org.lwjgl.opengl.GL;
import org.lwjgl.system.MemoryStack;
import org.lwjgl.system.MemoryUtil;

/** Janela GLFW com contexto OpenGL 3.3 core. */
public final class Window {
    public final long handle;
    private int w, h;
    private final int[] keep = new int[4];
    private boolean full;

    public Window(String title, int width, int height, boolean visible) {
        GLFWErrorCallback.createPrint(System.err).set();
        if (!glfwInit()) throw new IllegalStateException("Não foi possível iniciar a janela (GLFW).");
        glfwWindowHint(GLFW_CONTEXT_VERSION_MAJOR, 3);
        glfwWindowHint(GLFW_CONTEXT_VERSION_MINOR, 3);
        glfwWindowHint(GLFW_OPENGL_PROFILE, GLFW_OPENGL_CORE_PROFILE);
        glfwWindowHint(GLFW_OPENGL_FORWARD_COMPAT, GLFW_TRUE);
        glfwWindowHint(GLFW_VISIBLE, visible ? GLFW_TRUE : GLFW_FALSE);
        handle = glfwCreateWindow(width, height, title, 0, 0);
        if (handle == 0) throw new IllegalStateException("Sua placa de vídeo ou driver não oferece OpenGL 3.3. Atualize o driver de vídeo.");
        glfwMakeContextCurrent(handle);
        GL.createCapabilities();
        measure();
    }

    private void measure() {
        int[] a = new int[1], b = new int[1];
        glfwGetFramebufferSize(handle, a, b);
        w = a[0];
        h = b[0];
    }

    /** Menor tamanho a que a janela pode ser arrastada. */
    public void least(int width, int height) { glfwSetWindowSizeLimits(handle, width, height, GLFW_DONT_CARE, GLFW_DONT_CARE); }

    public int width() { return Math.max(1, w); }
    public int height() { return Math.max(1, h); }

    /** Pixels do framebuffer por unidade de coordenada da janela (telas de alta densidade). */
    public double pixelRatio() {
        int[] a = new int[1], b = new int[1];
        glfwGetWindowSize(handle, a, b);
        return a[0] == 0 ? 1 : (double) w / a[0];
    }

    public void swap() {
        glfwSwapBuffers(handle);
        measure();
    }

    public void vsync(boolean on) { glfwSwapInterval(on ? 1 : 0); }
    public boolean closing() { return glfwWindowShouldClose(handle); }
    public boolean minimized() { return w == 0 || h == 0; }

    public boolean isFullscreen() { return full; }

    private boolean hadFocus;

    /** So reclama de foco perdido quem ja o teve (ambientes de teste nunca dao foco). */
    public boolean focused() {
        boolean f = glfwGetWindowAttrib(handle, GLFW_FOCUSED) == GLFW_TRUE;
        hadFocus |= f;
        return f || !hadFocus;
    }

    public void fullscreen(boolean on) {
        if (on == full) return;
        full = on;
        if (on) {
            int[] x = new int[1], y = new int[1], a = new int[1], b = new int[1];
            glfwGetWindowPos(handle, x, y);
            glfwGetWindowSize(handle, a, b);
            keep[0] = x[0];
            keep[1] = y[0];
            keep[2] = a[0];
            keep[3] = b[0];
            long m = glfwGetPrimaryMonitor();
            GLFWVidMode v = m == 0 ? null : glfwGetVideoMode(m);
            if (v == null) full = false;
            else glfwSetWindowMonitor(handle, m, 0, 0, v.width(), v.height(), v.refreshRate());
        } else glfwSetWindowMonitor(handle, 0, keep[0], keep[1], keep[2], keep[3], GLFW_DONT_CARE);
    }

    public void icon(int[] argb, int size) {
        ByteBuffer b = MemoryUtil.memAlloc(size * size * 4);
        for (int c : argb) b.put((byte) (c >> 16)).put((byte) (c >> 8)).put((byte) c).put((byte) (c >>> 24));
        b.flip();
        try (MemoryStack s = MemoryStack.stackPush()) {
            GLFWImage.Buffer i = GLFWImage.malloc(1, s);
            i.get(0).set(size, size, b);
            // Wayland e macOS nao aceitam icone por esta via; o erro nao impede o jogo
            if (glfwGetPlatform() == GLFW_PLATFORM_WIN32 || glfwGetPlatform() == GLFW_PLATFORM_X11) glfwSetWindowIcon(handle, i);
        }
        MemoryUtil.memFree(b);
    }

    public void close() {
        glfwDestroyWindow(handle);
        glfwTerminate();
    }
}
