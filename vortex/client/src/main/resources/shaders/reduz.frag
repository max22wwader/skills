in vec2 uv;
out vec4 color;
uniform sampler2D src;
uniform vec2 px;
uniform float cut;
void main() {
    vec3 c = vec3(0.);
    for (int i = 0; i < 4; i++) c += min(texture(src, uv + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb, vec3(12.));
    c = c * .125 + min(texture(src, uv).rgb, vec3(12.)) * .5;
    float l = max(c.r, max(c.g, c.b));
    color = vec4(c * (cut > 0. ? max(l - cut, 0.) / max(l, .001) : 1.), 1.);
}
