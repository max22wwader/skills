package br.vortex.server;

public enum WorldEvent {
    NENHUM("", ""),
    LUA_BRASA("Lua de Brasa", "A lua acendeu. Os bichos do escuro perderam o medo."),
    VAGALUMES("Noite de Vagalumes", "A mata pisca. Hoje a experiência vale em dobro."),
    CARAVANA("Caravana do Mascate", "Um mascate armou a banca aqui por perto."),
    ENXAME("Enxame de Mariposas", "Asas batendo no escuro. Elas vêm pela luz.");

    public final String nome, desc;

    WorldEvent(String n, String d) {
        nome = n;
        desc = d;
    }
}
