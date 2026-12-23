/* Ranking com dados fictícios: mesmas funções de produção, sem Firebase. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const g=fs.readFileSync('app-gestao/lib/app-gestao.js','utf8'), a=fs.readFileSync('app-aluno/index.html','utf8');
function recorte(s,inicio,fim){return s.slice(s.indexOf(inicio),s.indexOf(fim,s.indexOf(inicio)));}
const ctx=vm.createContext({});
vm.runInContext(recorte(g,'const PTS_TOR=','/* Sobe =')+recorte(g,'function avaliarSetsTor(','/* Placar escrito')+recorte(g,'function jogosDaEtapaTor(','/* Mesmo par')+recorte(a,'function calcPtsTorAl(','function fmtDataAl('),ctx);
const r=vm.runInContext(`
const mk=(name,v,d,ptsAcum,group='B')=>({name,group,v,d,ptsAcum,wo:0});
const p=mk('Mais jogos',1,1,0), q=mk('Mais pontos',1,0,90), x=mk('Mais vitórias',2,0,0), y=mk('Derrotas',0,1,300), w=mk('Sem placar',1,1,70);
const t={etapa:4,jogadores:[p,q,x,y],jogos:[
{etapa:4,grupo:'B',p1:p.name,p2:q.name,venc:q.name,tipo:'normal',sets:[[7,6],[3,6],[6,10]]},
{etapa:4,grupo:'B',p1:p.name,p2:y.name,venc:p.name,tipo:'normal',sets:[[6,4],[6,3]]},
{etapa:4,grupo:'B',p1:x.name,p2:q.name,venc:x.name,tipo:'wo'},
{etapa:3,grupo:'B',p1:q.name,p2:p.name,venc:q.name,tipo:'normal',sets:[[6,0],[6,0]]},
{etapa:4,grupo:'C',p1:q.name,p2:p.name,venc:q.name,tipo:'normal',sets:[[6,0],[6,0]]}
]};
const ranking=rankingDetalhesTor(t,t.jogadores);
const payload=t.jogadores.map(p=>({...p,gamesEtapa:gamesInfoTor(t,p).total,gamesCompletos:gamesInfoTor(t,p).completo}));
const mostra=r=>r.map(x=>[x.p.name,x.pos,x.info.total,x.info.completo,x.empatado]);
const falta=rankingDetalhesTor(t,[p,w]);
const iw=gamesInfoTor(t,w);w.gamesManualEtapa={grupo:'B',etapa:4,assinatura:iw.assinatura,extra:23};
const corrigida=rankingDetalhesTor(t,[p,w]);
const legado=gamesJogoTor({tipo:'normal',p1:'A',p2:'B',venc:'B',placar:'6/4 6/3'},{name:'A'});
JSON.stringify({gestao:mostra(ranking),aluno:mostra(rankingDetalhesTorAl(payload)),falta:mostra(falta),corrigida:mostra(corrigida),legado,pts:[calcPtsTor(p),calcPtsTor(q),calcPtsTor(y)]})
`,ctx);
const z=JSON.parse(r);
assert.deepEqual(z.gestao,[['Mais vitórias',1,0,false,false],['Mais pontos',2,12,true,false],['Mais jogos',3,22,true,false],['Derrotas',4,7,true,false]]);
assert.deepEqual(z.aluno,z.gestao);
assert.equal(z.falta[0][4],true);assert.equal(z.falta[1][1],1);
assert.deepEqual(z.corrigida.map(x=>[x[0],x[1]]),[['Sem placar',1],['Mais jogos',2]]);
assert.equal(z.legado,7);assert.deepEqual(z.pts,[4,93,301]);
console.log('✅ Ranking: vitórias, menos derrotas, games em vitórias e derrotas, W.O., super tie-break, etapa/categoria, legado, dados incompletos, correção manual e paridade Gestão/Aluno.');
