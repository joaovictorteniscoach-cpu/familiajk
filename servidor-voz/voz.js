/* Servidor da voz do João (17/12/2026, pedido do João: "deixar na minha voz").
   O app do aluno manda o texto da resposta do assistente e recebe o áudio com
   a voz do João, feita pela ElevenLabs a partir de uma gravação dele.

   Por que um servidor: a chave da ElevenLabs é paga e o código dos apps é
   público. Ela fica só aqui, como segredo da Cloudflare (VOZ_CHAVE), e nunca
   vai para o celular.

   Quem pode usar: só aparelho de aluno APROVADO pelo João. O app manda o
   "token" do login do Firebase; o servidor pergunta ao próprio Firebase, com
   esse token, se jvtenis/aluno_vinculos/<uid>/ativo é true. Token falso,
   vencido ou de outro aparelho é recusado pelo Firebase (as regras só deixam
   cada aparelho ler o próprio vínculo).

   Gasto sob controle:
   - limite por aluno e por dia (POR_ALUNO_DIA) e da academia por dia (TOTAL_DIA);
   - texto até LIMITE_TEXTO letras;
   - áudio repetido (a mesma frase) sai do arquivo guardado aqui, sem custo;
   - a chave da ElevenLabs tem o próprio limite de créditos (passo a passo em
     ferramentas/VOZ-DO-JOAO.md). Acabou o crédito: o app volta à voz do celular.

   Privacidade: o texto da resposta vai para a ElevenLabs para virar áudio. Não
   é gravado em registro aqui (só a contagem por aparelho e o áudio pronto, sem
   nome de quem pediu). Nada de nome de aluno neste arquivo. */

const PROJETO = 'academia-jv-tenis';
const MODELO_PADRAO = 'eleven_flash_v2_5';
const FORMATO = 'mp3_22050_32';          // voz falada: leve e clara (32 kbps)
const MAX_AUDIO_GUARDADO = 120000;      // bytes; áudio maior não fica guardado
const MAX_GUARDADOS = 400;              // frases guardadas; as mais antigas saem
const ESPERA_ELEVEN_MS = 12000;
const MIN = 60000;

const num = (v, padrao) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : padrao; };
export function config(env) {
  return {
    chave: String(env.VOZ_CHAVE || '').trim(),
    voz: String(env.VOZ_ID || '').trim(),
    modelo: String(env.MODELO || MODELO_PADRAO).trim(),
    banco: String(env.DB_URL || '').replace(/\/+$/, ''),
    origens: String(env.ORIGENS || '').split(',').map(s => s.trim()).filter(Boolean),
    porAluno: num(env.POR_ALUNO_DIA, 40),
    total: num(env.TOTAL_DIA, 300),
    limiteTexto: num(env.LIMITE_TEXTO, 600),
    estabilidade: Math.min(1, Math.max(0, Number(env.ESTABILIDADE ?? 0.5) || 0)),
    semelhanca: Math.min(1, Math.max(0, Number(env.SEMELHANCA ?? 0.8) || 0)),
  };
}
export function ligada(c) { return !!(c.chave && /^[A-Za-z0-9]{10,40}$/.test(c.voz)); }

/* Dia em Curitiba (UTC-3, sem horário de verão desde 2019). */
export function diaDe(agora) { return new Date(agora - 3 * 60 * MIN).toISOString().slice(0, 10); }

function b64uTexto(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return atob(s);
}
/* Só lê o conteúdo do token para saber o uid e descartar o que já venceu.
   Quem confere a assinatura é o próprio Firebase, na leitura do vínculo. */
export function lerToken(tok, agora) {
  if (typeof tok !== 'string' || tok.length > 4096 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(tok)) return null;
  let p;
  try { p = JSON.parse(b64uTexto(tok.split('.')[1])); } catch (e) { return null; }
  if (!p || p.aud !== PROJETO || p.iss !== 'https://securetoken.google.com/' + PROJETO) return null;
  if (typeof p.sub !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(p.sub)) return null;
  if (!(Number(p.exp) * 1000 > agora)) return null;
  return { uid: p.sub, exp: Number(p.exp) * 1000 };
}

async function sha256(texto) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
  return [...d].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* Texto que pode virar voz: o que o app já preparou para falar (sem emoji,
   sem símbolo). Corta espaço repetido; recusa vazio e controle. */
export function limparTexto(t, limite) {
  if (typeof t !== 'string') return '';
  const s = t.replace(/\s+/g, ' ').trim();
  if (!s || s.length > limite) return '';
  if (/[\u0000-\u001f\u007f<>{}\\]/.test(s)) return '';
  return s;
}

/* Aprovação do aparelho: guardada 10 min por token (não pergunta ao banco a
   cada frase). */
let APROVADOS = new Map();
export function limparCache() { APROVADOS = new Map(); }
async function aprovado(c, tok, uid, agora, f) {
  const chave = await sha256(tok);
  const g = APROVADOS.get(chave);
  if (g && g.ate > agora) return g.ok;
  let ok;
  try {
    const r = await f(c.banco + '/jvtenis/aluno_vinculos/' + encodeURIComponent(uid) + '/ativo.json?auth=' + encodeURIComponent(tok));
    if (r.status === 401 || r.status === 403) ok = false;
    else if (!r.ok) return null;                       // banco fora: não decide
    else ok = (await r.text()).trim() === 'true';
  } catch (e) { return null; }
  if (APROVADOS.size > 500) APROVADOS = new Map();
  APROVADOS.set(chave, { ok, ate: agora + 10 * MIN });
  return ok;
}

function cabecalhosCors(req, c) {
  const o = req.headers.get('Origin') || '';
  const h = { 'Vary': 'Origin' };
  if (o && c.origens.includes(o)) {
    h['Access-Control-Allow-Origin'] = o;
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
    h['Access-Control-Max-Age'] = '86400';
    h['Access-Control-Expose-Headers'] = 'X-Voz';
  }
  return h;
}
function json(corpo, status, cors) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
function audio(bytes, origem, cors) {
  return new Response(bytes, { status: 200, headers: { ...cors, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400', 'X-Voz': origem } });
}

async function pedirAoContador(env, caminho, corpo, bytes) {
  const obj = env.CONTAGEM.get(env.CONTAGEM.idFromName('geral'));
  if (bytes) return obj.fetch('https://contagem/' + caminho + '?' + new URLSearchParams(corpo), { method: 'POST', body: bytes });
  return obj.fetch('https://contagem/' + caminho, { method: 'POST', body: JSON.stringify(corpo) });
}

async function gerarNaEleven(c, texto, f) {
  const corpo = {
    text: texto,
    model_id: c.modelo,
    voice_settings: { stability: c.estabilidade, similarity_boost: c.semelhanca, style: 0, use_speaker_boost: true },
  };
  if (!/multilingual_v2/.test(c.modelo)) corpo.language_code = 'pt';
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ESPERA_ELEVEN_MS);
  let r;
  try {
    r = await f('https://api.elevenlabs.io/v1/text-to-speech/' + c.voz + '?output_format=' + FORMATO, {
      method: 'POST', signal: ctl.signal,
      headers: { 'xi-api-key': c.chave, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
      body: JSON.stringify(corpo),
    });
  } catch (e) { clearTimeout(t); return { erro: 'eleven-fora' }; }
  clearTimeout(t);
  if (r.ok) {
    const b = new Uint8Array(await r.arrayBuffer());
    return b.length ? { bytes: b } : { erro: 'eleven-vazio' };
  }
  let motivo = '';
  try { const j = await r.json(); motivo = String((j && j.detail && (j.detail.status || j.detail.code)) || ''); } catch (e) {}
  if (/quota|credit|limit/i.test(motivo) || r.status === 402) return { erro: 'sem-credito' };
  if (r.status === 401 || r.status === 403) return { erro: 'chave-recusada' };
  if (r.status === 429) return { erro: 'ocupada' };
  return { erro: 'eleven-' + r.status };
}

/* Atende um pedido. `opcoes.agora` e `opcoes.fetch` existem para o teste. */
export async function atender(req, env, opcoes = {}) {
  const agora = opcoes.agora ?? Date.now();
  const f = opcoes.fetch || fetch;
  const c = config(env);
  const cors = cabecalhosCors(req, c);
  const url = new URL(req.url);
  const origem = req.headers.get('Origin') || '';
  if (origem && !c.origens.includes(origem)) return json({ erro: 'origem' }, 403, cors);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  if (url.pathname === '/estado' && req.method === 'GET') return json({ ativa: ligada(c) }, 200, cors);
  if (url.pathname !== '/falar' || req.method !== 'POST') return json({ erro: 'caminho' }, 404, cors);

  if (!ligada(c)) return json({ erro: 'desligada' }, 503, cors);
  const tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const quem = lerToken(tok, agora);
  if (!quem) return json({ erro: 'login' }, 401, cors);
  let pedido;
  try {
    const bruto = await req.text();
    if (bruto.length > 8000) return json({ erro: 'texto' }, 413, cors);
    pedido = JSON.parse(bruto);
  } catch (e) { return json({ erro: 'texto' }, 400, cors); }
  const texto = limparTexto(pedido && pedido.texto, c.limiteTexto);
  if (!texto) return json({ erro: 'texto' }, 400, cors);

  const ok = await aprovado(c, tok, quem.uid, agora, f);
  if (ok === null) return json({ erro: 'banco' }, 503, cors);
  if (!ok) return json({ erro: 'nao-aprovado' }, 403, cors);

  const chave = await sha256([c.voz, c.modelo, FORMATO, c.estabilidade, c.semelhanca, texto].join('|'));
  const r = await pedirAoContador(env, 'consultar', { uid: quem.uid, chave, dia: diaDe(agora), porAluno: c.porAluno, total: c.total, agora });
  if (r.status === 200) return audio(new Uint8Array(await r.arrayBuffer()), 'guardada', cors);
  if (r.status === 429) return json(await r.json(), 429, cors);
  if (r.status !== 204) return json({ erro: 'contador' }, 503, cors);

  const g = await gerarNaEleven(c, texto, f);
  if (g.erro) {
    try { await pedirAoContador(env, 'devolver', { uid: quem.uid, dia: diaDe(agora) }); } catch (e) {}   // falhou: não conta
    return json({ erro: g.erro }, g.erro === 'ocupada' ? 429 : 503, cors);
  }
  if (g.bytes.length <= MAX_AUDIO_GUARDADO) {
    try { await pedirAoContador(env, 'guardar', { chave, agora }, g.bytes); } catch (e) {}
  }
  return audio(g.bytes, 'nova', cors);
}

/* Contador e arquivo de áudios (Durable Object com SQLite, plano grátis).
   Um só para a academia: poucos pedidos por dia. Guarda:
   - c:<dia>:<uid> e c:<dia>:total — quantos áudios novos no dia;
   - a:<chave> — o áudio pronto; u:<chave> — quando foi usado pela última vez. */
export class Contagem {
  constructor(state) { this.s = state.storage; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/guardar') {
      const chave = url.searchParams.get('chave') || '';
      if (!/^[0-9a-f]{64}$/.test(chave)) return new Response(null, { status: 400 });
      const bytes = new Uint8Array(await req.arrayBuffer());
      if (!bytes.length || bytes.length > MAX_AUDIO_GUARDADO) return new Response(null, { status: 413 });
      await this.s.put('a:' + chave, bytes);
      await this.s.put('u:' + chave, Number(url.searchParams.get('agora')) || 0);
      await this.podar();
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/devolver') {
      const p = await req.json();
      if ((await this.s.get('dia')) !== p.dia) return new Response(null, { status: 204 });
      for (const k of ['c:' + p.dia + ':' + p.uid, 'c:' + p.dia + ':total']) {
        const n = (await this.s.get(k)) || 0;
        if (n > 0) await this.s.put(k, n - 1);
      }
      return new Response(null, { status: 204 });
    }
    if (url.pathname !== '/consultar') return new Response(null, { status: 404 });
    const p = await req.json();
    if (!/^[0-9a-f]{64}$/.test(p.chave || '') || !/^\d{4}-\d{2}-\d{2}$/.test(p.dia || '')) return new Response(null, { status: 400 });
    const guardado = await this.s.get('a:' + p.chave);
    if (guardado) {
      await this.s.put('u:' + p.chave, Number(p.agora) || 0);
      return new Response(guardado, { status: 200 });
    }
    await this.virarDia(p.dia);
    const kAluno = 'c:' + p.dia + ':' + p.uid, kTotal = 'c:' + p.dia + ':total';
    const nAluno = (await this.s.get(kAluno)) || 0, nTotal = (await this.s.get(kTotal)) || 0;
    if (nAluno >= p.porAluno) return Response.json({ erro: 'limite-aluno' }, { status: 429 });
    if (nTotal >= p.total) return Response.json({ erro: 'limite-dia' }, { status: 429 });
    await this.s.put(kAluno, nAluno + 1);
    await this.s.put(kTotal, nTotal + 1);
    return new Response(null, { status: 204 });
  }
  /* Dia novo: a contagem de ontem sai. */
  async virarDia(dia) {
    if ((await this.s.get('dia')) === dia) return;
    const velhos = await this.s.list({ prefix: 'c:' });
    const apagar = [...velhos.keys()].filter(k => !k.startsWith('c:' + dia + ':'));
    for (let i = 0; i < apagar.length; i += 128) await this.s.delete(apagar.slice(i, i + 128));
    await this.s.put('dia', dia);
  }
  /* Mais de MAX_GUARDADOS frases: sai a usada há mais tempo. */
  async podar() {
    const usos = await this.s.list({ prefix: 'u:' });
    if (usos.size <= MAX_GUARDADOS) return;
    const ordem = [...usos.entries()].sort((a, b) => a[1] - b[1]).slice(0, usos.size - MAX_GUARDADOS);
    const apagar = ordem.flatMap(([k]) => ['u:' + k.slice(2), 'a:' + k.slice(2)]);
    for (let i = 0; i < apagar.length; i += 128) await this.s.delete(apagar.slice(i, i + 128));
  }
}

export default {
  async fetch(req, env) {
    try { return await atender(req, env); }
    catch (e) { return new Response(JSON.stringify({ erro: 'interno' }), { status: 500, headers: { 'Content-Type': 'application/json' } }); }
  },
};
