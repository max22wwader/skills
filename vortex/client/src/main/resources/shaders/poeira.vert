// Particulas inventadas na GPU: cada indice e um grao que vagueia numa caixa em volta da camera.
#include quadro.glsl
uniform vec3 axisX, axisY;
uniform int kind; // 0 polen e poeira, 1 fagulhas
out vec2 vQ;
out vec3 vRel;
flat out float vK;
const vec2 Q[6] = vec2[](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(1, 1), vec2(-1, 1), vec2(-1, -1));

float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

void main() {
    float id = float(gl_VertexID / 6);
    vQ = Q[gl_VertexID % 6];
    vec3 box = vec3(32., 16., 32.), h = vec3(h1(id), h1(id + 71.3), h1(id + 153.7));
    vec3 p = h * box + vec3(sin(time * .23 + h.y * 40.), 0., cos(time * .19 + h.x * 40.)) * 1.4;
    p.y += kind == 1 ? time * (.5 + h.x * .9) : sin(time * .31 + h.z * 40.) * .8 - time * .06;
    p.x += time * .22 * wind;
    p = mod(p - camMod, box) - box * .5;
    float d = length(p);
    vK = smoothstep(15., 9., d) * smoothstep(.5, 1.6, d) * (kind == 1 ? .5 + .5 * sin(time * 6. + id) : .55 + .45 * sin(time * 1.7 + id));
    float s = (kind == 1 ? .012 : .0085) * (.6 + h.z) * (1. + d * .05);
    vRel = p;
    gl_Position = viewProj * vec4(p + (axisX * vQ.x + axisY * vQ.y) * s, 1.);
}
