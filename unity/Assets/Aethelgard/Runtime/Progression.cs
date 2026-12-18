// Progressão: níveis 1 a 100 em 8 faixas e 10 atributos. Porta de defold/aethelgard/progression.lua (fonte: src/progression.js).
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Progression
    {
        public const double MaxLevel = 10000;
        public const double PointsPerLevel = 3;
        public const double BaseAttribute = 5;
        public static readonly string[] Attributes = { "strength", "vitality", "resistance", "agility", "dexterity", "intelligence", "wisdom", "perception", "spirit", "luck" };

        private static Dictionary<string, object> Tier(string id, string name, double min, double max)
        {
            return Util.Dict("id", id, "name", name, "min", min, "max", max);
        }

        public static readonly Dictionary<string, object>[] Tiers =
        {
            Tier("iniciante", "Iniciante", 1, 10), Tier("aprendiz", "Aprendiz", 11, 20), Tier("experiente", "Experiente", 21, 35),
            Tier("veterano", "Veterano", 36, 50), Tier("especialista", "Especialista", 51, 65), Tier("mestre", "Mestre", 66, 80),
            Tier("lendario", "Lendário", 81, 95), Tier("mitico", "Mítico", 96, 100),
            Tier("ascendente", "Ascendente", 101, 500), Tier("celestial", "Celestial", 501, 2000),
            Tier("primordial", "Primordial", 2001, 5000), Tier("arquimago", "Arquimago", 5001, 10000),
        };

        private static bool IsInt(double? n) { return n.HasValue && n.Value == Math.Floor(n.Value) && !double.IsInfinity(n.Value); }
        private static bool IsFinite(double? n) { return n.HasValue && !double.IsNaN(n.Value) && !double.IsInfinity(n.Value); }

        public static Dictionary<string, object> CreateProgression()
        {
            var attrs = new Dictionary<string, object>();
            foreach (string a in Attributes) attrs[a] = BaseAttribute;
            return Util.Dict("level", 1.0, "xp", 0.0, "attributePoints", 0.0, "attributes", attrs);
        }

        public static Dictionary<string, object> GetLevelTier(double? level)
        {
            if (!IsInt(level)) return null;
            foreach (var t in Tiers)
                if (level.Value >= Util.Num(t["min"]) && level.Value <= Util.Num(t["max"])) return t;
            return null;
        }

        public static double MonsterXp(double monsterLevel, string rarity, double heroLevel)
        {
            double mult = 1;
            switch (rarity)
            {
                case "comum": mult = 1; break; case "incomum": mult = 1.5; break; case "raro": mult = 2.5; break; case "elite": mult = 4; break;
                case "raro_alfa": mult = 5; break; case "elite_chefe": mult = 8; break; case "chefe_mundial": mult = 15; break; case "chefe_final": mult = 25; break;
            }
            double diff = heroLevel - monsterLevel, factor = 1;
            if (diff < 0) factor = Math.Min(1.5, 1 - 0.1 * diff);
            else if (diff > 5) factor = Math.Max(0.05, 1 - 0.1 * (diff - 5));
            return Math.Max(1, Math.Floor(monsterLevel * mult * factor + 0.5));
        }

        public static double? XpForNextLevel(double level)
        {
            if (level >= MaxLevel) return null;
            return 100 * level;
        }

        public static Dictionary<string, object> AddXp(Dictionary<string, object> ch, double? amount)
        {
            if (!IsFinite(amount) || amount.Value <= 0) return Util.Dict("ok", false, "reason", "quantidade_invalida");
            double startLevel = Util.Num(ch["level"]);
            if (startLevel >= MaxLevel) return Util.Dict("ok", true, "levelsGained", 0.0, "level", startLevel, "capped", true);
            double level = startLevel, xp = Util.Num(ch["xp"]) + amount.Value, points = Util.Num(ch["attributePoints"]);
            while (level < MaxLevel && xp >= XpForNextLevel(level).Value)
            {
                xp -= XpForNextLevel(level).Value;
                level++;
                points += PointsPerLevel;
            }
            bool capped = level >= MaxLevel;
            if (capped) xp = 0;
            ch["xp"] = xp; ch["level"] = level; ch["attributePoints"] = points;
            return Util.Dict("ok", true, "levelsGained", level - startLevel, "level", level, "capped", capped);
        }

        public static Dictionary<string, object> AllocateAttributePoint(Dictionary<string, object> ch, string attrName, double? amount = 1)
        {
            if (!amount.HasValue) amount = 1; // null = padrão (1), como no Lua/JS
            if (Array.IndexOf(Attributes, attrName) < 0) return Util.Dict("ok", false, "reason", "atributo_invalido");
            if (!IsInt(amount) || amount.Value <= 0) return Util.Dict("ok", false, "reason", "quantidade_invalida");
            double pts = Util.Num(ch["attributePoints"]);
            if (pts < amount.Value) return Util.Dict("ok", false, "reason", "pontos_insuficientes");
            ch["attributePoints"] = pts - amount.Value;
            var attrs = Util.O(ch["attributes"]);
            attrs[attrName] = Util.Num(attrs[attrName]) + amount.Value;
            return Util.Dict("ok", true, "attribute", attrName, "value", attrs[attrName], "pointsLeft", ch["attributePoints"]);
        }
    }
}
