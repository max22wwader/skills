#include quadro.glsl
#include luz.glsl
uniform int kind;
uniform float amount;
in vec2 vQ;
in vec3 vRel;
flat in float vK;
out vec4 color;
void main() {
    float a = smoothstep(1., .2, length(vQ)) * vK * amount;
    if (a < .01) discard;
    vec3 c = vec3(2.6, .8, .16);
    if (kind == 0) {
#if SHADOW > 0
        c = sunCol * shadow(vRel, vec3(0.)) * (.16 + .9 * pow(max(dot(normalize(vRel), lightDir), 0.), 4.));
#else
        c = sunCol * .12;
#endif
        for (int i = 0; i < nl; i++) {
            float k = max(1. - length(lp[i].xyz - vRel) / lp[i].w, 0.);
            c += lc[i].rgb * k * k * .3;
        }
    }
    color = vec4(c * a, 0.);
}
