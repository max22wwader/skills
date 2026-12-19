// Equipamentos e relíquias: requisitos, atributos, resistências, bônus e maldições.
// Porta de defold/aethelgard/equipment.lua (fonte: src/equipment.js).
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Equipment
    {
        private static bool IsRelic(Dictionary<string, object> it) { return it != null && Util.StartsWith(Util.Str(it, "id"), "RELIC_"); }
        private static Dictionary<string, object> CurseOf(Dictionary<string, object> it) { return IsRelic(it) ? Util.O(Util.Get(it, "curse")) : null; }

        public static Dictionary<string, object> ItemOf(Dictionary<string, object> data, string id)
        {
            if (id == null) return null;
            var it = Util.O(Util.Get(Db.Map(data, "items"), id));
            if (it != null) return it;
            return Util.O(Util.Get(Db.Map(data, "relics"), id));
        }

        public static Dictionary<string, object> CanEquip(Dictionary<string, object> data, Dictionary<string, object> ch, string id)
        {
            var it = ItemOf(data, id);
            if (it == null) return Util.Dict("ok", false, "reason", "item_inexistente");
            var req = Util.OrNew(Util.Get(it, "requirements"));
            if (Util.Has(req, "level") && Util.Num(Util.Get(ch, "level"), 1) < Util.Num(Util.Get(req, "level")))
                return Util.Dict("ok", false, "reason", "nivel_insuficiente");
            var attrs = Util.Get(req, "attributes");
            foreach (string a in Util.SortedKeys(attrs))
            {
                if (Util.Num(Util.Get(ch, "attributes", a)) < Util.Num(Util.Get(attrs, a)))
                    return Util.Dict("ok", false, "reason", "atributo_insuficiente:" + a);
            }
            var rep = Util.O(Util.Get(req, "reputation"));
            if (rep != null && Util.Has(rep, "deity_id") && Util.Str(Util.Get(ch, "deityReputation"), Util.Str(rep, "deity_id")) != Util.Str(rep, "state"))
                return Util.Dict("ok", false, "reason", "reputacao_divina");
            if (rep != null && Util.Has(rep, "faction_id") && Util.Str(Util.Get(ch, "factionReputation"), Util.Str(rep, "faction_id")) != Util.Str(rep, "state"))
                return Util.Dict("ok", false, "reason", "reputacao_faccao");
            return Util.Dict("ok", true);
        }

        public static Dictionary<string, object> Equip(Dictionary<string, object> data, Dictionary<string, object> ch, string id)
        {
            var chk = CanEquip(data, ch, id);
            if (!(bool)chk["ok"]) return chk;
            var it = ItemOf(data, id);
            if (!Util.Has(it, "slot")) return Util.Dict("ok", false, "reason", "sem_slot");
            var eq = Util.O(Util.Get(ch, "equipment"));
            if (eq == null) { eq = new Dictionary<string, object>(); ch["equipment"] = eq; }
            eq[Util.Str(it, "slot")] = id;
            return Util.Dict("ok", true, "slot", it["slot"]);
        }

        private static List<Dictionary<string, object>> Equipped(Dictionary<string, object> data, Dictionary<string, object> ch)
        {
            var o = new List<Dictionary<string, object>>();
            var eq = Util.Get(ch, "equipment");
            foreach (string slot in Util.SortedKeys(eq))
            {
                var it = ItemOf(data, Util.Str(eq, slot));
                if (it != null) o.Add(it);
            }
            return o;
        }

        private static void AddTo(Dictionary<string, object> d, string k, double v) { d[k] = Util.Num(Util.Get(d, k)) + v; }

        public static Dictionary<string, object> CombatStats(Dictionary<string, object> data, Dictionary<string, object> ch)
        {
            var bs = Util.OrNew(Util.Get(ch, "stats"));
            var res_out = new Dictionary<string, object>();
            var dmgBonus = new Dictionary<string, object>();
            var attrBonus = new Dictionary<string, object>();
            double attack = Util.Num(Util.Get(bs, "attack")), defense = Util.Num(Util.Get(bs, "defense")), magic = Util.Num(Util.Get(bs, "magic")), speed = Util.Num(Util.Get(bs, "speed"));
            double speedMult = 1, staminaMult = 1, potionMult = 1;
            bool blessingsBlocked = false;
            double manaTotal = 0;
            foreach (var it in Equipped(data, ch))
            {
                var s = Util.OrNew(Util.Get(it, "stats"));
                attack += Util.Num(Util.Get(s, "attack"));
                defense += Util.Num(Util.Get(s, "defense"));
                magic += Util.Num(Util.Get(s, "magic"));
                if (Util.Has(s, "speed")) speed += Util.Num(Util.Get(s, "speed"));
                if (Util.Has(s, "speed_percent")) speedMult *= 1 + Util.Num(Util.Get(s, "speed_percent"));
                var sp = Util.OrNew(Util.Get(it, "special"));
                if (Util.Has(sp, "speed_percent")) speedMult *= 1 + Util.Num(Util.Get(sp, "speed_percent"));
                var res = new Dictionary<string, object>();
                foreach (var kv in Util.OrNew(Util.Get(it, "resistances"))) res[kv.Key] = kv.Value;
                foreach (var kv in Util.OrNew(Util.Get(sp, "resistances"))) res[kv.Key] = kv.Value;
                foreach (var kv in res) AddTo(res_out, kv.Key, Util.Num(kv.Value));
                manaTotal += Math.Max(Util.Num(Util.Get(s, "mana_cost_reduction")), Util.Num(Util.Get(sp, "mana_cost_reduction")));
                foreach (var kv in Util.OrNew(Util.Get(sp, "damage_bonus"))) AddTo(dmgBonus, kv.Key, Util.Num(kv.Value));
                foreach (string a in new[] { "intelligence", "wisdom", "spirit" })
                    if (Util.Has(s, a)) AddTo(attrBonus, a, Util.Num(Util.Get(s, a)));
                var c = CurseOf(it);
                if (c != null)
                {
                    if (Util.Has(c, "speed_percent")) speedMult *= 1 + Util.Num(Util.Get(c, "speed_percent"));
                    if (Util.Has(c, "swim_dodge_stamina_multiplier")) staminaMult *= Util.Num(Util.Get(c, "swim_dodge_stamina_multiplier"));
                    if (Util.Has(c, "potion_heal_percent")) potionMult *= 1 + Util.Num(Util.Get(c, "potion_heal_percent"));
                    if (Util.Str(c, "effect") == "block_light_blessings_and_potion_heal_penalty") blessingsBlocked = true;
                }
            }
            foreach (string k in new List<string>(res_out.Keys)) res_out[k] = Math.Min(1, Util.Num(res_out[k]));
            return Util.Dict("hp", Util.Get(bs, "hp"), "mana", Util.Get(bs, "mana"), "attack", attack, "defense", defense, "magic", magic, "speed", speed,
                "speedMultiplier", speedMult, "resistances", res_out, "manaCostReduction", manaTotal, "staminaCostMultiplier", staminaMult,
                "potionHealMultiplier", potionMult, "blessingsBlocked", blessingsBlocked, "damageBonus", dmgBonus, "attributeBonuses", attrBonus);
        }

        private static Dictionary<string, object> Weapon(Dictionary<string, object> data, Dictionary<string, object> ch)
        {
            string id = Util.Str(Util.Get(ch, "equipment"), "main_hand");
            return id != null ? ItemOf(data, id) : null;
        }

        // opts: environment, element
        public static Dictionary<string, object> AttackProfile(Dictionary<string, object> data, Dictionary<string, object> ch, Dictionary<string, object> target, string environment = null, string element = null)
        {
            environment = environment ?? "open";
            var w = Weapon(data, ch);
            string el = element ?? "ELEM_PHYSICAL";
            if (element == null && w != null)
            {
                var alt = Util.L(Util.Get(Util.Get(w, "special"), "alternates_elements"));
                var welems = Util.L(Util.Get(w, "elements"));
                if (alt != null)
                {
                    double ac = Util.Num(Util.Get(ch, "attackCount")) + 1;
                    ch["attackCount"] = ac;
                    el = (string)alt[(int)((ac - 1) % alt.Count)];
                }
                else if (IsRelic(w) && welems != null && welems.Count > 0) el = (string)welems[0];
                else if (Util.Has(w, "element")) el = Util.Str(w, "element");
            }
            double damageMult = 1, ignoreDef = 0;
            var sp = w != null ? Util.OrNew(Util.Get(w, "special")) : new Dictionary<string, object>();
            var tstat = Util.O(Util.Get(target, "statuses"));
            if (Util.Has(sp, "damage_bonus_vs_corrupted") && tstat != null && tstat.ContainsKey("corrupted")) damageMult *= 1 + Util.Num(Util.Get(sp, "damage_bonus_vs_corrupted"));
            var tprim = Util.Get(target, "elements", "primary");
            foreach (var kv in Util.OrNew(Util.Get(sp, "ignore_defense_percent")))
                if (Util.Contains(tprim, kv.Key)) ignoreDef = Math.Max(ignoreDef, Util.Num(kv.Value));
            if (Util.Has(sp, "damage_bonus_vs_dimensional") && Util.Contains(Util.Get(target, "tags"), "dimensional")) damageMult *= 1 + Util.Num(Util.Get(sp, "damage_bonus_vs_dimensional"));
            var vs = Util.O(Util.Get(sp, "damage_bonus_vs"));
            if (vs != null && target != null)
            {
                bool hit = false;
                foreach (object s in Util.OrNewList(Util.Get(vs, "statuses"))) if (tstat != null && tstat.ContainsKey((string)s)) hit = true;
                foreach (object e in Util.OrNewList(Util.Get(vs, "elements"))) if (Util.Contains(tprim, e)) hit = true;
                if (hit) damageMult *= 1 + Util.Num(Util.Get(vs, "value"));
            }
            var c = CurseOf(w);
            if (c != null && Util.Str(c, "effect") == "damage_penalty_in_caves_or_underwater")
            {
                double h = Util.Num(Util.Get(ch, "hydration"), 1);
                if (h <= Util.Num(Util.Get(c, "requires_hydration_above"))) return Util.Dict("blocked", "hidratacao_insuficiente", "element", el);
                if (environment == "cave" || environment == "underwater") damageMult *= 1 + Util.Num(Util.Get(c, "damage_percent"));
            }
            return Util.Dict("element", el, "damageMult", damageMult, "ignoreDefensePercent", ignoreDef, "bleedChance", Util.Num(Util.Get(sp, "bleed_bonus")),
                "damageType", w != null ? Util.Get(w, "damage_type") : null);
        }

        public static double AttackRange(Dictionary<string, object> data, Dictionary<string, object> ch)
        {
            var w = Weapon(data, ch);
            string cls = w != null ? Util.Str(w, "weapon_class") : null;
            object info = cls != null ? Util.Get(data, "raw", "items", "weapon_classes") : null;
            info = cls != null ? Util.Get(info, cls) : null;
            double range = info != null ? Util.Num(Util.Get(info, "range_m")) : 1.0;
            double bonus = w != null ? Util.Num(Util.Get(w, "special", "range_bonus")) : 0;
            return range * (1 + bonus);
        }

        public static double DamageBonusFor(Dictionary<string, object> data, Dictionary<string, object> ch, string element)
        {
            return 1 + Util.Num(Util.Get(Util.Get(CombatStats(data, ch), "damageBonus"), element));
        }

        public static void TickCurses(Dictionary<string, object> data, Dictionary<string, object> ch, double dtSeconds)
        {
            var cs = Util.O(Util.Get(ch, "curseState"));
            if (cs == null) { cs = Util.Dict("drained", 0.0); ch["curseState"] = cs; }
            foreach (var it in Equipped(data, ch))
            {
                var c = CurseOf(it);
                if (c != null && Util.Str(c, "effect") == "drain_max_vitality_per_hour")
                {
                    double factor = Util.Truthy(Util.Get(Util.Get(ch, "reforged"), Util.Str(it, "id"))) ? 0.5 : 1;
                    double loss = (dtSeconds / 3600) * Util.Num(Util.Get(c, "value")) * factor;
                    cs["drained"] = Util.Num(Util.Get(cs, "drained")) + loss;
                    var attrs = Util.O(ch["attributes"]);
                    attrs["vitality"] = Math.Max(0, Util.Num(Util.Get(attrs, "vitality")) - loss);
                }
            }
        }

        // rng() em [0,1). Bloqueia 1 magia aleatória por 1 hora.
        public static string OnDeath(Dictionary<string, object> data, Dictionary<string, object> ch, double now, Func<double> rng = null)
        {
            rng = rng ?? Util.DefaultRng;
            var ids = Util.OrNewList(Util.Get(data, "spellIds"));
            foreach (var it in Equipped(data, ch))
            {
                var c = CurseOf(it);
                if (c != null && Util.Str(c, "effect") == "block_random_spell_on_death")
                {
                    string pick = (string)ids[(int)Math.Floor(rng() * ids.Count)];
                    var bl = Util.O(Util.Get(ch, "blockedSpells"));
                    if (bl == null) { bl = new Dictionary<string, object>(); ch["blockedSpells"] = bl; }
                    bl[pick] = now + Util.Num(Util.Get(c, "duration_seconds"));
                    return pick;
                }
            }
            return null;
        }
    }
}
