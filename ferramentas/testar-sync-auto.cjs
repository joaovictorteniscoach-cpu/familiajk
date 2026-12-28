// Sem dados reais e sem rede: cenários de dois aparelhos e base confirmada.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app-gestao/lib/app-gestao.js'),'utf8');
const bloco=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return src.slice(i,j)};
const ctx=vm.createContext({pareceSemente:()=>false,CHAVE_LINHA:{movs:m=>m.ts+'_'+m.alunoId+'_'+m.campo+'_'+m.delta,presencas:p=>p.k}});
vm.runInContext(bloco('function canonDados(','async function assinaturaDados(')+bloco('function conteudoBancoConferivel(','/* Cada linha pode')+bloco('function bancoIntegroSync(','function horaProtecao(')+bloco('function sumiuPresencaComDebito(','function motivoParaPerguntar('),ctx);
const merge=ctx.reconciliarBancoSync, clone=o=>JSON.parse(JSON.stringify(o));
const original={alunos:[{id:'a',creditos:2,arquivado:false},{id:'b',creditos:3,arquivado:false}],agenda:{fixos:[],eventos:[],excecoes:[]},movs:[],presencas:[],lancamentos:[],savedAt:100};
function aula(b){b.alunos[1].creditos--;b.presencas.push({alunoId:'b',k:'aula1',tipo:'aula'});b.movs.push({ts:101,alunoId:'b',campo:'creditos',delta:-1,ref:'aula1'});b.savedAt=101;return b}
let l=clone(original),r=aula(clone(original));
assert.equal(merge(original,l,r),r);
l.savedAt=999999999;assert.equal(merge(original,l,r),r,'relógio local adiantado não vence dados reais');
l=clone(original);l.alunos[0].arquivado=true;l.savedAt=102;
let m=merge(original,l,r);assert.ok(m);assert.equal(m.alunos[0].arquivado,true);assert.equal(m.alunos[1].creditos,2);assert.equal(m.presencas.length,1);assert.equal(m.movs.length,1);
m=merge(original,r,l);assert.ok(m);assert.equal(m.alunos[0].arquivado,true);assert.equal(m.alunos[1].creditos,2);
assert.equal(merge(original,l,clone(original)),l);
assert.equal(merge(original,l,clone(l)).alunos[0].arquivado,true);
let conflito=clone(original);conflito.alunos[0].creditos=0;assert.equal(merge(original,l,conflito),null);
conflito=aula(clone(original));conflito.alunos[0].creditos=1;assert.equal(merge(original,l,conflito),null);
let mesmaAula=aula(clone(original));mesmaAula.movs[0].ts=103;assert.equal(merge(original,r,mesmaAula),null);
let semPresenca=clone(r);semPresenca.presencas=[];assert.equal(merge(r,r,semPresenca),null);
let grade=clone(r);grade.agenda.eventos.push({id:'teste'});assert.equal(merge(original,l,grade),null);
let banco=clone(original);banco.alunos[1].bancosSaldos={aulas:{membros:['a']}};let i=clone(banco);i.alunos[0].arquivado=true;let j=aula(clone(banco));assert.equal(merge(banco,i,j),null);
let caixa=clone(original);caixa.lancamentos.push({id:'ficticio',valor:90});assert.equal(merge(original,r,caixa),null);
assert.equal(merge(null,l,r),null);
assert.equal(merge(original,{...l,agenda:null},r),null);
assert.equal(original.alunos[0].arquivado,false);assert.equal(original.alunos[1].creditos,3);
console.log('✅ 16 cenários de sincronização: base, relógio, inativação, presença, saldo, duplicidade, família e conflitos.');
