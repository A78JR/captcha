<?php

declare(strict_types=1);

namespace Captcha\Testes;

use Captcha\Desafio\RepositorioSites;
use PHPUnit\Framework\TestCase;

/**
 * Alfredo, 2026-12-13: o captcha parava em «Carregando...» em italiano.lingoist.com.br porque a origem não estava na
 * lista. Com "https://*.lingoist.com.br", todo subdomínio novo entra sozinho, e nada de fora do domínio passa.
 */
final class OrigensTest extends TestCase
{
    private const CURINGA = ['https://*.lingoist.com.br'];

    public function testCuringaAceitaQualquerSubdominio(): void
    {
        foreach (['italiano', 'portoghese', 'espanhol', 'app', 'idiomas', 'curso-novo2'] as $sub) {
            self::assertTrue(RepositorioSites::aceita(self::CURINGA, "https://$sub.lingoist.com.br"), $sub);
        }
    }

    public function testCuringaRecusaOQueNaoEDoDominio(): void
    {
        foreach ([
            'https://lingoist.com.br.evil.com', 'https://evil.com', 'https://italianolingoist.com.br',
            'http://italiano.lingoist.com.br', 'https://a.b.lingoist.com.br', 'https://lingoist.com.br',
            'https://italiano.lingoist.com.br:8443', 'https://italiano.lingoist.com.br/', 'https://-x.lingoist.com.br',
            'https://evil.com?.lingoist.com.br', '',
        ] as $origem) {
            self::assertFalse(RepositorioSites::aceita(self::CURINGA, $origem), $origem);
        }
    }

    public function testListaSemCuringaContinuaExata(): void
    {
        $lista = ['https://furniture.lingoist.com.br'];
        self::assertTrue(RepositorioSites::aceita($lista, 'https://furniture.lingoist.com.br'));
        self::assertFalse(RepositorioSites::aceita($lista, 'https://genealogia.lingoist.com.br'));
    }

    public function testMigracaoDoIdiomaUsaOCuringa(): void
    {
        $sql = (string) file_get_contents(dirname(__DIR__) . '/db/migracoes/006_origens_lingoist.sql');
        self::assertStringContainsString("origens = 'https://*.lingoist.com.br'", $sql);
        self::assertStringContainsString("WHERE slug = 'idioma'", $sql);
    }

    public function testJogosDaRaizTemSiteProprio(): void
    {
        $sql = (string) file_get_contents(dirname(__DIR__) . '/db/migracoes/007_site_jogos.sql');
        self::assertStringContainsString("('jogos', 'Jogos (lingoist.com.br/game)', 'https://lingoist.com.br')", $sql);
        // a raiz não entra pelo curinga dos subdomínios
        self::assertFalse(RepositorioSites::aceita(['https://*.lingoist.com.br'], 'https://lingoist.com.br'));
        self::assertTrue(RepositorioSites::aceita(['https://lingoist.com.br'], 'https://lingoist.com.br'));
    }
}
