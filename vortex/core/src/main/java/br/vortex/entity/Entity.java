package br.vortex.entity;

import br.vortex.save.Tag;
import br.vortex.server.ServerWorld;
import br.vortex.world.Body;
import br.vortex.world.Blocks;
import br.vortex.util.MathX;
import br.vortex.world.coords.WorldCoords;

public abstract class Entity extends Body {
    public static final int F_FILHOTE = 1, F_FOGO = 2, F_BLOQUEIO = 4, F_AGACHADO = 8, F_BRAVO = 16, F_PROTEGIDO = 32, F_CORRENDO = 64, F_AMOR = 128, F_DISFARCE = 256, F_MANSO = 512, F_SENTADO = 1024;
    /** Ovelha sem la, ate pastar de novo; bicho de cabeca baixa, ciscando ou pastando. */
    public static final int F_TOSQUIADA = 2048, F_PASTANDO = 4096;

    public final int id;
    public final EntityType type;
    public ServerWorld world;
    public float yaw, pitch;
    public int age;
    public boolean removed;
    /** Muda quando o estado visivel precisa ser reenviado. */
    public int stateVersion;
    /** Estado e vida na ultima conferencia: mudou, todos ficam sabendo, mesmo sem aviso de quem mudou. */
    private int sentFlags;
    private float sentHp;

    public final void refresh(float hp) {
        int f = flags();
        if (f == sentFlags && Math.abs(hp - sentHp) < .05f) return;
        sentFlags = f;
        sentHp = hp;
        stateVersion++;
    }

    /** Ultima posicao transmitida; usada pela sincronizacao. */
    public double sentX, sentY, sentZ;
    public float sentYaw, sentPitch;
    public boolean moved;
    /** Marca da ultima sincronizacao que mostrou esta entidade a alguem. */
    public long seen;
    /** Casa na grade de vizinhanca do mundo e lugar na lista de entidades; so o Crowd mexe. */
    int cellX, cellZ, order;
    Entity next, prev;

    protected Entity(ServerWorld w, EntityType t) {
        this.world = w;
        this.id = w.server.nextId();
        this.type = t;
        this.w = t.w;
        this.h = t.h;
    }

    public abstract void tick();

    public String name() { return ""; }
    public int data() { return 0; }
    public int flags() { return 0; }

    public double eyeY() { return y + h * .85; }

    protected void physics(double gravity, double drag) {
        sense(world);
        if (inLava || inWater) {
            vy = vy * .8 - gravity * .25;
            drag *= .82;
        } else vy = Math.max(-3, (vy - gravity) * .98);
        move(world, vx, vy, vz);
        double f = onGround ? drag * .6 : drag;
        vx *= f;
        vz *= f;
        if (y < -20) removed = true;
    }

    /** Empurra para fora de blocos solidos onde a entidade tenha ficado presa. */
    protected void unstick() {
        if (age % 10 == 0 && collides(world) && Blocks.of(world.get((int) Math.floor(x), (int) Math.floor(y), (int) Math.floor(z))).solid) y += .5;
    }

    public Tag save() {
        return new Tag().put("t", type.key).put("x", x).put("y", y).put("z", z).put("yaw", yaw);
    }

    public void load(Tag t) {
        double l = WorldCoords.LIMIT;
        pos(MathX.clamp(t.d("x", 0), -l, l), MathX.clamp(t.d("y", 64), -4096, 4096), MathX.clamp(t.d("z", 0), -l, l));
        yaw = t.f("yaw", 0);
    }
}
