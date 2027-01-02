// Da luz da cena para a cor da tela: o mesmo tom no mundo e no boneco da vitrine.
vec3 tone(vec3 x) {
    // curva filmica com saturacao preservada
    vec3 a = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
    return a;
}

vec3 develop(vec3 c, float sepia) {
    // ombro suave: chao claro ao meio-dia guarda textura e cor em vez de estourar
    float hi = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(hi), c, 1. - .22 * smoothstep(.4, 1.6, hi)) / (1. + .55 * max(hi - .28, 0.));
    c = tone(c);
    c = pow(c, vec3(1. / 2.2));
    float l = dot(c, vec3(.299, .587, .114));
    c = mix(vec3(l), c, 1.05 - sepia) * (1. - .38 * sepia);
    // sombras levemente frias, luzes quentes e um pouco mais de contraste no meio
    c = mix(c, c * c * (3. - 2. * c), .16);
    c *= mix(vec3(.965, .995, 1.04), vec3(1.03, 1.005, .96), smoothstep(.1, .8, l));
    return c;
}
