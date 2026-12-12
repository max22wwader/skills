<?php
/**
 * Servidor MCP público e somente leitura (Streamable HTTP, respostas JSON).
 * Não acessa banco de dados nem dados de clientes ou da equipe: expõe apenas informações publicadas do site.
 * Cartão de descoberta: /.well-known/mcp/server-card.json
 */
declare(strict_types=1);
header_remove('X-Powered-By');

const MCP_PROTOCOLO = '2025-06-18';
const MCP_LIMITE_BYTES = 65536;

$paginas = [
    ['nome' => 'Entrar (equipe)', 'caminho' => '/login', 'finalidade' => 'Acesso de administradores e funcionários.'],
    ['nome' => 'Entrar como cliente', 'caminho' => '/cliente', 'finalidade' => 'Acesso de clientes.'],
    ['nome' => 'Criar conta de cliente', 'caminho' => '/cadastro', 'finalidade' => 'Cadastro público; a conta criada é sempre de cliente.'],
    ['nome' => 'Política de privacidade', 'caminho' => '/privacidade', 'finalidade' => 'Tratamento de dados pessoais.'],
];

$versao = '1.0.0';
if (is_file(__DIR__ . '/app/versao.json')) {
    $v = json_decode((string) file_get_contents(__DIR__ . '/app/versao.json'), true);
    if (is_array($v) && isset($v['versao']) && is_string($v['versao'])) {
        $versao = $v['versao'];
    }
}

$ferramentas = [
    [
        'name' => 'listar_paginas_publicas',
        'description' => 'Lista as páginas públicas do site, com caminho e finalidade.',
        'inputSchema' => ['type' => 'object', 'properties' => new stdClass(), 'additionalProperties' => false],
        'annotations' => ['readOnlyHint' => true],
    ],
    [
        'name' => 'obter_informacoes_site',
        'description' => 'Retorna o nome, a descrição e as regras de uso publicadas do site.',
        'inputSchema' => ['type' => 'object', 'properties' => new stdClass(), 'additionalProperties' => false],
        'annotations' => ['readOnlyHint' => true],
    ],
];

function mcp_resposta(array $corpo, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function mcp_erro($id, int $codigo, string $mensagem): array {
    return ['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $codigo, 'message' => $mensagem]];
}

function mcp_processar(array $msg, array $paginas, array $ferramentas, string $versao): ?array {
    $id = $msg['id'] ?? null;
    $metodo = $msg['method'] ?? null;
    if (($msg['jsonrpc'] ?? null) !== '2.0' || !is_string($metodo)) {
        return mcp_erro($id, -32600, 'Requisição inválida.');
    }
    $notificacao = !array_key_exists('id', $msg);
    switch ($metodo) {
        case 'initialize':
            return ['jsonrpc' => '2.0', 'id' => $id, 'result' => [
                'protocolVersion' => MCP_PROTOCOLO,
                'capabilities' => ['tools' => ['listChanged' => false]],
                'serverInfo' => ['name' => 'souzagourmet', 'title' => 'Souza Gourmet', 'version' => $versao],
                'instructions' => 'Servidor público e somente leitura. Use listar_paginas_publicas ou obter_informacoes_site. Não há dados de clientes aqui.',
            ]];
        case 'notifications/initialized':
            return null;
        case 'ping':
            return ['jsonrpc' => '2.0', 'id' => $id, 'result' => new stdClass()];
        case 'tools/list':
            return ['jsonrpc' => '2.0', 'id' => $id, 'result' => ['tools' => $ferramentas]];
        case 'tools/call':
            $nome = $msg['params']['name'] ?? null;
            if ($nome === 'listar_paginas_publicas') {
                $texto = json_encode($paginas, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            } elseif ($nome === 'obter_informacoes_site') {
                $texto = json_encode([
                    'nome' => 'Souza Gourmet',
                    'descricao' => 'Sistema de gestão para confeitarias artesanais e delivery. Áreas internas exigem login.',
                    'site' => 'https://souzagourmet.com',
                    'uso' => ['busca' => 'permitida', 'treinamento_ia' => 'não permitido'],
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            } else {
                return mcp_erro($id, -32602, 'Ferramenta desconhecida.');
            }
            return ['jsonrpc' => '2.0', 'id' => $id, 'result' => [
                'content' => [['type' => 'text', 'text' => $texto]],
                'isError' => false,
            ]];
        default:
            return $notificacao ? null : mcp_erro($id, -32601, 'Método não suportado.');
    }
}

header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Mcp-Protocol-Version, Mcp-Session-Id');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST, OPTIONS');
    mcp_resposta(mcp_erro(null, -32000, 'Use POST com JSON-RPC.'), 405);
}
$tamanho = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
$corpoBruto = file_get_contents('php://input', false, null, 0, MCP_LIMITE_BYTES + 1);
if ($tamanho > MCP_LIMITE_BYTES || strlen((string) $corpoBruto) > MCP_LIMITE_BYTES) {
    mcp_resposta(mcp_erro(null, -32600, 'Requisição grande demais.'), 413);
}
$entrada = json_decode((string) $corpoBruto, true);
if (!is_array($entrada)) {
    mcp_resposta(mcp_erro(null, -32700, 'JSON inválido.'), 400);
}

if (array_is_list($entrada) && $entrada !== []) {
    $respostas = array_values(array_filter(array_map(
        static fn($m) => is_array($m) ? mcp_processar($m, $paginas, $ferramentas, $versao) : mcp_erro(null, -32600, 'Requisição inválida.'),
        array_slice($entrada, 0, 20)
    )));
    if ($respostas === []) {
        http_response_code(202);
        exit;
    }
    mcp_resposta($respostas);
}

$resposta = mcp_processar($entrada, $paginas, $ferramentas, $versao);
if ($resposta === null) {
    http_response_code(202);
    exit;
}
mcp_resposta($resposta);
