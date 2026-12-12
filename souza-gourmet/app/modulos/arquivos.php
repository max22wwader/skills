<?php
/** Utilitários de arquivos usados pela área do cliente (pasta de uploads e resposta de arquivo). */
declare(strict_types=1);

const TIPOS_ARQUIVO = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'application/pdf' => 'pdf'];
function pastaUploads(): string { return getenv('VDC_UPLOADS') ?: RAIZ_APP . '/uploads'; }

final class RespostaArquivo {
  public function __construct(public string $caminho, public string $mime, public ?string $nomeDownload = null) {}
}
