// Protótipo de combate (lógica pura). Porta de defold/aethelgard/combat.lua (fonte: src/combat.js); fórmulas e valores vêm do banco (elements.json).
// bruto = base * maestria * elemento * reação * (crit ? 1.5 : 1); final = elem == 0 ? 0 : max(1, round(bruto - defesa * 0.5))
// RNG: Func<double> em [0,1) guardado em entity["rng"] (ou opts["rng"]); se ausente usa Util.DefaultRng.
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public sealed class DamageResult
    {
        public double Damage;
        public bool IsCrit;
    }

    public sealed class CombatConfig
    {
        public double ReactionWindowSeconds, CritChance, CritMultiplier, DefenseFactor, MinDamage;
    }

    public static class Combat
    {
        private static Dictionary<string, object> DefaultScale()
        {
            return Util.Dict("weak", 1.5, "neutral", 1.0, "resist", 0.5, "immune", 0.0);
        }

        public static CombatConfig Cfg(Dictionary<string, object> data)
        {
            var e = Util.OrNew(Util.Get(data, "raw", "elements"));
            var c = Util.OrNew(Util.Get(e, "combat"));
            return new CombatConfig
            {
                ReactionWindowSeconds = Util.Num(Util.Get(e, "reaction_window_seconds"), 5),
                CritChance = Util.Num(Util.Get(c, "crit_chance"), 0.10),
                CritMultiplier = Util.Num(Util.Get(c, "crit_multiplier"), 1.5),
                DefenseFactor = Util.Num(Util.Get(c, "defense_factor"), 0.5),
                MinDamage = Util.Num(Util.Get(c, "min_damage"), 1),
            };
        }

        private static double BaseElementMultiplier(string attackElement, Dictionary<string, object> target, Dictionary<string, object> scale)
        {
            var zones = Util.O(Util.Get(target, "weak_zones"));
            if (zones != null && Util.Has(Util.Get(zones, "exposed_nature"), attackElement))
            {
                double exposed = Util.Num(Util.Get(zones, "exposed_nature", attackElement));
                double shell = Util.Num(Util.Get(zones, "earth_carapace", attackElement), Util.Num(Util.Get(scale, "neutral")));
                if (Util.Truthy(Util.Get(target, "state", "carapaceBroken"))) return exposed;
                return (exposed + shell) / 2;
            }
            var e = Util.Get(target, "elements");
            if (Util.Contains(Util.Get(e, "immune_to"), attackElement)) return Util.Num(Util.Get(scale, "immune"));
            bool weak = Util.Contains(Util.Get(e, "weak_to"), attackElement);
            bool resist = Util.Contains(Util.Get(e, "resistant_to"), attackElement);
            if (weak && resist) return Util.Num(Util.Get(scale, "neutral"));
            if (weak) return Util.Num(Util.Get(scale, "weak"));
            if (resist) return Util.Num(Util.Get(scale, "resist"));
            return Util.Num(Util.Get(scale, "neutral"));
        }

        public static double ElementMultiplier(string attackElement, Dictionary<string, object> target, Dictionary<string, object> scale = null, Dictionary<string, object> data = null)
        {
            scale = scale ?? DefaultScale();
            double m = BaseElementMultiplier(attackElement, target, scale);
            object res;
            if (data != null && Util.Has(target, "equipment")) res = Equipment.CombatStats(data, target)["resistances"];
            else res = Util.Get(target, "resistances");
            return m * (1 - Math.Min(1, Util.Num(Util.Get(res, attackElement))));
        }

        public static double MatrixMultiplier(Dictionary<string, object> elementsData, string attackElement, string defendElement)
        {
            var row = Util.Get(Util.Get(elementsData, "matrix"), attackElement);
            return Util.Num(Util.Get(row, defendElement), Util.Num(Util.Get(elementsData, "multiplier_scale", "neutral")));
        }

        private static Dictionary<string, object> MasteryGrade(Dictionary<string, object> data, double grade)
        {
            foreach (object g in Util.OrNewList(Util.Get(data, "raw", "spells", "mastery_grades")))
                if (Util.Num(Util.Get(g, "grade")) == grade) return Util.O(g);
            throw new InvalidOperationException("Grau de maestria inválido: " + Util.NumStr(grade));
        }

        public static Dictionary<string, object> SpellCost(Dictionary<string, object> data, Dictionary<string, object> spell, double masteryLevel = 1)
        {
            var g = MasteryGrade(data, masteryLevel);
            if (Util.Str(spell, "cost_type") == "hp_percent") return Util.Dict("type", "hp_percent", "amount", Util.Get(spell, "cost"));
            return Util.Dict("type", "mana", "amount", Math.Ceiling(Util.Num(Util.Get(spell, "cost")) * (1 - Util.Num(Util.Get(g, "mana_cost_reduction")))));
        }

        public static double SpellCooldown(Dictionary<string, object> data, Dictionary<string, object> spell, double masteryLevel = 1)
        {
            return Util.Num(Util.Get(spell, "cooldown_seconds")) * (1 - Util.Num(Util.Get(MasteryGrade(data, masteryLevel), "cooldown_reduction")));
        }

        // Devolve { reaction, consumed } ou null.
        public static Dictionary<string, object> FindReaction(Dictionary<string, object> data, Dictionary<string, object> target, string element, double now)
        {
            double window = Cfg(data).ReactionWindowSeconds;
            var auras = Util.OrNew(Util.Get(target, "auras"));
            foreach (object ro in Util.OrNewList(Util.Get(data, "raw", "elements", "reactions")))
            {
                var reaction = Util.O(ro);
                var els = Util.L(reaction["elements"]);
                string a = (string)els[0], b = (string)els[1];
                string other = null;
                if (element == a) other = b; else if (element == b) other = a;
                if (other != null && auras.ContainsKey(other) && now - Util.Num(auras[other]) <= window)
                    return Util.Dict("reaction", reaction, "consumed", other);
            }
            return null;
        }

        public static Dictionary<string, object> ApplyElement(Dictionary<string, object> data, Dictionary<string, object> target, string element, double now)
        {
            var auras = Util.O(Util.Get(target, "auras"));
            if (auras == null) { auras = new Dictionary<string, object>(); target["auras"] = auras; }
            var hit = FindReaction(data, target, element, now);
            if (hit != null)
            {
                auras.Remove((string)hit["consumed"]);
                return Util.O(hit["reaction"]);
            }
            auras[element] = now;
            return null;
        }

        public static DamageResult ComputeDamage(Dictionary<string, object> data, double baseDmg, double? masteryMult, double? elemMult, double? reactionMult, double? defense, Func<double> rng, bool? forceCrit)
        {
            var c = Cfg(data);
            double em = elemMult.HasValue ? elemMult.Value : 1;
            if (em == 0) return new DamageResult { Damage = 0, IsCrit = false };
            bool isCrit;
            if (forceCrit.HasValue) isCrit = forceCrit.Value;
            else isCrit = (rng ?? Util.DefaultRng)() < c.CritChance;
            double raw = baseDmg * (masteryMult.HasValue ? masteryMult.Value : 1) * em * (reactionMult.HasValue ? reactionMult.Value : 1) * (isCrit ? c.CritMultiplier : 1);
            double dmg = Math.Max(c.MinDamage, Util.Round(raw - (defense.HasValue ? defense.Value : 0) * c.DefenseFactor));
            return new DamageResult { Damage = dmg, IsCrit = isCrit };
        }

        public static double ReactionMultiplier(Dictionary<string, object> reaction, Dictionary<string, object> target)
        {
            if (reaction == null) return 1;
            double m = Util.Num(Util.Get(reaction, "damage_multiplier"));
            var b = Util.O(Util.Get(reaction, "bonus_vs_tags"));
            if (b != null)
            {
                foreach (object t in Util.OrNewList(Util.Get(target, "tags")))
                    if (Util.Contains(Util.Get(b, "tags"), t)) { m *= Util.Num(Util.Get(b, "damage_multiplier")); break; }
            }
            return m;
        }

        public static double TakeShatter(Dictionary<string, object> target, double now)
        {
            var f = Statuses.GetStatus(target, "frozen", now);
            if (f != null && Util.Truthy(Util.Get(f, "shatterAvailable")))
            {
                f["shatterAvailable"] = false;
                return 1 + Util.Num(Util.Get(f, "shatterBonus"));
            }
            return 1;
        }

        private static double TargetDefense(Dictionary<string, object> data, Dictionary<string, object> target)
        {
            if (Util.Has(target, "equipment")) return Util.Num(Equipment.CombatStats(data, target)["defense"]);
            return Util.Num(Util.Get(target, "stats", "defense"));
        }

        private static Dictionary<string, object> Miss(Dictionary<string, object> extra)
        {
            var r = Util.Dict("damage", 0.0, "isCrit", false, "effects", new List<object>());
            foreach (var kv in extra) r[kv.Key] = kv.Value;
            return r;
        }

        // opts: element, now, rng, damageType, allies, nearby, ranged, environment, distance
        public static Dictionary<string, object> PhysicalAttack(Dictionary<string, object> data, Dictionary<string, object> attacker, Dictionary<string, object> target, Dictionary<string, object> opts = null)
        {
            opts = opts ?? new Dictionary<string, object>();
            double now = Util.Num(Util.Get(opts, "now"));
            var allies = Util.OrNewList(Util.Get(opts, "allies"));
            var nearby = Util.OrNewList(Util.Get(opts, "nearby"));
            string givenElement = Util.Str(opts, "element");
            bool elementGiven = givenElement != null;
            string element = givenElement ?? "ELEM_PHYSICAL";
            bool ranged = Util.Truthy(Util.Get(opts, "ranged"));
            if (ranged && !Statuses.CanHitAtRange(attacker, now)) return Miss(Util.Dict("missed", true, "reason", "cegado"));
            if (ranged && !Statuses.CanHitAtRange(target, now)) return Miss(Util.Dict("missed", true, "reason", "alvo_cego"));
            if (Util.Has(opts, "distance") && Util.Has(attacker, "equipment") && Util.Num(Util.Get(opts, "distance")) > Equipment.AttackRange(data, attacker)) return Miss(Util.Dict("outOfRange", true));
            Dictionary<string, object> prof;
            if (Util.Has(attacker, "equipment"))
                prof = Equipment.AttackProfile(data, attacker, target, Util.Str(opts, "environment") ?? "open", elementGiven ? element : null);
            else
                prof = Util.Dict("element", element, "damageMult", 1.0, "ignoreDefensePercent", 0.0);
            if (Util.Has(prof, "blocked")) return Miss(Util.Dict("blocked", prof["blocked"]));
            element = Util.Str(prof, "element");
            var att = Util.Has(attacker, "equipment") ? Equipment.CombatStats(data, attacker) : Util.O(attacker["stats"]);
            double tdef = TargetDefense(data, target) * (1 - Util.Num(Util.Get(prof, "ignoreDefensePercent"))) * Statuses.ArmorShredMultiplier(target, now);
            var scale = Util.O(Util.Get(data, "raw", "elements", "multiplier_scale"));
            double mult = ElementMultiplier(element, target, scale, data);
            Dictionary<string, object> reaction = null;
            if (element != "ELEM_PHYSICAL") reaction = ApplyElement(data, target, element, now);
            string dtype = Util.Str(opts, "damageType") ?? Util.Str(prof, "damageType");
            double shatter = 1;
            if (dtype == "blunt" || element == "ELEM_EARTH") shatter = TakeShatter(target, now);
            double typeMult = 1;
            if (dtype != null && Util.Contains(Util.Get(target, "weak_to_damage_types"), dtype)) typeMult = Util.Num(Util.Get(scale, "weak"));
            else if (dtype != null && Util.Contains(Util.Get(target, "resistant_to_damage_types"), dtype)) typeMult = Util.Num(Util.Get(scale, "resist"));
            double bonus = Util.Has(attacker, "equipment") ? Equipment.DamageBonusFor(data, attacker, element) : 1;
            Func<double> rngf = Util.Get(opts, "rng") as Func<double> ?? Util.RngOf(attacker);
            var r = ComputeDamage(data, Util.Num(Util.Get(att, "attack")), null, mult,
                ReactionMultiplier(reaction, target) * shatter * typeMult * Util.Num(Util.Get(prof, "damageMult")) * bonus, tdef, rngf, null);
            target["hp"] = Util.Num(target["hp"]) - r.Damage;
            var effects = Statuses.ApplyReactionEffects(reaction, attacker, target, now, r.Damage, allies, nearby);
            var propagated = PropagateReaction(data, reaction, target, nearby, attacker, now, r.Damage);
            bool bleeding = false;
            double bleedChance = Util.Num(Util.Get(prof, "bleedChance"));
            if (bleedChance > 0 && r.Damage > 0 && (rngf ?? Util.DefaultRng)() < bleedChance)
            {
                var b = Util.O(Util.Get(data, "raw", "elements", "combat", "bleed"));
                Statuses.AddStatus(target, "bleeding", Util.Dict("expires", now + Util.Num(Util.Get(b, "duration_seconds")), "debuff", true,
                    "dotPerSec", Math.Max(1, Util.Round(r.Damage * Util.Num(Util.Get(b, "dps_percent_of_hit"))))));
                bleeding = true;
            }
            if (r.Damage > 0) Statuses.BreakStealth(attacker);
            return Util.Dict("damage", r.Damage, "isCrit", r.IsCrit, "elementMultiplier", mult, "reaction", reaction, "effects", effects, "bleeding", bleeding, "propagated", propagated);
        }

        private static Dictionary<string, object> CastHeal(Dictionary<string, object> data, Dictionary<string, object> caster, Dictionary<string, object> spell,
            Dictionary<string, object> g, List<object> allies, Dictionary<string, object> cost, Dictionary<string, object> cs)
        {
            double amount = Util.Round((Util.Num(Util.Get(cs, "magic")) + Util.Num(Util.Get(spell, "base_power"))) * Util.Num(Util.Get(g, "damage_multiplier")));
            bool cleanse = false, cleansePoison = false;
            foreach (object e in Util.OrNewList(Util.Get(spell, "effects")))
            {
                if (Util.Str(e, "type") == "cleanse" && Util.Str(e, "target") == "curse") cleanse = true;
                if (Util.Str(e, "type") == "cleanse" && Util.Str(e, "target") == "poison") cleansePoison = true;
            }
            var healed = new List<object>();
            var group = new List<object>();
            group.Add(caster);
            group.AddRange(allies);
            foreach (object ao in group)
            {
                var a = Util.O(ao);
                double before = Util.Num(a["hp"]);
                double nh = Math.Min(Util.Num(Util.Get(a, "stats", "hp")), before + amount);
                a["hp"] = nh;
                var sts = Util.O(Util.Get(a, "statuses"));
                if (cleanse && sts != null)
                    foreach (string k in new List<string>(sts.Keys)) if (Util.Truthy(Util.Get(sts[k], "curse"))) sts.Remove(k);
                if (cleansePoison && sts != null)
                    foreach (string k in new List<string>(sts.Keys)) if (Util.Truthy(Util.Get(sts[k], "poison")) || k == "poison") sts.Remove(k);
                healed.Add(Util.Dict("target", a, "amount", nh - before));
            }
            return Util.Dict("ok", true, "cost", cost, "damage", 0.0, "healed", healed, "effects", new List<object>(),
                "cooldownUntil", Util.Get(Util.Get(caster, "cooldowns"), Util.Str(spell, "id")));
        }

        private static bool HasEffect(Dictionary<string, object> spell, Func<Dictionary<string, object>, bool> pred)
        {
            foreach (object e in Util.OrNewList(Util.Get(spell, "effects"))) if (pred(Util.O(e))) return true;
            return false;
        }

        // caster: { stats = {magic, hp}, hp, mana, mastery = {ELEM_X = grau}, cooldowns = {} }. opts: allies, nearby, destination.
        public static Dictionary<string, object> CastSpell(Dictionary<string, object> data, Dictionary<string, object> caster, Dictionary<string, object> spell,
            Dictionary<string, object> target, double now = 0, Dictionary<string, object> opts = null)
        {
            opts = opts ?? new Dictionary<string, object>();
            var allies = Util.OrNewList(Util.Get(opts, "allies"));
            var nearby = Util.OrNewList(Util.Get(opts, "nearby"));
            string school = Util.Str(spell, "school");
            string spellId = Util.Str(spell, "id");
            double level = Util.Num(Util.Get(caster, "mastery", school), 1);
            if (level < Util.Num(Util.Get(spell, "grade"))) return Util.Dict("ok", false, "reason", "dominio_insuficiente");
            object cd = Util.Get(Util.Get(caster, "cooldowns"), spellId);
            if (cd != null && Util.Num(cd) > now) return Util.Dict("ok", false, "reason", "em_recarga");
            object blk = Util.Get(Util.Get(caster, "blockedSpells"), spellId);
            if (blk != null && Util.Num(blk) > now) return Util.Dict("ok", false, "reason", "magia_bloqueada");
            var cs = Util.Has(caster, "equipment") ? Equipment.CombatStats(data, caster) : Util.O(caster["stats"]);
            bool isHeal = HasEffect(spell, delegate (Dictionary<string, object> e) { return Util.Str(e, "type") == "heal_allies"; });
            if (Util.Has(caster, "equipment") && Util.Truthy(Util.Get(cs, "blessingsBlocked")) && school == "ELEM_LIGHT"
                && HasEffect(spell, delegate (Dictionary<string, object> e) { string t = Util.Str(e, "type"); return t == "heal_allies" || t == "cleanse"; }))
                return Util.Dict("ok", false, "reason", "bencao_bloqueada");
            Dictionary<string, object> summonEff = null;
            foreach (object e in Util.OrNewList(Util.Get(spell, "effects"))) if (Util.Str(e, "type") == "summon") { summonEff = Util.O(e); break; }
            if (summonEff != null && !Summons.CanSummon(data, caster, summonEff)) return Util.Dict("ok", false, "reason", "sem_criatura_derrotada");
            var cost = SpellCost(data, spell, level);
            double mcr = Util.Num(Util.Get(cs, "manaCostReduction"));
            if (Util.Str(cost, "type") == "mana" && mcr != 0)
                cost["amount"] = Math.Ceiling(Util.Round(Util.Num(cost["amount"]) * (1 - mcr) * 1e6) / 1e6);
            double casterStatsHp = Util.Num(Util.Get(caster, "stats", "hp"));
            if (Util.Str(cost, "type") == "mana")
            {
                if (Util.Num(caster["mana"]) < Util.Num(cost["amount"])) return Util.Dict("ok", false, "reason", "mana_insuficiente");
            }
            else if (Util.Num(caster["hp"]) <= Math.Ceiling(casterStatsHp * Util.Num(cost["amount"])))
            {
                return Util.Dict("ok", false, "reason", "hp_insuficiente");
            }
            if (Util.Str(cost, "type") == "mana") caster["mana"] = Util.Num(caster["mana"]) - Util.Num(cost["amount"]);
            else caster["hp"] = Util.Num(caster["hp"]) - Math.Ceiling(casterStatsHp * Util.Num(cost["amount"]));
            var cds = Util.O(Util.Get(caster, "cooldowns"));
            if (cds == null) { cds = new Dictionary<string, object>(); caster["cooldowns"] = cds; }
            cds[spellId] = now + SpellCooldown(data, spell, level);

            var g = MasteryGrade(data, level);
            if (isHeal) return CastHeal(data, caster, spell, g, allies, cost, cs);
            var scale = Util.O(Util.Get(data, "raw", "elements", "multiplier_scale"));
            double mult = ElementMultiplier(school, target, scale, data);
            bool dealsDamage;
            if (Util.Has(spell, "base_power")) dealsDamage = Util.Num(spell["base_power"]) > 0 && !isHeal;
            else dealsDamage = HasEffect(spell, delegate (Dictionary<string, object> e) { string t = Util.Str(e, "type") ?? ""; return Util.StartsWith(t, "damage") || t == "dot" || t == "chain"; });
            double spellBonus = 1;
            double win = Cfg(data).ReactionWindowSeconds;
            var tauras = Util.O(Util.Get(target, "auras"));
            foreach (object eo in Util.OrNewList(Util.Get(spell, "effects")))
            {
                var e = Util.O(eo);
                string aura = Util.Str(e, "bonus_vs_aura");
                if (aura != null && Util.Has(e, "bonus_value") && tauras != null && tauras.ContainsKey(aura) && now - Util.Num(tauras[aura]) <= win)
                    spellBonus *= 1 + Util.Num(Util.Get(e, "bonus_value"));
                if (Util.Str(e, "type") == "bonus_vs_tags")
                {
                    foreach (object t in Util.OrNewList(Util.Get(target, "tags")))
                        if (Util.Contains(Util.Get(e, "tags"), t)) { spellBonus *= 1 + Util.Num(Util.Get(e, "value")); break; }
                }
            }
            var reaction = ApplyElement(data, target, school, now);
            double damage = 0; bool isCrit = false;
            double hpBefore = Util.Num(target["hp"]);
            Func<double> crng = Util.RngOf(caster);
            double magicStat = Util.Num(Util.Get(cs, "magic")) + Util.Num(Util.Get(spell, "base_power"));
            double gmult = Util.Num(Util.Get(g, "damage_multiplier"));
            if (dealsDamage)
            {
                double shatter = 1;
                if (school == "ELEM_EARTH") shatter = TakeShatter(target, now);
                double defense = TargetDefense(data, target) * Statuses.MagicDefenseMultiplier(target, now) * Statuses.ArmorShredMultiplier(target, now);
                double bonus = Util.Has(caster, "equipment") ? Equipment.DamageBonusFor(data, caster, school) : 1;
                var r = ComputeDamage(data, magicStat, gmult, mult, ReactionMultiplier(reaction, target) * shatter * spellBonus * bonus, defense, crng, null);
                damage = r.Damage; isCrit = r.IsCrit;
                target["hp"] = Util.Num(target["hp"]) - damage;
            }
            double dealt = Math.Min(damage, Math.Max(0, hpBefore));
            foreach (object eo in Util.OrNewList(Util.Get(spell, "effects")))
            {
                var e = Util.O(eo);
                if (Util.Str(e, "type") == "dot" && Util.Has(e, "duration") && Util.Has(e, "dps_percent_of_hit") && damage > 0)
                {
                    Statuses.AddStatus(target, "dot_" + (Util.Str(e, "damage_type") ?? "generic"), Util.Dict("expires", now + Util.Num(e["duration"]), "debuff", true,
                        "dotPerSec", Math.Max(1, Util.Round(damage * Util.Num(e["dps_percent_of_hit"])))));
                    break;
                }
            }
            object lifesteal = null;
            foreach (object eo in Util.OrNewList(Util.Get(spell, "effects")))
            {
                var e = Util.O(eo);
                if (Util.Str(e, "type") == "lifesteal" && damage > 0)
                {
                    double before = Util.Num(caster["hp"]);
                    double nh = Math.Min(casterStatsHp, before + Util.Round(dealt * Util.Num(Util.Get(e, "value"))));
                    caster["hp"] = nh;
                    lifesteal = nh - before;
                    break;
                }
            }
            // Dano em área: inimigos próximos com posição dentro do raio em torno do alvo (só multiplicador elemental, sem reações).
            var aoe = new List<object>();
            Dictionary<string, object> aoeEff = null;
            foreach (object eo in Util.OrNewList(Util.Get(spell, "effects")))
            {
                var e = Util.O(eo);
                if (Util.Str(e, "type") == "damage_aoe" && Util.Has(e, "radius") && Util.Num(e["radius"]) != 0) { aoeEff = e; break; }
            }
            if (aoeEff != null && dealsDamage && Position.Has(target))
            {
                var tpos = Util.O(target["pos"]);
                foreach (object oo in nearby)
                {
                    var o = Util.O(oo);
                    if (ReferenceEquals(o, target) || !Util.Has(o, "stats") || Util.Num(Util.Get(o, "hp")) <= 0 || !Position.InRadius(tpos, o, Util.Num(aoeEff["radius"]))) continue;
                    double om = ElementMultiplier(school, o, scale, data);
                    double odef = Util.Has(o, "equipment") ? Util.Num(Equipment.CombatStats(data, o)["defense"]) : Util.Num(Util.Get(o, "stats", "defense"));
                    var od = ComputeDamage(data, magicStat, gmult, om, null, odef, crng, null);
                    o["hp"] = Util.Num(o["hp"]) - od.Damage;
                    aoe.Add(Util.Dict("target", Util.Get(o, "id"), "damage", od.Damage));
                }
            }
            // Posição: teletransportes e invocações.
            Dictionary<string, object> teleport = null, summoned = null;
            foreach (object eo in Util.OrNewList(Util.Get(spell, "effects")))
            {
                var e = Util.O(eo);
                string et = Util.Str(e, "type");
                if (et == "teleport" && Util.Str(e, "position") == "behind_target")
                    teleport = Position.TeleportBehind(caster, target, Util.Has(e, "behind_distance") ? (double?)Util.Num(e["behind_distance"]) : null);
                if (et == "teleport_or_range_boost")
                {
                    var dest = Util.O(Util.Get(opts, "destination"));
                    if (dest == null && Position.Has(caster) && Position.Has(target))
                        dest = Position.RetreatPoint(caster, Util.O(target["pos"]), Util.Has(e, "default_retreat") ? (double?)Util.Num(e["default_retreat"]) : null);
                    if (dest != null) teleport = Position.Blink(caster, dest, Util.Has(e, "max_distance") ? (double?)Util.Num(e["max_distance"]) : null);
                    else teleport = Util.Dict("ok", false, "reason", "sem_posicao");
                }
                if (et == "status" && Util.Str(e, "status") == "stealth")
                {
                    double dur = Util.Num(Util.Get(e, "duration"));
                    Statuses.AddStatus(caster, "stealth", Util.Dict("expires", now + (dur != 0 ? dur : 3)));
                }
                if (et == "summon") summoned = Summons.Summon(data, caster, spell, e, now, Util.Num(Util.Get(cs, "magic")));
            }
            if (damage > 0 || aoe.Count > 0) Statuses.BreakStealth(caster);
            var effects = Statuses.ApplyReactionEffects(reaction, caster, target, now, damage, allies, nearby);
            var propagated = PropagateReaction(data, reaction, target, nearby, caster, now, damage);
            return Util.Dict("ok", true, "propagated", propagated, "cost", cost, "damage", damage, "isCrit", isCrit, "elementMultiplier", mult, "reaction", reaction,
                "effects", effects, "lifesteal", lifesteal, "aoe", aoe, "teleport", teleport, "summoned", summoned, "cooldownUntil", cds[spellId]);
        }

        // Propagação de reação de área (paridade com src/combat.js).
        public static List<object> PropagateReaction(Dictionary<string, object> data, Dictionary<string, object> reaction, Dictionary<string, object> origin,
            List<object> entities, Dictionary<string, object> caster, double now, double damage)
        {
            var o = new List<object>();
            if (reaction == null || origin == null || !Util.Has(origin, "pos")) return o;
            var sp = Util.OrNew(Util.Get(data, "raw", "elements", "combat", "reaction_spread"));
            double radius = Util.Num(Util.Get(reaction, "radius_m"));
            if (!(radius > 0)) return o;
            double ratio = Util.Num(Util.Get(sp, "damage_ratio"), 0.5), pullDist = Util.Num(Util.Get(sp, "pull_distance_m"), 2);
            var opos = Util.O(origin["pos"]);
            string eff = Util.Str(reaction, "effect");
            foreach (object eo in entities ?? new List<object>())
            {
                var e = Util.O(eo);
                if (ReferenceEquals(e, origin) || !Util.Has(e, "pos") || !Util.Has(e, "stats") || !(Util.Num(Util.Get(e, "hp")) > 0)) continue;
                var epos = Util.O(e["pos"]);
                double d = Math.Sqrt(Math.Pow(Util.Num(epos["x"]) - Util.Num(opos["x"]), 2) + Math.Pow(Util.Num(epos["y"]) - Util.Num(opos["y"]), 2));
                if (d > radius) continue;
                double dmg = 0;
                if (damage > 0) dmg = Math.Max(1, Util.Round(damage * ratio));
                e["hp"] = Util.Num(e["hp"]) - dmg;
                var fx = new List<object>();
                if (eff != "area_shock")
                    foreach (object x in Statuses.ApplyReactionEffects(reaction, caster, e, now, dmg, new List<object>(), new List<object>())) fx.Add(Util.Get(x, "type"));
                if (eff == "area_fire")
                {
                    var au = Util.O(Util.Get(e, "auras"));
                    if (au == null) { au = new Dictionary<string, object>(); e["auras"] = au; }
                    au["ELEM_FIRE"] = now;
                }
                double pulled = 0;
                if (eff == "stellar_collapse" && d > 0)
                {
                    pulled = Math.Min(pullDist, d);
                    double k = pulled / d;
                    e["pos"] = Util.Dict("x", Util.Num(epos["x"]) + (Util.Num(opos["x"]) - Util.Num(epos["x"])) * k, "y", Util.Num(epos["y"]) + (Util.Num(opos["y"]) - Util.Num(epos["y"])) * k);
                }
                o.Add(Util.Dict("target", Util.Get(e, "id"), "damage", dmg, "pulled", pulled, "effects", fx));
            }
            return o;
        }

        public static Dictionary<string, object> SpawnMonster(Dictionary<string, object> data, string monsterId)
        {
            var m = Util.O(Util.Get(Db.Map(data, "monsters"), monsterId));
            if (m == null) throw new InvalidOperationException("Monstro inexistente: " + monsterId);
            var o = Util.ShallowCopy(m);
            o["hp"] = Util.Get(m, "stats", "hp");
            o["auras"] = new Dictionary<string, object>();
            o["state"] = Util.Dict("carapaceBroken", false);
            return o;
        }
    }
}
