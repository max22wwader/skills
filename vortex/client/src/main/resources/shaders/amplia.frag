in vec2 uv;
out vec4 color;
uniform sampler2D src;
uniform vec2 px;
uniform float k;
void main() {
    vec3 c = texture(src, uv).rgb * 4.;
    c += (texture(src, uv + px * vec2(1, 0)).rgb + texture(src, uv - px * vec2(1, 0)).rgb + texture(src, uv + px * vec2(0, 1)).rgb + texture(src, uv - px * vec2(0, 1)).rgb) * 2.;
    c += texture(src, uv + px).rgb + texture(src, uv - px).rgb + texture(src, uv + px * vec2(1, -1)).rgb + texture(src, uv - px * vec2(1, -1)).rgb;
    color = vec4(c / 16. * k, 1.);
}
