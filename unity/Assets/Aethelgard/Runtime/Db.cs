// Monta o objeto `data` (mesmo formato de src/dataLoader.js) a partir do bundle (aethelgard-db.json, via `npm run export-bundle`).
// Porta de defold/aethelgard/db.lua. `data` é um Dictionary<string,object> com chaves bundle, maps, raw, spellIds.
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Db
    {
        /// <summary>Atalho: data.maps[name] (ex.: "spells", "monsters", "items").</summary>
        public static Dictionary<string, object> Map(Dictionary<string, object> data, string name)
        {
            return Util.O(Util.Get(Util.Get(data, "maps"), name));
        }

        public static Dictionary<string, object> FromBundle(object bundleObj)
        {
            var bundle = Util.O(bundleObj);
            var t = Util.O(bundle["tables"]);
            var meta = Util.OrNew(Util.Get(bundle, "meta"));

            var gradeSrc = Util.OrNew(Util.Get(t, "mastery_grades"));
            var grades = new List<object>();
            foreach (string k in Util.SortedKeys(gradeSrc))
            {
                object g = gradeSrc[k];
                double gv = Util.Num(Util.Get(g, "grade"));
                int i = grades.Count;
                while (i > 0 && Util.Num(Util.Get(grades[i - 1], "grade")) > gv) i--; // inserção estável por grade
                grades.Insert(i, g);
            }

            var maps = new Dictionary<string, object>();
            foreach (string n in new[] { "elements", "currencies", "items", "relics", "spells", "monsters", "recipes", "factions", "regions", "deities", "quests" })
                Util.Put(maps, n, Util.Get(t, n));

            var raw = Util.Dict(
                "elements", Util.Dict(
                    "multiplier_scale", Util.Get(meta, "multiplier_scale"), "matrix", Util.Get(meta, "matrix"),
                    "reactions", Util.Get(meta, "reactions"), "reaction_window_seconds", Util.Get(meta, "reaction_window_seconds"),
                    "combat", Util.Get(meta, "combat")),
                "spells", Util.Dict("mastery_grades", grades),
                "items", Util.Dict("weapon_classes", Util.Get(meta, "weapon_classes"), "quality_levels", Util.Get(meta, "quality_levels")),
                "factions", Util.Dict("reputation_scale", Util.Get(meta, "reputation_scale")),
                "recipes", Util.Dict("services", Util.Get(meta, "services")));

            var spellIds = new List<object>();
            foreach (string k in Util.SortedKeys(Util.Get(t, "spells"))) spellIds.Add(k);

            return Util.Dict("bundle", bundle, "maps", maps, "raw", raw, "spellIds", spellIds);
        }
    }
}
