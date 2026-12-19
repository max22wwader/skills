// MonoBehaviour simples do Aethelgard: carrega o banco (Resources/aethelgard-db.json), cria um jogador e um monstro
// e expõe CastSpell/Attack. Cria um uGUI mínimo por código (botão por magia + log). NÃO testado dentro do Unity.
// Uso: GameObject vazio -> Add Component -> AethelgardGame -> Play.
using System;
using System.Collections.Generic;
using System.Text;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Aethelgard
{
    public class AethelgardGame : MonoBehaviour
    {
        [Tooltip("Id do monstro alvo (ver tables.monsters no banco), ex.: MOB_001.")]
        public string monsterId = "MOB_001";
        [Tooltip("Cria o uGUI de teste (botões de magia + log).")]
        public bool buildUi = true;
        [Tooltip("Segundos de jogo avançados a cada ação (as reações duram 5 s).")]
        public double secondsPerAction = 1.0;

        public Dictionary<string, object> Data { get; private set; }
        public Dictionary<string, object> Player { get; private set; }
        public Dictionary<string, object> Monster { get; private set; }
        public double Now { get; private set; }

        private Text logText;
        private readonly List<string> lines = new List<string>();

        private void Start()
        {
            var asset = Resources.Load<TextAsset>("aethelgard-db");
            if (asset == null)
            {
                Debug.LogError("[Aethelgard] Resources/aethelgard-db.json não encontrado.");
                return;
            }
            Data = Db.FromBundle(MiniJson.Parse(asset.text));
            Player = NewPlayer();
            Monster = Combat.SpawnMonster(Data, monsterId);
            Log("Banco carregado: " + Util.SortedKeys(Db.Map(Data, "spells")).Count + " magias, " + Util.SortedKeys(Db.Map(Data, "monsters")).Count + " monstros.");
            Log("Alvo: " + Util.Str(Monster, "name") + " (HP " + Util.Num(Monster["hp"]) + ")");
            if (buildUi) BuildUi();
        }

        // Jogador de teste: maestria 1 em todos os elementos, mana/HP generosos.
        private Dictionary<string, object> NewPlayer()
        {
            var mastery = new Dictionary<string, object>();
            foreach (string id in Util.SortedKeys(Db.Map(Data, "elements"))) mastery[id] = 1.0;
            return Util.Dict(
                "stats", Util.Dict("hp", 1000.0, "mana", 5000.0, "attack", 50.0, "defense", 20.0, "magic", 80.0, "speed", 10.0),
                "hp", 1000.0, "mana", 5000.0, "level", 1.0, "mastery", mastery, "cooldowns", new Dictionary<string, object>());
        }

        public void ResetMonster()
        {
            if (Data == null) return;
            Monster = Combat.SpawnMonster(Data, monsterId);
            Player["mana"] = 5000.0;
            Player["hp"] = 1000.0;
            Player["cooldowns"] = new Dictionary<string, object>();
            Now = 0;
            Log("--- monstro reiniciado ---");
        }

        public Dictionary<string, object> CastSpell(string spellId)
        {
            if (Data == null) return null;
            var spell = Util.O(Util.Get(Db.Map(Data, "spells"), spellId));
            if (spell == null) { Log("Magia inexistente: " + spellId); return null; }
            Now += secondsPerAction;
            var r = Combat.CastSpell(Data, Player, spell, Monster, Now, null);
            Report(Util.Str(spell, "name"), r);
            return r;
        }

        public Dictionary<string, object> Attack()
        {
            if (Data == null) return null;
            Now += secondsPerAction;
            var r = Combat.PhysicalAttack(Data, Player, Monster, Util.Dict("now", Now));
            Report("Ataque", r);
            return r;
        }

        private void Report(string label, Dictionary<string, object> r)
        {
            var sb = new StringBuilder();
            sb.Append("[t=").Append(Util.NumStr(Now)).Append("] ").Append(label).Append(": ");
            if (!(Util.Get(r, "ok") == null || (bool)r["ok"])) sb.Append("falhou (").Append(Util.Str(r, "reason")).Append(")");
            else
            {
                sb.Append("dano ").Append(Util.NumStr(Util.Num(Util.Get(r, "damage"))));
                if (Util.Truthy(Util.Get(r, "isCrit"))) sb.Append(" CRIT");
                sb.Append(" (x").Append(Util.NumStr(Util.Num(Util.Get(r, "elementMultiplier"), 1))).Append(" elemento)");
                var reaction = Util.O(Util.Get(r, "reaction"));
                if (reaction != null) sb.Append("  >> REAÇÃO: ").Append(Util.Str(reaction, "name") ?? Util.Str(reaction, "id"));
            }
            sb.Append(" | HP alvo ").Append(Util.NumStr(Util.Num(Monster["hp"])));
            Log(sb.ToString());
        }

        public void Log(string msg)
        {
            Debug.Log("[Aethelgard] " + msg);
            lines.Add(msg);
            if (lines.Count > 60) lines.RemoveAt(0);
            if (logText != null) logText.text = string.Join("\n", lines.ToArray());
        }

        // ---------------------------------------------------------------- uGUI mínimo
        private Font font;

        private void BuildUi()
        {
            if (FindObjectOfType<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem");
                es.AddComponent<EventSystem>();
                es.AddComponent<StandaloneInputModule>(); // com o novo Input System, troque por InputSystemUIInputModule
            }
            font = Font.CreateDynamicFontFromOSFont("Arial", 14);
            var canvasGo = new GameObject("AethelgardCanvas");
            var canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1280, 720);
            canvasGo.AddComponent<GraphicRaycaster>();

            // Painel esquerdo: botões (rolável). Painel direito: log.
            var left = Panel(canvasGo.transform, "Magias", new Vector2(0, 0), new Vector2(0.45f, 1), new Color(0.08f, 0.08f, 0.12f, 0.9f));
            var content = Scroll(left, "Conteudo");
            var vlg = content.gameObject.AddComponent<VerticalLayoutGroup>();
            vlg.childControlHeight = true; vlg.childControlWidth = true; vlg.childForceExpandHeight = false; vlg.spacing = 4; vlg.padding = new RectOffset(6, 6, 6, 6);
            content.gameObject.AddComponent<ContentSizeFitter>().verticalFit = ContentSizeFitter.FitMode.PreferredSize;

            AddButton(content, "Ataque físico", delegate { Attack(); });
            AddButton(content, "Reiniciar monstro", delegate { ResetMonster(); });
            var spells = Db.Map(Data, "spells");
            foreach (string id in Util.SortedKeys(spells))
            {
                string sid = id;
                var sp = Util.O(spells[id]);
                string caption = id + "  " + Util.Str(sp, "name") + "  [" + (Util.Str(sp, "school") ?? "").Replace("ELEM_", "") + "]";
                AddButton(content, caption, delegate { CastSpell(sid); });
            }

            var right = Panel(canvasGo.transform, "Log", new Vector2(0.45f, 0), new Vector2(1, 1), new Color(0.04f, 0.04f, 0.06f, 0.9f));
            var tgo = new GameObject("LogText");
            tgo.transform.SetParent(right, false);
            logText = tgo.AddComponent<Text>();
            logText.font = font; logText.fontSize = 14; logText.color = Color.white; logText.alignment = TextAnchor.LowerLeft;
            logText.horizontalOverflow = HorizontalWrapMode.Wrap; logText.verticalOverflow = VerticalWrapMode.Truncate;
            var rt = logText.rectTransform;
            rt.anchorMin = Vector2.zero; rt.anchorMax = Vector2.one; rt.offsetMin = new Vector2(8, 8); rt.offsetMax = new Vector2(-8, -8);
            logText.text = string.Join("\n", lines.ToArray());
        }

        private static RectTransform Panel(Transform parent, string name, Vector2 min, Vector2 max, Color color)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var img = go.AddComponent<Image>();
            img.color = color;
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = min; rt.anchorMax = max; rt.offsetMin = Vector2.zero; rt.offsetMax = Vector2.zero;
            return rt;
        }

        private static RectTransform Scroll(RectTransform panel, string name)
        {
            var sv = panel.gameObject.AddComponent<ScrollRect>();
            panel.gameObject.AddComponent<RectMask2D>();
            var go = new GameObject(name);
            go.transform.SetParent(panel, false);
            var rt = go.AddComponent<RectTransform>();
            rt.anchorMin = new Vector2(0, 1); rt.anchorMax = new Vector2(1, 1); rt.pivot = new Vector2(0.5f, 1);
            rt.offsetMin = Vector2.zero; rt.offsetMax = Vector2.zero;
            sv.content = rt; sv.horizontal = false; sv.vertical = true; sv.scrollSensitivity = 30;
            return rt;
        }

        private void AddButton(RectTransform parent, string caption, UnityEngine.Events.UnityAction onClick)
        {
            var go = new GameObject("Btn " + caption);
            go.transform.SetParent(parent, false);
            var img = go.AddComponent<Image>();
            img.color = new Color(0.2f, 0.25f, 0.4f, 1f);
            var btn = go.AddComponent<Button>();
            btn.targetGraphic = img;
            btn.onClick.AddListener(onClick);
            go.AddComponent<LayoutElement>().minHeight = 28;
            var tgo = new GameObject("Text");
            tgo.transform.SetParent(go.transform, false);
            var t = tgo.AddComponent<Text>();
            t.font = font; t.fontSize = 14; t.color = Color.white; t.text = caption; t.alignment = TextAnchor.MiddleLeft;
            var rt = t.rectTransform;
            rt.anchorMin = Vector2.zero; rt.anchorMax = Vector2.one; rt.offsetMin = new Vector2(8, 0); rt.offsetMax = new Vector2(-8, 0);
        }
    }
}
