/* Servidor da voz do João (servidor-voz/voz.js) sem rede e sem chave real.
   Firebase e ElevenLabs são simulados; o contador (Durable Object) roda com
   um armazenamento em memória igual ao da Cloudflare. Só dados fictícios. */
import assert from 'node:assert/strict';
import { atender, Contagem, limparCache, lerToken, limparTexto, diaDe, ligada, config } from '../servidor-voz/voz.js';

let checks = 0;
async function check(nome, fn) { limparCache(); await fn(); checks++; console.log('✅ ' + nome); }

const AGORA = Date.parse('2026-12-17T13:00:00Z');   // 10h em Curitiba
const ORIGEM = 'https://joaovictorteniscoach-cpu.github.io';
const BANCO = 'https://banco-ficticio.firebaseio.com';
const VOZ = 'VozFicticiaDoJoao123';

const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid, extra = {}) {
  return b64u({ alg: 'RS256' }) + '.' + b64u({ aud: 'academia-jv-tenis', iss: 'https://securetoken.google.com/academia-jv-tenis', sub: uid, exp: Math.floor(AGORA / 1000) + 3600, ...extra }) + '.assinatura';
}

/* Armazenamento em memória com a mesma interface usada do Durable Object. */
function armazenamento() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.get(k); },
    async put(k, v) { m.set(k, v); },
    async delete(k) { (Array.isArray(k) ? k : [k]).forEach(x => m.delete(x)); },
    async list({ prefix = '' } = {}) { return new Map([...m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1))); },
  };
}
function ambiente(extra = {}) {
  const st = armazenamento();
  const obj = new Contagem({ storage: st });
  const env = {
    VOZ_CHAVE: 'chave-ficticia-de-teste', VOZ_ID: VOZ, DB_URL: BANCO, ORIGENS: ORIGEM + ',https://appalunos.netlify.app',
    POR_ALUNO_DIA: '3', TOTAL_DIA: '5',
    CONTAGEM: { idFromName: n => n, get: () => ({ fetch: (u, i) => obj.fetch(new Request(u, i)) }) },
    ...extra,
  };
  return { env, st };
}
/* Firebase: aprova "uid-aprovado"; "uid-novo" existe mas não foi aprovado;
   token marcado "falso" é recusado (assinatura inválida). ElevenLabs: devolve
   bytes que contam a chamada. */
function rede(op = {}) {
  const r = { banco: 0, eleven: 0, pedidos: [] };
  r.f = async (url, init = {}) => {
    const u = new URL(url);
    if (u.origin === BANCO) {
      r.banco++;
      const tok = u.searchParams.get('auth');
      if (/falso/.test(tok) || !u.pathname.startsWith('/jvtenis/aluno_vinculos/')) return new Response('{"error":"Permission denied"}', { status: 401 });
      if (op.bancoFora) return new Response('erro', { status: 500 });
      const uid = decodeURIComponent(u.pathname.split('/')[3]);
      const sub = JSON.parse(Buffer.from(tok.split('.')[1], 'base64url')).sub;
      if (sub !== uid) return new Response('{"error":"Permission denied"}', { status: 401 });
      return new Response(uid === 'uid-aprovado' || uid === 'uid-outro' ? 'true' : 'null', { status: 200 });
    }
    if (u.origin === 'https://api.elevenlabs.io') {
      r.eleven++;
      r.pedidos.push({ url, init, corpo: JSON.parse(init.body) });
      if (op.eleven) return op.eleven(r.eleven);
      return new Response(new Uint8Array([0xff, 0xf3, r.eleven, 1, 2, 3]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
    }
    throw new Error('rede não esperada: ' + url);
  };
  return r;
}
function pedido(texto, tok = token('uid-aprovado'), origem = ORIGEM, metodo = 'POST', caminho = '/falar') {
  const h = { 'Content-Type': 'application/json' };
  if (origem) h.Origin = origem;
  if (tok) h.Authorization = 'Bearer ' + tok;
  return new Request('https://jv-voz.exemplo.workers.dev' + caminho, metodo === 'POST' ? { method: 'POST', headers: h, body: JSON.stringify({ texto }) } : { method: metodo, headers: h });
}
const corpoJson = async r => JSON.parse(await r.text());

await check('desligada sem chave ou sem voz: estado diz não e /falar devolve 503', async () => {
  const { env } = ambiente({ VOZ_CHAVE: '' });
  const net = rede();
  const e = await atender(pedido('', null, ORIGEM, 'GET', '/estado'), env, { agora: AGORA, fetch: net.f });
  assert.equal(e.status, 200); assert.deepEqual(await corpoJson(e), { ativa: false });
  const r = await atender(pedido('Bom dia!'), env, { agora: AGORA, fetch: net.f });
  assert.equal(r.status, 503); assert.equal((await corpoJson(r)).erro, 'desligada');
  assert.equal(net.eleven + net.banco, 0, 'não chama ninguém');
  assert.equal(ligada(config({ VOZ_CHAVE: 'x', VOZ_ID: 'id com espaço' })), false, 'id estranho não liga');
});

await check('CORS: só os endereços do app do aluno; outro site é recusado', async () => {
  const { env } = ambiente();
  const net = rede();
  const pre = await atender(new Request('https://x/falar', { method: 'OPTIONS', headers: { Origin: ORIGEM } }), env, { agora: AGORA, fetch: net.f });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'), ORIGEM);
  assert.match(pre.headers.get('Access-Control-Allow-Headers'), /Authorization/);
  const fora = await atender(pedido('Bom dia!', token('uid-aprovado'), 'https://site-estranho.example'), env, { agora: AGORA, fetch: net.f });
  assert.equal(fora.status, 403);
  assert.equal(fora.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal(net.eleven + net.banco, 0);
});

await check('login: sem token, token vencido, de outro projeto ou com uid estranho é recusado', async () => {
  const { env } = ambiente();
  const net = rede();
  for (const tok of [null, 'abc', token('uid-aprovado', { exp: Math.floor(AGORA / 1000) - 10 }), token('uid-aprovado', { aud: 'outro-projeto' }), token('../jvtenis')]) {
    const r = await atender(pedido('Bom dia!', tok), env, { agora: AGORA, fetch: net.f });
    assert.equal(r.status, 401, 'recusa ' + tok);
  }
  assert.equal(net.eleven, 0);
  assert.equal(lerToken(token('uid-aprovado'), AGORA).uid, 'uid-aprovado');
});

await check('só aparelho aprovado: Firebase recusa token falso e aparelho sem vínculo', async () => {
  const { env } = ambiente();
  const net = rede();
  const falso = token('uid-aprovado').replace('assinatura', 'falso');
  const r1 = await atender(pedido('Bom dia!', falso), env, { agora: AGORA, fetch: net.f });
  assert.equal(r1.status, 403); assert.equal((await corpoJson(r1)).erro, 'nao-aprovado');
  const r2 = await atender(pedido('Bom dia!', token('uid-novo')), env, { agora: AGORA, fetch: net.f });
  assert.equal(r2.status, 403);
  assert.equal(net.eleven, 0, 'ElevenLabs não é chamada');
  const fora = rede({ bancoFora: true });
  const r3 = await atender(pedido('Bom dia!'), env, { agora: AGORA, fetch: fora.f });
  assert.equal(r3.status, 503, 'banco fora não aprova nem recusa');
});

await check('aprovado: chama a ElevenLabs com a chave escondida, voz, modelo e português', async () => {
  const { env } = ambiente();
  const net = rede();
  const r = await atender(pedido('Bom dia, Ana! Como posso te ajudar?'), env, { agora: AGORA, fetch: net.f });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Content-Type'), 'audio/mpeg');
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), ORIGEM);
  assert.equal(r.headers.get('X-Voz'), 'nova');
  assert.equal(net.eleven, 1);
  const p = net.pedidos[0];
  assert.equal(p.url, 'https://api.elevenlabs.io/v1/text-to-speech/' + VOZ + '?output_format=mp3_22050_32');
  assert.equal(p.init.headers['xi-api-key'], 'chave-ficticia-de-teste');
  assert.equal(p.corpo.text, 'Bom dia, Ana! Como posso te ajudar?');
  assert.equal(p.corpo.model_id, 'eleven_flash_v2_5');
  assert.equal(p.corpo.language_code, 'pt');
  const b = new Uint8Array(await r.arrayBuffer());
  assert.equal(b[0], 0xff);
  // modelo multilingual não aceita language_code
  const { env: env2 } = ambiente({ MODELO: 'eleven_multilingual_v2' });
  const net2 = rede();
  await atender(pedido('Oi!'), env2, { agora: AGORA, fetch: net2.f });
  assert.equal(net2.pedidos[0].corpo.language_code, undefined);
});

await check('frase repetida sai guardada: não gasta crédito nem conta no limite', async () => {
  const { env, st } = ambiente();
  const net = rede();
  const a = await atender(pedido('Você tem 3 créditos.'), env, { agora: AGORA, fetch: net.f });
  const b = await atender(pedido('Você tem 3 créditos.'), env, { agora: AGORA + 1000, fetch: net.f });
  assert.equal(net.eleven, 1, 'uma chamada só');
  assert.equal(b.headers.get('X-Voz'), 'guardada');
  assert.deepEqual(new Uint8Array(await b.arrayBuffer()), new Uint8Array(await a.arrayBuffer()));
  assert.equal(st.m.get('c:' + diaDe(AGORA) + ':uid-aprovado'), 1, 'conta só o áudio novo');
  // outro aparelho aprovado também recebe a guardada
  const c = await atender(pedido('Você tem 3 créditos.', token('uid-outro')), env, { agora: AGORA, fetch: net.f });
  assert.equal(c.headers.get('X-Voz'), 'guardada');
  assert.equal(net.eleven, 1);
});

await check('limite por aluno e da academia por dia; no dia seguinte zera', async () => {
  const { env, st } = ambiente();
  const net = rede();
  for (let i = 1; i <= 3; i++) assert.equal((await atender(pedido('Frase ' + i), env, { agora: AGORA, fetch: net.f })).status, 200);
  const r4 = await atender(pedido('Frase 4'), env, { agora: AGORA, fetch: net.f });
  assert.equal(r4.status, 429); assert.equal((await corpoJson(r4)).erro, 'limite-aluno');
  // a repetida continua saindo (guardada)
  assert.equal((await atender(pedido('Frase 2'), env, { agora: AGORA, fetch: net.f })).status, 200);
  for (let i = 1; i <= 2; i++) assert.equal((await atender(pedido('Outra ' + i, token('uid-outro')), env, { agora: AGORA, fetch: net.f })).status, 200);
  const r6 = await atender(pedido('Outra 3', token('uid-outro')), env, { agora: AGORA, fetch: net.f });
  assert.equal(r6.status, 429); assert.equal((await corpoJson(r6)).erro, 'limite-dia');
  assert.equal(net.eleven, 5);
  const amanha = AGORA + 24 * 3600000;
  const tAmanha = b64u({ alg: 'RS256' }) + '.' + b64u({ aud: 'academia-jv-tenis', iss: 'https://securetoken.google.com/academia-jv-tenis', sub: 'uid-aprovado', exp: Math.floor(amanha / 1000) + 3600 }) + '.assinatura';
  const r7 = await atender(pedido('Frase 4', tAmanha), env, { agora: amanha, fetch: net.f });
  assert.equal(r7.status, 200, 'dia novo libera');
  assert.ok(![...st.m.keys()].some(k => k.startsWith('c:' + diaDe(AGORA))), 'contagem de ontem saiu');
});

await check('texto vazio, longo demais ou com marcação é recusado', async () => {
  const { env } = ambiente();
  const net = rede();
  for (const t of ['', '   ', 'a'.repeat(601), '<script>alert(1)</script>', 'linha\u0000x', 123]) {
    const r = await atender(new Request('https://x/falar', { method: 'POST', headers: { Origin: ORIGEM, Authorization: 'Bearer ' + token('uid-aprovado') }, body: JSON.stringify({ texto: t }) }), env, { agora: AGORA, fetch: net.f });
    assert.equal(r.status, 400, 'recusa ' + JSON.stringify(t).slice(0, 20));
  }
  const ruim = await atender(new Request('https://x/falar', { method: 'POST', headers: { Origin: ORIGEM, Authorization: 'Bearer ' + token('uid-aprovado') }, body: '{quebrado' }), env, { agora: AGORA, fetch: net.f });
  assert.equal(ruim.status, 400);
  assert.equal(net.eleven, 0);
  assert.equal(limparTexto('  Oi,\n  Ana!  ', 600), 'Oi, Ana!');
});

await check('sem crédito ou chave recusada na ElevenLabs: avisa o app (que volta à voz do celular)', async () => {
  const { env, st } = ambiente();
  const semCredito = rede({ eleven: () => new Response(JSON.stringify({ detail: { status: 'quota_exceeded' } }), { status: 401 }) });
  const r = await atender(pedido('Bom dia!'), env, { agora: AGORA, fetch: semCredito.f });
  assert.equal(r.status, 503); assert.equal((await corpoJson(r)).erro, 'sem-credito');
  const chaveRuim = rede({ eleven: () => new Response(JSON.stringify({ detail: { status: 'invalid_api_key' } }), { status: 401 }) });
  const r2 = await atender(pedido('Boa tarde!'), env, { agora: AGORA, fetch: chaveRuim.f });
  assert.equal((await corpoJson(r2)).erro, 'chave-recusada');
  const caiu = rede({ eleven: () => { throw new Error('rede'); } });
  const r3 = await atender(pedido('Boa noite!'), env, { agora: AGORA, fetch: caiu.f });
  assert.equal(r3.status, 503); assert.equal((await corpoJson(r3)).erro, 'eleven-fora');
  assert.equal(st.m.get('c:' + diaDe(AGORA) + ':uid-aprovado'), 0, 'falha não conta no limite do dia');
});

await check('aprovação fica guardada 10 minutos (não pergunta ao banco a cada frase)', async () => {
  const { env } = ambiente({ POR_ALUNO_DIA: '20', TOTAL_DIA: '20' });
  const net = rede();
  for (let i = 0; i < 4; i++) await atender(pedido('Frase ' + i), env, { agora: AGORA + i * 1000, fetch: net.f });
  assert.equal(net.banco, 1);
  await atender(pedido('Frase depois'), env, { agora: AGORA + 11 * 60000, fetch: net.f });
  assert.equal(net.banco, 2);
});

await check('arquivo de áudios não cresce sem fim: sai a frase usada há mais tempo', async () => {
  const st = armazenamento();
  const obj = new Contagem({ storage: st });
  const hex = n => n.toString(16).padStart(64, '0');
  for (let i = 0; i < 405; i++) {
    const r = await obj.fetch(new Request('https://contagem/guardar?chave=' + hex(i) + '&agora=' + (AGORA + i), { method: 'POST', body: new Uint8Array([1, 2, 3]) }));
    assert.equal(r.status, 204);
  }
  const guardados = [...st.m.keys()].filter(k => k.startsWith('a:'));
  assert.equal(guardados.length, 400);
  assert.ok(!st.m.has('a:' + hex(0)) && st.m.has('a:' + hex(404)), 'as mais antigas saíram');
  const grande = await obj.fetch(new Request('https://contagem/guardar?chave=' + hex(999), { method: 'POST', body: new Uint8Array(130000) }));
  assert.equal(grande.status, 413);
});

await check('o arquivo do servidor não tem chave, nome real nem registro de texto', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../servidor-voz/voz.js', import.meta.url), 'utf8');
  assert.ok(!/console\.(log|info|warn|error)/.test(src), 'sem console (não registra texto nem token)');
  assert.ok(!/sk_[a-z0-9]{20,}/i.test(src), 'sem chave da ElevenLabs');
  const toml = fs.readFileSync(new URL('../servidor-voz/wrangler.toml', import.meta.url), 'utf8');
  assert.match(toml, /\[observability\]\s*\nenabled = false/, 'sem registro de pedidos na Cloudflare');
  assert.ok(!/VOZ_CHAVE\s*=/.test(toml), 'chave nunca no wrangler.toml');
});

console.log(`\n${checks} verificações do servidor da voz passaram.`);
