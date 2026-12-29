// Relevo, aspereza e metal lidos do vetor de materiais (ver Materials.java).
#if PBR > 0
uniform sampler2DArray mat;

/** Base tangente tirada das derivadas: serve para blocos girados, caixas e bichos. */
mat3 frame(vec3 n, vec3 p, vec2 u) {
    vec3 a = dFdx(p), b = dFdy(p);
    vec2 s = dFdx(u), t = dFdy(u);
    vec3 x = cross(b, n), y = cross(n, a);
    vec3 q = x * s.x + y * t.x, r = x * s.y + y * t.y;
    float k = max(dot(q, q), dot(r, r));
    return k < 1e-20 ? mat3(0.) : mat3(q * inversesqrt(k), r * inversesqrt(k), n);
}

vec3 material(vec3 u, vec3 n, mat3 f, float far) {
    vec4 m = texture(mat, u);
    float b = floor(m.b * 255. + .5);
    mMetal = step(128., b);
    mRough = clamp((b - 128. * mMetal) / 127., .04, 1.);
    vec2 g = (m.rg * 2. - 1.) * far;
    return normalize(f[0] * g.x + f[1] * g.y + n);
}
#endif
#if PBR > 1
/** Desce pelo relevo da textura ate encontrar a superficie. v: do olho para o ponto. */
vec2 carve(vec2 u, int layer, mat3 f, vec3 v, vec3 n, vec2 gx, vec2 gy, out float deep) {
    float c = max(-dot(v, n), .22);
    vec2 st = vec2(dot(v, f[0]), dot(v, f[1])) / max(dot(f[0], f[0]), 1e-6) / c * .055 / 10.;
    float z = 1.;
    for (int i = 0; i < 10; i++) {
        if (textureGrad(mat, vec3(u, layer), gx, gy).a >= z) break;
        u += st;
        z -= .1;
    }
    deep = z;
    return u;
}
#endif
