// Utilitários do motor Aethelgard (C# 7.3, sem dynamic/Newtonsoft). Porta de godot/engine/util.gd e defold/aethelgard/util.lua.
// Dados dinâmicos: Dictionary<string,object> (objeto), List<object> (lista), double (todo número), string, bool, null.
// Convenção: null == ausente (como nil no Lua / undefined no JS); `Dict(...)` descarta pares com valor null.
using System;
using System.Collections.Generic;
using System.Globalization;

namespace Aethelgard
{
    public static class Util
    {
        private static readonly Random SharedRandom = new Random();

        /// <summary>RNG padrão em [0,1) quando nenhum Func&lt;double&gt; é injetado.</summary>
        public static double DefaultRng() { return SharedRandom.NextDouble(); }

        /// <summary>Sequência cíclica de valores (equivalente ao {seq,i} do GDScript), para testes.</summary>
        public static Func<double> SeqRng(IList<double> seq)
        {
            int i = 0;
            return delegate { double v = seq[i % seq.Count]; i++; return v; };
        }

        /// <summary>Lê o RNG guardado numa entidade/opções (chave "rng" com Func&lt;double&gt;); null se ausente.</summary>
        public static Func<double> RngOf(object o)
        {
            return Get(o, "rng") as Func<double>;
        }

        // Math.round do JavaScript: .5 sobe (inclusive para negativos).
        public static double Round(double x) { return Math.Floor(x + 0.5); }

        // ---- acesso a dados dinâmicos ------------------------------------------------------
        public static object Get(object o, string key)
        {
            var d = o as Dictionary<string, object>;
            if (d == null) return null;
            object v;
            return d.TryGetValue(key, out v) ? v : null;
        }

        public static object Get(object o, string k1, string k2) { return Get(Get(o, k1), k2); }
        public static object Get(object o, string k1, string k2, string k3) { return Get(Get(Get(o, k1), k2), k3); }

        public static object Get(object o, string k1, string k2, string k3, string k4) { return Get(Get(Get(Get(o, k1), k2), k3), k4); }

        public static bool Has(object o, string key) { return Get(o, key) != null; }

        public static bool IsNum(object o) { return o is double || o is int || o is long || o is float || o is short || o is byte; }

        /// <summary>Número (ou def se ausente / não numérico). Equivale a `a ?? def` do JS.</summary>
        public static double Num(object o, double def = 0)
        {
            if (o is double) return (double)o;
            if (IsNum(o)) return Convert.ToDouble(o, CultureInfo.InvariantCulture);
            return def;
        }

        public static double Num(object o, string key, double def = 0) { return Num(Get(o, key), def); }

        public static string Str(object o) { return o as string; }
        public static string Str(object o, string key) { return Get(o, key) as string; }

        /// <summary>Truthiness do Lua: só null e false são falsos (0 e "" são verdadeiros).</summary>
        public static bool Truthy(object o)
        {
            if (o == null) return false;
            if (o is bool) return (bool)o;
            return true;
        }

        public static Dictionary<string, object> O(object o) { return o as Dictionary<string, object>; }
        public static List<object> L(object o) { return o as List<object>; }
        public static Dictionary<string, object> OrNew(object o) { return (o as Dictionary<string, object>) ?? new Dictionary<string, object>(); }
        public static List<object> OrNewList(object o) { return (o as List<object>) ?? new List<object>(); }

        /// <summary>Atribui; valor null remove a chave (como `t[k] = nil`).</summary>
        public static void Put(Dictionary<string, object> o, string key, object v)
        {
            if (v == null) o.Remove(key); else o[key] = v;
        }

        /// <summary>Dict("a", 1.0, "b", "x"): ignora pares cujo valor é null. Números int são convertidos para double.</summary>
        public static Dictionary<string, object> Dict(params object[] kv)
        {
            var d = new Dictionary<string, object>();
            for (int i = 0; i + 1 < kv.Length; i += 2)
            {
                object v = kv[i + 1];
                if (v == null) continue;
                if (v is int || v is long || v is float) v = Convert.ToDouble(v, CultureInfo.InvariantCulture);
                d[(string)kv[i]] = v;
            }
            return d;
        }

        public static List<object> List(params object[] items) { return new List<object>(items); }

        public static bool Contains(object list, object v)
        {
            var l = list as List<object>;
            if (l == null) return false;
            foreach (object x in l)
            {
                if (x == null) { if (v == null) return true; continue; }
                if (IsNum(x) && IsNum(v)) { if (Num(x) == Num(v)) return true; continue; }
                if (x.Equals(v)) return true;
            }
            return false;
        }

        public static bool StartsWith(string s, string prefix)
        {
            return s != null && s.StartsWith(prefix, StringComparison.Ordinal);
        }

        public static Dictionary<string, object> ShallowCopy(Dictionary<string, object> d)
        {
            return d == null ? null : new Dictionary<string, object>(d);
        }

        /// <summary>Cópia profunda de objetos/listas; delegates e demais valores são copiados por referência.</summary>
        public static object DeepCopy(object v)
        {
            var d = v as Dictionary<string, object>;
            if (d != null)
            {
                var o = new Dictionary<string, object>();
                foreach (var kv in d) o[kv.Key] = DeepCopy(kv.Value);
                return o;
            }
            var l = v as List<object>;
            if (l != null)
            {
                var o = new List<object>(l.Count);
                foreach (object x in l) o.Add(DeepCopy(x));
                return o;
            }
            return v;
        }

        /// <summary>Chaves ordenadas (ordinal), como table.sort / Array.sort do JS.</summary>
        public static List<string> SortedKeys(object d)
        {
            var ks = new List<string>();
            var o = d as Dictionary<string, object>;
            if (o != null) ks.AddRange(o.Keys);
            ks.Sort(string.CompareOrdinal);
            return ks;
        }

        public static List<object> SortedKeysList(object d)
        {
            var r = new List<object>();
            foreach (string k in SortedKeys(d)) r.Add(k);
            return r;
        }

        /// <summary>Número como texto invariante (1 -> "1", 1.5 -> "1.5"), igual à concatenação do JS/Lua.</summary>
        public static string NumStr(double d)
        {
            return d.ToString("R", CultureInfo.InvariantCulture);
        }
    }
}
