// Paridade do motor C# com o golden do JS (defold/tests/golden.json, gerado por `node scripts/gen-golden.js`).
// Porta de defold/tests/run.lua. Uso (raiz do repo): mono /tmp/parity.exe [golden.json] [bundle.json]
using System;
using System.Collections.Generic;
using System.IO;
using Aethelgard;

public static class ParityRunner
{
    private static Dictionary<string, object> data;

    private static Dictionary<string, object> O(object o) { return Util.O(o); }
    private static List<object> L(object o) { return Util.L(o); }

    private static object Clone(object v) { return Util.DeepCopy(v); }

    private static double? NumOrNull(object v) { return v == null ? (double?)null : Util.Num(v); }

    // Normaliza o resultado para o formato do golden (sem null, reaction -> id, healed -> quantidades, sem chaves "target").
    private static object Norm(object v, string key)
    {
        if (v == null) return null;
        var d = v as Dictionary<string, object>;
        var l = v as List<object>;
        if (key == "reaction" && d != null) return Util.Get(d, "id");
        if (key == "healed" && l != null)
        {
            var a = new List<object>();
            foreach (object h in l) a.Add(Util.Get(h, "amount"));
            return a;
        }
        if (d != null)
        {
            var o = new Dictionary<string, object>();
            foreach (var kv in d)
            {
                if (kv.Key == "target") continue;
                object n = Norm(kv.Value, kv.Key);
                if (n != null) o[kv.Key] = n;
            }
            return o;
        }
        if (l != null)
        {
            var o = new List<object>();
            foreach (object x in l) o.Add(Norm(x, null));
            return o;
        }
        if (v is Func<double>) return null;
        return v;
    }

    private static bool IsEmpty(object v)
    {
        var d = v as Dictionary<string, object>; if (d != null) return d.Count == 0;
        var l = v as List<object>; if (l != null) return l.Count == 0;
        return false;
    }

    private static string Show(object v)
    {
        string s = MiniJson.Serialize(v);
        return s.Length > 120 ? s.Substring(0, 120) + "..." : s;
    }

    private static void Equal(object a, object b, string path, List<string> errs)
    {
        if (Util.IsNum(a) && Util.IsNum(b))
        {
            if (Math.Abs(Util.Num(a) - Util.Num(b)) > 1e-6) errs.Add(path + ": cs=" + Show(a) + " esperado=" + Show(b));
            return;
        }
        if (IsEmpty(a) && IsEmpty(b)) return; // {} e [] são equivalentes (como no Lua)
        var da = a as Dictionary<string, object>; var db = b as Dictionary<string, object>;
        var la = a as List<object>; var lb = b as List<object>;
        if (da != null && db != null)
        {
            foreach (var kv in da) { object o2; db.TryGetValue(kv.Key, out o2); Equal(kv.Value, o2, path + "." + kv.Key, errs); }
            foreach (var kv in db) if (!da.ContainsKey(kv.Key)) Equal(null, kv.Value, path + "." + kv.Key, errs);
            return;
        }
        if (la != null && lb != null)
        {
            int n = Math.Max(la.Count, lb.Count);
            for (int i = 0; i < n; i++) Equal(i < la.Count ? la[i] : null, i < lb.Count ? lb[i] : null, path + "." + (i + 1), errs);
            return;
        }
        if (a == null && b == null) return;
        if (a == null || b == null || a.GetType() != b.GetType() || !a.Equals(b)) errs.Add(path + ": cs=" + Show(a) + " esperado=" + Show(b));
    }

    private static List<object> Keys(object d) { return Util.SortedKeysList(d); }

    private static List<object> RunEco(Dictionary<string, object> sc)
    {
        var inv = Inventory.CreateInventory(NumOrNull(Util.Get(sc, "maxWeight")), NumOrNull(Util.Get(sc, "maxSlots")));
        var w = Util.Dict("copper", Util.Num(Util.Get(sc, "copper")));
        var outl = new List<object>();
        foreach (object so in L(sc["steps"]))
        {
            var s = O(so);
            string op = Util.Str(s, "op");
            string item = Util.Str(s, "item");
            double? qty = NumOrNull(Util.Get(s, "qty"));
            string rep = Util.Str(s, "rep");
            Dictionary<string, object> r;
            if (op == "add") r = Inventory.AddItem(inv, item, qty, data);
            else if (op == "remove") r = Inventory.RemoveItem(inv, item, qty);
            else if (op == "buy") r = Economy.BuyFromNpc(w, inv, item, qty, data, rep);
            else if (op == "sell") r = Economy.SellToNpc(w, inv, item, qty, data, rep);
            else if (op == "tax") r = Util.Dict("tax", Economy.CalculateAuctionTax(Util.Num(Util.Get(s, "amount")), rep, data));
            else if (op == "fmt") r = Util.Dict("text", Economy.FormatCurrency(Util.Num(Util.Get(s, "amount"))));
            else if (op == "toCopper") r = Util.Dict("copper", Economy.ToCopper(O(Util.Get(s, "value"))));
            else throw new Exception("op desconhecida: " + op);
            var snap = Util.Dict("slots", Clone(inv["slots"]), "weight", Inventory.GetTotalWeight(inv, data),
                "has", Inventory.HasItem(inv, item ?? "X", qty.HasValue ? qty.Value : 1), "copper", w["copper"]);
            outl.Add(Norm(Util.Dict("r", r, "snap", snap), null));
        }
        return outl;
    }

    private static List<object> RunSurv(Dictionary<string, object> sc)
    {
        var ch = Progression.CreateProgression();
        var st = Survival.CreateSurvival();
        var outl = new List<object>();
        foreach (object so in L(sc["steps"]))
        {
            var s = O(so);
            string op = Util.Str(s, "op");
            object r;
            if (op == "newProg") { ch = Progression.CreateProgression(); r = new Dictionary<string, object>(); }
            else if (op == "setProg") { foreach (var kv in O(s["fields"])) ch[kv.Key] = Clone(kv.Value); r = new Dictionary<string, object>(); }
            else if (op == "addXp") r = Progression.AddXp(ch, NumOrNull(Util.Get(s, "amount")));
            else if (op == "alloc") r = Progression.AllocateAttributePoint(ch, Util.Str(s, "attr"), NumOrNull(Util.Get(s, "amount")));
            else if (op == "tier") r = Util.Dict("tier", Progression.GetLevelTier(NumOrNull(Util.Get(s, "level"))));
            else if (op == "monXp") r = Util.Dict("xp", Progression.MonsterXp(Util.Num(Util.Get(s, "level")), Util.Str(s, "rarity"), Util.Num(Util.Get(s, "hero"))));
            else if (op == "xpNext") r = Util.Dict("xp", Progression.XpForNextLevel(Util.Num(Util.Get(s, "level"))));
            else if (op == "newSurv") { st = Survival.CreateSurvival(O(Util.Get(s, "opts"))); r = new Dictionary<string, object>(); }
            else if (op == "setSurv") { foreach (var kv in O(s["fields"])) st[kv.Key] = Clone(kv.Value); r = new Dictionary<string, object>(); }
            else if (op == "tick") { Survival.TickSurvival(st, NumOrNull(Util.Get(s, "dt")), O(Util.Get(s, "env"))); r = new Dictionary<string, object>(); }
            else if (op == "pen") r = Survival.GetPenalties(st);
            else if (op == "consume") r = Survival.ConsumeFoodOrPotion(st, Util.Str(s, "item"), data);
            else throw new Exception("op desconhecida: " + op);
            outl.Add(Norm(Util.Dict("r", r, "ch", Clone(ch), "st", Clone(st)), null));
        }
        return outl;
    }

    private static void FixUntil(Dictionary<string, object> e)
    {
        var sts = O(Util.Get(e, "statuses"));
        if (sts == null) return;
        foreach (var kv in sts)
        {
            var s = O(kv.Value);
            if (s.ContainsKey("until")) { s["expires"] = s["until"]; s.Remove("until"); }
        }
    }

    private static List<object> HpList(List<object> es) { var a = new List<object>(); foreach (object x in es) a.Add(Util.Get(x, "hp")); return a; }
    private static List<object> KeysList(List<object> es) { var a = new List<object>(); foreach (object x in es) a.Add(Keys(Util.Get(x, "statuses"))); return a; }

    private static List<object> RunScenario(Dictionary<string, object> sc)
    {
        string kind = Util.Str(sc, "kind");
        if (kind == "eco") return RunEco(sc);
        if (kind == "surv") return RunSurv(sc);
        var caster = O(Clone(sc["caster"]));
        var seq = new List<double>();
        foreach (object x in L(sc["rng"])) seq.Add(Util.Num(x));
        caster["rng"] = Util.SeqRng(seq);
        var tdef = O(sc["target"]);
        var target = Combat.SpawnMonster(data, Util.Str(tdef, "monster"));
        if (Util.Has(tdef, "equipment")) target["equipment"] = Clone(tdef["equipment"]);
        if (Util.Truthy(Util.Get(tdef, "carapaceBroken"))) O(target["state"])["carapaceBroken"] = true;
        if (Util.Has(tdef, "hp")) target["hp"] = tdef["hp"];
        if (Util.Has(tdef, "pos")) target["pos"] = Clone(tdef["pos"]);
        if (Util.Has(tdef, "facing")) target["facing"] = Clone(tdef["facing"]);
        var allies = L(Clone(Util.OrNewList(Util.Get(sc, "allies"))));
        var nearby = L(Clone(Util.OrNewList(Util.Get(sc, "nearby"))));
        FixUntil(caster);
        foreach (object a in allies) FixUntil(O(a));
        var outl = new List<object>();
        foreach (object so in L(sc["steps"]))
        {
            var s = O(so);
            string op = Util.Str(s, "op");
            Dictionary<string, object> who = Util.Str(s, "who") == "target" ? target : caster;
            double now = Util.Num(Util.Get(s, "now"));
            object r;
            if (op == "cast")
            {
                var o = O(Clone(Util.OrNew(Util.Get(s, "opts")))); o["allies"] = allies; o["nearby"] = nearby;
                r = Combat.CastSpell(data, caster, O(Db.Map(data, "spells")[Util.Str(s, "spell")]), target, now, o);
            }
            else if (op == "defeat") { Summons.RecordDefeat(caster, Util.Str(s, "monster")); r = new Dictionary<string, object>(); }
            else if (op == "tickSummons") r = Summons.TickSummons(data, caster, target, now);
            else if (op == "attack")
            {
                var o = O(Clone(Util.OrNew(Util.Get(s, "opts")))); o["allies"] = allies; o["nearby"] = nearby;
                r = Combat.PhysicalAttack(data, caster, target, o);
            }
            else if (op == "equip") r = Equipment.Equip(data, who, Util.Str(s, "item"));
            else if (op == "stats") r = Equipment.CombatStats(data, who);
            else if (op == "tick") { Statuses.Tick(who, now, Util.Num(Util.Get(s, "dt"), 1)); r = new Dictionary<string, object>(); }
            else if (op == "tickCurses")
            {
                Equipment.TickCurses(data, caster, Util.Num(Util.Get(s, "dt")));
                r = Util.Dict("vitality", Util.Get(caster, "attributes", "vitality"), "drained", Util.Get(caster, "curseState", "drained"));
            }
            else if (op == "onDeath") r = Util.Dict("pick", Equipment.OnDeath(data, caster, now, Util.RngOf(caster)), "blocked", Util.Get(caster, "blockedSpells"));
            else if (op == "canCraft") r = Crafting.CanCraft(data, caster, Util.Str(s, "recipe"));
            else if (op == "craft") r = Crafting.Craft(data, caster, Util.Str(s, "recipe"));
            else if (op == "use") r = Crafting.UseItem(data, caster, Util.Str(s, "item"), now);
            else throw new Exception("op desconhecida: " + op);

            var c = Util.Dict("hp", Util.Get(caster, "hp"), "mana", Util.Get(caster, "mana"));
            if (op == "craft" || op == "use") { c["inv"] = Util.Get(caster, "inventory"); c["copper"] = Util.Get(caster, "copper"); c["hyd"] = Util.Get(caster, "hydration"); }
            var np = new List<object>();
            foreach (object x in nearby) np.Add(Util.Has(x, "pos") ? Util.Get(x, "pos") : (object)0.0);
            var nau = new List<object>();
            foreach (object x in nearby) nau.Add(Keys(Util.Get(x, "auras")));
            var snap = Util.Dict("c", c, "t", Util.Dict("hp", target["hp"], "st", Keys(Util.Get(target, "statuses")), "au", Keys(Util.Get(target, "auras"))),
                "a", HpList(allies), "as", KeysList(allies), "cs", Keys(Util.Get(caster, "statuses")), "cp", Util.Get(caster, "pos"), "tp", Util.Get(target, "pos"),
                "sm", Util.Get(caster, "summons"), "n", HpList(nearby), "np", np, "nst", KeysList(nearby), "nau", nau);
            outl.Add(Norm(Util.Dict("r", r, "snap", snap), null));
        }
        return outl;
    }

    public static int Main(string[] args)
    {
        string goldenPath = args.Length > 0 ? args[0] : "defold/tests/golden.json";
        string bundlePath = args.Length > 1 ? args[1] : "defold/custom/aethelgard-db.json";
        data = Db.FromBundle(MiniJson.Parse(File.ReadAllText(bundlePath)));
        var golden = O(MiniJson.Parse(File.ReadAllText(goldenPath)));
        int fails = 0, total = 0;
        foreach (object sco in L(golden["scenarios"]))
        {
            var sc = O(sco);
            total++;
            var errs = new List<string>();
            try
            {
                var res = RunScenario(sc);
                var exp = L(sc["expected"]);
                for (int i = 0; i < exp.Count; i++) Equal(i < res.Count ? res[i] : null, exp[i], Util.Str(sc, "id") + "#" + (i + 1), errs);
            }
            catch (Exception ex) { errs.Add("erro: " + ex.GetType().Name + ": " + ex.Message + " " + ex.StackTrace.Split('\n')[0]); }
            if (errs.Count > 0)
            {
                fails++;
                if (fails <= 15)
                {
                    Console.WriteLine("FALHA " + Util.Str(sc, "id"));
                    for (int i = 0; i < Math.Min(3, errs.Count); i++) Console.WriteLine("   " + errs[i]);
                }
            }
        }
        Console.WriteLine(string.Format("C#: {0} cenarios, {1} falhas", total, fails));
        return fails == 0 ? 0 : 1;
    }
}
