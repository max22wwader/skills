in vec3 vUv;
in vec4 vColor;
out vec4 color;
uniform sampler2DArray tex;
uniform sampler2D font;
void main() {
    // camada -1: cor lisa; -2: fonte
    vec4 t = vUv.z > -.5 ? texture(tex, vec3(vUv.xy, floor(vUv.z + .5))) : vUv.z > -1.5 ? vec4(1.) : vec4(1., 1., 1., texture(font, vUv.xy).r);
    color = t * vColor;
    if (color.a < .004) discard;
}
