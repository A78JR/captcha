<?php

declare(strict_types=1);

namespace Captcha\Desafio;

use PDO;

/** Os sistemas que usam o captcha (captcha_site). */
final class RepositorioSites
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    /** @return array{id: int, slug: string, nome: string, origens: list<string>}|null só sites ativos */
    public function porSlug(string $slug): ?array
    {
        $consulta = $this->pdo->prepare('SELECT id, slug, nome, origens FROM captcha_site WHERE slug = ? AND ativo = 1');
        $consulta->execute([$slug]);
        $linha = $consulta->fetch(PDO::FETCH_ASSOC);
        return $linha === false ? null : self::montar($linha);
    }

    /** @return array{id: int, slug: string, nome: string, origens: list<string>}|null */
    public function porId(int $id): ?array
    {
        $consulta = $this->pdo->prepare('SELECT id, slug, nome, origens FROM captcha_site WHERE id = ?');
        $consulta->execute([$id]);
        $linha = $consulta->fetch(PDO::FETCH_ASSOC);
        return $linha === false ? null : self::montar($linha);
    }

    /** @return list<array{id: int, slug: string, nome: string, origens: list<string>, ativo: bool}> */
    public function todos(): array
    {
        $sites = [];
        foreach ($this->pdo->query('SELECT id, slug, nome, origens, ativo FROM captcha_site ORDER BY nome')->fetchAll(PDO::FETCH_ASSOC) as $linha) {
            $sites[] = self::montar($linha) + ['ativo' => (bool) $linha['ativo']];
        }
        return $sites;
    }

    /**
     * A origem do navegador está entre as do site? Aceita também "https://*.lingoist.com.br" (Alfredo, 2026-12-13:
     * «nenhum outro subdominio venha a ter este tipo de problema»): o * vale um nome só (letras, números e hífen),
     * então todo subdomínio novo do sistema entra sem mudar o captcha, e nada de fora do domínio passa.
     * @param list<string> $origens
     */
    public static function aceita(array $origens, string $origem): bool
    {
        if ($origem === '') {
            return false;
        }
        foreach ($origens as $o) {
            if ($o === $origem) {
                return true;
            }
            if (str_contains($o, '*.')) {
                $regex = '#^' . str_replace('\\*', '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?', preg_quote($o, '#')) . '$#D';
                if (preg_match($regex, $origem) === 1) {
                    return true;
                }
            }
        }
        return false;
    }

    /** @param array<string, mixed> $linha */
    private static function montar(array $linha): array
    {
        return [
            'id' => (int) $linha['id'],
            'slug' => (string) $linha['slug'],
            'nome' => (string) $linha['nome'],
            'origens' => array_values(array_filter(preg_split('/\s+/', (string) $linha['origens']) ?: [])),
        ];
    }
}
