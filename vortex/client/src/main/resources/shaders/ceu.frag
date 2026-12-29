#include quadro.glsl
in vec2 uv;
out vec4 color;
uniform vec3 moonDir, moonCol, cloudLit, cloudDark;
uniform float stars, cover, moonPhase;
uniform vec4 discs; // tamanho do sol, brilho do sol, brilho da lua, -

/** fine: peso da oitava mais fina. Ela some de longe sem salto, dando lugar a sua media. */
float fbm(vec2 p, float fine) {
    float s = 0., a = .5;
    for (int i = 0; i < 3; i++) {
        s += vnoise(p) * a;
        p = p * 2.03 + 17.3;
        a *= .5;
    }
    return s + (fine > 0. ? mix(.5, vnoise(p), fine) : .5) * a;
}

float fbm(vec2 p) { return fbm(p, 1.); }

float dens(vec3 p, float y0, float y1, float fine) {
    float h = (p.y - y0) / (y1 - y0);
    float n = fbm(p.xz * .0135 + vec2(time * .011, time * .004), fine) + (vnoise(p.xz * .11 + p.y * .13) - .5) * .13;
    return smoothstep(0., .16, n - (1. - cover) * .78 - pow(abs(h * 2. - .75), 2.) * .13);
}

void main() {
    vec4 q = invViewProj * vec4(uv * 2. - 1., 1., 1.);
    vec3 d = normalize(q.xyz / q.w);
    if (fog.w > .5) {
        color = vec4(fogCol, 1.);
        return;
    }
    vec3 c = sky(d);
    if (braseiro > .5) {
        // teto de fumaca com veios de brasa
        float t = 90. / max(d.y + .12, .03);
        vec2 p = d.xz * t + camMod.xz;
        float a = fbm(p * .02 + time * .006), b = abs(fbm(p * .035 - time * .009) - .47);
        c = mix(c, vec3(.05, .016, .014), smoothstep(.0, .5, d.y) * .8);
        c += vec3(1.4, .3, .05) * smoothstep(.05, .0, b) * smoothstep(.35, .6, a) * smoothstep(.02, .3, d.y) * (.7 + .3 * sin(time * .5 + p.x * .02));
        color = vec4(mix(haze(d), c, smoothstep(-.02, .14, d.y)) * mix(.04, 1., fog.z), 1.);
        return;
    }
    float hor = smoothstep(-.02, .06, d.y);
    if (stars > .01 && d.y > 0.) {
        // estrelas presas ao giro do ceu
        vec3 a = normalize(sunDir), ex = normalize(cross(a, vec3(0., 0., 1.)));
        vec3 r = vec3(dot(d, a), dot(d, ex), d.z);
        vec3 g = r * 95.;
        vec3 cell = floor(g);
        float h = hash21(cell.xy + cell.z * 17.7);
        vec3 f = fract(g) - .5;
        float s = smoothstep(.3, .0, length(f)) * step(.985, h);
        float band = exp(-pow(dot(r, normalize(vec3(.35, .5, .8))) * 3.2, 2.));
        c += (s * (1. + band) * (.6 + .4 * sin(time * 2. + h * 900.)) * mix(vec3(.7, .85, 1.), vec3(1., .85, .7), fract(h * 57.)) * 1.5
            + band * vec3(.05, .055, .085) * (fbm(r.xy * 9. + r.z * 5.) * 1.6)) * stars * hor;
    }
    float sd = dot(d, sunDir);
    c += glowCol * discs.y * (smoothstep(discs.x, discs.x + .0006, sd) * 9.) * hor;
    float md = dot(d, moonDir);
    if (md > .9985 && discs.z > .01) {
        vec3 u = normalize(cross(moonDir, vec3(0., 0., 1.))), v = cross(u, moonDir);
        vec2 m = vec2(dot(d, u), dot(d, v)) / .052;
        float r = length(m), disc = smoothstep(1., .94, r), ph = smoothstep(-.1, .1, m.x - (moonPhase * 2. - 1.) * sqrt(max(1. - m.y * m.y, 0.)));
        c += moonCol * disc * discs.z * mix(.04, 1., ph) * (.72 + .4 * vnoise(m * 3. + 9.)) * hor;
    }
    c += moonCol * pow(max(md, 0.), 220.) * .16 * discs.z;
#if CLOUDS > 0
    if (d.y > .015 && camMod.y < 256.) {
        float y0 = 264., y1 = 296.;
#if CLOUDS > 1
        float t0 = (y0 - camMod.y) / d.y, t1 = min((y1 - camMod.y) / d.y, t0 + 170.);
        float far = smoothstep(2300., 700., t0);
        if (far > 0.) {
            const int N = 10;
            float dt = (t1 - t0) / float(N), tr = 1., fine = smoothstep(1300., 700., t0);
            float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
            vec3 acc = vec3(0.);
            for (int i = 0; i < N && tr > .03; i++) {
                vec3 p = d * (t0 + dt * (float(i) + j)) + camMod;
                float k = dens(p, y0, y1, fine);
                if (k < .01) continue;
                float s = dens(p + lightDir * 11., y0, y1, 0.), h = (p.y - y0) / (y1 - y0);
                vec3 l = mix(cloudDark, cloudLit, exp(-s * 1.7) * .75 + h * .25) + glowCol * pow(max(sd, 0.), 10.) * .5 * (1. - k * .6);
                float a = 1. - exp(-k * dt * .085);
                acc += l * a * tr;
                tr *= 1. - a;
            }
            c = mix(c, acc + c * tr, far * hor);
        }
#else
        vec3 p = d * ((y0 - camMod.y) / d.y) + camMod;
        float k = dens(vec3(p.x, y0 + 11., p.z), y0, y1, 1.), far = smoothstep(1800., 600., length(p - camMod));
        c = mix(c, mix(cloudLit, cloudDark, dens(p + lightDir * 14. + vec3(0., 8., 0.), y0, y1, 0.) * .6), k * far * .9);
#endif
    }
#endif
    c = mix(haze(d), c, smoothstep(-.02, .12, d.y) );
    color = vec4(c * mix(.04, 1., max(fog.z, mix(fog.z, smoothstep(.2, .6, d.y) * .5, clamp(1. + fog.z * 24., 0., 1.)))), 0.);
}
