uniform vec4 lp[16];
uniform vec4 lc[16];
uniform int nl;
uniform float wet, minLight, flash;
#if SHADOW > 0
uniform sampler2DShadow shadowMap;
uniform mat4 shadowMat;
uniform vec2 shadowInfo; // texel no centro em blocos, 1/resolucao

vec3 warp(vec3 p) {
    p.xy /= length(p.xy) * .85 + .15;
    return p;
}

const vec2 DISCO[12] = vec2[](vec2(-.33, -.41), vec2(.52, -.2), vec2(-.05, .55), vec2(.9, .28), vec2(-.79, .3), vec2(.25, -.86), vec2(-.62, -.75), vec2(.55, .78), vec2(-.38, .9), vec2(.97, -.42), vec2(-.98, -.18), vec2(.1, .08));

float shadow(vec3 rel, vec3 n) {
    vec4 c = shadowMat * vec4(rel, 1.);
    float f = length(c.xy) * .85 + .15;
    if (max(abs(c.x), abs(c.y)) > .98) return 1.;
    // afasta pela normal na proporcao do texel deformado: evita listras sem descolar a sombra
    vec3 p = (shadowMat * vec4(rel + n * (.025 + shadowInfo.x * f * f * 9.), 1.)).xyz;
    p = warp(p) * .5 + .5;
    p.z -= .00035;
    float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
    mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
    float s = 0.;
    for (int i = 0; i < SHADOW; i++) s += texture(shadowMap, vec3(p.xy + r * DISCO[i] * shadowInfo.y * 1.9, p.z));
    return mix(s / float(SHADOW), 1., smoothstep(.75, .97, max(abs(c.x), abs(c.y))));
}
#endif

// superficie atual; quem chama lighting() preenche antes
float mRough = 1., mMetal = 0.;
vec3 mFace = vec3(0.); // normal da face, sem o relevo (zero: usa a propria n)
float mSun = 0.;       // saida: parte da cor final que veio direto do sol

float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }

#if PBR > 0
/** Brilho especular de microfacetas (GGX), ja multiplicado por n.l e com teto. */
vec3 shine(vec3 n, vec3 v, vec3 l, vec3 f0) {
    float nl = dot(n, l);
    if (nl <= 0.) return vec3(0.);
    vec3 h = normalize(v + l);
    float a = mRough * mRough, a2 = max(a * a, .0004), nh = max(dot(n, h), 0.), nv = max(dot(n, v), .05), d = nh * nh * (a2 - 1.) + 1., k = a * .5;
    float g = 1. / ((nl * (1. - k) + k) * (nv * (1. - k) + k));
    return (f0 + (1. - f0) * pow(1. - max(dot(v, h), 0.), 5.)) * min(a2 / (d * d) * g * .25 * nl, 9.);
}
#endif

/** l: luz dos blocos (rgb) e do ceu (a), de 0 a 1. soft: folhagem deixa a luz atravessar. */
vec3 lighting(vec3 alb, vec3 n, vec4 l, float ao, vec3 rel, float soft, float glow) {
    float sk = l.a * l.a;
    vec3 face = dot(mFace, mFace) > .1 ? mFace : n;
    float up = n.y * .22 + .78 + n.x * n.x * -.06;
    vec3 c = ambCol * sk * up * ao;
    float nd = dot(n, lightDir);
    float direct = mix(max(nd, 0.) * step(0., dot(face, lightDir) + .001), .55 + .45 * abs(nd), soft), sh = 0.;
#if PBR > 0
    vec3 v = -normalize(rel), f0 = mix(vec3(.04), alb, mMetal), spec = vec3(0.);
    // o chao claro devolve o sol para paredes e tetos; o lado do poente fica mais quente
    c += (sunCol * max(lightDir.y, 0.) * vec3(.075, .066, .05) * (1. - n.y) + glowCol * .09 * max(dot(n, sunDir), 0.)) * sk * ao;
#endif
#if SHADOW > 0
    if ((direct > 0. || soft > 0.) && l.a > .02) sh = shadow(rel, soft > .9 ? vec3(0.) : face) * smoothstep(.0, .35, l.a);
#else
    sh = smoothstep(.75, 1., l.a);
#endif
    vec3 sun = sunCol * direct * sh;
#if PBR > 0
    // contra o sol, folha e capim acendem por dentro
    sun += sunCol * vec3(1.05, 1.1, .5) * soft * sh * pow(max(-dot(v, lightDir), 0.), 5.) * 1.1;
    spec += sunCol * shine(n, v, lightDir, f0) * sh * (1. - soft * .7);
#endif
    c += sun;
    vec3 b = l.rgb;
    vec3 near = (b * b * 1.75 + b * .06) * mix(ao, 1., .35) * (1. + .03 * sin(time * 9.) * sin(time * 5.3));
    c += near;
    for (int i = 0; i < nl; i++) {
        vec3 d = lp[i].xyz - rel;
        float q = length(d), a = max(1. - q / lp[i].w, 0.);
        if (a > 0.) {
            d /= max(q, .001);
            vec3 k = lc[i].rgb * a * a * mix(ao, 1., .4);
            c += k * (max(dot(n, d), 0.) * .8 + .2 + soft * .25);
#if PBR > 0
            spec += k * shine(n, v, d, f0);
#endif
        }
    }
    c += vec3(.75, .85, 1.) * flash * sk * up;
    c += vec3(.55, .62, .8) * minLight * ao;
    vec3 o = alb * c;
#if PBR > 0
    // o ceu inteiro serve de lampada para o reflexo; metal quase nao tem cor difusa
    vec3 fr = f0 + (max(vec3(1. - mRough), f0) - f0) * pow(1. - max(dot(n, v), 0.), 5.), r = reflect(-v, n);
    vec3 env = sky(vec3(r.x, abs(r.y), r.z)) * (r.y < 0. ? .35 : 1.) * sk + near * .7;
    o *= 1. - mMetal * .72;
    o += env * fr * (1. - mRough) * (1. - mRough * .5) * ao + spec;
    mSun = lum(alb * sun * (1. - mMetal * .72) + sunCol * sh * .02) / max(lum(o), .001);
#else
    mSun = lum(alb * sun) / max(lum(o), .001);
#endif
    mSun = clamp(mSun, 0., 1.);
    float hot = max(alb.r, max(alb.g, alb.b));
    float g = glow * smoothstep(.22, .75, hot);
    mSun *= 1. - g;
    return mix(o, alb * 2.6, g);
}

vec3 damp(vec3 alb, vec3 n, vec4 l, inout float gloss) {
    float w = wet * smoothstep(.85, 1., l.a) * max(n.y, 0.);
    gloss = w;
    mRough = mix(mRough, mRough * .55, w);
    return alb * (1. - .38 * w);
}
