package br.vortex.client.map;

import java.io.IOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** Folhas do mapa numa pasta. */
public record Folder(Path dir) implements Shelf {
    @Override
    public boolean has(String name) { return Files.exists(dir.resolve(name)); }

    @Override
    public byte[] get(String name) throws IOException { return Files.readAllBytes(dir.resolve(name)); }

    @Override
    public void put(String name, byte[] b) throws IOException {
        Files.createDirectories(dir);
        Path f = dir.resolve(name), t = dir.resolve(name + ".tmp");
        Files.write(t, b);
        try {
            Files.move(t, f, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(t, f, StandardCopyOption.REPLACE_EXISTING);
        }
    }
}
