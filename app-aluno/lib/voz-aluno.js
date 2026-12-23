/* Assistente por voz do aluno (20/10, pedido do João).
   O aluno fala ou escreve ("tem horário livre amanhã?", "marcar quinta às
   18", "cancelar minha aula de terça às 9", "quais são minhas aulas") e o
   assistente responde na tela (e em voz, se quiser).
   Não decide nada sozinho: agendar abre a mesma janela de agendamento do app
   (mensalidade em dia, vaga, tipo de aula, conferência na nuvem) e cancelar
   usa o mesmo cancelamento (prazo de 4 horas, confirmação). Nada sai do
   aparelho além do que esses fluxos já mandam: o reconhecimento de fala é o
   do próprio celular e o texto não é guardado. */
(function(){
'use strict';
const w=window;
function porId(id){return document.getElementById(id);}
const st={aberto:false,rec:null,ouvir:true,pend:null,ligando:false,fimRec:0};
/* PUB, EU e MEU são "let" no script principal: outro <script> enxerga pelo
   nome, mas não como window.PUB. */
const pub=()=>{try{return typeof PUB!=='undefined'?PUB:null;}catch(e){return null;}};
const eu=()=>{try{return typeof EU!=='undefined'?EU:null;}catch(e){return null;}};
const meu=()=>{try{return typeof MEU!=='undefined'?MEU:null;}catch(e){return null;}};
const gradeHoras=()=>{const p=pub();return p&&Array.isArray(p.horas)?p.horas:[];};
const logadoNoApp=()=>{const m=meu();return !!(eu()&&m&&m.codigo);};
try{st.ouvir=localStorage.getItem('jv-va-ouvir')!=='0';}catch(e){}
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/-feira\b/g,'').replace(/[?!.,;]+/g,' ').replace(/\s+/g,' ').trim();
const pad=n=>String(n).padStart(2,'0');
const DIAS_N=['domingo','segunda','terca','quarta','quinta','sexta','sabado'],DIAS_C=['dom','seg','ter','qua','qui','sex','sáb'];
const MESES_N=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const NUMS={'vinte e tres':23,'vinte e dois':22,'vinte e um':21,'vinte':20,'dezenove':19,'dezoito':18,'dezessete':17,'dezesseis':16,'quinze':15,'quatorze':14,'catorze':14,'treze':13,'doze':12,'onze':11,'dez':10,'nove':9,'oito':8,'sete':7,'seis':6,'cinco':5,'quatro':4,'tres':3,'duas':2,'dois':2,'uma':1,'um':1};
function hojeK(){const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function somarDia(base,n){const d=new Date(base+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function diaValido(y,m,d){const x=new Date(y,m-1,d,12);return x.getFullYear()===y&&x.getMonth()===m-1&&x.getDate()===d?y+'-'+pad(m)+'-'+pad(d):'';}
const emDia=dk=>(dk===hojeK()||dk===somarDia(hojeK(),1)?'':'em ')+rotDia(dk);   // "amanhã, qua 21/10" sem "em"
const EmDia=dk=>{const x=emDia(dk);return x.charAt(0).toUpperCase()+x.slice(1);};
const rotDia=dk=>{const d=new Date(dk+'T12:00:00');return (dk===hojeK()?'hoje, ':dk===somarDia(hojeK(),1)?'amanhã, ':'')+DIAS_C[d.getDay()]+' '+dk.slice(8,10)+'/'+dk.slice(5,7);};

/* ---- entender a frase ---- */
function lerData(t){
 const base=hojeK(),y=+base.slice(0,4),m=+base.slice(5,7);let data='',exp=false,x;
 x=t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);if(x){data=diaValido(x[3]?+x[3]:y,+x[2],+x[1]);exp=true;}
 if(!exp){x=t.match(/\b(?:dia )?(\d{1,2}) de ([a-z]+)\b/);if(x&&MESES_N.includes(x[2])){data=diaValido(y,MESES_N.indexOf(x[2])+1,+x[1]);exp=true;}}
 if(exp&&!data)return {data:'',erro:'Essa data não existe. Confira o dia.'};
 if(!exp){
  if(/\bdepois de amanha\b/.test(t))data=somarDia(base,2);else if(/\bamanha\b/.test(t))data=somarDia(base,1);else if(/\bhoje\b/.test(t))data=base;
  else{const n=t.match(/\bdia (\d{1,2})\b/);if(n){data=diaValido(y,m,+n[1]);if(data&&data<base)data=diaValido(m===12?y+1:y,m===12?1:m+1,+n[1]);}}
 }
 const dia=DIAS_N.findIndex(d=>new RegExp('\\b'+d+'\\b').test(t));
 if(dia>=0){
  if(data&&new Date(data+'T12:00:00').getDay()!==dia)return {data:'',erro:'O dia da semana e a data não combinam.'};
  if(!data){let n=(dia-new Date(base+'T12:00:00').getDay()+7)%7;if(n===0&&/\bproxim[ao]\b|\bque vem\b/.test(t))n=7;data=somarDia(base,n);}
 }
 if(data&&data<base)return {data:'',erro:'Essa data já passou.'};
 return {data,erro:''};
}
/* Hora: "às 18", "18h", "18:30", "às seis da tarde", "às 9". Sem manhã/tarde,
   "às 8" pode ser 08:00 ou 20:00: fica com as que existem na grade. */
function lerHoras(t){
 let s=' '+t+' ';
 s=s.replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{4})?\b/g,' ').replace(new RegExp('\\b(?:dia )?\\d{1,2} de (?:'+MESES_N.join('|')+')\\b','g'),' ').replace(/\bdia \d{1,2}\b/g,' ');
 s=s.replace(/\bmeio dia\b/g,'as 12h');
 Object.keys(NUMS).sort((a,b)=>b.length-a.length).forEach(k=>{s=s.replace(new RegExp('\\b(as|das|pelas|para as|de)\\s+'+k+'\\b','g'),'$1 '+NUMS[k]);});
 // "às 18", "às 18h", "às 18:30", "às 6 e meia da tarde"
 let x=s.match(/\b(?:as|das|pelas|para as)\s+(\d{1,2})(?:(?::|h)(\d{2})|\s*(h)(?:oras?)?\b)?(\s+e meia)?(?:\s+(?:da|de|do)\s+(manha|tarde|noite))?/);
 // "18h", "18h30", "18:30" sem "às"
 if(!x){const y=s.match(/\b(\d{1,2})(?::(\d{2})|h(\d{2})?)(?:oras?)?\b(\s+e meia)?(?:\s+(?:da|de|do)\s+(manha|tarde|noite))?/);if(y)x=[y[0],y[1],y[2]||y[3],'h',y[4],y[5]];}
 if(!x)return [];
 const h=+x[1],min=x[2]?+x[2]:x[4]?30:0,per=x[5]||'',marcado=!!(x[2]||x[3]);
 if(h>23||min>59)return [];
 const cands=[];
 if((per==='tarde'||per==='noite')&&h<12)cands.push(h+12);
 else if(per==='manha'||(marcado&&h>=12)||h===0||h>=12)cands.push(h);
 else{cands.push(h);cands.push(h+12);}   // "às 8": 08:00 ou 20:00
 const grade=gradeHoras();
 const hs=[...new Set(cands.map(v=>pad(v)+':'+pad(min)))];
 const naGrade=hs.filter(v=>grade.includes(v));
 return naGrade.length?naGrade:hs.slice(0,1);
}
function intencao(t){
 if(/^(?:(?:muito )?obrigad[oa]|brigad[oa]|valeu|obg|beleza|perfeito|otimo|show)(?: (?:assistente|ajudante|mesmo))?$/.test(t))return 'obrigado';
 if(/^(?:oi|ola|opa|ei|e ai|bom dia|boa tarde|boa noite)(?: (?:tudo bem|tudo bom|assistente|ajudante))?$/.test(t))return 'oi';
 const cancel=/\b(cancel\w*|desmarc\w*)\b/.test(t);
 if(cancel&&/\b(ate quando|prazo|regra|antecedencia|quantas horas|com quanto tempo)\b/.test(t))return 'regraCancel';
 if(cancel)return 'cancelar';
 if(/\b(chuva|chover|chovendo)\b/.test(t))return 'chuva';
 if(/\b(repor|repoe|reposic\w*)\b/.test(t)&&!/\b(quanto|preco|valor|custa)\b/.test(t))return 'repor';
 if(/\b(minha mensalidade|meu plano|eu pago|estou devendo|to devendo|devo|em dia|vencimento|vence|meu pagamento|paguei|quanto falta)\b/.test(t))return 'minhaMens';
 if(/\b(pix|pagar|pagamento|cartao|chave|como pago|onde pago)\b/.test(t))return 'pagar';
 // "quanto tenho de crédito?" é saldo, não preço
 if(/\b(credito|creditos|saldo)\b/.test(t)&&!/\b(preco|precos|valor|custa|custam|comprar)\b/.test(t))return 'creditos';
 if(/\b(quanto|preco|precos|valor|valores|custa|custam|custo|cobra|mensalidade|mensalidades|planos?|pacotes?)\b/.test(t))return 'precos';
 // "agendadas"/"marcadas" é pergunta sobre as aulas, não pedido de agendar
 if(/\b(agend(?!ad)\w*|marc(?!ad)\w*|reserv(?!ad)\w*|quero (?:uma )?aula|quero jogar|quero treinar)\b/.test(t))return 'agendar';
 if(/\b(minhas aulas|minha aula|minha proxima|proxima aula|proximas aulas|quando (?:e|tenho|sera)|quais (?:sao )?(?:as )?minhas|aulas (?:marcadas|agendadas)|tenho aula)\b/.test(t))return 'minhas';
 if(/\b(credito|creditos|saldo)\b/.test(t))return 'creditos';
 if(/\b(lista de espera|na espera)\b/.test(t))return 'espera';
 if(/\b(torneio|barragem|ranking|classificacao|pontuacao)\b/.test(t))return 'torneio';
 if(/\b(abre|fecha|aberto|aberta|expediente|funcionamento)\b/.test(t)||(/\bfunciona\b/.test(t)&&!/\bcomo funciona\b/.test(t)))return 'funcionamento';
 if(/\b(aviso|avisos|recado|novidade|novidades)\b/.test(t))return 'aviso';
 if(/\b(nivel|evolucao|avaliacao|foco|prioridade)\b/.test(t))return 'nivel';
 if(/\b(whats\w*|zap|telefone|contato|falar com o joao|falar com o professor)\b/.test(t))return 'contato';
 if(/\b(ajuda|o que voce faz|o que voce sabe|o que posso perguntar)\b/.test(t))return 'ajuda';
 if(/\b(livre|livres|vago|vaga|vagas|disponive\w*|tem horario|horarios|horario)\b/.test(t))return 'consultar';
 return '';
}
/* Quantidade de aulas: "4 aulas", "oito aulas", "duas vezes por semana" (x4). */
function lerQtd(t){
 const un='(?:aulas?|treinos?|vezes|reposic\\w*)';
 let x=t.match(new RegExp('\\b(\\d{1,2})\\s*'+un+'\\b'));let n=x?+x[1]:0;
 if(!n)for(const k of Object.keys(NUMS).sort((a,b)=>b.length-a.length)){const y=t.match(new RegExp('\\b'+k+'\\s+'+un+'\\b'));if(y){n=NUMS[k];x=y;break;}}
 if(n&&/\b(por semana|na semana|semanais?)\b/.test(t))n*=4;
 return n;
}
/* Resposta curta a uma pergunta do assistente: "4", "quatro", "dupla". */
function lerQtdSolta(t){const x=t.match(/^(\d{1,2})$/);if(x)return +x[1];return NUMS[t]||lerQtd(t);}
function catDe(t){
 if(/\bdupla\b/.test(t))return 'Dupla';if(/\btrio\b/.test(t))return 'Trio';if(/\bquarteto\b/.test(t))return 'Quarteto';
 if(/\bgrupo\b/.test(t))return 'Grupo';if(/\b(particular|individual)\b/.test(t))return 'Particular';if(/\bpersonal\b/.test(t))return 'Personal';
 return '';
}
function interpretar(frase){
 const t=norm(frase);
 const it=intencao(t),d=lerData(t),horas=lerHoras(t);
 return {t,acao:it||(d.data||horas.length?'consultar':''),data:d.data,erroData:d.erro,horas};
}

/* ---- respostas ---- */
function estado(dk,hora){
 try{return w.slotState(new Date(dk+'T12:00:00'),hora);}catch(e){return {st:'?',label:''};}
}
/* Livre para aula: "livre" do app, sem os horários que são só de torneio. */
function livreParaAula(dk,h){
 if(!(w.horasAte(dk,h)>0))return false;
 const e=estado(dk,h);return e.st==='livre'&&e.compartilhado!=='torneio'&&!e.semAula;
}
function livresDoDia(dk){return gradeHoras().filter(h=>livreParaAula(dk,h));}
function responder(texto,botoes){
 const box=porId('va-conversa');if(!box)return;
 const b=document.createElement('div');b.className='va-msg va-eu-nao';
 const p=document.createElement('p');p.textContent=texto;b.append(p);
 if(botoes&&botoes.length){const r=document.createElement('div');r.className='va-acoes';
  botoes.forEach(([rot,fn])=>{const x=document.createElement('button');x.type='button';x.className='va-bt';x.textContent=rot;x.onclick=fn;r.append(x);});b.append(r);}
 box.append(b);box.scrollTop=box.scrollHeight;
 falarResposta(texto);
}
function mostrarPergunta(frase){
 const box=porId('va-conversa');if(!box)return;
 const b=document.createElement('div');b.className='va-msg va-eu';b.textContent=frase;box.append(b);box.scrollTop=box.scrollHeight;
}
function agendarEm(dk,hora){
 fechar();
 try{const nav=porId('nav-al-agenda');if(typeof w.goAluno==='function')w.goAluno('agenda',nav);}catch(e){}
 const [y,m,d]=dk.split('-').map(Number);
 // horário de aula abre as opções de aula, mesmo com "Locação" escolhido na agenda (05/11)
 w.gotoBook(y,m-1,d,hora,livreParaAula(dk,hora)?'aula':undefined);   // a mesma janela de agendamento, com todas as regras
}
function cancelarEm(a){fechar();w.cancelarAula(a.data,a.hora,a.rec);}
function pedirEspera(dk,hora){fechar();try{const [y,m,d]=dk.split('-').map(Number);agDate=new Date(y,m-1,d,12);w.abrirEspera(hora);}catch(e){}}
function botoesHoras(dk,hs,acao){return hs.slice(0,12).map(h=>[(acao==='agendar'?'Agendar ':'')+h,()=>agendarEm(dk,h)]);}
/* ---- perguntas sobre o app (20/10, pedido do João) ----
   Responde só com o que o próprio app já mostra: tabela de planos e preços
   publicados pelo João, a mensalidade e o saldo do aluno, horários da quadra,
   torneio, aviso, avaliação. Quando falta um dado, pergunta (quantas aulas?
   particular ou em grupo?). Nada é pedido nem pago por aqui: os botões abrem
   as telas do app. Mensagem ao aluno nunca fala de desconto. */
const fn=(nome,...a)=>{try{return typeof w[nome]==='function'?w[nome](...a):undefined;}catch(e){return undefined;}};
const R$=v=>fn('fmt',v)||('R$ '+Number(v||0).toLocaleString('pt-BR'));
const QTDS=[3,4,6,8,10];
function abrirTela(f){return ()=>{fechar();try{f();}catch(e){}};}
function irAgenda(){fn('goAluno','agenda',porId('nav-al-agenda'));}
function whatsJoao(texto){return ['Falar com o João no WhatsApp',abrirTela(()=>{const nome=String((eu()&&eu().nome)||'').split(' ')[0];w.abrirWhatsApp('5541995415712','Olá João! '+(nome?'Aqui é '+nome+'. ':'')+(texto||''));})];}
function planoResposta(cat,n){
 const personal=!!fn('isPersonal');
 if(personal)cat='Personal';
 const fam=fn('familiaAluno')?' Seu plano é família: para mudar, combine com o João.':'';
 if(!cat){
  st.pend={tipo:'plano',n};
  responder('Você quer o plano particular ou em grupo?',[['Particular',()=>planoResposta('Particular',n)],['Em grupo',()=>planoResposta('Grupo',n)]]);return;
 }
 if(!n){
  st.pend={tipo:'plano',cat};
  responder('Quantas '+(cat==='Personal'?'treinos':'aulas')+' você deseja fazer no mês?',QTDS.map(q=>[q+(cat==='Personal'?' treinos':' aulas'),()=>planoResposta(cat,q)]));return;
 }
 st.pend=null;
 const ver=[['Ver planos no app',abrirTela(()=>w.abrirPlanos())]];
 if(cat==='Personal'){const vt=fn('precoPersonal')||0;responder(n+' treinos por mês ficam '+R$(n*vt)+' ('+R$(vt)+' por treino).'+fam,ver);return;}
 if(cat==='Grupo'){
  const g=['Dupla','Trio','Quarteto'].map(c=>c.toLowerCase()+' '+R$(fn('planoValor',c,n))).join(', ');
  responder('Em grupo, '+n+' aulas por mês: '+g+', por pessoa.'+fam,ver);return;
 }
 if(cat!=='Particular'){const v=fn('planoValor',cat,n)||0;responder('Em '+cat.toLowerCase()+', '+n+' aulas por mês ficam '+R$(v)+' por pessoa ('+R$(v/n)+' por aula).'+fam,ver);return;}
 if(n===10){responder('O plano particular de 10 aulas é a combinar com o João.'+fam,[whatsJoao('Tenho interesse no plano particular de 10 aulas por mês.')]);return;}
 const v=(fn('planosTabela')||{}).Particular||{};
 if(!v[n]){st.pend={tipo:'plano',cat};responder('Os planos particulares são de 3, 4, 6, 8 ou 10 aulas por mês. Qual deles?',QTDS.map(q=>[q+' aulas',()=>planoResposta(cat,q)]));return;}
 responder('Plano particular com '+n+' aulas por mês: '+R$(v[n])+' por mês.'+fam,ver);
}
function precosResposta(r){
 const t=r.t,cat=catDe(t),n=lerQtd(t),P=(pub()&&pub().precos)||{};
 if(/\bloca\w*|\balug\w*/.test(t)){
  const h=fn('horasLocAluno')||0;
  responder('A locação da quadra custa '+R$(fn('precoLocacao'))+' por hora.'+(h>0?' Você já tem '+h+'h de locação pagas.':''),[['Ver horários',abrirTela(irAgenda)]]);return;
 }
 if(/\bplanilha\b/.test(t)||/\b(kids?|crianca\w*)\b/.test(t)){
  const k=/\bplanilha\b/.test(t)?'planilha':'kids',v=Number(P[k])||0,nome=k==='planilha'?'O treino de planilha avulso':'O treino kids avulso';
  if(v>0)responder(nome+' custa '+R$(v)+'.',[['Comprar',abrirTela(()=>w.openComprar())]]);
  else responder('Esse valor não está no app. Pergunte ao João.',[whatsJoao('Qual o valor do treino '+(k==='planilha'?'de planilha':'kids')+'?')]);
  return;
 }
 const mensal=n>0||/\b(mensal\w*|planos?|por mes|no mes|pacotes?|flex)\b/.test(t);
 if(mensal){planoResposta(cat,n);return;}
 if(cat==='Personal'||fn('isPersonal')){
  st.pend={tipo:'plano',cat:'Personal'};
  responder('O treino avulso custa '+R$(fn('precoPersonal'))+'. Quer saber o valor por mês? Quantos treinos você deseja fazer no mês?',QTDS.map(q=>[q+' treinos',()=>planoResposta('Personal',q)]));return;
 }
 const grupo=['Grupo','Dupla','Trio','Quarteto'].includes(cat)||(!cat&&fn('isGrupo'));
 const txt=grupo?'A aula avulsa em grupo custa '+R$(fn('precoAvulsaGrupo'))+' por pessoa.':'A aula particular avulsa custa '+R$(fn('precoAvulsaPart'))+'.'+(!cat?' Em grupo, a avulsa custa '+R$(fn('precoAvulsaGrupo'))+' por pessoa.':'');
 const pc=grupo?(cat&&cat!=='Particular'?cat:'Grupo'):'Particular';
 st.pend={tipo:'plano',cat:pc};
 responder(txt+' Quer saber o plano mensal? Quantas aulas você deseja fazer no mês?',[['Comprar aula avulsa',abrirTela(()=>w.openComprar())]].concat(QTDS.map(q=>[q+' aulas/mês',()=>planoResposta(pc,q)])));
}
function minhaMensResposta(){
 const E=eu();
 if(fn('dependenteAluno')){responder('Sua mensalidade está incluída no plano família. O pagamento é feito por '+((E.familia&&E.familia.responsavelNome)||'seu responsável')+'.');return;}
 if(fn('mensOculta')){responder('O valor da sua mensalidade aparece quando o João aprovar este aparelho. Seu plano: '+(fn('planoPremium')||'—')+'.');return;}
 const pago=E.status==='pago',situ=pago?'em dia':E.status==='parcial'?String(fn('rotuloParcialAluno')||'parcial').toLowerCase():'pendente';
 let txt='Seu plano: '+(fn('planoPremium')||'—')+'. Mensalidade: '+R$(E.mensalidade)+'. Situação: '+situ+'. '+(pago?'Próximo vencimento: ':'Vencimento: ')+(fn('vencimentoPremium')||'a confirmar')+'.';
 const b=[];
 if(!pago){
  const f=fn('valorAPagarMensalidade');if(E.status==='parcial'&&f>0)txt+=' Falta pagar '+R$(f)+'.';
  const an=fn('pagamentoEmAnalise');if(an)txt+=' Seu aviso de pagamento de '+an+' está com o João.';
  else b.push(['Pagar agora',abrirTela(()=>w.irPagar())]);
 }
 responder(txt,b);
}
function pagarResposta(){
 const E=eu(),p=pub()||{};
 if(fn('dependenteAluno')){responder('O pagamento do plano família é feito por '+((E.familia&&E.familia.responsavelNome)||'seu responsável')+'.');return;}
 responder('Você pode pagar por Pix'+(p.pix?' (chave '+p.pix+(p.pixNome?', em nome de '+p.pixNome:'')+')':'')+(p.cardLink?' ou cartão':'')+', pela tela de pagamento do app. Depois de pagar, avise pelo próprio app para o João confirmar.',[['Abrir pagamento',abrirTela(()=>w.irPagar())]]);
}
function proximosLivres(max,data){
 const out=[];const dias=data?[data]:[...Array(7)].map((_,i)=>somarDia(hojeK(),i));
 for(const dk of dias){for(const h of livresDoDia(dk)){out.push([dk,h]);if(out.length>=max)return out;}}
 return out;
}
function reporResposta(r){
 /* Só créditos (dez/2026): não existe mais reposição; aula não feita continua como crédito. */
 if(fn('soCreditosAluno')){const sp=fn('saldoPacoteAluno')||{},c=Number(sp.total)||0;
  responder('Agora tudo é crédito: aula não feita continua como crédito e vale 6 meses. Você tem '+c+' crédito'+(c===1?'':'s')+'. Para agendar aula a mais, escolha um horário livre na agenda.',[['Abrir agenda',abrirTela(irAgenda)]]);return;}
 const E=eu(),saldo=Number(fn('saldoReposAluno'))||0,venc=Number(E.reposVencendo)||0,n=lerQtd(r.t);
 if(!saldo){responder('Você não tem reposições no momento. Quando sobra aula do plano na virada do mês, ela vira reposição e vale por 4 meses.');return;}
 let txt='Você tem '+saldo+' reposiç'+(saldo===1?'ão':'ões')+(venc?', '+venc+' vence'+(venc===1?'':'m')+' no fim do mês':'')+'.';
 if(n>saldo)txt='Você pediu '+n+', mas tem '+saldo+' reposiç'+(saldo===1?'ão':'ões')+'.'+(venc?' '+venc+' vence'+(venc===1?'':'m')+' no fim do mês.':'');
 /* Reposição de grupo só em aula de grupo (tipoReposAluno no index): não
    oferece horário livre particular para quem é só de grupo. */
 if(fn('tipoReposAluno')==='grupo'){responder(txt+' Sua reposição é de aula em grupo: na agenda, toque num horário de aula em grupo e escolha “Reposição na aula em grupo”.',[['Abrir agenda',abrirTela(irAgenda)]]);return;}
 const livres=proximosLivres(6,r.data);
 if(!livres.length){responder(txt+' Não achei horário livre '+(r.data?emDia(r.data):'nos próximos 7 dias')+'. Fale com o João.',[whatsJoao('Quero marcar reposição e não achei horário livre.')]);return;}
 responder(txt+' Escolha um horário livre e toque em “Marcar reposição”'+(Math.min(n||1,saldo)>1?'; marque uma aula de cada vez':'')+'.',livres.map(([dk,h])=>['Repor '+rotDia(dk)+' '+h,()=>agendarEm(dk,h)]));
}
function funcionamentoResposta(r){
 const abertos=dk=>gradeHoras().filter(h=>{try{return w.slotModo(new Date(dk+'T12:00:00'),h)!=='fechado';}catch(e){return true;}});
 const faixa=hs=>hs.length?'das '+hs[0]+' às '+hs[hs.length-1]:'fechada';
 if(r.data){const hs=abertos(r.data);responder(hs.length?EmDia(r.data)+' os horários vão '+faixa(hs)+'.':EmDia(r.data)+' a quadra está fechada.');return;}
 const seg=somarDia(hojeK(),(8-new Date(hojeK()+'T12:00:00').getDay())%7||7);   // próxima segunda: semana padrão
 const ds=[...Array(7)].map((_,i)=>{const dk=somarDia(seg,i);return [DIAS_C[new Date(dk+'T12:00:00').getDay()],faixa(abertos(dk))];});
 const grupos=[];ds.forEach(([d,f])=>{const g=grupos[grupos.length-1];if(g&&g.f===f)g.ate=d;else grupos.push({de:d,ate:'',f});});
 responder('Horários da quadra: '+grupos.map(g=>g.de+(g.ate?' a '+g.ate:'')+' '+g.f).join('; ')+'.');
}
function torneioResposta(r){
 const T=pub()&&pub().torneio,E=eu();
 if(/\b(pontuacao|quantos pontos|como funciona|regra)\b/.test(r.t)){responder('No torneio, vitória vale 3 pontos, derrota vale 1 e W.O. vale 3 para quem compareceu (0 para quem faltou). A posição é por vitórias em quadra, menos derrotas e depois pelos games ganhos.');return;}
 if(!T||!Array.isArray(T.jogadores)||!T.jogadores.length){responder('Não há torneio em andamento no app.');return;}
 const nome=(T.nome||'Torneio')+(T.etapa?' · etapa '+T.etapa:'');
 const eu_=T.jogadores.find(p=>p.cod&&p.cod===E.codigo)||T.jogadores.find(p=>String(p.name||'').toLowerCase()===String(E.nome||'').toLowerCase());
 const ver=[['Ver torneio',abrirTela(()=>w.goAluno('torneio',null))]];
 if(!eu_){responder(nome+': você não está na tabela. Para participar, fale com o João.',ver.concat([whatsJoao('Quero participar do torneio.')]));return;}
 const gr=T.jogadores.filter(p=>p.group===eu_.group),rk=(fn('rankingDetalhesTorAl',gr)||[]).find(x=>x.p===eu_),pos=rk?rk.pos:0,pts=fn('calcPtsTorAl',eu_);
 const gNome=(T.nomesGrupos&&T.nomesGrupos[eu_.group])||('grupo '+eu_.group);
 responder(nome+': você está em '+(rk&&rk.empatado?pos+'º lugar (desempate pendente)':pos+'º lugar')+' no '+gNome+', com '+pts+' pontos ('+(eu_.v||0)+' vitória'+((eu_.v||0)===1?'':'s')+', '+(eu_.d||0)+' derrota'+((eu_.d||0)===1?'':'s')+').',ver);
}
function nivelResposta(){
 const E=eu(),av=Array.isArray(E.avaliacoes)?E.avaliacoes:[];
 if(!av.length){responder('Você ainda não tem avaliação no app. O João registra depois de avaliar você em aula.');return;}
 const u=av[av.length-1],foco=fn('focoPremium');
 responder('Seu nível atual: '+(u.nivel||'—')+(u.data?' (avaliação de '+u.data.slice(8,10)+'/'+u.data.slice(5,7)+')':'')+'.'+(foco&&foco!=='A definir'?' Foco agora: '+foco+'.':''),[['Ver evolução',abrirTela(()=>w.irEvolucao())]]);
}
function esperaResposta(){
 const hoje=hojeK(),l=((meu()&&meu().espera)||[]).filter(e=>e.data>=hoje);
 if(!l.length){responder('Você não está em nenhuma lista de espera. Quando um horário está reservado, peça “avisar se liberar”.');return;}
 responder('Você está na lista de espera de: '+l.map(e=>rotDia(e.data)+' às '+e.hora).join('; ')+'. Se a vaga liberar, o app avisa.');
}
function infoResposta(r){
 switch(r.acao){
  case 'precos':precosResposta(r);return true;
  case 'minhaMens':minhaMensResposta();return true;
  case 'pagar':pagarResposta();return true;
  case 'repor':reporResposta(r);return true;
  case 'funcionamento':funcionamentoResposta(r);return true;
  case 'torneio':torneioResposta(r);return true;
  case 'nivel':nivelResposta();return true;
  case 'espera':esperaResposta();return true;
  case 'aviso':{const a=pub()&&pub().aviso;responder(a?'Aviso do João: '+a:'Nenhum aviso no momento.');return true;}
  case 'regraCancel':{let L=4;try{L=LIMITE_CANCEL_H;}catch(e){}responder('Você pode cancelar pelo app até '+L+' horas antes da aula. Depois disso, fale com o João.');return true;}
  case 'oi':{const nome=String((eu()&&eu().nome)||'').split(' ')[0];responder('Oi'+(nome?', '+nome:'')+'! Pode perguntar: por exemplo, se tem horário livre amanhã ou quantos créditos você tem.');return true;}
  case 'obrigado':responder('De nada! Se precisar, é só chamar.');return true;
  case 'chuva':responder('Se a aula for cancelada por chuva, o app avisa e você não gasta crédito.');return true;
  case 'contato':responder('Fale com o João pelo WhatsApp.',[whatsJoao('')]);return true;
  case 'ajuda':responder('Posso ver horários livres, agendar, cancelar, mostrar suas aulas e créditos,'+(fn('soCreditosAluno')?'':' reposições,')+' preços e planos, sua mensalidade e vencimento, como pagar, horários da quadra, torneio, avisos e seu nível.');return true;
 }
 return false;
}
/* Pergunta que o assistente fez ("quantas aulas?"): a resposta curta completa. */
function continuarPendente(r){
 const P=st.pend;if(!P)return false;
 if(r.acao&&r.acao!=='consultar'&&!(r.acao==='precos'&&lerQtd(r.t)))return false;
 const n=lerQtdSolta(r.t),cat=catDe(r.t);
 if(P.tipo==='plano'&&(n||cat)){planoResposta(cat||P.cat,n||P.n);return true;}
 return false;
}
function executar(frase){
 if(!logadoNoApp()){responder('Entre no app com seu código para usar o assistente.');return;}
 const r=interpretar(frase);
 if(continuarPendente(r))return;
 st.pend=null;
 if(r.erroData&&!['consultar','agendar','minhas','cancelar'].includes(r.acao))r.erroData='';
 if(infoResposta(r))return;
 if(!r.acao){
  // Dúvida que o assistente não resolve vai para o João, com a pergunta já escrita
  const nome=String((eu()&&eu().nome)||'').split(' ')[0];
  responder('Essa eu não sei responder. Posso ajudar com horários, agendar, cancelar, aulas, créditos,'+(fn('soCreditosAluno')?'':' reposições,')+' preços e planos, mensalidade, pagamento e torneio. Se for outra dúvida, mande para o João.',
   [['Perguntar ao João no WhatsApp',()=>{fechar();try{w.abrirWhatsApp('5541995415712','Olá João! '+(nome?'Aqui é '+nome+'. ':'')+frase);}catch(e){}}]]);
  return;
 }
 if(r.erroData){responder(r.erroData);return;}
 if(r.acao==='creditos'){
  const E=eu(),rp=Number(E.reposValidas!=null?E.reposValidas:E.repos)||0,l=Number(E.locCred)||0;
  let c=Number(E.creditos)||0,g=Number(E.credGrupo)||0,gRot=' de grupo';
  /* um pacote só: o número do pacote primeiro (dupla nova guarda em credGrupo, 07/11) */
  const sp=typeof w.saldoPacoteAluno==='function'?w.saldoPacoteAluno(E):null;
  if(sp&&!sp.misto){c=sp.valor;g=sp.outro;gRot=sp.outroCampo==='credGrupo'?' de grupo':' particular'+(Math.abs(sp.outro)===1?'':'es');}
  responder('Você tem '+c+' crédito'+(c===1?'':'s')+(g?', '+g+gRot:'')+(rp?' e '+rp+' reposiç'+(rp===1?'ão':'ões'):'')+(l?' · '+l+'h de locação':'')+'.');return;
 }
 if(r.acao==='minhas'){
  const lista=(w.aulasAgendadasAluno()||[]).filter(a=>!r.data||a.data===r.data);
  if(!lista.length){responder(r.data?'Você não tem aula marcada em '+rotDia(r.data)+'.':'Você não tem aulas marcadas nos próximos dias.',[['Ver horários livres',()=>{fechar();try{w.goAluno('agenda',porId('nav-al-agenda'));}catch(e){}}]]);return;}
  const top=lista.slice(0,5);
  responder((r.data?EmDia(r.data)+': ':'Suas próximas aulas: ')+top.map(a=>rotDia(a.data)+' às '+a.hora+(a.tipo==='torneio'?' (torneio)':a.tipo==='locacao'?' (locação)':'')+(a.pendente?' (aguardando)':'')).join('; ')+'.');return;
 }
 if(r.acao==='cancelar'){
  const minhas=(w.aulasAgendadasAluno()||[]).filter(a=>!a.pendente&&(!r.data||a.data===r.data)&&(!r.horas.length||r.horas.includes(a.hora)));
  if(!r.data&&!r.horas.length){responder('Qual aula você quer cancelar? Diga o dia e a hora, por exemplo "cancelar terça às 9".',minhas.slice(0,4).map(a=>['Cancelar '+rotDia(a.data)+' '+a.hora,()=>cancelarEm(a)]));return;}
  if(!minhas.length){responder('Não achei aula sua '+(r.data?emDia(r.data):'')+(r.horas.length?' às '+r.horas.join(' ou '):'')+'.');return;}
  if(minhas.length===1){responder('Encontrei sua aula de '+rotDia(minhas[0].data)+' às '+minhas[0].hora+'. O app vai pedir a confirmação.',[['Cancelar esta aula',()=>cancelarEm(minhas[0])]]);return;}
  responder('Você tem '+minhas.length+' aulas nesse dia. Qual delas?',minhas.slice(0,6).map(a=>['Cancelar '+a.hora,()=>cancelarEm(a)]));return;
 }
 // consultar ou agendar
 if(!r.data){
  if(r.horas.length===1){
   const prox=[];for(let i=0;i<7&&prox.length<4;i++){const dk=somarDia(hojeK(),i);if(livreParaAula(dk,r.horas[0]))prox.push(dk);}
   if(!prox.length){responder('Não achei '+r.horas[0]+' livre nos próximos 7 dias.');return;}
   responder(r.horas[0]+' está livre em: '+prox.map(rotDia).join('; ')+'.',prox.map(dk=>[(r.acao==='agendar'?'Agendar ':'')+rotDia(dk),()=>agendarEm(dk,r.horas[0])]));return;
  }
  responder('Para qual dia? Diga, por exemplo, "amanhã", "quinta" ou "dia 25".');return;
 }
 const hs=gradeHoras();
 if(!r.horas.length){
  const livres=livresDoDia(r.data);
  if(!livres.length){responder('Não há horário livre para aula em '+rotDia(r.data)+'.');return;}
  responder('Horários livres '+emDia(r.data)+': '+livres.join(', ')+'. Toque em um para agendar.',botoesHoras(r.data,livres,'agendar'));return;
 }
 if(r.horas.length>1){responder('De manhã ou à noite?',r.horas.map(h=>[(r.acao==='agendar'?'Agendar ':'')+h,()=>r.acao==='agendar'?agendarEm(r.data,h):executar(rotDia(r.data)+' as '+h+' livre')]));return;}
 const h=r.horas[0];
 if(!hs.includes(h)){responder('Não há aula às '+h+'. Os horários vão das '+(hs[0]||'')+' às '+(hs[hs.length-1]||'')+'.');return;}
 if(w.horasAte(r.data,h)<=0){responder('Esse horário já passou.');return;}
 const s=estado(r.data,h);
 if(s.st==='meu'){responder('Você já tem '+String(s.label||'aula').toLowerCase()+' em '+rotDia(r.data)+' às '+h+'.');return;}
 if(s.st==='pend'){responder('Seu pedido para '+rotDia(r.data)+' às '+h+' está aguardando o João.');return;}
 if(s.st==='livre'||s.st==='loc'){
  const txt=(s.st==='loc'?'Esse horário é só para locação ou torneio: ':'Está livre: ')+rotDia(r.data)+' às '+h+'.';
  if(r.acao==='agendar'){responder(txt+' Abrindo o agendamento…');setTimeout(()=>agendarEm(r.data,h),350);return;}
  responder(txt,[['Agendar '+h,()=>agendarEm(r.data,h)]]);return;
 }
 const livres=livresDoDia(r.data).slice(0,6);
 const b=livres.map(x=>['Agendar '+x,()=>agendarEm(r.data,x)]);
 if(s.esperavel)b.unshift(['Avisar se liberar',()=>pedirEspera(r.data,h)]);
 responder((s.st==='fechado'?'A quadra está fechada':s.st==='chuva'?'Cancelado por chuva':'Ocupado')+' em '+rotDia(r.data)+' às '+h+'.'+(livres.length?' Livres nesse dia: '+livres.join(', ')+'.':' Não há outro horário livre nesse dia.'),b);
}

/* ---- fala ---- */
/* ===== Fala natural (16/12, pedido do João) =====
   Bloco igual, letra por letra, em app-gestao/lib/acoes-voz.js e
   app-aluno/lib/voz-aluno.js (ferramentas/testar-fala-natural.cjs confere).
   A tela não muda: só o que é falado. Horas, datas, dinheiro e símbolos
   viram fala de gente ("às 8 e meia", "21 de outubro", "170 reais"),
   texto comprido vai em frases curtas e a voz é a melhor do aparelho, ou a
   escolhida em "Voz deste celular" (guardada só no aparelho). Vozes da
   internet continuam fora: a resposta tem nome de aluno e valores, e o texto
   não sai do celular. As vozes antigas e robóticas do iPhone (Eddy, Reed,
   Rocko, Grandpa…) só entram se forem as únicas ou se forem escolhidas. */
const FN_MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const FN_MES_ABREV={jan:0,fev:1,mar:2,abr:3,mai:4,jun:5,jul:6,ago:7,set:8,out:9,nov:10,dez:11};
const FN_DIAS={dom:'domingo',seg:'segunda',ter:'terça',qua:'quarta',qui:'quinta',sex:'sexta',sab:'sábado','sáb':'sábado'};
const FN_CHAVE_VOZ='jv-fala-voz';
function fnChave(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[._()\-]+/g,' ').replace(/\s+/g,' ').trim();}
/* "8:00" → "8 horas", "8:30" → "8 e meia", "19:15" → "19 e 15". */
function fnHora(h,m){
 h=Number(h);m=Number(m);
 if(!m)return h===0?'meia-noite':h===1?'1 hora':h+' horas';
 return (h===0?'meia-noite':h)+' e '+(m===30?'meia':m);
}
function fnLista(itens){return itens.length<2?itens.join(''):itens.slice(0,-1).join(', ')+' e '+itens[itens.length-1];}
function fnReais(inteiro,cent){
 const r=Number(String(inteiro).replace(/\./g,'')),c=Number(cent||0);
 const reais=r===1?'1 real':r+' reais',centavos=c===1?'1 centavo':c+' centavos';
 return r&&c?reais+' e '+centavos:c?centavos:reais;
}
function textoFalado(texto){
 let t=' '+String(texto||'')+' ';
 t=t.replace(/[“”"«»]/g,'').replace(/\s*→\s*/g,' para ').replace(/\s+[–—]\s+/g,', ').replace(/\s*·\s*/g,', ');
 t=t.replace(/\b(\d{1,2})\s?[–—]\s?(\d{1,2})\b/g,'$1 a $2');
 // dinheiro: "R$ 1.260,50" → "1260 reais e 50 centavos" (o ponto final da frase fica fora)
 t=t.replace(/R\$\s?(?:•+|\*+)/g,'valor oculto');
 t=t.replace(/R\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/g,(m,a,b)=>fnReais(a,b&&b.length===1?b+'0':b));
 // datas: "qua 21/10" → "quarta, 21 de outubro"; "5/10/2026" → "5 de outubro de 2026"; "25 OUT 2026".
 // Sem ano, só dd/mm com dois dígitos: contador como "2/4" não vira data.
 t=t.replace(/\b(dom|seg|ter|qua|qui|sex|s[áa]b)\.?,?\s+(\d{1,2}\/\d{1,2})/gi,(m,d,data)=>(FN_DIAS[d.toLowerCase()]||d)+', '+data);
 t=t.replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b|\b(\d{2})\/(\d{2})\b/g,(m,d1,m1,a,d2,m2)=>{
  let d=d1||d2,mes=m1||m2;
  d=Number(d);mes=Number(mes);if(d<1||d>31||mes<1||mes>12)return m;
  return d+' de '+FN_MESES[mes-1]+(a?' de '+a:'');
 });
 t=t.replace(/\b(\d{1,2}) (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\b\.?(?: (\d{4}))?/gi,(m,d,mes,a)=>Number(d)+' de '+FN_MESES[FN_MES_ABREV[mes.toLowerCase()]]+(a?' de '+a:''));
 // várias horas cheias seguidas: "07:00, 08:00 e 09:00" → "7, 8 e 9 horas"
 t=t.replace(/\b\d{1,2}:00(?:(?:,| e) \d{1,2}:00)+\b/g,m=>fnLista(m.split(/,| e /).map(x=>String(Number(x.trim().slice(0,-3)))))+' horas');
 t=t.replace(/\b(\d{1,2}):(\d{2})\b/g,(m,h,mm)=>fnHora(h,mm));
 t=t.replace(/\b(\d{1,2})h(\d{2})\b/g,(m,h,mm)=>fnHora(h,mm));
 t=t.replace(/\b(\d{1,2}) ?h\b/g,(m,h)=>fnHora(h,0));
 t=t.replace(/\b(\d+)x\b/g,'$1 vezes').replace(/\b[nN]º\s?/g,'número ');
 t=t.replace(/(\D)\/(m[eê]s|semana|aula|pessoa|hora|dia)\b/g,'$1 por $2');
 t=t.replace(/\s*\(([^()]*)\)/g,', $1,').replace(/;\s*/g,'. ');
 // símbolos e emojis não são falados
 t=t.replace(/[←-⇿⌀-⏿①-⓿■-➿⬀-⯿️‍]|[\uD83C-\uD83E][\uDC00-\uDFFF]/g,'');
 t=t.replace(/\s+/g,' ').replace(/\s+([,.;:!?])/g,'$1').replace(/,(?:\s*,)+/g,',').replace(/,\s*([.!?:])/g,'$1').replace(/^[\s,.]+/,'');
 return t.trim();
}
/* Texto comprido em frases de até ~200 letras: no celular a fala longa às
   vezes para no meio, e a pausa entre frases soa mais natural. */
function pedacosDaFala(texto){
 const t=String(texto||'').trim();if(!t)return [];
 if(t.length<=200)return [t];
 const frases=t.match(/[^.!?]+(?:[.!?]+|$)/g)||[t],out=[];
 let atual='';
 const por=s=>{s=s.trim();if(!s)return;if(atual&&(atual+' '+s).length>200){out.push(atual);atual=s;}else atual=atual?atual+' '+s:s;};
 frases.forEach(f=>{
  if(f.trim().length<=260){por(f);return;}
  f.split(/,\s+/).forEach((parte,i,arr)=>por(parte+(i<arr.length-1?',':'')));
 });
 if(atual)out.push(atual);
 return out;
}
const FN_ROBOTICA=/\b(?:eloquence|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|espeak|robo\w*)\b/;
const FN_PREMIUM=/\b(?:premium|neural|natural)\b/;
const FN_APRIMORADA=/\b(?:enhanced|aprimorad[ao]|melhorad[ao]|high quality|hq)\b/;
const FN_MASC=/\b(?:antonio|daniel|felipe|fabio|humberto|donato|julio|valerio|nicolau|thiago|ptd|male|masculin[oa])\b/;
function vozDoAparelho(v){
 const idioma=String(v&&v.lang||'').toLowerCase().replace(/_/g,'-');
 const chave=fnChave(String(v&&v.name||'')+' '+String(v&&v.voiceURI||''));
 return /^pt(?:-|$)/.test(idioma)&&v.localService!==false&&!/\bonline\b/.test(chave)&&!/\bnetwork\b/.test(chave);
}
function pontosDaVoz(v){
 const idioma=String(v.lang||'').toLowerCase().replace(/_/g,'-');
 const chave=fnChave(String(v.name||'')+' '+String(v.voiceURI||''));
 return (idioma==='pt-br'?100:0)+(v.localService===true?20:0)+(FN_PREMIUM.test(chave)?16:FN_APRIMORADA.test(chave)?12:0)
  -(FN_ROBOTICA.test(chave)?40:0)+(FN_MASC.test(chave)?2:0)+(v.default?1:0);
}
function vozesDoAparelho(){
 let vs=[];try{vs=w.speechSynthesis.getVoices()||[];}catch(e){}
 return vs.filter(vozDoAparelho).sort((a,b)=>pontosDaVoz(b)-pontosDaVoz(a));
}
function idDaVoz(v){return String(v&&(v.voiceURI||v.name)||'');}
function vozGuardada(){try{return localStorage.getItem(FN_CHAVE_VOZ)||'';}catch(e){return '';}}
function guardarVoz(id){try{if(id)localStorage.setItem(FN_CHAVE_VOZ,id);else localStorage.removeItem(FN_CHAVE_VOZ);}catch(e){}}
function escolherVoz(){
 const vs=vozesDoAparelho(),guardada=vozGuardada();
 const escolhida=guardada&&vs.find(v=>idDaVoz(v)===guardada);
 return {voz:escolhida||vs[0]||null};
}
function ajustarVoz(u){
 const {voz}=escolherVoz();
 u.lang=voz?(voz.lang||'pt-BR').replace(/_/g,'-'):'pt-BR';
 if(voz)try{u.voice=voz;}catch(e){u.lang='pt-BR';}
 u.pitch=1;
 u.rate=0.94;
 return u;
}
/* Nome da voz como a pessoa entende: "Luciana · aprimorada", "Reed · robótica". */
function rotuloVoz(v){
 const chave=fnChave(String(v.name||'')+' '+String(v.voiceURI||''));
 const nome=String(v.name||'Voz').replace(/\s*\(.*$/,'').replace(/^(?:Microsoft|Google|Apple)\s+/i,'').trim()||'Voz';
 const tipo=FN_ROBOTICA.test(chave)?'robótica':FN_PREMIUM.test(chave)?'natural':FN_APRIMORADA.test(chave)?'aprimorada':'padrão';
 return nome+' · '+tipo+(/^pt-pt/i.test(String(v.lang||'').replace(/_/g,'-'))?' · de Portugal':'');
}
/* Preenche o seletor "Voz deste celular" (opção 1 = automática). */
function preencherVozes(sel){
 if(!sel)return;
 const vs=vozesDoAparelho(),guardada=vozGuardada(),vistos=new Set();
 sel.replaceChildren();
 const auto=document.createElement('option');auto.value='';auto.textContent=vs.length?'Automática':'Voz padrão do celular';sel.append(auto);
 vs.forEach(v=>{const id=idDaVoz(v);if(!id||vistos.has(id))return;vistos.add(id);const o=document.createElement('option');o.value=id;o.textContent=rotuloVoz(v);sel.append(o);});
 sel.value=guardada&&vistos.has(guardada)?guardada:'';
}
/* Toca uma frase de exemplo com a voz escolhida, mesmo com a leitura desligada. */
function falarAmostra(texto){
 if(!w.speechSynthesis||!w.SpeechSynthesisUtterance)return false;
 try{w.speechSynthesis.cancel();}catch(e){}
 try{pedacosDaFala(textoFalado(texto)).forEach(p=>w.speechSynthesis.speak(ajustarVoz(new w.SpeechSynthesisUtterance(p))));return true;}catch(e){return false;}
}
/* ===== fim da Fala natural ===== */
/* ===== Voz do João (17/12, pedido do João: "deixar na minha voz") =====
   Com VOZ_PROFESSOR_URL preenchido no index (servidor em servidor-voz/,
   passo a passo em ferramentas/VOZ-DO-JOAO.md), as respostas saem na voz do
   João, feita pela ElevenLabs a partir da gravação dele. Só para aparelho
   aprovado: o servidor confere o login no Firebase. O texto da resposta vai
   ao servidor para virar áudio; quem escolhe uma voz do celular em "Voz deste
   celular" não envia nada. Qualquer falha (sem internet, servidor fora, sem
   crédito, mais de 5 s de espera) volta na hora para a voz do celular. */
const VJ_ESPERA=5000,VJ_MAX=600,VJ_SEMPRE=Number.MAX_SAFE_INTEGER;
const VJ_SILENCIO='data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
const NOTA_CELULAR='Só vozes instaladas no celular: o texto não sai do aparelho. No iPhone, dá para baixar uma voz melhor em Ajustes › Acessibilidade › Conteúdo Falado › Vozes.';
const NOTA_JOAO='Na voz do João, a resposta vai pela internet para virar áudio. Para não enviar nada, escolha uma voz do celular.';
const vj={fora:0,motivo:'',audio:null,cache:new Map(),pedido:0,destravado:false};
function urlVozJoao(){let u='';try{u=String(w.VOZ_PROFESSOR_URL||'');}catch(e){}u=u.trim().replace(/\/+$/,'');return /^https:\/\/[a-z0-9.-]+$/i.test(u)?u:'';}
function vozJoaoLigada(){return !!urlVozJoao()&&Date.now()>=vj.fora;}
/* Voz do João = primeira opção do seletor; uma voz do celular escolhida (e
   instalada neste aparelho) fica com a do celular. */
function vozDoCelularEscolhida(){const g=vozGuardada();return !!g&&vozesDoAparelho().some(v=>idDaVoz(v)===g);}
function querVozJoao(){return vozJoaoLigada()&&!vozDoCelularEscolhida();}
function audioJoao(){if(!vj.audio){try{vj.audio=new Audio();vj.audio.preload='auto';vj.audio.setAttribute('playsinline','');}catch(e){vj.audio=null;}}return vj.audio;}
/* iPhone: o som só toca se o app "tocar algo" durante um toque da pessoa.
   No primeiro toque no assistente, um silêncio curtinho libera o tocador. */
function destravarAudio(){
 if(!urlVozJoao()||vj.destravado)return;
 const a=audioJoao();if(!a)return;
 try{a.src=VJ_SILENCIO;vj.destravado=true;const p=a.play();if(p&&p.catch)p.catch(e=>{if(e&&e.name==='NotAllowedError')vj.destravado=false;});}catch(e){vj.destravado=false;}
}
function audioJoaoTocando(){const a=vj.audio;return !!(a&&!a.paused&&!a.ended&&a.src!==VJ_SILENCIO);}
function pararAudioJoao(){if(audioJoaoTocando())try{vj.audio.pause();}catch(e){}}
/* Falha que não passa sozinha (servidor desligado, sem crédito, aparelho não
   aprovado, limite do dia): voz do celular até abrir o app de novo. Falha de
   rede ou demora: tenta de novo em 2 minutos. */
function marcarFalhaJoao(e){
 const m=String((e&&e.message)||'');vj.motivo=m;
 vj.fora=/^(desligada|sem-credito|chave-recusada|nao-aprovado|login|limite-aluno|limite-dia|origem|texto|caminho)$/.test(m)?VJ_SEMPRE:Date.now()+2*60000;
 const sel=porId('va-voz');if(sel)pintarVozes(sel);
}
async function audioDaFrase(txt){
 if(vj.cache.has(txt))return vj.cache.get(txt);
 const fb=w.firebase,u=fb&&fb.auth&&fb.auth().currentUser;
 if(!u)throw new Error('login');
 const tok=await u.getIdToken();
 const r=await fetch(urlVozJoao()+'/falar',{method:'POST',headers:{'Authorization':'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify({texto:txt}),credentials:'omit',cache:'no-store'});
 if(!r.ok){let m='';try{m=(await r.json()).erro||'';}catch(x){}throw new Error(m||('http-'+r.status));}
 const b=await r.blob();if(!b.size)throw new Error('vazio');
 const url=URL.createObjectURL(b);
 vj.cache.set(txt,url);
 if(vj.cache.size>30){const [k,v]=vj.cache.entries().next().value;vj.cache.delete(k);try{URL.revokeObjectURL(v);}catch(e){}}
 return url;
}
/* forcar = amostra do seletor: toca mesmo com a leitura desligada. */
function falarComJoao(texto,forcar){
 calarFala();
 const n=++vj.pedido,txt=textoFalado(texto);
 if(!txt)return;
 if(txt.length>VJ_MAX||navigator.onLine===false){falarNoCelular(texto,forcar);return;}
 let acabou=false;
 const desistir=()=>{if(acabou||n!==vj.pedido)return;acabou=true;falarNoCelular(texto,forcar);};
 const relogio=setTimeout(()=>{if(acabou)return;vj.fora=Date.now()+2*60000;vj.motivo='demora';desistir();},VJ_ESPERA);
 audioDaFrase(txt).then(url=>{
  clearTimeout(relogio);
  if(acabou||n!==vj.pedido)return;acabou=true;
  const tocar=()=>{
   filaFala=null;
   if(n!==vj.pedido||st.rec||(!forcar&&(!st.aberto||!st.ouvir)))return;
   const a=audioJoao();if(!a){falarNoCelular(texto,forcar);return;}
   try{a.pause();}catch(e){}
   a.src=url;
   let p;try{p=a.play();}catch(e){p=Promise.reject(e);}
   if(p&&p.catch)p.catch(e=>{
    if(n!==vj.pedido||(e&&e.name==='AbortError'))return;
    vj.destravado=false;vj.fora=Date.now()+2*60000;vj.motivo='tocar';   // o celular não deixou tocar: volta à voz dele
    falarNoCelular(texto,forcar);
   });
  };
  const espera=Math.max(0,(st.fimRec||0)+600-Date.now());   // microfone acabou de soltar o som
  if(espera>0)filaFala=setTimeout(tocar,espera);else tocar();
 },e=>{clearTimeout(relogio);if(acabou||n!==vj.pedido)return;marcarFalhaJoao(e);desistir();});
}
/* Seletor: com a voz do João ligada, a primeira opção é ela. */
function pintarVozes(sel){
 if(!sel)return;
 preencherVozes(sel);
 const joao=vozJoaoLigada();
 if(joao&&sel.options[0])sel.options[0].textContent='Voz do João';
 if(joao&&!vozDoCelularEscolhida())sel.value='';
 const nota=porId('va-voz-nota');if(nota)nota.textContent=joao?NOTA_JOAO:NOTA_CELULAR;
}
/* ===== fim da Voz do João ===== */
/* O iPhone trava se a fala e o microfone disputam o som ao mesmo tempo:
   não fala enquanto o microfone está ligado, espera o microfone soltar antes
   de responder e espera a fala parar antes de ligar o microfone. */
let filaFala=null;
function falandoCelular(){try{return !!(w.speechSynthesis&&(w.speechSynthesis.speaking||w.speechSynthesis.pending));}catch(e){return false;}}
function falando(){return falandoCelular()||audioJoaoTocando();}
function calarFala(){clearTimeout(filaFala);filaFala=null;vj.pedido++;pararAudioJoao();try{if(w.speechSynthesis&&falandoCelular())w.speechSynthesis.cancel();}catch(e){}}
function falarResposta(texto){
 if(!st.ouvir||!st.aberto)return;
 if(querVozJoao()){falarComJoao(texto,false);return;}
 falarNoCelular(texto,false);
}
function falarNoCelular(texto,forcar){
 if(forcar){calarFala();falarAmostra(texto);return;}
 if(!st.ouvir||!st.aberto||!w.speechSynthesis||!w.SpeechSynthesisUtterance)return;
 const partes=pedacosDaFala(textoFalado(texto));   // fala de gente, em frases curtas
 const dizer=()=>{
  filaFala=null;if(!st.aberto||!st.ouvir||st.rec)return;
  try{partes.forEach(p=>w.speechSynthesis.speak(ajustarVoz(new w.SpeechSynthesisUtterance(p))));}catch(e){}
 };
 const jaFalava=falando();calarFala();
 const espera=Math.max(jaFalava?250:0,(st.fimRec||0)+600-Date.now());   // microfone acabou de soltar o som
 if(espera>0)filaFala=setTimeout(dizer,espera);else dizer();
}
const AMOSTRA_ALUNO='Olá! É com esta voz que vou te responder. Por exemplo: sua aula de amanhã é às 08:30.';
function ouvirAmostra(){if(st.rec)return;calarFala();if(querVozJoao())falarComJoao(AMOSTRA_ALUNO,true);else falarAmostra(AMOSTRA_ALUNO);}
function status(t){const s=porId('va-status');if(s)s.textContent=t;}
/* Escuta com saída garantida: para sozinha 2,5 s depois da última palavra,
   no máximo em 12 s, e se o celular não avisar que parou, o app solta o
   microfone por conta própria (antes o botão podia ficar preso em "Ouvindo"). */
/* iPhone fora do modo app (aberto no navegador, ou pelo ícone antigo do
   Netlify, que agora leva ao endereço oficial): o reconhecimento de fala do
   próprio app trava ali. Nesses casos, e se ele já falhou neste aparelho, o
   botão usa o microfone do teclado, que funciona sempre. */
function ehIOS(){const u=navigator.userAgent||'';return /iPad|iPhone|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);}
function comoApp(){try{return navigator.standalone===true||w.matchMedia('(display-mode: standalone)').matches;}catch(e){return false;}}
const CHAVE_FALHOU='jv-va-rec-falhou';
function reconhecimento(){
 const C=w.SpeechRecognition||w.webkitSpeechRecognition;if(!C)return null;
 if(ehIOS()&&!comoApp())return null;
 try{if(localStorage.getItem(CHAVE_FALHOU)==='1')return null;}catch(e){}
 return C;
}
function ditarPeloTeclado(msg){
 status(msg||'Toque no microfone do teclado 🎤, fale e depois toque em Enviar.');
 const t=porId('va-texto');try{t.focus();}catch(e){}
}
function ouvir(){
 const C=reconhecimento();
 if(!C){ditarPeloTeclado();return;}
 if(st.rec){pararEscuta(st.rec);return;}
 if(st.ligando)return;
 try{const t=porId('va-texto');if(document.activeElement===t)t.blur();}catch(e){}   // teclado fechado: sem disputa com o ditado
 const jaFalava=falando();calarFala();
 st.ligando=true;status('Preparando o microfone…');
 setTimeout(()=>{st.ligando=false;if(st.aberto)ligarEscuta(C);},jaFalava?350:0);
}
function ligarEscuta(C){
 let r;try{r=new C();}catch(e){status('Não consegui ligar o microfone. Escreva sua pergunta.');return;}
 st.rec=r;r.lang='pt-BR';r.interimResults=true;r.continuous=false;
 let final='',ultimo=-1,acabou=false,silencio=null,limite=null,socorro=null;
 const terminar=(motivo)=>{
  if(acabou)return;acabou=true;clearTimeout(silencio);clearTimeout(limite);clearTimeout(socorro);
  if(st.rec===r)st.rec=null;st.fimRec=Date.now();marcarOuvindo();
  if(!st.aberto)return;
  if(motivo)status(motivo);
  else if(final.trim()||(porId('va-texto').value||'').trim())enviar();
  else status('Não ouvi. Toque no microfone e fale de novo, ou escreva.');
 };
 r._terminar=terminar;
 const esperarSilencio=()=>{clearTimeout(silencio);silencio=setTimeout(()=>pararEscuta(r),2500);};
 r.onresult=e=>{
  if(acabou||st.rec!==r)return;
  comecou=true;
  let parcial='';
  for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal){if(i>ultimo){final+=(final?' ':'')+t.trim();ultimo=i;}}else parcial+=t;}
  porId('va-texto').value=(final+' '+parcial).trim().slice(0,300);
  status('Ouvindo… toque no botão para parar.');esperarSilencio();
 };
 r.onerror=e=>{if(acabou)return;const nega=e&&(e.error==='not-allowed'||e.error==='service-not-allowed');
  terminar(nega?'Sem permissão para o microfone. Escreva ou use o ditado do teclado.':(e&&e.error==='no-speech'?'Não ouvi. Toque no microfone e fale de novo, ou escreva.':'Não consegui ouvir. Tente de novo ou escreva.'));};
 r.onend=()=>terminar('');
 limite=setTimeout(()=>pararEscuta(r),12000);
 // o microfone tem 3 s para dar sinal de vida; se não der, o app desiste e passa ao teclado
 let comecou=false;r.onstart=r.onaudiostart=()=>{if(!comecou){comecou=true;esperarSilencio();}};
 const vida=setTimeout(()=>{if(comecou||acabou)return;
  try{localStorage.setItem(CHAVE_FALHOU,'1');}catch(e){}
  try{r.abort();}catch(e){}
  terminar('O microfone do app não respondeu neste celular. Use o microfone do teclado 🎤 e toque em Enviar.');
  try{porId('va-texto').focus();}catch(e){}
 },3000);
 const terminar0=terminar;r._terminar=m=>{clearTimeout(vida);terminar0(m);};
 try{r.start();status('Ouvindo… pode falar.');}
 catch(e){terminar('Não consegui ligar o microfone. Escreva sua pergunta.');return;}
 marcarOuvindo();
}
function pararEscuta(r){
 if(!r)return;
 try{r.stop();}catch(e){}
 // se o celular não confirmar que parou, solta o microfone mesmo assim
 setTimeout(()=>{if(r._terminar&&st.rec===r){try{r.abort();}catch(e){}r._terminar('');}},1500);
}
function marcarOuvindo(){const b=porId('va-falar');if(b){b.classList.toggle('ouvindo',!!st.rec);b.setAttribute('aria-pressed',String(!!st.rec));b.querySelector('span').textContent=st.rec?'Ouvindo… toque para parar':(reconhecimento()?'Toque e fale':'Falar pelo teclado');}}
function enviar(){
 const t=(porId('va-texto').value||'').trim();if(!t)return;
 porId('va-texto').value='';mostrarPergunta(t);status('');
 try{executar(t);}catch(e){responder('Algo deu errado aqui. Tente pelo calendário da Agenda.');}
}

/* ---- tela ---- */
function abrir(){
 if(st.aberto)return;st.aberto=true;st.pend=null;
 const p=porId('va-painel');p.hidden=false;document.body.classList.add('va-aberto');
 porId('va-conversa').replaceChildren();porId('va-texto').value='';
 const nome=String((eu()&&eu().nome)||'').split(' ')[0];
 const h=new Date().getHours(),saud=h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
 responder(saud+(nome?', '+nome:'')+'! Como posso te ajudar? Caso tenha alguma dúvida, é só me perguntar.');
 porId('va-ouvir').checked=st.ouvir;pintarVozes(porId('va-voz'));atualizar();
 marcarOuvindo();
 status(reconhecimento()?'Toque em “Toque e fale” ou escreva.':'Escreva, ou toque no campo e use o microfone do teclado 🎤.');
}
function fechar(){
 if(!st.aberto)return;st.aberto=false;
 const r=st.rec;st.rec=null;st.ligando=false;if(r){try{r.abort();}catch(e){}if(r._terminar)r._terminar('');}
 calarFala();
 porId('va-painel').hidden=true;document.body.classList.remove('va-aberto');marcarOuvindo();atualizar();
}
function atualizar(){
 const bt=porId('va-atalho');if(!bt)return;
 const app=porId('app'),logado=!!(app&&app.style.display!=='none'&&getComputedStyle(app).display!=='none'&&logadoNoApp());
 const outra=document.querySelector('.overlay.on');
 const esconder=!logado||st.aberto||!!outra;
 if(bt.hidden!==esconder)bt.hidden=esconder;
 if(st.aberto&&!logado)fechar();
}
/* Botão de voz arrastável (21/10, pedido do João): tocar abre; arrastar com
   o dedo (mais de 8 px) leva o botão para outro lugar, para tirar da frente
   de algum botão que está atrás. A posição fica guardada no aparelho e
   nunca sai da tela (vale também ao girar o celular). */
function arrastavel(bt,chave){
 let ini=null,arrastando=false,soltouArrastando=false;
 const limitar=(x,y)=>{const m=8,w=bt.offsetWidth||54,h=bt.offsetHeight||54,topo=48;   // abaixo da barra de status do celular
  return [Math.min(Math.max(m,x),innerWidth-w-m),Math.min(Math.max(topo,y),innerHeight-h-m)];};
 const colocar=(x,y)=>{[x,y]=limitar(x,y);bt.style.left=x+'px';bt.style.top=y+'px';bt.style.right='auto';bt.style.bottom='auto';return [x,y];};
 const lida=()=>{try{const p=JSON.parse(localStorage.getItem(chave)||'null');return p&&isFinite(p.x)&&isFinite(p.y)?p:null;}catch(e){return null;}};
 const aplicar=()=>{const p=lida();if(p&&bt.offsetWidth)colocar(p.x*innerWidth,p.y*innerHeight);};
 bt.style.touchAction='none';
 bt.addEventListener('pointerdown',e=>{if(e.button>0)return;const r=bt.getBoundingClientRect();ini={x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,id:e.pointerId};arrastando=false;try{bt.setPointerCapture(e.pointerId);}catch(x){}});
 bt.addEventListener('pointermove',e=>{
  if(!ini||e.pointerId!==ini.id)return;
  if(!arrastando&&Math.hypot(e.clientX-ini.x,e.clientY-ini.y)<8)return;
  if(!arrastando){arrastando=true;bt.classList.add('arrastando');}
  e.preventDefault();colocar(e.clientX-ini.dx,e.clientY-ini.dy);
 });
 const soltar=e=>{
  if(!ini||(e&&e.pointerId!==ini.id))return;
  if(arrastando){const r=bt.getBoundingClientRect();try{localStorage.setItem(chave,JSON.stringify({x:r.left/innerWidth,y:r.top/innerHeight}));}catch(x){}soltouArrastando=true;setTimeout(()=>{soltouArrastando=false;},350);}
  bt.classList.remove('arrastando');ini=null;arrastando=false;
 };
 bt.addEventListener('pointerup',soltar);bt.addEventListener('pointercancel',soltar);
 // o toque que termina um arraste não abre o assistente
 bt.addEventListener('click',e=>{if(soltouArrastando){soltouArrastando=false;e.stopImmediatePropagation();e.preventDefault();}},true);
 addEventListener('resize',aplicar);
 new MutationObserver(()=>{if(!bt.hidden)aplicar();}).observe(bt,{attributes:true,attributeFilter:['hidden']});
 aplicar();
 return {acabouDeArrastar:()=>soltouArrastando};
}
function iniciarVoz(){
 try{if(w.speechSynthesis){w.speechSynthesis.getVoices();}}catch(e){}
 if(!porId('va-painel'))return;
 const arr=arrastavel(porId('va-atalho'),'jv-va-posicao');porId('va-atalho').onclick=()=>{if(!arr.acabouDeArrastar()){destravarAudio();abrir();}};porId('va-fechar').onclick=fechar;porId('va-falar').onclick=ouvir;porId('va-enviar').onclick=enviar;
 porId('va-texto').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();enviar();}});
 const selVoz=porId('va-voz');if(selVoz){pintarVozes(selVoz);selVoz.addEventListener('change',()=>{guardarVoz(selVoz.value);ouvirAmostra();});porId('va-voz-ouvir').onclick=ouvirAmostra;try{w.speechSynthesis.addEventListener('voiceschanged',()=>pintarVozes(selVoz));}catch(e){}}
 porId('va-painel').addEventListener('click',destravarAudio,true);porId('va-texto').addEventListener('keydown',destravarAudio,true);
 porId('va-ouvir').addEventListener('change',()=>{st.ouvir=porId('va-ouvir').checked;try{localStorage.setItem('jv-va-ouvir',st.ouvir?'1':'0');}catch(e){}if(!st.ouvir)calarFala();});
 porId('va-painel').addEventListener('click',e=>{if(e.target===porId('va-painel'))fechar();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&st.aberto)fechar();});
 document.querySelectorAll('.va-ex').forEach(b=>b.addEventListener('click',()=>{porId('va-texto').value=b.textContent.replace(/[“”"]/g,'');enviar();}));
 /* Só olha o que decide o botão: entrar/sair (#app, #login) e as janelas
   (.overlay). Antes olhava a página inteira a cada mudança de estilo. */
 let ag=false;const ver=()=>{if(ag)return;ag=true;requestAnimationFrame(()=>{ag=false;atualizar();});};
 const mo=new MutationObserver(ver);
 ['app','login'].forEach(id=>{const el=porId(id);if(el)mo.observe(el,{attributes:true,attributeFilter:['style','class']});});
 document.querySelectorAll('.overlay').forEach(el=>mo.observe(el,{attributes:true,attributeFilter:['class']}));
 new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1&&n.classList&&n.classList.contains('overlay'))))document.querySelectorAll('.overlay').forEach(el=>mo.observe(el,{attributes:true,attributeFilter:['class']}));ver();}).observe(document.body,{childList:true});
 document.addEventListener('click',ver,true);
 atualizar();
}
w.JVVozAluno={abrir,fechar,interpretar,executar,enviar,escolherVoz};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciarVoz,{once:true});else iniciarVoz();
})();
