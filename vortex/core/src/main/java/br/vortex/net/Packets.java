package br.vortex.net;

import br.vortex.item.ItemStack;

/** Protocolo de Vortex. Mudou um registro? Aumente PROTOCOL. */
public final class Packets {
    private Packets() {}

    public static final int PROTOCOL = 11, PORT = 27420, DISCOVERY_PORT = 27421;

    // ---- cliente -> servidor
    public record Hello(int protocol, String name, byte[] key, int view) implements Packet {}
    /** Assinatura do Challenge recebido. */
    public record Proof(byte[] signature) implements Packet {}
    /** flags: 1 chao, 2 correndo, 4 agachado, 8 voando, 16 bloqueando. */
    public record Move(double x, double y, double z, float yaw, float pitch, int flags) implements Packet {}
    /** Rumo e inclinacao da canoa de quem rema. */
    public record Row(float yaw, float lean) implements Packet {}
    public record TpAck(int seq) implements Packet {}
    public record BreakStart(int x, int y, int z) implements Packet {}
    public record BreakEnd(int x, int y, int z) implements Packet {}
    public record UseBlock(int x, int y, int z, int nx, int ny, int nz, float hy) implements Packet {}
    public record UseItem() implements Packet {}
    /** Solta o arco; power de 0 a 1. */
    public record Release(float power) implements Packet {}
    public record Interact(int id) implements Packet {}
    public record Attack(int id) implements Packet {}
    public record Swing() implements Packet {}
    public record Select(int slot) implements Packet {}
    /** area 0 = inventario, 1 = bau aberto; button 0 esquerdo, 1 direito. */
    public record Click(int area, int slot, int button, boolean shift) implements Packet {}
    public record Throw(boolean all) implements Packet {}
    public record SwapHands() implements Packet {}
    public record CloseScreen() implements Packet {}
    public record Craft(int recipe, int times) implements Packet {}
    /** Grade: receita >= 0 arruma os ingredientes da mochila para fazer essa quantidade; -1 devolve tudo. */
    public record Arrange(int recipe, int times) implements Packet {}
    /** ~vaga (negativo) desfaz o ultimo aprimoramento; servidores ate a 0.22.2 ignoram. */
    public record Upgrade(int slot) implements Packet {}
    public record SkillUp(int skill) implements Packet {}
    /** Escolha na lista do marco de viagem aberto. */
    public record Travel(int index) implements Packet {}
    public record Trade(int npc, int index) implements Packet {}
    /** Encomenda de um morador; action: ver FAVOR_*. Desistir nao precisa de morador. */
    public record Favor(int npc, int action) implements Packet {}
    public record CreativeTake(int item) implements Packet {}
    public record Say(String text) implements Packet {}
    public record RespawnReq() implements Packet {}
    public record Pong(long stamp) implements Packet {}
    public record View(int chunks) implements Packet {}

    /** Mostra um lugar do mapa a quem mais estiver no mundo. */
    public record Show(int x, int y, int z, String name) implements Packet {}

    /** O jogador se veste; ver Look.code. */
    public record Dress(String look) implements Packet {}

    // ---- servidor -> cliente
    /** Numero sorteado que o cliente precisa assinar para provar que a chave e dele. */
    public record Challenge(byte[] nonce) implements Packet {}
    public record Welcome(int id, String world, String[] players) implements Packet {}
    public record Kick(String reason) implements Packet {}
    public record ChunkData(int dim, int cx, int cz, byte[] data) implements Packet {}
    public record ChunkDrop(int cx, int cz) implements Packet {}
    public record BlockSet(int x, int y, int z, int state) implements Packet {}
    public record Spawn(int id, int type, double x, double y, double z, float yaw, String name, int data, float hp, float maxHp) implements Packet {}
    /** kind 0 some, 1 morre com animacao. */
    public record Despawn(int id, int kind) implements Packet {}
    /** xs = {x,y,z,yaw,pitch} por entidade. */
    public record Moves(int[] ids, double[] xs) implements Packet {}
    /** flags: ver Entity.F_*. */
    public record State(int id, int flags, int held, int off, int[] armor, float hp) implements Packet {}
    public record Event(int id, int kind) implements Packet {}
    public record Stats(float hp, float maxHp, float food, float water, float stamina, float maxStamina, float temp, float breath, int xp, int xpNext, int level, int points,
                        int armor, int[] skills, int[] effects) implements Packet {}
    public record Inv(ItemStack[] slots, ItemStack cursor, int selected) implements Packet {}
    /** kind: ver ScreenKind. */
    /** Grade de criacao e itens que o jogador ja teve na mao, um bit por item. */
    public record Bench(ItemStack[] slots, int[] seen) implements Packet {}
    /** Descanso na rede: 1 deitou, 2 amanheceu, 0 levantou antes. */
    public record Rest(int state, double x, double y, double z) implements Packet {}
    public record Open(int kind, String title, ItemStack[] slots) implements Packet {}
    public record Slots(ItemStack[] slots) implements Packet {}
    /** Marcos conhecidos; at = {x, y, z} repetidos, here = lugar na lista do marco aberto; fresh = acabou de ser guardado. */
    public record Marks(int here, int[] at, String[] names, boolean fresh) implements Packet {}
    /** offers = {custo1, custo2, saida} repetidos; errand = indice em Errand.ALL do que o morador pede, ou -1. */
    public record Trades(int npc, String name, String line, ItemStack[] offers, int errand) implements Packet {}
    public record Chat(String text, int color) implements Packet {}
    public record Toast(int kind, String title, String text, int item) implements Packet {}
    public record Env(long time, int weather, int event) implements Packet {}
    /** Efeito visual e sonoro; ver Fx. */
    public record Fx(int kind, double x, double y, double z, int arg) implements Packet {}
    public record Sound(String key, double x, double y, double z, float volume, float pitch) implements Packet {}
    public record Teleport(int dim, double x, double y, double z, float yaw, float pitch, int seq) implements Packet {}
    /** Canoa em que o jogador esta, ou 0. */
    public record Mount(int id, float yaw) implements Packet {}
    public record Push(double vx, double vy, double vz) implements Packet {}
    public record Roster(String[] names, int[] pings) implements Packet {}
    /** Os outros jogadores, onde quer que estejam; at = {dimensao, x, y, z, vida de 0 a 100} por nome. */
    public record Mates(String[] names, int[] at) implements Packet {}
    public record Shown(String who, int dim, int x, int y, int z, String name) implements Packet {}
    /** errand = encomenda em andamento, ou -1; done = criaturas ja vencidas por ela. */
    public record Quests(int index, int progress, int errand, int done) implements Packet {}
    /** Conquistas, na ordem do enum: quando (segundos desde 1970, 0 = ainda nao) e quanto da conta ja foi feito. */
    public record Feats(int[] when, int[] have) implements Packet {}
    /** Aparencia de um jogador, inclusive a propria; ver Look.code. */
    public record Looks(int id, String look) implements Packet {}
    public record Mode(int mode, boolean op) implements Packet {}
    public record Dead(String cause) implements Packet {}
    public record Ping(long stamp) implements Packet {}

    /** Telas abertas pelo servidor. */
    public static final int SCR_BAU = 0, SCR_BANCADA = 1, SCR_FORNALHA = 2, SCR_ALTAR = 3, SCR_FORJA = 4;
    public static final int FAVOR_ACEITAR = 0, FAVOR_ENTREGAR = 1, FAVOR_DESISTIR = 2;

    static final Class<?>[] ALL = {Hello.class, Proof.class, Challenge.class, Move.class, TpAck.class, BreakStart.class, BreakEnd.class, UseBlock.class, UseItem.class, Release.class, Interact.class, Attack.class,
            Swing.class, Select.class, Click.class, Throw.class, SwapHands.class, CloseScreen.class, Craft.class, Upgrade.class, SkillUp.class, Trade.class, CreativeTake.class,
            Say.class, RespawnReq.class, Pong.class, View.class, Welcome.class, Kick.class, ChunkData.class, ChunkDrop.class, BlockSet.class, Spawn.class, Despawn.class, Moves.class,
            State.class, Event.class, Stats.class, Inv.class, Open.class, Slots.class, Trades.class, Chat.class, Toast.class, Env.class, Fx.class, Sound.class, Teleport.class,
            Push.class, Roster.class, Quests.class, Mode.class, Dead.class, Ping.class, Row.class, Mount.class, Favor.class, Arrange.class, Bench.class, Rest.class, Feats.class, Looks.class, Dress.class, Travel.class, Marks.class, Mates.class, Show.class, Shown.class};
}
