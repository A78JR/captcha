-- Alfredo, 2026-12-22: «Coloque ao menos um captcha por sessão» nos jogos de lingoist.com.br/game (sessão vale para
-- todos os jogos de /game). A raiz lingoist.com.br não casa com https://*.lingoist.com.br, então ganha site próprio.
INSERT INTO captcha_site (slug, nome, origens) VALUES
 ('jogos', 'Jogos (lingoist.com.br/game)', 'https://lingoist.com.br');
