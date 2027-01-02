// Meia resolucao: oclusao do ambiente (a) e luz rebatida pelos vizinhos (rgb).
#include quadro.glsl
#include tela.glsl
uniform sampler2D normals;
in vec2 uv;
out vec4 color;

void main() {
    color = vec4(0., 0., 0., 1.);
    if (texture(sceneDepth, uv).r >= 1.) return;
    vec3 p = at(uv), n = texture(normals, uv).xyz * 2. - 1.;
    float d = length(p);
    if (d > 70. || dot(n, n) < .2) return;
    n = normalize(n);
    p += n * (.02 + d * .002);
    float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), occ = 0.;
    vec3 sum = vec3(0.);
    vec3 t = normalize(abs(n.y) < .9 ? cross(n, vec3(0., 1., 0.)) : vec3(1., 0., 0.)), b = cross(n, t);
    const int N = SAMPLES;
    for (int i = 0; i < N; i++) {
        float k = (float(i) + j) / float(N), a = float(i) * 2.39996 + j * 6.2831, r = sqrt(k), rad = mix(.12, 1.5, fract(float(i) * .618 + j));
        vec3 dir = t * cos(a) * r + b * sin(a) * r + n * sqrt(1. - k);
        vec3 q = p + dir * rad;
        vec4 c = viewProj * vec4(q, 1.);
        if (c.w <= .05) continue;
        vec2 u = c.xy / c.w * .5 + .5;
        if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) continue;
        vec3 h = at(u);
        float dz = length(q) - length(h);
        if (dz > .02 && dz < 1.6) {
            float w = smoothstep(1.6, .4, dz);
            occ += w;
            sum += min(texture(sceneCol, u).rgb, vec3(4.)) * w;
        }
    }
    float far = smoothstep(70., 40., d);
    color = vec4(sum / float(N) * far, 1. - occ / float(N) * far);
}
