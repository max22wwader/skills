package br.vortex.client.audio;

import static org.lwjgl.openal.AL10.*;
import static org.lwjgl.openal.ALC10.*;

import br.vortex.client.Game;
import br.vortex.client.world.Ambience;
import br.vortex.client.world.ClientEntity;
import br.vortex.client.world.PlayerController;
import br.vortex.client.world.Session;
import br.vortex.entity.EntityType;
import java.nio.IntBuffer;
import java.nio.ShortBuffer;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadLocalRandom;
import org.lwjgl.openal.AL;
import org.lwjgl.openal.ALC;
import org.lwjgl.openal.ALCCapabilities;
import org.lwjgl.system.MemoryUtil;

/** Toca efeitos posicionais, camas de ambiente e musica. Os sons sao sintetizados em segundo plano. */
public final class AudioEngine implements Sounds, Game.Mixer, AutoCloseable {
    private static final int VOICES = 32;
    private final long device, context;
    private final int[] src = new int[VOICES];
    private int next;
    private final Map<String, int[]> buffers = new HashMap<>();
    /** Amostras prontas, ainda nao enviadas ao OpenAL. */
    private final Map<String, float[][]> ready = new ConcurrentHashMap<>();
    private final ExecutorService forge = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "vortex-audio");
        t.setDaemon(true);
        t.setPriority(Thread.MIN_PRIORITY);
        return t;
    });
    private final Map<String, Integer> beds = new HashMap<>();
    private final Map<String, Double> bedGain = new HashMap<>();
    private final int music;
    private String playing = "", loading = "";
    private double musicGain, pause = 2, effects = .7, ambient = .5;
    private int piece;
    private double lx, ly, lz, yaw;
    /** Legenda do ultimo som importante, com o lado de onde veio. */
    public String caption = "";
    public long captionAt;

    /** Motor de audio, ou silencio se nao houver placa. */
    public static AutoCloseable open() {
        try {
            return new AudioEngine();
        } catch (IllegalStateException | UnsatisfiedLinkError e) {
            System.err.println("Sem áudio: " + e.getMessage());
            return () -> { };
        }
    }

    private AudioEngine() {
        device = alcOpenDevice((java.nio.ByteBuffer) null);
        if (device == 0) throw new IllegalStateException("nenhum dispositivo de som");
        ALCCapabilities c = ALC.createCapabilities(device);
        context = alcCreateContext(device, (IntBuffer) null);
        if (context == 0 || !alcMakeContextCurrent(context)) {
            alcCloseDevice(device);
            throw new IllegalStateException("o dispositivo de som recusou o contexto");
        }
        AL.createCapabilities(c);
        alDistanceModel(AL_NONE);
        for (int i = 0; i < VOICES; i++) src[i] = alGenSources();
        music = alGenSources();
        alSourcei(music, AL_SOURCE_RELATIVE, AL_TRUE);
        for (String k : SoundForge.keys()) forge.execute(() -> prepare(k));
        for (String k : SoundForge.LOOPS) forge.execute(() -> prepare(k));
    }

    private void prepare(String k) {
        int n = SoundForge.variants(k);
        float[][] v = new float[n][];
        for (int i = 0; i < n; i++) v[i] = SoundForge.make(k, i);
        ready.put(k, v);
    }

    private static int buffer(float[] a) {
        ShortBuffer b = MemoryUtil.memAllocShort(a.length);
        for (float v : a) b.put((short) (Math.clamp(v, -1, 1) * 32000));
        b.flip();
        int id = alGenBuffers();
        alBufferData(id, AL_FORMAT_MONO16, b, Synth.RATE);
        MemoryUtil.memFree(b);
        return id;
    }

    private int find(String k) {
        int[] b = buffers.get(k);
        if (b == null) {
            float[][] v = ready.remove(k);
            if (v == null) return 0;
            b = new int[v.length];
            for (int i = 0; i < b.length; i++) b[i] = buffer(v[i]);
            buffers.put(k, b);
        }
        return b[b.length == 1 ? 0 : ThreadLocalRandom.current().nextInt(b.length)];
    }

    private int voice() {
        for (int i = 0; i < VOICES; i++) {
            int s = src[(next + i) % VOICES];
            if (alGetSourcei(s, AL_SOURCE_STATE) != AL_PLAYING) {
                next = (next + i + 1) % VOICES;
                return s;
            }
        }
        next = (next + 1) % VOICES;
        alSourceStop(src[next]);
        return src[next];
    }

    @Override
    public void play(String key, double x, double y, double z, double volume, double pitch) {
        double d = Math.sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly) + (z - lz) * (z - lz)), reach = 18 + 26 * Math.max(0, volume - .4), g = Math.max(0, 1 - d / reach);
        g = g * g * Math.min(1, volume) * effects;
        if (g < .004) return;
        int b = find(key);
        if (b == 0) return;
        caption(key, x, z, d);
        int s = voice();
        alSourcei(s, AL_BUFFER, b);
        alSourcei(s, AL_SOURCE_RELATIVE, AL_FALSE);
        // perto demais a direcao fica instavel: afasta o ponto
        double k = d < 1.2 ? 0 : 1;
        alSource3f(s, AL_POSITION, (float) (lx + (x - lx) * k), (float) (ly + (y - ly) * k), (float) (lz + (z - lz) * k));
        alSourcef(s, AL_GAIN, (float) g);
        alSourcef(s, AL_PITCH, (float) Math.clamp(pitch, .5, 2));
        alSourcePlay(s);
    }

    private void caption(String key, double x, double z, double d) {
        String t = switch (key) {
            case "trovao" -> "Trovão";
            case "portal" -> "Portal zumbindo";
            case "chefe" -> "Rugido de um chefe";
            case "berrante" -> "Berrante";
            case "bau" -> "Baú rangendo";
            case "porta" -> "Porta";
            case "flecha_bate" -> "Flecha cravando";
            case "jogador_dano" -> "Dor";
            case "escudo" -> "Golpe no escudo";
            case "quebra_item" -> "Algo se partiu";
            case "totem_batata" -> "O totem desperta";
            default -> null;
        };
        if (key.startsWith("voz_")) for (EntityType e : EntityType.values()) if (key.startsWith("voz_" + e.key)) t = e.nome + (key.endsWith("_dor") ? " ferido" : key.endsWith("_morre") ? " tomba" : "");
        if (t == null) return;
        double a = Math.toRadians(yaw), side = -(x - lx) * Math.cos(a) - (z - lz) * Math.sin(a);
        caption = d < 2 ? t : side > d * .35 ? t + "  >" : side < -d * .35 ? "<  " + t : t;
        captionAt = System.nanoTime();
    }

    @Override
    public void ui(String key) {
        int b = find(key);
        if (b == 0) return;
        int s = voice();
        alSourcei(s, AL_BUFFER, b);
        alSourcei(s, AL_SOURCE_RELATIVE, AL_TRUE);
        alSource3f(s, AL_POSITION, 0, 0, 0);
        alSourcef(s, AL_GAIN, (float) effects);
        alSourcef(s, AL_PITCH, 1);
        alSourcePlay(s);
    }

    private void bed(String k, double want, double dt) {
        double g = bedGain.getOrDefault(k, 0.0);
        g += (want - g) * Math.min(1, dt * .9);
        bedGain.put(k, g);
        Integer s = beds.get(k);
        if (g < .003) {
            if (s != null) alSourcePause(s);
            return;
        }
        if (s == null) {
            int b = find(k);
            if (b == 0) return;
            s = alGenSources();
            alSourcei(s, AL_BUFFER, b);
            alSourcei(s, AL_LOOPING, AL_TRUE);
            alSourcei(s, AL_SOURCE_RELATIVE, AL_TRUE);
            beds.put(k, s);
        }
        alSourcef(s, AL_GAIN, (float) (g * ambient));
        if (alGetSourcei(s, AL_SOURCE_STATE) != AL_PLAYING) alSourcePlay(s);
    }

    @Override
    public void frame(Game g, double dt) {
        double m = g.settings.master / 100.0;
        effects = m * g.settings.effects / 100;
        ambient = m * g.settings.ambient / 100;
        Session s = g.session;
        boolean in = s != null && s.spawned;
        if (in) {
            PlayerController p = s.me;
            lx = p.x;
            ly = p.y + p.eye;
            lz = p.z;
            yaw = p.yaw;
            double[] d = p.look();
            double a = Math.toRadians(p.yaw), sp = Math.sin(Math.toRadians(p.pitch)), cp = Math.cos(Math.toRadians(p.pitch));
            alListener3f(AL_POSITION, (float) lx, (float) ly, (float) lz);
            alListenerfv(AL_ORIENTATION, new float[]{(float) d[0], (float) d[1], (float) d[2], (float) (-Math.sin(a) * sp), (float) cp, (float) (Math.cos(a) * sp)});
        }
        Ambience b = g.ambience;
        long t = in ? (long) s.time % 24000 : 3000;
        boolean night = t > 12600 && t < 23400, hell = in && s.world.dim == 1;
        double open = in ? hell ? 0 : 1 - b.cave : .6, dry = in ? 1 - s.rain * .8 : 1, life = in ? .3 + b.forest * .7 : .5;
        bed("amb_dia", night ? 0 : open * dry * life * .55, dt);
        bed("amb_noite", night ? open * dry * (.4 + life * .4) : 0, dt);
        bed("amb_chuva", in ? s.rain * (1 - b.cave * .85) * .8 : 0, dt);
        bed("amb_rio", in ? b.water * .75 : .1, dt);
        bed("amb_fogo", in ? b.fire * .7 : 0, dt);
        bed("amb_caverna", in && !hell ? b.cave * .8 : 0, dt);
        bed("amb_vento", in && !hell ? Math.max(b.wind * .7, s.rain * .25 * (1 - b.cave)) : 0, dt);
        bed("amb_braseiro", hell ? .8 : 0, dt);
        score(g, in, night, hell, b.cave > .6, m * g.settings.music / 100, dt);
    }

    /** Escolhe a musica pelo momento e troca com fade. Entre uma e outra ha silencio. */
    private void score(Game g, boolean in, boolean night, boolean hell, boolean cave, double vol, double dt) {
        Composer.Mood want = !in ? Composer.Mood.MENU : hell ? Composer.Mood.BRASEIRO : cave ? Composer.Mood.CAVERNA : night ? Composer.Mood.NOITE : Composer.Mood.DIA;
        if (in) for (ClientEntity e : g.session.entities.values()) if (e.type.cat == EntityType.Cat.CHEFE && e.dead == 0 && g.session.me.dist2(e.x, e.y, e.z) < 45 * 45) want = Composer.Mood.CHEFE;
        String key = "musica_" + want + "_" + (want == Composer.Mood.DIA || want == Composer.Mood.NOITE ? piece % 3 : 0);
        boolean on = alGetSourcei(music, AL_SOURCE_STATE) == AL_PLAYING;
        if (on && playing.startsWith("musica_" + want)) {
            musicGain = Math.min(1, musicGain + dt * .5);
        } else if (on) {
            musicGain -= dt * .6;
            if (musicGain <= 0) {
                alSourceStop(music);
                pause = want == Composer.Mood.CHEFE ? 0 : 3;
            }
        } else {
            if (!playing.isEmpty()) {
                // acabou sozinha: respiro antes da proxima
                playing = "";
                piece++;
                pause = Math.max(pause, want == Composer.Mood.CHEFE || want == Composer.Mood.MENU ? 0 : 40);
            }
            pause -= dt;
            if (pause <= 0) start(key, want);
        }
        alSourcef(music, AL_GAIN, (float) Math.max(0, musicGain * vol * .7));
    }

    private void start(String key, Composer.Mood mood) {
        int[] b = buffers.get(key);
        float[][] v = b == null ? ready.remove(key) : null;
        if (b == null && v == null) {
            if (!loading.equals(key)) {
                loading = key;
                int n = key.charAt(key.length() - 1) - '0';
                forge.execute(() -> ready.put(key, new float[][]{Composer.compose(mood, 11 + n)}));
            }
            return;
        }
        if (b == null) {
            b = new int[]{buffer(v[0])};
            buffers.put(key, b);
        }
        loading = "";
        playing = key;
        pause = 0;
        musicGain = mood == Composer.Mood.CHEFE ? 1 : 0;
        alSourcei(music, AL_BUFFER, b[0]);
        alSourcei(music, AL_LOOPING, mood == Composer.Mood.CHEFE || mood == Composer.Mood.MENU ? AL_TRUE : AL_FALSE);
        alSourcePlay(music);
    }

    /** Quantos sons ja estao prontos. */
    public int prepared() { return ready.size() + buffers.size(); }
    public String nowPlaying() { return playing; }

    @Override
    public void close() {
        forge.shutdownNow();
        alcMakeContextCurrent(0);
        alcDestroyContext(context);
        alcCloseDevice(device);
    }
}
