-- Posição 2D (metros). Porta de src/position.js. Entidade: { pos = {x, y}, facing = {x, y}? }.
-- Sem `facing`, a entidade encara quem se aproxima. Provisórios: atrás do alvo = 1.5 m; piscar = até 10 m, recuo padrão 5 m.
local U = require("aethelgard.util")
local M = {}

M.BEHIND_DISTANCE = 1.5
M.BLINK_MAX = 10
M.BLINK_DEFAULT_RETREAT = 5

local function finite(n) return type(n) == "number" and n == n and n ~= math.huge and n ~= -math.huge end
local function hypot(x, y) return math.sqrt(x * x + y * y) end

function M.has(e) return (e and e.pos and finite(e.pos.x) and finite(e.pos.y)) and true or false end
function M.dist(a, b) return hypot(a.x - b.x, a.y - b.y) end
function M.inRadius(center, e, r) return M.has(e) and M.dist(center, e.pos) <= r end

local function unit(v, fallback)
  local len = hypot(v.x, v.y)
  if len == 0 then return fallback end
  return { x = v.x / len, y = v.y / len }
end

local function copy(p) return { x = p.x, y = p.y } end

-- Ponto atrás de `target` (oposto ao lado que ele encara), a `d` metros.
function M.behindOf(target, from, d)
  d = U.nz(d, M.BEHIND_DISTANCE)
  local face
  local f = target.facing
  if f and ((f.x or 0) ~= 0 or (f.y or 0) ~= 0) then
    face = unit(f, { x = 1, y = 0 })
  else
    face = unit({ x = from.x - target.pos.x, y = from.y - target.pos.y }, { x = 1, y = 0 })
  end
  return { x = target.pos.x - face.x * d, y = target.pos.y - face.y * d }
end

function M.teleportBehind(caster, target, d)
  if not M.has(caster) or not M.has(target) then return { ok = false, reason = "sem_posicao" } end
  local from = copy(caster.pos)
  caster.pos = M.behindOf(target, caster.pos, d)
  return { ok = true, from = from, to = copy(caster.pos) }
end

-- Teletransporte curto: vai até `dest`, limitado a `max` metros do ponto de partida.
function M.blink(entity, dest, max)
  max = U.nz(max, M.BLINK_MAX)
  if not M.has(entity) then return { ok = false, reason = "sem_posicao" } end
  local from = copy(entity.pos)
  local d = M.dist(from, dest)
  local k = d > max and max / d or 1
  entity.pos = { x = from.x + (dest.x - from.x) * k, y = from.y + (dest.y - from.y) * k }
  return { ok = true, from = from, to = copy(entity.pos), clamped = d > max }
end

-- Destino padrão sem ponto escolhido: recua em linha reta, afastando-se do alvo.
function M.retreatPoint(entity, away, d)
  d = U.nz(d, M.BLINK_DEFAULT_RETREAT)
  local dir = unit({ x = entity.pos.x - away.x, y = entity.pos.y - away.y }, { x = -1, y = 0 })
  return { x = entity.pos.x + dir.x * d, y = entity.pos.y + dir.y * d }
end

return M
