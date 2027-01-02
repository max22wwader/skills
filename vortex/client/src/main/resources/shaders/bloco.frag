#include quadro.glsl
#include luz.glsl
#include material.glsl
uniform sampler2DArray tex;
in vec3 vRel;
in vec2 vUv;
in vec4 vLight;
in vec3 vTint;
in float vAo;
flat in int vLayer;
flat in int vNormal;
flat in float vGlow;
in vec3 vCell;
flat in int vEdge;
flat in float vLeaf;
in vec3 vSmooth;
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 gbuf;
const vec3 NORMAL[8] = vec3[](vec3(-1, 0, 0), vec3(1, 0, 0), vec3(0, -1, 0), vec3(0, 1, 0), vec3(0, 0, -1), vec3(0, 0, 1), vec3(0, 1, 0), vec3(0, 1, 0));
uniform int lavaLayer;
// camadas dos tres minerios que emitem luz: lume, rubi e vortexita
uniform vec3 veins;

void main() {
#ifdef DISSOLVE
    // o fim do alcance se desfaz em graos e deixa ver o ceu de verdade atras
    float edge = smoothstep(fog.x * .84, fog.x * .99, length(vRel.xz));
    if (fog.w < .5 && edge > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
#endif
    bool fruit = vNormal == 7;
    vec3 n = fruit ? normalize(vSmooth) : NORMAL[vNormal], v = normalize(vRel), w = vRel + camMod;
    float soft = fruit ? 0. : vNormal == 6 ? 1. : vLeaf * .5, dist = length(vRel);
#ifdef CUT
    if (!gl_FrontFacing && vNormal != 6) n = -n;
#endif
    vec2 u = vUv;
    vec4 t;
    float groove = 1.;
    if (fruit) {
        // casca lisa e encerada: a cor vem do vertice
        t = vec4(1.);
        mRough = .4;
        mFace = n;
        // sombra da propria fruta: a barriga recebe menos ceu
        groove = mix(.42, .84, smoothstep(-.9, .7, n.y));
    } else if (vLayer == lavaLayer) {
        // lava escorre devagar e distorce sozinha
        vec2 q = vNormal == 3 || vNormal == 2 ? w.xz : vec2(w.x + w.z, w.y + time * .6);
        q = q * .5 + vec2(sin(q.y * 1.3 + time * .35), cos(q.x * 1.1 + time * .3)) * .18 + time * .015;
        t = textureLod(tex, vec3(fract(q), vLayer), 0.);
        t.rgb *= .8 + .3 * sin(time * .8 + q.x * 3. + q.y * 2.);
    } else {
#if PBR > 0
        mat3 f = frame(n, vRel, vUv);
#endif
#if PBR > 1 && !defined(CUT)
        if (dist < 18.) {
            vec2 gx = dFdx(vUv), gy = dFdy(vUv);
            float deep;
            u = mix(vUv, carve(vUv, vLayer, f, v, n, gx, gy, deep), smoothstep(18., 12., dist));
            t = textureGrad(tex, vec3(fract(u), vLayer), gx, gy);
            groove = mix(1., .6 + .4 * deep, smoothstep(18., 12., dist));
        } else
#endif
        t = texture(tex, vec3(vUv, vLayer));
#if PBR > 0
        mFace = n;
        n = material(vec3(u, vLayer), n, f, smoothstep(48., 20., dist) * (1. - .6 * soft));
#ifndef CUT
        // quinas vivas: a normal vira aos poucos, como pedra e madeira gastas pelo uso
        if (vEdge != 0) {
            int ax = vNormal >> 1;
            vec3 q = fract(vCell), e = vec3(0.);
            float r = .085;
            for (int i = 0, k = 0; i < 3; i++) {
                if (i == ax) continue;
                if ((vEdge >> k++ & 1) != 0) e[i] -= smoothstep(r, 0., q[i]);
                if ((vEdge >> k++ & 1) != 0) e[i] += smoothstep(1. - r, 1., q[i]);
            }
            float k = smoothstep(26., 12., dist);
            n = normalize(n + e * .85 * k);
            t.rgb *= 1. + .1 * k * max(abs(e.x), max(abs(e.y), abs(e.z)));
        }
#endif
#endif
    }
#ifdef CUT
    if (t.a < .5) discard;
#endif
    vec3 alb = pow(t.rgb * vTint, vec3(2.2)) * groove;
#if PBR > 0
    // manchas largas quebram a repeticao das texturas no terreno
    alb *= .88 + .24 * vnoise(w.xz * .11 + w.y * .07) * (.6 + .4 * vnoise(w.xz * .9));
#endif
    float gloss;
    vec3 face = dot(mFace, mFace) > .1 ? mFace : n;
    alb = damp(alb, face, vLight * (1. - soft), gloss);
    float pool = 0.;
    if (gloss > .01) {
        pool = smoothstep(.45, .7, vnoise(w.xz * .35)) * gloss;
#if PBR > 0
        vec2 g = dist < 24. ? drops(w.xz) * wet * smoothstep(24., 8., dist) * .35 : vec2(0.);
        n = normalize(mix(n, normalize(face + vec3(g.x, 0., g.y)), pool));
        mRough = mix(mRough, .06, pool);
        mMetal *= 1. - pool;
#endif
    }
    vec3 c = lighting(alb, n, vLight, vAo, vRel, soft, vGlow);
#if PBR > 0
    if (fog.w > .5 && face.y > .5) c += alb * sunCol * caustic(w.xz + lightDir.xz * 2.) * vLight.a * vLight.a * .8;
#endif
#ifndef CUT
    if (any(equal(veins, vec3(vLayer))) && dist < 48.) {
        // so a gema brilha: ela e mais viva ou mais clara que a rocha em volta; o clarao percorre o veio devagar
        float hi = max(t.r, max(t.g, t.b)), sat = (hi - min(t.r, min(t.g, t.b))) / max(hi, .01);
        float gem = max(smoothstep(.44, .62, sat), smoothstep(.68, .86, hi)), p = .5 + .5 * sin(time * 1.3 - dot(w, vec3(.9, 1.4, .7)));
        c += alb * gem * (.35 + 1.5 * p * p) * smoothstep(48., 32., dist);
    }
#endif
    float fres = .08 + .6 * pow(1. - max(-dot(v, n), 0.), 4.), seen = pool * fres;
    if (pool > .01) c = mix(c, sky(reflect(v, n)), seen);
#if PBR > 0
    seen = max(seen, pow(1. - mRough, 2.) * (mMetal > .5 ? .5 : .04 + .7 * p5(1. - max(-dot(v, n), 0.))) * (1. - vGlow));
#endif
    gbuf = vec4(n * .5 + .5, seen);
    color = vec4(applyFog(c, vRel), mSun);
}
