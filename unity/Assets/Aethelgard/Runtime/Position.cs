// Posição 2D (metros). Porta de defold/aethelgard/position.lua (fonte: src/position.js).
// Entidade: { pos = {x, y}, facing = {x, y}? }. Sem `facing`, a entidade encara quem se aproxima.
// Provisórios: atrás do alvo = 1.5 m; piscar = até 10 m, recuo padrão 5 m.
using System;
using System.Collections.Generic;

namespace Aethelgard
{
    public static class Position
    {
        public const double BehindDistance = 1.5;
        public const double BlinkMax = 10;
        public const double BlinkDefaultRetreat = 5;

        private static bool Finite(object n)
        {
            if (!Util.IsNum(n)) return false;
            double d = Util.Num(n);
            return !double.IsNaN(d) && !double.IsInfinity(d);
        }

        private static double Hypot(double x, double y) { return Math.Sqrt(x * x + y * y); }

        public static bool Has(object e)
        {
            var p = Util.O(Util.Get(e, "pos"));
            return p != null && Finite(Util.Get(p, "x")) && Finite(Util.Get(p, "y"));
        }

        public static double Dist(Dictionary<string, object> a, Dictionary<string, object> b)
        {
            return Hypot(Util.Num(a["x"]) - Util.Num(b["x"]), Util.Num(a["y"]) - Util.Num(b["y"]));
        }

        public static bool InRadius(Dictionary<string, object> center, object e, double r)
        {
            return Has(e) && Dist(center, Util.O(Util.Get(e, "pos"))) <= r;
        }

        private static Dictionary<string, object> Pt(double x, double y) { return Util.Dict("x", x, "y", y); }

        private static Dictionary<string, object> Unit(double x, double y, Dictionary<string, object> fallback)
        {
            double l = Hypot(x, y);
            if (l == 0) return fallback;
            return Pt(x / l, y / l);
        }

        private static Dictionary<string, object> Copy(object p)
        {
            return Pt(Util.Num(Util.Get(p, "x")), Util.Num(Util.Get(p, "y")));
        }

        // Ponto atrás de `target` (oposto ao lado que ele encara), a `d` metros.
        public static Dictionary<string, object> BehindOf(Dictionary<string, object> target, Dictionary<string, object> from, double? d = null)
        {
            double dd = d.HasValue ? d.Value : BehindDistance;
            var f = Util.O(Util.Get(target, "facing"));
            var tp = Util.O(target["pos"]);
            Dictionary<string, object> face;
            if (f != null && (Util.Num(Util.Get(f, "x")) != 0 || Util.Num(Util.Get(f, "y")) != 0))
                face = Unit(Util.Num(Util.Get(f, "x")), Util.Num(Util.Get(f, "y")), Pt(1, 0));
            else
                face = Unit(Util.Num(from["x"]) - Util.Num(tp["x"]), Util.Num(from["y"]) - Util.Num(tp["y"]), Pt(1, 0));
            return Pt(Util.Num(tp["x"]) - Util.Num(face["x"]) * dd, Util.Num(tp["y"]) - Util.Num(face["y"]) * dd);
        }

        public static Dictionary<string, object> TeleportBehind(Dictionary<string, object> caster, Dictionary<string, object> target, double? d = null)
        {
            if (!Has(caster) || !Has(target)) return Util.Dict("ok", false, "reason", "sem_posicao");
            var from = Copy(caster["pos"]);
            caster["pos"] = BehindOf(target, Util.O(caster["pos"]), d);
            return Util.Dict("ok", true, "from", from, "to", Copy(caster["pos"]));
        }

        // Teletransporte curto: vai até `dest`, limitado a `max` metros do ponto de partida.
        public static Dictionary<string, object> Blink(Dictionary<string, object> entity, Dictionary<string, object> dest, double? max = null)
        {
            double mx = max.HasValue ? max.Value : BlinkMax;
            if (!Has(entity)) return Util.Dict("ok", false, "reason", "sem_posicao");
            var from = Copy(entity["pos"]);
            double d = Dist(from, dest);
            double k = 1.0;
            if (d > mx) k = mx / d;
            entity["pos"] = Pt(Util.Num(from["x"]) + (Util.Num(dest["x"]) - Util.Num(from["x"])) * k, Util.Num(from["y"]) + (Util.Num(dest["y"]) - Util.Num(from["y"])) * k);
            return Util.Dict("ok", true, "from", from, "to", Copy(entity["pos"]), "clamped", d > mx);
        }

        // Destino padrão sem ponto escolhido: recua em linha reta, afastando-se do alvo.
        public static Dictionary<string, object> RetreatPoint(Dictionary<string, object> entity, Dictionary<string, object> away, double? d = null)
        {
            double dd = d.HasValue ? d.Value : BlinkDefaultRetreat;
            var ep = Util.O(entity["pos"]);
            var dir = Unit(Util.Num(ep["x"]) - Util.Num(away["x"]), Util.Num(ep["y"]) - Util.Num(away["y"]), Pt(-1, 0));
            return Pt(Util.Num(ep["x"]) + Util.Num(dir["x"]) * dd, Util.Num(ep["y"]) + Util.Num(dir["y"]) * dd);
        }
    }
}
