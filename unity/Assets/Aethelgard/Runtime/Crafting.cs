// Inventário simples do personagem, receitas (incl. reforja de relíquia) e consumíveis.
// Porta de defold/aethelgard/crafting.lua (fonte: src/crafting.js). ch["inventory"] = { itemId: qty }.
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Crafting
    {
        public static double Qty(Dictionary<string, object> ch, string id) { return Util.Num(Util.Get(Util.Get(ch, "inventory"), id)); }

        public static void Add(Dictionary<string, object> ch, string id, double n)
        {
            var inv = Util.O(Util.Get(ch, "inventory"));
            if (inv == null) { inv = new Dictionary<string, object>(); ch["inventory"] = inv; }
            inv[id] = Qty(ch, id) + n;
        }

        private static void Take(Dictionary<string, object> ch, string id, double n)
        {
            var inv = Util.O(ch["inventory"]);
            double v = Util.Num(inv[id]) - n;
            if (v <= 0) inv.Remove(id); else inv[id] = v;
        }

        private static bool OwnsRelic(Dictionary<string, object> ch, string id)
        {
            if (Qty(ch, id) > 0) return true;
            foreach (var kv in Util.OrNew(Util.Get(ch, "equipment"))) if (kv.Value as string == id) return true;
            return false;
        }

        private static int RepIndex(Dictionary<string, object> data, string level)
        {
            var scale = Util.OrNewList(Util.Get(data, "raw", "factions", "reputation_scale"));
            for (int i = 0; i < scale.Count; i++) if (level != null && (scale[i] as string) == level) return i;
            return -1;
        }

        public static string RequiredReputation(Dictionary<string, object> data, Dictionary<string, object> recipe)
        {
            if (!Util.Has(recipe, "faction_id")) return null;
            var f = Util.Get(Db.Map(data, "factions"), Util.Str(recipe, "faction_id"));
            foreach (object b in Util.OrNewList(Util.Get(f, "benefits")))
                if (Util.Str(b, "recipe_id") == Util.Str(recipe, "id")) return Util.Str(b, "min_reputation");
            return null;
        }

        public static Dictionary<string, object> CanCraft(Dictionary<string, object> data, Dictionary<string, object> ch, string recipeId)
        {
            var r = Util.O(Util.Get(Db.Map(data, "recipes"), recipeId));
            if (r == null) return Util.Dict("ok", false, "reason", "receita_inexistente");
            string need = RequiredReputation(data, r);
            if (need != null && RepIndex(data, Util.Str(Util.Get(ch, "factionReputation"), Util.Str(r, "faction_id"))) < RepIndex(data, need))
                return Util.Dict("ok", false, "reason", "reputacao_insuficiente");
            string relicOut = Util.Str(Util.Get(r, "output"), "relic_id");
            if (relicOut != null && Util.Truthy(Util.Get(Util.Get(ch, "reforged"), relicOut))) return Util.Dict("ok", false, "reason", "ja_reforjada");
            if (Util.Num(Util.Get(ch, "copper")) < Util.Num(Util.Get(r, "fee_copper"))) return Util.Dict("ok", false, "reason", "cobre_insuficiente");
            foreach (object g in Util.OrNewList(Util.Get(r, "ingredients")))
            {
                string iid = Util.Str(g, "item_id");
                if (Util.StartsWith(iid, "RELIC_"))
                {
                    if (!OwnsRelic(ch, iid)) return Util.Dict("ok", false, "reason", "falta:" + iid);
                }
                else if (Qty(ch, iid) < Util.Num(Util.Get(g, "qty")))
                {
                    return Util.Dict("ok", false, "reason", "falta:" + iid);
                }
            }
            return Util.Dict("ok", true);
        }

        public static Dictionary<string, object> Craft(Dictionary<string, object> data, Dictionary<string, object> ch, string recipeId)
        {
            var chk = CanCraft(data, ch, recipeId);
            if (!(bool)chk["ok"]) return chk;
            var r = Util.O(Db.Map(data, "recipes")[recipeId]);
            ch["copper"] = Util.Num(Util.Get(ch, "copper")) - Util.Num(Util.Get(r, "fee_copper"));
            foreach (object g in Util.OrNewList(Util.Get(r, "ingredients")))
                if (!Util.StartsWith(Util.Str(g, "item_id"), "RELIC_")) Take(ch, Util.Str(g, "item_id"), Util.Num(Util.Get(g, "qty")));
            var output = Util.O(r["output"]);
            if (Util.Has(output, "relic_id"))
            {
                var rf = Util.O(Util.Get(ch, "reforged"));
                if (rf == null) { rf = new Dictionary<string, object>(); ch["reforged"] = rf; }
                rf[Util.Str(output, "relic_id")] = true;
                return Util.Dict("ok", true, "reforged", output["relic_id"]);
            }
            Add(ch, Util.Str(output, "item_id"), Util.Num(Util.Get(output, "qty")));
            return Util.Dict("ok", true, "produced", Util.Dict("item_id", Util.Get(output, "item_id"), "qty", Util.Get(output, "qty")));
        }

        public static Dictionary<string, object> UseItem(Dictionary<string, object> data, Dictionary<string, object> ch, string itemId, double now = 0)
        {
            var it = Util.O(Util.Get(Db.Map(data, "items"), itemId));
            if (it == null || !Util.Has(it, "effect")) return Util.Dict("ok", false, "reason", "sem_efeito");
            if (Qty(ch, itemId) < 1) return Util.Dict("ok", false, "reason", "sem_item");
            var e = Util.O(it["effect"]);
            double healMult = 1;
            if (Util.Has(ch, "equipment")) healMult = Util.Num(Equipment.CombatStats(data, ch)["potionHealMultiplier"]);
            var o = Util.Dict("ok", true);
            if (Util.Has(e, "restore_hp"))
            {
                double mult = Util.Str(it, "type") == "potion" ? healMult : 1;
                double amount = Util.Round(Util.Num(Util.Get(e, "restore_hp")) * mult);
                double before = Util.Num(Util.Get(ch, "hp"));
                double nh = Math.Min(Util.Num(Util.Get(ch, "stats", "hp")), before + amount);
                ch["hp"] = nh;
                o["healed"] = nh - before;
            }
            if (Util.Has(e, "restore_mana"))
            {
                double b = Util.Num(Util.Get(ch, "mana"));
                double nm = Math.Min(Util.Num(Util.Get(ch, "stats", "mana")), b + Util.Num(Util.Get(e, "restore_mana")));
                ch["mana"] = nm;
                o["mana"] = nm - b;
            }
            if (Util.Has(e, "thirst_restore_percent")) ch["hydration"] = Math.Min(1, Util.Num(Util.Get(ch, "hydration"), 1) + Util.Num(Util.Get(e, "thirst_restore_percent")));
            if (Util.Has(e, "hunger_restore_percent")) ch["satiety"] = Math.Min(1, Util.Num(Util.Get(ch, "satiety")) + Util.Num(Util.Get(e, "hunger_restore_percent")));
            if (Util.Has(e, "hp_regen_per_sec")) Statuses.AddStatus(ch, "food_regen", Util.Dict("expires", now + 600, "regenFlatPerSec", Util.Get(e, "hp_regen_per_sec")));
            if (Util.Has(e, "night_vision_seconds")) Statuses.AddStatus(ch, "night_vision", Util.Dict("expires", now + Util.Num(Util.Get(e, "night_vision_seconds"))));
            string cure = Util.Str(e, "cure");
            var sts = Util.O(Util.Get(ch, "statuses"));
            if (cure != null && sts != null) sts.Remove(cure);
            Take(ch, itemId, 1);
            return o;
        }
    }
}
