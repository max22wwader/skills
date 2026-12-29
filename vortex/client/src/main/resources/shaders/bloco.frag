#include quadro.glsl
#include luz.glsl
uniform sampler2DArray tex;
in vec3 vRel;
in vec2 vUv;
in vec4 vLight;
in vec3 vTint;
in float vAo;
flat in int vLayer;
flat in int vNormal;
flat in float vGlow;
out vec4 color;
const vec3 NORMAL[7] = vec3[](vec3(-1, 0, 0), vec3(1, 0, 0), vec3(0, -1, 0), vec3(0, 1, 0), vec3(0, 0, -1), vec3(0, 0, 1), vec3(0, 1, 0));
uniform int lavaLayer;

void main() {
#ifdef DISSOLVE
    // o fim do alcance se desfaz em graos e deixa ver o ceu de verdade atras
    float edge = smoothstep(fog.x * .84, fog.x * .99, length(vRel.xz));
    if (fog.w < .5 && edge > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
#endif
    vec4 t;
    if (vLayer == lavaLayer) {
        // lava escorre devagar e distorce sozinha
        vec3 w = vRel + camMod;
        vec2 q = vNormal == 3 || vNormal == 2 ? w.xz : vec2(w.x + w.z, w.y + time * .6);
        q = q * .5 + vec2(sin(q.y * 1.3 + time * .35), cos(q.x * 1.1 + time * .3)) * .18 + time * .015;
        t = textureLod(tex, vec3(fract(q), vLayer), 0.);
        t.rgb *= .8 + .3 * sin(time * .8 + q.x * 3. + q.y * 2.);
    } else t = texture(tex, vec3(vUv, vLayer));
#ifdef CUT
    if (t.a < .5) discard;
#endif
    vec3 n = NORMAL[vNormal];
    float soft = vNormal == 6 ? 1. : 0.;
#ifdef CUT
    if (!gl_FrontFacing && vNormal != 6) n = -n;
#endif
    vec3 alb = pow(t.rgb * vTint, vec3(2.2));
    float gloss;
    alb = damp(alb, n, vLight * (1. - soft), gloss);
    vec3 c = lighting(alb, n, vLight, vAo, vRel, soft, vGlow);
    if (gloss > .01) {
        vec3 v = normalize(vRel), r = reflect(v, n);
        vec2 w = (vRel + camMod).xz;
        float pool = smoothstep(.45, .7, vnoise(w * .35)) * gloss;
        c = mix(c, sky(r), pool * (.08 + .6 * pow(1. - max(-dot(v, n), 0.), 4.)));
    }
    color = vec4(applyFog(c, vRel), 1.);
}
