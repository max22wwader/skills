// Invocações (Convocar Sombra, Legião do Abismo). Porta de defold/aethelgard/summons.lua (fonte: src/summons.js).
// owner["summons"] = lista de { id, spellId, name, hp, maxHp, attack, element, attackInterval, expiresAt, nextActionAt, createdAt, source }
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Summons
    {
        public const double DefAttackInterval = 2, DefStatPercent = 0.4, DefHpPercentOfCaster = 0.25, DefAttackPercentOfMagic = 0.5, DefMaxActive = 1, DefCount = 1;

        // a || b do JS (0, null e false caem no padrão).
        private static double Orv(object a, double b)
        {
            if (a == null || (a is bool && !(bool)a)) return b;
            double d = Util.Num(a, b);
            return d == 0 ? b : d;
        }

        private static List<object> Alive(object list, double now)
        {
            var o = new List<object>();
            foreach (object s in Util.OrNewList(list))
                if (Util.Num(Util.Get(s, "hp")) > 0 && Util.Num(Util.Get(s, "expiresAt")) > now) o.Add(s);
            return o;
        }

        public static List<object> Active(Dictionary<string, object> owner, double now) { return Alive(Util.Get(owner, "summons"), now); }

        public static void RecordDefeat(Dictionary<string, object> owner, string monsterId)
        {
            var d = new List<object>(Util.OrNewList(Util.Get(owner, "defeated")));
            d.Add(monsterId);
            while (d.Count > 5) d.RemoveAt(0);
            owner["defeated"] = d;
        }

        public static Dictionary<string, object> LastDefeated(Dictionary<string, object> data, Dictionary<string, object> owner)
        {
            var list = Util.OrNewList(Util.Get(owner, "defeated"));
            if (list.Count == 0) return null;
            return Util.O(Util.Get(Db.Map(data, "monsters"), (string)list[list.Count - 1]));
        }

        public static bool CanSummon(Dictionary<string, object> data, Dictionary<string, object> owner, Dictionary<string, object> effect)
        {
            return Util.Str(effect, "source") != "defeated_creature" || LastDefeated(data, owner) != null;
        }

        private static int CountOf(List<object> summons, string spellId)
        {
            int n = 0;
            foreach (object s in summons) if (Util.Str(s, "spellId") == spellId) n++;
            return n;
        }

        public static Dictionary<string, object> Summon(Dictionary<string, object> data, Dictionary<string, object> caster, Dictionary<string, object> spell,
            Dictionary<string, object> effect, double now, double magic)
        {
            double duration = Orv(Util.Get(effect, "duration"), 30);
            int count = (int)Orv(Util.Get(effect, "count"), DefCount);
            double interval = Orv(Util.Get(effect, "attack_interval"), DefAttackInterval);
            var created = new List<object>();
            var summons = Alive(Util.Get(caster, "summons"), now);
            caster["summons"] = summons;
            string spellId = Util.Str(spell, "id");
            for (int n = 0; n < count; n++)
            {
                string name; double hp, attack; string element;
                if (Util.Str(effect, "source") == "defeated_creature")
                {
                    var m = LastDefeated(data, caster);
                    double pct = Orv(Util.Get(effect, "stat_percent"), DefStatPercent);
                    name = "Sombra de " + Util.Str(m, "name");
                    hp = Math.Max(1, Util.Round(Util.Num(Util.Get(m, "stats", "hp")) * pct));
                    attack = Math.Max(1, Util.Round(Math.Max(Util.Num(Util.Get(m, "stats", "attack")), Util.Num(Util.Get(m, "stats", "magic"))) * pct));
                    var prim = Util.L(Util.Get(m, "elements", "primary"));
                    element = (prim != null && prim.Count > 0 && prim[0] != null) ? (string)prim[0] : "ELEM_PHYSICAL";
                }
                else
                {
                    name = "Sombra do Abismo";
                    hp = Math.Max(1, Util.Round(Util.Num(Util.Get(caster, "stats", "hp")) * Orv(Util.Get(effect, "hp_percent_of_caster"), DefHpPercentOfCaster)));
                    attack = Math.Max(1, Util.Round(magic * Orv(Util.Get(effect, "attack_percent_of_magic"), DefAttackPercentOfMagic)));
                    string eel = Util.Str(effect, "element");
                    element = string.IsNullOrEmpty(eel) ? Util.Str(spell, "school") : eel;
                }
                double seq = Util.Num(Util.Get(caster, "summonSeq")) + 1;
                caster["summonSeq"] = seq;
                var s = Util.Dict("id", spellId + "#" + Util.NumStr(seq), "spellId", spellId, "name", name, "hp", hp, "maxHp", hp, "attack", attack,
                    "element", element, "attackInterval", interval, "expiresAt", now + duration, "nextActionAt", now + interval,
                    "createdAt", seq, "source", Util.Get(effect, "source"));
                summons.Add(s);
                created.Add(s["id"]);
            }
            double max = Orv(Util.Get(effect, "max_active"), DefMaxActive);
            double dismissed = 0;
            while (CountOf(summons, spellId) > max)
            {
                for (int i = 0; i < summons.Count; i++)
                {
                    if (Util.Str(summons[i], "spellId") == spellId) { summons.RemoveAt(i); break; }
                }
                dismissed++;
            }
            return Util.Dict("created", created, "dismissed", dismissed, "active", (double)CountOf(summons, spellId));
        }

        // Cada invocação ativa ataca o alvo a cada `attackInterval` s (nos instantes agendados, mesmo que `now` salte).
        public static List<object> TickSummons(Dictionary<string, object> data, Dictionary<string, object> owner, Dictionary<string, object> target, double now)
        {
            var log = new List<object>();
            var scale = Util.O(Util.Get(data, "raw", "elements", "multiplier_scale"));
            foreach (object so in new List<object>(Util.OrNewList(Util.Get(owner, "summons"))))
            {
                var s = Util.O(so);
                if (!(Util.Num(s["hp"]) > 0)) continue;
                while (Util.Num(target["hp"]) > 0 && Util.Num(s["nextActionAt"]) <= now && Util.Num(s["nextActionAt"]) < Util.Num(s["expiresAt"]))
                {
                    double mult = Combat.ElementMultiplier(Util.Str(s, "element"), target, scale, data);
                    double defense = Util.Has(target, "equipment") ? Util.Num(Equipment.CombatStats(data, target)["defense"]) : Util.Num(Util.Get(target, "stats", "defense"));
                    var r = Combat.ComputeDamage(data, Util.Num(s["attack"]), null, mult, null, defense, Util.RngOf(owner), null);
                    target["hp"] = Util.Num(target["hp"]) - r.Damage;
                    log.Add(Util.Dict("summon", s["id"], "damage", r.Damage, "isCrit", r.IsCrit, "at", s["nextActionAt"]));
                    s["nextActionAt"] = Util.Num(s["nextActionAt"]) + Util.Num(s["attackInterval"]);
                }
            }
            owner["summons"] = Alive(Util.Get(owner, "summons"), now);
            return log;
        }

        public static Dictionary<string, object> HitSummon(Dictionary<string, object> owner, string id, double damage)
        {
            Dictionary<string, object> s = null;
            foreach (object x in Util.OrNewList(Util.Get(owner, "summons"))) if (Util.Str(x, "id") == id) { s = Util.O(x); break; }
            if (s == null) return Util.Dict("ok", false, "reason", "invocacao_inexistente");
            double hp = Math.Max(0, Util.Num(s["hp"]) - damage);
            s["hp"] = hp;
            if (hp == 0) owner["summons"] = Util.OrNewList(Util.Get(owner, "summons")).FindAll(delegate (object x) { return !ReferenceEquals(x, s); });
            return Util.Dict("ok", true, "hp", hp, "dead", hp == 0);
        }

        // Quem o monstro ataca: o dono ou uma de suas invocações ativas (uniforme). Devolve { kind, id }.
        public static Dictionary<string, object> PickMonsterTarget(Dictionary<string, object> owner, double now, Func<double> rng = null)
        {
            rng = rng ?? Util.DefaultRng;
            var list = new List<object>();
            list.Add(Util.Dict("kind", "owner"));
            foreach (object s in Active(owner, now)) list.Add(Util.Dict("kind", "summon", "id", Util.Get(s, "id")));
            int idx = (int)Math.Min(list.Count - 1, Math.Floor(rng() * list.Count));
            return Util.O(list[idx]);
        }
    }
}
