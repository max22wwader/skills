package br.vortex.client.input;

import static org.lwjgl.glfw.GLFW.*;

import br.vortex.client.engine.Window;
import java.util.ArrayList;
import java.util.List;
import org.lwjgl.glfw.GLFWGamepadState;

/** Teclado, mouse e qualquer controle que o GLFW reconheca (mapa padrao SDL). */
public final class GlfwInput implements InputBackend {
    private record Ev(int code, boolean on) {}

    private final Window win;
    private final List<Ev> events = new ArrayList<>();
    private final List<Integer> keys = new ArrayList<>();
    private final StringBuilder typed = new StringBuilder();
    private double mx, my, lx, ly, scroll;
    private boolean fresh = true;
    private final java.util.List<java.nio.file.Path> files = new java.util.ArrayList<>();
    private int padCheck, pad = -1;
    private final GLFWGamepadState state = GLFWGamepadState.create();

    public GlfwInput(Window w) {
        win = w;
        glfwSetKeyCallback(w.handle, (h, k, sc, a, mods) -> {
            if (k < 0) return;
            if (a != GLFW_REPEAT) events.add(new Ev(k, a == GLFW_PRESS));
            if (a != GLFW_RELEASE) keys.add(k | ((mods & (GLFW_MOD_CONTROL | GLFW_MOD_SUPER)) != 0 ? 1 << 16 : 0));
        });
        glfwSetCharCallback(w.handle, (h, c) -> typed.appendCodePoint(c));
        glfwSetMouseButtonCallback(w.handle, (h, b, a, mods) -> events.add(new Ev(Action.Code.mouse(b), a == GLFW_PRESS)));
        glfwSetScrollCallback(w.handle, (h, x, y) -> scroll += y);
        glfwSetCursorPosCallback(w.handle, (h, x, y) -> {
            mx = x;
            my = y;
        });
        glfwSetDropCallback(w.handle, (h, n, names) -> {
            for (int i = 0; i < n; i++) try {
                files.add(java.nio.file.Path.of(org.lwjgl.glfw.GLFWDropCallback.getName(names, i)));
            } catch (java.nio.file.InvalidPathException e) {
                System.err.println("Arquivo solto com nome que este sistema não aceita: " + e.getMessage());
            }
        });
        glfwSetWindowFocusCallback(w.handle, (h, on) -> {
            // sem foco nenhuma tecla pode ficar presa
            if (!on) for (int i = 1; i < Action.Code.PAD; i++) events.add(new Ev(i, false));
            fresh = true;
        });
    }

    @Override
    public void poll(Input in) {
        glfwPollEvents();
        for (Ev e : events) in.set(e.code, e.on);
        events.clear();
        in.keys.addAll(keys);
        keys.clear();
        in.files.addAll(files);
        files.clear();
        in.typed.append(typed);
        typed.setLength(0);
        in.scroll = scroll;
        scroll = 0;
        if (!fresh) {
            in.rawDx = mx - lx;
            in.rawDy = my - ly;
        }
        fresh = false;
        lx = mx;
        ly = my;
        double r = win.pixelRatio();
        if (Math.abs(in.rawDx) + Math.abs(in.rawDy) > 0 || !in.usingPad) {
            in.mouseX = mx * r;
            in.mouseY = my * r;
        }
        gamepad(in);
    }

    private void gamepad(Input in) {
        if (pad < 0 && padCheck-- <= 0) {
            padCheck = 60;
            for (int i = GLFW_JOYSTICK_1; i <= GLFW_JOYSTICK_LAST; i++) if (glfwJoystickIsGamepad(i)) {
                pad = i;
                String n = glfwGetGamepadName(i);
                in.padName = n == null ? "Controle" : n;
                break;
            }
        }
        if (pad >= 0 && glfwGetGamepadState(pad, state)) {
            in.padConnected = true;
            for (int i = 0; i <= GLFW_GAMEPAD_BUTTON_LAST; i++) in.setPad(Action.Code.pad(i), state.buttons(i) == GLFW_PRESS);
            for (int i = 0; i < 2; i++) in.setPad(Action.Code.trigger(i), state.axes(GLFW_GAMEPAD_AXIS_LEFT_TRIGGER + i) > -.3f);
            for (int i = 0; i < 4; i++) in.axes[i] = state.axes(i);
        } else if (in.padConnected) {
            // desconectou no meio do jogo: solta tudo
            pad = -1;
            in.padConnected = false;
            in.padLost = true;
            for (int i = Action.Code.PAD; i < Input.CODES; i++) in.set(i, false);
            java.util.Arrays.fill(in.axes, 0);
        }
    }

    @Override
    public void captureMouse(boolean on) {
        glfwSetInputMode(win.handle, GLFW_CURSOR, on ? GLFW_CURSOR_DISABLED : GLFW_CURSOR_NORMAL);
        if (glfwRawMouseMotionSupported()) glfwSetInputMode(win.handle, GLFW_RAW_MOUSE_MOTION, on ? GLFW_TRUE : GLFW_FALSE);
        fresh = true;
    }

    @Override
    public void warp(double x, double y) {
        double r = win.pixelRatio();
        glfwSetCursorPos(win.handle, x / r, y / r);
        mx = lx = x / r;
        my = ly = y / r;
    }

    @Override
    public String clipboard() {
        String s = glfwGetClipboardString(win.handle);
        return s == null ? "" : s;
    }
}
