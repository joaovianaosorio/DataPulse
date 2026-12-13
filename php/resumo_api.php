<?php
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'ok' => false,
        'erro' => 'Método não permitido. Use POST.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$rawInput = file_get_contents('php://input');
$payload = json_decode($rawInput, true);

if (!is_array($payload)) {
    http_response_code(400);
    echo json_encode([
        'ok' => false,
        'erro' => 'JSON inválido no corpo da requisição.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$negocioNome = trim((string)($payload['negocio_nome'] ?? 'Negócio'));
$receitas = isset($payload['total_receitas']) ? (float)$payload['total_receitas'] : 0.0;
$despesas = isset($payload['total_despesas']) ? (float)$payload['total_despesas'] : 0.0;
$impostos = isset($payload['total_impostos']) ? (float)$payload['total_impostos'] : 0.0;
$lucroLiquido = $receitas - $despesas - $impostos;

$resumoTexto = sprintf(
    "Resumo de %s: receitas de R$ %.2f, despesas de R$ %.2f, impostos de R$ %.2f e resultado líquido de R$ %.2f.",
    $negocioNome,
    $receitas,
    $despesas,
    $impostos,
    $lucroLiquido
);

http_response_code(200);
echo json_encode([
    'ok' => true,
    'integracao' => 'php-rest-endpoint',
    'indicadores' => [
        'negocio_nome' => $negocioNome,
        'total_receitas' => round($receitas, 2),
        'total_despesas' => round($despesas, 2),
        'total_impostos' => round($impostos, 2),
        'lucro_liquido' => round($lucroLiquido, 2)
    ],
    'resumo' => $resumoTexto
], JSON_UNESCAPED_UNICODE);