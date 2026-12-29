package br.vortex.combat;

public enum DamageType {
    CORPO("tombou diante de"), FLECHA("levou uma flechada de"), MAGIA("se desfez no feitiço de"), FOGO("virou brasa"), LAVA("nadou na lava"),
    QUEDA("caiu de muito alto"), AFOGAMENTO("se afogou"), FOME("não resistiu à fome"), SEDE("não resistiu à sede"), VENENO("sucumbiu ao veneno"),
    CALOR("não aguentou o calor"), FRIO("congelou"), ESPINHO("se espetou demais"), VAZIO("sumiu no vazio");

    public final String msg;

    DamageType(String msg) {
        this.msg = msg;
    }

    /** Armadura e escudo ajudam contra este dano? */
    public boolean physical() {
        return this == CORPO || this == FLECHA || this == MAGIA || this == ESPINHO;
    }
}
