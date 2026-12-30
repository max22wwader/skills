in vec2 uv;
out vec4 color;
uniform sampler2D scene, bloom, depth;
uniform float exposure, bloomK, raysK, time, hurt, under, portal, heat, sepia, aspect;
uniform vec2 sunUv;
uniform vec3 raysCol;
uniform sampler2D beams;
uniform vec2 beamPx;
uniform mat4 inv, prev;
uniform vec3 moved;
uniform float shutter;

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
#ifdef BLUR
    // onde este ponto do mundo estava no quadro anterior
    float z = texture(depth, u).r;
    if (z > .011 && shutter > .01) {
        vec4 q = inv * vec4(vec3(u, z) * 2. - 1., 1.);
        vec4 o = prev * vec4(q.xyz / q.w + moved, 1.);
        vec2 vel = o.w > .05 ? (u - (o.xy / o.w * .5 + .5)) * shutter : vec2(0.);
        float m = length(vel * vec2(aspect, 1.));
        if (m > .0035) {
            // entra aos poucos: sem isto o borrao surgiria de um quadro para o outro
            vel *= min(1., .035 / m) * smoothstep(.0035, .006, m);
            float k = 1., j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.067, .0058)))) - .5;
            for (int i = 0; i < 8; i++) {
                vec2 p = clamp(u + vel * ((float(i) + .5 + j) / 8. - .5), 0., 1.);
                if (texture(depth, p).r < .011) continue;
                c += texture(scene, p).rgb;
                k += 1.;
            }
            c /= k;
        }
    }
#endif
#ifdef VOLUME
    c += (texture(beams, u + beamPx * vec2(1., .5)).rgb + texture(beams, u + beamPx * vec2(-.5, 1.)).rgb + texture(beams, u - beamPx * vec2(1., .5)).rgb + texture(beams, u - beamPx * vec2(-.5, 1.)).rgb) * .25;
#endif
#ifdef BLOOM
    c += texture(bloom, u).rgb * bloomK;
#endif
#ifdef RAYS
    vec2 q = (uv - sunUv) * vec2(aspect, 1.);
    // longe do sol o peso cai abaixo de 0,4%: nada a somar
    if (raysK > .01 && dot(q, q) < 2.2) {
        vec2 st = (sunUv - uv) / 24.;
        float s = 0., k = 1., j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.067, .0058))));
        vec2 p = uv + st * j;
        for (int i = 0; i < 24; i++) {
            s += step(.99999, texture(depth, clamp(p, 0., 1.)).r) * k;
            k *= .95;
            p += st;
        }
        s /= 14.; // ao quadrado: so onde o sol passa de fato, sem lavar a tela toda
        c += raysCol * s * s * raysK * .3 * exp(-dot(q, q) * 2.6);
    }
#endif
    c *= exposure;
    // ombro suave: chao claro ao meio-dia guarda textura e cor em vez de estourar
    float hi = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(hi), c, 1. - .22 * smoothstep(.4, 1.6, hi)) / (1. + .55 * max(hi - .28, 0.));
    c = tone(c);
    c = pow(c, vec3(1. / 2.2));
    float l = dot(c, vec3(.299, .587, .114));
    c = mix(vec3(l), c, 1.05 - sepia) * (1. - .38 * sepia);
    // sombras levemente frias, luzes quentes e um pouco mais de contraste no meio
    c = mix(c, c * c * (3. - 2. * c), .16);
    c *= mix(vec3(.965, .995, 1.04), vec3(1.03, 1.005, .96), smoothstep(.1, .8, l));
    float v = length((uv - .5) * vec2(1., .85));
    c *= 1. - smoothstep(.45, .95, v) * .38;
    c = mix(c, vec3(.55, .03, .02), hurt * smoothstep(.2, .75, v));
    c = mix(c, vec3(.5, .3, .95), portal * .45);
    c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.067, .0058)))) - .5) / 255.;
    color = vec4(c, 1.);
}
