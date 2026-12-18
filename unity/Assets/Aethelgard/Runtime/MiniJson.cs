// Parser/serializador JSON mínimo, sem dependências (C# 7.3, compatível com IL2CPP).
// Parse: objeto -> Dictionary<string,object>, array -> List<object>, número -> double, string, bool, null.
// Por padrão chaves com valor null são descartadas (equivale a "ausente", como no Lua/JS do motor).
using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Aethelgard
{
    public static class MiniJson
    {
        public static object Parse(string json, bool dropNulls = true)
        {
            if (json == null) throw new ArgumentNullException("json");
            var p = new Parser(json, dropNulls);
            p.SkipWs();
            object v = p.ReadValue();
            p.SkipWs();
            if (!p.AtEnd) throw p.Error("conteudo extra apos o JSON");
            return v;
        }

        public static string Serialize(object value, bool pretty = false)
        {
            var sb = new StringBuilder();
            Write(sb, value, pretty, 0);
            return sb.ToString();
        }

        // ---------------------------------------------------------------- parser
        private sealed class Parser
        {
            private readonly string s;
            private readonly bool dropNulls;
            private int i;

            public Parser(string text, bool dropNulls)
            {
                s = text;
                this.dropNulls = dropNulls;
                if (s.Length > 0 && s[0] == '\uFEFF') i = 1; // BOM
            }

            public bool AtEnd { get { return i >= s.Length; } }

            public Exception Error(string msg)
            {
                return new FormatException("JSON invalido na posicao " + i + ": " + msg);
            }

            public void SkipWs()
            {
                while (i < s.Length)
                {
                    char c = s[i];
                    if (c == ' ' || c == '\t' || c == '\r' || c == '\n') i++;
                    else break;
                }
            }

            public object ReadValue()
            {
                if (AtEnd) throw Error("fim inesperado");
                char c = s[i];
                if (c == '{') return ReadObject();
                if (c == '[') return ReadArray();
                if (c == '"') return ReadString();
                if (c == 't') { Expect("true"); return true; }
                if (c == 'f') { Expect("false"); return false; }
                if (c == 'n') { Expect("null"); return null; }
                return ReadNumber();
            }

            private void Expect(string word)
            {
                if (string.CompareOrdinal(s, i, word, 0, word.Length) != 0) throw Error("esperado " + word);
                i += word.Length;
            }

            private object ReadObject()
            {
                var o = new Dictionary<string, object>();
                i++; // {
                SkipWs();
                if (!AtEnd && s[i] == '}') { i++; return o; }
                while (true)
                {
                    SkipWs();
                    if (AtEnd || s[i] != '"') throw Error("chave de objeto esperada");
                    string k = ReadString();
                    SkipWs();
                    if (AtEnd || s[i] != ':') throw Error("':' esperado");
                    i++;
                    SkipWs();
                    object v = ReadValue();
                    if (v != null || !dropNulls) o[k] = v;
                    SkipWs();
                    if (AtEnd) throw Error("fim inesperado em objeto");
                    char d = s[i++];
                    if (d == '}') return o;
                    if (d != ',') throw Error("',' ou '}' esperado");
                }
            }

            private object ReadArray()
            {
                var a = new List<object>();
                i++; // [
                SkipWs();
                if (!AtEnd && s[i] == ']') { i++; return a; }
                while (true)
                {
                    SkipWs();
                    a.Add(ReadValue());
                    SkipWs();
                    if (AtEnd) throw Error("fim inesperado em array");
                    char d = s[i++];
                    if (d == ']') return a;
                    if (d != ',') throw Error("',' ou ']' esperado");
                }
            }

            private string ReadString()
            {
                i++; // "
                var sb = new StringBuilder();
                while (true)
                {
                    if (AtEnd) throw Error("string nao terminada");
                    char c = s[i++];
                    if (c == '"') return sb.ToString();
                    if (c != '\\') { sb.Append(c); continue; }
                    if (AtEnd) throw Error("escape incompleto");
                    char e = s[i++];
                    switch (e)
                    {
                        case 'n': sb.Append('\n'); break;
                        case 't': sb.Append('\t'); break;
                        case 'r': sb.Append('\r'); break;
                        case 'b': sb.Append('\b'); break;
                        case 'f': sb.Append('\f'); break;
                        case '/': sb.Append('/'); break;
                        case '\\': sb.Append('\\'); break;
                        case '"': sb.Append('"'); break;
                        case 'u':
                            if (i + 4 > s.Length) throw Error("\\u incompleto");
                            sb.Append((char)int.Parse(s.Substring(i, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture));
                            i += 4;
                            break;
                        default: throw Error("escape invalido");
                    }
                }
            }

            private object ReadNumber()
            {
                int start = i;
                while (i < s.Length)
                {
                    char c = s[i];
                    if ((c >= '0' && c <= '9') || c == '-' || c == '+' || c == '.' || c == 'e' || c == 'E') i++;
                    else break;
                }
                if (i == start) throw Error("valor inesperado");
                double d;
                if (!double.TryParse(s.Substring(start, i - start), NumberStyles.Float, CultureInfo.InvariantCulture, out d)) throw Error("numero invalido");
                return d;
            }
        }

        // ------------------------------------------------------------ serializer
        private static void Indent(StringBuilder sb, bool pretty, int level)
        {
            if (!pretty) return;
            sb.Append('\n');
            for (int k = 0; k < level; k++) sb.Append("  ");
        }

        private static void Write(StringBuilder sb, object v, bool pretty, int level)
        {
            if (v == null) { sb.Append("null"); return; }
            string str = v as string;
            if (str != null) { WriteString(sb, str); return; }
            if (v is bool) { sb.Append((bool)v ? "true" : "false"); return; }
            if (v is double || v is float || v is int || v is long || v is short || v is byte || v is decimal || v is uint || v is ulong)
            {
                double d = Convert.ToDouble(v, CultureInfo.InvariantCulture);
                if (double.IsNaN(d) || double.IsInfinity(d)) { sb.Append("null"); return; }
                if (d == Math.Floor(d) && Math.Abs(d) < 1e15) sb.Append(((long)d).ToString(CultureInfo.InvariantCulture));
                else sb.Append(d.ToString("R", CultureInfo.InvariantCulture));
                return;
            }
            var dict = v as IDictionary<string, object>;
            if (dict != null)
            {
                if (dict.Count == 0) { sb.Append("{}"); return; }
                sb.Append('{');
                bool first = true;
                foreach (var kv in dict)
                {
                    if (!first) sb.Append(',');
                    first = false;
                    Indent(sb, pretty, level + 1);
                    WriteString(sb, kv.Key);
                    sb.Append(pretty ? ": " : ":");
                    Write(sb, kv.Value, pretty, level + 1);
                }
                Indent(sb, pretty, level);
                sb.Append('}');
                return;
            }
            var list = v as IEnumerable;
            if (list != null)
            {
                sb.Append('[');
                bool first = true;
                foreach (object x in list)
                {
                    if (!first) sb.Append(',');
                    first = false;
                    Indent(sb, pretty, level + 1);
                    Write(sb, x, pretty, level + 1);
                }
                if (!first) Indent(sb, pretty, level);
                sb.Append(']');
                return;
            }
            // tipos nao suportados (delegates etc.) viram null
            sb.Append("null");
        }

        private static void WriteString(StringBuilder sb, string s)
        {
            sb.Append('"');
            foreach (char c in s)
            {
                switch (c)
                {
                    case '"': sb.Append("\\\""); break;
                    case '\\': sb.Append("\\\\"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    case '\b': sb.Append("\\b"); break;
                    case '\f': sb.Append("\\f"); break;
                    default:
                        if (c < 0x20) sb.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
                        else sb.Append(c);
                        break;
                }
            }
            sb.Append('"');
        }
    }
}
