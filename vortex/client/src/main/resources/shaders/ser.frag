#include quadro.glsl
#include luz.glsl
uniform sampler2DArray tex;
in vec3 vRel;
in vec3 vUv;
in vec3 vN;
in vec4 vColor;
in vec4 vLight;
flat in float vGlow;
out vec4 color;
void main() {
    vec4 t = texture(tex, vec3(vUv.xy, floor(vUv.z + .5))) * vColor;
#ifdef BLEND
    if (t.a < .01) discard;
#else
    if (t.a < .5) discard;
#endif
    vec3 alb = pow(t.rgb, vec3(2.2)), n = normalize(vN + vec3(0., 1e-4, 0.));
    vec3 c = vGlow > .9 ? alb * 2.4 : lighting(alb, n, vLight, 1., vRel, vGlow > .3 && vGlow < .6 ? 1. : 0., 0.);
    // brasa: so os pixels claros da textura acendem
    if (vGlow > .6 && vGlow < .9) c += alb * smoothstep(.35, .8, max(t.r, t.g)) * 1.7;
#ifdef HAND
    color = vec4(c, 1.);
#else
    color = vec4(applyFog(c, vRel), t.a);
#endif
}
