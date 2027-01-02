package br.vortex;

import static org.junit.jupiter.api.Assertions.*;

import br.vortex.item.Item;
import br.vortex.item.ItemStack;
import br.vortex.item.Items;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** O texto da forja diz exatamente o que o proximo nivel muda. */
class GainsTest {
    @ParameterizedTest
    @CsvSource({"espada_ferro,0", "espada_ferro,1", "espada_ferro,4", "picareta_ferro,0", "picareta_ferro,3", "machado_ferro,2", "peitoral_ferro,0", "peitoral_ferro,1", "peitoral_ferro,2", "escudo_ferro,0"})
    void t78_dizOQueMuda(String key, int plus) {
        ItemStack a = new ItemStack(Items.get(key), 1, 0, plus), b = new ItemStack(a.item(), 1, 0, plus + 1);
        String t = a.gains();
        assertTrue(t.endsWith("Resistência " + a.maxWear() + " → " + b.maxWear()), t);
        assertEquals(b.armor() > a.armor() && a.item().slot >= 0, t.contains("Defesa " + a.armor() + " → " + b.armor()), t);
        assertEquals(key.startsWith("picareta") || key.startsWith("machado"), t.contains("Rapidez +" + plus * 10 + "% → +" + (plus * 10 + 10) + "%"), t);
        assertEquals(a.item().damage > 0 && a.item().slot < 0, t.contains("Dano "), t);
        assertFalse(t.contains(","  + "0 "), t);
    }

    @Test
    void t78_nadaNoAugeNemNoQueNaoSeAprimora() {
        for (Item i : Items.all()) {
            assertEquals("", new ItemStack(i, 1, 0, 5).gains());
            if (i.durability == 0) assertEquals("", new ItemStack(i, 1).gains());
            else assertFalse(new ItemStack(i, 1).gains().isEmpty(), i.key);
        }
    }
}
