in vec2 uv;
out vec4 color;
uniform sampler2D scene, bloom, depth;
uniform float exposure, bloomK, raysK, time, hurt, under, portal, heat, sepia, aspect;
uniform vec2 sunUv;
uniform vec3 raysCol;

vec3 tone(vec3 x) {
    // curva filmica com saturacao preservada
    vec3 a = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
    return a;
}

void main() {
    vec2 u = uv;
    if (under > .01) u += vec2(sin(uv.y * 14. + time * 2.), cos(uv.x * 12. + time * 1.7)) * .0032 * under;
    if (heat > .01) u += vec2(sin(uv.y * 40. + time * 5.), 0.) * .0012 * heat;
    if (portal > .01) {
        vec2 d = uv - .5;
        float r = length(d), a = portal * (1. - smoothstep(0., .8, r)) * 3.;
        u = .5 + mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
    }
    vec3 c = texture(scene, u).rgb;
#ifdef BLOOM
    c += texture(bloom, u).rgb * bloomK;
#endif
#ifdef RAYS
    if (raysK > .01) {
        vec2 st = (sunUv - uv) / 24.;
        float s = 0., k = 1., j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.067, .0058))));
        vec2 p = uv + st * j;
        for (int i = 0; i < 24; i++) {
            s += step(.99999, texture(depth, clamp(p, 0., 1.)).r) * k;
            k *= .95;
            p += st;
        }
        vec2 q = (uv - sunUv) * vec2(aspect, 1.);
        s /= 14.; // ao quadrado: so onde o sol passa de fato, sem lavar a tela toda
        c += raysCol * s * s * raysK * .3 * exp(-dot(q, q) * 2.6);
    }
#endif
    c = tone(c * exposure);
    c = pow(c, vec3(1. / 2.2));
    float l = dot(c, vec3(.299, .587, .114));
    c = mix(vec3(l), c, .98 - sepia);
    float v = length((uv - .5) * vec2(1., .85));
    c *= 1. - smoothstep(.45, .95, v) * .38;
    c = mix(c, vec3(.55, .03, .02), hurt * smoothstep(.2, .75, v));
    c = mix(c, vec3(.5, .3, .95), portal * .45);
    c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.067, .0058)))) - .5) / 255.;
    color = vec4(c, 1.);
}
