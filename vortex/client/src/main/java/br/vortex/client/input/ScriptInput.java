package br.vortex.client.input;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.function.Consumer;

/** Entrada por roteiro: cada passo mexe no estado de um quadro. Usada nos testes e nas fotos automaticas. */
public final class ScriptInput implements InputBackend {
    private final Deque<Consumer<Input>> steps = new ArrayDeque<>();
    public String clip = "";

    public ScriptInput then(Consumer<Input> s) {
        steps.add(s);
        return this;
    }

    /** Aperta no proximo quadro e solta no seguinte. */
    public ScriptInput tap(int code) { return then(i -> i.set(code, true)).then(i -> i.set(code, false)); }

    public ScriptInput wait(int frames) {
        for (int i = 0; i < frames; i++) then(x -> { });
        return this;
    }

    public ScriptInput click(double x, double y) {
        return then(i -> {
            i.mouseX = x;
            i.mouseY = y;
        }).tap(Action.Code.mouse(0));
    }

    public boolean done() { return steps.isEmpty(); }

    @Override
    public void poll(Input in) {
        Consumer<Input> s = steps.poll();
        if (s != null) s.accept(in);
    }

    @Override
    public void captureMouse(boolean on) {}

    @Override
    public void warp(double x, double y) {}

    @Override
    public String clipboard() { return clip; }
}
