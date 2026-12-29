layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aUv;
uniform mat4 shadowMat;
out vec2 vUv;
flat out int vLayer;
void main() {
    vUv = aUv.xy;
    vLayer = int(aUv.z + .5);
    vec4 p = shadowMat * vec4(aPos, 1.);
    p.xy /= length(p.xy) * .85 + .15;
    gl_Position = p;
}
