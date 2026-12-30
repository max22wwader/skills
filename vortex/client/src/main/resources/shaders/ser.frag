#include quadro.glsl
#include luz.glsl
#include material.glsl
#ifdef DOLL
#include tom.glsl
#endif
uniform sampler2DArray tex;
in vec3 vRel;
in vec3 vUv;
in vec3 vN;
in vec4 vColor;
in vec4 vLight;
flat in float vGlow;
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 gbuf;
void main() {
    vec4 t = texture(tex, vec3(vUv.xy, floor(vUv.z + .5))) * vColor;
#ifdef BLEND
    if (t.a < .01) discard;
#else
    if (t.a < .5) discard;
#endif
    vec3 alb = pow(t.rgb, vec3(2.2)), n = normalize(vN + vec3(0., 1e-4, 0.));
    float seen = 0.;
#if PBR > 0 && !defined(BLEND)
    mFace = n;
    n = material(vec3(vUv.xy, floor(vUv.z + .5)), n, frame(n, vRel, vUv.xy), smoothstep(30., 12., length(vRel)));
    seen = pow(1. - mRough, 2.) * (mMetal > .5 ? .5 : .05) * step(vGlow, .3);
#endif
#ifdef HAND
    // de perto, o miolo claro da chama brilha mais que a borda colorida, senao o desenho vira uma mancha
    float lit = mix(1.05, 2.5, smoothstep(.12, .8, alb.g));
#else
    const float lit = 2.4;
#endif
    vec3 c = vGlow > .9 ? alb * lit : lighting(alb, n, vLight, 1., vRel, vGlow > .3 && vGlow < .6 ? 1. : 0., 0.);
#if PBR > 0 && !defined(BLEND)
    // luz de contorno: destaca bicho e gente do fundo
    if (vGlow < .9) c += (ambCol * vLight.a * vLight.a + vLight.rgb * vLight.rgb * .6) * alb * pow(1. - max(-dot(n, normalize(vRel)), 0.), 3.) * .9;
#endif
    // brasa: so os pixels claros da textura acendem
    if (vGlow > .6 && vGlow < .9) c += alb * smoothstep(.35, .8, max(t.r, t.g)) * 1.7;
    gbuf = vec4(n * .5 + .5, seen);
#ifdef DOLL
    color = vec4(develop(c, 0.), 1.);
#elif defined(HAND)
    color = vec4(c, 1.);
#else
#ifdef BLEND
    color = vec4(applyFog(c, vRel), t.a);
#else
    color = vec4(applyFog(c, vRel), vGlow > .9 ? 0. : mSun);
#endif
#endif
}
