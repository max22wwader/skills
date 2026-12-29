// Junta a cena com oclusao, luz rebatida, sombra de contato e reflexo em superficies lisas.
#include quadro.glsl
#include tela.glsl
uniform sampler2D normals, indirect;
uniform vec2 halfPx;
in vec2 uv;
out vec4 color;

void main() {
    vec4 s = texture(sceneCol, uv);
    color = vec4(s.rgb, 1.);
    if (texture(sceneDepth, uv).r >= 1.) return;
    vec3 p = at(uv);
    vec4 g = texture(normals, uv);
    float d = length(p), clear = exp(-pow(d * fog.y, 1.5)) * smoothstep(fog.x, fog.x * .6, d);
    vec3 n = normalize(g.xyz * 2. - 1. + 1e-4);
    // desfoca a oclusao sem atravessar bordas de profundidade
    vec4 q = vec4(0.);
    float sum = 0.;
    for (int y = -1; y <= 1; y++)
        for (int x = -1; x <= 1; x++) {
            vec2 u = uv + vec2(x, y) * halfPx * 1.3;
            float w = exp(-abs(dot(at(u) - p, n)) * 9. / (1. + d * .06)) + .0001;
            q += texture(indirect, u) * w;
            sum += w;
        }
    q /= sum;
    vec3 c = s.rgb;
    float top = max(c.r, max(c.g, c.b)), lit = smoothstep(2.2, 1., top);
    c *= mix(1., pow(q.a, 1.5), .8 * lit * clear);
    c += q.rgb * (c / (top + .15)) * .55 * lit * clear;
    // sombra de contato: o trecho curto que o mapa de sombras nao resolve
    if (s.a > .06 && d < 32. && lightDir.y > .03) {
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), hit = 0.;
        vec3 o = p + n * (.012 + d * .0022);
        for (int i = 0; i < 9; i++) {
            vec4 k = viewProj * vec4(o + lightDir * (float(i) + j) * .038, 1.);
            vec2 u = k.xy / k.w * .5 + .5;
            if (k.w <= .05 || u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) break;
            float dz = length(o + lightDir * (float(i) + j) * .038) - length(at(u));
            if (dz > .012 + d * .002 && dz < .22) {
                hit = 1. - float(i) / 11.;
                break;
            }
        }
        c *= 1. - hit * s.a * .7 * smoothstep(32., 20., d) * clear;
    }
    if (g.a > .03 && d < 50. && fog.w < .5) {
        vec3 r = reflect(p / d, n);
        vec4 m = mirror(p + n * .04, r, .2, 1.22, 18);
        c += (m.rgb - sky(vec3(r.x, abs(r.y), r.z)) * max(fog.z, 0.)) * g.a * m.a * clear * smoothstep(50., 35., d);
    }
    color = vec4(max(c, 0.), 1.);
}
