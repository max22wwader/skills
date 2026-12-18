// Inventário com slots, pilhas e peso. Porta de defold/aethelgard/inventory.lua (fonte: src/inventory.js).
// inv = { maxWeight, maxSlots, slots = [ { itemId, qty }, ... ] }
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Inventory
    {
        public const double DefaultWeight = 1;
        public const double DefaultMaxStack = 99;

        private static bool IsInt(double? n) { return n.HasValue && n.Value == Math.Floor(n.Value); }

        public static Dictionary<string, object> CreateInventory(double? maxWeight = null, double? maxSlots = null)
        {
            return Util.Dict("maxWeight", maxWeight.HasValue ? maxWeight.Value : 100, "maxSlots", maxSlots.HasValue ? maxSlots.Value : 30, "slots", new List<object>());
        }

        public static Dictionary<string, object> Lookup(Dictionary<string, object> db, string itemId)
        {
            if (itemId == null) return null;
            var it = Util.O(Util.Get(Db.Map(db, "items"), itemId));
            if (it != null) return it;
            return Util.O(Util.Get(Db.Map(db, "relics"), itemId));
        }

        private static bool IsCurrency(Dictionary<string, object> db, string id) { return id != null && Util.Has(Db.Map(db, "currencies"), id); }
        private static bool IsUnique(Dictionary<string, object> def) { return def != null && Util.Get(def, "unique_per_server") is bool && (bool)def["unique_per_server"]; }
        private static bool IsStackable(Dictionary<string, object> def) { return def != null && Util.Get(def, "stackable") is bool && (bool)def["stackable"] && !IsUnique(def); }

        private static double WeightOf(Dictionary<string, object> def)
        {
            object w = Util.Get(def, "weight");
            if (Util.IsNum(w) && Util.Num(w) >= 0) return Util.Num(w);
            return DefaultWeight;
        }

        private static double MaxStackOf(Dictionary<string, object> def)
        {
            if (!IsStackable(def)) return 1;
            object m = Util.Get(def, "max_stack");
            if (Util.IsNum(m) && Util.Num(m) == Math.Floor(Util.Num(m)) && Util.Num(m) > 0) return Util.Num(m);
            return DefaultMaxStack;
        }

        public static double GetItemCount(Dictionary<string, object> inv, string itemId)
        {
            double n = 0;
            foreach (object s in Util.OrNewList(Util.Get(inv, "slots"))) if (Util.Str(s, "itemId") == itemId) n += Util.Num(Util.Get(s, "qty"));
            return n;
        }

        public static bool HasItem(Dictionary<string, object> inv, string itemId, double qty = 1) { return GetItemCount(inv, itemId) >= qty; }

        public static double GetTotalWeight(Dictionary<string, object> inv, Dictionary<string, object> db)
        {
            double w = 0;
            foreach (object s in Util.OrNewList(Util.Get(inv, "slots"))) w += WeightOf(Lookup(db, Util.Str(s, "itemId"))) * Util.Num(Util.Get(s, "qty"));
            return w;
        }

        private static double SlotsNeeded(Dictionary<string, object> inv, string itemId, double qty, double max)
        {
            double room = 0;
            foreach (object s in Util.OrNewList(Util.Get(inv, "slots"))) if (Util.Str(s, "itemId") == itemId) room += max - Util.Num(Util.Get(s, "qty"));
            double rest = Math.Max(0, qty - room);
            return Math.Ceiling(rest / max);
        }

        // Tudo ou nada: se não couber (peso/slots), nada é alterado.
        public static Dictionary<string, object> AddItem(Dictionary<string, object> inv, string itemId, double? qtyN, Dictionary<string, object> db)
        {
            if (!IsInt(qtyN) || qtyN.Value <= 0) return Util.Dict("ok", false, "reason", "quantidade_invalida");
            double qty = qtyN.Value;
            if (IsCurrency(db, itemId)) return Util.Dict("ok", false, "reason", "moeda_vai_para_carteira");
            var def = Lookup(db, itemId);
            if (def == null) return Util.Dict("ok", false, "reason", "item_inexistente");
            if (IsUnique(def) && (qty > 1 || GetItemCount(inv, itemId) > 0)) return Util.Dict("ok", false, "reason", "item_unico");
            if (GetTotalWeight(inv, db) + WeightOf(def) * qty > Util.Num(Util.Get(inv, "maxWeight"))) return Util.Dict("ok", false, "reason", "peso_excedido");
            double max = MaxStackOf(def);
            var slots = Util.L(inv["slots"]);
            if (slots.Count + SlotsNeeded(inv, itemId, qty, max) > Util.Num(Util.Get(inv, "maxSlots"))) return Util.Dict("ok", false, "reason", "sem_espaco");
            double rest = qty;
            foreach (object so in slots)
            {
                if (rest == 0) break;
                var s = Util.O(so);
                double sq = Util.Num(s["qty"]);
                if (Util.Str(s, "itemId") == itemId && sq < max)
                {
                    double n = Math.Min(rest, max - sq);
                    s["qty"] = sq + n;
                    rest -= n;
                }
            }
            while (rest > 0)
            {
                double n = Math.Min(rest, max);
                slots.Add(Util.Dict("itemId", itemId, "qty", n));
                rest -= n;
            }
            return Util.Dict("ok", true, "added", qty);
        }

        // Tudo ou nada. Retira das últimas pilhas primeiro.
        public static Dictionary<string, object> RemoveItem(Dictionary<string, object> inv, string itemId, double? qtyN)
        {
            if (!IsInt(qtyN) || qtyN.Value <= 0) return Util.Dict("ok", false, "reason", "quantidade_invalida");
            double qty = qtyN.Value;
            if (GetItemCount(inv, itemId) < qty) return Util.Dict("ok", false, "reason", "quantidade_insuficiente");
            double rest = qty;
            var slots = Util.L(inv["slots"]);
            for (int i = slots.Count - 1; i >= 0 && rest > 0; i--)
            {
                var s = Util.O(slots[i]);
                if (Util.Str(s, "itemId") == itemId)
                {
                    double n = Math.Min(rest, Util.Num(s["qty"]));
                    s["qty"] = Util.Num(s["qty"]) - n;
                    rest -= n;
                    if (Util.Num(s["qty"]) == 0) slots.RemoveAt(i);
                }
            }
            return Util.Dict("ok", true, "removed", qty);
        }
    }
}
