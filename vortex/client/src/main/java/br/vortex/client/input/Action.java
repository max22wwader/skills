package br.vortex.client.input;

import static org.lwjgl.glfw.GLFW.*;

/** Acoes do jogo com atalhos padrao de teclado/mouse e de controle. */
public enum Action {
    FRENTE("Andar para frente", GLFW_KEY_W, 0),
    TRAS("Andar para trás", GLFW_KEY_S, 0),
    ESQUERDA("Andar para a esquerda", GLFW_KEY_A, 0),
    DIREITA("Andar para a direita", GLFW_KEY_D, 0),
    PULAR("Pular / subir", GLFW_KEY_SPACE, Code.pad(GLFW_GAMEPAD_BUTTON_A)),
    AGACHAR("Agachar / descer", GLFW_KEY_LEFT_SHIFT, Code.pad(GLFW_GAMEPAD_BUTTON_RIGHT_THUMB)),
    CORRER("Correr", GLFW_KEY_LEFT_CONTROL, Code.pad(GLFW_GAMEPAD_BUTTON_LEFT_THUMB)),
    ATACAR("Atacar / minerar", Code.mouse(0), Code.trigger(1)),
    USAR("Usar / construir", Code.mouse(1), Code.trigger(0)),
    COPIAR("Escolher bloco mirado", Code.mouse(2), Code.pad(GLFW_GAMEPAD_BUTTON_DPAD_UP)),
    INVENTARIO("Inventário", GLFW_KEY_E, Code.pad(GLFW_GAMEPAD_BUTTON_Y)),
    HABILIDADES("Habilidades e missões", GLFW_KEY_K, Code.pad(GLFW_GAMEPAD_BUTTON_DPAD_LEFT)),
    MAPA("Mapa", GLFW_KEY_M, 0),
    SOLTAR("Soltar item", GLFW_KEY_Q, Code.pad(GLFW_GAMEPAD_BUTTON_DPAD_DOWN)),
    TROCAR_MAO("Trocar de mão", GLFW_KEY_F, Code.pad(GLFW_GAMEPAD_BUTTON_X)),
    ANTERIOR("Item anterior", 0, Code.pad(GLFW_GAMEPAD_BUTTON_LEFT_BUMPER)),
    PROXIMO("Próximo item", 0, Code.pad(GLFW_GAMEPAD_BUTTON_RIGHT_BUMPER)),
    CHAT("Conversar", GLFW_KEY_T, Code.pad(GLFW_GAMEPAD_BUTTON_DPAD_RIGHT)),
    COMANDO("Comando", GLFW_KEY_SLASH, 0),
    JOGADORES("Lista de jogadores", GLFW_KEY_TAB, Code.pad(GLFW_GAMEPAD_BUTTON_BACK)),
    CAMERA("Trocar câmera", GLFW_KEY_F5, 0),
    PAUSA("Pausar", GLFW_KEY_ESCAPE, Code.pad(GLFW_GAMEPAD_BUTTON_START)),
    ESCONDER("Esconder interface", GLFW_KEY_F1, 0),
    FOTO("Tirar foto", GLFW_KEY_F2, 0),
    DEPURACAO("Dados técnicos", GLFW_KEY_F3, 0),
    TELA_CHEIA("Tela cheia", GLFW_KEY_F11, 0),
    SLOT1("Espaço 1", GLFW_KEY_1, 0), SLOT2("Espaço 2", GLFW_KEY_2, 0), SLOT3("Espaço 3", GLFW_KEY_3, 0), SLOT4("Espaço 4", GLFW_KEY_4, 0), SLOT5("Espaço 5", GLFW_KEY_5, 0),
    SLOT6("Espaço 6", GLFW_KEY_6, 0), SLOT7("Espaço 7", GLFW_KEY_7, 0), SLOT8("Espaço 8", GLFW_KEY_8, 0), SLOT9("Espaço 9", GLFW_KEY_9, 0);

    public final String nome;
    /** Codigos padrao: teclado ou mouse, e controle. 0 = sem atalho. */
    public final int key, pad;

    Action(String nome, int key, int pad) {
        this.nome = nome;
        this.key = key;
        this.pad = pad;
    }

    /** Um unico espaco de codigos para tecla, mouse e controle. */
    public static final class Code {
        private Code() {}

        public static final int MOUSE = 1000, PAD = 2000, TRIGGER = 2100;

        public static int mouse(int b) { return MOUSE + b; }
        public static int pad(int b) { return PAD + b; }
        /** 0 gatilho esquerdo, 1 direito. */
        public static int trigger(int t) { return TRIGGER + t; }

        private static final String[] PADS = {"A", "B", "X", "Y", "LB", "RB", "Voltar", "Iniciar", "Guia", "L3", "R3", "Cima", "Direita", "Baixo", "Esquerda"};

        public static String name(int c) {
            if (c == 0) return "—";
            if (c >= TRIGGER) return c == TRIGGER ? "LT" : "RT";
            if (c >= PAD) return c - PAD < PADS.length ? PADS[c - PAD] : "Botão " + (c - PAD);
            if (c >= MOUSE) return switch (c - MOUSE) {
                case 0 -> "Mouse esq.";
                case 1 -> "Mouse dir.";
                case 2 -> "Mouse meio";
                default -> "Mouse " + (c - MOUSE + 1);
            };
            return switch (c) {
                case GLFW_KEY_SPACE -> "Espaço";
                case GLFW_KEY_LEFT_SHIFT -> "Shift esq.";
                case GLFW_KEY_RIGHT_SHIFT -> "Shift dir.";
                case GLFW_KEY_LEFT_CONTROL -> "Ctrl esq.";
                case GLFW_KEY_RIGHT_CONTROL -> "Ctrl dir.";
                case GLFW_KEY_LEFT_ALT -> "Alt esq.";
                case GLFW_KEY_RIGHT_ALT -> "Alt dir.";
                case GLFW_KEY_ESCAPE -> "Esc";
                case GLFW_KEY_TAB -> "Tab";
                case GLFW_KEY_ENTER -> "Enter";
                case GLFW_KEY_BACKSPACE -> "Backspace";
                case GLFW_KEY_UP -> "Seta cima";
                case GLFW_KEY_DOWN -> "Seta baixo";
                case GLFW_KEY_LEFT -> "Seta esq.";
                case GLFW_KEY_RIGHT -> "Seta dir.";
                default -> c >= GLFW_KEY_F1 && c <= GLFW_KEY_F25 ? "F" + (c - GLFW_KEY_F1 + 1) : c > 32 && c < 97 ? String.valueOf((char) c) : "Tecla " + c;
            };
        }
    }
}
