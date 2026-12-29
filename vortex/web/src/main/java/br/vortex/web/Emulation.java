package br.vortex.web;

import org.teavm.extension.spi.substitution.SimpleSubstitutionPolicy;
import org.teavm.extension.spi.substitution.SubstitutionSink;

/** Classes do Java que o TeaVM nao traz e o jogo usa. */
public final class Emulation extends SimpleSubstitutionPolicy {
    @Override
    public void contribute(SubstitutionSink s) { s.selectClasses(n -> n.equals("java.util.SplittableRandom") || n.equals("java.util.concurrent.ConcurrentLinkedQueue")).packagePrefix("br.vortex.web.emu.").simpleNamePrefix("T"); }
}
