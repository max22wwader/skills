layout(location = 0) in vec3 aPos;
layout(location = 1) in uint aMat;
uniform mat4 shadowMat;
uniform vec3 origin;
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
