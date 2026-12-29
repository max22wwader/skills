layout(location = 0) in vec2 aPos;
layout(location = 1) in vec3 aUv;
layout(location = 2) in vec4 aColor;
uniform vec2 screen;
out vec3 vUv;
out vec4 vColor;
void main() {
    vUv = aUv;
    vColor = aColor;
    gl_Position = vec4(aPos / screen * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}
