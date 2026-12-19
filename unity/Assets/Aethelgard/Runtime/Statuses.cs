// Efeitos de status das reações elementais. Porta de defold/aethelgard/statuses.lua (fonte: src/statuses.js).
// Tempo em segundos (now). O campo JS `until` vira `expires`. Entidades são Dictionary<string,object>.
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Statuses
    {
        public static Dictionary<string, object> AddStatus(Dictionary<string, object> entity, string name, Dictionary<string, object> props)
        {
            var sts = Util.O(Util.Get(entity, "statuses"));
            if (sts == null) { sts = new Dictionary<string, object>(); entity["statuses"] = sts; }
            var s = Util.ShallowCopy(props);
            if (!s.ContainsKey("debuff")) s["debuff"] = false;
            sts[name] = s;
            return s;
        }

        public static Dictionary<string, object> GetStatus(Dictionary<string, object> entity, string name, double now)
        {
            var s = Util.O(Util.Get(Util.Get(entity, "statuses"), name));
            if (s != null && Util.Num(Util.Get(s, "expires")) > now) return s;
            return null;
        }

        public static int CleanseDebuffs(Dictionary<string, object> entity)
        {
            int n = 0;
            var sts = Util.O(Util.Get(entity, "statuses"));
            if (sts == null) return 0;
            foreach (string k in new List<string>(sts.Keys))
            {
                if (Util.Truthy(Util.Get(sts[k], "debuff"))) { sts.Remove(k); n++; }
            }
            return n;
        }

        public static bool IsStealthed(Dictionary<string, object> e, double now) { return GetStatus(e, "stealth", now) != null; }

        public static bool BreakStealth(Dictionary<string, object> e)
        {
            var sts = Util.O(Util.Get(e, "statuses"));
            if (sts != null && sts.ContainsKey("stealth")) { sts.Remove("stealth"); return true; }
            return false;
        }

        public static bool IsImmobilized(Dictionary<string, object> e, double now) { return GetStatus(e, "frozen", now) != null; }
        public static bool CanDodge(Dictionary<string, object> e, double now) { return !IsImmobilized(e, now) && GetStatus(e, "mud_locked", now) == null; }
        public static bool CanHitAtRange(Dictionary<string, object> e, double now) { return GetStatus(e, "blinded", now) == null; }

        public static double MoveSpeedMultiplier(Dictionary<string, object> e, double now)
        {
            if (IsImmobilized(e, now)) return 0;
            var s = GetStatus(e, "slowed", now);
            if (s != null) return 1 - Util.Num(Util.Get(s, "slowPercent"));
            return 1;
        }

        public static double ArmorShredMultiplier(Dictionary<string, object> e, double now)
        {
            var s = GetStatus(e, "armor_shred", now);
            if (s != null) return 1 - Util.Num(Util.Get(s, "armorShred"));
            return 1;
        }

        public static double MagicDefenseMultiplier(Dictionary<string, object> e, double now)
        {
            var s = GetStatus(e, "corrupted", now);
            if (s != null) return 1 - Util.Num(Util.Get(s, "magicDefenseReduction"));
            return 1;
        }

        // Avança o tempo: regeneração, sangramento e remoção de status expirados.
        public static void Tick(Dictionary<string, object> entity, double now, double dt = 1)
        {
            object mxo = Util.Get(entity, "stats", "hp");
            double max = mxo != null ? Util.Num(mxo) : Util.Num(Util.Get(entity, "hp"));
            var sts = Util.O(Util.Get(entity, "statuses"));
            if (sts == null) return;
            foreach (string k in new List<string>(sts.Keys))
            {
                var s = Util.O(sts[k]);
                if (Util.Num(Util.Get(s, "expires")) <= now) { sts.Remove(k); continue; }
                double hp = Util.Num(Util.Get(entity, "hp"));
                if (Util.Has(s, "regenPercentPerSec")) hp = Math.Min(max, hp + Util.Round(max * Util.Num(Util.Get(s, "regenPercentPerSec")) * dt));
                if (Util.Has(s, "regenFlatPerSec")) hp = Math.Min(max, hp + Util.Round(Util.Num(Util.Get(s, "regenFlatPerSec")) * dt));
                if (Util.Has(s, "dotPerSec")) hp = hp - Util.Round(Util.Num(Util.Get(s, "dotPerSec")) * dt);
                entity["hp"] = hp;
            }
        }

        // Aplica o efeito da reação. Devolve a lista de efeitos (objetos com "type").
        public static List<object> ApplyReactionEffects(Dictionary<string, object> reaction, Dictionary<string, object> caster, Dictionary<string, object> target,
            double now, double damage, List<object> allies, List<object> nearby)
        {
            var o = new List<object>();
            if (reaction == null) return o;
            allies = allies ?? new List<object>();
            nearby = nearby ?? new List<object>();
            double untilT = now + Util.Num(Util.Get(reaction, "duration_seconds"));
            string eff = Util.Str(reaction, "effect");
            if (eff == "area_shock")
            {
                // Vizinhos com posição só são atingidos dentro do raio; sem posição, comportamento antigo (todos).
                var hit = new List<object>();
                double radius = Util.Num(Util.Get(reaction, "radius_m"), double.PositiveInfinity);
                foreach (object n in nearby)
                {
                    var op = Util.O(Util.Get(n, "pos"));
                    var tp = Util.O(Util.Get(target, "pos"));
                    bool inside = !(op != null && tp != null)
                        || Math.Sqrt(Math.Pow(Util.Num(op["x"]) - Util.Num(tp["x"]), 2) + Math.Pow(Util.Num(op["y"]) - Util.Num(tp["y"]), 2)) <= radius;
                    if (inside) hit.Add(n);
                }
                AddStatus(target, "shocked", Util.Dict("expires", untilT, "debuff", true));
                foreach (object t in hit) AddStatus(Util.O(t), "shocked", Util.Dict("expires", untilT, "debuff", true));
                o.Add(Util.Dict("type", "area_shock", "radius_m", Util.Get(reaction, "radius_m"), "targets", 1.0 + hit.Count));
            }
            else if (eff == "freeze")
            {
                AddStatus(target, "frozen", Util.Dict("expires", untilT, "debuff", true, "shatterAvailable", true, "shatterBonus", Util.Get(reaction, "shatter_bonus")));
                o.Add(Util.Dict("type", "freeze", "seconds", Util.Get(reaction, "duration_seconds")));
            }
            else if (eff == "area_fire")
            {
                o.Add(Util.Dict("type", "area_fire", "knockback", Util.Truthy(Util.Get(reaction, "knockback"))));
            }
            else if (eff == "slow")
            {
                AddStatus(target, "slowed", Util.Dict("expires", untilT, "debuff", true, "slowPercent", Util.Get(reaction, "slow_percent")));
                AddStatus(target, "mud_locked", Util.Dict("expires", untilT, "debuff", true));
                o.Add(Util.Dict("type", "slow", "slowPercent", Util.Get(reaction, "slow_percent")));
            }
            else if (eff == "blind")
            {
                AddStatus(target, "blinded", Util.Dict("expires", untilT, "debuff", true));
                o.Add(Util.Dict("type", "blind", "seconds", Util.Get(reaction, "duration_seconds")));
            }
            else if (eff == "overgrowth")
            {
                object regen = Util.Get(reaction, "ally_hp_regen_percent_per_sec");
                AddStatus(caster, "regen", Util.Dict("expires", untilT, "regenPercentPerSec", regen));
                foreach (object a in allies) AddStatus(Util.O(a), "regen", Util.Dict("expires", untilT, "regenPercentPerSec", regen));
                o.Add(Util.Dict("type", "overgrowth", "allies", 1.0 + allies.Count));
            }
            else if (eff == "purify")
            {
                double removed = CleanseDebuffs(caster);
                foreach (object a in allies) removed += CleanseDebuffs(Util.O(a));
                o.Add(Util.Dict("type", "purify", "removed", removed));
            }
            else if (eff == "corrupt")
            {
                AddStatus(target, "corrupted", Util.Dict("expires", untilT, "debuff", true, "magicDefenseReduction", Util.Get(reaction, "magic_defense_reduction")));
                double leech = Util.Round(damage * Util.Num(Util.Get(reaction, "mana_leech_percent")));
                double cap = double.PositiveInfinity;
                object cm = Util.Get(caster, "stats", "mana");
                if (cm != null) cap = Util.Num(cm);
                caster["mana"] = Math.Min(cap, Util.Num(Util.Get(caster, "mana")) + leech);
                o.Add(Util.Dict("type", "corrupt", "manaLeeched", leech));
            }
            else if (eff == "shatter_resonance")
            {
                AddStatus(target, "armor_shred", Util.Dict("expires", untilT, "debuff", true, "armorShred", Util.Get(reaction, "armor_shred")));
                o.Add(Util.Dict("type", "armor_shred", "percent", Util.Get(reaction, "armor_shred")));
            }
            else if (eff == "stellar_collapse")
            {
                o.Add(Util.Dict("type", "pull"));
            }
            else if (eff == "dimension_drain")
            {
                AddStatus(target, "silenced", Util.Dict("expires", untilT, "debuff", true));
                double burned = 0;
                object tm = Util.Get(target, "mana");
                double tsm = Util.Num(Util.Get(target, "stats", "mana"));
                if (tm != null && Util.Has(Util.Get(target, "stats"), "mana") && tsm != 0)
                {
                    burned = Math.Min(Util.Num(tm), Util.Round(tsm * Util.Num(Util.Get(reaction, "mana_burn_percent"))));
                    target["mana"] = Util.Num(tm) - burned;
                }
                o.Add(Util.Dict("type", "dimension_drain", "manaBurned", burned));
            }
            else if (eff == "nightmare")
            {
                AddStatus(target, "blinded", Util.Dict("expires", untilT, "debuff", true));
                o.Add(Util.Dict("type", "fear_or_blind", "seconds", Util.Get(reaction, "duration_seconds")));
            }
            return o;
        }
    }
}
