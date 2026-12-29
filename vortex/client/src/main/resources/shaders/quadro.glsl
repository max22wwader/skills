// Dados comuns a todos os passes do quadro. Posicoes sao relativas a camera.
uniform mat4 viewProj, invViewProj;
uniform vec3 camMod;
uniform float time, wind;
uniform vec3 sunDir, lightDir, sunCol, ambCol, skyTop, skyHor, glowCol, fogCol;
uniform vec4 fog; // alcance, densidade, exposicao ao ceu, submerso
uniform float braseiro;

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    i = mod(i, 1024.);
    vec2 j = mod(i + 1., 1024.);
    return mix(mix(hash21(i), hash21(vec2(j.x, i.y)), f.x), mix(hash21(vec2(i.x, j.y)), hash21(j), f.x), f.y);
}

vec3 sky(vec3 d) {
    float h = max(d.y, 0.);
    vec3 c = mix(skyHor, skyTop, 1. - exp(-3.6 * h));
    float s = max(dot(d, sunDir), 0.);
    c += glowCol * (pow(s, 6.) * .28 + pow(s, 48.) * .55) * smoothstep(-.25, .1, d.y + .15);
    return c;
}

vec3 haze(vec3 dir) {
    vec3 s = sky(normalize(vec3(dir.x, max(dir.y, .02), dir.z)));
    return mix(s, fogCol, .35) * mix(.04, 1., fog.z);
}

vec3 applyFog(vec3 c, vec3 rel) {
    float d = length(rel);
    if (fog.w > .5) return mix(c, fogCol, 1. - exp(-d * fog.y));
    float e = smoothstep(fog.x * .7, fog.x * .98, length(rel.xz));
    float k = 1. - exp(-pow(d * fog.y, 1.5));
    return mix(c, haze(rel / max(d, .001)), max(e, k));
}
