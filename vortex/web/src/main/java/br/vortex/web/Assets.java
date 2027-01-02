package br.vortex.web;

/** Recursos do nucleo embutidos no JavaScript. */
@SuppressWarnings("deprecation")
public final class Assets implements org.teavm.classlib.ResourceSupplier {
    @Override
    public String[] supplyResources(org.teavm.classlib.ResourceSupplierContext c) { return new String[]{"drops.properties"}; }
}
