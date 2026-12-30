package br.vortex.client.world;

import br.vortex.client.engine.Mat4;
import br.vortex.entity.EntityType;
import br.vortex.item.Items;
import br.vortex.util.MathX;

/** Entidade remota: posicao interpolada e relogios de animacao. */
public final class ClientEntity {
    /** O servidor envia posicoes a cada 2 ticks; o atraso cobre uma perda de ritmo. */
    static final double SPAN = 2.4;

    public final int id, data;
    public final EntityType type;
    public String name;
    public double x, y, z, ox, oy, oz;
    public float yaw, pitch, oyaw, opitch;
    private double fx, fy, fz, tx, ty, tz;
    private float fyaw, fpitch, tyaw, tpitch;
    private double t = 1;
    public int flags, held = -1, off = -1, age, hurt, swing, dead, roar, revive;
    public int[] armor = {-1, -1, -1, -1};
    public float hp, maxHp;
    /** Fase e intensidade do passo. */
    public float walk, oWalk, pace, oPace, bodyYaw, oBodyYaw;
    public boolean local;
    /** Aparencia, quando e um jogador que ja se vestiu; null = pelo nome. */
    public br.vortex.rpg.Look look;
    /** 0 em pe, 1 deitado de costas: cenas de queda e de sono. */
    public double recline;
    /** Quanto a cabeca ja baixou para ciscar ou pastar. */
    public float graze, oGraze;
    /** Ferramenta guardada nas costas: a ultima que esteve na mao e nao esta mais; -1 = nenhuma. */
    public int back = -1;
    private int tool = -1, was = -1;
    /** Fase da remada (canoa). */
    public double stroke, oStroke;

    public ClientEntity(int id, EntityType type, double x, double y, double z, float yaw, String name, int data, float hp, float maxHp) {
        this.id = id;
        this.type = type;
        this.name = name;
        this.data = data;
        this.hp = hp;
        this.maxHp = maxHp;
        this.x = ox = fx = tx = x;
        this.y = oy = fy = ty = y;
        this.z = oz = fz = tz = z;
        this.yaw = oyaw = fyaw = tyaw = bodyYaw = oBodyYaw = yaw;
    }

    void target(double nx, double ny, double nz, float nyaw, float npitch) {
        if (Math.abs(nx - x) + Math.abs(ny - y) + Math.abs(nz - z) > 10) {
            x = ox = nx;
            y = oy = ny;
            z = oz = nz;
        }
        fx = x;
        fy = y;
        fz = z;
        fyaw = yaw;
        fpitch = pitch;
        tx = nx;
        ty = ny;
        tz = nz;
        tyaw = nyaw;
        tpitch = npitch;
        t = 0;
    }

    /** A canoa de quem rema segue a previsao local, sem atraso. */
    void carry(br.vortex.world.Hull h) {
        ox = x;
        oy = y;
        oz = z;
        oyaw = yaw;
        opitch = pitch;
        oStroke = stroke;
        x = h.x;
        y = h.y;
        z = h.z;
        yaw = h.yaw;
        pitch = h.lean;
        stroke = Math.sin(h.stroke * .5) * 2;
        target(x, y, z, yaw, pitch);
        t = 1;
        carried = 2;
    }

    private int carried;

    /** Tombo simulado, se a fisica visual estiver ligada. */
    public Corpse corpse;
    /** Item solto: giro no ar em graus e quanto ja deitou (0 a 1). */
    public float roll, oRoll, lie, oLie;
    /** Cacho que caiu do pe: 0 inteiro, 1 ja na forma do item; so anda depois de tocar o chao. */
    public float shed, oShed;
    boolean wet;
    /** Item que era fruta no pe: de onde pendia (ClientWorld.plucked); looked diz que ja se procurou. */
    public double[] branch;
    public boolean looked;
    /** Volta acumulada de quem rola, e a do tick atual em torno do eixo atravessado ao movimento. */
    private final Mat4 ball = new Mat4();
    private float way, turn;

    /** Volta do item redondo no instante a. */
    public Mat4 ball(double a) { return Mat4.mul(new Mat4().rotY(way).rotX(turn * a).rotY(-way), ball); }

    private void tumble() {
        ball.set(ball(1));
        double dx = x - ox, dz = z - oz, run = Math.hypot(dx, dz);
        // raio medio de uma fruta: rola o que anda
        turn = (float) Math.toDegrees(run / .15);
        if (run > .001) way = (float) Math.toDegrees(Math.atan2(dx, dz));

        oRoll = roll;
        oLie = lie;
        boolean air = Math.abs(y - oy) > .012 || Math.hypot(x - ox, z - oz) > .06;
        lie = air ? lie * .55f : Math.min(1, lie + .2f);
        oShed = shed;
        if (shed > 0 || !air && age > 6) shed = Math.min(1, shed + .17f);
        if (air) roll += 17 + (id & 7) * 2;
        else {
            // assenta na volta completa mais proxima
            float to = Math.round(roll / 360) * 360f;
            roll += (to - roll) * .35f;
        }
    }

    /** Ticks que ainda fica na tela depois de morto. */
    int linger() { return corpse == null ? 20 : Corpse.LIFE; }

    void tick() {
        if (carried > 0 && --carried > 0) {
            age++;
            return;
        }
        age++;
        if (hurt > 0) hurt--;
        if (swing > 0) swing--;
        if (roar > 0) roar--;
        if (revive > 0) revive--;
        if (dead > 0) dead++;
        ox = x;
        oy = y;
        oz = z;
        oyaw = yaw;
        opitch = pitch;
        if (!local) {
            t = Math.min(1, t + 1 / SPAN);
            x = MathX.lerp(fx, tx, t);
            y = MathX.lerp(fy, ty, t);
            z = MathX.lerp(fz, tz, t);
            yaw = MathX.lerpAngle(fyaw, tyaw, (float) t);
            pitch = (float) MathX.lerp(fpitch, tpitch, t);
        }
        oGraze = graze;
        graze += ((flag(br.vortex.entity.Entity.F_PASTANDO) ? 1 : 0) - graze) * .22f;
        stride(Math.hypot(x - ox, z - oz));
        if (type == EntityType.JOGADOR) stow();
        if (type == EntityType.ITEM) tumble();
    }

    /** Quem troca a ferramenta por outra coisa passa a anterior para as costas. */
    private void stow() {
        if (held != was) {
            if (carries(was)) tool = was;
            was = held;
        }
        back = held == tool ? -1 : tool;
    }

    /** O jogador local sabe se ainda tem a ferramenta; dos outros so se ve a mao. */
    void owns(java.util.function.IntPredicate has) {
        if (tool >= 0 && !has.test(tool)) tool = back = -1;
    }

    private static boolean carries(int id) {
        if (id < 0 || id >= Items.count()) return false;
        return switch (Items.of(id).kind) {
            case FERRAMENTA, ARMA, ARCO, MAGIA -> true;
            default -> false;
        };
    }

    public void stride(double d) {
        oPace = pace;
        oWalk = walk;
        oBodyYaw = bodyYaw;
        pace += (float) ((Math.min(1, d / .2) - pace) * .35);
        walk += (float) (d * 1.9 / Math.max(.5, Math.sqrt(type.h)));
        // o tronco acompanha a cabeca com folga
        float gap = MathX.wrap(yaw - bodyYaw), slack = d > .02 ? 0 : 45;
        if (Math.abs(gap) > slack) bodyYaw += (gap - Math.signum(gap) * slack) * .35f;
    }

    public double px(double a) { return MathX.lerp(ox, x, a); }
    public double py(double a) { return MathX.lerp(oy, y, a); }
    public double pz(double a) { return MathX.lerp(oz, z, a); }
    public boolean flag(int f) { return (flags & f) != 0; }
    public boolean baby() { return (flags & br.vortex.entity.Entity.F_FILHOTE) != 0; }
}
