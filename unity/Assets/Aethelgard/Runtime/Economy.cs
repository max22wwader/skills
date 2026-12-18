// Economia em Cobre (100 C = 1 P, 10.000 C = 1 O). Porta de defold/aethelgard/economy.lua (fonte: src/economy.js).
// wallet = { copper }.
using System;
using System.Collections.Generic;
using System.Globalization;

namespace Aethelgard
{
    public static class Economy
    {
        public const double CopperPerSilver = 100;
        public const double CopperPerGold = 10000;
        public const double SellRatio = 0.5;
        private const double DefaultAuctionTax = 0.05;
        private const double DefaultMerchantTax = 0.02;
        private static readonly string[] DefaultScale = { "inimigo_publico", "desconhecido", "visitante", "conhecido", "respeitado", "honrado", "heroi" };

        private static bool IsInt(double? n) { return n.HasValue && n.Value == Math.Floor(n.Value); }

        public static double ToCopper(Dictionary<string, object> t)
        {
            return Util.Num(Util.Get(t, "gold")) * CopperPerGold + Util.Num(Util.Get(t, "silver")) * CopperPerSilver + Util.Num(Util.Get(t, "copper"));
        }

        public static string FormatCurrency(double copper)
        {
            double c = Math.Max(0, Math.Floor(copper));
            double g = Math.Floor(c / CopperPerGold);
            double s = Math.Floor((c % CopperPerGold) / CopperPerSilver);
            double r = c % CopperPerSilver;
            var parts = new List<string>();
            if (g > 0) parts.Add(g.ToString("F0", CultureInfo.InvariantCulture) + " O");
            if (s > 0) parts.Add(s.ToString("F0", CultureInfo.InvariantCulture) + " P");
            if (r > 0 || parts.Count == 0) parts.Add(r.ToString("F0", CultureInfo.InvariantCulture) + " C");
            return string.Join(" ", parts.ToArray());
        }

        public static double? BuyPrice(Dictionary<string, object> def)
        {
            object v = Util.Get(def, "value_copper");
            if (Util.IsNum(v) && Util.Num(v) > 0) return Util.Num(v);
            return null;
        }

        public static double? SellPrice(Dictionary<string, object> def)
        {
            double? p = BuyPrice(def);
            if (p == null) return null;
            return Math.Max(1, Math.Floor(p.Value * SellRatio));
        }

        private static bool IsCoin(Dictionary<string, object> db, string id) { return id != null && Util.Has(Db.Map(db, "currencies"), id); }

        public static Dictionary<string, object> BuyFromNpc(Dictionary<string, object> wallet, Dictionary<string, object> inv, string itemId, double? qtyN, Dictionary<string, object> db, string merchantRep = null)
        {
            if (!IsInt(qtyN) || qtyN.Value <= 0) return Util.Dict("ok", false, "reason", "quantidade_invalida");
            double qty = qtyN.Value;
            if (IsCoin(db, itemId)) return Util.Dict("ok", false, "reason", "item_nao_negociavel");
            var def = Inventory.Lookup(db, itemId);
            if (def == null) return Util.Dict("ok", false, "reason", "item_inexistente");
            double? unit = BuyPrice(def);
            if (unit == null) return Util.Dict("ok", false, "reason", "item_nao_negociavel");
            double total = unit.Value * qty;
            if (Util.Num(wallet["copper"]) < total) return Util.Dict("ok", false, "reason", "saldo_insuficiente");
            var r = Inventory.AddItem(inv, itemId, qty, db);
            if (!(bool)r["ok"]) return r;
            wallet["copper"] = Util.Num(wallet["copper"]) - total;
            return Util.Dict("ok", true, "spent", total);
        }

        public static Dictionary<string, object> SellToNpc(Dictionary<string, object> wallet, Dictionary<string, object> inv, string itemId, double? qtyN, Dictionary<string, object> db, string merchantRep = null)
        {
            if (!IsInt(qtyN) || qtyN.Value <= 0) return Util.Dict("ok", false, "reason", "quantidade_invalida");
            double qty = qtyN.Value;
            if (IsCoin(db, itemId)) return Util.Dict("ok", false, "reason", "item_nao_negociavel");
            var def = Inventory.Lookup(db, itemId);
            if (def == null) return Util.Dict("ok", false, "reason", "item_inexistente");
            double? unit = SellPrice(def);
            if (unit == null) return Util.Dict("ok", false, "reason", "item_nao_negociavel");
            var r = Inventory.RemoveItem(inv, itemId, qty);
            if (!(bool)r["ok"]) return r;
            wallet["copper"] = Util.Num(wallet["copper"]) + unit.Value * qty;
            return Util.Dict("ok", true, "earned", unit.Value * qty);
        }

        private static int IndexOf(IList<object> list, string v)
        {
            for (int i = 0; i < list.Count; i++) if (v != null && (list[i] as string) == v) return i;
            return -1;
        }

        // Taxa de leilão: 5%, ou 2% com reputação 'honrado' ou melhor. Arredonda para cima.
        public static double CalculateAuctionTax(double amountCopper, string merchantRep, Dictionary<string, object> db)
        {
            var scale = Util.L(Util.Get(db, "raw", "factions", "reputation_scale"));
            if (scale == null) { scale = new List<object>(); foreach (string s in DefaultScale) scale.Add(s); }
            var svc = Util.O(Util.Get(Util.Get(db, "raw", "recipes", "services"), "SERVICE_AUCTION_TAX"));
            double baseRate = Util.Num(Util.Get(svc, "percent"), DefaultAuctionTax);
            double reduced = Util.Num(Util.Get(svc, "percent_with_merchants"), DefaultMerchantTax);
            int idx = IndexOf(scale, merchantRep);
            double rate = (idx != -1 && idx >= IndexOf(scale, "honrado")) ? reduced : baseRate;
            return Math.Ceiling(Math.Max(0, amountCopper) * rate);
        }
    }
}
