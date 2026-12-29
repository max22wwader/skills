package br.vortex.net;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;

/**
 * Quem e o jogador, sem conta nem senha: um par de chaves Ed25519 criado no computador dele.
 * O servidor recebe so a chave publica e pede uma assinatura nova a cada entrada; o segredo nunca viaja.
 */
public final class Identity {
    private static final byte[] PURPOSE = "VORTEX-ENTRADA-1".getBytes(StandardCharsets.US_ASCII);
    private final PrivateKey secret;
    private final byte[] open;

    private Identity(PrivateKey secret, byte[] open) {
        this.secret = secret;
        this.open = open;
    }

    public static Identity create() {
        try {
            KeyPair k = KeyPairGenerator.getInstance("Ed25519").generateKeyPair();
            return new Identity(k.getPrivate(), k.getPublic().getEncoded());
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Java sem Ed25519", e);
        }
    }

    /** Le o que save() gravou; null se nao for uma identidade inteira e coerente. */
    public static Identity parse(String s) {
        try {
            String[] p = s.split("\\.");
            if (p.length != 2) return null;
            Identity i = new Identity(KeyFactory.getInstance("Ed25519").generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(p[0]))), Base64.getDecoder().decode(p[1]));
            return verify(i.open, PURPOSE, i.sign(PURPOSE)) ? i : null;
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            return null;
        }
    }

    /** Texto para o arquivo de opcoes. Contem o segredo. */
    public String save() { return Base64.getEncoder().encodeToString(secret.getEncoded()) + "." + Base64.getEncoder().encodeToString(open); }

    public byte[] open() { return open.clone(); }

    public byte[] sign(byte[] challenge) {
        try {
            Signature s = Signature.getInstance("Ed25519");
            s.initSign(secret);
            s.update(PURPOSE);
            s.update(challenge);
            return s.sign();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Tudo aqui vem da rede: qualquer entrada torta e apenas uma assinatura invalida. */
    public static boolean verify(byte[] open, byte[] challenge, byte[] proof) {
        try {
            Signature s = Signature.getInstance("Ed25519");
            s.initVerify(KeyFactory.getInstance("Ed25519").generatePublic(new X509EncodedKeySpec(open)));
            s.update(PURPOSE);
            s.update(challenge);
            return s.verify(proof);
        } catch (GeneralSecurityException | RuntimeException e) {
            return false;
        }
    }
}
