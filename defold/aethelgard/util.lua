-- Utilitários comuns (compatível com Lua 5.1/LuaJIT, usado pelo Defold).
local M = {}

-- Math.round do JavaScript: arredonda .5 para cima.
function M.round(x) return math.floor(x + 0.5) end

-- a ?? b (nil-coalescing; 0 e false são valores válidos).
function M.nz(a, b) if a == nil then return b end return a end

function M.contains(list, v)
  if not list then return false end
  for _, x in ipairs(list) do if x == v then return true end end
  return false
end

function M.startsWith(s, prefix) return s:sub(1, #prefix) == prefix end

function M.shallowCopy(t)
  local o = {}
  for k, v in pairs(t) do o[k] = v end
  return o
end

function M.sortedKeys(t)
  local ks = {}
  for k in pairs(t or {}) do ks[#ks + 1] = k end
  table.sort(ks)
  return ks
end

return M
