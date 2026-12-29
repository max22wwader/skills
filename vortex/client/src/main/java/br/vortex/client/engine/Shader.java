package br.vortex.client.engine;

import static org.lwjgl.opengl.GL33C.*;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/** Programa GLSL carregado dos recursos, com #include e definicoes por qualidade. */
public final class Shader {
    private final int id;
    private final String name;
    private final Map<String, Integer> loc = new HashMap<>();

    public Shader(String name, String... defines) {
        this(name, name, defines);
    }

    public Shader(String vert, String frag, String... defines) {
        name = vert + "/" + frag;
        id = glCreateProgram();
        int v = compile(GL_VERTEX_SHADER, vert + ".vert", defines), f = compile(GL_FRAGMENT_SHADER, frag + ".frag", defines);
        glAttachShader(id, v);
        glAttachShader(id, f);
        glLinkProgram(id);
        if (glGetProgrami(id, GL_LINK_STATUS) == 0) throw new IllegalStateException("shader " + name + ": " + glGetProgramInfoLog(id));
        glDeleteShader(v);
        glDeleteShader(f);
    }

    private static String source(String file) {
        try (InputStream in = Shader.class.getResourceAsStream("/shaders/" + file)) {
            if (in == null) throw new IllegalStateException("shader ausente: " + file);
            StringBuilder b = new StringBuilder();
            for (String l : new String(in.readAllBytes(), StandardCharsets.UTF_8).split("\n")) {
                if (l.startsWith("#include ")) b.append(source(l.substring(9).trim()));
                else b.append(l).append('\n');
            }
            return b.toString();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static int compile(int type, String file, String[] defines) {
        StringBuilder s = new StringBuilder("#version 330 core\n");
        for (String d : defines) s.append("#define ").append(d).append('\n');
        int id = glCreateShader(type);
        glShaderSource(id, s.append(source(file)));
        glCompileShader(id);
        if (glGetShaderi(id, GL_COMPILE_STATUS) == 0) throw new IllegalStateException("shader " + file + ": " + glGetShaderInfoLog(id));
        return id;
    }

    public Shader use() {
        glUseProgram(id);
        return this;
    }

    private int at(String n) { return loc.computeIfAbsent(n, k -> glGetUniformLocation(id, k)); }

    public Shader set(String n, int v) { glUniform1i(at(n), v); return this; }
    public Shader set(String n, double v) { glUniform1f(at(n), (float) v); return this; }
    public Shader set(String n, double x, double y) { glUniform2f(at(n), (float) x, (float) y); return this; }
    public Shader set(String n, double x, double y, double z) { glUniform3f(at(n), (float) x, (float) y, (float) z); return this; }
    public Shader set(String n, double x, double y, double z, double w) { glUniform4f(at(n), (float) x, (float) y, (float) z, (float) w); return this; }
    public Shader set(String n, float[] v3) { return set(n, v3[0], v3[1], v3[2]); }
    public Shader set(String n, Mat4 m) { glUniformMatrix4fv(at(n), false, m.m); return this; }
    public Shader vec4s(String n, float[] v) { if (v.length > 0) glUniform4fv(at(n), v); return this; }

    public void delete() { glDeleteProgram(id); }
}
