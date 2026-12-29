in vec2 vUv;
flat in int vLayer;
uniform sampler2DArray tex;
void main() {
#ifdef CUT
    if (textureLod(tex, vec3(vUv, vLayer), 0.).a < .5) discard;
#endif
}
