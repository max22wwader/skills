#include quadro.glsl
#include luz.glsl
uniform sampler2DArray tex;
uniform sampler2D sceneCol, sceneDepth;
uniform vec2 screen;
in vec3 vRel;
in vec2 vUv;
in vec4 vLight;
in vec3 vTint;
in float vAo;
flat in int vLayer;
flat in int vNormal;
flat in float vGlow;
out vec4 color;

vec3 at(vec2 uv) {
    vec4 q = invViewProj * vec4(vec3(uv, texture(sceneDepth, uv).r) * 2. - 1., 1.);
    return q.xyz / q.w;
}

vec2 slope(vec2 p) {
    vec2 g = vec2(0.);
    g += vec2(.7, 0.) * cos(p.x * .7 + time * 1.3) * .03 + vec2(0., .9) * cos(p.y * .9 - time * 1.1) * .03;
    float e = .12;
    for (int i = 0; i < 2; i++) {
        vec2 q = p * (i == 0 ? 1.1 : 2.7) + (i == 0 ? vec2(time * .5, time * .3) : vec2(-time * .45, time * .6));
        float a = vnoise(q);
        g += vec2(vnoise(q + vec2(e, 0.)) - a, vnoise(q + vec2(0., e)) - a) / e * (i == 0 ? .11 : .055);
    }
    return g * mix(.8, 1.7, clamp(wind - .8, 0., 1.));
}

void main() {
    vec3 v = normalize(vRel), w = vRel + camMod;
    if (vGlow > .5) {
        // redemoinho do portal: espiral em volta do centro do anel, em coordenadas do mundo
        float a = vnoise(w.xz * 2. + time * .6), b = vnoise(w.zx * 4. - time * .9);
        float s = sin((w.x + w.z) * 2.4 + a * 5. + time * 3.) * .5 + .5;
        vec3 c = mix(vec3(.12, .03, .5), vec3(.75, .4, 2.2), s * b) + vec3(1.6, 1.2, 2.4) * pow(b, 6.) * 2.;
        color = vec4(applyFog(c, vRel), .86);
        return;
    }
    vec3 n = vec3(0., 1., 0.);
    if (vNormal == 3) {
        vec2 g = slope(w.xz) * smoothstep(90., 12., length(vRel)) ;
        n = normalize(vec3(-g.x, 1., -g.y));
    } else if (vNormal < 2) n = vec3(vNormal == 0 ? -1. : 1., 0., 0.);
    else if (vNormal > 3) n = vec3(0., 0., vNormal == 4 ? -1. : 1.);
    else n = vec3(0., -1., 0.);
    bool below = dot(n, v) > 0.;
    if (below) n = -n;
    vec3 tint = pow(vTint, vec3(2.2));
    float sk = vLight.a * vLight.a;
#if SHADOW > 0
    float sh = shadow(vRel, vec3(0., 1., 0.));
#else
    float sh = smoothstep(.75, 1., vLight.a);
#endif
    vec3 lit = ambCol * sk + sunCol * sh * .55 * max(lightDir.y, 0.) + vLight.rgb * vLight.rgb * 1.2 + minLight;
    float fres = .025 + .975 * pow(1. - max(-dot(v, n), 0.), 5.);
    vec3 r = reflect(v, n);
    if (r.y < 0. && vNormal == 3) r.y = -r.y;
    vec3 refl = sky(r) * mix(.12, 1., sk) * mix(.04, 1., fog.z);
#if WATER > 1
    vec2 uv = gl_FragCoord.xy / screen;
    // reflexo na propria tela: marcha com passo crescente e refino
    if (!below && vNormal == 3) {
        float st = .35;
        vec3 p = vRel;
        for (int i = 0; i < 22; i++) {
            p += r * st;
            st *= 1.22;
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
                float ed = smoothstep(0., .1, min(min(u.x, 1. - u.x), min(u.y, 1. - u.y)));
                if (texture(sceneDepth, u).r < 1.) refl = mix(refl, texture(sceneCol, u).rgb, ed);
                break;
            }
        }
    }
    vec2 bend = n.xz * .08 / (1. + length(vRel) * .03);
    vec2 ru = clamp(uv + (vNormal == 3 ? bend : vec2(0.)), .001, .999);
    vec3 hit = at(ru);
    if (length(hit) < length(vRel)) {
        ru = uv;
        hit = at(uv);
    }
    float path = below ? 0. : max(length(hit) - length(vRel), 0.);
    vec3 tr = exp(-path * (vec3(.52, .2, .15) * (1.15 - tint) * 1.7 + .07));
    vec3 body = tint * lit * .5;
    vec3 c = mix(body, texture(sceneCol, ru).rgb * mix(vec3(1.), tint * 1.4 + .3, .35), tr);
    // espuma onde a agua encosta na margem
    if (vNormal == 3 && !below) {
        float shore = smoothstep(.55, .0, path * max(-v.y, .15)) * smoothstep(.42, .75, vnoise(w.xz * 3.1 + vec2(time * .35, -time * .25)));
        c = mix(c, lit * .85, shore * .55);
    }
    if (below) c = mix(texture(sceneCol, clamp(uv + bend * 2., .001, .999)).rgb, tint * lit * .4, clamp(1.2 - abs(dot(v, n)) * 1.6, 0., .8));
    c = mix(c, refl, below ? 0. : fres);
    float alpha = 1.;
#else
    vec3 c = mix(tint * lit * .75, refl, below ? 0. : fres);
    float alpha = below ? .5 : mix(.68, 1., fres);
#endif
#if WATER > 0
    c += sunCol * sh * pow(max(dot(reflect(v, n), lightDir), 0.), 260.) * 3.5 * float(!below);
#endif
    for (int i = 0; i < nl; i++) {
        vec3 d = lp[i].xyz - vRel;
        float a = max(1. - length(d) / lp[i].w, 0.);
        c += lc[i].rgb * a * a * (tint * .25 + pow(max(dot(reflect(v, n), normalize(d)), 0.), 60.) * 1.5);
    }
    color = vec4(applyFog(c, vRel), alpha);
}
