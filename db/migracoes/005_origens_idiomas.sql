-- Os cursos novos do sistema idioma (Alfredo, 2026-12-10: «captcha com problema neste curso», o francês ficava em
-- «Carregando...»): o /api recusava a origem frances.lingoist.com.br. O site 'idioma' passa a aceitar todos os
-- endereços do sistema único: espanhol, português, francês, inglês (ingles e english), Portuguese e Portugais.
UPDATE captcha_site
   SET nome = 'Idiomas (espanhol, português, francês, inglês)',
       origens = 'https://espanhol.lingoist.com.br https://portugues.lingoist.com.br https://frances.lingoist.com.br https://ingles.lingoist.com.br https://english.lingoist.com.br https://portuguese.lingoist.com.br https://portugais.lingoist.com.br'
 WHERE slug = 'idioma';
