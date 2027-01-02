layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aUv;
layout(location = 2) in vec4 aNormal;
layout(location = 3) in vec4 aColor;
layout(location = 4) in vec4 aLight;
#include quadro.glsl
uniform mat4 model;
out vec3 vRel;
out vec3 vUv;
out vec3 vN;
out vec4 vColor;
out vec4 vLight;
flat out float vGlow;
void main() {
    vRel = aPos;
    vUv = aUv;
    vN = aNormal.xyz;
    vGlow = aNormal.w;
    vColor = aColor;
    vLight = aLight;
    gl_Position = viewProj * vec4(aPos, 1.);
#ifdef HAND
    gl_Position = model * vec4(aPos, 1.);
#endif
}
