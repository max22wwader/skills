package br.vortex.server;

import br.vortex.entity.EntityType;
import br.vortex.entity.Mob;
import br.vortex.gen.Sites;
import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import br.vortex.util.MathX;
import br.vortex.world.coords.WorldCoords;
import java.util.Locale;

/** Comandos de chat. Os que alteram o mundo exigem operador. */
final class Commands {
    private static final int OK = 0x9be08a, BAD = 0xe0876a;
    private final GameServer s;

    Commands(GameServer s) {
        this.s = s;
    }

    void run(ServerPlayer p, String line) {
        String[] a = line.trim().split("\\s+");
        String c = a[0].toLowerCase(Locale.ROOT);
        try {
            switch (c) {
                case "ajuda" -> {
                    p.message("/semente  /lista  /sussurro nome texto  /r texto  /localizar aldeia|templo|ruina|poco_breu|farol|acampamento|palafita|mina|engenho|forte", OK);
                    if (p.op) p.message("/modo 0-3  /hora dia|noite|N  /clima limpo|chuva|tempestade  /tp X Y Z|jogador  /dar item [n]  /invocar ser  /evento 0-4  /dimensao  /xp n  /dificuldade 0-3  /op  /expulsar  /banir  /perdoar  /banidos  /salvar", OK);
                    return;
                }
                case "semente" -> {
                    p.message("Semente: " + s.config.seed, OK);
                    return;
                }
                case "lista" -> {
                    p.message("No mundo: " + String.join(", ", s.players().stream().map(q -> q.name).toList()), OK);
                    return;
                }
                case "sussurro", "r" -> {
                    boolean back = c.equals("r");
                    if (back && p.whisperer == null) throw new IllegalArgumentException("ninguém falou com você em particular");
                    ServerPlayer q = need(back ? p.whisperer : a[1]);
                    if (q == p) throw new IllegalArgumentException("escolha outra pessoa");
                    String t = line.trim().split("\\s+", back ? 2 : 3)[back ? 1 : 2];
                    q.whisperer = p.name;
                    q.message(p.name + " sussurra: " + t, 0xb9a6e8);
                    p.message("Para " + q.name + ": " + t, 0xb9a6e8);
                    return;
                }
                case "localizar" -> {
                    Sites t = p.world.sites();
                    Sites.Site f = t.nearest(a[1], MathX.floor(p.x), MathX.floor(p.z), 4);
                    p.message(f == null ? t.has(a[1]) ? "Nada desse tipo por perto." : s.world(1 - p.world.dim).sites().has(a[1]) ? "Isso só existe " + (p.world.dim == 0 ? "no Braseiro." : "fora do Braseiro.") : "Não conheço \"" + a[1] + "\". Veja a lista em /ajuda." : a[1] + " em " + f.x() + ", " + f.y() + ", " + f.z() + " (" + MathX.blocks(Math.hypot(f.x() - p.x, f.z() - p.z)) + ")", OK);
                    return;
                }
                default -> { }
            }
            if (!p.op) {
                p.message("Só operadores podem usar esse comando.", BAD);
                return;
            }
            switch (c) {
                case "modo" -> {
                    p.mode = GameMode.of(whole(a[1]));
                    p.send(new br.vortex.net.Packets.Mode(p.mode.ordinal(), p.op));
                    p.resetFall();
                    p.message("Modo: " + p.mode.nome, OK);
                }
                case "hora" -> {
                    long base = s.time - Math.floorMod(s.time, GameServer.DAY);
                    s.time = base + switch (a[1]) {
                        case "dia" -> 3000;
                        case "noite" -> 15000;
                        default -> Math.floorMod(whole(a[1]), GameServer.DAY);
                    };
                    // os acontecimentos sao da noite: acabam com ela
                    if (s.event != WorldEvent.NENHUM && !s.world(0).night()) s.setEvent(WorldEvent.NENHUM);
                }
                case "clima" -> s.setWeather(switch (a[1].toLowerCase(Locale.ROOT)) {
                    case "limpo", "sol" -> 0;
                    case "chuva" -> 1;
                    case "tempestade" -> 2;
                    default -> MathX.clamp(whole(a[1]), 0, 2);
                });
                case "tp" -> {
                    if (a.length >= 4) go(p, p.world, real(a[1]), real(a[2]), real(a[3]));
                    else {
                        ServerPlayer q = need(a[1]);
                        go(p, q.world, q.x, q.y, q.z);
                    }
                }
                case "dar" -> {
                    Item it = Items.find(a[1]);
                    if (it == null) throw new IllegalArgumentException("item desconhecido: " + a[1]);
                    int n = a.length > 2 ? MathX.clamp(whole(a[2]), 1, 640) : 1;
                    while (n > 0) {
                        int k = Math.min(n, it.maxStack);
                        p.give(new ItemStack(it, k));
                        n -= k;
                    }
                }
                case "invocar" -> {
                    EntityType t = EntityType.byKey(a[1]);
                    if (t == null || t.cat == EntityType.Cat.COISA || t == EntityType.JOGADOR) throw new IllegalArgumentException("ser desconhecido: " + a[1]);
                    Mob m = new Mob(p.world, t);
                    double r = Math.toRadians(p.yaw);
                    m.pos(p.x - Math.sin(r) * 4, p.y + .5, p.z + Math.cos(r) * 4);
                    p.world.spawn(m);
                }
                // muda de mundo fora do ciclo dos jogadores
                case "dimensao" -> s.run(() -> s.travel(p));
                case "evento" -> {
                    if (!s.startEvent(WorldEvent.values()[MathX.clamp(whole(a[1]), 0, WorldEvent.values().length - 1)])) throw new IllegalArgumentException("isso não pode acontecer aqui agora");
                }
                case "xp" -> p.gainXp(MathX.clamp(whole(a[1]), 0, 1_000_000));
                case "dificuldade" -> {
                    s.config.difficulty = MathX.clamp(whole(a[1]), 0, 3);
                    s.store.rules(s.config);
                    p.message("Dificuldade: " + new String[]{"Pacífico", "Fácil", "Normal", "Difícil"}[s.config.difficulty], OK);
                }
                case "op" -> {
                    ServerPlayer q = need(a[1]);
                    if (q.op) guest(q);
                    q.op = !q.op;
                    String k = q.name.toLowerCase(Locale.ROOT);
                    if (q.op) s.config.ops.add(k);
                    else s.config.ops.remove(k);
                    s.store.rules(s.config);
                    q.send(new br.vortex.net.Packets.Mode(q.mode.ordinal(), q.op));
                    p.message(q.name + (q.op ? " agora é operador." : " não é mais operador."), OK);
                }
                case "expulsar" -> s.kick(guest(need(a[1])), "Você foi expulso por " + p.name + ".");
                // vale tambem para quem ja saiu
                case "banir" -> {
                    ServerPlayer q = s.player(a[1]);
                    if (q == p) throw new IllegalArgumentException("escolha outra pessoa");
                    if (q != null) guest(q);
                    String k = a[1].toLowerCase(Locale.ROOT);
                    if (q == null && !s.known(k)) throw new IllegalArgumentException("jogador não encontrado: " + a[1]);
                    s.config.banned.add(k);
                    s.config.ops.remove(k);
                    s.store.rules(s.config);
                    if (q != null) s.kick(q, "Você foi banido.");
                    p.message(a[1] + " não entra mais neste mundo. Para desfazer: /perdoar " + a[1], OK);
                }
                case "perdoar" -> {
                    if (!s.config.banned.remove(a[1].toLowerCase(Locale.ROOT))) throw new IllegalArgumentException(a[1] + " não está na lista de banidos");
                    s.store.rules(s.config);
                    p.message(a[1] + " já pode voltar.", OK);
                }
                case "banidos" -> p.message(s.config.banned.isEmpty() ? "Ninguém foi banido." : "Banidos: " + String.join(", ", s.config.banned), OK);
                case "salvar" -> {
                    s.saveAll();
                    p.message("Mundo salvo.", OK);
                }
                default -> p.message("Comando desconhecido. Tente /ajuda.", BAD);
            }
        } catch (ArrayIndexOutOfBoundsException e) {
            p.message("Falta informação no comando. Veja /ajuda.", BAD);
        } catch (IllegalArgumentException | java.io.IOException e) {
            p.message("Não deu certo: " + e.getMessage(), BAD);
        }
    }

    /** Numero digitado; a mensagem do Java viria em ingles. */
    private static int whole(String s) {
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("\"" + s + "\" não é um número inteiro aceito");
        }
    }

    private static double real(String s) {
        try {
            return Double.parseDouble(s);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("\"" + s + "\" não é um número");
        }
    }

    private static void go(ServerPlayer p, ServerWorld w, double x, double y, double z) {
        if (!p.alive()) throw new IllegalArgumentException("renasça antes de viajar");
        if (!WorldCoords.inside(x, z) || !(Math.abs(y) <= 1000)) throw new IllegalArgumentException("lugar fora do mundo");
        w.requireAround(MathX.floor(x), MathX.floor(z), 1);
        p.teleport(w, x, y, z);
    }

    /** O dono do mundo nao pode perder o lugar por ordem de um convidado. */
    private static ServerPlayer guest(ServerPlayer q) {
        if (q.local) throw new IllegalArgumentException(q.name + " abriu este mundo");
        return q;
    }

    private ServerPlayer need(String n) {
        ServerPlayer q = s.player(n);
        if (q == null) throw new IllegalArgumentException("jogador não encontrado: " + n);
        return q;
    }
}
