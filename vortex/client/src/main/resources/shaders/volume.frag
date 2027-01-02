// Meia resolucao: luz espalhada pelo ar entre o olho e a cena, cortada pelo mapa de sombras.
#include quadro.glsl
#include luz.glsl
#include tela.glsl
uniform float sunOn;
in vec2 uv;
out vec4 color;

void main() {
    vec3 p = at(uv);
    float d = length(p), far = min(d, 64.);
    vec3 v = p / d, c = vec3(0.);
    if (sunOn > .01) {
        const int N = 16;
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0., st = far / float(N);
        for (int i = 0; i < N; i++) {
            vec3 q = v * st * (float(i) + j);
            vec4 k = shadowMat * vec4(q, 1.);
            float on = max(abs(k.x), abs(k.y)) > .97 ? 1. : texture(shadowMap, warp(k.xyz) * .5 + .5 - vec3(0., 0., .0004));
            // o ar e mais denso rente ao chao
            s += on * exp(-max(q.y + camMod.y - 62., 0.) * .035);
        }
        float m = dot(v, lightDir), phase = .035 + .3 * pow(max(m, 0.), 7.) + .22 * pow(max(m, 0.), 40.);
        c += sunCol * s * st * phase * (.0022 + min(fog.y, .014) * .55) * sunOn;
    }
    // halo de cada chama: integral fechada de 1/(1+r2) ao longo do raio
    for (int i = 0; i < nl; i++) {
        float b = dot(lp[i].xyz, v), h2 = dot(lp[i].xyz, lp[i].xyz) - b * b, h = sqrt(max(h2, 0.) + .16);
        c += lc[i].rgb * (atan((d - b) / h) - atan(-b / h)) / h * (.0035 + min(fog.y, .02) * .3 + wet * .004) * smoothstep(lp[i].w, 0., sqrt(max(h2, 0.)));
    }
    color = vec4(c, 1.);
}
