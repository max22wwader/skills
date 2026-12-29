in vec2 uv;
out vec4 color;
uniform sampler2D src;
uniform vec2 px;
float lum(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
void main() {
    vec3 m = texture(src, uv).rgb;
    float M = lum(m), a = lum(texture(src, uv + px * vec2(-1, -1)).rgb), b = lum(texture(src, uv + px * vec2(1, -1)).rgb), c = lum(texture(src, uv + px * vec2(-1, 1)).rgb), d = lum(texture(src, uv + px * vec2(1, 1)).rgb);
    float lo = min(M, min(min(a, b), min(c, d))), hi = max(M, max(max(a, b), max(c, d)));
    if (hi - lo < max(.05, hi * .125)) {
        color = vec4(m, 1.);
        return;
    }
    vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
    float k = 1. / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03125, .0078));
    g = clamp(g * k, -8., 8.) * px;
    vec3 p = .5 * (texture(src, uv + g * (1. / 3. - .5)).rgb + texture(src, uv + g * (2. / 3. - .5)).rgb);
    vec3 q = p * .5 + .25 * (texture(src, uv - g * .5).rgb + texture(src, uv + g * .5).rgb);
    float Q = lum(q);
    color = vec4(Q < lo || Q > hi ? p : q, 1.);
}
