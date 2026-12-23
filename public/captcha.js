/*
 * Captcha de encaixe do Lingoist (https://captcha.lingoist.com.br/captcha.js).
 *
 * Uso no site:
 *   <div data-captcha-site="idioma" data-captcha-nonce="<código da sessão>" data-captcha-idioma="es" data-captcha-enviar="1"></div>
 *   <script src="https://captcha.lingoist.com.br/captcha.js" defer></script>
 *
 * data-captcha-idioma (pt, es, en ou fr) escolhe a língua dos textos; sem ele, vale o lang da página.
 * Dentro do <form> mais próximo, o captcha cria o campo oculto captcha_passe. Ao acertar, preenche o campo,
 * dispara o evento "captcha:passou" no div (detail.passe) e, com data-captcha-enviar="1", envia o formulário.
 * O site confere o passe no servidor (assinatura Ed25519, nome do site, nonce e validade).
 *
 * Mecânica: o objeto cinza chega reto; ao começar a carregar, ele inclina. A pessoa solta em cima do objeto
 * igual, com a mesma inclinação. Sem ímã: o objeto fica onde foi solto e o servidor decide.
 */
(function () {
  'use strict';
  var BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/\/captcha\.js.*$/, '') : 'https://captcha.lingoist.com.br';
  })();

  // Textos nos idiomas dos sites (pt, es, en, fr). O idioma vem de data-captcha-idioma ou, sem ele,
  // do lang da página (o seletor de idioma de cada site já troca o lang do <html>).
  var TEXTOS = {
    pt: {
      grupo: 'Verificação contra robôs',
      titulo: 'Leve o objeto cinza ao lugar certo',
      outro: 'Outro desafio',
      carregando: 'Carregando…',
      aguarde: 'Muitas tentativas. Espere alguns minutos e tente de novo.',
      falhou: 'Não foi possível carregar o desafio. Tente “Outro desafio”.',
      objeto: 'Objeto cinza: pegue e solte em cima do objeto igual, com a mesma inclinação',
      verificado: 'Verificado',
      errou: 'Não foi dessa vez. Vem outro desafio.'
    },
    es: {
      grupo: 'Verificación contra robots',
      titulo: 'Lleva el objeto gris al lugar correcto',
      outro: 'Otro desafío',
      carregando: 'Cargando…',
      aguarde: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
      falhou: 'No se pudo cargar el desafío. Prueba con “Otro desafío”.',
      objeto: 'Objeto gris: tómalo y suéltalo encima del objeto igual, con la misma inclinación',
      verificado: 'Verificado',
      errou: 'Esta vez no. Ahí viene otro desafío.'
    },
    en: {
      grupo: 'Robot check',
      titulo: 'Move the gray object to the right spot',
      outro: 'New challenge',
      carregando: 'Loading…',
      aguarde: 'Too many attempts. Wait a few minutes and try again.',
      falhou: 'Could not load the challenge. Try “New challenge”.',
      objeto: 'Gray object: pick it up and drop it on the matching object with the same tilt',
      verificado: 'Verified',
      errou: 'Not quite. Here comes another challenge.'
    },
    fr: {
      grupo: 'Vérification anti-robots',
      titulo: 'Placez l’objet gris au bon endroit',
      outro: 'Autre défi',
      carregando: 'Chargement…',
      aguarde: 'Trop de tentatives. Attendez quelques minutes et réessayez.',
      falhou: 'Impossible de charger le défi. Essayez « Autre défi ».',
      objeto: 'Objet gris : prenez-le et déposez-le sur l’objet identique, avec la même inclinaison',
      verificado: 'Vérifié',
      errou: 'Pas cette fois. Voici un autre défi.'
    }
  };

  // "es-MX" → "es"; idioma desconhecido → português.
  function idiomaDe(raiz) {
    var pedido = raiz.getAttribute('data-captcha-idioma');
    if (!pedido) {
      var comLang = raiz.closest('[lang]');
      pedido = comLang ? comLang.getAttribute('lang') : '';
    }
    var codigo = String(pedido || '').toLowerCase().slice(0, 2);
    return TEXTOS[codigo] ? codigo : 'pt';
  }

  // O estilo vem num arquivo (captcha.css): os sites usam CSP sem estilo embutido.
  function estilo() {
    if (document.getElementById('clg-estilo')) return;
    var l = document.createElement('link');
    l.id = 'clg-estilo';
    l.rel = 'stylesheet';
    l.href = BASE + '/captcha.css?v=2';
    var tentativa = 0;
    l.onerror = function () {
      if (tentativa >= ESPERAS.length) return;
      setTimeout(function () { l.href = BASE + '/captcha.css?v=2&t=' + (++tentativa); }, ESPERAS[tentativa]);
    };
    document.head.appendChild(l);
  }

  function el(tag, classe, pai) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (pai) pai.appendChild(e);
    return e;
  }

  /*
   * A proteção contra robôs da hospedagem às vezes responde um pedido com a página «One moment, please...» (HTML) ou
   * com um 415 vazio, sem deixar o pedido chegar ao captcha (Alfredo, 2026-12-23: login dos idiomas falhando no
   * celular). Esses pedidos nunca chegaram ao servidor, então repetir é seguro: tenta de novo com espera crescente.
   */
  var ESPERAS = [400, 1000, 2000, 3500];

  function esperar(ms) {
    return new Promise(function (ok) { setTimeout(ok, ms); });
  }

  function post(caminho, dados, tentativa) {
    tentativa = tentativa || 0;
    var corpo = new URLSearchParams();
    Object.keys(dados).forEach(function (k) { corpo.append(k, dados[k]); });
    var deNovo = function () {
      if (tentativa >= ESPERAS.length) return { ok: false };
      return esperar(ESPERAS[tentativa]).then(function () { return post(caminho, dados, tentativa + 1); });
    };
    return fetch(BASE + caminho, { method: 'POST', body: corpo, credentials: 'omit', mode: 'cors' })
      .then(function (r) {
        // Resposta do captcha é sempre JSON; outra coisa é a hospedagem barrando o pedido no caminho.
        return r.json().then(function (j) { return j && typeof j === 'object' ? j : deNovo(); }, deNovo);
      }, deNovo);
  }

  /** Imagem que a hospedagem barrou no caminho (erro ao carregar): pede de novo, com espera crescente. */
  function imagem(img, url) {
    var tentativa = 0;
    img.onerror = function () {
      if (tentativa >= ESPERAS.length || img.getAttribute('data-clg-src') !== url) return;
      setTimeout(function () {
        if (img.getAttribute('data-clg-src') === url) { img.removeAttribute('src'); img.src = url; }
      }, ESPERAS[tentativa++]);
    };
    img.setAttribute('data-clg-src', url);
    img.src = url;
  }

  function Captcha(raiz) {
    this.raiz = raiz;
    this.site = raiz.getAttribute('data-captcha-site') || '';
    this.nonce = raiz.getAttribute('data-captcha-nonce') || '';
    this.enviar = raiz.getAttribute('data-captcha-enviar') === '1';
    this.idioma = idiomaDe(raiz);
    this.t = TEXTOS[this.idioma];
    this.montar();
    this.novo();
  }

  Captcha.prototype.montar = function () {
    var r = this.raiz;
    r.innerHTML = '';
    var c = this.caixa = el('div', 'clg', r);
    c.setAttribute('role', 'group');
    c.setAttribute('aria-label', this.t.grupo);
    c.setAttribute('lang', this.idioma);
    el('div', 'clg-titulo', c).textContent = this.t.titulo;
    this.palco = el('div', 'clg-palco', c);
    this.palco.tabIndex = -1;
    this.bandeja = el('div', 'clg-bandeja', c);
    this.msg = el('div', 'clg-msg', c);
    this.msg.setAttribute('role', 'status');
    var pe = el('div', 'clg-pe', c);
    var outro = el('button', '', pe);
    outro.type = 'button';
    outro.textContent = this.t.outro;
    outro.addEventListener('click', this.novo.bind(this));
    el('span', '', pe).textContent = 'Lingoist';
    var form = r.closest('form');
    if (form) {
      this.campo = form.querySelector('input[name="captcha_passe"]') || el('input', '', form);
      this.campo.type = 'hidden';
      this.campo.name = 'captcha_passe';
      this.campo.value = '';
      this.form = form;
    }
    this.palco.addEventListener('click', this.tocouPalco.bind(this));
    this.palco.addEventListener('keydown', this.teclaPalco.bind(this));
  };

  Captcha.prototype.aviso = function (texto, erro) {
    this.msg.textContent = texto;
    this.msg.className = 'clg-msg' + (erro ? ' clg-erro' : '');
  };

  Captcha.prototype.novo = function () {
    var self = this;
    this.soltarMao();
    this.feito = false;
    this.ocupado = true;
    if (this.campo) this.campo.value = '';
    this.aviso(this.t.carregando);
    post('/api/desafio', { site: this.site, nonce: this.nonce }).then(function (d) {
      self.ocupado = false;
      if (!d || !d.ok) {
        self.aviso(d && d.erro === 'aguarde' ? self.t.aguarde : self.t.falhou, true);
        return;
      }
      self.d = d;
      self.inclinado = null;
      var p = self.palco;
      p.className = 'clg-palco';
      void p.offsetWidth;
      p.classList.add('clg-entra');
      p.innerHTML = '';
      ['a', 'b'].forEach(function (k) {
        var i = el('img', 'clg-fundo clg-' + k, p);
        i.alt = '';
        i.draggable = false;
        imagem(i, d[k]);
      });
      self.bandeja.innerHTML = '';
      var b = self.botao = el('button', 'clg-objeto', self.bandeja);
      b.type = 'button';
      b.setAttribute('aria-label', self.t.objeto);
      var img = el('img', '', b);
      img.alt = '';
      img.draggable = false;
      imagem(img, d.objeto);
      b.addEventListener('pointerdown', self.apertou.bind(self));
      b.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); self.pegarTeclado(); }
      });
      self.aviso('');
    });
  };

  /** Pede ao servidor a imagem inclinada: ela só existe depois que a pessoa pega o objeto. */
  Captcha.prototype.pegar = function () {
    var self = this;
    if (this.pegando) return this.pegando;
    this.pegando = post('/api/pegar', { id: this.d.id }).then(function (r) {
      if (r && r.ok) {
        self.inclinado = r.inclinado;
        if (self.mao) imagem(self.mao.querySelector('img'), r.inclinado);
      } else if (r && r.novo) {
        self.novo();
      }
      return r;
    });
    return this.pegando;
  };

  Captcha.prototype.criarMao = function () {
    if (this.mao) return;
    var tam = this.palco.getBoundingClientRect().width * this.d.quadro / this.d.largura;
    var m = this.mao = el('div', 'clg-mao', document.body);
    m.style.width = m.style.height = tam + 'px';
    var img = el('img', '', m);
    img.alt = '';
    imagem(img, this.inclinado || this.d.objeto);
    this.botao.style.visibility = 'hidden';
  };

  Captcha.prototype.soltarMao = function () {
    if (this.mao) { this.mao.remove(); this.mao = null; }
    this.pegando = null;
    this.segurando = false;
    if (this.movendo) { removeEventListener('pointermove', this.movendo); this.movendo = null; }
  };

  Captcha.prototype.moverMao = function (x, y) {
    if (!this.mao) return;
    this.mao.style.left = x + 'px';
    this.mao.style.top = y + 'px';
  };

  /** Ponto da tela → pixels da cena (400 x 300). */
  Captcha.prototype.naCena = function (x, y) {
    var r = this.palco.getBoundingClientRect();
    return [(x - r.left) / r.width * this.d.largura, (y - r.top) / r.height * this.d.altura];
  };

  Captcha.prototype.apertou = function (e) {
    if (this.ocupado || this.feito || !this.d) return;
    e.preventDefault();
    var self = this, x0 = e.clientX, y0 = e.clientY, t0 = performance.now(), moveu = false, trajeto = [];
    // No dedo (ou caneta), o objeto anda um pouco ACIMA do ponto de toque, para a inclinação não ficar escondida
    // debaixo do dedo. Vale onde o objeto aparece e onde ele é solto: solta onde se vê.
    var acima = 0;
    this.pegar();
    var mv = function (ev) {
      if (!moveu && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (!moveu) {
        moveu = true;
        self.criarMao();
        if (e.pointerType === 'touch' || e.pointerType === 'pen') acima = self.mao.offsetHeight * 0.45 + 24;
      }
      self.moverMao(ev.clientX, ev.clientY - acima);
      var p = self.naCena(ev.clientX, ev.clientY - acima);
      trajeto.push([Math.round(performance.now() - t0), Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
      if (trajeto.length > 390) trajeto.splice(1, 1);
    };
    var up = function (ev) {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      if (!moveu) {
        // Toque: o objeto fica "na mão", já inclinado, e o próximo toque na cena solta ali.
        self.segurando = true;
        self.criarMao();
        var r = self.botao.getBoundingClientRect();
        self.moverMao(r.left + r.width / 2, r.top + r.height / 2);
        self.movendo = function (m) { self.moverMao(m.clientX, m.clientY); };
        addEventListener('pointermove', self.movendo);
        return;
      }
      var p = self.naCena(ev.clientX, ev.clientY - acima);
      self.largar(p[0], p[1], 'arrastar', trajeto);
    };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  };

  Captcha.prototype.tocouPalco = function (e) {
    if (!this.segurando || this.feito) return;
    var p = this.naCena(e.clientX, e.clientY);
    this.largar(p[0], p[1], 'tocar', []);
  };

  /** Teclado: Enter pega; setas movem o objeto na cena; Enter solta. */
  Captcha.prototype.pegarTeclado = function () {
    if (this.ocupado || this.feito || !this.d) return;
    this.pegar();
    this.segurando = true;
    this.teclado = [this.d.largura / 2, this.d.altura / 2];
    this.criarMao();
    this.mostrarTeclado();
    this.palco.focus();
  };

  Captcha.prototype.mostrarTeclado = function () {
    var r = this.palco.getBoundingClientRect();
    this.moverMao(r.left + this.teclado[0] / this.d.largura * r.width, r.top + this.teclado[1] / this.d.altura * r.height);
  };

  Captcha.prototype.teclaPalco = function (e) {
    if (!this.segurando || !this.teclado) return;
    var passo = e.shiftKey ? 2 : 10, t = this.teclado;
    if (e.key === 'ArrowLeft') t[0] = Math.max(0, t[0] - passo);
    else if (e.key === 'ArrowRight') t[0] = Math.min(this.d.largura, t[0] + passo);
    else if (e.key === 'ArrowUp') t[1] = Math.max(0, t[1] - passo);
    else if (e.key === 'ArrowDown') t[1] = Math.min(this.d.altura, t[1] + passo);
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.largar(t[0], t[1], 'teclado', []); return; }
    else return;
    e.preventDefault();
    this.mostrarTeclado();
  };

  Captcha.prototype.largar = function (x, y, modo, trajeto) {
    var self = this, d = this.d;
    this.ocupado = true;
    this.teclado = null;
    // O objeto fica onde foi solto (sem ímã), já inclinado.
    var solto = el('img', 'clg-solto', this.palco);
    solto.alt = '';
    var tam = d.quadro / d.largura * 100;
    solto.style.width = tam + '%';
    solto.style.left = (x / d.largura * 100 - tam / 2) + '%';
    solto.style.top = (y / d.altura * 100 - tam * d.largura / d.altura / 2) + '%';
    imagem(solto, this.inclinado || d.objeto);
    this.soltarMao();
    this.botao.remove();
    (this.pegando || this.pegar()).then(function () {
      return post('/api/conferir', { id: d.id, x: x.toFixed(1), y: y.toFixed(1), modo: modo, trajeto: JSON.stringify(trajeto) });
    }).then(function (r) {
      if (r && r.ok && r.passe) {
        self.feito = true;
        self.palco.classList.add('clg-feito');
        var v = el('div', 'clg-visto', self.palco);
        v.setAttribute('role', 'img');
        v.setAttribute('aria-label', self.t.verificado);
        v.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><path d="M28 52l15 15 30-32"/></svg>';
        self.aviso('');
        if (self.campo) self.campo.value = r.passe;
        self.raiz.dispatchEvent(new CustomEvent('captcha:passou', { bubbles: true, detail: { passe: r.passe } }));
        if (self.enviar && self.form) setTimeout(function () { self.form.requestSubmit ? self.form.requestSubmit() : self.form.submit(); }, 700);
        return;
      }
      self.caixa.classList.remove('clg-treme');
      void self.caixa.offsetWidth;
      self.caixa.classList.add('clg-treme');
      self.aviso(self.t.errou, true);
      setTimeout(function () { self.novo(); }, 1300);
    });
  };

  function iniciar() {
    estilo();
    var todos = document.querySelectorAll('[data-captcha-site]:not([data-captcha-pronto])');
    for (var i = 0; i < todos.length; i++) {
      todos[i].setAttribute('data-captcha-pronto', '1');
      new Captcha(todos[i]);
    }
  }

  window.CaptchaLingoist = { iniciar: iniciar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
