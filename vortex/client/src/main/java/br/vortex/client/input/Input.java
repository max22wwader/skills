package br.vortex.client.input;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/** Traduz teclas, mouse e controle em acoes. Nao conhece GLFW nem o jogo. */
public final class Input {
    public static final int CODES = 2200;
    private final InputBackend backend;
    /** Atalhos por acao: [0] teclado/mouse, [1] controle. */
    public final Map<Action, int[]> binds = new EnumMap<>(Action.class);
    private final boolean[] down = new boolean[CODES], was = new boolean[CODES], hit = new boolean[CODES];

    // preenchidos pelo backend a cada quadro
    public double mouseX, mouseY, rawDx, rawDy, scroll;
    public final float[] axes = new float[4];
    public boolean padConnected;
    /** Ligado quando o controle cai; o jogo pausa e desliga. */
    public boolean padLost;
    public String padName = "";
    public final StringBuilder typed = new StringBuilder();
    /** Arquivos soltos sobre a janela neste quadro. */
    public final java.util.List<java.nio.file.Path> files = new java.util.ArrayList<>();
    /** Teclas apertadas neste quadro, com repeticao automatica, para campos de texto. */
    public final List<Integer> keys = new ArrayList<>();

    // ajustes
    public double sensitivity = 1, padSensitivity = 1, deadZone = .18;
    public boolean invertX, invertY, padInvertY;
    /** O ultimo dispositivo usado decide quais dicas aparecem. */
    public boolean usingPad;
    private boolean captured;

    public Input(InputBackend b) {
        backend = b;
        reset();
    }

    public void reset() { for (Action a : Action.values()) binds.put(a, new int[]{a.key, a.pad}); }

    /** Chamado pelo backend. */
    public void set(int code, boolean on) {
        if (code <= 0 || code >= CODES) return;
        if (on && !down[code]) hit[code] = true;
        down[code] = on;
        if (on) usingPad = code >= Action.Code.PAD;
    }

    /** Botao de controle solto nao muda o dispositivo ativo. */
    public void setPad(int code, boolean on) { if (on != down[code]) set(code, on); }

    public void update() {
        System.arraycopy(down, 0, was, 0, CODES);
        Arrays.fill(hit, false);
        rawDx = rawDy = scroll = 0;
        typed.setLength(0);
        keys.clear();
        files.clear();
        backend.poll(this);
        if (Math.abs(rawDx) + Math.abs(rawDy) > 0) usingPad = false;
        for (float a : axes) if (Math.abs(a) > .5) usingPad = true;
    }

    public void capture(boolean on) {
        if (on == captured) return;
        captured = on;
        backend.captureMouse(on);
    }

    public boolean captured() { return captured; }
    public void warp(double x, double y) {
        mouseX = x;
        mouseY = y;
        backend.warp(x, y);
    }
    public String clipboard() { return backend.clipboard(); }

    public boolean code(int c) { return c > 0 && c < CODES && down[c]; }
    public boolean codeHit(int c) { return c > 0 && c < CODES && hit[c]; }

    public boolean held(Action a) {
        int[] b = binds.get(a);
        return code(b[0]) || code(b[1]);
    }

    public boolean pressed(Action a) {
        int[] b = binds.get(a);
        return codeHit(b[0]) || codeHit(b[1]);
    }

    public boolean released(Action a) {
        int[] b = binds.get(a);
        return !held(a) && (b[0] > 0 && was[b[0]] || b[1] > 0 && was[b[1]]);
    }

    /** Primeiro codigo apertado neste quadro (remapeamento), ou 0. */
    public int anyHit() {
        for (int i = 1; i < CODES; i++) if (hit[i]) return i;
        return 0;
    }

    /** Consome um aperto para que outra camada nao reaja ao mesmo evento. */
    public void consume(Action a) { for (int c : binds.get(a)) if (c > 0) hit[c] = false; }

    public void consumeAll() {
        Arrays.fill(hit, false);
        keys.clear();
        typed.setLength(0);
    }

    /** Zona morta radial com resposta reescalada: sem salto na borda. */
    public double[] stick(int s) {
        double x = axes[s * 2], y = axes[s * 2 + 1], d = Math.hypot(x, y);
        if (d == 0 || d < deadZone) return new double[]{0, 0};
        double k = Math.min(1, (d - deadZone) / (1 - deadZone)) / d;
        return new double[]{x * k, y * k};
    }

    /** Desejo de movimento {lado, frente} com modulo ate 1. */
    public double[] move() {
        double[] s = stick(0);
        double x = s[0] + (held(Action.DIREITA) ? 1 : 0) - (held(Action.ESQUERDA) ? 1 : 0), y = -s[1] + (held(Action.FRENTE) ? 1 : 0) - (held(Action.TRAS) ? 1 : 0), d = Math.hypot(x, y);
        return d > 1 ? new double[]{x / d, y / d} : new double[]{x, y};
    }

    /** Giro da camera em graus {yaw, pitch} para este quadro. */
    public double[] look(double dt) {
        double k = .13 * sensitivity;
        double yaw = rawDx * k * (invertX ? -1 : 1), pitch = rawDy * k * (invertY ? -1 : 1);
        double[] s = stick(1);
        double q = 190 * padSensitivity * dt;
        yaw += s[0] * Math.abs(s[0]) * q * (invertX ? -1 : 1);
        pitch += s[1] * Math.abs(s[1]) * q * .75 * (padInvertY ? -1 : 1);
        return new double[]{yaw, pitch};
    }

    public String hint(Action a) { return Action.Code.name(binds.get(a)[usingPad ? 1 : 0]); }
}
