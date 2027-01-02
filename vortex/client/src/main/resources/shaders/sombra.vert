layout(location = 0) in vec3 aPos;
layout(location = 1) in uint aMat;
uniform mat4 shadowMat;
#ifdef MANY
// navegador: muitas secoes numa chamada so, cada uma com o seu lugar
uniform vec3 places[MANY];
#define origin places[gl_DrawID]
#else
uniform vec3 origin;
#endif
out vec2 vUv;
flat out int vLayer;
void main() {
    int m = int(aMat);
    vLayer = m & 1023;
    vUv = vec2(m >> 17 & 63, m >> 23 & 63) / 32.;
    vec4 p = shadowMat * vec4(aPos + origin, 1.);
    p.xy /= length(p.xy) * .85 + .15;
    gl_Position = p;
}
