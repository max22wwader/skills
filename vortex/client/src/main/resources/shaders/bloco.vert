layout(location = 0) in vec3 aPos;
layout(location = 1) in uint aMat;
layout(location = 2) in vec4 aLight;
layout(location = 3) in vec4 aTint;
#include quadro.glsl
#ifdef MANY
// navegador: muitas secoes numa chamada so, cada uma com o seu lugar
uniform vec3 places[MANY];
#define origin places[gl_DrawID]
#else
uniform vec3 origin;
#endif
uniform float swayOn;
out vec3 vRel;
out vec2 vUv;
out vec4 vLight;
out vec3 vTint;
out float vAo;
flat out int vLayer;
flat out int vNormal;
flat out float vGlow;
out vec3 vCell;
flat out int vEdge;
flat out float vLeaf;
out vec3 vSmooth;
const float AO[4] = float[](.42, .62, .81, 1.);

void main() {
    int m = int(aMat);
    int wave = m >> 15 & 3;
    vLayer = m & 1023;
    vNormal = m >> 10 & 7;
    vAo = AO[m >> 13 & 3];
    vUv = vec2(m >> 17 & 63, m >> 23 & 63) / 32.;
    vGlow = float(m >> 29 & 1);
    vLight = aLight;
    vTint = aTint.rgb;
    vCell = aPos;
    vEdge = int(aTint.a * 255. + .5) >> 4;
    vLeaf = wave == 2 ? 1. : 0.;
    vSmooth = vec3(0., 1., 0.);
    vec3 p = aPos + origin;
    vec3 w = p + camMod;
    float deep = 0.;
    if (vNormal == 7) {
        // fruta: normal propria em octaedro no lugar do uv; balanca com a folha de onde pende, no teto do bloco
        vec2 e = vUv * 32. / 31. - 1.;
        vSmooth = vec3(e.x, 1. - abs(e.x) - abs(e.y), e.y);
        if (vSmooth.y < 0.) vSmooth.xz = (1. - abs(e.yx)) * vec2(e.x < 0. ? -1. : 1., e.y < 0. ? -1. : 1.);
        vUv = vec2(.5);
        vec3 h = vec3(floor(aPos.x) + .5, floor(aPos.y - .06) + 1., floor(aPos.z) + .5);
        deep = max(h.y - aPos.y, 0.);
        w = h + origin + camMod;
    }
    if (swayOn > .5 && wave != 0) {
        float g = .55 + .45 * sin(w.x * .13 + w.z * .09 + time * .7) * wind;
        if (vNormal == 7) p.xz += vec2(sin(time * 1.7 + w.x * 1.3 + w.z * .7), cos(time * 1.4 + w.z * 1.1)) * deep * (wave == 1 ? .035 : .09) * wind * g;
        if (wave == 1 && vNormal != 7) p.xz += vec2(sin(time * 1.9 + w.x * .8 + w.z * .4), cos(time * 1.6 + w.z * .7 + w.x * .3)) * .075 * wind * g;
        else if (wave == 2) p += vec3(sin(time * 1.5 + w.x * .9 + w.y * .5), sin(time * 1.2 + w.z * .8) * .6, cos(time * 1.7 + w.z * .9 + w.y * .4)) * .038 * wind * g;
        else if (wave == 3) p.y += (sin(w.x * .7 + time * 1.3) + sin(w.z * .9 - time * 1.1) - 1.6) * .028;
    }
    vRel = p;
    gl_Position = viewProj * vec4(p, 1.);
}
