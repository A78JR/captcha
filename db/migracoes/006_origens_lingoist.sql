-- Alfredo, 2026-12-13: «Captcha não está funcionando neste subdominio» (italiano.lingoist.com.br ficava em
-- «Carregando...», como o francês em 005) e «Resolva o problema de uma maneira que nenhum outro subdominio venha a ter
-- este tipo de problema». O site 'idioma' passa a aceitar qualquer subdomínio de lingoist.com.br (o * vale um nome só,
-- ver RepositorioSites::aceita): curso novo do sistema único entra sem mexer no captcha. O passe continua preso ao
-- nonce da sessão de quem pediu, então outro subdomínio não consegue usar um passe que não é dele.
UPDATE captcha_site
   SET nome = 'Idiomas (todos os cursos em *.lingoist.com.br)',
       origens = 'https://*.lingoist.com.br'
 WHERE slug = 'idioma';
