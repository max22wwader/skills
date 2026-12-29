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

/** l: luz dos blocos (rgb) e do ceu (a), de 0 a 1. soft: folhagem deixa a luz atravessar. */
vec3 lighting(vec3 alb, vec3 n, vec4 l, float ao, vec3 rel, float soft, float glow) {
    float sk = l.a * l.a;
    float up = n.y * .22 + .78 + n.x * n.x * -.06;
    vec3 c = ambCol * sk * up * ao;
    float nd = dot(n, lightDir);
    float direct = mix(max(nd, 0.), .55 + .45 * abs(nd), soft);
#if SHADOW > 0
    if (direct > 0. && l.a > .02) c += sunCol * direct * shadow(rel, soft > .5 ? vec3(0.) : n) * smoothstep(.0, .35, l.a);
#else
    c += sunCol * direct * smoothstep(.75, 1., l.a);
#endif
    vec3 b = l.rgb;
    c += (b * b * 1.75 + b * .06) * mix(ao, 1., .35) * (1. + .03 * sin(time * 9.) * sin(time * 5.3));
    for (int i = 0; i < nl; i++) {
        vec3 d = lp[i].xyz - rel;
        float q = length(d), a = max(1. - q / lp[i].w, 0.);
        if (a > 0.) c += lc[i].rgb * a * a * (max(dot(n, d / max(q, .001)), 0.) * .8 + .2 + soft * .25) * mix(ao, 1., .4);
    }
    c += vec3(.75, .85, 1.) * flash * sk * up;
    c += vec3(.55, .62, .8) * minLight * ao;
    vec3 o = alb * c;
    float hot = max(alb.r, max(alb.g, alb.b));
    return mix(o, alb * 2.6, glow * smoothstep(.22, .75, hot));
}

vec3 damp(vec3 alb, vec3 n, vec4 l, inout float gloss) {
    float w = wet * smoothstep(.85, 1., l.a) * max(n.y, 0.);
    gloss = w;
    return alb * (1. - .38 * w);
}
