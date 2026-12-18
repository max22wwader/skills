// Sobrevivência. Porta de defold/aethelgard/survival.lua (fonte: src/survival.js). Barras 0..100; taxas provisórias (docs/STATUS.md).
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Survival
    {
        public const double HungerPerSec = 0.02, ThirstPerSec = 0.03, EffortExtra = 1;
        public const double TempShiftPerSec = 0.2, TempExtremeLow = 10, TempExtremeHigh = 90;
        public const double OxygenDrainPerSec = 2, OxygenRegenPerSec = 10;
        public const double StaminaDrainPerSec = 5, StaminaRegenPerSec = 3, HpRegenPerSec = 0.1, ManaRegenPerSec = 0.2;
        public const double HpDrainDrowningPerSec = 5, HpDrainExtremeTempPerSec = 0.5;
        public const double ZeroBarRegenMultiplier = 0.5;
        private const double Step = 1;

        private static double TempTarget(string climate)
        {
            if (climate == "cold") return 20;
            if (climate == "hot") return 80;
            return 50; // temperate / desconhecido
        }

        private static double Clamp(double v, double lo, double hi) { return Math.Max(lo, Math.Min(hi, v)); }

        public static Dictionary<string, object> CreateSurvival(Dictionary<string, object> opts = null)
        {
            double maxHp = Util.Num(Util.Get(opts, "maxHp"), 100);
            double maxMana = Util.Num(Util.Get(opts, "maxMana"), 100);
            return Util.Dict("hp", maxHp, "maxHp", maxHp, "mana", maxMana, "maxMana", maxMana, "stamina", 100.0, "hunger", 100.0, "thirst", 100.0,
                "temperature", 50.0, "oxygen", 100.0, "buffs", new List<object>(), "dead", false);
        }

        private static double N(Dictionary<string, object> s, string k) { return Util.Num(s[k]); }

        public static Dictionary<string, object> GetPenalties(Dictionary<string, object> state)
        {
            int zeros = (N(state, "hunger") <= 0 ? 1 : 0) + (N(state, "thirst") <= 0 ? 1 : 0);
            return Util.Dict("starving", N(state, "hunger") <= 0, "dehydrated", N(state, "thirst") <= 0, "drowning", N(state, "oxygen") <= 0,
                "hypothermia", N(state, "temperature") <= TempExtremeLow, "overheating", N(state, "temperature") >= TempExtremeHigh,
                "regenMultiplier", Math.Pow(ZeroBarRegenMultiplier, zeros));
        }

        private static double Sign(double x) { return x > 0 ? 1 : (x < 0 ? -1 : 0); }

        public static Dictionary<string, object> TickSurvival(Dictionary<string, object> state, double? deltaSeconds, Dictionary<string, object> env = null)
        {
            if (!deltaSeconds.HasValue || double.IsNaN(deltaSeconds.Value) || double.IsInfinity(deltaSeconds.Value) || deltaSeconds.Value < 0) return state;
            double effort = Clamp(Util.Num(Util.Get(env, "effort")), 0, 1);
            double target = Util.Truthy(Util.Get(env, "warm")) ? TempTarget("temperate") : TempTarget(Util.Str(env, "climate"));
            bool underwater = Util.Truthy(Util.Get(env, "underwater"));
            double left = deltaSeconds.Value;
            while (left > 1e-9 && !(bool)state["dead"])
            {
                double dt = Math.Min(Step, left);
                left -= dt;
                var pen = GetPenalties(state);
                double drain = 1 + effort * EffortExtra;
                state["hunger"] = Clamp(N(state, "hunger") - HungerPerSec * drain * dt, 0, 100);
                state["thirst"] = Clamp(N(state, "thirst") - ThirstPerSec * drain * dt, 0, 100);
                double shift = Math.Min(Math.Abs(target - N(state, "temperature")), TempShiftPerSec * dt);
                state["temperature"] = Clamp(N(state, "temperature") + Sign(target - N(state, "temperature")) * shift, 0, 100);
                state["oxygen"] = Clamp(N(state, "oxygen") + (underwater ? -OxygenDrainPerSec : OxygenRegenPerSec) * dt, 0, 100);
                double regenMult = Util.Num(pen["regenMultiplier"]);
                if (effort > 0) state["stamina"] = Clamp(N(state, "stamina") - StaminaDrainPerSec * effort * dt, 0, 100);
                else state["stamina"] = Clamp(N(state, "stamina") + StaminaRegenPerSec * regenMult * dt, 0, 100);
                double hpDelta = HpRegenPerSec * regenMult * dt;
                var buffs = Util.L(state["buffs"]);
                foreach (object bo in buffs)
                {
                    var b = Util.O(bo);
                    double t = Math.Min(dt, Util.Num(b["remaining"]));
                    hpDelta += Util.Num(Util.Get(b, "hpRegenPerSec")) * t;
                    b["remaining"] = Util.Num(b["remaining"]) - t;
                }
                var kept = new List<object>();
                foreach (object bo in buffs) if (Util.Num(Util.Get(bo, "remaining")) > 1e-9) kept.Add(bo);
                state["buffs"] = kept;
                if ((bool)pen["drowning"]) hpDelta -= HpDrainDrowningPerSec * dt;
                if ((bool)pen["hypothermia"] || (bool)pen["overheating"]) hpDelta -= HpDrainExtremeTempPerSec * dt;
                state["hp"] = Clamp(N(state, "hp") + hpDelta, 0, N(state, "maxHp"));
                state["mana"] = Clamp(N(state, "mana") + ManaRegenPerSec * dt, 0, N(state, "maxMana"));
                if (N(state, "hp") <= 0) state["dead"] = true;
            }
            return state;
        }

        private static bool TruthyNum(object v)
        {
            if (v == null) return false;
            if (v is bool) return (bool)v;
            if (Util.IsNum(v)) return Util.Num(v) != 0;
            return true;
        }

        public static Dictionary<string, object> ConsumeFoodOrPotion(Dictionary<string, object> state, string itemId, Dictionary<string, object> db)
        {
            if ((bool)state["dead"]) return Util.Dict("ok", false, "reason", "morto");
            var it = Util.O(Util.Get(Db.Map(db, "items"), itemId));
            if (it == null) return Util.Dict("ok", false, "reason", "item_inexistente");
            var e = Util.O(Util.Get(it, "effect"));
            if (e == null) return Util.Dict("ok", false, "reason", "sem_efeito");
            var applied = new Dictionary<string, object>();
            if (TruthyNum(Util.Get(e, "restore_hp")))
            {
                double b = N(state, "hp");
                state["hp"] = Math.Min(N(state, "maxHp"), b + Util.Num(e["restore_hp"]));
                applied["hp"] = N(state, "hp") - b;
            }
            if (TruthyNum(Util.Get(e, "restore_mana")))
            {
                double b = N(state, "mana");
                state["mana"] = Math.Min(N(state, "maxMana"), b + Util.Num(e["restore_mana"]));
                applied["mana"] = N(state, "mana") - b;
            }
            if (TruthyNum(Util.Get(e, "hunger_restore_percent")))
            {
                double b = N(state, "hunger");
                state["hunger"] = Math.Min(100, b + Util.Num(e["hunger_restore_percent"]) * 100);
                applied["hunger"] = N(state, "hunger") - b;
            }
            if (TruthyNum(Util.Get(e, "thirst_restore_percent")))
            {
                double b = N(state, "thirst");
                state["thirst"] = Math.Min(100, b + Util.Num(e["thirst_restore_percent"]) * 100);
                applied["thirst"] = N(state, "thirst") - b;
            }
            if (TruthyNum(Util.Get(e, "hp_regen_per_sec")))
            {
                Util.L(state["buffs"]).Add(Util.Dict("source", itemId, "hpRegenPerSec", e["hp_regen_per_sec"], "remaining", 600.0));
                applied["hpRegenPerSec"] = e["hp_regen_per_sec"];
            }
            if (applied.Count == 0) return Util.Dict("ok", false, "reason", "sem_efeito_de_sobrevivencia");
            return Util.Dict("ok", true, "applied", applied);
        }
    }
}
