// Leitura da cena ja desenhada e reflexo marchando na propria tela.
uniform sampler2D sceneCol, sceneDepth;

vec3 at(vec2 uv) {
    vec4 q = invViewProj * vec4(vec3(uv, texture(sceneDepth, uv).r) * 2. - 1., 1.);
    return q.xyz / q.w;
}

/** Cor refletida (rgb) e confianca (a). Primeiro passo st, que cresce por grow; refino no fim. */
vec4 mirror(vec3 p, vec3 r, float st, float grow, int n) {
    for (int i = 0; i < n; i++) {
        p += r * st;
        st *= grow;
        vec4 c = viewProj * vec4(p, 1.);
        if (c.w <= 0.) break;
        vec2 u = c.xy / c.w * .5 + .5;
        if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) break;
        float dz = length(p) - length(at(u));
        if (dz > 0. && dz < st * 2.2 + .4) {
            vec3 a = p - r * st, b = p;
            for (int k = 0; k < 4; k++) {
                vec3 m = (a + b) * .5;
                c = viewProj * vec4(m, 1.);
                u = c.xy / c.w * .5 + .5;
                if (length(m) > length(at(u))) b = m;
                else a = m;
            }
            if (texture(sceneDepth, u).r >= 1.) break;
            return vec4(texture(sceneCol, u).rgb, smoothstep(0., .1, min(min(u.x, 1. - u.x), min(u.y, 1. - u.y))));
        }
    }
    return vec4(0.);
}
