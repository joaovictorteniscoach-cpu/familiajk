/* O app da gestao inteiro. Morava dentro do index.html; saiu para ca porque
   7.700 linhas num arquivo com o HTML junto travavam qualquer edicao — e
   porque assim o aparelho baixa o codigo uma vez e so rebaixa quando ele
   muda de verdade. A ORDEM importa: este arquivo e carregado no mesmo
   ponto onde o bloco estava, depois do HTML das telas e antes do bloco do
   historico. */
/* ================= ESTADO & PERSISTÊNCIA ================= */
const PUBKEY='jvtenis-app-aluno';                  // legado: só durante a migração P0
const SECUREPUBKEY='jvtenis-app-publico';          // publicação sem dados pessoais
const VINC_KEY='aluno_vinculos';                   // uid aprovado -> aluno
const VINC_REQ_KEY='fila_vinculos';                // pedidos de novo aparelho
const PRIV_KEY='alunos_privados';                  // bloco privado por uid
const BOOKKEY='jvtenis-agendamentos';
/* Carimbo desta cópia. O app existe em dois endereços (GitHub Pages e Netlify)
   que são publicados em momentos diferentes — o Netlify, hoje, na mão. Sem
   carimbo não há como saber que se está usando uma cópia velha, e uma cópia
   velha grava no MESMO banco que a nova.
   Formato AAAA-MM-DD-N, que compara direto como texto.
   É o carimbo da PUBLICAÇÃO, não deste arquivo: os dois apps comparam com o
   mesmo valor na nuvem, então têm de andar iguais mesmo que só um mude.
   Ao publicar, suba os dois — ferramentas/checar-versao.py exige. */
const VERSAO='2026-12-29-1';

const AVATAR_GESTAO_KEY='jvt-demo-avatar-gestao-v1';
function carregarAvatarGestao(){
  let data=null;try{data=localStorage.getItem(AVATAR_GESTAO_KEY);}catch(e){}
  const img=document.getElementById('avatar-gestao-img'),fb=document.getElementById('avatar-gestao-fallback');
  if(!img||!fb)return;
  if(data){img.src=data;img.style.display='block';fb.style.display='none';}
  else{img.style.display='none';fb.style.display='flex';fb.textContent='JV';}
}
function trocarAvatarGestao(inp){
  const file=inp&&inp.files&&inp.files[0];if(!file)return;
  if(!/^image\//.test(file.type||'')){if(typeof toast==='function')toast('Escolha uma foto da sua galeria.');inp.value='';return;}
  const rd=new FileReader();
  rd.onload=function(){
    const im=new Image();
    im.onload=function(){
      try{
        const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height,side=Math.min(w,h),sx=(w-side)/2,sy=(h-side)/2;
        const cv=document.createElement('canvas');cv.width=320;cv.height=320;
        cv.getContext('2d').drawImage(im,sx,sy,side,side,0,0,320,320);
        let out='';try{out=cv.toDataURL('image/webp',.78);}catch(e){out=cv.toDataURL('image/jpeg',.80);}
        if(!out||out.length>850000)out=cv.toDataURL('image/jpeg',.72);
        try{localStorage.setItem(AVATAR_GESTAO_KEY,out);carregarAvatarGestao();if(typeof toast==='function')toast('📷 Foto de perfil atualizada');}
        catch(e){if(typeof toast==='function')toast('Não foi possível salvar a foto neste aparelho.');}
      }catch(e){if(typeof toast==='function')toast('Não foi possível preparar essa imagem.');}
      inp.value='';
    };
    im.onerror=function(){if(typeof toast==='function')toast('Este formato de foto não foi reconhecido.');inp.value='';};
    im.src=rd.result;
  };
  rd.readAsDataURL(file);
}

const MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const DIAS=['dom','seg','ter','qua','qui','sex','sáb'];
/* HORAS é toda hora em que pode existir algo marcado — é por ela que as contas
   passam, para nada já marcado sumir. A GRADE (o que a agenda oferece) é só de
   horas cheias: a pedido do João (08/10/2026) as meias horas 14:30, 15:30,
   19:30 e 20:30 saíram — quase não eram usadas e partiam 14h, 15h, 19h e 20h
   em meia aula. Marcação antiga numa meia hora continua aparecendo enquanto
   existir, mas a meia hora não é mais oferecida a ninguém (slotModo = fechado). */
const HORAS=['06:00','07:00','08:00','09:00','10:00','11:00','12:00','13:00','14:00','14:30','15:00','15:30','16:00','17:00','18:00','19:00','19:30','20:00','20:30'];
const HORAS_MEIA=['14:30','15:30','19:30','20:30'];
function ehMeiaHora(h){return HORAS_MEIA.indexOf(h)>=0;}
const HORAS_GRADE=HORAS.filter(h=>!ehMeiaHora(h));
function _hm(s){const p=String(s).split(':');return (+p[0])*60+(+p[1]||0);}
/* Quanto a aula do horário vale em crédito. Com a grade só de horas cheias,
   toda aula vale 1 — inclusive 14h, 15h, 19h e 20h, que antes valiam ½ porque
   a meia hora seguinte existia na grade. Hora fora da grade (meia hora
   antiga) também é aula de 1 h. */
function creditoSlot(hora){
  const i=HORAS_GRADE.indexOf(hora);
  if(i<0||i===HORAS_GRADE.length-1)return 1;
  const dur=_hm(HORAS_GRADE[i+1])-_hm(HORAS_GRADE[i]);
  return (dur>0&&dur<60)?0.5:1;
}
/* Saldo em horas: mantém os minutos; nunca arredonda 1h40 para 1,5. */
const credExato=x=>Math.round((Number(x)||0)*1e9)/1e9;
function fmtCred(n){
  const v=Number(n)||0,m=Math.round(Math.abs(v)*60);
  if(Math.abs(v*2-Math.round(v*2))<1e-7)return String(Math.round(v*2)/2).replace('.',',');
  if(Math.abs(Math.abs(v)*60-m)<1e-5)return (v<0?'−':'')+(Math.floor(m/60)?Math.floor(m/60)+'h':'')+(m%60?String(m%60)+(m>=60?'':' min'):'');
  return String(Math.round(v*10000)/10000).replace('.',',');
}
/* Quantidade da aula no aviso do ✓: "1 aula", "½ aula", "2 aulas", "45 min de aula". */
function qtdAulaTxt(c){
  const v=Number(c)||0;
  if(v===0.5)return '½ aula';
  if(Math.abs(v*2-Math.round(v*2))<1e-7)return fmtCred(v)+(v>1?' aulas':' aula');
  return fmtCred(v)+' de aula';
}
function creditoDaEntrada(e,d){
  const k=presId(e,d),min=Number((DB.duracoesAulas||{})[k]||e.duracaoMin);
  return min>0?min/60:creditoSlot(e.hora);
}
async function editarDuracaoAula(id){
  const e=entriesFor(slotCtx.date,slotCtx.hora).find(x=>x.id===id);if(!e)return;
  const k=presId(e,slotCtx.date);
  if((DB.presencas||[]).some(p=>p.k===k)){toast('Desmarque a presença antes de mudar a duração. Depois, confirme a aula novamente.');return;}
  const loc=e.tipo==='locacao',atual=Math.round(creditoDaEntrada(e,slotCtx.date)*60);
  const valor=prompt(loc?'Duração da locação nesta data: use horas:minutos (ex.: 1:47) ou o total em minutos (107).':'Duração desta aula em minutos (somente nesta data):',loc?duracaoLocEntrada(atual):String(atual));
  if(valor===null)return;const min=loc&&!/^\d+$/.test(valor.trim())?minutosTextoLocacao(valor):Number(valor);
  if(!Number.isInteger(min)||min<1||min>480){toast(loc?'Informe de 1 a 480 minutos. Ex.: 1:47 ou 107.':'Informe de 1 a 480 minutos inteiros.');return;}
  const antes=JSON.stringify(DB);
  if(!await guardarVersoes(antes)||JSON.stringify(DB)!==antes){toast('Não foi possível guardar a versão anterior. Tente novamente.');return;}
  if(!DB.duracoesAulas)DB.duracoesAulas={};DB.duracoesAulas[k]=min;
  logAct('Duração da aula: '+dKey(slotCtx.date)+' '+e.hora+' · '+min+' minutos');
  persist();renderSlotEvs();renderAgenda();toast('Duração registrada: '+min+' min');
}
function modoPadrao(date,hora){
  const dia=date.getDay(), m=_hm(hora), H=h=>_hm(h);
  let modo;
  if(dia===0){ modo=(m>=H('07:00')&&m<H('18:00'))?'loc':'fechado'; }
  else if(dia===6){
    if(m>=H('07:00')&&m<H('12:00'))modo='aula';
    else if(m>=H('12:00')&&m<H('18:00'))modo='loc';
    else modo='fechado';
  } else {
    if(m<H('07:00'))modo='fechado';
    else if(m<H('12:00'))modo='aula';
    else if(m<H('16:00'))modo='loc';
    else if(m<H('20:00'))modo='aula';
    else modo='loc';
  }
  if(modo==='aula' && (DB.locacaoOnly||[]).indexOf(hora)>=0) modo='loc';
  return modo;
}
function slotModo(date,hora){
  const noDia=modo=>date.getDay()===0&&modo==='aula'?'loc':modo;
  if(ehMeiaHora(hora))return 'fechado';   // saiu da grade: ninguém marca nova aula aqui
  /* Para o professor quem manda é a lista que a academia liberou: hora fora
     dela é hora fechada, e aí todo caminho que já consulta slotModo concorda
     sozinho — sem espalhar uma regra nova por dez lugares.
     Enquanto ele nunca leu a lista, vale a configuração normal: melhor abrir
     demais uma vez do que deixar o professor sem conseguir trabalhar. */
  if(typeof ehDono==='function'&&!ehDono()&&DB&&DB.profLiberados){
    const doDia=DB.profLiberados[dKey(date)];
    return noDia((doDia&&doDia.indexOf(hora)>=0)?'aula':'fechado');
  }
  const od=DB.horarioData&&DB.horarioData[dKey(date)];
  if(od&&od[hora])return noDia(od[hora]);
  const c=DB.horarioCfg&&DB.horarioCfg[date.getDay()];
  if(c&&c[hora])return noDia(c[hora]);
  return noDia(modoPadrao(date,hora));
}
/* Liberar a quadra para o professor NÃO é um jeito de usar a sua hora — é
   permissão para outra pessoa usar a quadra. São eixos diferentes, e por isso
   deixou de ser a quarta opção exclusiva e virou um alternador que combina com
   qualquer uma das três.
   É o que o personal domiciliar exige: das 6h às 10h a hora é "Aula" (você está
   ocupado) E "Professor" (a quadra está livre, você não está nela). Uma opção
   exclusiva não sabe dizer as duas coisas. */
function slotProfLiberado(date,hora,evs){
  if(!ehDono())return false;
  const od=DB.horarioProfData&&DB.horarioProfData[dKey(date)];
  if(od&&od[hora]!==undefined)return !!od[hora];
  const c=DB.horarioProf&&DB.horarioProf[date.getDay()];
  if(c&&c[hora])return true;
  /* Hora em que ele está comprometido, mas fora daqui: a quadra está vazia e
     ele não está nela. Liberar sozinho é o que ele pediu — marcar o 👨‍🏫 em
     cada personal seria dizer duas vezes a mesma coisa, e um esquecimento
     deixaria a quadra parada à toa.
     Só vale quando há compromisso: hora VAZIA continua sendo dele, para
     vender, alugar ou marcar depois — ninguém abre a agenda de alguém. */
  const lista=evs||entriesFor(date,hora);
  return lista.length>0&&lista.every(foraDaQuadra);
}
/* ===== Multi-professor — recurso da versão Pro =====
   Academia grande tem vários professores. Fica DESLIGADO no app do João (um
   professor só) e é ligado no build da versão Pro, para não haver dois códigos
   diferentes para manter. */
const PRO_MULTI=true;
let filtroProf='todos';
/* Professor aqui é a CONTA de verdade — a que você cadastra na aba Professores
   e que tem app e banco próprios. Antes era só um rótulo solto guardado no seu
   banco (DB.profs), que servia para filtrar a sua agenda e nada mais; ter duas
   listas de professor com o mesmo nome era pedir para designar aula para o
   professor errado. Ficou uma só.
   DB.profsLista é a cópia dos nomes, guardada no seu banco para o seletor
   funcionar sem internet — quem manda continua sendo a nuvem. */
function profs(){
  const l=DB.profsLista||{};
  return Object.keys(l).map(uid=>({id:uid,nome:String(l[uid]||'Professor')}))
    .sort((x,y)=>x.nome.localeCompare(y.nome));
}
function profNome(id){const p=profs().find(x=>x.id===id);return p?p.nome:'';}
function profDoAluno(a){return (a&&a.profId)||'';}
/* Um item da agenda pertence ao professor do aluno. Bloqueio, compromisso e
   horário sem aluno aparecem para todo mundo. */
function itemVisivelProf(e){
  if(!PRO_MULTI||filtroProf==='todos')return true;
  if(!e.alunoId)return true;
  const a=DB.alunos.find(x=>x.id===e.alunoId);
  if(!a)return true;
  return profDoAluno(a)===filtroProf;
}
function setFiltroProf(id,btn){
  filtroProf=id;
  document.querySelectorAll('#prof-filtro button').forEach(b=>b.classList.remove('on'));
  if(btn)btn.classList.add('on');
  renderAgenda();renderAlunos();
}
function renderProfFiltro(){
  const box=document.getElementById('prof-filtro');if(!box)return;
  if(!PRO_MULTI||!profs().length){box.style.display='none';return;}
  box.style.display='';
  box.innerHTML='<button class="'+(filtroProf==='todos'?'on':'')+'" onclick="setFiltroProf(\'todos\',this)">Todos</button>'
    +profs().map(p=>'<button class="'+(filtroProf===p.id?'on':'')+'" onclick="setFiltroProf(\''+p.id+'\',this)">'+esc(p.nome)+'</button>').join('');
}
/* ===== Professores da quadra (contas separadas) =====
   Não confundir com DB.profs, que é só um rótulo para filtrar a SUA agenda.
   Aqui é outra coisa: uma conta de verdade, com banco próprio em prof/<uid>.
   O cadastro mora na nuvem, não no seu banco, porque é a regra do Firebase que
   o consulta — e porque o app do professor precisa ler o nome dele sem
   enxergar mais nada seu. */
/* O nome do professor mora no cadastro que o João fez, não no banco dele — se
   morasse no banco dele, ele poderia se renomear. Falhar aqui não é problema:
   a fita só fica sem o nome. */
async function buscarNomeProf(){
  if(ehDono()||!hasCloud()||!PROF_UID)return;
  try{
    const snap=await window.fbDB.ref('jvtenis/professores/'+PROF_UID).get();
    const v=snap.exists()?snap.val():null;
    if(v&&v.nome){DB.profNome=String(v.nome);pintarModo();}
  }catch(e){}
}
async function cadastrarProfessor(){
  if(!ehDono())return;
  const n=document.getElementById('np-nome'), u=document.getElementById('np-uid');
  const nome=(n.value||'').trim(), uid=(u.value||'').trim();
  if(!nome||!uid){toast('Preencha o nome e o UID');return;}
  if(uid===UID_DONO){toast('Esse é o seu próprio UID');return;}
  if(!/^[A-Za-z0-9]{20,40}$/.test(uid)){toast('UID estranho — copie da lista do Firebase Authentication');return;}
  if(!hasCloud()){toast('Sem conexão agora — o cadastro precisa ir para a nuvem');return;}
  if(!confirm('Cadastrar '+nome+' como professor da quadra?\n\n'
    +'Ele passa a ter um banco próprio, vazio, no espaço dele.\n'
    +'Não vê seus alunos, sua agenda nem seu caixa.'))return;
  try{
    await window.fbDB.ref('jvtenis/professores/'+uid).set({nome,desde:Date.now()});
    n.value='';u.value='';
    toast('👨‍🏫 '+nome+' cadastrado — ele já pode entrar com a conta dele');
    carregarProfsLista();
  }catch(e){
    toast('Não deu: '+String(e&&e.message||e));
  }
}
/* ===== Tela dos professores =====
   Uma tela só, no lugar de dois pedaços perdidos no Financeiro. A pergunta que
   ela responde é sempre a mesma: quem dá aula aqui, em que horas, e quanto isso
   rendeu de quadra.

   Os números vêm do banco de cada professor, lido na hora — não de uma cópia
   guardada aqui, que divergiria em silêncio. Por isso a leitura é um botão, e
   não algo que acontece a cada abertura: são leituras de verdade, e a cota do
   plano gratuito é finita. */
let PROFS_CAD=null;        // {uid:{nome,desde}} — quem está cadastrado
let PROFS_DADOS=null;      // {uid:{alunos,horas,dias,savedAt,erro}} — os números do mês
/* Duas leituras, não uma. Quem está cadastrado é barato de ler e é a
   identidade da tela: sem isso ela abre em branco e parece que o professor
   sumiu — foi exatamente o que aconteceu. Os números de cada um custam uma
   leitura do banco inteiro por professor, e esses sim ficam no botão. */
async function carregarProfsLista(){
  if(!ehDono()||!hasCloud())return;
  try{
    const snap=await window.fbDB.ref('jvtenis/professores').get();
    const v=snap.exists()?(snap.val()||{}):{};
    const out={};
    Object.keys(v).forEach(uid=>{out[uid]={nome:String((v[uid]||{}).nome||'—'),desde:Number((v[uid]||{}).desde)||0};});
    PROFS_CAD=out;
    /* Cópia dos nomes no banco: o seletor "quem dá esta aula" e o app do aluno
       precisam deles mesmo quando a internet cai na hora errada. */
    const nomes={};Object.keys(out).forEach(u=>{nomes[u]=out[u].nome;});
    if(JSON.stringify(nomes)!==JSON.stringify(DB.profsLista||{})){
      DB.profsLista=nomes;persist();renderAll();
    }
    renderProfsPag();
  }catch(e){}
}
function prepararAluguel(){
  if(!ehDono())return;
  const mi=document.getElementById('aq-mes');
  if(mi&&!mi.value){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);
    mi.value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
  const vi=document.getElementById('aq-valor');
  if(vi&&!vi.value&&DB.aluguelHora)vi.value=DB.aluguelHora;
  renderProfsLibs();
  renderProfsPag();
  carregarProfsLista();     // quem está cadastrado aparece sozinho, sempre
}
function salvarValorHora(){
  const v=Number((document.getElementById('aq-valor')||{}).value)||0;
  DB.aluguelHora=v;persist();
}
function mesEscolhidoProf(){return (document.getElementById('aq-mes')||{}).value||mesReal();}
/* Conta as horas de UMA agenda (a do professor) no mês pedido, sem tocar na
   sua. Repete o passo do entriesFor sobre a agenda recebida — a de verdade
   fica onde está. */
function horasDaAgendaNoMes(agenda,compromissos,mk){
  const [ano,mes]=String(mk).split('-').map(Number);
  if(!ano||!mes)return {horas:0,porDia:{}};
  const ultimo=new Date(ano,mes,0).getDate();
  const A=agenda||{fixos:[],eventos:[],excecoes:[]};
  const fixos=A.fixos||[], eventos=A.eventos||[], excecoes=A.excecoes||[];
  let horas=0;const porDia={};
  for(let dia=1;dia<=ultimo;dia++){
    const d=new Date(ano,mes-1,dia,12,0,0,0), dk=dKey(d), dow=d.getDay();
    HORAS.forEach(h=>{
      const temFixo=fixos.some(f=>f.dia===dow&&f.hora===h&&fixoValeEm(f,dk)
                     &&!excecoes.some(x=>x.fixoId===f.id&&x.data===dk));
      const temEv=eventos.some(e=>e.data===dk&&e.hora===h);
      const temComp=(compromissos||[]).some(c=>c.data===dk&&(c.hora||'')===h);
      if(!temFixo&&!temEv&&!temComp)return;
      const q=creditoSlot(h);
      horas+=q;porDia[dk]=(porDia[dk]||0)+q;
    });
  }
  return {horas,porDia};
}
async function carregarProfsPag(){
  if(!ehDono())return;
  const box=document.getElementById('profs-pag');if(!box)return;
  if(!hasCloud()){box.innerHTML='<p class="hint">Sem conexão agora — esta tela lê o banco de cada professor na nuvem.</p>';return;}
  box.innerHTML='<p class="hint">lendo…</p>';
  const mk=mesEscolhidoProf();
  try{
    const snap=await window.fbDB.ref('jvtenis/professores').get();
    const cad=snap.exists()?(snap.val()||{}):{};
    const lista={},dados={};
    for(const uid of Object.keys(cad)){
      lista[uid]={nome:String((cad[uid]||{}).nome||'—'),desde:Number((cad[uid]||{}).desde)||0};
      const linha={};
      try{
        const b=await window.fbDB.ref('jvtenis/prof/'+uid+'/banco').get();
        if(!b.exists()){linha.erro='ainda não abriu o app';}
        else{
          const d=JSON.parse(b.val()||'{}');
          const r=horasDaAgendaNoMes(d.agenda,d.compromissos,mk);
          linha.alunos=(d.alunos||[]).length;
          linha.horas=r.horas;linha.dias=Object.keys(r.porDia).length;
          linha.savedAt=Number(d.savedAt)||0;
        }
      }catch(e){linha.erro=String(e&&e.message||e);}
      dados[uid]=linha;
    }
    PROFS_CAD=lista;PROFS_DADOS=dados;
    renderProfsPag();
  }catch(e){
    box.innerHTML='<p class="hint">Não consegui ler: '+esc(String(e&&e.message||e))+'</p>';
  }
}
function quandoFoi(ts){
  if(!ts)return 'nunca';
  const dias=Math.floor((Date.now()-ts)/864e5);
  if(dias<=0)return 'hoje';
  if(dias===1)return 'ontem';
  if(dias<30)return 'há '+dias+' dias';
  return new Date(ts).toLocaleDateString('pt-BR');
}
function renderProfsPag(){
  const box=document.getElementById('profs-pag');if(!box)return;
  if(!PROFS_CAD){box.innerHTML='<p class="hint">procurando os professores cadastrados…</p>';return;}
  const uids=Object.keys(PROFS_CAD);
  if(!uids.length){box.innerHTML='<div class="cons info"><h4><span>👨‍🏫</span>Nenhum professor ainda</h4><p>Cadastre abaixo. Enquanto não houver nenhum, nada muda no seu app.</p></div>';return;}
  const valor=Number((document.getElementById('aq-valor')||{}).value)||0;
  const p=mesEscolhidoProf().split('-');
  const mesTxt=(MESES[Number(p[1])-1]||'')+' '+p[0];
  let totalH=0,totalA=0;
  const semNumeros=!PROFS_DADOS;
  const cartoes=uids.map(uid=>{
    const l=Object.assign({},PROFS_CAD[uid],PROFS_DADOS?PROFS_DADOS[uid]:null);
    /* Cadastrado, números ainda não lidos. Dizer "0 alunos" aqui seria mentir
       por omissão — o número não é zero, é desconhecido. */
    if(semNumeros){
      return '<div class="cons info"><h4><span>👨‍🏫</span>'+esc(l.nome)+'</h4>'
        +'<p class="hint" style="margin:2px 0 6px">cadastrado'+(l.desde?(' em '+new Date(l.desde).toLocaleDateString('pt-BR')):'')
        +' · toque em <b>🔄 Atualizar</b> para ver alunos e horas</p>'
        +'<div class="backup-row"><button class="btn btn-ghost" onclick="renomearProfessor(\''+uid+'\')">renomear</button>'
        +'<button class="btn btn-ghost" onclick="removerProfessor(\''+uid+'\')">remover</button></div></div>';
    }
    if(l.erro){
      return '<div class="cons warn"><h4><span>👨‍🏫</span>'+esc(l.nome)+'</h4>'
        +'<p>'+esc(l.erro)+'. A conta existe — falta ele entrar pela primeira vez.</p>'
        +'<div class="backup-row"><button class="btn btn-ghost" onclick="renomearProfessor(\''+uid+'\')">renomear</button>'
        +'<button class="btn btn-ghost" onclick="removerProfessor(\''+uid+'\')">remover</button></div></div>';
    }
    totalH+=l.horas;totalA+=l.alunos;
    const chip=(t,v,c)=>'<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 10px;border-radius:9px;background:#fff;border:1px solid #eadfc6;font-size:12px;font-weight:700">'+t+': <b style="color:'+c+'">'+v+'</b></span>';
    return '<div class="cons info"><h4><span>👨‍🏫</span>'+esc(l.nome)+'</h4>'
      +'<div style="margin:2px 0 4px">'
      +chip('Alunos',l.alunos,'#3B6FB5')
      +chip('Horas de quadra',fmtCred(l.horas)+' em '+l.dias+' dia(s)','#2E5E8C')
      +(valor>0?chip('A cobrar',fmt(l.horas*valor),'#2E7D52'):'')
      +chip('Último uso',quandoFoi(l.savedAt),'#8a8478')
      +'</div>'
      +'<div class="backup-row"><button class="btn btn-ghost" onclick="renomearProfessor(\''+uid+'\')">renomear</button>'
      +'<button class="btn btn-ghost" onclick="removerProfessor(\''+uid+'\')">remover</button></div></div>';
  }).join('');
  const resumo=uids.length>1
    ? '<div class="cons good"><h4><span>Σ</span>'+uids.length+' professores · '+mesTxt+'</h4>'
      +'<p><b>'+totalA+'</b> aluno(s) · <b>'+fmtCred(totalH)+'</b> hora(s) de quadra'
      +(valor>0?(' · <b style="color:#2E7D52">'+fmt(totalH*valor)+'</b> a cobrar'):'')+'</p></div>'
    : '';
  box.innerHTML=(semNumeros
      ? '<p class="hint" style="margin:0 0 8px">'+uids.length+' professor(es) cadastrado(s).</p>'
      : '<p class="hint" style="margin:0 0 8px">Números de <b>'+mesTxt+'</b>, lidos agora do banco de cada um. Nada foi alterado.</p>')
    +cartoes+(semNumeros?'':resumo);
}
/* Quantas horas por semana estão liberadas hoje, direto da SUA grade. É local:
   não custa leitura nenhuma e responde "eu liberei o quê mesmo?". */
function horasLiberadasSemana(cfg){
  const c=cfg||(typeof DB!=='undefined'&&DB?DB.horarioProf:null)||{};
  const porDia=[];let total=0;
  for(let d=0;d<7;d++){
    const hs=HORAS_GRADE.filter(h=>!!((c[d]||{})[h]));
    if(hs.length){total+=hs.reduce((t,h)=>t+creditoSlot(h),0);porDia.push({d,hs});}
  }
  return {total,porDia};
}
function renderProfsLibs(){
  const box=document.getElementById('profs-libs');if(!box)return;
  const {total,porDia}=horasLiberadasSemana();
  if(!porDia.length){
    box.innerHTML='<div class="cons warn"><h4><span>🗓️</span>Nenhuma hora liberada</h4><p>Enquanto não houver hora marcada como <b>Professor</b> na grade, o professor abre o app e não consegue marcar nada.</p></div>';
    return;
  }
  box.innerHTML='<div class="cons info"><h4><span>🗓️</span>'+fmtCred(total)+' hora(s) por semana</h4>'
    +porDia.map(x=>'<p style="margin:4px 0"><b>'+DIASEM_FULL[x.d]+'</b>: '+x.hs.join(' · ')+'</p>').join('')
    +'<p class="hint" style="margin:8px 0 0">Datas especiais podem mudar dias soltos — isto é o padrão da semana.</p></div>';
}
async function renomearProfessor(uid){
  if(!ehDono())return;
  const atual=(PROFS_DADOS&&PROFS_DADOS[uid])?PROFS_DADOS[uid].nome:'';
  const nome=prompt('Nome do professor:',atual);
  if(nome===null)return;
  const n=nome.trim();if(!n){toast('Nome vazio');return;}
  try{
    await window.fbDB.ref('jvtenis/professores/'+uid+'/nome').set(n);
    if(PROFS_CAD&&PROFS_CAD[uid])PROFS_CAD[uid].nome=n;
    renderProfsPag();toast('Nome atualizado');
  }catch(e){toast('Não deu: '+String(e&&e.message||e));}
}
async function removerProfessor(uid){
  if(!ehDono())return;
  if(!confirm('Remover este professor?\n\nEle perde o acesso ao app. O banco dele NÃO é apagado — se voltar, os dados continuam lá.'))return;
  try{
    await window.fbDB.ref('jvtenis/professores/'+uid).remove();
    toast('Professor removido');PROFS_DADOS=null;carregarProfsLista();
  }catch(e){toast('Não deu: '+String(e&&e.message||e));}
}
const PRECOS={Particular:{3:480,4:640,6:960,8:1260,10:1600},Grupo:{3:285,4:360,6:510,8:640,10:750},Personal:{3:390,4:520,6:780,8:1040,10:1300}};
function grupoPrecoAula(t){const gp=(typeof DB!=='undefined'&&DB.grupoPreco)||{dupla:90,trio:85,quarteto:80};if(t==='Dupla')return gp.dupla||90;if(t==='Trio')return gp.trio||85;if(t==='Quarteto')return gp.quarteto||80;return 0;}
function precoMensal(t,p){p=Number(p)||0;if(t==='Dupla'||t==='Trio'||t==='Quarteto')return grupoPrecoAula(t)*p;if(t==='Grupo')return (PRECOS.Grupo[p]||0);return (PRECOS[t]&&PRECOS[t][p])||0;}
let DB={alunos:[],lancamentos:[],meta:10000,agenda:null,presencas:[],compromissos:[],aviso:'',locacaoOnly:null,horarioCfg:null,horarioData:null};
let now=new Date();
let curMonth=now.getMonth(),curYear=now.getFullYear();
let agDate=new Date(now.getFullYear(),now.getMonth(),now.getDate());
let agView='dia';
let saveTimer=null;
let slotCtx=null;

/* Grade-padrão de um espaço novo: só a FORMA da semana (que horário costuma
   ter aula, almoço, locação), sem nome de ninguém. Antes ela trazia os nomes
   dos alunos e compromissos pessoais do João — e este código é público (GitHub
   Pages e repositório). Os ids f0, f1… continuam iguais: pareceSemente() usa
   eles para reconhecer a grade. */
function seedAgenda(){
  const F=[];let i=0;
  const add=(dia,hora,titulo,tipo)=>F.push({id:'f'+(i++),dia,hora,titulo,tipo,alunoId:null});
  const aula=(dias,hora)=>dias.forEach(d=>add(d,hora,'Aula','aula'));
  aula([1,2,3,4,5],'06:00');
  aula([1,2,3,4,5,6],'07:00');
  aula([1,2,4,5,6],'08:00');
  aula([1,4,6],'09:00');
  aula([2,4,5,6],'10:00');
  aula([1,5,6],'11:00');
  [1,2,3,6].forEach(d=>add(d,'12:00','ALMOÇO','bloqueio'));
  [4,5].forEach(d=>add(d,'12:00','Bloqueado','bloqueio'));
  [1,2,3,4,5,6].forEach(d=>add(d,'13:00','ALMOÇO','bloqueio'));
  ['14:00','15:00'].forEach(h=>[1,2,3,4,5].forEach(d=>add(d,h,'Locação','locacao')));
  aula([1,3,4,5],'16:00');
  aula([1,2,3,4,5],'17:00');
  aula([1,2,3,4,5],'18:00');
  aula([1,2,3],'19:00');add(4,'19:00','Grupo','grupo');
  add(2,'20:00','Grupo','grupo');
  return {fixos:F,eventos:[],excecoes:[]};
}

function setSave(s,cls){
  const e=document.getElementById('save-state');if(!e)return;
  const full=String(s||'');let curto=full;
  if(/salvo na nuvem/i.test(full))curto='✓ Nuvem';
  else if(/salvo só no aparelho/i.test(full))curto='⚠ Só aparelho';
  else if(/salvo no aparelho/i.test(full))curto='✓ Aparelho';
  // \uFE0E: a seta fica desenho de texto; sem ele o iPhone mostra um quadrado azul de emoji
  else if(/enviando/i.test(full))curto='↗\uFE0E Nuvem';
  else if(/conectando/i.test(full))curto='↻ Nuvem';
  else if(/erro/i.test(full))curto='⚠ Nuvem';
  /* avisos longos viram etiqueta curta no topo (20/10, foto do João: a faixa
     esticada pesava); o texto inteiro fica no title/aria e o toque explica */
  else if(/sem falar com a nuvem/i.test(full))curto='⚠ Conferir nuvem ⓘ';
  else if(/confira os dados/i.test(full))curto='⚠ Conferir dados ⓘ';
  else if(/outra sessão/i.test(full))curto='⚠ Outra sessão ⓘ';
  else if(/aguardando confirmação/i.test(full))curto='↻ Nuvem';
  else if(/versão conferida/i.test(full))curto='✓ Nuvem';
  e.textContent=curto;e.title=full;e.setAttribute('aria-label',full||curto);e.className='save-state '+(cls||'');
  renderProtecaoDados();
  if(document.getElementById('pg-fech')?.classList.contains('on') && typeof fcPrevia!=='undefined' && fcPrevia)fcAtualizarAcoes();
}

/* ===== Camada de armazenamento: aparelho + Firebase (nuvem real) ===== */
let lastCloudError='';
function recusaDoServidor(){return /permission|denied|PERMISSION/i.test(String(lastCloudError||''));}
let _abriuSemConferir=false;   // abriu pela cópia do aparelho sem a nuvem responder
let _semDados=false;           // abriu SEM dado nenhum e sem poder conferir na nuvem
let cloudPending=false;
function hasCloud(){return false;} // DEMO: nunca toca a nuvem real
function lsGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function lsSet(k,v){try{localStorage.setItem(k,v);return true;}catch(e){return false;}}
/* O banco do dono continua exatamente onde sempre esteve — mexer nisso seria
   mudar de lugar dado que já está em uso. O do professor vai para dentro do
   espaço dele. O resto (publicação, agendamentos) é global e não muda. */
function fbPath(k){
  if(k===KEY)return ehDono()?('jvtenis/'+KEY_DONO):(RAIZ+'/banco');
  return 'jvtenis/'+k.replace(/[.#$\[\]/]/g,'_');
}
/* Prazo para qualquer conversa com a nuvem.
   O Firebase, quando o servidor está inalcançável (wi-fi de hotel que pede
   login, rede do celular oscilando, pane do Google), NÃO devolve erro: ele
   fica tentando reconectar para sempre e a promessa nunca termina. Sem prazo,
   o `await` do load() nunca voltava — o app ficava em "carregando…" com o DB
   vazio, e daí saía gravando esse vazio por cima do dado bom. */
const PRAZO_NUVEM=6000;
let _nuvemMuda=false;                       // a nuvem já estourou o prazo neste boot
function comPrazo(promessa,ms,padrao,bancoPrincipal=false){
  return new Promise((resolve,reject)=>{
    // Versão, pedidos, diagnósticos e cópias não determinam a saúde do banco principal.
    const timer=setTimeout(()=>{if(bancoPrincipal)_nuvemMuda=true;resolve(padrao);},ms||PRAZO_NUVEM);
    Promise.resolve(promessa).then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});
  });
}
async function cloudGet(k){
  if(!window.fbDB)return null;
  try{await esperarAuth();}catch(e){}
  for(let i=0;i<3;i++){
    try{
      const MARCA={_prazo:1};
      const snap=await comPrazo(window.fbDB.ref(fbPath(k)).get(),PRAZO_NUVEM,MARCA);
      // estourou o prazo: insistir não adianta, a rede é que não está lá
      if(snap===MARCA){lastCloudError='sem resposta da nuvem';return null;}
      return snap.exists()?snap.val():null;
    }catch(e){lastCloudError=String(e&&e.message||e);await new Promise(s=>setTimeout(s,350*(i+1)));}
  }
  return null;
}
async function cloudSet(k,v){
  if(!window.fbDB)return false;
  try{await esperarAuth();}catch(e){}
  for(let i=0;i<4;i++){
    try{await window.fbDB.ref(fbPath(k)).set(v);lastCloudError='';return true;}
    catch(e){lastCloudError=String(e&&e.message||e);await new Promise(s=>setTimeout(s,450*(i+1)));}
  }
  return false;
}
function tsOf(raw){try{return JSON.parse(raw).savedAt||0;}catch(e){return 0;}}
/* Remonta o banco a partir das partes. Devolve null se o formato novo ainda não
   existe ou veio incompleto — nesse caso quem chama usa o blob de reserva, em
   vez de abrir o app com dado faltando. */

/* ===== Proteção entre aparelhos: comparar e gravar numa única transação =====
   O servidor aceita a alteração apenas se a versão lida ainda for a mesma.
   A cópia do aparelho continua intacta quando outra sessão mudou o banco.
   O resumo local guarda só confirmação e SHA-256, nunca outra cópia inteira. */
let _basePartes=null,_basePartesLida=false,_basePartesAssinatura='';
let _salvamentoEmCurso=null,_conflitoNuvem=null,_tentativaLocal=0,_pdAlertaTimer=null;
let _envioDesde=0,_ultTentativa=0,_ultReacordar=0,_escondidoDesde=0,_envioAtrasado=false;
let _nuvemLigada=null,_nuvemCaiuEm=0,_vigiaLigada=false;   // ver vigiarConexaoNuvem()   // ver reacordarNuvem()
function canonDados(v){
  if(v===null||v===undefined)return 'null';
  if(Array.isArray(v))return '['+v.map(canonDados).join(',')+']';
  if(typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonDados(v[k])).join(',')+'}';
  return JSON.stringify(v);
}
async function assinaturaDados(v){
  const bytes=new TextEncoder().encode(canonDados(v));
  const dig=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(dig),n=>n.toString(16).padStart(2,'0')).join('');
}
function metaProtecao(){
  try{return JSON.parse(lsGet(KEY+'__protecao')||'{}')||{};}catch(e){return {};}
}
function guardarMetaProtecao(d){
  lsSet(KEY+'__protecao',JSON.stringify(Object.assign(metaProtecao(),d)));
  renderProtecaoDados();
  try{checarBackup();}catch(e){}
}
async function confirmarBasePartes(no){
  _basePartes=no;_basePartesLida=true;_basePartesAssinatura=await assinaturaDados(no);
}
function bancoDasPartes(no){
  if(!no)return null;
  const d={alunos:[],movs:[],presencas:[],lancamentos:[]};
  for(const nome of ['alunos','movs','presencas','lancamentos']){
    for(const k of Object.keys(no[nome]||{})){
      const v=JSON.parse(no[nome][k]);if(!v||typeof v!=='object')throw new Error('Parte inválida: '+nome);
      d[nome].push(v);
    }
  }
  if(no.config)Object.assign(d,JSON.parse(no.config));
  if(no.agenda)d.agenda=JSON.parse(no.agenda);
  if(!d.agenda)throw new Error('A versão da nuvem está incompleta');
  d.savedAt=Number(no.carimbos&&no.carimbos.savedAt)||d.savedAt||0;
  d.movs.sort((a,b)=>(a.ts||0)-(b.ts||0));
  return d;
}
function marcasDasPartes(no){
  const m={alunos:{},agenda:no&&no.agenda||'',config:no&&no.config||'',linhas:{movs:{},presencas:{},lancamentos:{}}};
  for(const k of Object.keys(no&&no.alunos||{})){
    const a=JSON.parse(no.alunos[k]);m.alunos[a.id]=no.alunos[k];
  }
  for(const nome of ['movs','presencas','lancamentos'])m.linhas[nome]=Object.assign({},no&&no[nome]||{});
  return m;
}
/* Sync em três vias: o carimbo do aparelho não prova que o conteúdo é novo.
   Guardamos a última base confirmada no IndexedDB (por espaço); a cópia
   local e a versão do servidor são comparadas com essa base, não entre si.
   Não somamos saldos nem recriamos movimentos. Alterações incompatíveis
   continuam protegidas e só são apresentadas quando necessário. */
async function guardarBaseSincronizacao(no,assinatura,chave=KEY){
  if(!no||!assinatura)return false;
  try{await idbSet(chave+'__base-sync',JSON.stringify({no,assinatura}));return true;}catch(e){return false;}
}
async function lerBaseSincronizacao(checkpoint,chave=KEY){
  if(!checkpoint)return null;
  try{
    const d=JSON.parse(await idbGet(chave+'__base-sync')||'null');
    return d?.assinatura===checkpoint&&await assinaturaDados(d.no)===checkpoint?d.no:null;
  }catch(e){return null;}
}
function bancoIntegroSync(b){
  return !!(b&&Array.isArray(b.alunos)&&b.agenda&&!pareceSemente(b.agenda)&&
    ['movs','presencas','lancamentos'].every(k=>Array.isArray(b[k])));
}
function reconciliarBancoSync(base,local,remoto){
  if(![base,local,remoto].every(bancoIntegroSync))return null;
  const igual=(a,b)=>conteudoBancoConferivel(a)===conteudoBancoConferivel(b);
  if(igual(local,remoto)||igual(base,local))return sumiuPresencaComDebito(local,remoto)?null:remoto;
  if(igual(base,remoto))return sumiuPresencaComDebito(remoto,local)?null:local;
  // A unidade indivisível de uma alteração financeira é o cadastro, o
  // extrato, as presenças e a agenda. Só juntamos alterações independentes.
  const resto=b=>Object.fromEntries(Object.entries(b).filter(([k])=>k!=='alunos'&&k!=='savedAt'));
  const r0=resto(base),r1=resto(local),r2=resto(remoto);
  const m1=canonDados(r0)!==canonDados(r1),m2=canonDados(r0)!==canonDados(r2);
  if(m1&&m2)return null;
  const index=b=>{
    const m=new Map();for(const a of b.alunos){if(!a?.id||m.has(a.id))return null;m.set(a.id,a);}return m;
  };
  const b=index(base),l=index(local),r=index(remoto);if(!b||!l||!r)return null;
  const ids=new Set([...b.keys(),...l.keys(),...r.keys()]),out=[],altL=[],altR=[];
  for(const id of ids){
    const antes=b.get(id),a=l.get(id),c=r.get(id);
    const ml=canonDados(antes)!==canonDados(a),mr=canonDados(antes)!==canonDados(c);
    if(ml)altL.push(id);if(mr)altR.push(id);
    if(ml&&mr&&canonDados(a)!==canonDados(c))return null;
    const linha=ml?a:c;if(linha!==undefined)out.push(linha);
  }
  // Se ambos mexeram em alunos, não mesclar operações financeiras em
  // paralelo: somente cadastro independente (inativação sem outras mudanças).
  const apenasArquivo=(ids,m)=>ids.every(id=>{
    const a=b.get(id),c=m.get(id);if(!a||!c)return false;
    const sem=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k!=='arquivado'));
    if(canonDados(sem(a))!==canonDados(sem(c)))return false;
    // Um titular/participante do saldo conjunto exige atomicidade.
    return ![...b.values(),...l.values(),...r.values()].some(x=>
      Object.values(x.bancosSaldos||{}).some(gr=>x.id===id||(gr.membros||[]).includes(id)));
  });
  if(altL.length&&altR.length&&!apenasArquivo(altL,l)&&!apenasArquivo(altR,r))return null;
  if((m1&&altR.length&&!apenasArquivo(altR,r))||(m2&&altL.length&&!apenasArquivo(altL,l)))return null;
  // A inativação independente só pode coexistir com alterações no extrato/
  // presenças de outro aluno, não com mudança da grade, configuração ou caixa.
  const semLinhas=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!['movs','presencas'].includes(k)));
  if(m1&&altR.length&&canonDados(semLinhas(r0))!==canonDados(semLinhas(r1)))return null;
  if(m2&&altL.length&&canonDados(semLinhas(r0))!==canonDados(semLinhas(r2)))return null;
  const toca=(ids,antes,depois)=>{
    const conjunto=new Set(ids);
    for(const k of ['movs','presencas']){
      const linhas=new Map((antes[k]||[]).map(x=>[CHAVE_LINHA[k](x),x]));
      for(const x of depois[k]||[]){
        const y=linhas.get(CHAVE_LINHA[k](x));linhas.delete(CHAVE_LINHA[k](x));
        if(canonDados(x)!==canonDados(y)&&(conjunto.has(x.alunoId)||!x.alunoId))return true;
      }
      for(const x of linhas.values())if(conjunto.has(x.alunoId)||!x.alunoId)return true;
    }
    return false;
  };
  if(m1&&toca(altR,r0,r1)||m2&&toca(altL,r0,r2))return null;
  const novo={...(m1?r1:r2),alunos:out,savedAt:Math.max(Number(local.savedAt)||0,Number(remoto.savedAt)||0)};
  if(sumiuPresencaComDebito(local,novo)||sumiuPresencaComDebito(remoto,novo))return null;
  return novo;
}
function horaProtecao(ts){
  return ts?new Date(ts).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Ainda não confirmada';
}
/* Por que ainda não salvou na nuvem, em palavras do dia a dia (10/11). Antes o
   quadro dizia só "Aguarde", fosse internet caída, envio preso ou login vencido. */
function motivoPendente(){
  if(!hasCloud())return 'O Firebase não carregou neste aparelho: feche e abra o app.';
  if(_salvamentoEmCurso&&(_envioAtrasado||(_envioDesde&&Date.now()-_envioDesde>PRAZO_NUVEM)))
    return 'O envio começou e a nuvem não confirmou (a conexão caiu no meio). O app está reconectando sozinho.';
  if(recusaDoServidor())return 'A nuvem recusou a gravação: o login precisa ser renovado. Feche e abra o app; as alterações continuam guardadas aqui.';
  if(/sem resposta/i.test(lastCloudError||''))return 'A nuvem não respondeu (internet fraca ou o app ficou parado). O app tenta de novo sozinho a cada 30 s.';
  if(lastCloudError)return 'A nuvem respondeu com erro ('+String(lastCloudError).slice(0,90)+'). O app tenta de novo a cada 30 s.';
  return 'Aguarde a confirmação da nuvem.';
}
function renderProtecaoDados(){
  const meta=metaProtecao();
  const alerta=!!(_conflitoNuvem||cloudPending||_abriuSemConferir);
  const espera=cloudPending&&hasCloud()&&!lastCloudError&&!_nuvemMuda&&!_abriuSemConferir&&!_conflitoNuvem
    &&_tentativaLocal?Math.max(0,PRAZO_NUVEM-(performance.now()-_tentativaLocal)):0;
  clearTimeout(_pdAlertaTimer);_pdAlertaTimer=null;
  if(espera)_pdAlertaTimer=setTimeout(renderProtecaoDados,espera+10);
  const aviso=_conflitoNuvem?'Outra sessão alterou os dados. Confira as diferenças.':
    cloudPending?'Há alterações salvas só neste aparelho. '+motivoPendente():
    _abriuSemConferir?'A nuvem ainda não foi conferida nesta abertura.':
    meta.nuvem?'A última gravação foi confirmada pela nuvem.':'Aguardando uma gravação confirmada pela nuvem.';
  const html='<div class="pd-titulo">'+(_conflitoNuvem?'⚠ Confira antes de salvar':cloudPending?'⚠ Alterações pendentes':'☁️ Salvamento e proteção')+'</div>'
    +'<p>'+esc(aviso)+'</p><div class="pd-datas"><span>Nuvem: <b>'+esc(horaProtecao(meta.nuvem))+'</b> · cópia: <b>'+esc(horaProtecao(meta.backup))+'</b></span>'
    +(cloudPending&&_ultTentativa?'<span>Última tentativa: <b>'+esc(new Date(_ultTentativa).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))+'</b></span>':'')+'</div>'
    +'<div class="pd-acoes">'+(_conflitoNuvem?'<button class="btn btn-clay" onclick="abrirConflitoNuvem()">Conferir diferenças</button>':
      cloudPending?'<button class="btn btn-clay" onclick="tentarSalvarProtegido()">Tentar salvar agora</button>':'')
    +'<button class="btn btn-ghost" onclick="exportBackup()" title="Baixar cópia do aparelho">Baixar cópia</button></div>';
  for(const id of ['pd-status','pd-detalhes']){
    const el=document.getElementById(id);if(!el)continue;
    el.className='pd-status'+(alerta?' pd-alerta':'');
    el.style.display=id==='pd-status'&&(!CARREGADO||!alerta||espera)?'none':'';
    if(el.innerHTML!==html)el.innerHTML=html;
  }
}
function conteudoBancoConferivel(d){
  let o;try{o=typeof d==='string'?JSON.parse(d):JSON.parse(JSON.stringify(d||{}));}catch(e){return 'leitura-invalida';}
  if(!o||typeof o!=='object')return 'leitura-invalida';delete o.savedAt;
  for(const k of ['alunos','movs','presencas','lancamentos'])if(Array.isArray(o[k]))o[k].sort((a,b)=>canonDados(a).localeCompare(canonDados(b)));
  return canonDados(o);
}
/* Cada linha pode ter mudado na outra versão: os números são diferenças,
   não ordens para somar saldos ou duplicar textos/lançamentos. */
function contagemDiferencasProtecao(esquerda,direita){
  const d=new Map();
  for(const l of esquerda||[]){const k=canonDados(l);d.set(k,(d.get(k)||0)+1);}
  for(const l of direita||[]){const k=canonDados(l);d.set(k,(d.get(k)||0)-1);}
  let aparelho=0,nuvem=0;
  for(const n of d.values()){if(n>0)aparelho+=n;else nuvem-=n;}
  return {aparelho,nuvem};
}
function textoDiferencasProtecao(a,b){
  const {aparelho,nuvem}=contagemDiferencasProtecao(a,b);
  return aparelho||nuvem?aparelho+' linha(s) diferente(s) no aparelho · '+nuvem+' na nuvem. Uma edição pode aparecer dos dois lados.':'';
}
function diferencasEntreBancos(local,nuvem){
  const out=[],porId=new Map((nuvem.alunos||[]).map(a=>[a.id,a]));
  for(const a of local.alunos||[]){
    const b=porId.get(a.id);porId.delete(a.id);
    if(!b){out.push({nome:a.nome,detalhe:'Cadastro presente apenas no aparelho.'});continue;}
    if(canonDados(a)===canonDados(b))continue;
    const campos=[['mensalidade','Mensalidade'],['creditos','Créditos'],['credGrupo','Grupo'],['locCred','Créditos de locação'],['repos','Reposições'],['status','Pagamento'],['ultimoPago','Último mês quitado'],['arquivado','Inativo']];
    const mostrar=(k,v)=>v==null?'—':k==='mensalidade'?fmt(v):k==='arquivado'?(v?'sim':'não'):String(v);
    const linhas=campos.filter(x=>canonDados(a[x[0]])!==canonDados(b[x[0]])).map(([k,rot])=>rot+': aparelho '+mostrar(k,a[k])+' · nuvem '+mostrar(k,b[k]));
    if(canonDados(a.valoresMensais)!==canonDados(b.valoresMensais))linhas.push('Valor confirmado do mês diferente.');
    out.push({nome:a.nome,detalhe:linhas.join(' / ')||'Há diferenças no cadastro ou histórico desta pessoa.'});
  }
  porId.forEach(a=>out.push({nome:a.nome,detalhe:'Cadastro presente apenas na nuvem.'}));
  const aa=local.agenda||{},bb=nuvem.agenda||{};
  const agenda=[];
  for(const [campo,rot] of [['fixos','Fixos'],['eventos','Marcações avulsas'],['excecoes','Exceções ou cancelamentos']]){
    const t=textoDiferencasProtecao(aa[campo],bb[campo]);if(t)agenda.push(rot+': '+t);
  }
  const outrasAg=ag=>Object.fromEntries(Object.entries(ag).filter(([k])=>!['fixos','eventos','excecoes'].includes(k)));
  if(canonDados(outrasAg(aa))!==canonDados(outrasAg(bb)))agenda.push('Há diferenças em outras configurações da agenda.');
  if(agenda.length)out.push({nome:'Agenda',detalhe:agenda.join(' ')});
  for(const [campo,rot] of [['lancamentos','Caixa'],['presencas','Presenças'],['movs','Extrato']]){
    const detalhe=textoDiferencasProtecao(local[campo],nuvem[campo]);
    if(detalhe)out.push({nome:rot,detalhe});
  }
  const demais=d=>Object.fromEntries(Object.entries(d).filter(([k])=>!['alunos','agenda','lancamentos','presencas','movs','savedAt'].includes(k)));
  if(canonDados(demais(local))!==canonDados(demais(nuvem)))out.push({nome:'Outras configurações',detalhe:'As versões também diferem fora de alunos, agenda, caixa, presenças e extrato.'});
  if(!out.length)out.push({nome:'Carimbo da sincronização',detalhe:'Não encontrei diferenças nos dados comparados; a gravação ficou pendente por causa do carimbo da versão.'});
  const operacao=out.filter(x=>['Agenda','Caixa','Presenças','Extrato','Outras configurações','Carimbo da sincronização'].includes(x.nome));
  return operacao.concat(out.filter(x=>!operacao.includes(x)));
}
let _carregandoNuvemConferida=false,_enviandoAparelhoConferido=false,_aparelhoConferido=null;
function podeEnviarAparelhoConferido(){
  return CARREGADO&&window._espacoAberto&&!window._espacoTrocou&&ehDono()&&hasCloud();
}
function botoesConflitoNuvem(){
  const ocupada=_carregandoNuvemConferida||_enviandoAparelhoConferido;
  const carregar=document.getElementById('pd-carregar'),enviar=document.getElementById('pd-enviar');
  if(carregar)carregar.disabled=!_conflitoNuvem?.banco||ocupada;
  if(enviar){enviar.style.display=podeEnviarAparelhoConferido()?'':'none';enviar.hidden=!podeEnviarAparelhoConferido();enviar.disabled=!_conflitoNuvem?.banco||ocupada;}
  const baixar=document.getElementById('pd-baixar-nuvem');
  if(baixar)baixar.disabled=!_conflitoNuvem?.banco;
}
function baixarCopiaDoConflito(origem){
  const banco=origem==='nuvem'?_conflitoNuvem?.banco:DB;
  if(!banco)return;
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([JSON.stringify(banco,null,2)],{type:'application/json'}));
  a.href=url;a.download='jvtenis-conferencia-'+origem+'-'+dKey(new Date())+'.json';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function chaveCopiaConflito(chave){return chave+'__antes-escolha-copia';}
async function guardarDuasCopiasConferidas(chave,aparelho,nuvem){
  const k=chaveCopiaConflito(chave);
  const raw=JSON.stringify({aparelho,nuvem});
  // As duas versões ficam juntas, fora da rotação, em Versões salvas.
  // Uma falha de espaço não pode deixar o envio substituir o banco.
  try{await idbSet(k,raw);return await idbGet(k)===raw;}catch(e){return false;}
}
function registrarConflitoNuvem(no){
  let banco=null;try{banco=bancoDasPartes(no);}catch(e){}
  _conflitoNuvem={no,banco};cloudPending=true;marcarSemNuvem(true);
  guardarVersoes(JSON.stringify(DB));
  setSave('⚠ outra sessão alterou os dados','err');
  // Uma divergência sem base confiável fica guardada e indicada no selo.
  // A janela de recuperação só abre se o professor tocar em Conferir diferenças.
}
function abrirConflitoNuvem(){
  if(!_conflitoNuvem)return;
  const box=document.getElementById('pd-diferencas');
  if(box){
    const dif=_conflitoNuvem.banco?diferencasEntreBancos(DB,_conflitoNuvem.banco):[{nome:'Nuvem não confirmada',detalhe:'Não foi possível ler uma versão completa. Sua cópia permanece no aparelho.'}];
    box.innerHTML=(_conflitoNuvem.atualizou?'<p class="hint" role="status">A versão da nuvem mudou desde a última conferência. Nenhuma cópia foi substituída. Revise as diferenças atualizadas antes de continuar.</p>':'')
      +dif.slice(0,30).map(x=>'<div class="pd-diferenca"><b>'+esc(x.nome||'Cadastro')+'</b><p>'+esc(x.detalhe)+'</p></div>').join('')
      +(dif.length>30?'<p>Há mais diferenças. Baixe sua cópia para conferi-las.</p>':'');
  }
  _aparelhoConferido=JSON.stringify(DB);
  botoesConflitoNuvem();
  document.getElementById('ov-conflito-nuvem')?.classList.add('on');
}
async function carregarNuvemConferida(){
  const visto=_conflitoNuvem;
  if(!visto||!visto.banco||_salvamentoEmCurso||_carregandoNuvemConferida||_enviandoAparelhoConferido)return;
  if(!confirm('Carregar no aparelho a versão da nuvem que você acabou de conferir?\n\nUma cópia das alterações deste aparelho será guardada antes. As diferenças locais não serão mescladas automaticamente.'))return;
  const copia=JSON.stringify(DB);
  _carregandoNuvemConferida=true;
  botoesConflitoNuvem();
  try{
    const s=await comPrazo(v2ref('').get(),PRAZO_NUVEM,null);
    if(!s){toast('A nuvem não respondeu. Sua cópia foi mantida.');return;}
    const no=s.exists()?s.val():null,banco=bancoDasPartes(no);
    if(!banco){toast('A nuvem não tem uma versão completa. Sua cópia foi mantida.');return;}
    if(_conflitoNuvem!==visto){abrirConflitoNuvem();return;}
    if(conteudoBancoConferivel(banco)!==conteudoBancoConferivel(visto.banco)){
      _conflitoNuvem={no,banco,atualizou:true};
      abrirConflitoNuvem();return;
    }
    const assinatura=await assinaturaDados(no),enviado=marcasDasPartes(no);
    if(!await guardarVersoes(copia)){
      toast('Não consegui confirmar a cópia local. Nenhum dado foi substituído. Baixe a cópia e confira novamente.');return;
    }
    if(_conflitoNuvem!==visto||JSON.stringify(DB)!==copia||_salvamentoEmCurso){
      toast('Os dados mudaram durante a conferência. Nenhuma cópia foi substituída.');abrirConflitoNuvem();return;
    }
    if(!lsSet(KEY,JSON.stringify(banco))){toast('Não foi possível guardar a versão no aparelho.');return;}
    _basePartes=no;_basePartesLida=true;_basePartesAssinatura=assinatura;
    DB=banco;_enviado=enviado;_removidos={movs:{},presencas:{},lancamentos:{}};
    _conflitoNuvem=null;cloudPending=false;marcarSemNuvem(false);_abriuSemConferir=false;
    await guardarBaseSincronizacao(no,assinatura);
    guardarMetaProtecao({base:_basePartesAssinatura});
    try{HIST.prev=snapDB();}catch(e){}
    closeModal('ov-conflito-nuvem');setSave('✓ versão conferida da nuvem','ok');renderAll();
    toast('Versão da nuvem carregada neste aparelho. Sua cópia anterior está em Versões salvas.');
  }catch(e){toast('Não consegui concluir a conferência da nuvem. Verifique a situação de salvamento.');}
  finally{_carregandoNuvemConferida=false;botoesConflitoNuvem();}
}
/* A escolha inversa é exclusiva do administrador e de uma conferência
   explícita. Não adianta atualizar o carimbo da cópia local para "ganhar". */
async function enviarAparelhoConferido(){
  const visto=_conflitoNuvem,copia=JSON.stringify(DB);
  if(!visto?.banco||!podeEnviarAparelhoConferido()||_salvamentoEmCurso
    ||_carregandoNuvemConferida||_enviandoAparelhoConferido)return;
  if(copia!==_aparelhoConferido){abrirConflitoNuvem();toast('A cópia do aparelho mudou. Confira antes de continuar.');return;}
  const dados=JSON.parse(copia);
  if(!Array.isArray(dados.alunos)||!dados.alunos.length||!dados.agenda
    ||pareceSemente(dados.agenda)||!['movs','presencas','lancamentos'].every(k=>Array.isArray(dados[k]))){
    toast('A cópia do aparelho não está completa. Nada foi enviado.');return;
  }
  if(!confirm('Substituir a nuvem pela versão deste aparelho?\n\nCréditos, pagamentos e agenda que só estão na nuvem não serão mantidos na versão ativa. Antes de enviar, o app vai guardar as duas versões.'))return;
  const chave=KEY,raiz=RAIZ,espaco=espacoCadastro();
  const mesmaConta=()=>podeEnviarAparelhoConferido()&&chave===KEY&&raiz===RAIZ&&espaco===espacoCadastro();
  const mesmaEscolha=()=>mesmaConta()&&_conflitoNuvem===visto&&JSON.stringify(DB)===copia;
  _enviandoAparelhoConferido=true;botoesConflitoNuvem();
  let confirmou=false,vigia=null;
  try{
    const ref=v2ref('');
    const snap=await comPrazo(ref.get(),PRAZO_NUVEM,null,true);
    if(!snap){toast('A nuvem não respondeu. Nenhuma cópia foi substituída.');return;}
    const atual=snap.exists()?snap.val():null,esperado=canonDados(atual);
    if(!mesmaEscolha()){if(mesmaConta())abrirConflitoNuvem();return;}
    if(esperado!==canonDados(visto.no)){
      registrarConflitoNuvem(atual);
      if(_conflitoNuvem)_conflitoNuvem.atualizou=true;
      abrirConflitoNuvem();return;
    }
    const banco=bancoDasPartes(atual);
    if(!await guardarDuasCopiasConferidas(chave,copia,JSON.stringify(banco))){
      toast('Não consegui guardar as duas versões no aparelho. Nenhum dado foi substituído.');return;
    }
    if(!mesmaEscolha()){if(mesmaConta())abrirConflitoNuvem();toast('Os dados mudaram. Nada foi enviado.');return;}
    dados.savedAt=Math.max(Date.now(),Number(dados.savedAt||0)+1,Number(banco.savedAt||0)+1);
    const {no}=planoDeEnvio(dados,{base:atual,copiaExata:true});
    if(conteudoBancoConferivel(bancoDasPartes(no))!==conteudoBancoConferivel(dados)){
      toast('Há registros duplicados ou inválidos no aparelho. Nada foi enviado.');return;
    }
    setSave('enviando versão do aparelho…');
    vigia=setTimeout(()=>{if(_enviandoAparelhoConferido&&mesmaConta()){
      setSave('⚠ aguardando confirmação da nuvem','err');reacordarNuvem(false);
    }},PRAZO_NUVEM);
    const r=await transacaoConferida(ref,esperado,no,mesmaEscolha);
    if(!mesmaConta())return;
    if(!r.committed){
      const novo=r.snapshot?.exists()?r.snapshot.val():null;
      if(canonDados(novo)!==esperado){registrarConflitoNuvem(novo);_conflitoNuvem.atualizou=true;}
      abrirConflitoNuvem();toast('Os dados mudaram durante o envio. Nenhuma cópia foi substituída.');return;
    }
    confirmou=true;
    const oficial=r.snapshot.val(),assinatura=await assinaturaDados(oficial);
    if(!mesmaConta())return;
    const aindaIgual=mesmaEscolha();
    _basePartes=oficial;_basePartesLida=true;_basePartesAssinatura=assinatura;
    _enviado=marcasDasPartes(oficial);_removidos={movs:{},presencas:{},lancamentos:{}};
    if(aindaIgual)DB.savedAt=dados.savedAt;
    const salvo=lsSet(chave,JSON.stringify(DB));
    cloudPending=!aindaIgual||!salvo;
    marcarSemNuvem(cloudPending);
    _conflitoNuvem=null;_abriuSemConferir=false;_nuvemMuda=false;lastCloudError='';
    await guardarBaseSincronizacao(oficial,assinatura,chave);
    guardarMetaProtecao({base:assinatura,nuvem:Date.now(),savedAt:dados.savedAt});
    closeModal('ov-conflito-nuvem');
    setSave(cloudPending?'⚠ há alterações por conferir no aparelho':'✓ versão do aparelho salva na nuvem',cloudPending?'err':'ok');
    toast(cloudPending?'A cópia conferida foi enviada, mas o aparelho tem alterações por conferir.':'Versão do aparelho salva na nuvem. As duas cópias anteriores estão em Versões salvas.');
    // Atualiza as projeções normais, sem acionar fila de cobrança ou avisos.
    // O espelho de reserva é de melhor esforço, só depois do aceite do V2.
    subirBlobDeReserva(true,dados);
    if(!cloudPending){doPublish();publicarMapaQuadra();publicarAgendaProf();}
    else registrarConflitoNuvem(oficial);
  }catch(e){
    if(mesmaConta()){
      setSave('⚠ confira a situação da nuvem','err');
      toast(confirmou?'A nuvem recebeu a versão, mas a conferência local falhou. As duas cópias estão guardadas.':'O envio não foi confirmado. Confira as duas versões antes de tentar novamente.');
    }
  }finally{clearTimeout(vigia);_enviandoAparelhoConferido=false;botoesConflitoNuvem();}
}
function tentarSalvarProtegido(){
  if(_conflitoNuvem){abrirConflitoNuvem();return;}
  reacordarNuvem(true);
  if(_salvamentoEmCurso){toast('Reconectando com a nuvem para terminar o envio…');renderProtecaoDados();return;}
  gravarAgora();
}
function planoDeEnvio(d,opcoes={}){
  const no=JSON.parse(JSON.stringify((opcoes.copiaExata?opcoes.base:_basePartes)||{}));
  const env={alunos:0,linhas:0,agenda:0,config:0,bytes:0,lotes:0};
  no.alunos=no.alunos||{};
  const vivos=new Set();
  for(const a of d.alunos||[]){
    const k=chaveFb(a.id),t=JSON.stringify(a);vivos.add(k);
    if(no.alunos[k]!==t){no.alunos[k]=t;env.alunos++;env.bytes+=t.length;}
  }
  for(const k of Object.keys(no.alunos))if(!vivos.has(k)){delete no.alunos[k];env.alunos++;}
  for(const nome of ['movs','presencas','lancamentos']){
    no[nome]=no[nome]||{};const vivas=new Set();
    for(const linha of d[nome]||[]){
      const k=chaveFb(CHAVE_LINHA[nome](linha)),t=JSON.stringify(linha);vivas.add(k);
      if(no[nome][k]!==t){no[nome][k]=t;env.linhas++;env.bytes+=t.length;}
    }
    // Extrato antigo continua na nuvem; remoção só com lápide explícita.
    for(const k of Object.keys(no[nome])){
      if(!vivas.has(k)&&(opcoes.copiaExata||nome!=='movs'||_removidos[nome][k])){delete no[nome][k];env.linhas++;}
    }
  }
  const ag=JSON.stringify(d.agenda||{}),cf=JSON.stringify(configDe(d));
  if(no.agenda!==ag){no.agenda=ag;env.agenda=1;env.bytes+=ag.length;}
  if(no.config!==cf){no.config=cf;env.config=1;env.bytes+=cf.length;}
  no.carimbos=Object.assign({},no.carimbos,{savedAt:d.savedAt||Date.now()});env.lotes=1;
  // Firebase remove nós vazios: normalizar evita conflitos só por {} × ausente.
  for(const nome of ['alunos','movs','presencas','lancamentos'])if(!Object.keys(no[nome]).length)delete no[nome];
  return {no,env};
}

/* Só lê o retrato. A base de gravação só é confirmada depois de comparar as
   duas respostas da abertura, preservando a ordem das proteções do load(). */
async function lerRetratoPartes(){
  const MARCA={_prazo:1};
  const s=await comPrazo(v2ref('').get(),PRAZO_NUVEM,MARCA,true);
  if(s===MARCA)throw new Error('sem resposta da nuvem');
  return s;
}
async function lerPartes(leitura){
  if(!hasCloud())return null;
  try{
    if(leitura&&leitura.status==='rejected')throw leitura.reason;
    const s=leitura?leitura.value:await lerRetratoPartes();
    const no=s.exists()?s.val():null;
    if(!no){await confirmarBasePartes(null);return null;}
    const d=bancoDasPartes(no);
    await confirmarBasePartes(no);
    _enviado=marcasDasPartes(no);
    return d;
  }catch(e){lastCloudError=String(e&&e.message||e);return null;}
}
/* Retrato de uma cópia do banco, para comparar duas antes de adotar uma. */
/* ===== Agenda: reconhecer a grade-semente e recuperar a de verdade =====
   A semente tem assinatura clara: ids curtos ('f0'..'f90' — os de verdade
   levam Date.now(), com 13 digitos) e NENHUMA marcacao com aluno vinculado.
   Uma agenda de verdade, mesmo nascida da semente, ganhou alunoId com o uso:
   e isso que faz aparecer o botao de presenca. */
function pareceSemente(agenda){
  const fx=(agenda&&agenda.fixos)||[];
  const curtos=fx.filter(f=>/^f\d{1,3}$/.test(String(f&&f.id||''))).length;
  const comAluno=fx.filter(f=>f&&f.alunoId).length;
  return curtos>=20&&comAluno===0;
}
function diasDeChuva(agenda){
  const d={};
  ((agenda&&agenda.eventos)||[]).forEach(e=>{
    if(e&&e.tipo==='bloqueio'&&(e.motivo==='chuva'||/chuva/i.test(e.titulo||'')))d[e.data]=1;
  });
  return Object.keys(d).length;
}
/* Traz de volta a agenda de uma versao antiga SEM mexer em mais nada.

   Feito para o estrago da grade-semente: ela trocou so a agenda — alunos,
   lancamentos, presencas e extrato ficaram onde estavam. Restaurar a versao
   INTEIRA voltaria esses tambem no tempo e perderia o que veio depois; trazer
   so a agenda, nao.

   A agenda antiga e a base. Da atual sobrevive o que e de verdade e nao existe
   na antiga — fixo com aluno vinculado, marcacao avulsa, dia de chuva,
   excecao. O que tem cara de semente (id curto e sem aluno) fica de fora. */
function juntarAgenda(atual,antiga){
  const A=atual||{}, B=antiga||{};
  const ehSem=f=>/^f\d{1,3}$/.test(String(f&&f.id||''))&&!(f&&f.alunoId);
  const fixos=(B.fixos||[]).slice();
  const idsB={};fixos.forEach(f=>{idsB[f.id]=1;});
  let fixosNovos=0;
  (A.fixos||[]).forEach(f=>{
    if(!f||idsB[f.id]||ehSem(f))return;
    fixos.push(f);idsB[f.id]=1;fixosNovos++;
  });
  const kE=e=>e.data+'|'+e.hora+'|'+(e.titulo||'')+'|'+(e.alunoId||'');
  const eventos=(B.eventos||[]).slice();
  const ksE={};eventos.forEach(e=>{ksE[kE(e)]=1;});
  let eventosNovos=0;
  (A.eventos||[]).forEach(e=>{
    if(!e||ksE[kE(e)])return;
    eventos.push(e);ksE[kE(e)]=1;eventosNovos++;
  });
  // excecao so vale para fixo que existe: as da semente (f0..f90) morreriam soltas
  const kX=x=>x.fixoId+'|'+x.data;
  const excecoes=[];const ksX={};
  (B.excecoes||[]).concat(A.excecoes||[]).forEach(x=>{
    if(!x||!idsB[x.fixoId]||ksX[kX(x)])return;
    excecoes.push(x);ksX[kX(x)]=1;
  });
  return {agenda:{fixos,eventos,excecoes},fixosNovos,eventosNovos};
}
function resumoBanco(raw){
  try{
    const d=(typeof raw==='string')?JSON.parse(raw):raw;
    if(!d||typeof d!=='object')return null;
    const lan=Array.isArray(d.lancamentos)?d.lancamentos:[];
    return {
      alunos:(d.alunos||[]).length,
      lancamentos:lan.length,
      caixa:lan.filter(l=>l&&l.valor>0).reduce((s,l)=>s+(Number(l.valor)||0),0),
      presencas:(d.presencas||[]).length,
      eventos:((d.agenda&&d.agenda.eventos)||[]).length,
      fixosAluno:((d.agenda&&d.agenda.fixos)||[]).filter(f=>f&&f.alunoId).length,
      chuvaDias:diasDeChuva(d.agenda),
      semente:pareceSemente(d.agenda),
      savedAt:d.savedAt||0
    };
  }catch(e){return null;}
}
function descreveResumo(r){
  if(!r)return '(ilegível)';
  const q=r.savedAt?new Date(r.savedAt).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'sem data';
  return q+'\n'+r.alunos+' alunos · '+r.lancamentos+' lançamentos · R$ '
    +Number(r.caixa).toLocaleString('pt-BR')+'\n'+r.presencas+' presenças · '+r.eventos+' eventos'
    +'\n'+(r.fixosAluno||0)+' horários fixos com aluno · '+(r.chuvaDias||0)+' dia(s) de chuva'
    +(r.semente?'\n⚠️ AGENDA = GRADE-SEMENTE ANTIGA (sem alunos)':'');
}
function genCode(){return String(Math.floor(1000+Math.random()*9000));}
/* ===== Extrato dos saldos =====
   creditos, credGrupo, repos e locCred eram contadores soltos, alterados em 25
   lugares do código, e nenhum deles registrava POR QUÊ. Quando o número estava
   errado não havia como saber de onde veio — nem como perceber que estava.

   Agora todo mundo passa por aqui: mover() aplica o delta E grava a linha do
   extrato. O caixa (DB.lancamentos) sempre funcionou assim; os saldos de aula
   não tinham nada disso. */
const CAMPO_LABEL={creditos:'créditos',credGrupo:'grupo',repos:'reposições',locCred:'locação'};
/* ===== Pacote único =====
   Para quem NÃO tem plano misto (particular + grupo ao mesmo tempo), crédito
   particular e crédito de grupo são o mesmo pacote. Com eles separados, o
   pacote entrava num saldo e a aula saía do outro: um sobrava (e virava
   reposição falsa na virada) e o outro ficava negativo. Com o pacote único
   ligado, tudo mora em "creditos" — e o redirecionamento acontece aqui, no
   mover(), por onde passa TODA mudança de saldo: marcar, desmarcar, avisar,
   renovar e virar o mês seguem a mesma regra sem exceção.
   Liga e desliga em Mais → Segurança e dados → Pacote único (o botão só aparece
   quando está ligado, desde 13/11: nunca foi usado e o cadastro já faz um pacote por aluno). */
function ehMisto(a){return (Number(a&&a.plano)||0)>0&&(Number(a&&a.planoGrupo)||0)>0;}
function pacoteUnicoAtivo(){return !!(typeof DB!=='undefined'&&DB&&DB.pacoteUnico&&DB.pacoteUnico.ativo);}
function unificado(a){return !!a&&pacoteUnicoAtivo()&&!ehMisto(a);}
function pacoteDoAluno(a){return (Number(a&&a.plano)||0)+(Number(a&&a.planoGrupo)||0);}
/* Um pacote por aluno (07/11, pedido do João): quem não é misto tem UM saldo,
   o do pacote dele. A dupla antiga guarda o pacote em "plano" e o saldo em
   "créditos"; a nova, em "planoGrupo"/"credGrupo". Mostrar e descontar do
   campo onde o pacote mora acaba com o "0 créditos" de um lado e o grupo
   negativo do outro. Não move saldo nenhum. Misto: null (cada tipo no seu). */
function tipoDoPacote(a){
  a=titularSaldo(a,'creditos');
  const p=Number(a&&a.plano)||0,g=Number(a&&a.planoGrupo)||0;
  if(g>0&&!p)return 'grupo';
  return ehGrupoTipo(a&&a.tipo)?'grupo':'part';
}
function campoDoPacote(a){
  a=titularSaldo(a,'creditos');
  if(!a||ehMisto(a))return null;
  if(unificado(a))return 'creditos';
  const p=Number(a.plano)||0,g=Number(a.planoGrupo)||0;
  return (g>0||(!p&&ehGrupoTipo(a.tipo)))?'credGrupo':'creditos';
}
/* Saldo fora do pacote: número no campo que não é o do pacote. "mesmoTipo" =
   aula deste pacote no campo errado (dupla antiga com grupo negativo, o defeito
   de antes de 07/11): o João junta com um toque no cadastro. Outro tipo e
   negativo = aula extra de verdade (a cobrar): não se junta. Só lê. */
function saldoForaDoPacote(a){
  const campo=campoDoPacote(a);if(!campo||unificado(a))return null;
  const cp=campo==='credGrupo'?'creditos':'credGrupo',v=Number(a&&a[cp])||0;if(!v)return null;
  const mesmoTipo=(cp==='credGrupo'?'grupo':'part')===tipoDoPacote(a);
  return {campo,cp,v,mesmoTipo,juntavel:mesmoTipo||v>0};
}
/* Compartilhar saldo é independente de quem paga. Só existe quando o João
   configura o banco. Os campos dos participantes ficam zerados; o titular é
   a única fonte do saldo. Não há soma nem migração automática ao abrir. */
function grupoSaldo(campo){return campo==='locCred'?'locacao':'aulas';}
function bancoSaldo(a,campo){
  if(!a||!['creditos','credGrupo','repos','locCred'].includes(campo))return null;
  const grupo=grupoSaldo(campo);
  for(const titular of DB.alunos||[]){
    const b=titular.bancosSaldos&&titular.bancosSaldos[grupo];
    if(b&&Array.isArray(b.membros)&&(titular.id===a.id||b.membros.includes(a.id)))return {titular,grupo,modo:b.modo,membros:b.membros};
  }
  return null;
}
function titularSaldo(a,campo){const b=bancoSaldo(a,campo);return b&&b.titular.id!==a.id?b.titular:a;}
function saldo(a,campo){const t=titularSaldo(a,campo);return Number(t&&t[campo])||0;}
function saldoProprio(a){return titularSaldo(a,'creditos')===a;}
function titularesUnicos(lista,campo){
  const ids=new Set();return lista.map(a=>titularSaldo(a,campo)).filter(a=>a&&!ids.has(a.id)&&ids.add(a.id));
}
function movimentosDaMarca(a,k){
  return (DB.movs||[]).filter(m=>m.ref===k&&((m.participanteId||m.alunoId)===a.id||String(k).startsWith('banco|')));
}
function chaveBancoAula(a,entry,date){
  const b=bancoSaldo(a,entry.tipo==='locacao'?'locCred':'creditos');
  const prof=profDaEntrada(entry)||profDoAluno(a);
  return b&&b.modo==='horario'?'banco|'+b.titular.id+'|'+b.grupo+'|'+dKey(date)+'|'+entry.hora+'|'+(entry.tipo==='grupo'?'grupo':entry.tipo==='locacao'?'locacao':'aula')+(prof?'|'+prof:''):'';
}
function saldoCompartilhadoTxt(a){
  return ['creditos','locCred'].map(cp=>{const b=bancoSaldo(a,cp);return b?'Saldo '+(cp==='locCred'?'de locação ':'')+'compartilhado · '+(b.modo==='horario'?'uma baixa por horário':'cada presença desconta')+' · controle em '+b.titular.nome:'';}).filter(Boolean).join(' / ');
}
/* Configuração explícita, com versão anterior e prévia dos totais. */
let _bancoEdicao=null;
function abrirBancoSaldo(id,grupo){
  if(!ehDono())return;
  grupo=grupo||'aulas';const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const cp=grupo==='locacao'?'locCred':'creditos',t=titularSaldo(a,cp),b=t.bancosSaldos&&t.bancosSaldos[grupo];
  _bancoEdicao={id:t.id,grupo,banco:DB,antes:JSON.stringify(DB)};
  document.getElementById('bs-busca').value='';
  document.getElementById('bs-titular').textContent=t.nome;
  document.getElementById('bs-grupo').value=grupo;
  document.getElementById('bs-modo').value=b&&b.modo||'pessoa';
  const membros=new Set([t.id].concat(b&&b.membros||[]));
  document.getElementById('bs-membros').innerHTML=DB.alunos.filter(x=>ehAtivoAluno(x)||membros.has(x.id)).map(x=>
    '<label class="field" style="display:flex;align-items:center;gap:12px;min-height:44px;margin:0"><input type="checkbox" style="width:22px;height:22px;min-height:22px;padding:0" name="bs-membro" value="'+esc(x.id)+'"'+(membros.has(x.id)?' checked':'')+(x.id===t.id?' disabled':'')+'> <span>'+esc(x.nome)+'</span></label>').join('');
  for(const [campo,key] of [['creditos','bs-creditos'],['credGrupo','bs-grupo-cred'],['repos','bs-repos'],['locCred','bs-loc']]){
    const el=document.getElementById(key);el.value=saldo(t,campo);el.closest('.field').hidden=(grupo==='locacao')!==(campo==='locCred');
  }
  document.getElementById('bs-remover').hidden=!b;
  document.getElementById('ov-banco-saldo').classList.add('on');
}
function filtrarMembrosBanco(){const q=document.getElementById('bs-busca').value.toLocaleLowerCase('pt-BR');document.querySelectorAll('#bs-membros label').forEach(el=>el.style.display=el.textContent.toLocaleLowerCase('pt-BR').includes(q)?'flex':'none');}
function trocarGrupoBanco(){if(_bancoEdicao)abrirBancoSaldo(_bancoEdicao.id,document.getElementById('bs-grupo').value);}
function assinaturaBancoSaldo(){
  return JSON.stringify(['bs-grupo','bs-modo','bs-creditos','bs-grupo-cred','bs-repos','bs-loc'].map(id=>document.getElementById(id).value)
    .concat([...document.querySelectorAll('input[name="bs-membro"]:checked')].map(el=>el.value).sort()));
}
function validarBancoSaldo(t,grupo,membros,modo,totais){
  if(!t||!ehAtivoAluno(t))return 'Escolha um titular ativo.';
  if(!['aulas','locacao'].includes(grupo)||!['pessoa','horario'].includes(modo))return 'Escolha o uso do saldo.';
  if(membros.length<2||!membros.includes(t.id))return 'Inclua o titular e pelo menos outro participante.';
  for(const id of membros){
    const a=DB.alunos.find(x=>x.id===id);if(!a)return 'Participante não encontrado.';
    const atual=bancoSaldo(a,grupo==='locacao'?'locCred':'creditos');
    if(atual&&atual.titular.id!==t.id)return a.nome+' já participa de outro saldo. Desvincule esse saldo primeiro.';
  }
  if(Object.values(totais).some(v=>!Number.isFinite(v)||Math.abs(v)>10000)||Number(totais.repos)<0)return 'Confira os totais. Reposição não pode ser negativa.';
  return '';
}
async function salvarBancoSaldo(remover){
  if(!ehDono())return;
  const ctx=_bancoEdicao;if(!ctx||ctx.salvando)return;
  const t=DB.alunos.find(x=>x.id===ctx.id),grupo=ctx.grupo;
  /* Outra sessão mexeu na nuvem: zerar e juntar saldos agora gravaria por cima
     do que ainda não foi conferido. Primeiro "Conferir diferenças". */
  if(_conflitoNuvem){toast('Outra sessão alterou os dados. Confira as diferenças (Mais → Segurança e dados) antes de mudar o saldo.');return;}
  if(JSON.stringify(DB)!==ctx.antes){toast('Os dados mudaram. Reabra o saldo para conferir antes de salvar.');return;}
  const campos=grupo==='locacao'?['locCred']:['creditos','credGrupo','repos'];
  const membros=[...document.querySelectorAll('input[name="bs-membro"]:checked')].map(x=>x.value);
  const modo=document.getElementById('bs-modo').value;
  const ids={creditos:'bs-creditos',credGrupo:'bs-grupo-cred',repos:'bs-repos',locCred:'bs-loc'};
  const totais=Object.fromEntries(campos.map(cp=>[cp,Number(document.getElementById(ids[cp]).value)]));
  const erro=!remover&&validarBancoSaldo(t,grupo,membros,modo,totais);if(erro){toast(erro);return;}
  const form=assinaturaBancoSaldo();
  const resumo=remover?'Desvincular o saldo? O total fica somente no titular; os outros participantes ficam com saldo próprio zero.':
    'Saldo compartilhado de '+t.nome+'\n\n'+membros.map(id=>'· '+DB.alunos.find(x=>x.id===id).nome).join('\n')+'\n\nTotal único: '+campos.map(cp=>CAMPO_LABEL[cp]+': '+fmtCred(totais[cp])).join(' · ')+
    '\n'+(modo==='horario'?'Uma baixa por horário quando fazem juntos.':'Cada presença usa o saldo comum.')+'\nOs saldos próprios dos outros participantes serão zerados. Estes números são o total disponível para todos, sem somar os cadastros.';
  if(!confirm(resumo+'\n\nUma versão será salva antes da alteração. Confirmar estes totais?'))return;
  ctx.salvando=true;const nuvem={espaco:espacoCadastro(),nuvemMuda:!!_nuvemMuda};
  try{
    let copiaOk=false;
    try{copiaOk=await guardarVersoes(ctx.antes);}catch(e){copiaOk=false;}
    if(!copiaOk||!ehDono()||_bancoEdicao!==ctx||DB!==ctx.banco||JSON.stringify(DB)!==ctx.antes||assinaturaBancoSaldo()!==form){toast('A cópia não foi confirmada ou a tela mudou. Reabra e confira os totais antes de salvar.');return;}
    if(_conflitoNuvem||(_nuvemMuda&&!nuvem.nuvemMuda)||nuvem.espaco!==espacoCadastro()||window._espacoTrocou){toast('A sessão ou a nuvem mudou durante a cópia. Nada foi alterado. Confira os dados e reabra o saldo.');return;}
    if(remover){delete t.bancosSaldos[grupo];}
    else{
      membros.filter(id=>id!==t.id).forEach(id=>{const a=DB.alunos.find(x=>x.id===id);campos.forEach(cp=>{if(Number(a[cp]))corrigirSaldo(a,cp,0,'Saldo próprio incorporado ao saldo compartilhado');});});
      campos.forEach(cp=>corrigirSaldo(t,cp,totais[cp],'Total compartilhado confirmado'));
      if(!t.bancosSaldos)t.bancosSaldos={};t.bancosSaldos[grupo]={membros,modo};
    }
    logAct('Saldo compartilhado '+(remover?'desvinculado':'configurado')+': '+t.nome+' · '+grupo);
    closeModal('ov-banco-saldo');persist();renderAll();if(fichaId)renderFicha();
    const depois=JSON.stringify(DB);
    toastDesfazer('Saldo compartilhado '+(remover?'desvinculado':'salvo'),()=>{
      if(JSON.stringify(DB)!==depois){toast('Houve novos lançamentos. Use a versão salva para conferir antes de desfazer.');return;}
      DB=JSON.parse(ctx.antes);persist();renderAll();if(fichaId)renderFicha();toast('Configuração desfeita');
    });
  }finally{ctx.salvando=false;}
}
function pintarPoliticaSaldoCad(){
  const legado=!creditosUnicos();
  ['a-repos-wrap','a-repos-regras'].forEach(id=>{document.getElementById(id).hidden=!legado;});
  const a=DB.alunos.find(x=>x.id===document.getElementById('a-id').value),t=titularSaldo(a,'repos');
  document.getElementById('a-repos-modalidade').value=t&&t.reposModalidade||'auto';
  document.getElementById('a-repos-validade').value=t&&t.reposValidade||'lotes';
  document.getElementById('a-repos-data').value=t&&t.reposUltimaFalta||'';
  ['creditos','credGrupo','repos','locCred'].forEach(cp=>{
    const id={creditos:'a-creditos',credGrupo:'a-credgrupo',repos:'a-repos',locCred:'a-loccred'}[cp];
    document.getElementById(id).readOnly=!!a&&titularSaldo(a,cp)!==a;
  });
  ['a-repos-modalidade','a-repos-validade','a-repos-data'].forEach(id=>document.getElementById(id).disabled=!legado||(!!a&&t!==a));
  document.getElementById('a-saldo-compartilhado').textContent=a?saldoCompartilhadoTxt(a):'';
}

function mover(a,campo,delta,motivo,ref,exato){
  if(!a||!campo)return 0;
  if(!exato&&campo==='credGrupo'&&unificado(titularSaldo(a,campo)))campo='creditos';
  delta=Number(delta)||0;
  const participante=a;
  const marca=(DB.presencas||[]).find(p=>p.k===ref);
  const saldoRefAtual=ref?movimentosDaMarca(a,ref).filter(m=>m.campo===campo).reduce((s,m)=>s+(Number(m.delta)||0),0):0;
  const movBanco=delta>0&&saldoRefAtual>=-1e-8?(DB.movs||[]).find(m=>ref&&(m.marcaRef===ref||(m.marcasRefs||[]).includes(ref))):null;
  if(marca&&marca.bancoRef)ref=marca.bancoRef;
  else if(movBanco)ref=movBanco.ref;
  /* Uma aula individual anterior ao vínculo devolve ao banco hoje visível.
     Uma aula que já saiu de banco conserva o titular original após desvincular. */
  const historico=ref?movimentosDaMarca(a,ref).filter(m=>m.campo===campo):[];
  const porTitular={};historico.forEach(m=>{porTitular[m.alunoId]=credExato((porTitular[m.alunoId]||0)+Number(m.delta));});
  const origem=historico.slice().reverse().find(m=>(porTitular[m.alunoId]||0)*delta<-1e-8);
  a=origem&&origem.alunoId!==participante.id?(DB.alunos.find(x=>x.id===origem.alunoId)||titularSaldo(a,campo)):titularSaldo(a,campo);
  const de=Number(a[campo])||0, para=credExato(de+delta);
  delta=credExato(para-de);a[campo]=para;
  if(delta===0)return para;
  if(!DB.movs)DB.movs=[];
  DB.movs.push({ts:Date.now(),alunoId:a.id,campo,delta,de,para,motivo:motivo||'—',ref:ref||'',...(participante.id!==a.id?{participanteId:participante.id}:{})});
  podarMovs(a.id);
  return para;
}
/* O extrato tem que caber no aparelho, então as linhas mais antigas saem. Mas
   sair NÃO pode mudar o total: o que é podado vira uma linha de resumo, campo
   a campo. Sem isso o extrato encolhia por baixo — as linhas mais velhas são
   as renovações, quase todas positivas — e a conferência passava a dizer que
   o saldo "não batia", oferecendo acertar o aluno para um número menor, às
   vezes negativo. O saldo estava certo; era o extrato que estava incompleto.

   Poda com folga: só corta acima do TETO e desce até MANTER, senão cada
   lançamento novo dispararia uma poda de uma linha só, sem parar. */
const MOVS_TETO=600, MOVS_MANTER=500;
function podarMovs(alunoId){
  const todas=DB.movs||[];
  const doAluno=todas.filter(m=>m.alunoId===alunoId);
  if(doAluno.length<=MOVS_TETO)return;
  /* A data e a ordem de TODOS os movimentos de reposição determinam a validade
     e o FIFO. Resumir esses movimentos mudaria os direitos do aluno. Referências
     ainda usadas por presenças (ou pelo banco de uma aula conjunta) também
     precisam continuar disponíveis ao estorno, e os lotes com data/validade
     própria (reposData) não podem perder a origem. (#281 + #279) */
  const refsEmUso=new Set((DB.presencas||[]).map(p=>p&&(p.bancoRef||p.k)).filter(Boolean));
  const refsProtegidas=new Set(doAluno.filter(m=>m.reposData||m.reposDataDesconhecida).map(m=>m.ref).filter(Boolean));
  /* Só créditos: depois da passagem, a ordem e a data das entradas de crédito
     dizem quando cada um vence (lotesCred). Esses movimentos não se resumem. */
  const posPassagem=m=>creditosUnicos()&&CAMPOS_CRED.includes(m.campo)&&(Number(m.ts)||0)>DB.creditosUnicos.ts;
  const podaveis=doAluno.filter(m=>m.campo!=='repos'&&!m.reposData&&!m.reposDataDesconhecida&&!refsEmUso.has(m.ref)&&!refsProtegidas.has(m.ref)&&!posPassagem(m));
  if(podaveis.length<=MOVS_TETO)return;
  const fora=podaveis.slice(0,podaveis.length-MOVS_MANTER);
  const soma={};
  fora.forEach(m=>{soma[m.campo]=(soma[m.campo]||0)+(Number(m.delta)||0);});
  const saiu=new Set(fora);
  DB.movs=todas.filter(m=>!saiu.has(m));
  const ts=(fora[fora.length-1]||{}).ts||Date.now();
  Object.keys(soma).forEach(campo=>{
    if(!soma[campo])return;
    const ja=DB.movs.find(m=>m.alunoId===alunoId&&m.campo===campo&&m.ref==='resumo');
    if(ja){ja.delta=(Number(ja.delta)||0)+soma[campo];ja.para=ja.delta;}
    else DB.movs.push({ts,alunoId,campo,delta:soma[campo],de:0,para:soma[campo],
                       motivo:'Saldo anterior (linhas antigas resumidas)',ref:'resumo'});
  });
}
function movsDe(alunoId,campo){
  return (DB.movs||[]).filter(m=>m.alunoId===alunoId&&(!campo||m.campo===campo));
}
/* O saldo que o extrato diz que deveria ser. */
function saldoPeloExtrato(a,campo){
  return credExato(movsDe(a.id,campo).reduce((s,m)=>s+(Number(m.delta)||0),0));
}
/* De que saldo sai cada tipo de marcação. Torneio não sai de saldo nenhum. */
/* A falta mora junto das presenças, com tipo "falta" e custo zero: assim ela
   viaja para a nuvem e volta pela mesma engrenagem, sem coleção nova. Mas ela
   NÃO é presença — quem conta aula tem que filtrar. Fica aqui em cima porque
   estornoPorRef(), logo abaixo, precisa dela. */
const ehFalta=p=>!!p&&p.tipo==='falta';
/* Cancelou avisando: preserva o crédito E sai do fechamento. Não gera
   reposição — o crédito simplesmente não foi gasto. Diferente da falta, aqui
   o estorno já aconteceu na hora de marcar, então este registro NÃO guarda
   origCusto: se guardasse, tirar a marca devolveria uma segunda vez. */
const ehAvisou=p=>!!p&&p.tipo==='avisou';
/* Falta e aviso são marcas, não presença: quem conta aula tem que filtrar. */
const ehMarca=p=>ehFalta(p)||ehAvisou(p);
const CAMPO_DA_PRESENCA={aula:'creditos',grupo:'credGrupo',reposicao:'repos',locacao:'locCred',torneio:null,falta:null,avisou:null};
const ROTULO_DEVOLVE={creditos:'Presença desmarcada',credGrupo:'Aula em grupo desmarcada',repos:'Reposição desmarcada',locCred:'Locação desmarcada'};
/* O que esta marcação REALMENTE tirou de cada saldo, lido do extrato pela
   chave. Recalcular pelo horário e pelo tipo de agora devolve errado quando a
   grade mudou (meia aula virou inteira) ou quando o slot deixou de ser grupo
   entre marcar e desmarcar — foi assim que aula de grupo voltou como crédito.
   Já devolvido soma zero e não devolve de novo. Sem extrato (aula antiga, já
   podada), vale o tipo e o custo gravados na própria presença. */
/* Pares de marcar/desmarcar que não fecham. Só acusa o que dá para PROVAR
   olhando os dois lados do mesmo par:

   A) devolveu num saldo e tirou de outro — aula de grupo voltando como
      crédito. Há resto positivo num saldo e negativo em outro;
   B) devolveu mais do que tirou no MESMO saldo — meia aula voltando inteira.

   O que NÃO é erro, e por isso não entra: devolução sem nenhum débito no
   extrato. Aula marcada antes de o extrato existir não tem débito nenhum
   gravado (o "Saldo inicial" já nasceu descontado), e aula muito antiga pode
   ter tido o débito podado — a conferência guarda 500 lançamentos por aluno.
   Nos dois casos a devolução foi legítima e o débito é que não está à vista.
   Tratar isso como crédito do nada cobrava do aluno uma aula que ele já tinha
   pago. Também não entra débito sem devolução: é aula consumida, ou chuva
   antiga, cuja devolução era lançada sem chave. */
function devolucoesTortas(a,pres){
  const porRef={};
  movsDe(a.id).forEach(m=>{
    if(!m.ref)return;
    /* A passagem para só créditos grava todos os seus lançamentos com a mesma
       chave (reposição −N e crédito +N, mais as correções): não é aula marcada
       e desmarcada. Sem isto, cada aluno que passou aparecia como "devolução
       que não fecha" (conferência de 30/11). */
    if(String(m.ref).indexOf('passagem-')===0)return;
    const d=Number(m.delta)||0; if(!d)return;
    const r=(porRef[m.ref]=porRef[m.ref]||{soma:{},debitou:{}});
    const cp=(m.campo==='credGrupo'&&unificado(a))?'creditos':m.campo;
    r.soma[cp]=(r.soma[cp]||0)+d;
    if(d<0)r.debitou[cp]=true;
  });
  const torto=[];
  Object.keys(porRef).forEach(ref=>{
    const {soma,debitou}=porRef[ref];
    const resto={};
    Object.keys(soma).forEach(cp=>{const v=Math.round(soma[cp]*100)/100;if(v)resto[cp]=v;});
    const pos=Object.keys(resto).filter(cp=>resto[cp]>0);
    const neg=Object.keys(resto).filter(cp=>resto[cp]<0);
    if(!pos.length)return;                       // sem sobra, nada a acusar
    const cruzado=neg.length>0;                  // (A) saiu de um saldo, voltou noutro
    const demais=pos.filter(cp=>debitou[cp]);    // (B) voltou mais do que saiu, no mesmo saldo
    if(cruzado)      Object.keys(resto).forEach(cp=>torto.push({ref,campo:cp,resto:resto[cp]}));
    else if(demais.length) demais.forEach(cp=>torto.push({ref,campo:cp,resto:resto[cp]}));
  });
  return torto;
}
function estornoPorRef(a,k,reg){
  if(reg&&reg.bancoRef){
    if((DB.presencas||[]).some(p=>p!==reg&&p.bancoRef===reg.bancoRef&&!ehAvisou(p)))return {};
    k=reg.bancoRef;
  }
  const saiu={};
  movimentosDaMarca(a,k).forEach(m=>{if(!k)return;
    saiu[m.campo]=(saiu[m.campo]||0)+(Number(m.delta)||0);
  });
  const dev={};let achou=false;
  Object.keys(saiu).forEach(c=>{if(saiu[c]<0){dev[c]=-saiu[c];achou=true;}});
  if(achou)return dev;
  if(reg&&!Object.keys(saiu).length){
    /* Numa falta o tipo e o custo de verdade ficam em origTipo/origCusto: o
       registro em si vale zero, porque a falta não debita nada por conta
       própria — ela apenas deixa de pé o débito da presença. */
    const ehF=ehFalta(reg);
    const campo=CAMPO_DA_PRESENCA[(ehF?reg.origTipo:(reg.tipo||reg.modo))||'aula'];
    const custo=Number(ehF?reg.origCusto:reg.custo);
    if(campo&&custo>0)return {[campo]:custo};
  }
  return {};
}
/* Levar um saldo a um valor exato deixando extrato e saldo iguais no fim.
   Não dá para fazer isso com mover(): ele soma o delta ao saldo E ao extrato,
   então a própria correção reabriria a diferença que veio consertar. Aqui o
   delta é calculado contra o EXTRATO e o saldo é escrito direto. */
function corrigirSaldo(a,campo,alvo,motivo){
  if(!a||!campo)return;
  alvo=credExato(alvo);
  const soma=saldoPeloExtrato(a,campo), de=Number(a[campo])||0;
  if(!DB.movs)DB.movs=[];
  DB.movs.push({ts:Date.now(),alunoId:a.id,campo,delta:alvo-soma,de,para:alvo,
                motivo:motivo||'Correção',ref:'ajuste'});
  a[campo]=alvo;
  podarMovs(a.id);
}
/* ===== REPOSIÇÕES: idade, validade e teto de desconto =====
   A reposição vale 4 meses. Não existe campo de data nela — mas todo movimento
   passa por mover(), que carimba o ts no extrato. Então a idade sai do extrato:
   os deltas positivos são os lotes, os negativos consomem sempre o lote mais
   velho primeiro (FIFO), e o que sobra é o saldo com data de nascimento. */
const REPOS_VALIDADE=4;   // meses
function mesesEntre(m1,m2){
  if(!m1||!m2)return 0;
  const a=String(m1).split('-'),b=String(m2).split('-');
  return (Number(b[0])-Number(a[0]))*12+(Number(b[1])-Number(a[1]));
}
function lotesRepos(a){
  if(!a)return [];
  a=titularSaldo(a,'repos');
  const movs=movsDe(a.id,'repos').slice().sort((x,y)=>(x.ts||0)-(y.ts||0));
  const lotes=[];
  movs.forEach(m=>{
    const d=Number(m.delta)||0;
    if(d>0){lotes.push({mes:mesDoTs(m.ts),qtd:d,ref:m.ref||''});return;}
    let falta=-d;
    /* "Desfazer" de uma reposição anotada à mão tira o MESMO lote que ela
       criou — pelo FIFO sairia o mais velho e o recém-anotado ficaria valendo
       4 meses no lugar dele. Só vale para a chave "anot-": nenhum saldo
       antigo muda de idade por causa disto. */
    if(String(m.ref||'').indexOf('anot-')===0){
      const lt=lotes.find(l=>l.ref===m.ref&&l.qtd>0);
      if(lt){const t=Math.min(lt.qtd,falta);lt.qtd-=t;falta-=t;}
    }
    for(let i=0;i<lotes.length&&falta>0;i++){    // gasta o mais velho primeiro
      const t=Math.min(lotes[i].qtd,falta);
      lotes[i].qtd-=t;falta-=t;
    }
  });
  const vivos=lotes.filter(l=>l.qtd>0);
  /* Saldo que o extrato não explica (aluno de antes do extrato existir): entra
     como lote SEM data e nunca vence — apagar saldo que ninguém datou seria pior
     do que deixá-lo valendo. */
  let dif=(Number(a.repos)||0)-vivos.reduce((t,l)=>t+l.qtd,0);
  if(dif>0)vivos.unshift({mes:null,qtd:dif});
  else if(dif<0){                                // extrato acima do saldo: apara do mais novo
    let sobra=-dif;
    for(let i=vivos.length-1;i>=0&&sobra>0;i--){
      const t=Math.min(vivos[i].qtd,sobra);
      vivos[i].qtd-=t;sobra-=t;
    }
  }
  return vivos.filter(l=>l.qtd>0);
}
function dataReposValida(dk){return dataValida(dk)&&dKey(new Date(dk+'T12:00:00'))===dk;}
function somarMesesData(dk,n){
  if(!dataReposValida(dk))return '';
  const [y,m,d]=dk.split('-').map(Number),fim=new Date(y,m-1+n+1,0).getDate();
  return dKey(new Date(y,m-1+n,Math.min(d,fim),12));
}
function ultimaFaltaRepos(a){
  a=titularSaldo(a,'repos');if(!a)return '';
  const datas=[a.reposUltimaFalta||''];
  (a.reposFaltas||[]).filter(f=>dataReposValida(f.data)&&(DB.agenda.eventos||[]).some(e=>e.id===f.ref&&ehEventoChuva(e))).forEach(f=>datas.push(f.data));
  const ms=movsDe(a.id,'repos');
  ms.filter(m=>m.reposData&&dataReposValida(m.reposData)&&Number(m.delta)>0).forEach(m=>{
    if(ms.filter(x=>x.ref===m.ref).reduce((t,x)=>t+(Number(x.delta)||0),0)>1e-7)datas.push(m.reposData);
  });
  const confirmada=datas.filter(dataReposValida).sort().pop()||'';
  /* A data da anotação é só o limite superior da falta sem data. Uma falta
     confirmada posterior pode ser a última, sem datar retroativamente a antiga. */
  const semData=ms.filter(m=>m.reposDataDesconhecida&&ms.filter(x=>x.ref===m.ref).reduce((t,x)=>t+(Number(x.delta)||0),0)>1e-7);
  if(semData.some(m=>!confirmada||!Number(m.ts)||!Number.isFinite(new Date(Number(m.ts)).getTime())||dKey(new Date(Number(m.ts)))>confirmada))return '';
  return confirmada;
}
function vencimentoRepos(a){return somarMesesData(ultimaFaltaRepos(a),REPOS_VALIDADE);}
function reposPorIdade(a,mesRef){
  a=titularSaldo(a,'repos');
  if(a&&a.reposValidade==='ultima-falta'){
    const qtd=Math.max(0,Number(a.repos)||0),vence=vencimentoRepos(a);
    const hoje=mesRef?(mesRef.length===7?mesRef+'-01':mesRef):dKey(new Date());
    const exp=!!vence&&hoje>vence;
    return {validas:exp?0:qtd,vencidas:exp?qtd:0,vencendo:!exp&&vence&&vence<=somarMesesData(hoje,1)?qtd:0};
  }
  const ref=mesRef||mesReal();
  let validas=0,vencidas=0,vencendo=0;
  lotesRepos(a).forEach(l=>{
    if(!l.mes){validas+=l.qtd;return;}
    const idade=mesesEntre(l.mes,ref);
    if(idade>=REPOS_VALIDADE)vencidas+=l.qtd;
    else{validas+=l.qtd;if(idade===REPOS_VALIDADE-1)vencendo+=l.qtd;}
  });
  return {validas,vencidas,vencendo};
}
function prazoReposTxt(a){const t=titularSaldo(a,'repos');return t&&t.reposValidade==='ultima-falta'?(vencimentoRepos(a)?'até '+vencimentoRepos(a).split('-').reverse().join('/'):'sem data confirmada'):'no fim do mês';}
function reposValidas(a){return reposPorIdade(a).validas;}
function reposVencidas(a){return reposPorIdade(a).vencidas;}
function reposVencendo(a){return reposPorIdade(a).vencendo;}
/* Tira do saldo o que passou dos 4 meses. A virada do mês faz isso uma vez por
   mês, mas quem consome reposição chama antes também: sem isso o FIFO gastaria
   justamente a mais velha — a vencida — em vez de deixá-la morrer. */
function purgarReposVencidas(a){
  const v=reposVencidas(a);
  if(v>0)mover(a,'repos',-v,'Reposição vencida (4 meses)');
  return v;
}
/* ===== Só créditos (desde dezembro de 2026, decisões do João em 13/11) =====
   Não existe mais reposição: a aula não feita continua como crédito e cada
   crédito vale 6 meses, contados do mês em que entrou (os mais antigos saem
   primeiro). A troca é uma ferramenta que o João aciona UMA vez em
   "Passar para só créditos": versão salva antes, tudo no extrato com a mesma
   chave, desfazer. Até lá nada muda. Depois dela, a renovação soma o pacote ao
   que sobrou e a virada não converte nada. Cada crédito continua no seu tipo
   (particular, grupo, locação). Ver ferramentas/CREDITOS-FIXOS-IMPLANTACAO.md. */
const CRED_VALIDADE=6;                                   // meses
const CAMPOS_CRED=['creditos','credGrupo','locCred'];
const CRED_NOME={creditos:'particular',credGrupo:'grupo',locCred:'locação'};
function creditosUnicos(){return !!(typeof DB!=='undefined'&&DB&&DB.creditosUnicos&&DB.creditosUnicos.ts);}
const MES_SO_CREDITOS='2026-12';
/* A partir de dezembro, renovar ou virar o mês do jeito antigo transformaria a
   sobra em reposição. Até o João passar para só créditos, essas telas mandam
   para a passagem. */
function precisaPassagem(){return !creditosUnicos()&&mesReal()>=MES_SO_CREDITOS;}
function avisarPassagem(){alert('🧮 Antes de virar o mês e renovar, passe para só créditos.\n\nA sobra de novembro e as aulas antigas guardadas viram crédito, sem perder nenhuma. Você confere aluno por aluno antes.');abrirPassagem();}
function somarMesKey(m,n){let [y,mm]=String(m).split('-').map(Number);mm+=n;while(mm>12){mm-=12;y++;}while(mm<1){mm+=12;y--;}return y+'-'+String(mm).padStart(2,'0');}
function fimDoMesKey(m){const [y,mm]=String(m).split('-').map(Number);return dKey(new Date(y,mm,0,12));}
/* Entrou no mês M: vale até o último dia de M+5 (dezembro → 31 de maio). */
function venceCredito(mes){return fimDoMesKey(somarMesKey(mes,CRED_VALIDADE-1));}
function dataCurta(dk){const p=String(dk||'').split('-');return p.length===3?p[2]+'/'+p[1]:'';}
/* Lotes de um saldo depois da passagem: os da passagem (com a data de origem)
   + o extrato dali em diante. Entrada vira lote do mês em que entrou; saída
   gasta o lote mais velho primeiro; saída sem lote é aula devendo, e a próxima
   entrada paga a dívida antes de virar lote. O saldo manda: o que o extrato
   não explica entra com o mês da passagem; o que passa do saldo sai do mais novo. */
function lotesCred(a,campo){
  a=titularSaldo(a,campo);if(!a||!creditosUnicos())return [];
  const U=DB.creditosUnicos;
  const lotes=((a.lotesCred||{})[campo]||[]).map(l=>({mes:l.mes,qtd:Number(l.qtd)||0})).sort((x,y)=>String(x.mes).localeCompare(String(y.mes)));
  let divida=0;
  movsDe(a.id,campo).filter(m=>(Number(m.ts)||0)>U.ts).sort((x,y)=>(x.ts||0)-(y.ts||0)).forEach(m=>{
    let d=Number(m.delta)||0;
    if(d>0){const pg=Math.min(divida,d);divida=credExato(divida-pg);d=credExato(d-pg);
      if(d>0)lotes.push({mes:m.mesOrigem||mesDoTs(m.ts),qtd:d});return;}
    let falta=-d;
    for(let i=0;i<lotes.length&&falta>1e-9;i++){const t=Math.min(lotes[i].qtd,falta);lotes[i].qtd=credExato(lotes[i].qtd-t);falta=credExato(falta-t);}
    if(falta>1e-9)divida=credExato(divida+falta);
  });
  let vivos=lotes.filter(l=>l.qtd>1e-9);
  const dif=credExato(Math.max(0,Number(a[campo])||0)-vivos.reduce((t,l)=>t+l.qtd,0));
  if(dif>0)vivos.push({mes:U.desde,qtd:dif});
  else if(dif<0){let s=-dif;for(let i=vivos.length-1;i>=0&&s>1e-9;i--){const t=Math.min(vivos[i].qtd,s);vivos[i].qtd=credExato(vivos[i].qtd-t);s=credExato(s-t);}
    vivos=vivos.filter(l=>l.qtd>1e-9);}
  return vivos.sort((x,y)=>String(x.mes).localeCompare(String(y.mes)));
}
function creditosVencidos(a,campo,mesRef){
  const ref=mesRef||mesReal();
  return credExato(lotesCred(a,campo).filter(l=>mesesEntre(l.mes,ref)>=CRED_VALIDADE).reduce((t,l)=>t+l.qtd,0));
}
/* O próximo vencimento de um aluno (todos os tipos ou os pedidos), já sem os vencidos. */
function proximoVencimento(a,campos){
  const ref=mesReal();let mes=null,qtd=0;
  (campos||CAMPOS_CRED).forEach(cp=>lotesCred(a,cp).filter(l=>mesesEntre(l.mes,ref)<CRED_VALIDADE).forEach(l=>{
    if(mes===null||String(l.mes)<String(mes)){mes=l.mes;qtd=l.qtd;}else if(l.mes===mes)qtd=credExato(qtd+l.qtd);}));
  return mes?{qtd,data:venceCredito(mes)}:null;
}
function vencimentoTxt(a,campos){const v=proximoVencimento(a,campos);return v?(fmtCred(v.qtd)+' vence'+(v.qtd>1?'m':'')+' em '+dataCurta(v.data)):'';}
/* Tira do saldo o que passou dos 6 meses, com registro no extrato. A virada
   faz isso uma vez por mês; o ✓ faz antes de gastar, para o lote vencido não
   ser usado no lugar de um válido. */
function vencerCreditos(a){
  if(!creditosUnicos()||!a)return 0;
  let tot=0;
  CAMPOS_CRED.forEach(cp=>{const t=titularSaldo(a,cp);const v=creditosVencidos(t,cp);if(v>0){mover(t,cp,-v,'Crédito vencido (6 meses)','',true);tot=credExato(tot+v);}});
  return tot;
}
function ensureFields(){
  if(!DB.movs)DB.movs=[];
  if(!DB.histMes)DB.histMes={};   // faturamento dos meses de antes do app

  if(!Array.isArray(DB.anosArquivados))DB.anosArquivados=[];
  if(!DB.presencas)DB.presencas=[];
  if(!DB.compromissos)DB.compromissos=[];
  if(!DB.locacaoOnly)DB.locacaoOnly=[];
  if(DB.locacaoOnly.join()==='12:00,13:00,14:00,14:30,15:00,15:30')DB.locacaoOnly=[];
  if(!DB.horarioCfg){DB.horarioCfg={};for(let d=0;d<7;d++){DB.horarioCfg[d]={};HORAS.forEach(h=>{DB.horarioCfg[d][h]=modoPadrao({getDay:()=>d},h);});}}
  if(DB.horarioVer!==2){DB.horarioCfg={};for(let d=0;d<7;d++){DB.horarioCfg[d]={};HORAS.forEach(h=>{DB.horarioCfg[d][h]=modoPadrao({getDay:()=>d},h);});}DB.horarioVer=2;}
  if(!DB.horarioData)DB.horarioData={};
  /* 'prof' era a quarta opção exclusiva e queria dizer "esta hora não é minha,
     é do professor". Virou alternador: a hora passa a ser fechada para mim E
     liberada para ele — que é exatamente o que ela significava. */
  if(!DB.horarioProf)DB.horarioProf={};
  if(!DB.horarioProfData)DB.horarioProfData={};
  [[DB.horarioCfg,DB.horarioProf],[DB.horarioData,DB.horarioProfData]].forEach(([de,para])=>{
    Object.keys(de||{}).forEach(k=>{
      Object.keys(de[k]||{}).forEach(h=>{
        if(de[k][h]==='prof'){(para[k]=para[k]||{})[h]=1;de[k][h]='fechado';}
      });
    });
  });
  if(DB.mesCreditos===undefined){const _d=new Date();DB.mesCreditos=_d.getFullYear()+'-'+String(_d.getMonth()+1).padStart(2,'0');}
  if(DB.aviso===undefined)DB.aviso='';
  if(DB.termo===undefined)DB.termo='';
  if(DB.termoVer===undefined)DB.termoVer=0;
  if(DB.pix===undefined)DB.pix='';
  if(DB.pixNome===undefined)DB.pixNome='';
  if(DB.pixCidade===undefined)DB.pixCidade='';
  if(DB.pixTipo===undefined)DB.pixTipo='celular';
  if(DB.cardLink===undefined)DB.cardLink='';
  if(!DB.snapAlunos)DB.snapAlunos={};
  if(!Array.isArray(DB.profs))DB.profs=[];     // versão Pro: professores da academia
  if(!Array.isArray(DB.chuvas))DB.chuvas=[];   // horários cancelados por chuva, p/ avisar os alunos
  if(!DB.precos)DB.precos={avulsaPart:170,avulsaGrupo:95,locacao:70};
  if(DB.precos.planilha===undefined)DB.precos.planilha=0;   // 0 = ainda não definido
  if(DB.precos.kids===undefined)DB.precos.kids=0;
  if(!DB.grupoPreco)DB.grupoPreco={dupla:90,trio:85,quarteto:80};
  ensureTorneios();
  // registra o nº de alunos cadastrados no mês atual (histórico para os gráficos)
  const mkAtual=new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0');
  if(DB.snapAlunos[mkAtual]!==DB.alunos.length){DB.snapAlunos[mkAtual]=DB.alunos.length;}
  let changed=false;
  if(DB.precos&&DB.precos.personal===undefined){DB.precos.personal=130;changed=true;}
  // migração de preços de grupo: valores antigos padrão → tabela atual (90/85/80).
  // Só mexe se os valores forem exatamente os padrões antigos (não toca em valor personalizado).
  {
    const g=DB.grupoPreco;
    const antigo=(g&&((g.dupla===85&&g.trio===80&&g.quarteto===75)||(g.dupla===95&&g.trio===90&&g.quarteto===85)));
    if(antigo){DB.grupoPreco={dupla:90,trio:85,quarteto:80};changed=true;}
  }
  // migração ÚNICA do valor por aula nos perfis (roda 1 vez; depois o João edita individualmente):
  // Particular R$160 · Personal R$130 · Dupla R$90 · Trio R$85 · Quarteto R$80 · Grupo antigo não mexe.
  if(!DB.migValorAula0704){
    const tab={Particular:160,Personal:130,Dupla:90,Trio:85,Quarteto:80};
    DB.alunos.forEach(a=>{const v=tab[a.tipo];if(v&&a.valorAula!==v){a.valorAula=v;changed=true;}});
    DB.migValorAula0704=true;changed=true;
  }
  DB.alunos.forEach(a=>{
    if(a.diaVenc==null){a.diaVenc=10;changed=true;}
    if(a.locCred===undefined){a.locCred=0;changed=true;}
    if(a.credGrupo===undefined){a.credGrupo=0;changed=true;}      // saldo de aulas em GRUPO
    if(a.planoGrupo===undefined){a.planoGrupo=0;changed=true;}    // 0 = sem parte em grupo
    if(a.grupoTipo===undefined){a.grupoTipo='';changed=true;}     // Dupla | Trio | Quarteto
    if(!Array.isArray(a.avaliacoes)){a.avaliacoes=[];changed=true;}
    if(!Array.isArray(a.registros)){a.registros=[];changed=true;}
    // abre o extrato com o saldo de hoje. Não dá para reconstruir o passado —
    // as renovações nunca foram registradas — e histórico inventado seria pior
    // que histórico que começa agora e é confiável.
    if(!a.extratoAberto){
      ['creditos','credGrupo','repos','locCred'].forEach(c=>{
        const v=Number(a[c])||0;
        if(!v)return;                 // saldo zero não precisa de linha: 0 já bate com 0
        if(!DB.movs)DB.movs=[];
        DB.movs.push({ts:Date.now(),alunoId:a.id,campo:c,delta:v,de:0,para:v,motivo:'Saldo inicial',ref:'abertura'});
      });
      a.extratoAberto=true;changed=true;
    }
    if(!a.codigo){
      let c;do{c=genCode();}while(DB.alunos.some(x=>x.codigo===c));
      a.codigo=c;changed=true;
    }
  });
  return changed;
}

async function load(){
  setSave('carregando…');
  // se houver sessão salva, ela precisa estar de pé ANTES da primeira leitura
  try{await esperarAuth();}catch(e){}
  // tira as versões antigas do localStorage antes de qualquer coisa: é o que
  // devolve espaço ao banco principal
  try{await migrarVersoesParaIdb();}catch(e){}
  const localRaw=lsGet(KEY);
  let cloudRaw=null,leituraPartes=null;
  if(hasCloud()){
    // Duas consultas independentes em paralelo: uma rede lenta não soma os
    // dois tempos de espera. Ainda aguardamos ambas antes de escolher a cópia.
    const leituras=await Promise.allSettled([cloudGet(KEY),lerRetratoPartes()]);
    if(leituras[0].status==='fulfilled')cloudRaw=leituras[0].value;
    leituraPartes=leituras[1];
  }
  // formato novo (partes) tem preferência; o blob antigo fica de reserva
  let partes=null;
  if(hasCloud()){
    try{
      const d=await lerPartes(leituraPartes);
      if(d){
        const rBlob=cloudRaw?resumoBanco(cloudRaw):null, rPar=resumoBanco(JSON.stringify(d));
        // só confia nas partes se elas não vierem MENORES que a reserva
        if(!rBlob||!rPar||Number(d.savedAt||0)>=tsOf(cloudRaw||'{}')||(rPar.alunos>=rBlob.alunos&&rPar.lancamentos>=rBlob.lancamentos)){
          // A data das partes é a confirmação atômica, sem herdar a data da reserva.
          partes=JSON.stringify(d);
        }
      }
    }catch(e){}
  }
  if(partes){
    cloudRaw=partes;
    // A reserva pode falhar sem invalidar a leitura confirmada das partes.
    lastCloudError='';_nuvemMuda=false;
  }
  // usa a versão mais recente entre aparelho e nuvem
  let chosen=null,rejeitada=null;
  if(cloudRaw&&localRaw){
    const localMaisNovo=tsOf(localRaw)>tsOf(cloudRaw);
    chosen=localMaisNovo?localRaw:cloudRaw;
    rejeitada=localMaisNovo?cloudRaw:localRaw;
  }
  else chosen=cloudRaw||localRaw;
  // Uma edição offline conserva a base anterior. Se outra sessão mudou a
  // nuvem, a cópia local fica visível e o envio é bloqueado para conferência.
  let travadoAoAbrir=false;
  const checkpoint=metaProtecao().base||'';
  const pendenteAoAbrir=!!(localRaw&&salvouSemNuvem());
  // A marca persiste entre aberturas; a fila em memória também precisa voltar.
  // Sem isto, abrir offline deixa a edição no aparelho sem nenhuma retentativa.
  if(pendenteAoAbrir)cloudPending=true;
  let conflitoAoAbrir=false;
  const localSemBaseConfirmada=!!(localRaw&&cloudRaw&&chosen===localRaw&&!pendenteAoAbrir
    &&conteudoBancoConferivel(localRaw)!==conteudoBancoConferivel(cloudRaw));
  if((pendenteAoAbrir||localSemBaseConfirmada)&&cloudRaw){
    conflitoAoAbrir=localSemBaseConfirmada||!checkpoint||!_basePartesLida||checkpoint!==_basePartesAssinatura;
    chosen=localRaw;rejeitada=null;travadoAoAbrir=conflitoAoAbrir;
  }
  // Quando existe uma base verificada, resolva a divergência antes de abrir
  // qualquer aviso. Sem prova de origem, nunca escolha só pela hora do iPhone.
  let reconciliadoAoAbrir=false;
  if(localRaw&&partes&&_basePartes){
    try{
      const base=checkpoint===_basePartesAssinatura?_basePartes:await lerBaseSincronizacao(checkpoint);
      const local=JSON.parse(localRaw),remoto=JSON.parse(partes);
      const b=base&&bancoDasPartes(base);
      const novo=conteudoBancoConferivel(local)===conteudoBancoConferivel(remoto)?remoto:
        b&&(pendenteAoAbrir||conteudoBancoConferivel(local)===conteudoBancoConferivel(b))&&reconciliarBancoSync(b,local,remoto);
      if(novo&&!sumiuPresencaComDebito(local,novo)&&!sumiuPresencaComDebito(remoto,novo)){
        const json=JSON.stringify(novo);
        const diferente=conteudoBancoConferivel(local)!==conteudoBancoConferivel(novo);
        if(!diferente||await guardarDuasCopiasConferidas(KEY,localRaw,partes)){
          chosen=json;rejeitada=null;travadoAoAbrir=false;conflitoAoAbrir=false;reconciliadoAoAbrir=true;
          cloudPending=conteudoBancoConferivel(novo)!==conteudoBancoConferivel(remoto);
          if(lsSet(KEY,json)){
            marcarSemNuvem(cloudPending);
            await guardarBaseSincronizacao(_basePartes,_basePartesAssinatura);
            guardarMetaProtecao({base:_basePartesAssinatura});
          }else{chosen=localRaw;travadoAoAbrir=true;conflitoAoAbrir=true;reconciliadoAoAbrir=false;cloudPending=true;}
        }
      }
    }catch(e){}
  }
  /* A cópia mais recente pode ser a MENOR: foi assim que sumiram lançamentos.
     Quando a escolhida tem menos dado que a descartada, ele decide — e até
     decidir o app NÃO grava nada, porque era o persist() automático logo abaixo
     que carimbava a data de agora na cópia atrasada e apagava a boa. */
  let travado=travadoAoAbrir;
  if(chosen&&rejeitada){
    const a=resumoBanco(chosen), b=resumoBanco(rejeitada);
    /* Dois motivos para parar e perguntar em vez de adotar sozinho:

       1. A escolhida tem MENOS dado que a descartada. Foi assim que sumiram
          lançamentos.
       2. A escolhida é a do APARELHO e ela foi salva sem a nuvem confirmar.
          Nesse caso a data é de agora mas o conteúdo pode ser velho — foi
          assim que voltaram nomes de aluno que não treinam mais. Repare que
          essa cópia costuma ser a MAIOR, então o aviso 1 não a pegava.

       Nos dois casos o app NÃO grava nada até você decidir: era o persist()
       automático logo abaixo que carimbava a data de agora na cópia atrasada e
       apagava a boa. */
    const semNuvem=salvouSemNuvem();
    const motivo=motivoParaPerguntar(a,b,chosen===localRaw,semNuvem)
      ||(sumiuPresencaComDebito(rejeitada,chosen)?'presenca':'');
    const desconfiada=(motivo==='semNuvem');
    if(motivo&&partes&&_basePartes){
      chosen=localRaw;rejeitada=null;travado=true;conflitoAoAbrir=true;cloudPending=true;
    }else if(motivo){
      const qualEscolhida=(chosen===cloudRaw)?'nuvem':'aparelho';
      const qualOutra=(chosen===cloudRaw)?'aparelho':'nuvem';
      /* Qual delas recomendar muda conforme o motivo: no caso 1 a maior é a
         boa; no caso 2 a do aparelho é que está sob suspeita, então a
         recomendada é a da nuvem. */
      const porque=desconfiada
        ? ('A cópia do APARELHO foi salva em '+new Date(semNuvem).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
           +' sem a nuvem confirmar.\nEla tem data nova, mas o conteúdo pode estar atrasado.')
        : (motivo==='presenca'
            ?'A cópia mais recente perdeu pelo menos uma presença, mas manteve o desconto dessa aula no extrato.'
            :'A mais recente ('+qualEscolhida+') tem MENOS dados que a outra.');
      const recomendada=desconfiada?'nuvem':qualOutra;
      const msg='⚠️ ATENÇÃO — as duas cópias estão diferentes\n\n'
        +porque+'\n\n'
        +qualEscolhida.toUpperCase()+' (mais recente)\n'+descreveResumo(a)+'\n\n'
        +qualOutra.toUpperCase()+'\n'+descreveResumo(b)+'\n\n'
        +'OK = usar a da '+recomendada.toUpperCase()+' (a recomendada).\n'
        +'Cancelar = usar a outra.\n\n'
        +'Nada é gravado até você escolher, e dá para trocar depois em '
        +'Mais → Versões salvas.';
      const querOutra=(recomendada===qualOutra);
      if(confirm(msg)===querOutra){chosen=rejeitada;}
      travado=true;   // seja qual for a escolha, não grava sozinho neste boot
      marcarSemNuvem(false);   // a dúvida foi resolvida: a marca não vale mais
    }
  }
  /* cloudGet devolve null tanto para "a nuvem não tem nada" quanto para "a
     nuvem não respondeu" — e a diferença aqui vale um banco inteiro.

     Subir a cópia do aparelho porque a nuvem está VAZIA é certo: é a primeira
     vez. Subir porque ela NÃO RESPONDEU é sobrescrever o bom com o atrasado —
     e, como persist() carimba a data de agora, a cópia atrasada vira "a mais
     recente" e passa a ganhar de todas as próximas.

     Isso fica pior com dois endereços (Pages e Netlify) apontando para o mesmo
     banco: cada endereço tem o SEU armazenamento no celular. Abrir aquele que
     você não usa há semanas traz de volta a cópia daquela época — foi assim
     que reapareceram nomes de aluno que não treinam mais. */
  const nuvemRespondeu=hasCloud()&&!_nuvemMuda&&!lastCloudError;
  if(hasCloud()&&!nuvemRespondeu&&!cloudRaw&&localRaw){
    travado=true;               // abriu pela cópia do aparelho sem poder conferir
    _abriuSemConferir=true;
  }
  if(chosen){try{DB=JSON.parse(chosen);}catch(e){}}
  setSave(hasCloud()?'✓ pronto':'⚠ só no aparelho','ok');
  let dirty=false;
  /* A grade-semente é a do João, com os nomes dos alunos dele. Um professor
     que abre o app pela primeira vez tem de começar com a agenda em branco —
     senão veria a semana da academia como se fosse dele. */
  /* ===== A grade-semente e uma arma carregada =====
     seedAgenda() e a forma da semana de quando o app nasceu (hoje sem nomes), e TODA marcacao sem alunoId. Ela existe so para um espaco
     NOVO nao abrir com a tela vazia.

     O estrago: apagar e recolocar o atalho na Tela de Inicio limpa o
     armazenamento do site. Se a nuvem nao respondesse naquele instante, o app
     nao achava agenda nenhuma, montava esta grade, marcava dirty e GRAVAVA —
     por cima do banco na nuvem e por cima da publicacao que o app do aluno le.
     Voltavam alunos que ja pararam, horarios antigos, e nenhuma marcacao tinha
     o botao de presenca, porque a semente nao tem alunoId.

     Agora ela so entra quando a nuvem RESPONDEU e disse que nao ha nada. Sem
     essa certeza o app nao inventa agenda e nao grava. */
  if(!DB.agenda){
    const espacoNovoDeVerdade=nuvemRespondeu&&!cloudRaw&&!localRaw;
    if(!ehDono()){DB.agenda={fixos:[],eventos:[],excecoes:[]};dirty=true;}
    else if(espacoNovoDeVerdade){DB.agenda=seedAgenda();dirty=true;}
    else{
      DB.agenda={fixos:[],eventos:[],excecoes:[]};
      travado=true;_abriuSemConferir=true;_semDados=true;
    }
  }
  if(ensureFields())dirty=true;
  if(checarViradaMes())dirty=true;   // só detecta e avisa — a conversão espera você confirmar
  CARREGADO=true;                           // a partir daqui pode gravar
  if(conflitoAoAbrir)registrarConflitoNuvem(_basePartes);
  else if(_basePartesLida&&!salvouSemNuvem()&&!travado){
    if(_basePartes&&conteudoBancoConferivel(DB)===conteudoBancoConferivel(bancoDasPartes(_basePartes)))await guardarBaseSincronizacao(_basePartes,_basePartesAssinatura);
    guardarMetaProtecao({base:_basePartesAssinatura});
  }
  try{pintarModo();}catch(e){}              // diz de quem é o app que abriu
  if(!ehDono()){buscarNomeProf();conferirAcessoProf();}   // e com que nome — ou se nem devia estar aqui
  checarPortaEntrada();                     // e, se ninguém se identificou, para aqui
  conferirVersao();                         // este endereço está atualizado?
  try{conferirEndereco();}catch(e){}        // e é o endereço de sempre?
  if(_semDados){try{telaSemNuvem();}catch(e){}}   // sem dado e sem nuvem: não abre
  else{try{conferirSemente();}catch(e){}}         // agenda com cara de semente: avisa
  if(travado){setSave(_abriuSemConferir?'⚠ abriu sem falar com a nuvem ⓘ':'⚠ confira os dados antes de salvar','err');}
  else if(dirty||!chosen||cloudPending||(!reconciliadoAoAbrir&&pendenteAoAbrir)||(nuvemRespondeu&&!cloudRaw&&localRaw))persist();
  else{
    if(chosen&&cloudRaw&&conteudoBancoConferivel(chosen)===conteudoBancoConferivel(cloudRaw))lsSet(KEY,JSON.stringify(DB));
    publish();
  }
  renderAll();
  try{HIST.prev=snapDB();}catch(e){}
  syncRequests(true);
  lerMapaQuadra();                 // o que os outros já ocupam na quadra
  publicarMapaQuadra();            // e o que eu ocupo
  publicarAgendaProf();            // e o que marquei no nome dos professores
  lerAgendaProf();                 // (no app do professor) o que a academia marcou para ele
  iniciarAvisosNuvem();            // avisos com o app fechado, se o servidor estiver ligado
}
/* ===== Rede de segurança: versões, em vez de uma cópia só =====
   Antes existia UMA cópia no aparelho e UMA na nuvem, as duas sobrescritas a
   cada ação. Bastava o app abrir com uma cópia atrasada para o dado bom sumir
   sem deixar de onde voltar. Agora fica um rodízio de 5 versões recentes mais a
   primeira de cada dia dos últimos 7 — é a versão do dia que salva quando o
   estrago só é percebido no dia seguinte. */
/* O localStorage tem ~5 MB para TUDO. Com um ano de uso o banco chega perto de
   1 MB, e 13 cópias dele não cabem — o app ia descartando as mais antigas em
   silêncio. As versões mudaram para o IndexedDB, que tem gigabytes.

   A divisão é por temperatura: o banco principal continua no localStorage
   porque é o caminho quente e precisa ser síncrono; as versões são volumosas e
   ninguém precisa delas de imediato. */
const SNAP_N=20, SNAP_DIAS=60;
function snapKey(i){return KEY+'__s'+i;}
function diaKey(d){return KEY+'__dia-'+d;}
function hojeStr(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
/* ---- envelope mínimo de IndexedDB (sem biblioteca) ---- */
const IDB_NOME='jvtenis', IDB_STORE='versoes';
let _idb=null, _idbRuim=false;
function idbAbrir(){
  if(_idbRuim)return Promise.reject();
  if(_idb)return Promise.resolve(_idb);
  return new Promise((ok,err)=>{
    try{
      if(!window.indexedDB){_idbRuim=true;return err();}
      const rq=indexedDB.open(IDB_NOME,1);
      rq.onupgradeneeded=()=>{const d=rq.result;if(!d.objectStoreNames.contains(IDB_STORE))d.createObjectStore(IDB_STORE);};
      rq.onsuccess=()=>{_idb=rq.result;ok(_idb);};
      rq.onerror=()=>{_idbRuim=true;err();};
    }catch(e){_idbRuim=true;err();}
  });
}
function idbOp(modo,fn){
  return idbAbrir().then(d=>new Promise((ok,err)=>{
    const tx=d.transaction(IDB_STORE,modo), st=tx.objectStore(IDB_STORE);
    const rq=fn(st);
    tx.oncomplete=()=>ok(rq&&rq.result);
    tx.onerror=()=>err();tx.onabort=()=>err();
  }));
}
function idbSet(k,v){return idbOp('readwrite',st=>st.put(v,k));}
function idbGet(k){return idbOp('readonly',st=>st.get(k));}
function idbDel(k){return idbOp('readwrite',st=>st.delete(k));}
function idbKeys(){return idbOp('readonly',st=>st.getAllKeys());}
/* Roda as versões e guarda a primeira do dia. É "dispara e esquece": backup
   nunca pode segurar nem derrubar o save principal. Se o IndexedDB não existir
   ou falhar, cai no localStorage de antes, sem erro na tela. */
let _filaVersoes=Promise.resolve();
function guardarVersoes(json){
  // Serializar evita duas rotações concorrentes perderem a versão anterior.
  _filaVersoes=_filaVersoes.catch(()=>{}).then(async()=>{
    try{
      await idbAbrir();
      for(let i=SNAP_N-1;i>0;i--){
        const ant=await idbGet(snapKey(i-1));
        if(ant!=null)await idbSet(snapKey(i),ant);
      }
      await idbSet(snapKey(0),json);
      const hj=diaKey(hojeStr());
      if((await idbGet(hj))==null){await idbSet(hj,json);await podarDias();}
      if(await idbGet(snapKey(0))!==json)throw new Error('Cópia anterior não confirmada');
      return true;
    }catch(e){return guardarVersoesLS(json);}
  });
  return _filaVersoes;
}
/* Reserva: o comportamento antigo, para navegador sem IndexedDB. */
function guardarVersoesLS(json){
  try{
    for(let i=4;i>0;i--){
      const ant=lsGet(snapKey(i-1));
      if(ant!==null&&!lsSet(snapKey(i),ant))limparVersaoAntiga();
    }
    if(!lsSet(snapKey(0),json))limparVersaoAntiga();
    const hj=diaKey(hojeStr());
    if(lsGet(hj)===null){if(!lsSet(hj,json))limparVersaoAntiga();}
    return lsGet(snapKey(0))===json;
  }catch(e){return false;}
}
async function podarDias(){
  try{
    const pref=KEY+'__dia-';
    const ks=(await idbKeys()||[]).filter(k=>String(k).indexOf(pref)===0).sort();
    while(ks.length>SNAP_DIAS){await idbDel(ks.shift());}
  }catch(e){}
}
function limparVersaoAntiga(){
  try{
    const pref=KEY+'__dia-', dias=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&k.indexOf(pref)===0)dias.push(k);
    }
    dias.sort();
    if(dias.length){localStorage.removeItem(dias[0]);return;}
    for(let i=SNAP_N-1;i>=0;i--){
      if(lsGet(snapKey(i))!==null){localStorage.removeItem(snapKey(i));return;}
    }
  }catch(e){}
}
/* Migração: leva para o IndexedDB o que já estava no localStorage e APAGA de lá.
   É isso que devolve os megabytes de folga ao banco principal, que era
   justamente quem estava sob pressão. */
async function migrarVersoesParaIdb(){
  try{
    await idbAbrir();
    const pref=KEY+'__', achadas=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&k.indexOf(pref)===0&&/^(?:s\d+|dia-\d{4}-\d{2}-\d{2})$/.test(k.slice(pref.length)))achadas.push(k);
    }
    if(!achadas.length)return 0;
    let bytes=0;
    for(const k of achadas){
      const v=lsGet(k);
      if(v!=null){
        if((await idbGet(k))==null)await idbSet(k,v);
        bytes+=v.length;
      }
      try{localStorage.removeItem(k);}catch(e){}
    }
    return bytes;
  }catch(e){return 0;}
}
/* ===== Banco dividido por natureza dos registros =====
   O formato v2 mantém alunos, agenda, configuração e extratos separados.
   A gravação protegida compara a versão inteira numa transação atômica:
   todos os registros só mudam se nenhuma outra sessão mudou a base. */
/* ===== A marca de "salvei sem a nuvem confirmar" =====
   Foi isto que trouxe de volta nomes de aluno que nao treinam mais.

   Quando o app abre e a nuvem nao responde, ele segue com a copia do aparelho
   — ate ai certo. Mas o primeiro persist() carimbava a data de AGORA naquela
   copia. Se ela estava atrasada, virava "a mais recente" do banco: na abertura
   seguinte ganhava da nuvem e depois subia por cima da copia boa. E passava
   despercebida justamente por ser MAIOR — o aviso que existia so olhava para
   copia MENOR que a outra.

   A marca fica FORA do banco, no aparelho: ela e uma propriedade deste
   celular ("o que esta aqui pode nao ter chegado na nuvem"), nao do dado. */
function marcaSemNuvemKey(){return KEY+'__semnuvem';}
function marcarSemNuvem(sim){
  try{
    if(sim)lsSet(marcaSemNuvemKey(),String(Date.now()));
    else localStorage.removeItem(marcaSemNuvemKey());
  }catch(e){}
}
function salvouSemNuvem(){try{return Number(lsGet(marcaSemNuvemKey()))||0;}catch(e){return 0;}}
/* Vale parar e perguntar antes de adotar esta copia? Devolve o motivo, ou ''.
   Funcao separada porque e a regra mais delicada do app: e ela que decide se
   um dado seu sobrevive ou e sobrescrito. */
/* Uma presença não pode sumir ao carregar outra cópia enquanto o
   lançamento da mesma aula continua consumindo saldo. O total de presenças
   pode até ficar igual se outra aula entrou. Cancelamento com devolução e
   aula de saldo compartilhado que ainda tem outra marca não são perdas. */
function sumiuPresencaComDebito(antes,depois){
  const banco=v=>typeof v==='string'?JSON.parse(v):v;
  try{
    const a=banco(antes),b=banco(depois);
    if(!Array.isArray(a?.presencas)||!Array.isArray(b?.presencas))return false;
    const novas=new Set(b.presencas.flatMap(p=>!p||p.tipo==='avisou'?[]:[p.k,p.bancoRef].filter(Boolean)));
    const refs=new Set(a.presencas.filter(p=>p?.k&&p.tipo!=='avisou'&&!novas.has(p.k)&&!novas.has(p.bancoRef)).map(p=>p.bancoRef||p.k));
    if(!refs.size)return false;
    const saldo=new Map();
    for(const m of b.movs||[]){
      if(!m||!refs.has(m.ref))continue;
      const k=m.ref+'\u0000'+m.campo;
      saldo.set(k,(saldo.get(k)||0)+(Number(m.delta)||0));
    }
    return [...saldo.values()].some(v=>v < -1e-8);
  }catch(e){return false;}
}
function motivoParaPerguntar(a,b,ehDoAparelho,semNuvem){
  if(!a||!b)return '';
  if(a.lancamentos<b.lancamentos||a.alunos<b.alunos)return 'encolheu';
  if(ehDoAparelho&&semNuvem&&
     (a.lancamentos!==b.lancamentos||a.alunos!==b.alunos||a.presencas!==b.presencas))
    return 'semNuvem';
  return '';
}
const V2='v2';
function v2ref(cam){return window.fbDB.ref(RAIZ+'/'+V2+(cam?'/'+cam:''));}
let _enviado={alunos:{},agenda:'',config:'',linhas:{movs:{},presencas:{},lancamentos:{}}};
/* Linhas apagadas que ainda precisam SAIR da nuvem. O passe de remoção abaixo
   se apoia em _enviado, que só é preenchido quando o app abre pelas partes da
   nuvem; quando ele abre pelo blob de reserva, esta lista é o que impede o
   apagado de voltar na próxima abertura. */
let _removidos={movs:{},presencas:{},lancamentos:{}};
function marcarRemovida(nome,linha){
  try{_removidos[nome][chaveFb(CHAVE_LINHA[nome](linha))]=1;}catch(e){}
}
/* Tudo que não é aluno, agenda nem as listas que só crescem. */
function configDe(d){
  const fora={alunos:1,agenda:1,movs:1,presencas:1,lancamentos:1};
  const o={};Object.keys(d||{}).forEach(k=>{if(!fora[k])o[k]=d[k];});
  return o;
}
const CHAVE_LINHA={movs:m=>m.ts+'_'+m.alunoId+'_'+m.campo+'_'+m.delta,
                   presencas:p=>p.k||(p.alunoId+'_'+p.data+'_'+p.hora),
                   lancamentos:l=>l.id};
function chaveFb(s){return String(s).replace(/[.#$\[\]/]/g,'_');}
/* Sobe só o que difere. Devolve o que foi enviado, para o teste medir. */
/* Manda em lotes: na primeira conversão são milhares de linhas, e uma gravação
   por linha levaria minutos e poderia morrer no meio. O update() do Firebase
   escreve vários caminhos de uma vez. */
async function transacaoConferida(ref,esperado,novo,autoriza=()=>true){
  let observar=null;
  try{
    // get() não mantém a base no cache do SDK. O observador fica ativo até
    // terminar a transação, para seu primeiro callback receber a versão lida.
    if(typeof ref.on==='function'){
      const MARCA={_prazo:1};
      const lida=await comPrazo(new Promise((resolve,reject)=>{
        observar=s=>resolve(s);ref.on('value',observar,reject);
      }),PRAZO_NUVEM,MARCA,true);
      if(lida===MARCA)throw new Error('sem resposta da nuvem');
      if(canonDados(lida.exists()?lida.val():null)!==esperado)return {committed:false,snapshot:lida};
    }
    return await ref.transaction(no=>{
      if(!autoriza()||canonDados(no)!==esperado)return;
      return novo;
    },undefined,false);
  }finally{
    if(observar)try{ref.off('value',observar);}catch(e){}
  }
}
/* ===== Reacordar a nuvem (10/11, foto do João: "Alterações pendentes" presa) =====
   No iPhone, o app parado ou em segundo plano perde a conexão do Firebase sem
   aviso, e o SDK espera cada vez mais entre as tentativas (até minutos). A
   gravação final (transaction) não tem prazo: se a conexão cai no meio, ela
   fica esperando, e enquanto isso nenhuma outra tentativa começa. Forçar a
   reconexão (goOffline → goOnline) faz o SDK reenviar na hora o que estava
   pendente — a mesma gravação, sem duplicar nem mexer em dado. */
function reacordarNuvem(forcar){
  if(!hasCloud()||!window.fbDB.goOffline||!window.fbDB.goOnline)return false;
  const agora=Date.now();
  if(!forcar&&agora-_ultReacordar<15000)return false;   // no máximo uma a cada 15 s
  _ultReacordar=agora;
  try{window.fbDB.goOffline();window.fbDB.goOnline();}catch(e){return false;}
  return true;
}
/* ===== O app todo, não só o salvamento (10/11, João: "e sim todo o app") =====
   Pedidos, vínculos, confirmações, cadastros, mapa e agenda dos professores
   chegam por leituras a cada 30–45 s. Com a conexão morta (iPhone parado,
   troca de wi-fi para 4G) todas falham juntas e nada atualiza, sem aviso.
   .info/connected diz na hora se o Firebase está ligado: desligado por 20 s
   com o app na tela → reconecta; ao voltar a conexão (ou o app), busca tudo
   de novo na hora em vez de esperar o próximo ciclo. Só lê; não grava nada. */
function vigiarConexaoNuvem(){
  if(_vigiaLigada||!hasCloud())return;
  try{
    window.fbDB.ref('.info/connected').on('value',s=>{
      const lig=!!(s&&s.val()),antes=_nuvemLigada;_nuvemLigada=lig;
      if(!lig){if(!_nuvemCaiuEm)_nuvemCaiuEm=Date.now();return;}
      const fora=_nuvemCaiuEm?Date.now()-_nuvemCaiuEm:0;_nuvemCaiuEm=0;
      if(antes!==false||!CARREGADO)return;
      if(cloudPending&&!_conflitoNuvem)setTimeout(()=>gravarAgora(),800);
      // Conexão restabelecida não confirma a leitura nem a gravação do banco.
      if(fora>15000)atualizarDaNuvem();
    });
    _vigiaLigada=true;
  }catch(e){}
}
/* Retomar sem sobrescrever edição: só atualizar a cópia que corresponde à
   última base verificada, na tela Início, sem formulários ou alterações locais.
   Nenhuma gravação no Firebase é feita por este caminho. */
let _releituraBanco=null,_ultimaReleituraBanco=0;
function podeRelerBanco(){
  return CARREGADO&&hasCloud()&&window._espacoAberto&&!window._espacoTrocou
    &&_nuvemLigada===true&&!document.hidden&&!!document.querySelector('#pg-dash.on')
    &&!document.querySelector('.overlay.on,.modal-overlay.on')&&!_cadSalvando
    &&!cloudPending&&!salvouSemNuvem()&&!_conflitoNuvem&&!_salvamentoEmCurso
    &&!_carregandoNuvemConferida&&_basePartesLida&&!!_basePartes;
}
async function relerBancoAoRetomar(){
  if(_releituraBanco)return _releituraBanco;
  if(!podeRelerBanco()||Date.now()-_ultimaReleituraBanco<15000)return false;
  const base=_basePartes,atual=DB,raw=JSON.stringify(DB),cache=lsGet(KEY);
  const espaco=espacoCadastro(),chave=KEY,raiz=RAIZ;
  const conteudo=conteudoBancoConferivel(raw);
  try{
    if(conteudo!==conteudoBancoConferivel(bancoDasPartes(base))
      ||cache&&conteudoBancoConferivel(cache)!==conteudo)return false;
  }catch(e){return false;}
  const mesmaSessao=()=>podeRelerBanco()&&_basePartes===base&&DB===atual
    &&espacoCadastro()===espaco&&KEY===chave&&RAIZ===raiz
    &&JSON.stringify(DB)===raw&&lsGet(KEY)===cache;
  _ultimaReleituraBanco=Date.now();
  _releituraBanco=(async()=>{
    try{
      const s=await comPrazo(v2ref('').get(),PRAZO_NUVEM,null);
      if(!s||!s.exists()||!mesmaSessao())return false;
      const no=s.val(),novo=bancoDasPartes(no);
      if(!novo||pareceSemente(novo.agenda))return false;
      if(canonDados(no)===canonDados(base)){
        _abriuSemConferir=false;_nuvemMuda=false;lastCloudError='';
        setSave('✓ versão conferida da nuvem','ok');return true;
      }
      const a=resumoBanco(novo),b=resumoBanco(raw);
      if(!a||!b||a.savedAt<b.savedAt||motivoParaPerguntar(a,b,false,false))return false;
      if(sumiuPresencaComDebito(atual,novo)){
        registrarConflitoNuvem(no);
        return false;
      }
      const assinatura=await assinaturaDados(no),marcas=marcasDasPartes(no);
      if(!mesmaSessao())return false;
      if(conteudoBancoConferivel(novo)!==conteudo){
        if(a.savedAt<=b.savedAt||!await guardarVersoes(raw)||!mesmaSessao())return false;
      }
      if(!lsSet(chave,JSON.stringify(novo)))return false;
      DB=novo;_basePartes=no;_basePartesAssinatura=assinatura;_enviado=marcas;
      _abriuSemConferir=false;_nuvemMuda=false;lastCloudError='';
      await guardarBaseSincronizacao(no,assinatura,chave);
      guardarMetaProtecao({base:assinatura});
      try{HIST.prev=snapDB();}catch(e){}
      esquecerCachePersonal();setSave('✓ versão conferida da nuvem','ok');renderAll();
      return true;
    }catch(e){return false;}
  })();
  try{return await _releituraBanco;}finally{_releituraBanco=null;}
}
function atualizarDaNuvem(){
  if(!CARREGADO||!hasCloud())return;
  relerBancoAoRetomar();
  [()=>syncPedidos(true),()=>carregarVinculos(true),()=>syncRequests(true),carregarNotifs,carregarConfirmacoes,
   carregarCadastros,carregarAutoAval,lerMapaQuadra,lerAgendaProf].forEach(f=>{
    try{const r=f();if(r&&typeof r.catch==='function')r.catch(()=>{});}catch(e){}
  });
}
setInterval(()=>{
  if(!CARREGADO||!hasCloud()||document.hidden)return;
  vigiarConexaoNuvem();
  if(_nuvemLigada===false&&_nuvemCaiuEm&&Date.now()-_nuvemCaiuEm>20000){
    if(!cloudPending&&!_conflitoNuvem)setSave('conectando à nuvem…');   // selo "↻ Nuvem", não "✓"
    reacordarNuvem(false);
  }
},10000);
async function subirPartes(){
  if(!hasCloud()||!CARREGADO||!window._espacoAberto||_conflitoNuvem)return null;
  if(_salvamentoEmCurso)return _salvamentoEmCurso;
  const congelado=JSON.stringify(DB),dados=JSON.parse(congelado);
  _envioDesde=_ultTentativa=Date.now();_envioAtrasado=false;
  _salvamentoEmCurso=(async()=>{
    const aviso=setTimeout(()=>{
      if(_salvamentoEmCurso){_envioAtrasado=true;cloudPending=true;marcarSemNuvem(true);setSave('⚠ aguardando confirmação da nuvem','err');}
    },PRAZO_NUVEM);
    // envio sem resposta em 20 s: a conexão caiu no meio; reconecta para o SDK reenviar
    const vigia=setTimeout(()=>{if(_salvamentoEmCurso){reacordarNuvem(false);renderProtecaoDados();}},20000);
    try{
      const MARCA={_prazo:1};
      const s=await comPrazo(v2ref('').get(),PRAZO_NUVEM,MARCA,true);
      if(s===MARCA)throw new Error('sem resposta da nuvem');
      const atual=s.exists()?s.val():null;
      if(atual)bancoDasPartes(atual); // nunca gravar sobre uma leitura incompleta
      if(!_basePartesLida){
        const base=metaProtecao().base||'';
        if(!base||base!==await assinaturaDados(atual)){
          const ant=await lerBaseSincronizacao(base);
          if(!ant){registrarConflitoNuvem(atual);return null;}
          await confirmarBasePartes(ant);
        }else await confirmarBasePartes(atual);
      }
      if(canonDados(atual)!==canonDados(_basePartes)){
        const chave=KEY,raiz=RAIZ,base=_basePartes;
        const remoto=bancoDasPartes(atual),novo=base&&reconciliarBancoSync(bancoDasPartes(base),dados,remoto);
        if(!novo||sumiuPresencaComDebito(dados,novo)||sumiuPresencaComDebito(remoto,novo)){
          registrarConflitoNuvem(atual);return null;
        }
        const assinatura=await assinaturaDados(atual);
        if(!await guardarDuasCopiasConferidas(chave,congelado,JSON.stringify(remoto)))throw new Error('não foi possível guardar as duas versões');
        if(KEY!==chave||RAIZ!==raiz||_basePartes!==base||JSON.stringify(DB)!==congelado||window._espacoTrocou)return null;
        novo.savedAt=Math.max(Number(novo.savedAt)||0,Number(remoto.savedAt)||0,Date.now())+1;
        const json=JSON.stringify(novo);
        if(!lsSet(chave,json))throw new Error('não foi possível guardar o resultado no aparelho');
        DB=novo;_basePartes=atual;_basePartesLida=true;_basePartesAssinatura=assinatura;_enviado=marcasDasPartes(atual);
        await guardarBaseSincronizacao(atual,assinatura,chave);
        if(KEY!==chave||RAIZ!==raiz||window._espacoTrocou)return null;
        guardarMetaProtecao({base:assinatura});cloudPending=true;marcarSemNuvem(true);
        try{HIST.prev=snapDB();}catch(e){}
        if(!document.querySelector('.overlay.on,.modal-overlay.on'))renderAll();
        // Volta pela fila normal; uma mudança posterior no servidor será
        // comparada novamente, nunca enviada por cima de uma revisão diferente.
        return null;
      }
      const esperado=canonDados(_basePartes),plano=planoDeEnvio(dados);
      const resultado=await transacaoConferida(v2ref(''),esperado,plano.no);
      if(!resultado.committed){
        cloudPending=true;marcarSemNuvem(true);
        clearTimeout(saveTimer);saveTimer=setTimeout(()=>gravarAgora(),1000);
        return null;
      }
      const confirmado=resultado.snapshot.val();
      await confirmarBasePartes(confirmado);
      _enviado=marcasDasPartes(confirmado);
      for(const nome of ['movs','presencas','lancamentos'])for(const k of Object.keys(_removidos[nome])){
        if(!confirmado[nome]||!Object.prototype.hasOwnProperty.call(confirmado[nome],k))delete _removidos[nome][k];
      }
      lastCloudError='';_abriuSemConferir=false;_nuvemMuda=false;
      cloudPending=JSON.stringify(DB)!==congelado;marcarSemNuvem(cloudPending);
      await guardarBaseSincronizacao(confirmado,_basePartesAssinatura);
      guardarMetaProtecao({base:_basePartesAssinatura,nuvem:Date.now(),savedAt:dados.savedAt});
      setSave(cloudPending?'⚠ salvo só no aparelho ⓘ':'✓ salvo na nuvem','ok');
      // Só cópias de dados que o servidor confirmou; nunca a edição seguinte.
      subirBlobDeReserva(false,dados);backupNuvem(dados);backupDoDia(dados);
      return plano.env;
    }catch(e){
      lastCloudError=String(e&&e.message||e);cloudPending=true;marcarSemNuvem(true);
      setSave(recusaDoServidor()?'⚠ a nuvem RECUSOU ⓘ':'⚠ salvo só no aparelho ⓘ','err');
      return null;
    }finally{clearTimeout(aviso);clearTimeout(vigia);}
  })();
  try{return await _salvamentoEmCurso;}
  finally{
    _salvamentoEmCurso=null;_envioDesde=0;_envioAtrasado=false;
    if(cloudPending&&!_conflitoNuvem&&JSON.stringify(DB)!==congelado){
      clearTimeout(saveTimer);saveTimer=setTimeout(()=>gravarAgora(),500);
    }
  }
}
/* ===== Arquivo por ano =====
   Extrato, presenças e lançamentos nunca eram apagados: ~680 KB por ano, tudo
   carregado e mantido em memória a cada abertura para mostrar dados que quase
   nunca são abertos. O que tem mais de 14 meses sai do banco de trabalho e vai
   para jvtenis/arquivo/<ano>, lido só quando ele abre um mês antigo.

   14 meses porque os gráficos mostram 12 — a janela cobre o que a tela usa.

   Alunos, agenda e configuração NÃO são arquivados: são o presente. */
const MESES_JANELA=14;
const DATA_DA_LINHA={
  movs:m=>m&&m.ts?new Date(m.ts):null,
  presencas:p=>p&&p.data?new Date(p.data+'T12:00:00'):null,
  lancamentos:l=>l&&(l.data||l.mes)?new Date((l.data||(l.mes+'-15'))+'T12:00:00'):null
};
function limiteArquivo(){
  const d=new Date();d.setMonth(d.getMonth()-MESES_JANELA);d.setHours(0,0,0,0);return d;
}
/* O que sairia, sem mexer em nada — é o que o botão mostra antes de confirmar. */
function previaArquivo(){
  const lim=limiteArquivo();
  const r={linhas:0,bytes:0,porAno:{},maisAntiga:null,partes:{}};
  for(const nome of ['movs','presencas','lancamentos']){
    const antigas=(DB[nome]||[]).filter(x=>{const d=DATA_DA_LINHA[nome](x);return d&&d<lim;});
    r.partes[nome]=antigas.length;r.linhas+=antigas.length;
    antigas.forEach(x=>{
      const d=DATA_DA_LINHA[nome](x), ano=d.getFullYear();
      r.porAno[ano]=(r.porAno[ano]||0)+1;
      r.bytes+=JSON.stringify(x).length;
      if(!r.maisAntiga||d<r.maisAntiga)r.maisAntiga=d;
    });
  }
  return r;
}
/* Grava o arquivo ANTES de remover. Se a gravação falhar, nada sai do banco —
   nunca o contrário. */
async function arquivarAntigos(){
  const p=previaArquivo();
  if(!p.linhas){toast('Nada com mais de '+MESES_JANELA+' meses para arquivar');return;}
  if(!hasCloud()){toast('Sem nuvem agora — o arquivo precisa dela para ser guardado');return;}
  const anos=Object.keys(p.porAno).sort();
  if(!confirm('Arquivar o que tem mais de '+MESES_JANELA+' meses?\n\n'
    +p.linhas+' linha(s) · '+Math.round(p.bytes/1024)+' KB\n'
    +'· extrato: '+p.partes.movs+'\n· presenças: '+p.partes.presencas+'\n· lançamentos: '+p.partes.lancamentos+'\n'
    +'Anos: '+anos.join(', ')+'\n\n'
    +'Sai do app do dia a dia e vai para o arquivo na nuvem. Continua acessível:\n'
    +'ao abrir um mês antigo, o app oferece carregar de volta.'))return;
  const lim=limiteArquivo();
  const porAno={};
  for(const nome of ['movs','presencas','lancamentos']){
    for(const x of (DB[nome]||[])){
      const d=DATA_DA_LINHA[nome](x);if(!d||d>=lim)continue;
      const ano=d.getFullYear();
      porAno[ano]=porAno[ano]||{movs:{},presencas:{},lancamentos:{}};
      porAno[ano][nome][chaveFb(CHAVE_LINHA[nome](x))]=JSON.stringify(x);
    }
  }
  try{
    // 1) grava tudo no arquivo
    for(const ano of Object.keys(porAno)){
      for(const nome of ['movs','presencas','lancamentos']){
        const mapa=porAno[ano][nome];
        const chaves=Object.keys(mapa);
        for(let i=0;i<chaves.length;i+=300){
          const parte={};chaves.slice(i,i+300).forEach(k=>{parte[k]=mapa[k];});
          await window.fbDB.ref(RAIZ+'/arquivo/'+ano+'/'+nome).update(parte);
        }
      }
    }
  }catch(e){
    toast('⚠️ Falha ao gravar o arquivo — nada foi removido');return;
  }
  // 2) antes de tirar do banco, TRANSPORTA o saldo: sem isso o extrato visível
  //    passaria a somar menos que o saldo e a conferência acusaria todo aluno
  //    como divergente. É o mesmo que a contabilidade faz ao fechar um período.
  const transporte={};
  (DB.movs||[]).forEach(m=>{
    const d=DATA_DA_LINHA.movs(m);if(!d||d>=lim)return;
    const k=m.alunoId+'|'+m.campo;
    transporte[k]=(transporte[k]||0)+(Number(m.delta)||0);
  });
  // 3) só agora tira do banco de trabalho
  for(const nome of ['movs','presencas','lancamentos']){
    (DB[nome]||[]).forEach(x=>{const d=DATA_DA_LINHA[nome](x);if(d&&d<lim)marcarRemovida(nome,x);});
    DB[nome]=(DB[nome]||[]).filter(x=>{const d=DATA_DA_LINHA[nome](x);return !(d&&d<lim);});
  }
  Object.keys(transporte).forEach(k=>{
    const soma=transporte[k];if(!soma)return;
    const [alunoId,campo]=k.split('|');
    DB.movs.push({ts:lim.getTime(),alunoId,campo,delta:soma,de:0,para:soma,
                  motivo:'Saldo transportado do arquivo',ref:'transporte'});
  });
  recalcularTransporte();
  (DB.movs||[]).sort((a,b)=>(a.ts||0)-(b.ts||0));
  DB.anosArquivados=Array.from(new Set((DB.anosArquivados||[]).concat(Object.keys(porAno)))).sort();
  logAct('Arquivou '+p.linhas+' linha(s) anteriores a '+MESES_JANELA+' meses');
  persist();renderAll();
  toast('📦 '+p.linhas+' linha(s) arquivadas · o app do dia a dia ficou mais leve');
}
/* A linha de transporte representa TUDO que não está visível. Recalculá-la a
   partir do saldo guardado deixa ela sempre certa — inclusive depois de carregar
   um ano do arquivo de volta, quando parte do que ela cobria voltou a aparecer.
   Sem isso, carregar um ano contaria as mesmas linhas duas vezes. */
function recalcularTransporte(){
  const eTransporte=m=>m&&m.ref==='transporte';
  (DB.alunos||[]).forEach(a=>{
    ['creditos','credGrupo','repos','locCred'].forEach(campo=>{
      const linhas=(DB.movs||[]).filter(m=>m.alunoId===a.id&&m.campo===campo);
      const visivel=linhas.filter(m=>!eTransporte(m)).reduce((s,m)=>s+(Number(m.delta)||0),0);
      const falta=(Number(a[campo])||0)-visivel;
      const tr=linhas.find(eTransporte);
      if(!falta){ if(tr)DB.movs=DB.movs.filter(m=>m!==tr); return; }
      if(tr){tr.delta=falta;tr.para=falta;}
      else DB.movs.push({ts:limiteArquivo().getTime(),alunoId:a.id,campo,delta:falta,de:0,para:falta,
                         motivo:'Saldo transportado do arquivo',ref:'transporte'});
    });
  });
}
/* Traz um ano do arquivo de volta para a memória, sem duplicar o que já existe. */
let _anosCarregados={};
async function carregarAnoArquivado(ano){
  if(!hasCloud()){toast('Sem nuvem agora');return false;}
  if(_anosCarregados[ano])return true;
  try{
    let n=0;
    for(const nome of ['movs','presencas','lancamentos']){
      const s=await window.fbDB.ref(RAIZ+'/arquivo/'+ano+'/'+nome).get();
      if(!s.exists())continue;
      const v=s.val()||{};
      const ja=new Set((DB[nome]||[]).map(x=>chaveFb(CHAVE_LINHA[nome](x))));
      Object.keys(v).forEach(k=>{
        if(ja.has(k))return;
        try{DB[nome].push(JSON.parse(v[k]));n++;}catch(e){}
      });
      // marca como já enviado: são linhas que vieram do arquivo, não são novas.
      // guarda o texto, para uma edição posterior nelas ainda subir
      Object.keys(v).forEach(k=>{_enviado.linhas[nome][k]=v[k];});
    }
    recalcularTransporte();     // o que voltou não pode ser contado duas vezes
    (DB.movs||[]).sort((a,b)=>(a.ts||0)-(b.ts||0));
    _anosCarregados[ano]=true;
    renderAll();
    toast('📂 '+ano+' carregado · '+n+' linha(s)');
    return true;
  }catch(e){toast('Não consegui carregar '+ano);return false;}
}
/* O blob antigo continua existindo como rede — só que com folga, a cada ~2min,
   em vez de a cada ação. Assim o caminho quente fica leve E sempre há uma cópia
   completa recente no formato que já funcionava. */
let _ultBlob=0;
async function subirBlobDeReserva(forcar,dados){
  if(!hasCloud()||!dados)return;
  if(!forcar&&Date.now()-_ultBlob<120e3)return;
  const json=JSON.stringify(dados);
  try{
    const r=await window.fbDB.ref(fbPath(KEY)).transaction(raw=>{
      if(raw&&tsOf(raw)>Number(dados.savedAt||0))return;
      return json;
    },undefined,false);
    if(r.committed)_ultBlob=Date.now();
  }catch(e){}
}
/* Enquanto o load() não terminou, o DB em memória está VAZIO. Gravar nesse
   estado troca o banco bom por um banco vazio — no aparelho e na nuvem. Esta
   trava é a última linha de defesa: qualquer travamento futuro no carregamento
   vira, no pior caso, um app que não salva; nunca um app que apaga. */
let CARREGADO=false;
function persist(){
  if(!CARREGADO){console.warn('persist() ignorado: o app ainda não terminou de carregar');return;}
  /* Gravar sem saber de quem é o app é como gravar no banco errado: a chave
     local e a raiz na nuvem só existem depois que o espaço foi escolhido. */
  if(!window._espacoAberto){console.warn('persist() ignorado: o espaço ainda não foi decidido');return;}
  histOnPersist();
  esquecerCachePersonal();   // trocar o tipo de um aluno tem de valer na hora
  DB.savedAt=Math.max(Date.now(),Number(DB.savedAt||0)+1,Number(_basePartes&&_basePartes.carimbos&&_basePartes.carimbos.savedAt||0)+1);
  const json=JSON.stringify(DB);
  // 1) salva IMEDIATAMENTE no aparelho (nunca perde nada)
  const okLocal=lsSet(KEY,json);
  cloudPending=true;marcarSemNuvem(true);_tentativaLocal=performance.now();
  guardarVersoes(json);                 // 1b) e guarda de onde voltar
  setSave(okLocal?'✓ salvo no aparelho':'salvando…','ok');
  // 2) envia para a nuvem com retentativas
  clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>gravarAgora(),500);}
/* Uma cópia por hora na nuvem, no máximo 30. Mesmo que o aparelho se perca
   inteiro, existe de onde voltar. */
let _ultBkpNuvem=0;
/* ===== Uma cópia por DIA, guardada 45 dias =====
   As cópias de hora em hora são 30: cobrem pouco mais de um dia. Se o banco
   fica errado e o app segue aberto, em 30 horas as cópias boas já foram
   empurradas para fora — foi assim que os dias de chuva ficaram sem de onde
   voltar.

   A do dia é a PRIMEIRA gravação boa de cada dia, e fica 45 dias. Primeira, e
   não última, de propósito: se algo der errado no meio do dia, a cópia daquele
   dia ainda é a de antes do problema.

   O índice (backups_dia_idx) guarda só a data e um retrato de números de cada
   cópia. É ele que a lista de versões lê — baixar 45 cópias inteiras só para
   mostrar a lista pesaria dezenas de megas no celular. A cópia inteira só é
   buscada quando você escolhe uma. */
let _ultBkpDia='',_bkpDiaRodando=false,_bkpDiaTentou=0;
async function backupDoDia(dados){
  if(!hasCloud()||!CARREGADO||!dados)return;
  if(pareceSemente(dados.agenda))return;        // nunca guardar a semente como "cópia boa do dia"
  const dia=dKey(new Date());
  if(_ultBkpDia===dia)return;
  /* Uma tentativa por vez, e no máximo a cada 10 min se falhar (sem sinal,
     ou regras ainda não publicadas) — sem isso cada gravação abria outra. */
  if(_bkpDiaRodando||Date.now()-_bkpDiaTentou<600e3)return;
  _bkpDiaRodando=true;_bkpDiaTentou=Date.now();
  try{
    const idxSnap=await nuvemOuNada(window.fbDB.ref(RAIZ+'/backups_dia_idx').get(),15000);
    if(!idxSnap)return;                      // a nuvem não respondeu: tenta mais tarde
    const idx=idxSnap.exists()?(idxSnap.val()||{}):{};
    if(!idx[dia]){
      const json=JSON.stringify(dados);
      const primeira=await window.fbDB.ref(RAIZ+'/backups_dia/'+dia).transaction(raw=>raw||json,undefined,false);
      const r=resumoBanco(primeira.snapshot.val())||{};
      const reg={ts:Date.now(),alunos:r.alunos||0,lancamentos:r.lancamentos||0,caixa:r.caixa||0,
                 presencas:r.presencas||0,eventos:r.eventos||0,fixosAluno:r.fixosAluno||0,
                 chuvaDias:r.chuvaDias||0,savedAt:r.savedAt||0};
      await window.fbDB.ref(RAIZ+'/backups_dia_idx/'+dia).set(reg);
      idx[dia]=reg;
    }
    _ultBkpDia=dia;
    if(idx[dia]&&idx[dia].ts)guardarMetaProtecao({backup:Math.max(Number(metaProtecao().backup)||0,idx[dia].ts)});
    const ks=Object.keys(idx).sort();
    while(ks.length>45){
      const k=ks.shift();
      await window.fbDB.ref(RAIZ+'/backups_dia/'+k).remove();
      await window.fbDB.ref(RAIZ+'/backups_dia_idx/'+k).remove();
    }
  }catch(e){}
  finally{_bkpDiaRodando=false;}
}
async function pegarCopiaDoDia(dia){
  const s=await nuvemOuNada(window.fbDB.ref(RAIZ+'/backups_dia/'+dia).get(),20000);
  return s&&s.exists()?s.val():null;
}
/* Busca a cópia do dia e entrega para o mesmo fluxo de sempre — mesma
   conferência, mesma confirmação, mesma cópia de segurança antes de trocar. */
async function usarCopiaDoDia(dia,oQue){
  if(!hasCloud()){toast('Sem nuvem agora');return;}
  toast('Buscando a cópia de '+dia.split('-').reverse().slice(0,2).join('/')+'…');
  let raw=null;try{raw=await pegarCopiaDoDia(dia);}catch(e){}
  if(!raw){toast('Não consegui buscar essa cópia');return;}
  const it={origem:'nuvem',rot:'início do dia '+dia.split('-').reverse().slice(0,2).join('/'),raw,r:resumoBanco(raw)};
  window._versoes=window._versoes||[];
  window._versoes.push(it);
  const i=window._versoes.length-1;
  if(oQue==='agenda')recuperarAgenda(i);else restaurarVersao(i);
}
async function backupNuvem(dados){
  if(!hasCloud()||!dados)return;
  const agora=Date.now();
  if(agora-_ultBkpNuvem<3600e3)return;
  const d=new Date();
  const carimbo=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'-'+String(d.getHours()).padStart(2,'0');
  try{
    await window.fbDB.ref(RAIZ+'/backups/'+carimbo).set(JSON.stringify(dados));
    _ultBkpNuvem=agora;guardarMetaProtecao({backup:agora});
    const snap=await window.fbDB.ref(RAIZ+'/backups').get();
    if(snap.exists()){
      const ks=Object.keys(snap.val()||{}).sort();
      while(ks.length>30){await window.fbDB.ref(RAIZ+'/backups/'+ks.shift()).remove();}
    }
  }catch(e){}
}
/* Sair do app não pode custar a última alteração: no iPhone, minimizar congela
   o setTimeout de 500ms e a gravação na nuvem nunca acontecia. */
async function gravarAgora(){
  if(!CARREGADO||!DB||!window._espacoAberto)return false;
  clearTimeout(saveTimer);
  if(_conflitoNuvem){setSave('⚠ outra sessão alterou os dados','err');return false;}
  if(!hasCloud()){cloudPending=true;marcarSemNuvem(true);setSave('⚠ salvo só no aparelho ⓘ','err');return false;}
  setSave('enviando à nuvem…');
  const env=await subirPartes();
  if(env&&!cloudPending){publish();publicarMapaQuadra();publicarAgendaProf();finalizarAvisosPagos();}
  return !!env&&!cloudPending;
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){_escondidoDesde=Date.now();if(cloudPending)gravarAgora();return;}
  /* voltou depois de 30 s ou mais parado: a conexão do Firebase pode ter morrido
     sem aviso. Reconecta e, se havia alteração pendente, tenta de novo. */
  const parado=_escondidoDesde?Date.now()-_escondidoDesde:0;_escondidoDesde=0;
  if(!CARREGADO||!hasCloud()||(parado<30000&&!cloudPending))return;
  vigiarConexaoNuvem();reacordarNuvem(false);
  if(cloudPending&&!_conflitoNuvem)setTimeout(()=>gravarAgora(),1500);
  if(parado>=30000)setTimeout(atualizarDaNuvem,2000);   // o que chegou enquanto estava parado
});
window.addEventListener('online',()=>{
  if(!CARREGADO||!hasCloud())return;
  reacordarNuvem(true);
  if(cloudPending&&!_conflitoNuvem)setTimeout(()=>gravarAgora(),1500);
  setTimeout(atualizarDaNuvem,2000);
});
window.addEventListener('pagehide',()=>{if(cloudPending)gravarAgora();});
setInterval(()=>{
  if(!CARREGADO||!cloudPending||_conflitoNuvem)return;
  if(_salvamentoEmCurso&&_envioDesde&&Date.now()-_envioDesde>20000)reacordarNuvem(false);   // envio preso
  gravarAgora();
},30000);
document.getElementById('save-state').style.pointerEvents='auto';
document.getElementById('save-state').style.cursor='pointer';
document.getElementById('save-state').onclick=()=>{
  if(_conflitoNuvem){abrirConflitoNuvem();return;}
  irParaAba('seg');   // acende o "Mais" na barra, como os outros atalhos
  document.getElementById('pd-detalhes')?.scrollIntoView({behavior:'smooth',block:'center'});
};
[1500,4000,8000].forEach(t=>setTimeout(()=>{
  if(hasCloud()&&CARREGADO&&cloudPending&&!_conflitoNuvem)gravarAgora();
},t));
/* ===== Mapa da quadra: a quadra é UMA, os bancos são dois =====
   O professor precisa ver o que já está ocupado, e o João precisa ver as aulas
   do professor na agenda dele. Como cada um tem banco próprio (e é assim que o
   faturamento fica separado), nenhum dos dois enxerga a agenda do outro.

   A ponte é este mapa: cada um escreve, num nó só seu, quais horários ocupa —
   e todos os que estão logados leem o de todos. Uma regra por dono: você só
   escreve no seu.

   O que vai no mapa: o dia, a hora, o tipo e o NOME DO DONO. Nada do aluno.
   Isso importa — o mapa é lido por qualquer um que esteja logado, inclusive
   pelos alunos e por outro professor. Nome de professor não é segredo; nome de
   aluno é dele e do professor dele. O João, que pode ler o espaço inteiro do
   professor, tem o detalhe por lá quando quiser.

   Um horário só cabe uma vez: quadra ocupada é quadra ocupada, tanto faz de
   quem. Por isso quem tenta marcar em cima de horário de outro é barrado. */
const MAPA_DIAS=42;                 // seis semanas à frente: cobre o mês e a virada
let MAPA_OUTROS={};                 // 'AAAA-MM-DD|HH:MM' -> {nome,tipo,uid}
let _mapaEnviado='', _mapaLido='';
let _agProfEnviado={}, _agDonoLido='';
let AGENDA_DONO=null;               // as aulas que a academia marcou no nome deste professor
function foraDaQuadraMarcado(){
  const el=document.getElementById('s-fora');
  return !!(el&&el.checked&&ehDono());
}
/* Personal do João é atendimento em outro lugar — é a regra, não a exceção.
   Marcar a caixinha em cada aula era trabalho repetido para dizer sempre a
   mesma coisa, e bastava esquecer uma para a quadra ficar travada à toa.

   Três estados num campo só, e é de propósito:
     fora === 1  → ele disse que é fora
     fora === 0  → ele disse que é NA quadra (personal na quadra existe)
     ausente     → vale o padrão do tipo
   Assim a regra alcança também o que já estava marcado, sem eu sair alterando
   a agenda dele por conta própria. */
/* Quem manda é o CADASTRO do aluno, não a marca em cada linha da agenda.
   Cada dia da semana é um horário fixo separado: o Mario das segundas e o das
   sextas são dois registros. Marcar "fora da quadra" num deles não alcançava o
   outro, e marcar nos três de cada aluno de personal, um por um, é trabalho
   que se refaz a cada horário novo — e que basta esquecer uma vez para a
   quadra ficar parada à toa.
   Aluno cadastrado como Personal é atendido em outro lugar; tênis e torneio
   são na quadra. A linha da agenda continua podendo dizer o contrário, para o
   personal que acontece aqui. */
let _persCache=null,_persFonte=null;
function ehAlunoPersonal(id){
  if(!id||typeof DB==='undefined'||!DB||!DB.alunos)return false;
  if(_persFonte!==DB.alunos||!_persCache){
    _persFonte=DB.alunos;
    _persCache={};
    DB.alunos.forEach(a=>{if(a&&a.tipo==='Personal')_persCache[a.id]=1;});
  }
  return !!_persCache[id];
}
function esquecerCachePersonal(){_persFonte=null;_persCache=null;}
function foraDaQuadra(e){
  if(!e)return false;
  if(e.fora!==undefined&&e.fora!==null)return !!e.fora;   // ele disse, vale o que ele disse
  if(e.tipo==='personal')return true;
  return ehAlunoPersonal(e.alunoId);
}
function ocupaQuadra(e){
  /* Estar ocupado não é o mesmo que estar na quadra. Personal domiciliar toma a
     hora do professor e não toma a quadra — e antes disso o app tratava tudo
     igual, então uma manhã inteira de atendimento em casa deixava a quadra
     parada para todo mundo.
     Fora isso, o padrão continua sendo ocupar: supor quadra livre porque
     alguém marcou "pessoal" é como se dobra horário. */
  if(!e)return false;
  if(foraDaQuadra(e))return false;
  return e.tipo!=='vago';
}
function meuMapaQuadra(){
  const dias={}, liberados={}, hoje=new Date();
  for(let i=0;i<MAPA_DIAS;i++){
    const d=new Date(hoje.getFullYear(),hoje.getMonth(),hoje.getDate()+i,12,0,0,0);
    const dk=dKey(d);
    HORAS.forEach(h=>{
      const todos=entriesFor(d,h);
      const evs=todos.filter(ocupaQuadra);
      if(evs.length)(dias[dk]=dias[dk]||{})[h]=String(evs[0].tipo||'aula');
      /* Só a academia libera hora. Vai junto do mapa porque é a mesma leitura:
         o professor precisa das duas coisas na mesma hora — o que já está
         ocupado e o que ele pode usar. */
      if(ehDono()&&slotProfLiberado(d,h,todos))(liberados[dk]=liberados[dk]||[]).push(h);
    });
  }
  const m={nome:meuNomeNaQuadra(),ts:Date.now(),dias};
  if(ehDono())m.liberados=liberados;
  return m;
}
function meuNomeNaQuadra(){
  if(ehDono())return 'João Victor';
  return (DB&&DB.profNome)?String(DB.profNome):'Professor';
}
function meuUidNaQuadra(){return ehDono()?UID_DONO:PROF_UID;}
/* Só sobe quando muda. Sem isso, cada gravação do app reenviaria seis semanas
   de agenda — e a agenda muda muito menos do que o banco. */
let mapaTimer=null, agProfTimer=null;
/* ===== A agenda que a academia marca no nome do professor =====
   Vive em jvtenis/agenda_prof/<uid>: só o João escreve, só aquele professor lê
   (a regra do Firebase é quem garante). Leva o nome do aluno e o tipo da aula,
   que é o que o professor precisa para dar a aula — e nada mais do banco da
   academia: nem valor, nem saldo, nem os outros alunos.

   No app dele estas aulas são SÓ LEITURA. Se ele pudesse apagá-las, o João
   marcaria a aula, o professor tiraria, e nenhum dos dois saberia o que a
   quadra tem de verdade. Para mudar, fala com o João. */
function agendaDoProf(uid){
  const A=DB.agenda||{};
  const fixos=(A.fixos||[]).filter(f=>profDaEntrada(f)===uid)
    .map(f=>({id:f.id,dia:f.dia,hora:f.hora,titulo:String(f.titulo||''),tipo:String(f.tipo||'aula'),
              pessoas:Number(f.pessoas)||0,desde:f.desde||'',ate:f.ate||''}));
  const hoje=dKey(new Date()), lim=dKey(new Date(Date.now()+MAPA_DIAS*864e5));
  const eventos=(A.eventos||[]).filter(e=>profDaEntrada(e)===uid&&e.data>=hoje&&e.data<=lim)
    .map(e=>({id:e.id,data:e.data,hora:e.hora,titulo:String(e.titulo||''),tipo:String(e.tipo||'aula'),
              pessoas:Number(e.pessoas)||0}));
  const idsF={};fixos.forEach(f=>{idsF[f.id]=1;});
  const excecoes=(A.excecoes||[]).filter(x=>idsF[x.fixoId]).map(x=>({fixoId:x.fixoId,data:x.data}));
  return {nome:meuNomeNaQuadra(),ts:Date.now(),fixos,eventos,excecoes};
}
function publicarAgendaProf(){
  clearTimeout(agProfTimer);
  agProfTimer=setTimeout(async()=>{
    if(!CARREGADO||!hasCloud()||!ehDono())return;
    if(pareceSemente(DB.agenda))return;             // nem marcar aula falsa no nome de professor
    for(const p of profs()){
      let bloco;try{bloco=agendaDoProf(p.id);}catch(e){continue;}
      const ass=JSON.stringify({f:bloco.fixos,e:bloco.eventos,x:bloco.excecoes});
      if(_agProfEnviado[p.id]===ass)continue;      // nada mudou para ele
      try{
        await window.fbDB.ref('jvtenis/agenda_prof/'+p.id).set(bloco);
        _agProfEnviado[p.id]=ass;
      }catch(e){}
    }
  },2500);
}
async function lerAgendaProf(){
  if(ehDono()||!hasCloud()||!PROF_UID)return;
  try{
    const snap=await window.fbDB.ref('jvtenis/agenda_prof/'+PROF_UID).get();
    const v=snap.exists()?(snap.val()||null):null;
    const ass=JSON.stringify(v);
    if(ass===_agDonoLido)return;                   // repintar sem mudança tira você do lugar
    _agDonoLido=ass;
    AGENDA_DONO=v;
    /* Guardado no banco dele também: sem internet a agenda não pode sumir. */
    if(JSON.stringify(DB.agendaDono||null)!==ass){DB.agendaDono=v;persist();}
    try{renderAgenda();}catch(e){}
  }catch(e){}
}
/* As aulas da academia neste dia e hora, do ponto de vista do professor. */
function aulasDaAcademia(dk,dia,hora){
  if(ehDono())return [];
  const A=AGENDA_DONO||DB.agendaDono;
  if(!A)return [];
  const out=[];
  (A.fixos||[]).forEach(f=>{
    if(f.dia!==dia||f.hora!==hora)return;
    if(!fixoValeEm(f,dk))return;
    if((A.excecoes||[]).some(x=>x.fixoId===f.id&&x.data===dk))return;
    out.push(Object.assign({},f,{origem:'dono',doDono:1,alunoId:null}));
  });
  (A.eventos||[]).forEach(e=>{
    if(e.data===dk&&e.hora===hora)out.push(Object.assign({},e,{origem:'dono',doDono:1,alunoId:null}));
  });
  return out;
}
function publicarMapaQuadra(){
  clearTimeout(mapaTimer);
  mapaTimer=setTimeout(async()=>{
    if(!CARREGADO||!hasCloud())return;
    const uid=meuUidNaQuadra();if(!uid)return;
    if(ehDono()&&pareceSemente(DB.agenda))return;   // não espalhar ocupação falsa na quadra
    let m;try{m=meuMapaQuadra();}catch(e){return;}
    const assinatura=JSON.stringify(m.dias);
    if(assinatura===_mapaEnviado)return;
    try{
      await window.fbDB.ref('jvtenis/mapa_quadra/'+uid).set(m);
      _mapaEnviado=assinatura;
    }catch(e){}
  },2500);
}
async function lerMapaQuadra(exigir){
  if(!hasCloud()){if(exigir)throw new Error('Nuvem não conectada');return false;}
  const meu=meuUidNaQuadra();
  try{
    const snap=await window.fbDB.ref('jvtenis/mapa_quadra').get();
    const v=snap.exists()?(snap.val()||{}):{};
    const out={};
    Object.keys(v).forEach(uid=>{
      if(uid===meu)return;                       // o meu eu já vejo na minha agenda
      const bloco=v[uid]||{}, dias=bloco.dias||{};
      Object.keys(dias).forEach(dk=>{
        Object.keys(dias[dk]||{}).forEach(h=>{
          out[dk+'|'+h]={nome:String(bloco.nome||'Outro professor'),tipo:String(dias[dk][h]||'aula'),uid};
        });
      });
      /* Guarda no banco DELE as horas que a academia liberou. Guardado, e não
         só lido, para valer também quando ele abrir sem internet. */
      if(uid===UID_DONO&&bloco.liberados&&!ehDono()){
        DB.profLiberados=bloco.liberados;DB.profLiberadosTs=Date.now();
      }
    });
    /* Repintar a agenda a cada 45 segundos sem nada ter mudado tira o aluno do
       lugar em que ele estava olhando. Só redesenha quando o mapa mudou mesmo. */
    const assinatura=JSON.stringify(out);
    if(assinatura===_mapaLido)return true;
    _mapaLido=assinatura;
    MAPA_OUTROS=out;
    try{renderAgenda();}catch(e){}
    return true;
  }catch(e){if(exigir)throw e;return false;}
}
const ROTULO_TIPO_OUTRO={aula:'aula',grupo:'aula em grupo',personal:'personal',locacao:'locação',
                         torneio:'torneio',bloqueio:'quadra bloqueada',pessoal:'compromisso'};
function rotuloTipoOutro(t){return ROTULO_TIPO_OUTRO[t]||'ocupado';}
/* As horas que a academia liberou para o professor. Vem do mapa e fica guardada
   no banco dele, para valer offline.
   Quando ele nunca conseguiu ler (app novo, primeira abertura sem internet), o
   app avisa mas deixa marcar: travar tudo faria um professor sem sinal ficar
   sem conseguir trabalhar, e o mapa da quadra já impede que ele pegue hora de
   alguém. Depois da primeira leitura, vale o que o João liberou. */
function horaLiberadaProf(date,hora){
  const lib=(typeof DB!=='undefined'&&DB)?DB.profLiberados:null;
  if(!lib)return 'sem-lista';
  const doDia=lib[dKey(date)];
  return (doDia&&doDia.indexOf(hora)>=0)?'sim':'nao';
}
/* Na tela, a Gestão da academia só mostra o outro professor quando ele tem
   aula marcada. Compromisso pessoal dele, bloqueio ou hora liberada não
   aparecem — é informação dele. A trava de conflito ao salvar continua
   usando ocupadoPorOutro(), que vê tudo. */
const TIPOS_AULA_OUTRO={aula:1,grupo:1,personal:1};
function outroNaTela(date,hora){
  const o=ocupadoPorOutro(date,hora);
  if(!o)return null;
  if(ehDono()&&!TIPOS_AULA_OUTRO[o.tipo||'aula'])return null;
  return o;
}
function ocupadoPorOutro(date,hora){
  const dk=dKey(date);
  /* A aula que a academia marcou no NOME dele é a aula dele, não "hora de
     outro professor". Sem isto o mesmo horário apareceria duas vezes na tela
     dele: uma como a aula, outra como quadra ocupada pelo João. */
  if(!ehDono()&&aulasDaAcademia(dk,date.getDay(),hora).length)return null;
  return MAPA_OUTROS[dk+'|'+hora]||null;
}
/* Publica os dados que o App do Aluno lê (somente leitura, compartilhado) */
let pubTimer=null;
function publish(){
  clearTimeout(pubTimer);
  pubTimer=setTimeout(doPublish,1200);
  try{sincronizarAvisos();}catch(e){}
}

/* ===== Segurança P0 — identidade e dados privados do aluno ================= */
let VINCULOS={};
let VINC_REQ_LIST=[];
let VINC_LIDO=false;            // só depois de ler a nuvem dá para dizer quem falta
let _vincPromise=null;
function vincEsc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
async function carregarVinculos(silent){
  if(!ehDono()||!hasCloud())return VINCULOS;
  if(_vincPromise)return _vincPromise;
  _vincPromise=(async()=>{
    try{
      const [vs,rs]=await Promise.all([
        window.fbDB.ref('jvtenis/'+VINC_KEY).get(),
        window.fbDB.ref('jvtenis/'+VINC_REQ_KEY).get()
      ]);
      VINCULOS=vs.exists()?(vs.val()||{}):{};
      VINC_LIDO=true;
      const rv=rs.exists()?(rs.val()||{}):{};
      VINC_REQ_LIST=Object.keys(rv).map(uid=>Object.assign({uid:uid},rv[uid]||{})).sort((x,y)=>(x.ts||0)-(y.ts||0));
      return VINCULOS;
    }catch(e){if(!silent)toast('Não consegui carregar os acessos dos alunos');return VINCULOS;}
  })();
  try{return await _vincPromise;}finally{_vincPromise=null;renderVinculos();}
}
async function lerVinculosNuvem(){await carregarVinculos(true);return VINCULOS;}
function pedidoConfiavel(p){
  if(!p||!p.uid||!p.codigo)return false;
  const v=VINCULOS[p.uid];
  return !!(v&&v.ativo===true&&String(v.codigo||'')===String(p.codigo||''));
}
/* Mesmo prazo do app do aluno. Conta a partir de QUANDO o aluno mandou, não de
   quando a Gestão sincronizou: um cancelamento feito no prazo continua valendo
   mesmo que o app do João só abra depois. O "quando" vem, nesta ordem, da hora
   do servidor gravada no pedido (tsServ), da hora embutida na chave que o
   Firebase gera (já corrigida pelo relógio do servidor) e, só em último caso,
   do relógio do celular (ts) — que pode estar atrasado. Nada no futuro conta. */
const LIMITE_CANCEL_H_GESTAO=4;
const CHAVE_PUSH_ALFABETO='-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
function tsDaChavePush(k){
  if(typeof k!=='string'||k.length!==20)return 0;
  let t=0;for(let i=0;i<8;i++){const v=CHAVE_PUSH_ALFABETO.indexOf(k[i]);if(v<0)return 0;t=t*64+v;}
  return t;
}
function quandoAlunoEnviou(p,chave){
  const agora=Date.now(),ok=t=>t>1.6e12&&t<=agora+6e5;
  const serv=Number(p&&p.tsServ);if(ok(serv))return serv;
  const ck=tsDaChavePush(chave);if(ok(ck))return ck;
  return Math.min(Number(p&&p.ts)||agora,agora);
}
function cancelamentoTardio(p,chave){
  const aula=new Date(String(p.data||'')+'T'+String(p.hora||'')+':00').getTime();
  if(isNaN(aula))return true;
  return aula-quandoAlunoEnviou(p,chave)<LIMITE_CANCEL_H_GESTAO*3600e3;
}
function datasReserva(data,rec){
  const inicio=new Date(String(data)+'T12:00:00'),hoje=new Date(),lim=new Date(hoje.getFullYear(),hoje.getMonth(),hoje.getDate()+90,12);
  if(isNaN(inicio.getTime())||inicio>lim)return [];
  const lista=[];for(let d=new Date(inicio);d<=lim;d.setDate(d.getDate()+7)){
    lista.push(dKey(d));if(rec!=='fixo')break;
  }
  return lista;
}
function chaveReserva(data,hora){return 'reserva_'+data+'_'+String(hora).replace(':','');}
function datasConferenciaReserva(p){
  const lista=new Set(datasReserva(p.data,p.rec));
  if(p.rec==='fixo'){
    const dia=new Date(p.data+'T12:00:00').getDay(),A=DB.agenda;
    // Inclui compromissos futuros conhecidos, mesmo além da janela publicada.
    for(const e of [...(A.eventos||[]),...(DB.compromissos||[])])
      if(e.data>=p.data&&e.hora===p.hora&&new Date(e.data+'T12:00:00').getDay()===dia)lista.add(e.data);
    for(const f of A.fixos||[]){
      if(f.dia!==dia||f.hora!==p.hora||f.ate&&f.ate<p.data)continue;
      const d=new Date((f.desde&&f.desde>p.data?f.desde:p.data)+'T12:00:00');
      d.setDate(d.getDate()+((dia-d.getDay()+7)%7));lista.add(dKey(d));
      d.setDate(d.getDate()+7);if(!f.ate||dKey(d)<=f.ate)lista.add(dKey(d));
    }
  }
  return [...lista].sort();
}
function limiteGrupoHorario(evs){
  return Math.min(...evs.map(e=>[2,3,4].includes(Number(e.pessoas))?Number(e.pessoas):2));
}
function pessoasGrupoAluno(a){const n={Dupla:2,Trio:3,Quarteto:4};return n[a.tipo]||n[a.grupoTipo]||2;}
function compartilhamentoHorario(evs){
  if(!evs.length)return '';
  const tipo=evs[0].tipo;
  if(!evs.every(e=>e.tipo===tipo))return '';
  if(tipo==='grupo')return evs.length<limiteGrupoHorario(evs)?'grupo':'';
  return ['locacao','torneio'].includes(tipo)?tipo:'';
}
/* Almoço, bloqueio e compromisso do João tiram só a AULA com ele daquele
   horário: a quadra continua livre para locação e torneio. Chuva não: a
   quadra fica impraticável para todo mundo. */
function ehBloqueioPessoal(e){return !!e&&(e.tipo==='pessoal'||e.tipo==='bloqueio'&&!ehEventoChuva(e));}
/* Aula fora da quadra (personal em outro lugar) é como compromisso: o João
   está fora, a quadra fica vazia. Locação e torneio entram nela; uma aula
   marcada como fora não disputa a quadra com quem já alugou (pedido do João,
   26/10). Aula com ele na mesma hora continua barrada: ele não se divide. */
function podeAdicionarAoHorario(evs,tipo,pessoas,fora){
  if(tipo==='locacao'||tipo==='torneio')evs=evs.filter(e=>!ehBloqueioPessoal(e)&&!foraDaQuadra(e));
  else if(fora)evs=evs.filter(e=>e.tipo!=='locacao'&&e.tipo!=='torneio');
  if(!evs.length)return true;
  return compartilhamentoHorario(evs)===tipo&&(tipo!=='grupo'||(Number(pessoas)||2)===limiteGrupoHorario(evs));
}
function pedidoAgendaValido(p,a){
  if(!p||!a||!/^\d{4}-\d{2}-\d{2}$/.test(String(p.data||''))||HORAS.indexOf(String(p.hora||''))<0)return false;
  const d=new Date(p.data+'T12:00:00');if(isNaN(d.getTime())||dKey(d)!==p.data)return false;
  const dias=(d.getTime()-new Date().setHours(0,0,0,0))/864e5;
  if(dias < -1 || dias > 90)return false;
  if(p.acao==='cancelar')return true;
  if(!['fixo','pontual'].includes(p.rec))return false;
  const tipo=p.tor?'torneio':p.grupo===1?'grupo':catAgendaDe(a.tipo);
  const pessoas=p.grupo===1?limiteGrupoHorario(entriesFor(d,p.hora)):pessoasGrupoAluno(a);
  return datasConferenciaReserva(p).every(data=>{
    const date=new Date(data+'T12:00:00'),modo=slotModo(date,p.hora);
    if(!atividadePermitidaNoDia(date,tipo))return false;
    if(modo==='fechado'||modo==='loc'&&!p.repo&&!p.tor)return false;
    if(ocupadoPorOutro(date,p.hora))return false;
    const grade=entriesFor(date,p.hora);
    // O pedido não pode transformar uma vaga vazia em grupo por conta própria.
    if(p.grupo===1&&(!grade.length||!grade.every(e=>e.tipo==='grupo')))return false;
    const entradas=grade.filter(e=>!(p.id&&e.reservaId===p.id&&e.alunoId===a.id));
    return podeAdicionarAoHorario(entradas,tipo,pessoas);
  });
}
function guardarRespostaReserva(p,estado,motivo){
  if(!p.id)return;
  DB.respostasReservas=DB.respostasReservas||[];
  DB.respostasReservas=DB.respostasReservas.filter(r=>r.id!==p.id||r.codigo!==String(p.codigo||''));
  DB.respostasReservas.push({id:p.id,codigo:String(p.codigo||''),estado,motivo:motivo||'',data:p.data,hora:p.hora,ts:Date.now()});
  DB.respostasReservas=DB.respostasReservas.slice(-200);
}
function renderVinculos(){
  const box=document.getElementById('vinculos-box');if(!box)return;
  if(!ehDono()){box.innerHTML='';return;}
  const ativos=Object.keys(VINCULOS).map(uid=>({uid:uid,v:VINCULOS[uid]})).filter(x=>x.v&&x.v.ativo===true);
  const invalidos=VINC_REQ_LIST.filter(r=>!DB.alunos.some(x=>String(x.codigo||'')===String(r.codigo||''))).length;
  let h='';
  if(VINC_REQ_LIST.length){
    h+='<div style="border:1px solid var(--border);border-radius:12px;overflow:hidden;margin:8px 0 10px">';
    h+='<div style="padding:9px 11px;background:#FFF6DF;font-size:12px;font-weight:800;color:#7A5E10">🔐 '+VINC_REQ_LIST.length+' aparelho(s) aguardando aprovação individual</div>';
    h+='<div style="padding:9px 11px;background:#FFFDF6;border-top:1px solid var(--border);font-size:11.5px;line-height:1.45;color:var(--muted)">⚠ O código de 4 dígitos só localiza o cadastro. Antes de aprovar, confirme com o aluno por um canal externo (ex.: WhatsApp).</div>';
    if(invalidos>0)h+='<div style="padding:8px 11px;background:#FFF0ED;border-top:1px solid var(--border);font-size:11.5px;font-weight:800;color:#A33A27">⚠ '+invalidos+' pedido(s) com código não encontrado não podem ser aprovados.</div>';
    VINC_REQ_LIST.forEach((r,i)=>{
      const al=DB.alunos.find(x=>String(x.codigo||'')===String(r.codigo||''));
      const nome=al?al.nome:'Código não encontrado', fim=String(r.uid||'').slice(-7);
      h+='<div style="padding:10px 11px;border-top:1px solid var(--border);display:flex;align-items:center;gap:8px">'
        +'<div style="flex:1;min-width:0"><b>'+vincEsc(nome)+'</b><div class="hint">código '+vincEsc(r.codigo||'—')+' · aparelho …'+vincEsc(fim)+'</div></div>'
        +(al?'<button class="btn btn-clay" style="padding:7px 10px;font-size:11.5px" onclick="aprovarVinculoReq('+i+')">✓ Conferir e aprovar</button>':'')
        +'<button class="btn btn-ghost" style="padding:7px 10px;font-size:11.5px" onclick="recusarVinculoReq('+i+')">✕</button></div>';
    }); h+='</div>';
  }else h+='<p class="hint" style="color:var(--ok);font-weight:700">✓ Nenhum aparelho aguardando aprovação.</p>';
  if(ativos.length){
    h+='<details style="margin-top:7px"><summary style="cursor:pointer;font-size:12px;font-weight:800;color:var(--muted)">'+ativos.length+' aparelho(s) autorizado(s)</summary><div style="margin-top:7px">';
    ativos.forEach(x=>{
      const al=DB.alunos.find(a=>a.id===x.v.alunoId)||DB.alunos.find(a=>String(a.codigo||'')===String(x.v.codigo||''));
      const uidJs=String(x.uid||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      h+='<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--border)"><div style="flex:1"><b>'
        +vincEsc(al?al.nome:(x.v.nome||'Aluno'))+'</b><div class="hint">…'+vincEsc(String(x.uid).slice(-7))+'</div></div>'
        +'<button class="btn btn-ghost" style="padding:6px 9px;font-size:11px" onclick="revogarVinculo(\''+uidJs+'\')">Revogar</button></div>';
    }); h+='</div></details>';
  }
  h+=prontidaoRegraFinal(ativos);
  box.innerHTML=h;
}
/* ===== Pronto para a regra final (etapa 4)? =====
   A regra estrita fecha a cópia antiga e só aceita pedido de aparelho
   aprovado. Para o código ela está pronta; quem decide se pode publicar é a
   migração: aluno ativo sem aparelho aprovado fica, com ela, sem ver horários
   e sem conseguir agendar. Esta caixa só LISTA — não muda nada. */
/* Convite para o aluno abrir o app e pedir o acesso do aparelho. Guarda a data
   do convite só para a lista mostrar quem já foi chamado. */
const APP_ALUNO_URL='https://joaovictorteniscoach-cpu.github.io/familiajk/app-aluno/';
function convidarAparelho(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(!a.tel){toast('Sem telefone no cadastro de '+a.nome.split(' ')[0]);return;}
  const msg='Olá '+a.nome.split(' ')[0]+'! 🎾 Estou deixando o app da academia mais seguro. '
    +'Para continuar vendo seus horários e marcando aulas, abra o App do Aluno no seu celular:\n'+APP_ALUNO_URL
    +'\n\nEntre com o seu código *'+(a.codigo||'')+'*. Vai aparecer um pedido de acesso — eu confirmo por aqui e libero na hora. Qualquer dúvida me chama!';
  window.open('https://wa.me/'+foneWhats(a.tel)+'?text='+encodeURIComponent(msg),'_blank');
  a.convidadoEm=dKey(new Date());
  persist();renderVinculos();
}
const PERFIS_SEM_APP=['personal','planilha','locacao'];
const PR_ABERTO={falta:false,fora:false};   // mantém a lista aberta enquanto o João marca vários
function prontidaoRegraFinal(ativos){
  if(!VINC_LIDO)return '<p class="hint" style="margin-top:10px">Carregando a lista de aparelhos para conferir a regra final…</p>';
  const comAparelho=new Set();
  (ativos||[]).forEach(x=>{
    const al=DB.alunos.find(a=>a.id===x.v.alunoId)||DB.alunos.find(a=>String(a.codigo||'')===String(x.v.codigo||''));
    if(al)comAparelho.add(al.id);
  });
  /* Fora da conta: quem não usa o app. Personal, planilha e locação saem
     sozinhos (o João não usa o app com eles); os demais (ex.: ausentes) ele
     marca à mão. Com a regra final, se um deles abrir o app, o pedido de
     acesso continua chegando aqui para aprovar — ninguém fica trancado. */
  const ativosTodos=DB.alunos.filter(ehAtivoAluno);
  const porPerfil=ativosTodos.filter(a=>PERFIS_SEM_APP.includes(perfilDe(a)));
  const marcados=ativosTodos.filter(a=>a.semApp&&!PERFIS_SEM_APP.includes(perfilDe(a)));
  const alunos=ativosTodos.filter(a=>!PERFIS_SEM_APP.includes(perfilDe(a))&&!a.semApp);
  const sem=alunos.filter(a=>!comAparelho.has(a.id)).sort((x,y)=>x.nome.localeCompare(y.nome));
  const codRuim=alunos.filter(a=>!/^\d{4}$/.test(String(a.codigo||'')));
  const lista=arr=>arr.map(a=>vincEsc(a.nome)+' <span class="hint">· código '+vincEsc(a.codigo||'—')+'</span>').join('<br>');
  /* quem falta, com o convite à mão: um toque abre o WhatsApp do aluno */
  const listaConvite=arr=>arr.map(a=>{
    const conv=a.convidadoEm?'<span class="hint"> · convidado em '+fmtDataCurta(a.convidadoEm)+'</span>':'';
    const bt=a.tel?'<button class="btn btn-ghost pr-conv" onclick="convidarAparelho(\''+argJs(a.id)+'\')">📲 '+(a.convidadoEm?'De novo':'Convidar')+'</button>'
      :'<span class="hint">sem telefone</span>';
    const fora='<button class="btn btn-ghost pr-conv" onclick="marcarSemApp(\''+argJs(a.id)+'\',true)">🚫 Não usa</button>';
    return '<div class="pr-li"><div><b>'+vincEsc(a.nome)+'</b>'+conv+'</div><div class="pr-bts">'+bt+fora+'</div></div>';
  }).join('');
  let h='<div style="border:1px solid var(--border);border-radius:12px;padding:10px 11px;margin-top:12px">'
    +'<div style="font-size:12px;font-weight:800;letter-spacing:.4px">🔒 Pronto para a regra final?</div>';
  if(!sem.length&&!codRuim.length){
    h+='<p class="hint" style="color:var(--ok);font-weight:700;margin-top:6px">✓ Os '+alunos.length+' alunos ativos têm aparelho aprovado. Pelo lado do app, a regra final (etapa 4) pode ser publicada.</p>';
  }else{
    if(sem.length)h+='<p class="hint" style="margin-top:6px"><b>⏳ Faltam '+sem.length+' de '+alunos.length+' alunos ativos</b> com aparelho aprovado. Com a regra final, eles ficariam sem ver horários e sem conseguir agendar. Peça para abrirem o app: o pedido de acesso aparece aqui em cima.</p>'
      +'<details style="margin-top:4px"'+(PR_ABERTO.falta?' open':'')+' ontoggle="PR_ABERTO.falta=this.open"><summary style="cursor:pointer;font-size:12px;font-weight:800;color:var(--muted)">Ver quem falta e convidar ('+sem.filter(a=>a.convidadoEm).length+' já convidado'+(sem.filter(a=>a.convidadoEm).length===1?'':'s')+')</summary><div style="margin-top:6px">'+listaConvite(sem)+'</div></details>';
    if(codRuim.length)h+='<p class="hint" style="margin-top:6px;color:var(--bad,#C0392B);font-weight:700">⚠ '+codRuim.length+' aluno(s) com código fora do padrão de 4 números: a regra final recusaria os pedidos deles.</p>'
      +'<div style="font-size:12.5px;line-height:1.6">'+lista(codRuim)+'</div>';
  }
  /* quem ficou de fora da conta, para conferir e devolver se precisar */
  if(porPerfil.length||marcados.length){
    h+='<details style="margin-top:8px"'+(PR_ABERTO.fora?' open':'')+' ontoggle="PR_ABERTO.fora=this.open"><summary style="cursor:pointer;font-size:12px;font-weight:800;color:var(--muted)">Fora da conta: '
      +porPerfil.length+' de personal/planilha/locação'+(marcados.length?(' + '+marcados.length+' marcado'+(marcados.length===1?'':'s')+' "não usa o app"'):'')+'</summary><div style="margin-top:6px">'
      +marcados.map(a=>'<div class="pr-li"><div><b>'+vincEsc(a.nome)+'</b><span class="hint"> · não usa o app</span></div><button class="btn btn-ghost pr-conv" onclick="marcarSemApp(\''+argJs(a.id)+'\',false)">↩︎ Voltar</button></div>').join('')
      +(porPerfil.length?'<div class="hint" style="margin-top:6px">'+porPerfil.map(a=>vincEsc(a.nome)+' <span>('+(PERFIL_LABELS[perfilDe(a)]||perfilDe(a))+')</span>').join(' · ')+'</div>':'')
      +'</div></details>';
  }
  return h+'</div>';
}
function marcarSemApp(id,sim){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(sim)a.semApp=true;else delete a.semApp;
  persist();renderVinculos();
  toast(sim?(a.nome.split(' ')[0]+' saiu da conta da regra final'):(a.nome.split(' ')[0]+' voltou para a conta'));
}
async function aprovarVinculoReq(i){
  const r=VINC_REQ_LIST[i];if(!r)return;
  const al=DB.alunos.find(x=>String(x.codigo||'')===String(r.codigo||''));
  if(!al){toast('Código não corresponde a nenhum aluno cadastrado');return;}
  const fim=String(r.uid||'').slice(-7);
  if(!confirm('Confirme primeiro por um canal externo (ex.: WhatsApp) que '+al.nome+' está solicitando acesso no aparelho …'+fim+'.\n\nJá confirmou a identidade e quer autorizar este aparelho?'))return;
  const val={codigo:String(al.codigo||''),alunoId:al.id,nome:al.nome,ativo:true,ts:Date.now()};
  try{
    await window.fbDB.ref('jvtenis/'+VINC_KEY+'/'+r.uid).set(val);
    await window.fbDB.ref('jvtenis/'+VINC_REQ_KEY+'/'+r.uid).remove();
    VINCULOS[r.uid]=val;VINC_REQ_LIST.splice(i,1);renderVinculos();await doPublish();
    toast('🔐 Aparelho autorizado para '+al.nome);
  }catch(e){toast('Não consegui autorizar agora');}
}
async function recusarVinculoReq(i){
  const r=VINC_REQ_LIST[i];if(!r)return;
  if(!confirm('Recusar este pedido de acesso?'))return;
  try{await window.fbDB.ref('jvtenis/'+VINC_REQ_KEY+'/'+r.uid).remove();}catch(e){}
  VINC_REQ_LIST.splice(i,1);renderVinculos();toast('Pedido recusado');
}
async function revogarVinculo(uid){
  const v=VINCULOS[uid];if(!v)return;
  const al=DB.alunos.find(a=>a.id===v.alunoId)||DB.alunos.find(a=>String(a.codigo||'')===String(v.codigo||''));
  if(!confirm('Revogar o acesso deste aparelho'+(al?' de '+al.nome:'')+'?'))return;
  try{
    await window.fbDB.ref('jvtenis/'+VINC_KEY+'/'+uid).set(Object.assign({},v,{ativo:false,ts:Date.now()}));
    await window.fbDB.ref('jvtenis/'+PRIV_KEY+'/'+uid).remove();
    VINCULOS[uid]=Object.assign({},v,{ativo:false,ts:Date.now()});renderVinculos();toast('Acesso revogado');
  }catch(e){toast('Não consegui revogar agora');}
}
// Só a duração e o identificador que já pertence à grade; nenhum cadastro no mapa.
function duracaoPublicada(e){
  const n=Number(e.duracaoMin);
  return Number.isInteger(n)&&n>0&&n<=480?{duracaoMin:n}:{};
}
function gradePublicaSegura(g){
  g=g||{fixos:[],eventos:[],excecoes:[]};
  // "pessoal" vira bloqueio sem motivo: o aluno vê que não há aula, mas pode alugar ou jogar o torneio
  // aula fora da quadra também: o João está fora, a quadra fica livre (26/10)
  const tipoPublico=x=>x&&(x.tipo==='bloqueio'||x.tipo==='pessoal'||x.fora)?'bloqueio':x&&x.tipo==='grupo'?'grupo':x&&['locacao','torneio'].includes(x.tipo)?x.tipo:'ocupado';
  return {
    fixos:(g.fixos||[]).map(f=>({id:f.id,dia:f.dia,hora:f.hora,tipo:tipoPublico(f),...(f.tipo==='grupo'?{pessoas:[2,3,4].includes(Number(f.pessoas))?Number(f.pessoas):2}:{}),desde:f.desde||'',ate:f.ate||'',...duracaoPublicada(f)})),
    eventos:(g.eventos||[]).map(e=>{
      const out={id:e.id,data:e.data,hora:e.hora,tipo:tipoPublico(e),...duracaoPublicada(e)};
      if(e&&e.tipo==='grupo')out.pessoas=[2,3,4].includes(Number(e.pessoas))?Number(e.pessoas):2;
      if(e&&e.tipo==='bloqueio'&&String(e.motivo||'').toLowerCase()==='chuva')out.motivo='chuva';
      return out;
    }),
    excecoes:(g.excecoes||[]).map(x=>({fixoId:x.fixoId,data:x.data})),
    duracoes:g.duracoes||[]
  };
}
async function publicarSeguro(pub){
  if(!ehDono()||!hasCloud())return;
  const links=await lerVinculosNuvem();
  const shared={
    updatedAt:pub.updatedAt,aviso:pub.aviso||'',termo:pub.termo||'',termoVer:pub.termoVer||0,
    precos:pub.precos||{},planos:pub.planos||{},grupoPreco:pub.grupoPreco||{},horas:pub.horas||[],
    locacaoOnly:pub.locacaoOnly||[],horarioCfg:pub.horarioCfg||{},horarioData:pub.horarioData||{},
    profs:pub.profs||[],grade:gradePublicaSegura(pub.grade)
  };
  await window.fbDB.ref('jvtenis/'+SECUREPUBKEY).set(JSON.stringify(shared));
  const tarefas=[];
  Object.keys(links||{}).forEach(uid=>{
    const lk=links[uid];if(!lk||lk.ativo!==true)return;
    const base=DB.alunos.find(x=>x.id===lk.alunoId)||DB.alunos.find(x=>String(x.codigo||'')===String(lk.codigo||''));
    if(!base)return;
    const code=String(base.codigo||'');
    const al=(pub.alunos||[]).find(x=>String(x.codigo||'')===code);if(!al)return;
    const fix=(pub.grade&&pub.grade.fixos||[]).filter(f=>String(f.cod||'')===code);
    const ids=new Set(fix.map(f=>f.id));
    const priv={
      updatedAt:pub.updatedAt,aluno:al,reservasRespostas:(DB.respostasReservas||[]).filter(r=>r.codigo===code).slice(-20),historico:(pub.historico&&pub.historico[code])||[],
      gradeMeu:{fixos:fix,eventos:(pub.grade&&pub.grade.eventos||[]).filter(e=>String(e.cod||'')===code),excecoes:(pub.grade&&pub.grade.excecoes||[]).filter(x=>ids.has(x.fixoId))},
      chuvas:(pub.chuvas||[]).filter(c=>Array.isArray(c.cods)&&c.cods.some(x=>String(x||'')===code)).map(c=>({data:c.data,hora:c.hora,ts:c.ts||0,cods:[code]})),
      pix:pub.pix||'',pixNome:pub.pixNome||'',pixCidade:pub.pixCidade||'',pixTipo:pub.pixTipo||'celular',cardLink:pub.cardLink||'',torneio:pub.torneio||null
    };
    tarefas.push(window.fbDB.ref('jvtenis/'+PRIV_KEY+'/'+uid).set(JSON.stringify(priv)));
  });
  if(tarefas.length)await Promise.all(tarefas);
}
/* Bloco legado (jvtenis-app-aluno): qualquer aparelho que abre o App do Aluno
   consegue ler, mesmo sem aprovação — a regra de transição só exige login
   anônimo. Enquanto houver aluno sem aparelho aprovado ele continua existindo,
   mas só com o necessário para o app funcionar (horários, créditos, plano,
   situação e valor da mensalidade para pagar). Avaliações, presenças, datas de
   pagamento e links pessoais saem daqui e seguem só pelo bloco privado de cada
   aparelho aprovado (alunos_privados/<uid>). Os campos continuam existindo,
   vazios, para o app antigo não quebrar.
   Valores também saem: quanto cada aluno paga (mensalidade e valor da aula) só
   vai no bloco privado. O dia de vencimento fica: sem ele o app travaria o
   agendamento no dia 10 para quem vence depois. O aparelho ainda não aprovado vê
   "após aprovação" no lugar do valor (valoresOcultos). A situação (pago ou
   pendente) fica, porque é ela que libera ou trava o agendamento. */
function publicacaoLegadaEnxuta(pub,aprovados){
  const out=Object.assign({},pub);
  out.alunos=(pub.alunos||[]).map(a=>Object.assign({},a,{
    ultimoPago:'',cardLink:'',mfitLink:'',avaliacoes:[],evoMes:[],registros:[],
    mensalidade:null,valorAula:null,pagamentoMensal:null,valoresOcultos:true,
    familia:a.familia?{papel:a.familia.papel}:null
  }));
  out.historico={};
  /* Só quem ainda espera aprovação (17/12, item crítico da lista do João): o
     aluno com aparelho aprovado lê tudo pelo bloco privado e sai daqui, com
     nome, código, saldo e situação. Na grade, as aulas dele viram "ocupado",
     como na publicação segura. Nenhuma lista de códigos dos aprovados vai junto
     (revisão do PR #318). Sem a lista de vínculos (aprovados=null) a função
     monta a cópia inteira, mas o doPublish nem grava nesse caso. */
  if(aprovados instanceof Set){
    out.alunos=out.alunos.filter(a=>!aprovados.has(String(a.codigo||'')));
    const pend=new Set(out.alunos.map(a=>String(a.codigo||'')).filter(Boolean));
    out.grade=gradeLegadaSoPendentes(pub.grade,pend);
    out.chuvas=(pub.chuvas||[]).map(c=>Object.assign({},c,{cods:(Array.isArray(c.cods)?c.cods:[]).filter(x=>pend.has(String(x||'')))})).filter(c=>c.cods.length);
    out.soPendentes=1;
  }
  return out;
}
/* A grade da publicação segura (sem nome nem código) mais as aulas de quem
   ainda espera aprovação, do jeito que o app do aluno junta no aparelho
   aprovado (juntarGradeSegura). */
function gradeLegadaSoPendentes(g,pend){
  g=g||{fixos:[],eventos:[],excecoes:[]};
  const pub=gradePublicaSegura(g);
  const mf=(g.fixos||[]).filter(f=>pend.has(String(f.cod||''))),me=(g.eventos||[]).filter(e=>pend.has(String(e.cod||'')));
  const idsF=new Set(mf.map(x=>x.id)),idsE=new Set(me.map(x=>x.id));
  return {fixos:pub.fixos.filter(x=>!idsF.has(x.id)).concat(mf),eventos:pub.eventos.filter(x=>!idsE.has(x.id)).concat(me),excecoes:pub.excecoes,duracoes:pub.duracoes};
}
/* Uma vez por abertura: a Gestão não leu a lista de aparelhos aprovados e
   não atualizou a cópia de quem espera aprovação. */
let _legadoAdiadoAvisado=false;
/* Cópia aberta só com quem espera aprovação: DESLIGADA em 22/12. Ligada em 17/12,
   um aluno que usava o app ficou sem acesso e sem pedido de aparelho para o João
   aprovar: o sistema via um aparelho aprovado no nome dele, mas o celular que ele
   usa não abria pelo caminho seguro, e antes ainda abria pela cópia aberta.
   Com false, a cópia volta a levar todos (sem valores, como até 17/12). Só religar
   junto com a regra final (etapa 4), quando todo aluno ativo tiver aparelho
   aprovado e funcionando (caixa "Pronto para a regra final?"). */
let LEGADO_SO_PENDENTES=false;
function avisarLegadoAdiado(){
  console.warn('Cópia de quem espera aprovação não atualizada: lista de aparelhos não lida');
  if(_legadoAdiadoAvisado)return;_legadoAdiadoAvisado=true;
  try{toast('Não consegui ler os aparelhos aprovados: quem espera aprovação vê os dados de antes até a próxima publicação.');}catch(e){}
}
/* Códigos dos alunos com aparelho aprovado; null se os vínculos não foram lidos.
   Vínculo revogado (ativo:false) não conta: sem outro aparelho aprovado, o aluno
   volta a ser "espera aprovação", como antes desta mudança. */
function codigosComAppAprovado(links){
  if(!links||typeof links!=='object')return null;
  const s=new Set();
  Object.keys(links||{}).forEach(uid=>{
    const lk=links[uid];if(!lk||lk.ativo!==true)return;
    const base=DB.alunos.find(x=>x.id===lk.alunoId)||DB.alunos.find(x=>String(x.codigo||'')===String(lk.codigo||''));
    if(base&&base.codigo)s.add(String(base.codigo));
  });
  return s;
}
/* inativo: só quem o João marcou como inativo (arquivado===true). Quem só
   joga torneio ou só aluga a quadra fica sem plano e sem mensalidade, e
   ehAtivoAluno() o contaria como inativo: por isso aqui vale só a marca dele.
   No app do aluno, inativo não agenda nem usa crédito (decisão do João, 28/11);
   os créditos ficam guardados no cadastro. */
function alunoPublicado(a){
  const t=titularSaldo(a,'repos'),pac=titularSaldo(a,'creditos'),pacoteCompartilhado=unificado(pac);
  // Não confundir ‘só créditos’ (validade) com pacote único (saldo para os dois tipos).
  // O aluno recebe apenas a regra do próprio saldo; nenhum dado de outro cadastro.
  return ({codigo:a.codigo,nome:a.nome,tipo:pac.tipo,profId:profDoAluno(a),prof:profNome(profDoAluno(a)),plano:pacoteCompartilhado?pacoteDoAluno(pac):pac.plano,creditos:pacoteCompartilhado?saldo(a,'creditos')+saldo(a,'credGrupo'):saldo(a,'creditos'),repos:saldo(a,'repos'),reposValidas:reposValidas(a),reposVencendo:reposVencendo(a),reposModalidade:t.reposModalidade||'auto',reposValidade:t.reposValidade||'lotes',reposVenceEm:t.reposValidade==='ultima-falta'?vencimentoRepos(a):'',saldoCompartilhado:{aulas:!!bancoSaldo(a,'creditos'),locacao:!!bancoSaldo(a,'locCred')},inativo:a.arquivado===true?1:0,soCreditos:creditosUnicos()?1:0,creditosUnificados:pacoteCompartilhado?1:0,credVence:creditosUnicos()?proximoVencimento(a):null,status:situacaoMensalidade(a,mesReal()).status,ultimoPago:pagadorFamilia(a).ultimoPago||'',mensalidade:ehDependenteFamilia(a)?0:(valorCombinadoEm(a,mesReal())??a.mensalidade),pagamentoMensal:ehDependenteFamilia(a)?null:(situacaoMensalidade(a,mesReal()).exato?Object.assign({mes:mesReal()},situacaoMensalidade(a,mesReal())):null),familia:dadosFamiliaAluno(a),diaVenc:pagadorFamilia(a).diaVenc||10,cardLink:ehDependenteFamilia(a)?'':(a.cardLink||''),mfitLink:a.mfitLink||'',valorAula:a.valorAula||(a.tipo==='Personal'?130:160),locCred:saldo(a,'locCred'),credGrupo:pacoteCompartilhado?0:saldo(a,'credGrupo'),planoGrupo:pacoteCompartilhado?0:(Number(pac.planoGrupo)||0),grupoTipo:pac.grupoTipo||'',avaliacoes:(a.avaliacoes||[]).slice(-12),evoMes:serieMensal(a.avaliacoes,a.registros,24),registros:(a.registros||[]).slice(-8)});
}
/* O app do aluno monta a grade com estas horas. Meia hora só vai enquanto
   houver aula marcada nela daqui para a frente — a do aluno não pode sumir
   da tela dele. */
function horasPublicadas(){
  const hoje=dKey(new Date()),A=DB.agenda||{fixos:[],eventos:[]};
  return HORAS.filter(h=>!ehMeiaHora(h)
    ||(A.fixos||[]).some(f=>f.hora===h&&(!f.ate||f.ate>=hoje))
    ||(A.eventos||[]).some(e=>e.hora===h&&e.data>=hoje));
}
/* Cópia do mapa de horários com a meia hora fechada: sem isso o app do aluno
   cairia no padrão (aula) e ofereceria 19:30 como livre. */
function semMeiaHora(m){
  const out={};
  Object.keys(m||{}).forEach(k=>{
    const v=m[k];if(!v||typeof v!=='object'){out[k]=v;return;}
    const c=Object.assign({},v);HORAS_MEIA.forEach(h=>{c[h]='fechado';});out[k]=c;
  });
  return out;
}
async function doPublish(){
  if(!CARREGADO||cloudPending||_conflitoNuvem||_abriuSemConferir)return; // publicar só o banco confirmado
  if(!ehDono())return;                      // o App do Aluno é da academia, não do professor
  if(!hasCloud())return;
  /* Publicar a grade-semente foi o que fez o app dos alunos voltar no tempo:
     cada aluno passou a ver horários de meses atrás. Com a agenda nesse
     estado, a publicação fica suspensa até a agenda de verdade voltar. */
  if(pareceSemente(DB.agenda)){console.warn('publicação suspensa: agenda parece a grade-semente');return;}
  try{
    // 90 dias: a mesma janela que a Gestão confere num pedido de horário fixo
    const hoje=new Date();const lim=new Date();lim.setDate(lim.getDate()+90);
    const codeFor=codigoDaEntrada;   // a mesma conta que a conferência usa (horariosQueOAlunoNaoVe)
    const pub={
      updatedAt:new Date().toISOString(),
      aviso:DB.aviso||'',
      termo:DB.termo||'',
      termoVer:DB.termoVer||0,
      pix:DB.pix||'',
      pixNome:DB.pixNome||'',
      pixCidade:DB.pixCidade||'',
      pixTipo:DB.pixTipo||'celular',
      cardLink:DB.cardLink||'',
      precos:DB.precos||{avulsaPart:170,avulsaGrupo:95,locacao:70,personal:130},
      planos:PRECOS,
      grupoPreco:DB.grupoPreco||{dupla:90,trio:85,quarteto:80},
      torneio:(function(){ensureTorneios();const t=DB.torneios.lista[DB.torneios.atual];return t?{id:t.id,nome:t.nome,tipo:t.tipo,jogadores:t.jogadores.map(p=>{const i=gamesInfoTor(t,p);const {gamesManualEtapa,...pub}=p;return {...pub,gamesEtapa:i.total,gamesCompletos:i.completo};}),etapa:t.etapa||1,encerrada:!!t.encerrada,nomesGrupos:t.nomesGrupos||{}}:null;})(),
      horas:horasPublicadas(),
      chuvas:(DB.chuvas||[]).slice(-60),
      locacaoOnly:DB.locacaoOnly||[],
      horarioCfg:semMeiaHora(DB.horarioCfg||{}),
      horarioData:semMeiaHora(DB.horarioData||{}),
      /* Quem são os professores da academia. Vai só id e nome — o aluno
         precisa saber com quem treina e com quem quer treinar, nada além. */
      profs:profs().map(p=>({id:p.id,nome:p.nome})),
      alunos:DB.alunos.map(alunoPublicado),
      historico:(function(){
        const codeOf={};DB.alunos.forEach(a=>{codeOf[a.id]=a.codigo;});
        const cut=dKey(new Date(hoje.getFullYear(),hoje.getMonth(),1));const fim=dKey(hoje);const out={};
        /* Só aula realizada de verdade: falta e aviso prévio não são aula, e a
           duplicada do cartão é a mesma aula outra vez. Sem este filtro o aluno
           via no app dele um ✓ para o dia que ele avisou que não vinha. */
        const todas=DB.presencas||[];
        todas.forEach(p=>{const c=codeOf[p.alunoId];if(!c||!p.data||p.data<cut||p.data>fim)return;
          if(ehMarca(p)||ehDupManual(p,todas))return;
          /* t: jogo do torneio e locação não são aula; o app do aluno mostra
             cada um com o nome certo e fora da conta das aulas do plano. */
          const t=p.tipo||p.modo,it={data:p.data||'',hora:p.hora||''};if(t==='torneio'||t==='locacao')it.t=t;
          (out[c]=out[c]||[]).push(it);});
        Object.keys(out).forEach(c=>{out[c].sort((a,b)=>String(b.data+(b.hora||'')).localeCompare(String(a.data+(a.hora||''))));});
        return out;
      })(),
      grade:{
        /* fora:1 = aula do João fora da quadra: para os outros alunos a hora
           fica sem aula, mas livre para locação e torneio; o dono da aula
           continua vendo a dele. */
        fixos:DB.agenda.fixos.map(f=>({id:f.id,dia:f.dia,hora:f.hora,tipo:f.tipo,cod:codeFor(f),pessoas:Number(f.pessoas)||2,desde:f.desde||'',ate:f.ate||'',...(foraDaQuadra(f)?{fora:1}:{}),...duracaoPublicada(f)})),
        eventos:DB.agenda.eventos.filter(e=>e.data>=dKey(hoje)&&e.data<=dKey(lim)).map(e=>{
          const ev={id:e.id,data:e.data,hora:e.hora,tipo:e.tipo,cod:codeFor(e),pessoas:Number(e.pessoas)||2,...duracaoPublicada(e)};
          if(foraDaQuadra(e))ev.fora=1;
          // chuva marcada antes desta versão só tem o título; por isso o fallback
          const mot=e.motivo||(/chuva/i.test(e.titulo||'')?'chuva':'');
          if(mot)ev.motivo=mot;
          return ev;
        }),
        excecoes:DB.agenda.excecoes,
        duracoes:(function(){
          const out=[];
          const ini=dKey(hoje),fim=dKey(lim),ed=DB.duracoesAulas||{};
          DB.agenda.fixos.concat(DB.agenda.eventos).forEach(e=>{
            if(!e||!e.id||!e.alunoId)return;
            if(e.data){
              if(e.data<ini||e.data>fim)return;
              const n=duracaoPublicada({duracaoMin:ed[[e.data,e.hora,e.alunoId].join('|')]}).duracaoMin;
              if(n)out.push({id:e.id,data:e.data,min:n});
            }else{
              for(let d=new Date(hoje);d<=lim;d.setDate(d.getDate()+1)){
                if(d.getDay()!==e.dia)continue;
                const dk=dKey(d);
                const n=duracaoPublicada({duracaoMin:ed[presId(e,d)]}).duracaoMin;
                if(n)out.push({id:e.id,data:dk,min:n});
              }
            }
          });
          return out;
        })()
      }
    };
    /* O aluno escolhe horário olhando a grade publicada. Sem isto ele pediria
       um horário que já é de outro professor — e descobriria na porta da
       quadra. Vai só a hora ocupada, sem nome de ninguém: para o aluno é
       "Reservado", que é tudo o que ele precisa saber. */
    Object.keys(MAPA_OUTROS).forEach(ch=>{
      const [data,hora]=ch.split('|');
      if(data<dKey(hoje)||data>dKey(lim))return;
      pub.grade.eventos.push({id:'q'+data+hora,data,hora,tipo:'ocupado'});
    });
    /* Compromisso do João tira a aula do horário (a Gestão recusa aula nele),
       mas não a quadra: vai como bloqueio sem título e sem motivo, e o aluno
       ainda pode pedir locação ou jogo do torneio. */
    (DB.compromissos||[]).forEach(c=>{
      if(!c||!c.data||!c.hora||c.data<dKey(hoje)||c.data>dKey(lim))return;
      pub.grade.eventos.push({id:'k'+c.data+c.hora,data:c.data,hora:c.hora,tipo:'bloqueio'});
    });
    if(LEGADO_SO_PENDENTES){
      /* Lista de aparelhos lida agora, direto da nuvem (não a guardada): se a
         leitura falhar, a cópia aberta fica como estava, em vez de voltar a
         levar todos os alunos (revisão do PR #318). */
      let aprovados=null;
      try{const vs=await window.fbDB.ref('jvtenis/'+VINC_KEY).get();aprovados=codigosComAppAprovado(vs.exists()?(vs.val()||{}):{});}catch(e){}
      if(aprovados)await cloudSet(PUBKEY,JSON.stringify(publicacaoLegadaEnxuta(pub,aprovados)));   // só quem espera aprovação
      else avisarLegadoAdiado();
    }else await cloudSet(PUBKEY,JSON.stringify(publicacaoLegadaEnxuta(pub)));   // cópia com todos, como até 17/12 (LEGADO_SO_PENDENTES desligado)
    try{await publicarSeguro(pub);}catch(e){console.warn('Publicação segura pendente:',e);}
    // Nó público mínimo: só os três preços de grupo, que é tudo o que o site
    // do jvtenis.com.br precisa. Sem ele, o site teria que ler a publicação
    // inteira — e aí os dados dos alunos precisariam ficar abertos a todos.
    try{
      const mini=Object.assign({},DB.grupoPreco||{dupla:90,trio:85,quarteto:80});
      mini.status_quadra=statusQuadraValor();
      await window.fbDB.ref('jvtenis/precos_publicos').set(mini);
    }catch(e){}
  }catch(e){/* melhor esforço */}
}
/* Importa agendamentos feitos pelos alunos no App do Aluno (fila push do Firebase) */
let syncing=false;
/* Pedido aceito e cancelado antes do mesmo sync deixava, no mesmo envio,
   "reserva_X/processado": true e "reserva_X": null. O Firebase recusa um
   caminho dentro de outro que está sendo apagado: a fila nunca era limpa e a
   vaga ficava presa até a data passar. Apagar a chave inteira já cobre o que
   havia dentro dela, então o caminho interno sai do envio. Só mexe na fila. */
function updatesFilaSemConflito(u){
  const out={},apagadas=new Set(Object.keys(u).filter(k=>u[k]===null&&k.indexOf('/')<0));
  Object.keys(u).forEach(k=>{
    const i=k.indexOf('/');
    if(i>0&&apagadas.has(k.slice(0,i)))return;
    out[k]=u[k];
  });
  return out;
}
/* ===== Lista de espera =====
   O aluno pede para ser avisado quando um horário reservado liberar. O app
   dele avisa sozinho quando a vaga abre (todos da lista; quem marcar primeiro
   fica com ela — a reserva única na fila garante isso). Aqui a Gestão guarda a
   lista (DB.espera) e mostra a vaga liberada com o botão de avisar no WhatsApp.
   Nada aqui muda aula, saldo ou valor. */
function listaEspera(){return Array.isArray(DB.espera)?DB.espera:[];}   // só lê: abrir a tela não muda o banco
/* Ainda vale: data por vir, aluno existe e ainda não está marcado no horário. */
function esperaValida(e){
  if(!e||e.data<dKey(new Date())||!DB.alunos.some(a=>a.id===e.alunoId))return false;
  return !entriesFor(new Date(e.data+'T12:00:00'),e.hora).some(x=>x.alunoId===e.alunoId);
}
function esperaDoHorario(dk,hora){return listaEspera().filter(e=>e.data===dk&&e.hora===hora&&esperaValida(e));}
function aplicarPedidoEspera(p,a){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(p.data||''))||HORAS.indexOf(String(p.hora||''))<0)return false;
  const antes=listaEspera().length;
  DB.espera=listaEspera().filter(e=>!(e.alunoId===a.id&&e.data===p.data&&e.hora===p.hora));
  if(p.acao==='espera'&&p.data>=dKey(new Date()))DB.espera.push({id:String(p.id||('w'+Date.now())).slice(0,40),alunoId:a.id,data:p.data,hora:p.hora,ts:Number(p.ts)||Date.now()});
  return DB.espera.length!==antes||p.acao==='espera';
}
/* Some da lista o que já passou e quem conseguiu a vaga. Devolve se mudou. */
function limparEspera(){
  if(!Array.isArray(DB.espera))return false;
  const antes=DB.espera.length;
  DB.espera=listaEspera().filter(esperaValida);
  return DB.espera.length!==antes;
}
function horarioLiberado(dk,hora){
  const evs=entriesFor(new Date(dk+'T12:00:00'),hora).filter(e=>!ehBloqueioPessoal(e));
  return !evs.some(ehEventoChuva)&&(!evs.length||compartilhamentoHorario(evs)==='grupo');
}
/* Horários com lista de espera que estão livres agora, do mais próximo ao mais longe. */
function vagasLiberadasEspera(){
  const grupos={};
  listaEspera().forEach(e=>{if(esperaValida(e))(grupos[e.data+'|'+e.hora]=grupos[e.data+'|'+e.hora]||[]).push(e);});
  return Object.keys(grupos).sort().map(k=>{const [data,hora]=k.split('|');return {data,hora,lista:grupos[k].slice().sort((x,y)=>x.ts-y.ts)};})
    .filter(v=>horarioLiberado(v.data,v.hora));
}
const dataEspera=dk=>String(dk).split('-').reverse().slice(0,2).join('/');
function msgVagaEspera(a,data,hora){
  return 'Olá '+String(a.nome||'').split(' ')[0]+'! 🎾 A vaga de '+dataEspera(data)+' às '+hora
    +' que você estava esperando abriu. Se quiser, é só marcar no app — quem marcar primeiro fica com ela.';
}
function avisarEspera(alunoId,data,hora){
  const a=DB.alunos.find(x=>x.id===alunoId);if(!a)return;
  const fone=foneWhats(a.tel);if(!fone){toast(a.nome+' não tem WhatsApp no cadastro');return;}
  window.open('https://wa.me/'+fone+'?text='+encodeURIComponent(msgVagaEspera(a,data,hora)),'_blank');
}
function abrirHorarioEspera(data,hora){
  agDate=new Date(data+'T12:00:00');irParaAba('agenda');openSlot(hora);
}
function esperaNoSlotHtml(){
  if(!slotCtx)return '';
  const dk=dKey(slotCtx.date),lista=esperaDoHorario(dk,slotCtx.hora).slice().sort((x,y)=>x.ts-y.ts);
  if(!lista.length)return '';
  const livre=horarioLiberado(dk,slotCtx.hora);
  return '<div class="esp-slot"><b>🔔 Lista de espera ('+lista.length+')</b>'
    +(livre?'<small>A vaga está livre: avise quem espera. Quem marcar primeiro no app fica com ela.</small>':'<small>Se a vaga liberar, o app de cada um avisa sozinho.</small>')
    +lista.map((e,i)=>{const a=DB.alunos.find(x=>x.id===e.alunoId);if(!a)return '';
      return '<div class="esp-linha"><span>'+(i+1)+'. '+esc(a.nome)+'</span>'
        +(livre&&foneWhats(a.tel)?'<button class="btn btn-ghost" type="button" onclick="avisarEspera(\''+argJs(a.id)+'\',\''+dk+'\',\''+slotCtx.hora+'\')">Avisar no WhatsApp</button>':'')+'</div>';}).join('')
    +'</div>';
}
async function syncRequests(silent){
  if(syncing)return;syncing=true;
  if(!hasCloud()){if(!silent)toast('Nuvem (Firebase) não conectada');syncing=false;return;}
  if(_conflitoNuvem||_abriuSemConferir){syncing=false;return;}
  try{
    await carregarVinculos(true);
    const ref=window.fbDB.ref('jvtenis/fila_agendamentos'),snap=await ref.get();
    if(!snap.exists()){if(!silent)toast('Nenhum agendamento novo de alunos');return;}
    const fila=snap.val()||{},updates=Object.create(null);
    const chaves=Object.keys(fila).sort((x,y)=>(Number(fila[x].ts)||0)-(Number(fila[y].ts)||0)||x.localeCompare(y));
    let n=0,nc=0,nb=0,nr=0,ne=0;const tardios=[];
    const finalizar=(key,p,aceito)=>{
      const relacionados=Object.keys(fila).filter(k=>k===key||fila[k].principal===key&&fila[k].uid===p.uid&&String(fila[k].codigo)===String(p.codigo));
      for(const k of relacionados)updates[aceito?(k+'/processado'):k]=aceito?true:null;
    };
    chaves.forEach((key,idx)=>{
      const p=fila[key];if(!p||typeof p!=='object')return;
      if(p.processado){
        const date=new Date(p.data+'T12:00:00');
        if(key===chaveReserva(p.data,p.hora)&&(p.data<dKey(new Date())||!entriesFor(date,p.hora).length))updates[key]=null;
        return;
      }
      if(p.travaSomente)return;
      if(!pedidoConfiavel(p)){nb++;return;}
      const a=DB.alunos.find(x=>String(x.codigo)===String(p.codigo));
      if(p.acao==='espera'||p.acao==='sair_espera'){   // lista de espera: só guarda, não mexe na agenda
        if(a&&aplicarPedidoEspera(p,a))ne++;
        updates[key]=null;return;
      }
      if(!pedidoAgendaValido(p,a)){
        nr++;guardarRespostaReserva(p,'recusado','Horário indisponível. Escolha outra vaga.');
        finalizar(key,p,false);return;
      }
      const tipo=p.tor?'torneio':p.grupo===1?'grupo':catAgendaDe(a.tipo);
      if(p.acao==='cancelar'&&cancelamentoTardio(p,key)){
        tardios.push((a.nome||'').split(' ')[0]+' '+fmtDataCurta(p.data)+' '+p.hora);
        guardarRespostaReserva(p,'recusado','Cancelamento fora do prazo. Fale com o João.');
        updates[key]=null;return;
      }
      if(p.acao==='cancelar'){
        const dia=new Date(p.data+'T12:00:00').getDay();
        const fx=DB.agenda.fixos.filter(f=>f.alunoId===a.id&&f.dia===dia&&f.hora===p.hora&&fixoValeEm(f,p.data));
        for(const f of fx)if(!DB.agenda.excecoes.some(x=>x.fixoId===f.id&&x.data===p.data))DB.agenda.excecoes.push({fixoId:f.id,data:p.data});
        DB.agenda.eventos=DB.agenda.eventos.filter(e=>!(e.alunoId===a.id&&e.data===p.data&&e.hora===p.hora));
        nc++;updates[key]=null;
        const lock=chaveReserva(p.data,p.hora);
        if(fila[lock]&&String(fila[lock].codigo)===String(a.codigo)&&!entriesFor(new Date(p.data+'T12:00:00'),p.hora).length)updates[lock]=null;
        guardarRespostaReserva(p,'cancelado','');
      }else{
        const jaAplicado=p.id&&[...DB.agenda.fixos,...DB.agenda.eventos].some(e=>e.reservaId===p.id&&e.alunoId===a.id);
        if(!jaAplicado){
          const date=new Date(p.data+'T12:00:00'),base={id:(p.rec==='fixo'?'f':'e')+Date.now()+idx,hora:p.hora,titulo:a.nome,tipo,alunoId:a.id,reservaId:p.id||'',repo:p.repo?1:0};
          if(tipo==='grupo')base.pessoas=p.grupo===1?limiteGrupoHorario(entriesFor(date,p.hora)):pessoasGrupoAluno(a);
          const pf=profPedido(p,a);if(pf)base.profId=pf;
          if(p.rec==='fixo')DB.agenda.fixos.push({...base,dia:date.getDay(),desde:p.data});
          else DB.agenda.eventos.push({...base,data:p.data});
          n++;
        }
        guardarRespostaReserva(p,'confirmado','');
        // A criação única continua bloqueada até o horário ser liberado na agenda.
        if(key===chaveReserva(p.data,p.hora))finalizar(key,p,true);else updates[key]=null;
      }
    });
    if(Object.keys(updates).length){
      limparEspera();
      persist();
      // Não consumir pedidos antes da confirmação durável da agenda. Outra
      // sessão pode ter alterado o banco durante a leitura: o CAS recusa.
      if(!await gravarAgora()){if(!silent)toast('Pedidos mantidos na fila — confirme a gravação da agenda antes de continuar.');return;}
      await doPublish();
      // O SDK usa hasOwnProperty: converter o mapa interno para objeto comum.
      await ref.update(updatesFilaSemConflito(updates));
      renderAgenda();
    }
    const liberadas=nc>0?vagasLiberadasEspera():[];
    if(n>0||nc>0)toast('📥 '+n+' reserva(s) · '+nc+' cancelamento(s) de alunos'+(nr?' · '+nr+' recusado(s) por conflito':'')
      +(liberadas.length?' · 🔔 '+liberadas.length+' vaga(s) com lista de espera':''));
    else if(ne>0&&!silent)toast('🔔 Lista de espera atualizada');
    else if(!silent&&!tardios.length)toast(nb?'Há '+nb+' solicitação(ões) aguardando vínculo do aparelho':nr?'Horário indisponível: pedido recusado e aluno avisado':'Nenhuma novidade de alunos');
    if(tardios.length)toast('⚠️ Cancelamento fora do prazo não aplicado (a aula continua na agenda): '+tardios.join(', '));
  }catch(e){if(!silent)toast('Não consegui confirmar a sincronização. Os pedidos ainda serão conferidos.');}
  finally{syncing=false;}
}

/* ===== Status público da quadra — nó mínimo, sem peso no site ============ */
const STATUS_QUADRA_OPCOES={
  liberada:{rotulo:'🟢 Liberada'},
  avaliacao:{rotulo:'🟡 Em avaliação'},
  chuva:{rotulo:'🌧️ Fechada por chuva'},
  fechada:{rotulo:'🔴 Temporariamente fechada'}
};
function statusQuadraValor(){
  const v=DB&&DB.statusQuadra;
  return v&&STATUS_QUADRA_OPCOES[v.status]?v:{status:'avaliacao',atualizado_em:'',ts:0};
}
function renderStatusQuadraGestao(){
  const el=document.getElementById('quadra-status-atual');if(!el)return;
  const v=statusQuadraValor(),o=STATUS_QUADRA_OPCOES[v.status];
  el.textContent=o.rotulo+(v.atualizado_em?' · '+v.atualizado_em:'');
  document.querySelectorAll('[data-quadra-status]').forEach(function(b){
    b.classList.toggle('btn-clay',b.getAttribute('data-quadra-status')===v.status);
    b.classList.toggle('btn-ghost',b.getAttribute('data-quadra-status')!==v.status);
  });
  if(typeof renderQuadraInicio==='function')renderQuadraInicio();
}
async function definirStatusQuadra(status){
  if(!ehDono()||!STATUS_QUADRA_OPCOES[status])return;
  const d=new Date(),pad=n=>String(n).padStart(2,'0');
  const v={status:status,atualizado_em:pad(d.getDate())+'/'+pad(d.getMonth()+1)+' '+pad(d.getHours())+':'+pad(d.getMinutes()),ts:Date.now()};
  DB.statusQuadra=v;
  persist();renderStatusQuadraGestao();
  if(hasCloud()){
    try{await window.fbDB.ref('jvtenis/precos_publicos/status_quadra').set(v);toast('Status da quadra atualizado');}
    catch(e){toast('Status salvo no app; publicação na nuvem pendente');}
  }else toast('Status salvo no app; sem conexão com a nuvem');
}
setTimeout(renderStatusQuadraGestao,1800);

setInterval(()=>{carregarVinculos(true);syncRequests(true);carregarNotifs();carregarConfirmacoes();carregarCadastros();carregarAutoAval();lerMapaQuadra();lerAgendaProf();},45000);
setTimeout(carregarAutoAval,4000);

/* ===== Autoavaliações enviadas pelos alunos ===== */
let AUTOAVAL=[];
async function carregarAutoAval(){
  if(!hasCloud())return;
  try{
    await carregarVinculos(true);
    const snap=await window.fbDB.ref('jvtenis/fila_autoaval').get();
    const v=snap.exists()?(snap.val()||{}):{};
    AUTOAVAL=Object.keys(v).map(k=>Object.assign({_k:k},v[k])).filter(x=>x&&x.codigo&&pedidoConfiavel(x)).sort((a,b)=>(b.ts||0)-(a.ts||0));
  }catch(e){}
  renderAvaliacoes();
}
function autoAvalDe(a){return AUTOAVAL.filter(x=>String(x.codigo||'').toUpperCase()===String(a.codigo||'').toUpperCase());}
// Abre a avaliação já preenchida com o que o aluno respondeu — o João revisa e salva.
function usarAutoAval(id,chave){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const env=AUTOAVAL.find(x=>x._k===chave);if(!env){toast('Autoavaliação não encontrada');return;}
  openAvalModal(id);
  Object.keys(AVAL_ESCALA).forEach(g=>{
    AVAL_ESCALA[g].itens.forEach(it=>{
      const v=Number(env[g]&&env[g][it.k])||0;
      if(v>0)setAval(g,it.k,v);
    });
  });
  if(env.obs){const o=document.getElementById('av-obs');if(o)o.value='(aluno) '+env.obs;}
  const ai=document.getElementById('av-editaviso');
  if(ai){ai.style.display='block';ai.textContent='📝 Preenchido com a autoavaliação de '+(env.nome||a.nome)+' ('+((env.data||'').split('-').reverse().join('/'))+'). Ajuste o que discordar e salve — só então entra no histórico.';}
  toast('Respostas do aluno carregadas — revise e salve');
}
async function descartarAutoAval(chave){
  if(!confirm('Descartar esta autoavaliação?'))return;
  try{await window.fbDB.ref('jvtenis/fila_autoaval/'+chave).remove();}catch(e){}
  AUTOAVAL=AUTOAVAL.filter(x=>x._k!==chave);renderAvaliacoes();toast('Autoavaliação descartada');
}
setTimeout(()=>{carregarVinculos(true);carregarConfirmacoes();carregarCadastros();},3500);   // primeira carga: confirmações + cadastros do site

/* ================= AVISOS (sininho) ================= */
let NOTIF=[],notifSeen=Number((typeof localStorage!=='undefined'&&localStorage.getItem('jv-notif-seen'))||0),notifMax=notifSeen,notifPrimeira=true;
/* ===== AVISOS (notificações do sistema) =====
   iPhone não suporta "new Notification": em PWA instalada só funciona
   registration.showNotification(). Por isso mostramos pelo service worker
   sempre que ele existir, e só caímos no construtor no desktop. */
function avisosEstado(){
  if(!('Notification' in window)){
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent);
    const naTela=window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;
    return (ios&&!naTela)?'instalar':'nao-suportado';
  }
  return Notification.permission;   // 'granted' | 'denied' | 'default'
}
function mostrarAviso(titulo,corpo,icone){
  if(!('Notification' in window)||Notification.permission!=='granted')return Promise.resolve(false);
  const opts={body:corpo||'',icon:icone||'',badge:icone||'',tag:'jvtenis'};
  if('serviceWorker' in navigator&&navigator.serviceWorker.ready){
    return navigator.serviceWorker.ready
      .then(reg=>reg.showNotification(titulo,opts).then(()=>true))
      .catch(()=>{try{new Notification(titulo,opts);return true;}catch(e){return false;}});
  }
  try{new Notification(titulo,opts);return Promise.resolve(true);}catch(e){return Promise.resolve(false);}
}
async function ativarAvisos(iconeTeste){
  const st=avisosEstado();
  if(st==='instalar'){toast('📲 Adicione o app à Tela de Início para receber avisos');pintarAvisos();return;}
  if(st==='nao-suportado'){toast('Este navegador não envia avisos');pintarAvisos();return;}
  if(st==='denied'){toast('🔕 Avisos bloqueados — libere nos ajustes do navegador');pintarAvisos();return;}
  if(st==='granted'){
    const ok=await mostrarAviso('Avisos ligados 🎾','Academia João Victor Tênis',iconeTeste);
    const nuvem=await registrarAvisosNuvem();
    toast(nuvem==='ok'?'🔔 Avisos ligados, também com o app fechado':ok?'🔔 Aviso de teste enviado!':'Não consegui enviar o aviso de teste');
    pintarAvisos();return;
  }
  try{
    const r=await Notification.requestPermission();
    if(r==='granted'){
      const ok=await mostrarAviso('Avisos ligados 🎾','Academia João Victor Tênis',iconeTeste);
      const nuvem=await registrarAvisosNuvem();
      toast(nuvem==='ok'?'🔔 Pronto! Avisos ligados, também com o app fechado.':ok?'🔔 Pronto! Aviso de teste enviado.':'Permissão dada, mas o aviso não apareceu');
    }else toast('Sem problema — dá para ligar depois neste botão');
  }catch(e){toast('Não consegui pedir a permissão');}
  pintarAvisos();
}
function pintarAvisos(){
  const b=document.getElementById('btn-avisos');if(!b)return;
  const st=avisosEstado();
  let nuvem=false;try{nuvem=st==='granted'&&localStorage.getItem('jv-avisos-nuvem-gestao')==='1';}catch(e){}
  const txt={granted:nuvem?'🔔 Avisos ligados, também com o app fechado':'🔔 Avisos ligados · testar',denied:'🔕 Avisos bloqueados',
             instalar:'📲 Instale na Tela de Início',
             'nao-suportado':'🔕 Sem avisos neste navegador'}[st]||'🔔 Ativar avisos';
  b.textContent=txt;
  b.dataset.st=st;
  const el=document.getElementById('avisos-nuvem-st'),bt=document.getElementById('btn-aviso-teste');
  if(el){
    const v=AVISOS_NUVEM,min=v&&v.ts?Math.max(0,Math.round((Date.now()-Number(v.ts))/60000)):null;
    el.textContent=servidorAvisosAtivo()
      ?'Avisos com o app fechado: servidor ligado (última rodada há '+(min<1?'menos de 1 min':min+' min')+'). Alunos recebem lembrete de aula, vencimento e vaga liberada; você recebe os pedidos.'
      :'Avisos com o app fechado: servidor ainda não ligado.';
  }
  if(bt)bt.style.display=(servidorAvisosAtivo()&&nuvem)?'':'none';
}
function pedirPermissaoNotif(){pintarAvisos();}
function notificarNavegador(txt){mostrarAviso('Academia JV Tênis 🎾',txt,'jv-icone-gestao-192.png');}
/* ===== Avisos com o app fechado (servidor grátis na Cloudflare) =====
   servidor-avisos/ roda a cada 2 minutos e grava jvtenis/avisos_estado (hora da
   rodada e chave pública de push). A Gestão só PREPARA os avisos dos próximos
   dias em jvtenis/avisos_saida:
   - aula, locação e torneio de amanhã: às 19h da véspera;
   - vencimento da mensalidade de quem está pendente: 3 dias antes, no dia e
     3 dias depois (se ainda pendente), 9h;
   - vaga liberada da lista de espera: na hora (de noite, às 7h).
   O servidor manda na hora certa e anota em avisos_enviados. Textos sem valor
   e sem desconto. Sem servidor vivo, nada é gravado e nada muda. */
const AVISOS_DIAS=3,AVISO_HORA_AULA=19,AVISO_HORA_VENC=9;
const NOME_AVISO={aula:['🎾','Aula'],grupo:['🎾','Aula em grupo'],personal:['🏋️','Treino'],locacao:['🔑','Locação da quadra'],torneio:['🏆','Jogo do torneio']};
let AVISOS_NUVEM=null,_avisosGravado='',_avisosTimer=null,_avisoTeste=0,_avisosIntervalo=null;
function idAviso(){return Array.from(arguments).map(x=>String(x).replace(/[^A-Za-z0-9_-]/g,'')).join('_');}
function servidorAvisosAtivo(agora){
  const v=AVISOS_NUVEM;
  return !!(v&&typeof v.chave==='string'&&v.chave&&(agora||Date.now())-Number(v.ts||0)<36*3600000);
}
function montarAvisos(agora){
  agora=agora||Date.now();
  const out={},base=new Date(agora),porId={},DIA_MS=86400000;
  base.setHours(12,0,0,0);
  DB.alunos.forEach(a=>{porId[a.id]=a;});
  const primeiro=n=>String(n||'').trim().split(/\s+/)[0]||'Aluno';
  const corpoDe=t=>t==='locacao'?'Bom jogo! Se precisar mudar, fale com o João.':t==='torneio'?'Boa sorte! 🎾':'Se não puder ir, cancele pelo app até 4 horas antes.';
  for(let i=1;i<=AVISOS_DIAS;i++){
    const d=new Date(base);d.setDate(d.getDate()+i);
    const dk=dKey(d),meiaNoite=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
    const quando=new Date(d.getFullYear(),d.getMonth(),d.getDate()-1,AVISO_HORA_AULA,0).getTime();
    HORAS.forEach(h=>{
      const evs=entriesFor(d,h);
      if(evs.some(ehEventoChuva))return;                  // chuva: nada acontece
      const semAula=evs.some(e=>e.tipo==='bloqueio');      // almoço/bloqueio: só locação e torneio
      const hm=h.split(':').map(Number),ini=new Date(d.getFullYear(),d.getMonth(),d.getDate(),hm[0],hm[1]||0).getTime();
      const ate=Math.min(ini-3600000,meiaNoite);           // "amanhã" só vale até a meia-noite
      if(ate<=agora)return;
      evs.forEach(e=>{
        const nm=NOME_AVISO[e.tipo];if(!nm||!e.alunoId)return;
        if(semAula&&(e.tipo==='aula'||e.tipo==='grupo'||e.tipo==='personal'))return;
        const a=porId[e.alunoId];if(!a||a.arquivado===true||!a.codigo)return;
        const cod=String(a.codigo);
        out[idAviso('a',cod,dk,h)]={cod,alvo:cod,tipo:'aula',data:dk,hora:h,quando,ate,t:nm[0]+' '+nm[1]+' amanhã às '+h,c:corpoDe(e.tipo),g:'aula'};
        const r=responsavelFamilia(a);
        if(r&&r.codigo&&String(r.codigo)!==cod)
          out[idAviso('a',r.codigo,cod,dk,h)]={cod:String(r.codigo),alvo:cod,tipo:'aula',data:dk,hora:h,quando,ate,t:nm[0]+' '+nm[1]+' de '+primeiro(a.nome)+' amanhã às '+h,c:corpoDe(e.tipo),g:'aula'};
      });
    });
  }
  const mk=mesReal(),hoje=new Date(agora),ult=new Date(hoje.getFullYear(),hoje.getMonth()+1,0).getDate();
  const corpoVenc='Pague pelo app: o Pix já vem com o valor certo. Se já pagou, desconsidere.';
  DB.alunos.forEach(a=>{
    if(!a.codigo||!pendenteDoFechamento(a,mk)||!(valorMensalidadeEm(a,mk)>0))return;
    const dia=Math.min(Number(a.diaVenc)||10,ult),cod=String(a.codigo);
    const q3=new Date(hoje.getFullYear(),hoje.getMonth(),dia-3,AVISO_HORA_VENC).getTime();
    const q0=new Date(hoje.getFullYear(),hoje.getMonth(),dia,AVISO_HORA_VENC).getTime();
    const fim=new Date(hoje.getFullYear(),hoje.getMonth(),dia,23,59).getTime();
    if(q3+12*3600000>agora&&q3-agora<(AVISOS_DIAS+1)*DIA_MS)
      out[idAviso('v',cod,mk,'3')]={cod,tipo:'venc',quando:q3,ate:q3+12*3600000,t:'Sua mensalidade do tênis vence em 3 dias (dia '+dia+')',c:corpoVenc,g:'venc'};
    if(fim>agora&&q0-agora<(AVISOS_DIAS+1)*DIA_MS)
      out[idAviso('v',cod,mk,'0')]={cod,tipo:'venc',quando:q0,ate:fim,t:'Sua mensalidade do tênis vence hoje',c:corpoVenc,g:'venc'};
    /* 3 dias depois, só se continuar pendente (pedido do João, 27/10). Quem
       paga antes sai da lista na próxima gravação e o aviso some. */
    const qd=new Date(hoje.getFullYear(),hoje.getMonth(),dia+3,AVISO_HORA_VENC).getTime();
    if(qd+12*3600000>agora&&qd-agora<(AVISOS_DIAS+1)*DIA_MS)
      out[idAviso('v',cod,mk,'d3')]={cod,tipo:'venc',quando:qd,ate:qd+12*3600000,t:'Lembrete: sua mensalidade do tênis venceu no dia '+dia,c:corpoVenc,g:'venc'};
  });
  const hAgora=hoje.getHours();
  const qVaga=(hAgora>=7&&hAgora<22)?0:new Date(hoje.getFullYear(),hoje.getMonth(),hoje.getDate()+(hAgora>=22?1:0),7).getTime();
  vagasLiberadasEspera().forEach(v=>{
    const p=v.data.split('-').map(Number),hm=v.hora.split(':').map(Number);
    const ate=new Date(p[0],p[1]-1,p[2],hm[0],hm[1]||0).getTime()-1800000;
    if(ate<=agora)return;
    v.lista.forEach(e=>{
      const a=porId[e.alunoId];if(!a||!a.codigo)return;const cod=String(a.codigo);
      out[idAviso('e',cod,v.data,v.hora)]={cod,tipo:'espera',quando:qVaga,ate,t:'🔔 Vaga liberada: '+dataEspera(v.data)+' às '+v.hora,c:'Quem marcar primeiro fica com ela. Toque para reservar no app.',g:'espera'};
    });
  });
  if(_avisoTeste&&agora-_avisoTeste<30*60000)
    out[idAviso('t',_avisoTeste)]={para:'joao',tipo:'teste',quando:0,ate:_avisoTeste+30*60000,t:'🔔 Teste de aviso',c:'Se você está vendo isto, os avisos no celular estão funcionando.',g:'teste'};
  return out;
}
async function lerEstadoAvisos(){
  if(!hasCloud()||!ehDono())return null;
  try{const s=await window.fbDB.ref('jvtenis/avisos_estado').get();AVISOS_NUVEM=s.exists()?s.val():null;}catch(e){}
  try{pintarAvisos();}catch(e){}
  return AVISOS_NUVEM;
}
function sincronizarAvisos(){
  if(!hasCloud()||!ehDono()||!servidorAvisosAtivo())return;
  clearTimeout(_avisosTimer);_avisosTimer=setTimeout(gravarAvisos,3000);
}
async function gravarAvisos(){
  // os mesmos cuidados da publicação: só com o banco confirmado
  if(!CARREGADO||cloudPending||_conflitoNuvem||_abriuSemConferir)return false;
  if(!hasCloud()||!ehDono()||!servidorAvisosAtivo())return false;
  let itens;try{itens=montarAvisos(Date.now());}catch(e){console.warn('avisos: não montei',e);return false;}
  const s=JSON.stringify(itens);if(s===_avisosGravado)return true;
  try{await window.fbDB.ref('jvtenis/avisos_saida').set(itens);_avisosGravado=s;return true;}
  catch(e){console.warn('avisos: não gravei',e&&e.message);return false;}
}
function iniciarAvisosNuvem(){
  if(!hasCloud()||!ehDono())return;
  lerEstadoAvisos().then(sincronizarAvisos);
  clearInterval(_avisosIntervalo);
  _avisosIntervalo=setInterval(()=>lerEstadoAvisos().then(sincronizarAvisos),30*60000);
  if('Notification' in window&&Notification.permission==='granted')registrarAvisosNuvem();
}
async function testarAvisoCelular(){
  if(!servidorAvisosAtivo()){toast('O servidor de avisos ainda não está ligado.');return;}
  if(localStorage.getItem('jv-avisos-nuvem-gestao')!=='1'){toast('Ligue os avisos deste aparelho primeiro (botão acima).');return;}
  _avisoTeste=Date.now();
  const ok=await gravarAvisos();
  toast(ok?'🔔 Teste a caminho: chega em até 2 minutos.':'Não consegui preparar o teste agora.');
}
/* Inscreve este aparelho no push do navegador com a chave pública do servidor
   e guarda o endereço em avisos_tokens/<uid>/gestao. Sem servidor, não faz nada. */
function b64uParaBytes(s){s=String(s).replace(/-/g,'+').replace(/_/g,'/');const b=atob(s+'='.repeat((4-s.length%4)%4));return Uint8Array.from(b,c=>c.charCodeAt(0));}
function bytesParaB64u(buf){let s='';new Uint8Array(buf).forEach(b=>{s+=String.fromCharCode(b);});return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function registrarAvisosNuvem(){
  try{
    if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)||Notification.permission!=='granted')return 'sem-suporte';
    const u=(window.firebase&&firebase.auth&&firebase.auth().currentUser)||null;if(!u||!hasCloud())return 'sem-login';
    if(!AVISOS_NUVEM)await lerEstadoAvisos();
    if(!servidorAvisosAtivo())return 'sem-servidor';
    const chave=AVISOS_NUVEM.chave,reg=await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    if(sub&&sub.options&&sub.options.applicationServerKey&&bytesParaB64u(sub.options.applicationServerKey)!==chave){try{await sub.unsubscribe();}catch(e){}sub=null;}
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64uParaBytes(chave)});
    const j=sub.toJSON();if(!j||!j.endpoint||!j.keys)return 'falhou';
    await window.fbDB.ref('jvtenis/avisos_tokens/'+u.uid+'/gestao').set({e:j.endpoint,p:j.keys.p256dh,a:j.keys.auth,ts:Date.now()});
    try{localStorage.setItem('jv-avisos-nuvem-gestao','1');}catch(e){}
    try{pintarAvisos();}catch(e){}
    return 'ok';
  }catch(e){console.warn('avisos no celular:',e&&e.message);return 'falhou';}
}
/* Quando o aluno mandou, em palavras. A Gestão só busca os avisos quando está
   aberta: um cancelamento feito às 23h aparece de manhã e, sem a hora, parecia
   ter sido feito agora, dentro do prazo de 4h. */
function quandoEnviadoTxt(ts){
  const d=new Date(Number(ts)||0);if(!Number(ts)||isNaN(d.getTime()))return '';
  const hm=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  const h=new Date(),ontem=new Date(h.getFullYear(),h.getMonth(),h.getDate()-1,12);
  if(dKey(d)===dKey(h))return 'hoje às '+hm;
  if(dKey(d)===dKey(ontem))return 'ontem às '+hm;
  return 'dia '+String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+' às '+hm;
}
/* Pedido de locação do app do aluno ("pediu locação 1h30"): ainda não está na
   agenda. Antes aparecia como "reservou ✅ — Aula", parecendo já marcado. */
function ehPedidoLocacao(n){return !!n&&/^pediu loca/.test(String(n.acao||''));}
function textoNotif(n){
  if(n.acao==='resultado')return '🏆 '+(n.nome||'Aluno')+': '+(n.texto||'enviou um resultado');
  if(n.texto)return '🛒 '+(n.nome||'Aluno')+': '+n.texto;
  const dd=n.data?n.data.split('-').reverse().slice(0,2).join('/'):'';
  if(ehPedidoLocacao(n)){
    const dur=String(n.acao).replace(/^pediu loca\S*\s*/,'').slice(0,12);
    return '🔑 '+(n.nome||'Aluno')+' pediu locação'+(dur?' ('+dur+')':'')+' — '+dd+' '+(n.hora||'')+' · toque para lançar na agenda';
  }
  const tipo=n.tipo==='personal'?'Personal':(n.tipo==='grupo'?'Grupo':(n.tipo==='locacao'?'Locação':(n.tipo==='torneio'?'🏆 Torneio':'Aula')));
  const ac=n.acao==='cancelou'?'cancelou ❌':'reservou ✅';
  return (n.nome||'Aluno')+' '+ac+' — '+tipo+' · '+dd+' '+(n.hora||'');
}
async function carregarNotifs(){
  if(!hasCloud())return;
  try{
    await carregarVinculos(true);
    const snap=await window.fbDB.ref('jvtenis/notificacoes').get();
    const v=snap.exists()?(snap.val()||{}):{};
    NOTIF=Object.keys(v).map(k=>v[k]).filter(n=>n&&n.ts&&pedidoConfiavel(n)).sort((a,b)=>b.ts-a.ts).slice(0,60);
    const max=NOTIF.length?NOTIF[0].ts:0;
    if(!notifPrimeira&&max>notifMax){
      const novas=NOTIF.filter(n=>n.ts>notifMax);
      novas.slice(0,3).forEach(n=>{const q=quandoEnviadoTxt(n.ts);notificarNavegador(textoNotif(n)+(q?' · enviado '+q:''));});
      if(novas.length)toast('🔔 '+novas.length+' novo(s) aviso(s) de alunos');
    }
    notifMax=Math.max(notifMax,max);notifPrimeira=false;
    updateBell();
  }catch(e){}
}
function updateBell(){
  const b=document.getElementById('bell-badge');if(!b)return;
  const unread=NOTIF.filter(n=>n.ts>notifSeen).length;
  if(unread>0){b.style.display='flex';b.textContent=unread>9?'9+':String(unread);}else b.style.display='none';
  atualizarBadges();
}
function abrirNotifs(){
  pedirPermissaoNotif();
  renderNotifList();
  notifSeen=Date.now();try{localStorage.setItem('jv-notif-seen',String(notifSeen));}catch(e){}
  updateBell();
  document.getElementById('ov-notif').classList.add('on');
}
function renderNotifList(){
  atualizarBadges();
  const el=document.getElementById('notif-list');if(!el)return;
  if(!NOTIF.length){el.innerHTML='<div class="empty">Nenhum aviso ainda. Quando um aluno reservar ou cancelar, aparece aqui.</div>';return;}
  el.innerHTML=NOTIF.map((n,i)=>{
    const cor=n.acao==='cancelou'?'var(--c-bloq)':'var(--c-loc)';
    const vai=destinoNotif(n);
    // nome e texto vêm do aluno: esc() antes de ir para a tela
    return `<div class="mov${vai?' mov-vai':''}" style="border-left:4px solid ${cor}"${vai?` onclick="irDoAviso(${i})"`:''}>`
      +`<div class="mov-l"><b>${esc(textoNotif(n))}</b><span>enviado ${quandoEnviadoTxt(n.ts)}</span></div>`
      +(vai?'<span class="mov-seta">›</span>':'')+'</div>';
  }).join('');
}
/* O número "a receber" existe; a lista de quem deve também, logo abaixo na
   mesma tela. Faltava só o caminho entre os dois. */
/* Abre/fecha uma seção do Início. Começam sempre fechadas: o estado não é
   guardado, então cada abertura do app parte do painel enxuto. */
function dobrar(id,forcar){
  const d=document.getElementById(id);if(!d)return;
  if(forcar===true)d.classList.add('on');
  else if(forcar===false)d.classList.remove('on');
  else d.classList.toggle('on');
}
function marcarDobra(id,n,bom){
  const e=document.getElementById(id);if(!e)return;
  e.textContent=n;
  e.classList.toggle('zero',!!bom);
}
function verPendentes(){
  dobrar('dob-pend',true);            // sem isto o alerta rolaria até uma seção fechada
  const alvo=document.getElementById('pend-list');
  if(!alvo)return;
  alvo.scrollIntoView({behavior:'smooth',block:'center'});
  alvo.classList.add('achei');
  setTimeout(()=>alvo.classList.remove('achei'),2700);
}
/* Cartão "Créditos em aberto" leva à tela Alunos, focada em quem tem reposição
   pendente — que é onde as reposições de cada aluno são vistas e dadas baixa. */
function verReposicoes(){
  focoRepos=DB.alunos.some(a=>ehAtivoAluno(a)&&reposValidas(a)>0);   // só filtra se houver reposição válida (a mesma conta do Início); senão mostra todos
  irParaAba('alunos');
  renderAlunos();
  const list=document.getElementById('alunos-list');
  if(list)list.scrollIntoView({behavior:'smooth',block:'start'});
}
function limparFocoRepos(){focoRepos=false;renderAlunos();}
/* ===== Badges da barra: quantas novidades por aba desde a última visita =====
   Reaproveita a classificação de destinoNotif: agenda = reservas e
   cancelamentos, torneio = resultados. O carimbo do que já foi visto fica no
   aparelho; na primeira vez começa "agora", para não mostrar um número enorme
   de avisos antigos logo depois de instalar. */
let VISTO=(function(){
  try{const v=JSON.parse(localStorage.getItem('jv-visto')||'null');if(v)return v;}catch(e){}
  const agora=Date.now();return {agenda:agora,torneio:agora,_novo:1};
})();
function salvarVisto(){try{localStorage.setItem('jv-visto',JSON.stringify(VISTO));}catch(e){}}
if(VISTO._novo){delete VISTO._novo;salvarVisto();}
function contarNovidades(){
  const c={agenda:0,torneio:0};
  (typeof NOTIF!=='undefined'?NOTIF:[]).forEach(n=>{
    const d=destinoNotif(n); if(d!=='agenda'&&d!=='torneio')return;
    if((n.ts||0)>(VISTO[d]||0))c[d]++;
  });
  return c;
}
function pintarBadge(id,n){
  const el=document.getElementById(id);if(!el)return;
  if(n>0){el.textContent=n>9?'9+':String(n);el.classList.add('on');}
  else el.classList.remove('on');
}
function atualizarBadges(){
  const c=contarNovidades();
  pintarBadge('nb-agenda',c.agenda);
  pintarBadge('nb-torneio',c.torneio);
}
/* Abrir a aba zera o contador dela — o que estava lá passou a ser visto. */
function marcarVisto(tab){
  if(tab!=='agenda'&&tab!=='torneio')return;
  VISTO[tab]=Date.now();salvarVisto();atualizarBadges();
}

/* Para onde cada aviso leva. Devolve null quando não há destino — aí a linha
   não finge ser botão. */
function destinoNotif(n){
  if(!n)return null;
  if(n.acao==='resultado')return 'torneio';
  if(n.texto)return 'pedidos';                 // compra, plano, mensalidade
  if(n.data&&n.hora)return 'agenda';
  return null;
}
/* Leva o João até a mudança que o aluno fez, em vez de ele caçar na mão. */
function irDoAviso(i){
  const n=NOTIF[i];if(!n)return;
  const d=destinoNotif(n);if(!d)return;
  closeModal('ov-notif');
  if(d==='torneio'){irParaAba('torneio');return;}
  if(d==='pedidos'){abrirPedidos();return;}
  // agenda: dia certo, visão de dia, rolar até o horário e piscar o slot
  const p=String(n.data).split('-');
  agDate=new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));
  irParaAba('agenda');
  // o próprio botão "Dia" já ajusta agView, as classes e redesenha
  const bDia=document.querySelector('#pg-agenda .seg button');
  if(bDia)bDia.click(); else {agView='dia';renderAgenda();}
  /* Pedido de locação: abre o horário com o cliente e "Locação" já escolhidos.
     Nada é gravado até o João conferir e tocar em Adicionar. */
  if(ehPedidoLocacao(n)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(String(n.hora))){
    openSlot(n.hora);
    const a=DB.alunos.find(x=>String(x.codigo)===String(n.codigo)),sa=document.getElementById('s-aluno');
    if(a&&sa){sa.value=a.id;slotPickAluno();}else document.getElementById('s-titulo').value=n.nome||'';
    document.getElementById('s-tipo').value='locacao';document.getElementById('s-rec').value='pontual';toggleGrupoWrap();
    const dur=String(n.acao).replace(/^pediu loca\S*\s*/,'').slice(0,12);
    toast('🔑 Confira e toque em Adicionar para lançar a locação'+(dur?' ('+dur+')':''));
    return;
  }
  setTimeout(()=>{
    const slot=document.querySelector('.slot[data-drop-h="'+n.hora+'"]');
    if(!slot){toast('Não achei o horário '+n.hora+' nesse dia');return;}
    slot.scrollIntoView({behavior:'smooth',block:'center'});
    slot.classList.add('slot-piscando');
    setTimeout(()=>slot.classList.remove('slot-piscando'),2600);
    const corpo=slot.querySelector('.slot-body');
    if(corpo&&!corpo.classList.contains('has'))
      toast('Esse horário está livre — a mudança já foi aplicada');
  },220);
}
/* Troca de aba sem depender do botão clicado: acha o da barra pelo onclick.
   Financeiro e Gráficos moram no "Mais" e não têm botão próprio, então quem
   fica aceso é o "Mais" — em vez do Início, que acenderia por engano. */
function irParaAba(id){
  const b=[...document.querySelectorAll('.nav button')]
    .find(x=>(x.getAttribute('onclick')||'').indexOf("go('"+id+"'")===0);
  go(id, b||document.getElementById('nav-mais')||document.querySelector('.nav button'));
}
function abrirMais(){
  const p=document.getElementById('mais-pop'),f=document.getElementById('mais-fundo'),n=document.querySelector('.nav');
  if(p.classList.contains('on')){fecharMais();return;}   // tocar de novo fecha
  p.style.bottom=(n.offsetHeight+8)+'px';                // encosta na barra, seja qual for a altura
  p.classList.add('on');f.classList.add('on');
  document.getElementById('nav-mais').classList.add('aberto');
}
function fecharMais(){
  document.getElementById('mais-pop').classList.remove('on');
  document.getElementById('mais-fundo').classList.remove('on');
  const b=document.getElementById('nav-mais');if(b)b.classList.remove('aberto');
}
function irDoMais(id){fecharMais();irParaAba(id);window.scrollTo({top:0});}
function irAcessosAluno(){irParaAba('appaluno');}
/* ===== Porta de entrada =====
   Quando abrir direto era razoável: um dono, um aparelho, banco aberto. Hoje há
   professores e a regra do servidor decide quem lê o quê — e um link aberto no
   celular de outra pessoa mostrava a casca do painel da academia, vazia e
   gravando só no aparelho, sem pedir nada e sem explicar por quê.

   A trava é estreita de propósito: só barra quem não se identificou E não tem
   dados deste espaço no aparelho. O app continua abrindo offline no celular de
   quem já usa — que é o caso que não pode quebrar. */
/* "Tem dados aqui" precisa querer dizer dados DE VERDADE.
   Perguntar só se existe algo gravado não serve: o próprio app grava um banco
   novo e vazio na primeira abertura (agenda-semente, campos padrão). Na segunda
   vez o aparelho "já tinha dados" e a porta se abria sozinha — foi assim que o
   celular emprestado voltou a entrar sem pedir nada. */
function bancoTemConteudo(raw){
  try{
    const d=JSON.parse(raw||'null');
    if(!d)return false;
    return (d.alunos||[]).length>0||(d.lancamentos||[]).length>0||(d.presencas||[]).length>0;
  }catch(e){return false;}
}
function precisaEntrar(){
  if(window.AUTH_USER)return false;                              // já identificado
  if(typeof firebase==='undefined'||!firebase.auth)return false; // sem login disponível: não trava ninguém
  if(bancoTemConteudo(lsGet(KEY)))return false;                  // este aparelho já tem os dados daqui
  return true;
}
function checarPortaEntrada(){
  const ov=document.getElementById('ov-entrar');if(!ov)return;
  if(!precisaEntrar()){ov.classList.remove('on');return;}
  renderEntrar();
  ov.classList.add('on');
}
function renderEntrar(){
  const el=document.getElementById('entrar-box');if(!el)return;
  const est='width:100%;padding:11px 12px;margin-bottom:8px;border:1px solid var(--border);border-radius:10px;font-size:14px;background:#fff;color:var(--text)';
  el.innerHTML='<input id="ent-email" type="email" inputmode="email" autocomplete="username" placeholder="seu e-mail" style="'+est+'">'
    +'<input id="ent-senha" type="password" autocomplete="current-password" placeholder="sua senha" style="'+est+'">'
    +'<div class="backup-row"><button class="btn btn-clay" id="ent-btn" onclick="entrarPelaPorta()">🔑 Entrar</button></div>'
    +'<div class="backup-row" style="margin-top:8px"><button class="btn btn-ghost" id="ent-g-btn" onclick="entrarPelaPortaGoogle()">Entrar com o Google</button></div>'
    +'<p class="hint" id="ent-msg" style="margin-top:10px"></p>';
}
function entrarMsg(txt,erro){
  const m=document.getElementById('ent-msg');if(!m)return;
  m.style.whiteSpace='pre-line';
  m.textContent=txt;m.style.color=erro?'var(--bad,#C0392B)':'var(--muted)';m.style.fontWeight=erro?'700':'';
}
/* Depois de entrar, recarrega. O load() já rodou com o banco vazio deste
   aparelho; seguir daqui deixaria a tela vazia até alguém fechar o app. */
async function entrarPelaPorta(){
  const e=document.getElementById('ent-email'), s=document.getElementById('ent-senha');
  const b=document.getElementById('ent-btn');
  if(!e||!s)return;
  const email=(e.value||'').trim(), senha=s.value||'';
  if(!email||!senha){entrarMsg('Preencha e-mail e senha.',true);return;}
  if(b){b.disabled=true;b.textContent='Entrando…';}
  entrarMsg('');
  try{
    await firebase.auth().signInWithEmailAndPassword(email,senha);
    location.reload();
  }catch(err){
    const c=String(err&&err.code||'');
    entrarMsg(c.indexOf('wrong-password')>=0||c.indexOf('invalid-credential')>=0 ? 'E-mail ou senha não conferem.'
      : c.indexOf('user-not-found')>=0 ? 'Não existe conta com esse e-mail.'
      : c.indexOf('too-many-requests')>=0 ? 'Muitas tentativas seguidas. Espere alguns minutos.'
      : c.indexOf('network')>=0 ? 'Sem conexão agora. Tente de novo.'
      : String(err&&err.message||err), true);
    if(b){b.disabled=false;b.textContent='🔑 Entrar';}
  }
}
async function entrarPelaPortaGoogle(){
  const b=document.getElementById('ent-g-btn');
  if(b){b.disabled=true;b.textContent='Abrindo…';}
  entrarMsg('');
  try{
    const r=await comGoogle(function(p){return firebase.auth().signInWithPopup(p);});
    if(r&&r.redirecionar){await firebase.auth().signInWithRedirect(provedorGoogle());return;}
    location.reload();
  }catch(err){
    entrarMsg(erroGoogleTexto(err),true);
    if(b){b.disabled=false;b.textContent='Entrar com o Google';}
  }
}
/* Entrou com uma conta que ninguém conhece?
   O app decide o banco pelo uid, então uma conta nova — Google recém-criado,
   e-mail errado — cai no modo professor e abre um espaço vazio. Quem passa por
   isso sem aviso conclui que os dados sumiram.

   A conferência é aqui, e não logo depois do login, porque entrar com um uid
   diferente RECARREGA a página (é o que impede gravar o dado de um no banco do
   outro). Depois do recarregamento não existe mais "logo depois do login" —
   existe só o boot. Então é no boot que se pergunta. */
async function conferirAcessoProf(){
  if(ehDono()||!PROF_UID||!hasCloud())return;
  let existe=null;
  try{
    const snap=await window.fbDB.ref('jvtenis/professores/'+PROF_UID).get();
    existe=snap.exists();
  }catch(e){return;}              // não deu para conferir: não acusa ninguém
  if(existe)return;
  const f=document.getElementById('fita-prof');
  if(f){
    f.style.display='';
    f.style.background='#8A2C18';
    f.innerHTML='⚠️ Esta conta não tem acesso aqui. Nada foi perdido — os dados estão na conta certa. '
      +'<button onclick="sairConta()" style="margin-left:8px;padding:3px 10px;border-radius:7px;border:1px solid rgba(255,255,255,.5);background:transparent;color:#fff;font-weight:700">sair</button>';
  }
  toast('⚠️ Conta sem acesso — entre com a conta certa');
}
/* Diz na tela de quem é o app que está aberto. Sem isso, o professor e o João
   veriam telas idênticas com bancos diferentes — e no dia em que os dois
   usassem o mesmo aparelho, ninguém saberia onde estava gravando. */
function pintarModo(){
  try{document.body.dataset.modo=MODO;}catch(e){}
  const f=document.getElementById('fita-prof');if(!f)return;
  if(ehDono()){f.style.display='none';return;}
  const nome=(typeof DB!=='undefined'&&DB&&DB.profNome)?String(DB.profNome):'';
  f.style.display='';
  f.textContent='👨‍🏫 App do professor'+(nome?(' · '+nome):'')+' — estes são os seus alunos e os seus números.';
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')fecharMais();});

async function limparNotifs(){
  if(!confirm('Limpar todos os avisos?'))return;
  if(hasCloud()){try{await window.fbDB.ref('jvtenis/notificacoes').remove();}catch(e){}}
  NOTIF=[];updateBell();renderNotifList();
}
setTimeout(carregarNotifs,2500);

/* ================= FILA DE PEDIDOS (compras, planos, mensalidade) ================= */
let pedFila=[];
async function syncPedidos(silent){
  if(!hasCloud()){renderPedList();return;}
  try{
    await carregarVinculos(true);
    const snap=await window.fbDB.ref('jvtenis/fila_pedidos').get();
    const v=snap.exists()?(snap.val()||{}):{};
    pedFila=Object.entries(v).map(([key,m])=>({key,...m})).filter(p=>pedidoConfiavel(p)).sort((a,b)=>(a.ts||0)-(b.ts||0));
  }catch(e){pedFila=[];}
  updatePedBadge();
  const ov=document.getElementById('ov-ped');if(ov&&ov.classList.contains('on'))renderPedList();
}
function updatePedBadge(){
  const b=document.getElementById('ped-badge');if(!b)return;
  const cadN=Object.keys((typeof CADASTROS!=='undefined'&&CADASTROS)||{}).length;
  const total=pedFila.length+cadN;
  if(total){b.style.display='flex';b.textContent=total>9?'9+':String(total);}else b.style.display='none';
  const nb=document.getElementById('nb-inicio');
  if(nb){if(total){nb.textContent=total>9?'9+':String(total);nb.classList.add('on');}else nb.classList.remove('on');}
}
function pedEsc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function pedDesc(p){
  const quem=p.nome||'Aluno';
  if(p.kind==='mensalidade')return quem+' vai pagar a mensalidade ('+fmt(p.valor||0)+') · '+(p.metodo||'');
  if(p.kind==='plano')return quem+' quer o plano '+(p.cat==='Misto'?(p.desc||'montado'):((p.cat||'')+' Flex '+(p.plano||'')))+' ('+fmt(p.valor||0)+'/mês)';
  if(p.kind==='compra')return quem+' quer '+(p.item||'item')+(p.valor?(' ('+fmt(p.valor)+')'):'')+' · '+(p.metodo||'');
  if(p.kind==='termo')return quem+' aceitou o termo de uso ✅';
  if(p.kind==='renovacao')return quem+' quer MANTER os treinos em '+(p.mes||'próximo mês')+(p.valor?(' · '+fmt(p.valor)):'')+' 🗓️';
  if(p.kind==='descontoRepos')return quem+' quer abater '+fmtCred(p.qtd||0)+' reposição(ões) na mensalidade'+(p.valor?(' ('+fmt(p.valor)+')'):'')+' 💰';
  return quem+' enviou um pedido';
}
function abrirPedidos(){renderPedList();document.getElementById('ov-ped').classList.add('on');}
function renderPedList(){
  const el=document.getElementById('ped-list');if(!el)return;
  const cadKeys=Object.keys((typeof CADASTROS!=='undefined'&&CADASTROS)||{});
  if(!pedFila.length&&!cadKeys.length){el.innerHTML='<div class="empty">Nenhum pedido no momento. Cadastros, compras, planos e avisos de pagamento aparecem aqui.</div>';return;}
  const cadHtml=cadKeys.map(k=>{
    const c=CADASTROS[k]||{}, keyJs=argJs(k);
    return '<div style="display:flex;align-items:center;gap:8px;border-left:4px solid var(--clay);padding:11px 0 11px 9px;border-bottom:1px solid var(--border)">'
      +'<div style="flex:1;min-width:0"><div><b>🆕 Novo acesso · '+vincEsc(c.nome||'Aluno')+'</b></div>'
      +'<div style="opacity:.7;font-size:11px;margin-top:2px">'+cadastroContato(c)+'</div></div>'
      +'<div style="display:flex;gap:6px"><button class="ap" onclick="aprovarCadastro(\''+keyJs+'\')">Aprovar</button>'
      +'<button class="ds" onclick="descartarCadastro(\''+keyJs+'\')">✕</button></div></div>';
  }).join('');
  el.innerHTML=cadHtml+pedFila.map(p=>{
    const q=new Date(p.ts||Date.now());
    const hm=String(q.getHours()).padStart(2,'0')+':'+String(q.getMinutes()).padStart(2,'0');
    const cor=p.kind==='plano'?'var(--gold-light)':'var(--c-loc)';
    return '<div style="display:flex;align-items:center;gap:8px;border-left:4px solid '+cor+';padding:11px 0 11px 9px;border-bottom:1px solid var(--border)">'+
      '<div style="flex:1;min-width:0"><div><b>'+pedEsc(pedDesc(p))+'</b></div>'+
      '<div style="opacity:.65;font-size:11px;margin-top:2px">recebido '+String(q.getDate()).padStart(2,'0')+'/'+String(q.getMonth()+1).padStart(2,'0')+' '+hm+'</div></div>'+
      '<div style="display:flex;gap:6px"><button class="ap" onclick="aceitarPedido(\''+argJs(p.key)+'\')">Aceitar</button>'+
      '<button class="ds" onclick="descartarPedido(\''+argJs(p.key)+'\')">✕</button></div></div>';
  }).join('');
}
function aceitarPedido(key){
  const p=pedFila.find(x=>x.key===key);if(!p)return;
  const a=DB.alunos.find(x=>x.codigo===p.codigo);
  if(a&&temFamilia(a)&&p.kind==='plano'){toast('Plano família: ajuste as aulas de cada pessoa e o total no responsável pelo cadastro.');return;}
  if(a&&p.kind==='plano'&&!saldoProprio(a)){toast('Saldo compartilhado: ajuste o pacote no cadastro de '+titularSaldo(a,'creditos').nome+'.');return;}
  if(p.kind==='mensalidade'){
    if(!a){toast('Aluno não encontrado — confira o cadastro');return;}
    registrarPagamento(a.id,{pedidoKey:key,valor:p.valor,metodo:p.metodo});
    return;
  }else if(p.kind==='plano'){
    if(!a){toast('Aluno não encontrado — confira o cadastro');return;}
    if(['Particular','Dupla','Trio','Quarteto','Grupo','Personal'].indexOf(p.cat)>=0)a.tipo=p.cat;
    if(p.cat==='Misto'){   // plano montado pelo aluno: parte particular + parte em grupo
      a.tipo='Particular';
      a.plano=Number(p.plano)||0;
      a.planoGrupo=Number(p.planoGrupo)||0;
      a.grupoTipo=p.grupoTipo||a.grupoTipo||'Dupla';
      mover(a,'creditos',a.plano-saldo(a,'creditos'),'Plano misto aprovado');
      mover(a,'credGrupo',a.planoGrupo-saldo(a,'credGrupo'),'Plano misto aprovado');
      a.mensalidade=Number(p.valor)||a.mensalidade;
      toast('✓ Plano de '+a.nome+': '+a.plano+' particular + '+a.planoGrupo+' em grupo ('+a.grupoTipo+')');
    }else{
      a.plano=Number(p.plano)||a.plano;
      a.mensalidade=Number(p.valor)||precoMensal(a.tipo,a.plano)||a.mensalidade;
      toast('✓ Plano de '+a.nome+' atualizado: '+a.tipo+' Flex '+a.plano);
    }
    atualizarValorCombinadoAtual(a);atualizarSituacaoExata(a,mesReal());
  }else if(p.kind==='termo'){
    if(a){a.termoAceitoEm=p.ts||Date.now();toast('✓ '+a.nome+' aceitou o termo');}else{toast('Termo aceito');}
  }else if(p.kind==='renovacao'){
    toast((a?a.nome:'Aluno')+' quer manter os treinos — renove o mês quando o pagamento cair.');
  }else if(p.kind==='descontoRepos'){
    /* Pedido antigo, de quando o app abatia reposição na mensalidade sozinho.
       Isso saiu: reposição agora é conversa entre você e o aluno. O pedido é
       recusado sem mexer em saldo nenhum. */
    toast('Abatimento de reposição saiu do app — combine direto com '+(a?a.nome:'o aluno'));
  }else if(p.kind==='compra'){
    const item=p.item||'';
    const cat=/loca/i.test(item)?'locacao':(/cr[eé]dito/i.test(item)?'outro':'avulsa');
    if(Number(p.valor)>0){
      DB.lancamentos.push({id:'l'+Date.now(),mes:monthKey(),desc:item+(p.nome?(' · '+p.nome):''),valor:Number(p.valor),cat,data:dKey(new Date())});
      toast('✓ Lançado no caixa: '+item+' ('+fmt(p.valor)+')');
    }else{
      toast('Pedido aceito — combine o valor e lance no Caixa');
    }
  }
  if(hasCloud())window.fbDB.ref('jvtenis/fila_pedidos/'+key).remove().catch(()=>{});
  pedFila=pedFila.filter(x=>x.key!==key);
  persist();renderAll();updatePedBadge();renderPedList();
}
function descartarPedido(key){
  if(hasCloud())window.fbDB.ref('jvtenis/fila_pedidos/'+key).remove().catch(()=>{});
  pedFila=pedFila.filter(x=>x.key!==key);updatePedBadge();renderPedList();
}
setTimeout(()=>syncPedidos(true),2800);
setInterval(()=>syncPedidos(true),30000);

/* ================= NAVEGAÇÃO ================= */
function go(id,btn){
  document.body.dataset.pagina=id;
  if(typeof fecharMais==='function')fecharMais();
  if(typeof fecharFicha==='function')fecharFicha();
  if(typeof fecharRenovaMes==='function')fecharRenovaMes();
  if(id!=='seg'&&typeof soEsteFerr==='function')soEsteFerr('');   // resultado velho não fica aberto
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('on'));
  document.getElementById('pg-'+id).classList.add('on');
  document.querySelectorAll('.nav button').forEach(b=>b.classList.remove('on'));
  /* Resumo, Caixa, Cobranças e Fechamento são abas do Financeiro: a barra acende
     "Financeiro" venha de onde vier (atalho do Início, voz, cartão), e a aba de
     dentro acende a tela aberta. A última aba fica guardada para o próximo toque. */
  const ehFin=ehAbaFin(id);
  const ehAlunos=['alunos','aval','appaluno'].includes(id);
  const ehAgenda=id==='agtools';
  const principal=(ehFin||id==='precos')?document.getElementById('nav-fin'):ehAlunos
    ?document.querySelector(`.nav button[onclick^="go('alunos'"]`):ehAgenda
    ?document.querySelector(`.nav button[onclick^="go('agenda'"]`):btn;
  (principal||btn).classList.add('on');
  document.querySelectorAll('[data-aluno-aba]').forEach(b=>{
    const on=b.dataset.alunoAba===id;
    b.classList.toggle('on',on);
    if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  if(ehFin){
    document.querySelectorAll('.fin-abas button').forEach(b=>{const on=b.dataset.aba===id;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));});
    try{localStorage.setItem('jv-fin-aba',id);}catch(e){}
  }
  rolarSemAnimacao(0);
  if(id==='cobr')copiarCobrancas();
  if(id==='agenda'){syncRequests(true);marcarVisto('agenda');if(wkAutoFit)wkZoomFit();setTimeout(rolarAgendaAgora,80);}
  if(id==='lanc'){filtroLancCat=null;cxBusca='';cxEditando=false;caixaDia=null;renderMovs();}   // abrir a Caixa pela barra mostra tudo
  if(id==='fech')abrirFechamento();
  if(id==='profs')prepararAluguel();
  if(id==='graf'){let g='dinheiro';try{g=localStorage.getItem('jv-graf-aba')||g;}catch(e){}abaGraficos(g);renderGraf();}
  if(id==='aval')renderAvaliacoes();
  if(id==='appaluno'){renderConfigAppAluno();if(typeof carregarVinculos==='function')carregarVinculos(true);}
  if(id==='torneio'){renderTorneio();syncTorneio(true);marcarVisto('torneio');}
  if(id==='seg'){const bpu=document.querySelector('[data-box="pu-box"]');if(bpu)bpu.hidden=!pacoteUnicoAtivo();   // Pacote único só aparece se estiver ligado (13/11)
    if(typeof renderConta==='function')renderConta();}
}
/* ===== Financeiro (03/12, pedido do João) =====
   Uma aba só na barra para o dinheiro, com quatro abas por dentro. As telas e as
   contas são as mesmas de antes (renderFin, renderMovs, abrirFechamento e a lista
   de cobranças do Início): só mudou o caminho até elas. */
/* função (e não const) para valer mesmo se go() rodar antes desta linha */
function ehAbaFin(id){return ['fin','lanc','cobr','fech'].includes(id);}
function irFinanceiro(btn){
  let id='fin';try{id=localStorage.getItem('jv-fin-aba')||'fin';}catch(e){}
  if(!ehAbaFin(id))id='fin';
  go(id,btn);
}
function abaFin(id){
  if(!ehAbaFin(id))id='fin';
  go(id,document.getElementById('nav-fin')||document.querySelector('.nav button'));
}
/* Cobranças do Financeiro = a lista "Cobranças pendentes" do Início, com os mesmos
   botões (Registrar pagamento, Cobrar). Copiada depois de cada desenho do Início. */
function copiarCobrancas(){
  const de=document.getElementById('pend-list'),para=document.getElementById('fin-pend-list');
  if(de&&para)para.innerHTML=de.innerHTML;
}
function shiftMonth(d){
  curMonth+=d;
  if(curMonth<0){curMonth=11;curYear--;}
  if(curMonth>11){curMonth=0;curYear++;}
  renderAll();
}
function monthKey(){return curYear+'-'+String(curMonth+1).padStart(2,'0');}
/* Começa SEMPRE oculto: o painel costuma ser aberto na frente do aluno. O olho
   revela durante a sessão, mas na próxima abertura volta a esconder — por isso
   a escolha não é guardada no aparelho. */
let hideVals=false;
function fmt(v){if(hideVals)return 'R$ ••••';return 'R$ '+Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:0,maximumFractionDigits:2});}
function updateEyeBtn(){
  const b=document.getElementById('eye-btn');if(!b)return;
  const openSvg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const closedSvg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4 6 10 6 10-6 10-6"/><line x1="4.5" y1="14.3" x2="3.3" y2="17"/><line x1="9" y1="16.3" x2="8.4" y2="19.2"/><line x1="15" y1="16.3" x2="15.6" y2="19.2"/><line x1="19.5" y1="14.3" x2="20.7" y2="17"/></svg>';
  b.innerHTML=hideVals?closedSvg:openSvg;
  b.classList.toggle('off',hideVals);
}
function toggleHide(){
  hideVals=!hideVals;
  updateEyeBtn();renderAll();
  if(document.getElementById('pg-graf').classList.contains('on'))renderGraf();
  toast(hideVals?'Valores ocultos':'Valores visíveis');
}
function dKey(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
let _toastTimer=null;
function toast(t){const e=document.getElementById('toast');e.textContent=t;e.classList.remove('tst-desfazer');e.classList.add('show');
  clearTimeout(_toastTimer);_toastTimer=setTimeout(()=>e.classList.remove('show'),2200);}
/* Aviso com "desfazer". O toast comum usa textContent e nao comporta botao;
   este usa innerHTML e fica mais tempo no ar, porque exige uma decisao. */
let _desfazerFn=null;
function toastDesfazer(txt,fn){
  const e=document.getElementById('toast');if(!e)return toast(txt);
  _desfazerFn=fn;
  e.classList.add('tst-desfazer');
  e.innerHTML=esc(txt)+' <button onclick="rodarDesfazer()" style="margin-left:10px;background:rgba(255,255,255,.22);border:none;color:inherit;font:inherit;font-weight:800;padding:4px 11px;border-radius:8px;cursor:pointer">desfazer</button>';
  e.classList.add('show');
  clearTimeout(_toastTimer);_toastTimer=setTimeout(()=>{e.classList.remove('show');_desfazerFn=null;},6000);
}
function rodarDesfazer(){
  const f=_desfazerFn;_desfazerFn=null;
  const e=document.getElementById('toast');if(e)e.classList.remove('show');
  if(f)f();
}
function closeModal(id){document.getElementById(id).classList.remove('on');if(id==='ov-aluno'){_cadSessao++;_cadOrigem=null;}}

/* ================= AGENDA ================= */
/* Um horário fixo vale só dentro da sua janela: desde (inclusive) até (inclusive).
   Sem janela = vale sempre, que é como os fixos antigos se comportavam. Isso é o
   que impede uma mudança de hoje de reescrever a agenda de meses atrás. */
function fixoValeEm(f,dk){
  if(f.desde&&dk<f.desde)return false;
  if(f.ate&&dk>f.ate)return false;
  return true;
}
/* Índice da agenda por data, só durante uma conta longa (o ano inteiro são
   ~7 mil horários; sem índice cada um varreria todas as avulsas). Vive só
   dentro de comIndiceAgenda, que não altera nada — não fica velho. */
let _IDX_AG=null;
function comIndiceAgenda(fn){
  if(_IDX_AG)return fn();
  const A=DB.agenda||{},ev={},exc={},comp={};
  (A.eventos||[]).forEach(e=>{(ev[e.data]=ev[e.data]||[]).push(e);});
  (A.excecoes||[]).forEach(x=>{exc[x.fixoId+'|'+x.data]=1;});
  (DB.compromissos||[]).forEach(c=>{(comp[c.data]=comp[c.data]||[]).push(c);});
  _IDX_AG={ev,exc,comp,ini:inicioRegistros()};
  try{return fn();}finally{_IDX_AG=null;}
}
/* Primeiro dia com registro na agenda: avulsa, exceção, início de fixo ou
   presença. Fixo antigo sem "desde" vale "sempre" — sem este limite ele
   contaria aulas em meses em que o app nem existia, e o comparativo do ano
   compararia com um ano inventado. */
function inicioRegistros(){
  let m='';
  const ve=d=>{if(d&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&(!m||d<m))m=d;};
  const A=DB.agenda||{};
  (A.eventos||[]).forEach(e=>ve(e.data));(A.excecoes||[]).forEach(x=>ve(x.data));
  (A.fixos||[]).forEach(f=>ve(f.desde));(DB.presencas||[]).forEach(p=>ve(p.data));
  return m;
}
function entriesFor(date,hora){
  const dia=date.getDay(),dk=dKey(date);
  const A=DB.agenda,I=_IDX_AG;
  const fixos=A.fixos.filter(f=>f.dia===dia&&f.hora===hora&&fixoValeEm(f,dk)&&!(I?I.exc[f.id+'|'+dk]:A.excecoes.some(x=>x.fixoId===f.id&&x.data===dk)))
    .map(f=>({...f,origem:'fixo'}));
  const evs=(I?(I.ev[dk]||[]):A.eventos).filter(e=>e.data===dk&&e.hora===hora).map(e=>({...e,origem:'pontual'}));
  const comps=(I?(I.comp[dk]||[]):(DB.compromissos||[])).filter(c=>c.data===dk&&(c.hora||'')===hora).map(c=>({id:c.id,titulo:c.titulo,tipo:'pessoal',origem:'compromisso',alunoId:null}));
  return fixos.concat(evs).concat(comps).concat(aulasDaAcademia(dk,dia,hora));
}
/* ===== Horários livres da semana → WhatsApp do grupo de alunos ===== */
function semanaSegSab(base){
  const mon=new Date(base);mon.setHours(12,0,0,0);
  mon.setDate(mon.getDate()-((mon.getDay()+6)%7));   // volta até segunda
  const dias=[];for(let i=0;i<6;i++){const d=new Date(mon);d.setDate(d.getDate()+i);dias.push(d);}   // seg..sáb
  return dias;
}
function horariosLivresSemana(base){
  const dias=semanaSegSab(base),out=[];
  dias.forEach(d=>{
    const livres=HORAS.filter(h=>slotModo(d,h)==='aula'&&entriesFor(d,h).length===0);
    if(livres.length)out.push({d,livres});
  });
  return {dias,out};
}
function msgHorariosLivres(base){
  const NOMES=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const dd=x=>String(x.getDate()).padStart(2,'0')+'/'+String(x.getMonth()+1).padStart(2,'0');
  const {dias,out}=horariosLivresSemana(base);
  let msg='🎾 *JV Tênis — Horários livres da semana*\n📅 '+dd(dias[0])+' a '+dd(dias[5])+'\n';
  if(!out.length){msg+='\nEssa semana está sem horários livres para aula. 🙏';}
  else out.forEach(o=>{msg+='\n*'+NOMES[o.d.getDay()]+' '+dd(o.d)+'*\n'+o.livres.map(h=>'• '+h).join('\n')+'\n';});
  msg+='\nÉ só responder aqui com o *dia e horário* que preferir que eu já reservo. 🎾';
  return msg;
}
async function enviarHorariosLivres(){
  const msg=msgHorariosLivres(agDate||new Date());
  try{await navigator.clipboard.writeText(msg);toast('📋 Mensagem copiada! Abrindo WhatsApp — escolha o grupo dos alunos.');}
  catch(e){toast('Abrindo WhatsApp — escolha o grupo dos alunos.');}
  window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank');
}
/* Aulas DADAS, não alunos atendidos. A dupla das 16h é UMA aula: o professor
   esteve na quadra uma vez, com duas pessoas nela. Contando cada aluno, um dia
   de 6 aulas de tênis aparecia como 11 — o número crescia com o tamanho da
   turma, não com o trabalho.
   Por isso a conta é por horário: o horário entra uma vez, tenha um aluno ou
   quatro. Para "quantas pessoas passaram por aqui" existe o countDay(), que é
   o número do rótulo da agenda e continua contando um por um.
   O MESMO aluno marcado duas vezes onde só cabe uma aula é uma aula só:
   tênis e personal no mesmo horário (a fixa ficou por baixo de uma avulsa) ou
   dois horários que se sobrepõem (19:00 e 19:30). Contar as duas era a aula a
   mais do painel. As marcações continuam na agenda: a conferência
   (abrirConferenciaAulas) mostra cada uma, e quem decide apagar é o João. */
/* Locação é tudo que está marcado OU escrito como locação (19/10, pedido do
   João): tipo "locacao", ou título com "locação"/"aluguel" mesmo salvo como
   aula — com aluno vinculado ou sem. Antes um "Locação Fulano" lançado como
   aula entrava como aula de tênis e sumia da conta de locações. Personal,
   torneio, bloqueio e pessoal continuam o que são. */
const RE_LOCACAO=/loca[çc][ãa]o|loca[çc][õo]es|aluguel|alugad[oa]/i;
function ehLocacao(e){
  if(!e)return false;
  if(e.tipo==='locacao')return true;
  if(['personal','torneio','bloqueio','pessoal'].includes(e.tipo))return false;
  return RE_LOCACAO.test(String(e.titulo||''));
}
function aulasDoDia(date){
  const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const quem=e=>e.alunoId?('a:'+e.alunoId):('t:'+normNome(e.titulo));
  const aulas=[],repetidas=[],fora=[];
  HORAS.forEach(h=>{
    const evs=entriesFor(d,h).filter(e=>e.origem!=='compromisso');
    // chuva: nada aconteceu no horário
    if(evs.some(ehEventoChuva))return;
    evs.forEach(e=>{if(ehLocacao(e)||e.tipo==='torneio'||e.tipo==='pessoal')fora.push({hora:h,e});});
    // almoço/bloqueio do João: a aula não acontece (locação e torneio, sim)
    if(evs.some(e=>e.tipo==='bloqueio'))return;
    const porQuem={};
    evs.filter(e=>(e.tipo==='aula'||e.tipo==='grupo'||e.tipo==='personal')&&!ehLocacao(e))
      .forEach(e=>{(porQuem[quem(e)]=porQuem[quem(e)]||[]).push(e);});
    const fica=[];
    Object.keys(porQuem).forEach(k=>{
      const l=porQuem[k];
      // a avulsa é a marcação do dia: vale sobre a fixa que ficou por baixo
      const vale=l.find(e=>e.origem==='pontual')||l[0];
      fica.push(vale);
      l.forEach(e=>{if(e!==vale)repetidas.push({hora:h,e,vale});});
    });
    ['tenis','personal'].forEach(cat=>{
      const es=fica.filter(e=>(e.tipo==='personal')===(cat==='personal'));
      if(es.length)aulas.push({hora:h,min:_hm(h),cat,entradas:es,chaves:es.map(quem)});
    });
  });
  /* Horários que se sobrepõem (menos de 1 h entre os inícios) com os mesmos
     alunos: é a mesma aula. Só para aluno vinculado — dois "Experimental" sem
     cadastro podem ser pessoas diferentes. */
  aulas.forEach((a,i)=>{
    if(!a.chaves.every(k=>k.indexOf('a:')===0))return;
    const ant=aulas.find((b,j)=>j<i&&!b.dup&&a.min>b.min&&a.min-b.min<60&&a.chaves.every(k=>b.chaves.indexOf(k)>=0));
    if(ant)a.dup=ant.hora;
  });
  return {aulas:aulas.filter(a=>!a.dup),sobrepostas:aulas.filter(a=>a.dup),repetidas,fora};
}
function contarAulas(dFrom,dTo){
  return comIndiceAgenda(()=>{
    let tenis=0,personal=0;
    const ini=_IDX_AG.ini;
    const cur=new Date(dFrom.getFullYear(),dFrom.getMonth(),dFrom.getDate());
    const end=new Date(dTo.getFullYear(),dTo.getMonth(),dTo.getDate());
    while(cur<=end){
      if(!ini||dKey(cur)>=ini)aulasDoDia(cur).aulas.forEach(a=>{if(a.cat==='personal')personal++;else tenis++;});
      cur.setDate(cur.getDate()+1);
    }
    return {tenis,personal,total:tenis+personal};
  });
}
/* Conferência das aulas de hoje: aula por aula, o que entrou no número do
   Início e o que ficou de fora (e por quê). Só lista, não muda nada — para
   tirar uma marcação repetida, o João abre a agenda. */
function abrirConferenciaAulas(){
  const ov=document.getElementById('ov-conf-aulas'),box=document.getElementById('ca-corpo');if(!ov||!box)return;
  const hoje=new Date(),r=aulasDoDia(hoje),minAgora=hoje.getHours()*60+hoje.getMinutes();
  const nomes=es=>es.map(e=>esc(e.titulo||'—')).join(', ');
  const orig=e=>e.repo?'reposição':(e.origem==='fixo'?'fixo':'avulsa');
  const nT=r.aulas.filter(a=>a.cat==='tenis').length,nP=r.aulas.length-nT;
  let h='<p class="ca-resumo"><b>'+r.aulas.length+'</b> aula'+(r.aulas.length===1?'':'s')+' hoje · '+nP+' personal · '+nT+' tênis</p>';
  const avisos=r.sobrepostas.map(a=>'<li>'+nomes(a.entradas)+' está às '+esc(a.dup)+' e às '+esc(a.hora)+'. A aula dura 1 h: contei uma vez.</li>')
    .concat(r.repetidas.map(x=>'<li>'+esc(x.e.titulo||'—')+' aparece duas vezes às '+esc(x.hora)+' ('+orig(x.e)+' e '+orig(x.vale)+'): contei uma vez.</li>'));
  if(avisos.length)h+='<div class="ca-aviso"><b>⚠️ Marcação repetida na agenda</b><ul>'+avisos.join('')+'</ul><small>Nada foi apagado. Se for repetição mesmo, tire a que sobrou na agenda.</small></div>';
  h+='<ul class="ca-lista">'+(r.aulas.length?r.aulas.map(a=>{
    const dada=a.min+60<=minAgora,origens=a.entradas.map(orig).filter((v,i,l)=>l.indexOf(v)===i);
    return '<li'+(dada?' class="dada"':'')+'><span class="ca-h">'+esc(a.hora)+'</span><span class="ca-n">'+nomes(a.entradas)
      +'<small>'+(a.cat==='personal'?'Personal':'Tênis')+(a.entradas.length>1?' · '+a.entradas.length+' alunos = 1 aula':'')+' · '+origens.join('/')+'</small></span>'
      +'<span class="ca-s">'+(dada?'✓ dada':'agendada')+'</span></li>';
  }).join(''):'<li class="ca-vazio">Nenhuma aula hoje.</li>')+'</ul>';
  const ROT={locacao:'locação',torneio:'torneio',pessoal:'pessoal'};const rotFora=e=>ehLocacao(e)?'locação':ROT[e.tipo];
  if(r.fora.length)h+='<p class="ca-fora"><b>Na agenda, mas não é aula:</b> '+r.fora.map(x=>esc(x.hora)+' '+esc(x.e.titulo||'—')+' ('+rotFora(x.e)+')').join(' · ')+'</p>';
  box.innerHTML=h;
  ov.classList.add('on');
}
/* Ocupação e locações numa passada só.
   - Ocupação: dos horários ABERTOS A AULA (modo aula, sem bloqueio e sem locação
     em cima), quantos têm aula marcada. Horário bloqueado (almoço/treino) e
     horário alugado NÃO entram no denominador — não estão abertos a uma aula.
   - Locações: horas de locação usadas no mês (onde quer que estejam) e o quanto
     da grade de locação isso representa.
   A aula dura 1 h: uma aula antiga marcada numa meia hora (19:30) ocupa também
   as horas cheias vizinhas. As meias horas saíram da grade (slotModo =
   fechado), então não entram mais como horário vago. */
function ocupacao(dFrom,dTo){return comIndiceAgenda(()=>ocupacao_(dFrom,dTo));}
function ocupacao_(dFrom,dTo){
  let disp=0,ocup=0,locDisp=0,locUsados=0;
  const cur=new Date(dFrom.getFullYear(),dFrom.getMonth(),dFrom.getDate());
  const end=new Date(dTo.getFullYear(),dTo.getMonth(),dTo.getDate());
  while(cur<=end){
    const inicios=aulasDoDia(cur).aulas.map(a=>a.min);
    HORAS.forEach(h=>{
      const modo=slotModo(cur,h);
      const evs=entriesFor(cur,h);
      const temBloqueio=evs.some(e=>e.tipo==='bloqueio');
      const temLoc=evs.some(ehLocacao);
      if(temLoc)locUsados++;
      if(modo==='loc')locDisp++;
      if(modo!=='aula')return;
      if(temBloqueio||temLoc)return;   // fora do denominador de aula
      disp++;
      if(inicios.some(m=>Math.abs(m-_hm(h))<60))ocup++;
    });
    cur.setDate(cur.getDate()+1);
  }
  return {disp,ocup,pct:disp?Math.round(ocup/disp*100):0,
    locDisp,locUsados,locPct:locDisp?Math.min(100,Math.round(locUsados/locDisp*100)):(locUsados>0?100:0)};
}
/* ===== Mensalidade pelo que está marcado na agenda =====
   O plano contratado e a agenda do mês nem sempre batem: um mês tem 5 terças,
   entra uma aula avulsa, some uma semana. Aqui a conta sai do que realmente
   está na agenda.

   Varre o mês INTEIRO (dias passados e futuros), não só até hoje: como quase
   todo aluno tem grade fixa, o número já fica fechado no dia 1º em vez de subir
   ao longo do mês. Passa por entriesFor(), que já aplica a janela desde/até do
   fixo, as exceções de dia cancelado e a chuva (que apaga o evento) — nada
   disso precisa ser tratado de novo aqui.

   Não conta: reposição (já paga no mês em que virou crédito), locação, jogo do
   torneio, bloqueio e compromisso pessoal.
   A aula sai de aulasDoDia(), a mesma conta do Início: o aluno marcado duas
   vezes onde só cabe uma aula (fixa + avulsa no mesmo horário, 19:00 e 19:30)
   é UMA aula. Antes cada marcação contava, e a renovação sugeria cobrar duas
   — enquanto o fechamento, que já contava uma, mostrava outra coisa.
   Cada aula conta 1 (não pesar por creditoSlot: ver o histórico em
   marcarDaFolha). */
function contarAulasAluno(a,ano,mes){
  let part=0,grupo=0;
  if(!a)return {part,grupo};
  return comIndiceAgenda(()=>{
    const fim=new Date(ano,mes+1,0).getDate();
    for(let d=1;d<=fim;d++){
      aulasDoDia(new Date(ano,mes,d)).aulas.forEach(au=>{
        const e=au.entradas.find(x=>x.alunoId===a.id);
        if(!e||e.repo)return;
        if(e.tipo==='aula'||e.tipo==='personal')part++;
        else if(e.tipo==='grupo')grupo++;
      });
    }
    return {part,grupo};
  });
}
/* Preço da aula avulsa do aluno. NÃO usar valorAulaDe(): aquela deriva o valor
   a partir da mensalidade, e aqui é a mensalidade que está sendo calculada — a
   conta ficaria circular. O valor unitário vem do cadastro. */
function precoAulaCadastro(a){
  const v=Number(a&&a.valorAula)||0;
  if(v>0)return v;
  return ehPersonalTipo(a&&a.tipo)?130:160;
}
/* Mesmas regras de preço que sugerirMensalidade() já usa — só muda de onde vem
   o número de aulas. */
function mensalidadeDaAgenda(a,ano,mes){
  const c=contarAulasAluno(a,ano,mes);
  const t=(a&&a.tipo)||'';
  const det=[];
  let valor=0;
  if(t==='Dupla'||t==='Trio'||t==='Quarteto'||t==='Grupo'){
    // aluno só de grupo: todas as aulas dele são tipo 'grupo'
    /* 'Grupo' tem tabela por número de aulas, que só aceita inteiro; as outras
       modalidades são preço por aula e aceitam a metade sem problema. */
    if(c.grupo>0){valor=precoMensal(t,t==='Grupo'?Math.round(c.grupo):c.grupo);det.push(fmtCred(c.grupo)+' aula(s) de '+t);}
  }else{
    if(c.part>0){const v=precoAulaCadastro(a);valor+=c.part*v;det.push(fmtCred(c.part)+' × '+fmtRs(v));}
    if(c.grupo>0){const vg=grupoPrecoAula(a.grupoTipo||'Dupla');valor+=c.grupo*vg;det.push(fmtCred(c.grupo)+' × '+fmtRs(vg)+' ('+(a.grupoTipo||'Dupla')+')');}
  }
  return {valor:Math.round(valor),part:c.part,grupo:c.grupo,total:c.part+c.grupo,detalhe:det.join('  +  ')};
}
/* fmt() esconde o valor quando o modo privacidade está ligado, o que não serve
   para um confirm() onde ele precisa decidir olhando o número. */
function fmtRs(v){return 'R$ '+Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:0,maximumFractionDigits:2});}
function normNome(s){return (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();}
function acharAlunoPorTitulo(titulo){
  const t=normNome(titulo);if(!t)return null;
  /* Com dois cadastros do mesmo nome (um antigo, inativo), vale o ativo:
     antes valia o primeiro da lista, e a aula ia para o cadastro velho. */
  const ach=lista=>{
    let a=lista.find(x=>normNome(x.nome)===t);                        // nome completo igual
    if(!a&&!t.includes(' '))a=lista.find(x=>normNome(x.nome).split(' ')[0]===t); // primeiro nome (título de uma palavra)
    return a||null;
  };
  return ach(DB.alunos.filter(ativoNaAgenda))||ach(DB.alunos);
}
/* ===== Horário que o app do aluno não vê (20/10) =====
   O app do aluno marca "Sua aula" pelo CÓDIGO publicado em cada horário, e o
   código sai daqui: o aluno ligado (Vincular aluno) ou, sem vínculo, o nome
   do título igual ao do cadastro. Horário marcado só digitando o nome (e o
   nome não bate igual) ou ligado a outro cadastro (antigo, inativo) aparece
   para o aluno como "Reserva" de outra pessoa. Caso real: duas horas
   seguidas do mesmo aluno, ele via só uma. */
/* "Ativo" para a agenda: além de quem tem plano/mensalidade, o cliente de
   locação ou torneio (que não tem plano) também conta. Inativo é quem foi
   inativado de verdade, ou quem não tem nada disso. */
function ativoNaAgenda(a){
  if(!a||a.arquivado===true)return false;
  return ehAtivoAluno(a)||['locacao','torneio'].includes(perfilDe(a))||saldo(a,'locCred')>0;
}
function codigoDaEntrada(ev){
  if(!ev)return null;
  if(ev.alunoId){const a=DB.alunos.find(x=>x.id===ev.alunoId);if(a&&a.codigo)return a.codigo;}
  const a=acharAlunoPorTitulo(ev.titulo);
  return a?a.codigo:null;
}
const NOME_LIGA=new Set(['DE','DA','DO','DAS','DOS','E']);
function tokensNome(s){return normNome(s).replace(/[^A-Z0-9 ]/g,' ').split(' ').filter(w=>w&&!NOME_LIGA.has(w));}
/* O título parece o nome deste aluno? Igual, ou todas as palavras do título
   estão no nome (começando pelo primeiro nome): "Ricardo Amaral" bate com
   "Ricardo Amaral Souza". Uma palavra só bate se o primeiro nome dele for
   único entre os ativos. */
function nomeBateCom(titulo,a){
  const t=tokensNome(titulo),n=tokensNome(a&&a.nome);
  if(!t.length||!n.length||t[0]!==n[0])return false;
  if(t.length===1)return n.length>=1&&DB.alunos.filter(x=>ativoNaAgenda(x)&&tokensNome(x.nome)[0]===t[0]).length===1;
  return t.every(w=>n.includes(w));
}
const TIPOS_DO_ALUNO=['aula','grupo','personal','locacao','torneio'];
function horariosQueOAlunoNaoVe(a){
  if(!a||!ativoNaAgenda(a)||!a.codigo)return [];
  const A=DB.agenda||{fixos:[],eventos:[]},hoje=dKey(new Date()),lim=new Date();lim.setDate(lim.getDate()+60);const limK=dKey(lim);
  const out=[];
  const confere=(e,origem)=>{
    if(!TIPOS_DO_ALUNO.includes(e.tipo)||!nomeBateCom(e.titulo,a))return;
    if(String(codigoDaEntrada(e)||'')===String(a.codigo))return;
    const outro=e.alunoId?DB.alunos.find(x=>x.id===e.alunoId):null;
    if(outro&&outro.id!==a.id&&ativoNaAgenda(outro)&&nomeBateCom(e.titulo,outro)&&normNome(outro.nome)!==normNome(a.nome))return;   // outra pessoa de nome parecido, ativa: é dela
    /* Dois cadastros ATIVOS com o mesmo nome: o certo é o que tem o app
       aprovado. Se o outro é que tem o app, a marcação está certa para ele. */
    if(outro&&outro.id!==a.id&&ativoNaAgenda(outro)&&normNome(outro.nome)===normNome(a.nome)){
      const appA=temAppAprovado(a),appO=temAppAprovado(outro);
      if(appO===true&&appA!==true)return;
    }
    const quando=origem==='fixo'?('toda '+DIAS[e.dia]+' '+e.hora):(e.data.split('-').reverse().slice(0,2).join('/')+' '+e.hora);
    const motivo=outro&&outro.id!==a.id?('ligado ao cadastro de '+outro.nome+' (cód. '+(outro.codigo||'—')+(ativoNaAgenda(outro)?'':', inativo')+')'+(temAppAprovado(a)===true?'; o app dele usa o cód. '+a.codigo:''))
      :(!e.alunoId?'sem vínculo e o nome não bate igual ao cadastro':'ligado a um cadastro que não existe mais');
    out.push({id:e.id,origem,quando,motivo,titulo:e.titulo,alunoIdAtual:e.alunoId||null});
  };
  (A.fixos||[]).forEach(f=>{if(!f.ate||f.ate>=hoje)confere(f,'fixo');});
  (A.eventos||[]).forEach(e=>{if(e.data>=hoje&&e.data<=limK)confere(e,'pontual');});
  return out;
}
/* Cadastro com o app do aluno aprovado (aparelho ligado em Acessos do aluno).
   null = ainda não li os acessos da nuvem (não dá para afirmar nada). */
function temAppAprovado(a){
  if(!a||typeof VINC_LIDO==='undefined'||!VINC_LIDO)return null;
  return Object.keys(VINCULOS||{}).some(uid=>{const v=VINCULOS[uid];if(!v||v.ativo!==true)return false;
    const base=DB.alunos.find(x=>x.id===v.alunoId)||DB.alunos.find(x=>String(x.codigo||'')===String(v.codigo||''));return !!base&&base.id===a.id;});
}
/* Para quem a marcação aparece no app do aluno (a mesma conta da publicação). */
function noAppDoAluno(e){
  if(!e||!TIPOS_DO_ALUNO.includes(e.tipo))return '';
  const c=codigoDaEntrada(e),a=c&&DB.alunos.find(x=>String(x.codigo||'')===String(c));
  if(!a)return '📱 No app do aluno: aparece como "Reserva" (sem aluno ligado)';
  const app=temAppAprovado(a);
  return '📱 No app: aula de '+a.nome+' (cód. '+a.codigo+')'+(ativoNaAgenda(a)?'':' · cadastro INATIVO')+(app===true?' · tem o app':app===false?' · este cadastro não tem o app aprovado':'');
}
function horariosParaVincular(){
  const out=[];DB.alunos.filter(ativoNaAgenda).forEach(a=>horariosQueOAlunoNaoVe(a).forEach(h=>out.push(Object.assign({a},h))));
  return out;
}
/* Ação que o João aciona (botão + confirmação), com desfazer: liga UM
   horário ao cadastro certo. Não corrige nada sozinho. */
function ligarHorarioAoAluno(origem,id,alunoId){
  const lista=origem==='fixo'?DB.agenda.fixos:DB.agenda.eventos,e=lista.find(x=>x.id===id),a=DB.alunos.find(x=>x.id===alunoId);
  if(!e||!a){toast('Não encontrei esse horário');return;}
  const quando=origem==='fixo'?('toda '+DIAS[e.dia]+' '+e.hora):(e.data.split('-').reverse().slice(0,2).join('/')+' '+e.hora);
  if(!confirm('Ligar o horário "'+e.titulo+'" ('+quando+') ao cadastro de '+a.nome+'?\n\nAssim ele aparece como aula dele no app do aluno.'))return;
  const antes={alunoId:e.alunoId,titulo:e.titulo};
  e.alunoId=a.id;e.titulo=a.nome;
  logAct('Ligar horário ao aluno: '+a.nome+' ('+quando+')');
  persist();renderAgenda();try{renderVincularList();}catch(x){}
  toastDesfazer('✓ Ligado a '+a.nome.split(' ')[0]+' · aparece no app dele',()=>{
    const r=lista.find(x=>x.id===id);if(!r)return;
    if(antes.alunoId)r.alunoId=antes.alunoId;else delete r.alunoId;r.titulo=antes.titulo;
    persist();renderAgenda();try{renderVincularList();}catch(x){}toast('↩︎ Desfeito');
  });
}
/* Ferramenta: vincular nomes da agenda a alunos cadastrados */
function gruposNaoVinculados(){
  const ehAula=t=>t==='aula'||t==='grupo'||t==='personal';
  const grupos={};
  const add=ev=>{
    if(!ehAula(ev.tipo))return;
    if(ev.alunoId)return;
    if(acharAlunoPorTitulo(ev.titulo))return;
    (grupos[ev.titulo]=grupos[ev.titulo]||{titulo:ev.titulo,qtd:0}).qtd++;
  };
  DB.agenda.fixos.forEach(add);
  DB.agenda.eventos.forEach(add);
  return Object.values(grupos).sort((a,b)=>a.titulo.localeCompare(b.titulo));
}
function abrirVincular(){renderVincularList();document.getElementById('ov-link').classList.add('on');}
/* Ferramentas da agenda (17/10): o botão de vincular só aparece quando há
   nome da agenda sem aluno, já com a quantidade. Só lê; não muda nada. */
function pintarAgFerr(){
  const b=document.getElementById('agf-vincular');if(!b)return;
  const n=gruposNaoVinculados().length,m=horariosParaVincular().length;
  b.hidden=!(n||m);
  b.textContent=n?('🔗 '+n+' nome'+(n===1?'':'s')+' da agenda sem aluno cadastrado'+(m?' · '+m+' horário'+(m===1?'':'s')+' que o aluno não vê':'')+' · vincular')
    :(m?('🔗 '+m+' horário'+(m===1?'':'s')+' que o aluno não vê no app · vincular'):'');
}
/* Texto e imagem dos horários livres num botão só: aqui se escolhe o formato. */
function abrirDivulgar(){
  const d=semanaDias(),f=x=>String(x.getDate()).padStart(2,'0')+'/'+String(x.getMonth()+1).padStart(2,'0');
  const el=document.getElementById('agf-semana');
  if(el)el.textContent='Semana de '+f(d[0])+' a '+f(d[d.length-1])+', a que está aberta na agenda.';
  document.getElementById('ov-divulgar').classList.add('on');
}
function htmlHorariosQueNaoVe(){
  const hs=horariosParaVincular();if(!hs.length)return '';
  return '<p class="sec-eyebrow" style="margin:4px 0 6px">Horários que o aluno não vê no app</p>'
    +'<p class="hint">Têm o nome do aluno, mas não estão ligados ao cadastro dele: no app ele vê "Reserva" de outra pessoa.</p>'
    +hs.map(h=>'<div class="link-row vh-row"><div class="link-name">'+esc(h.a.nome)+' · '+esc(h.quando)+' <small>('+esc(h.motivo)+')</small></div>'
      +'<button type="button" class="btn btn-clay vh-ligar" onclick="ligarHorarioAoAluno(\''+argJs(h.origem)+'\',\''+argJs(h.id)+'\',\''+argJs(h.a.id)+'\')">Ligar a '+esc(h.a.nome.split(' ')[0])+'</button></div>').join('');
}
function renderVincularList(){
  const grupos=gruposNaoVinculados();
  const el=document.getElementById('link-list');
  const vh=htmlHorariosQueNaoVe();
  if(!grupos.length){el.innerHTML=vh||'<div class="empty">✅ Tudo certo! Todos os nomes da agenda já estão vinculados a alunos cadastrados — as aulas aparecem em dourado para eles.</div>';return;}
  const opts=DB.alunos.slice().sort((a,b)=>a.nome.localeCompare(b.nome)).map(a=>`<option value="${a.id}">${esc(a.nome)}${a.tipo==='Personal'?' (Personal)':''}</option>`).join('');
  el.innerHTML='<p class="hint" style="margin-bottom:10px">Para cada nome da agenda que ainda não bate com um cadastro, escolha o aluno correto. Ao salvar, o horário fica vinculado e o nome é padronizado — aí aparece em dourado no app do aluno.</p>'+grupos.map(g=>`
    <div class="link-row">
      <div class="link-name">${esc(g.titulo)} <small>(${g.qtd} horário${g.qtd===1?'':'s'} na grade)</small></div>
      <select class="link-sel" data-titulo="${encodeURIComponent(g.titulo)}"><option value="">— escolher aluno cadastrado —</option>${opts}</select>
    </div>`).join('')+vh;
}
function salvarVinculos(){
  const sels=document.querySelectorAll('.link-sel');
  let n=0;
  sels.forEach(s=>{
    const id=s.value;if(!id)return;
    const titulo=decodeURIComponent(s.getAttribute('data-titulo'));
    const a=DB.alunos.find(x=>x.id===id);if(!a)return;
    DB.agenda.fixos.forEach(f=>{if(f.titulo===titulo){f.alunoId=a.id;f.titulo=a.nome;}});
    DB.agenda.eventos.forEach(e=>{if(e.titulo===titulo){e.alunoId=a.id;e.titulo=a.nome;}});
    n++;
  });
  if(!n){toast('Escolha ao menos um aluno para vincular');return;}
  persist();renderAgenda();renderVincularList();
  toast('✓ '+n+' nome(s) vinculado(s)! Já aparece dourado para o aluno.');
}
function countDay(date){
  let c=0;HORAS.forEach(h=>{c+=entriesFor(date,h).filter(e=>e.tipo!=='bloqueio'&&e.origem!=='compromisso').length;});return c;
}

/* ================= ARRASTAR HORÁRIOS (toque + mouse) ================= */
function findEntryReal(id){
  let e=DB.agenda.fixos.find(x=>x.id===id);if(e)return{e,origem:'fixo'};
  e=DB.agenda.eventos.find(x=>x.id===id);if(e)return{e,origem:'pontual'};
  return null;
}
/* Levar as marcações junto (05/11, pedido do João: crédito saindo a mais).
   A presença é guardada pela chave dia|hora|aluno. Mover a aula sem a marca
   deixava o ✓ preso no horário antigo: a aula aparecia sem ✓ no lugar novo e,
   marcada de novo, tirava outro crédito pela mesma aula. Agora a marca (✓,
   falta ou aviso) troca de chave junto com a aula, e as linhas do extrato
   daquela aula também: nada é devolvido nem descontado de novo. Se o destino
   já tem marca do mesmo aluno, não junta as duas (a conferência aponta). */
function levarMarcas(alunoId,de,para){
  if(!alunoId||!de||!para)return 0;
  const kDe=de.data+'|'+de.hora+'|'+alunoId,kPara=para.data+'|'+para.hora+'|'+alunoId;
  if(kDe===kPara)return 0;
  if(DB.duracoesAulas&&DB.duracoesAulas[kDe]&&!DB.duracoesAulas[kPara]){
    DB.duracoesAulas[kPara]=DB.duracoesAulas[kDe];delete DB.duracoesAulas[kDe];
  }
  const pres=DB.presencas||[],minhas=pres.filter(p=>p.k===kDe);
  if(!minhas.length||pres.some(p=>p.k===kPara))return 0;
  minhas.forEach(p=>{marcarRemovida('presencas',p);p.k=kPara;p.data=para.data;p.hora=para.hora;});
  (DB.movs||[]).forEach(m=>{
    if((m.participanteId||m.alunoId)===alunoId&&m.ref===kDe)m.ref=kPara;
    if(m.marcaRef===kDe)m.marcaRef=kPara;
    if(m.marcasRefs)m.marcasRefs=m.marcasRefs.map(k=>k===kDe?kPara:k);
  });
  return minhas.length;
}
/* O mesmo registro de aula acompanha a mudança de dia/hora. O mapa é aplicado
   de uma vez para uma troca não sobrescrever a referência da outra aula. */
function atualizarRefsBancosMovidos(){
  const grupos=new Map(),trocas=new Map();
  (DB.presencas||[]).forEach(p=>{if(p.bancoRef){if(!grupos.has(p.bancoRef))grupos.set(p.bancoRef,[]);grupos.get(p.bancoRef).push(p);}});
  grupos.forEach((ps,ref)=>{
    const locais=new Set(ps.map(p=>p.data+'|'+p.hora));if(locais.size!==1)return;
    const partes=ref.split('|');if(partes[0]!=='banco'||partes.length<6)return;
    partes[3]=ps[0].data;partes[4]=ps[0].hora;const nova=partes.join('|');
    if(nova!==ref)trocas.set(ref,nova);
  });
  (DB.presencas||[]).forEach(p=>{if(trocas.has(p.bancoRef))p.bancoRef=trocas.get(p.bancoRef);});
  (DB.movs||[]).forEach(m=>{if(trocas.has(m.ref))m.ref=trocas.get(m.ref);});
}
function movimentoDivideAulaConjunta(e,origem,dk){
  return !!e&&!!e.alunoId&&(DB.presencas||[]).some(p=>p.alunoId===e.alunoId&&p.hora===e.hora&&p.bancoRef
    &&(origem==='fixo'?p.data>=dk&&new Date(p.data+'T12:00:00').getDay()===e.dia:p.data===dk)
    &&(DB.presencas||[]).some(x=>x!==p&&x.bancoRef===p.bancoRef&&!ehAvisou(x)));
}
function somarDias(dk,n){const d=new Date(dk+'T12:00:00');d.setDate(d.getDate()+n);return dKey(d);}
/* Aula fixa muda de dia/horário a partir da data arrastada. Antes a grade
   inteira mudava, inclusive as semanas que já passaram: a aula dada às 18h
   aparecia às 19h sem ✓, e o ✓ verdadeiro ficava preso no horário antigo.
   Igual a removerFixo(): o que já passou fica como estava. */
function moverFixoDesde(f,srcDK,destDK,destH){
  const destDate=new Date(destDK+'T12:00:00'),delta=Math.round((destDate-new Date(srcDK+'T12:00:00'))/864e5);
  const velho={dia:f.dia,hora:f.hora,ate:f.ate||''};
  // marcas desta data em diante no dia/horário antigos (✓ do dia arrastado, avisos futuros)
  const marcas=f.alunoId?(DB.presencas||[]).filter(p=>p.alunoId===f.alunoId&&p.data>=srcDK&&p.hora===velho.hora
    &&/^\d{4}-\d{2}-\d{2}\|/.test(String(p.k||''))&&new Date(p.data+'T12:00:00').getDay()===velho.dia
    &&(!velho.ate||p.data<=velho.ate)).map(p=>p.data):[];
  if(!f.desde||f.desde<srcDK){              // tem passado: encerra na véspera e cria o novo
    const novo=Object.assign({},f,{id:'f'+Date.now()+Math.random().toString(36).slice(2,6),dia:destDate.getDay(),hora:destH,desde:destDK});
    if(velho.ate)novo.ate=velho.ate;else delete novo.ate;
    f.ate=somarDias(srcDK,-1);
    DB.agenda.fixos.push(novo);
    // aula cancelada numa data futura continua cancelada, se o dia da semana é o mesmo
    if(novo.dia===velho.dia)(DB.agenda.excecoes||[]).filter(x=>x.fixoId===f.id&&x.data>=srcDK)
      .forEach(x=>DB.agenda.excecoes.push({fixoId:novo.id,data:x.data}));
  }else{f.dia=destDate.getDay();f.hora=destH;f.desde=destDK;}
  let n=0;
  Array.from(new Set(marcas)).forEach(dk=>{n+=levarMarcas(f.alunoId,{data:dk,hora:velho.hora},{data:somarDias(dk,delta),hora:destH});});
  return n;
}
function moverEntrada(eid,destDK,destH,srcDK){
  const ref=findEntryReal(eid);if(!ref)return;
  const src=ref.e,origem=ref.origem;
  const destDate=new Date(destDK+'T12:00:00');
  if(!atividadePermitidaNoDia(destDate,src.tipo)){toast('Domingo é reservado apenas para locações.');return;}
  if(destDK===(origem==='fixo'?null:src.data)&&destH===src.hora&&origem!=='fixo'){return;}
  // aula fixa: a data de onde foi arrastada (sem ela, o mesmo dia da semana na semana do destino)
  if(origem==='fixo'&&!srcDK){const d=new Date(destDate);d.setDate(d.getDate()+(src.dia-d.getDay()));srcDK=dKey(d);}
  if(origem==='fixo'&&srcDK===destDK&&destH===src.hora)return;
  // guarda posição antiga (para troca)
  const oldDia=src.dia,oldHora=src.hora,oldData=src.data;
  // destino já ocupado? (ignora o próprio item)
  const ocup=entriesFor(destDate,destH).filter(x=>x.id!==eid);
  if(ocup.length===1){const antData=origem==='fixo'?srcDK:oldData;
    if(antData&&!atividadePermitidaNoDia(new Date(antData+'T12:00:00'),ocup[0].tipo)){toast('A troca colocaria uma aula ou torneio no domingo.');return;}}
  const troca=ocup.length===1?findEntryReal(ocup[0].id):null;
  if(movimentoDivideAulaConjunta(src,origem,origem==='fixo'?srcDK:oldData)
    ||troca&&troca.origem===origem&&movimentoDivideAulaConjunta(troca.e,troca.origem,destDK)){
    toast('Desmarque os participantes antes de mover só uma parte da aula conjunta, ou mova o dia inteiro.');return;
  }
  logAct('Mover/trocar horário na agenda');
  // aplica a mudança no item arrastado, levando o ✓ (ou falta/aviso) junto
  let marcas=0;
  if(origem==='fixo')marcas+=moverFixoDesde(src,srcDK,destDK,destH);
  else{src.data=destDK;src.hora=destH;marcas+=levarMarcas(src.alunoId,{data:oldData,hora:oldHora},{data:destDK,hora:destH});}
  const junto=marcas?' · o ✓ foi junto, sem descontar de novo':'';
  const desde=origem==='fixo'?' · a partir de '+fmtDataCurta(srcDK<destDK?srcDK:destDK)+' (as semanas anteriores ficam como estavam)':'';
  // troca: se havia exatamente 1 do MESMO tipo de origem, manda para a posição antiga
  if(ocup.length===1){
    const d=findEntryReal(ocup[0].id);
    if(d&&d.origem===origem){
      if(origem==='fixo')moverFixoDesde(d.e,destDK,srcDK,oldHora);
      else{d.e.data=oldData;d.e.hora=oldHora;levarMarcas(d.e.alunoId,{data:destDK,hora:destH},{data:oldData,hora:oldHora});}
      toast('🔁 Horários trocados'+desde+junto);
    }else{toast('✓ Aula movida'+desde+junto);}
  }else{toast('✓ Aula movida'+desde+junto);}
  atualizarRefsBancosMovidos();persist();renderAgenda();renderDash();
}
/* Move todos os atendimentos de um dia para outro (visão Mês) */
function moverDia(fromDK,toDK){
  if(!fromDK||!toDK||fromDK===toDK)return;
  const fromDate=new Date(fromDK+'T12:00:00');
  const dia=fromDate.getDay();
  const pont=DB.agenda.eventos.filter(e=>e.data===fromDK);
  const fix=DB.agenda.fixos.filter(f=>f.dia===dia&&fixoValeEm(f,fromDK)&&!DB.agenda.excecoes.some(x=>x.fixoId===f.id&&x.data===fromDK));
  if(pont.concat(fix).some(e=>!atividadePermitidaNoDia(new Date(toDK+'T12:00:00'),e.tipo))){toast('Domingo é reservado apenas para locações. Nenhum atendimento foi movido.');return;}
  const total=pont.length+fix.length;
  if(!total){toast('Esse dia não tem atendimentos');return;}
  if(pont.concat(fix).some(e=>e.alunoId&&(DB.presencas||[]).some(p=>p.alunoId===e.alunoId&&p.data===toDK&&p.hora===e.hora))){
    toast('Já existe presença nesse horário no dia de destino. Confira a agenda antes de juntar as aulas.');return;
  }
  const p1=fromDK.split('-'),p2=toDK.split('-');
  if(!confirm('Mover os '+total+' atendimento(s) de '+p1[2]+'/'+p1[1]+' para '+p2[2]+'/'+p2[1]+'?\n\nOs horários serão mantidos. Aulas fixas movem só nesta data (a grade semanal continua igual).'))return;
  logAct('Mover atendimentos de um dia');
  // o ✓ (ou falta/aviso) de cada aula vai junto: ver levarMarcas()
  pont.forEach(e=>{e.data=toDK;levarMarcas(e.alunoId,{data:fromDK,hora:e.hora},{data:toDK,hora:e.hora});});
  fix.forEach(f=>{
    DB.agenda.excecoes.push({fixoId:f.id,data:fromDK});
    const evento=Object.assign({},f,{id:'e'+Date.now()+Math.random().toString(36).slice(2,6),data:toDK});
    ['dia','desde','ate'].forEach(cp=>delete evento[cp]);DB.agenda.eventos.push(evento);
    levarMarcas(f.alunoId,{data:fromDK,hora:f.hora},{data:toDK,hora:f.hora});
  });
  atualizarRefsBancosMovidos();persist();renderAgenda();renderDash();
  toast('✓ '+total+' atendimento(s) movido(s)');
}
(function initDrag(){
  let cand=null,ghost=null,dragging=false,sx=0,sy=0,hot=null;
  const TH=10;
  const view=()=>document.getElementById('ag-view');
  function dropAt(x,y,sel){
    const el=document.elementFromPoint(x,y);
    return el?el.closest(sel):null;
  }
  function clearHot(){if(hot){hot.classList.remove('drop-hot');hot=null;}}
  function onDown(ev){
    const v=view();if(!v||!v.contains(ev.target))return;
    if(ev.target.closest('.pres'))return;            // tocar ○ marca presença, não arrasta
    const item=ev.target.closest('.drag-item');if(!item)return;
    cand={item,eid:item.getAttribute('data-eid'),dayfrom:item.getAttribute('data-dayfrom'),dk:item.getAttribute('data-dk')};
    sx=ev.clientX;sy=ev.clientY;dragging=false;
  }
  function onMove(ev){
    if(!cand)return;
    const dx=ev.clientX-sx,dy=ev.clientY-sy;
    if(!dragging){
      if(Math.abs(dx)+Math.abs(dy)<TH)return;
      dragging=true;
      cand.item.classList.add('dragging');
      ghost=document.createElement('div');ghost.className='drag-ghost';
      ghost.textContent=cand.dayfrom?('Dia '+cand.dayfrom.split('-')[2]):(cand.item.textContent.replace(/[○✓]/,'').trim()||'aula');
      document.body.appendChild(ghost);
      document.body.style.userSelect='none';
    }
    ev.preventDefault();
    ghost.style.left=ev.clientX+'px';ghost.style.top=ev.clientY+'px';
    const t=dropAt(ev.clientX,ev.clientY,cand.dayfrom?'[data-drop-day]':'[data-drop-d]');
    if(t!==hot){clearHot();if(t){hot=t;hot.classList.add('drop-hot');}}
  }
  function onUp(ev){
    if(cand&&dragging){
      const t=dropAt(ev.clientX,ev.clientY,cand.dayfrom?'[data-drop-day]':'[data-drop-d]');
      if(t){
        if(cand.dayfrom){moverDia(cand.dayfrom,t.getAttribute('data-drop-day'));}
        else{moverEntrada(cand.eid,t.getAttribute('data-drop-d'),t.getAttribute('data-drop-h'),cand.dk||'');}
      }
      // impede o clique pós-arraste de abrir o slot
      const blocker=e=>{e.stopPropagation();e.preventDefault();};
      document.addEventListener('click',blocker,{capture:true,once:true});
      setTimeout(()=>document.removeEventListener('click',blocker,{capture:true}),60);
    }
    if(ghost){ghost.remove();ghost=null;}
    if(cand&&cand.item)cand.item.classList.remove('dragging');
    clearHot();document.body.style.userSelect='';
    cand=null;dragging=false;
  }
  document.addEventListener('pointerdown',onDown,{passive:true});
  document.addEventListener('pointermove',onMove,{passive:false});
  document.addEventListener('pointerup',onUp,{passive:true});
  document.addEventListener('pointercancel',onUp,{passive:true});
})();
function setView(v,btn){
  agView=v;
  document.querySelectorAll('.seg button').forEach(b=>b.classList.remove('on'));
  btn.classList.add('on');
  renderAgenda();
}
function agShift(d){
  if(agView==='dia')agDate.setDate(agDate.getDate()+d);
  else if(agView==='semana')agDate.setDate(agDate.getDate()+7*d);
  else if(agView==='mes')agDate.setMonth(agDate.getMonth()+d);
  else agDate.setMonth(agDate.getMonth()+3*d);
  renderAgenda();
}
function gotoDay(y,m,d){
  agDate=new Date(y,m,d);agView='dia';
  document.querySelectorAll('.seg button').forEach((b,i)=>b.classList.toggle('on',i===0));
  renderAgenda();window.scrollTo({top:0});
}
/* ===== Zoom da semana =====
   Muda a densidade (largura da coluna, altura e fonte) sem transform, para o
   arrastar continuar batendo o toque com a célula. A tabela e os horários são os
   mesmos — só cabem mais ou menos por tela. */
let wkZoom=(function(){try{const v=parseFloat(localStorage.getItem('jv-wkzoom')||'');return (v>=0.35&&v<=1.8)?v:1;}catch(e){return 1;}})();
let wkAutoFit=(function(){try{return localStorage.getItem('jv-wkzoom-fit')!=='false';}catch(e){return true;}})();
const WK_COL=92;
function wkVars(z){
  const col=Math.round(WK_COL*z);
  const h=Math.max(28,Math.round(44*z));
  const fs=Math.max(11.5,+(12*z).toFixed(1));
  const thfs=Math.max(11,+(12*z).toFixed(1));
  const min=48+7*col;
  return `--wk-col:${col}px;--wk-h:${h}px;--wk-fs:${fs}px;--wk-thfs:${thfs}px;--wk-min:${min}px`;
}
function aplicarWkVars(){
  const t=document.querySelector('.wk'); if(t)t.setAttribute('style',wkVars(wkZoom));
  const l=document.getElementById('wk-zoom-lbl'); if(l)l.textContent=Math.round(wkZoom*100)+'%';
  document.querySelectorAll('.wk-modo button').forEach(b=>{const on=b.classList.contains('wk-fit')===wkAutoFit;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});
  try{localStorage.setItem('jv-wkzoom',String(wkZoom));localStorage.setItem('jv-wkzoom-fit',String(wkAutoFit));}catch(e){}
}
function wkAmpliar(){wkAutoFit=false;wkZoom=1;aplicarWkVars();}
function wkZoomFit(){
  wkAutoFit=true;
  const sc=document.querySelector('#pg-agenda .wk-scroll'); if(!sc||sc.clientWidth<1)return;
  const disp=Math.max(240,sc.clientWidth-6);   // desconta a borda/padding
  wkZoom=Math.min(1.8,Math.max(0.35,Math.floor(((disp-48)/7)/WK_COL*100)/100));
  aplicarWkVars();
}
window.addEventListener('resize',()=>{if(wkAutoFit)wkZoomFit();});
function presId(e,date){return dKey(date)+'|'+e.hora+'|'+e.alunoId;}
/* Aula duplicada: o lançamento manual do cartão ("Aula realizada") caiu num
   dia em que a aula daquele aluno JÁ estava marcada na agenda. É a mesma aula
   contada duas vezes — descontou dois créditos e aparecia duas vezes no
   histórico e no cartão. A da agenda tem dia E hora; a manual só tem o dia,
   então é a manual que sai da conta.
   Aula avulsa de verdade no mesmo dia existe (ele deu uma aula a mais fora da
   agenda). Para essa, o app pergunta na hora de lançar e grava extra:true —
   com essa marca ela volta a contar normalmente. */
function ehDupManual(p,todas){
  if(!p||!p.manual||p.extra)return false;
  return (todas||DB.presencas||[]).some(q=>q!==p&&q.alunoId===p.alunoId&&q.data===p.data&&!q.manual&&!ehMarca(q));
}
function dupsManuaisDe(id){const t=DB.presencas||[];return t.filter(p=>p.alunoId===id&&!ehMarca(p)&&ehDupManual(p,t));}
function presencasDe(id,comDup){
  const t=DB.presencas||[];
  return t.filter(p=>p.alunoId===id&&!ehMarca(p)&&(comDup||!ehDupManual(p,t)));
}
function isPres(e,date){const k=presId(e,date);return (DB.presencas||[]).some(p=>p.k===k&&!ehMarca(p));}
function isFalta(e,date){const k=presId(e,date);return (DB.presencas||[]).some(p=>p.k===k&&ehFalta(p));}
function isAvisou(e,date){const k=presId(e,date);return (DB.presencas||[]).some(p=>p.k===k&&ehAvisou(p));}
/* ===== Aula em família no ✓ (19/10) =====
   Casal e família costumam fazer a aula em grupo juntos, mas cada um tem o
   seu cadastro: um levava ✓ e o outro não (ou nem estava na agenda), e os
   créditos ficavam diferentes. Agora, ao marcar ou desmarcar a presença de
   uma aula em GRUPO de quem é da família, o app pergunta pelos outros QUE
   ESTÃO NESSE HORÁRIO: com marcação própria nele ou com o nome escrito nele
   (ex.: "Ana e Bia"). Familiar que faz aula em outro horário não entra na
   pergunta (28/10: o ✓ de quem fazia aula com outra pessoa perguntava pela
   filha, que tinha horário próprio). Nada muda sem o OK do João; cada um
   continua com o próprio saldo e extrato. */
function familiaDoAluno(a){
  const r=pagadorFamilia(a);
  return r?[r].concat(dependentesFamilia(r)).filter(x=>x.id!==a.id&&ehAtivoAluno(x)):[];
}
/* O nome deste familiar está escrito no horário, fora o nome do dono de cada
   marcação? Ex.: marcação de Ana com o título "Ana e Bia" → Bia está nele. */
function nomeNoHorario(evs,m){
  const p=tokensNome(m&&m.nome)[0];if(!p)return false;
  return (evs||[]).some(e=>{
    const dono=e.alunoId&&DB.alunos.find(x=>x.id===e.alunoId),doDono=new Set(dono?tokensNome(dono.nome):[]);
    return tokensNome(e.titulo).some(w=>w===p&&!doDono.has(w));
  });
}
function familiarNoHorario(evs,m){return (evs||[]).some(e=>e.alunoId===m.id)||nomeNoHorario(evs,m);}
/* Toque duplo (05/11, pedido do João): dois toques rápidos no ○ marcavam e
   desmarcavam. A aula ficava sem ✓, o crédito não saía e o extrato ganhava um
   "−1" e um "+1". O segundo toque em menos de 1 s é ignorado; para desfazer de
   propósito, basta tocar de novo logo depois. Só no toque da tela: a voz e o
   resto do app chamam togglePresenca() direto. */
function tocarPresenca(entryId){
  if(acaoRepetida('pres|'+entryId+'|'+dKey(agDate),900)){toast('Toque duplo ignorado. Para desfazer, toque de novo.');return;}
  togglePresenca(entryId);
}
function togglePresenca(entryId){
  let entry=null;
  HORAS.forEach(h=>entriesFor(agDate,h).forEach(e=>{if(e.id===entryId)entry=e;}));
  const a=entry&&entry.alunoId&&DB.alunos.find(x=>x.id===entry.alunoId);
  const fam=(a&&entry.tipo==='grupo')?familiaDoAluno(a):[];
  const antes=entry?isPres(entry,agDate):false;
  togglePresencaUm(entryId);
  if(!fam.length||isPres(entry,agDate)===antes)return;
  const marcou=!antes, dk=dKey(agDate), quando=fmtDataCurta(dk)+' às '+entry.hora;
  fam.forEach(m=>{
    const eM=entriesFor(agDate,entry.hora).find(e=>e.alunoId===m.id);
    if(eM){
      if(isPres(eM,agDate)===marcou||isFalta(eM,agDate)||isAvisou(eM,agDate))return;
      if(!confirm('Aula em família · '+quando+'\n\n'+(marcou
        ?'Marcar também a presença de '+m.nome+'?\nDesconta a aula de '+m.nome.split(' ')[0]+' também.'
        :'Desmarcar também a presença de '+m.nome+'?\nA aula de '+m.nome.split(' ')[0]+' volta para o saldo.')
        +'\n\nOK = '+(marcou?'marcar':'desmarcar')+' os dois · Cancelar = só '+a.nome.split(' ')[0]))return;
      togglePresencaUm(eM.id);
    }else if(marcou){
      const evs=entriesFor(agDate,entry.hora);
      if(!nomeNoHorario(evs,m))return;   // está em outro horário (ou em nenhum): não pergunta
      const pes=Number(entry.pessoas)||limiteGrupoHorario(evs.filter(e=>e.tipo==='grupo'));
      if(!confirm('Aula em família · '+quando+'\n\n'+m.nome+' está escrito(a) neste horário, mas sem marcação própria.\n'
        +'Fez a aula junto com '+a.nome.split(' ')[0]+'?\n\nOK = colocar '+m.nome.split(' ')[0]+' nesta aula (só nesta data) e marcar a presença · Cancelar = deixar como está'))return;
      if(!podeAdicionarAoHorario(evs,'grupo',pes)){toast('O grupo deste horário já está cheio. Coloque '+m.nome.split(' ')[0]+' pela agenda.');return;}
      const novo={id:'e'+Date.now()+Math.random().toString(36).slice(2,6),data:dk,hora:entry.hora,titulo:m.nome,tipo:'grupo',alunoId:m.id,pessoas:pes,repo:0};
      if(entry.profId)novo.profId=entry.profId;
      DB.agenda.eventos.push(novo);
      logAct('Aula em família: '+m.nome+' colocado(a) em '+dk+' '+entry.hora);
      togglePresencaUm(novo.id);
    }
  });
}
/* Usar o que o aluno já tem antes de gerar aula extra (pedido do João, 22–23/10).
   A aula sai primeiro do saldo do próprio tipo (particular ou grupo); o que ele
   não cobre sai da reposição VÁLIDA — o banco de horas, que já junta a sobra
   particular e a de grupo na virada. Horário marcado como reposição faz o
   caminho inverso: reposição primeiro, depois o crédito do mês do tipo do
   horário. Só o que nenhum saldo cobre fica negativo no saldo do tipo: é a
   aula extra a cobrar. Grupo não usa crédito particular do mês (e vice-versa):
   são produtos diferentes. Locação tem saldo próprio (horas) e torneio não
   desconta. Cada parte vai ao extrato com a mesma chave; desmarcar devolve
   parte por parte (estornoPorRef). */
const MOTIVO_DEBITO={creditos:'Presença na agenda',credGrupo:'Aula em grupo na agenda',repos:'Reposição na agenda'};
/* De que tipo é a reposição do aluno (pedido do João, 23/10): aluno de grupo
   repõe em aula de grupo, aluno particular em aula particular. O saldo de
   reposição é um só; o tipo sai do plano. Misto (ou sem plano e sem tipo
   reconhecível) fica null = serve para os dois, porque a sobra dos dois
   planos já entrou junta no mesmo saldo e não dá para separar. Mesma conta no
   app do aluno (tipoReposAluno). */
function tipoReposDe(a){
  if(!a)return null;
  a=titularSaldo(a,'repos');
  if(['part','grupo'].includes(a.reposModalidade))return a.reposModalidade;
  if(a.reposModalidade==='ambas')return null;
  const p=Number(a.plano)||0,g=Number(a.planoGrupo)||0;
  if(p>0&&g>0)return null;
  if(g>0)return 'grupo';
  if(p>0)return ehGrupoTipo(a.tipo)?'grupo':'part';   // dupla antiga: o pacote mora em "plano" (07/11)
  const t=String(a.tipo||'');
  if(/grupo|dupla|trio|quarteto/i.test(t))return 'grupo';
  if(/particular/i.test(t))return 'part';
  return null;
}
function reposServePara(a,tipoAula){const t=tipoReposDe(a);return !t||t===tipoAula;}
const r2=x=>Math.round(x*100)/100;
function saldoDisponivel(a,campo){
  if(campo==='repos')return Math.max(0,reposValidas(a));
  if(campo==='credGrupo'&&unificado(titularSaldo(a,campo)))campo='creditos';
  return Math.max(0,saldo(a,campo));
}
/* De onde sai uma aula: a ordem dos saldos para o tipo do horário. Única
   fonte da regra — o ✓, o cartão e a prévia da voz usam esta mesma ordem. */
function ordemDoDebito(a,ehGrupo,ehRepo){
  /* Aula do mesmo tipo do pacote sai de onde o pacote mora (campoDoPacote):
     a dupla antiga, com saldo em "créditos", deixava os créditos parados e o
     grupo negativo ("extra a cobrar" indevido). Aula de outro tipo continua
     sendo outro produto (João, 22–23/10): sai do saldo daquele tipo. */
  const doPacote=campoDoPacote(a);
  const campoTipo=(doPacote&&tipoDoPacote(a)===(ehGrupo?'grupo':'part'))?doPacote:(ehGrupo?'credGrupo':'creditos');
  const podeRepos=reposServePara(a,ehGrupo?'grupo':'part');
  const ordem=(ehRepo?['repos',campoTipo]:[campoTipo,'repos']).filter(cp=>cp!=='repos'||podeRepos);
  return {ordem,campoTipo,podeRepos};
}
/* Só a conta, sem gravar nada. disp(cp) dá o saldo disponível; sem ele, o
   saldo de agora (a prévia da voz passa um saldo simulado para lotes). */
function calcularDebito(a,ordem,campoExtra,c,disp){
  const ver=disp||(cp=>saldoDisponivel(a,cp));
  const partes={};let resta=c;
  ordem.forEach(cp=>{
    if(resta<=1e-9)return;
    const t=credExato(Math.min(Math.max(0,ver(cp)),resta));
    if(t>0){partes[cp]=t;resta=credExato(resta-t);}
  });
  const extra=resta>1e-9?resta:0;
  if(extra)partes[campoExtra]=credExato((partes[campoExtra]||0)+extra);
  const fontes=Object.keys(partes).filter(cp=>credExato(partes[cp]-(cp===campoExtra?extra:0))>0);
  return {partes,extra,campoExtra,ordem,soRepos:partes.repos>=c-1e-9,
          natural:fontes.length<=1&&(fontes[0]||campoExtra)===ordem[0]};
}
function debitarDoBanco(a,ordem,campoExtra,c,k,motivos){
  if(creditosUnicos())vencerCreditos(a);   // crédito vencido não paga aula (só créditos)
  const d=calcularDebito(a,ordem,campoExtra,c);
  ordem.concat(ordem.indexOf(campoExtra)<0?[campoExtra]:[]).forEach(cp=>{
    if(d.partes[cp])mover(a,cp,-d.partes[cp],(motivos&&motivos[cp])||MOTIVO_DEBITO[cp],k);
  });
  return d;
}
/* "1 do crédito + ½ da reposição" — só quando saiu de mais de um saldo ou de
   um saldo diferente do natural; o caso comum mantém o aviso de sempre. */
function textoDebito(a,d){
  const nome={creditos:'do crédito do mês',credGrupo:'do crédito de grupo',repos:'da reposição'};
  const ps=Object.keys(d.partes).map(cp=>{
    const v=credExato(d.partes[cp]-(cp===d.campoExtra?d.extra:0));
    return v>0?fmtCred(v)+' '+nome[cp]:'';
  }).filter(Boolean);
  if(d.extra)ps.push(fmtCred(d.extra)+' extra a cobrar');
  const saldos=[];
  if(d.partes.creditos!=null)saldos.push(fmtCred(saldo(a,'creditos'))+' créditos');
  if(d.partes.credGrupo!=null)saldos.push(unificado(a)?fmtCred(saldo(a,'creditos'))+' créditos':fmtCred(saldo(a,'credGrupo'))+' de grupo');
  if(d.partes.repos!=null)saldos.push(fmtCred(saldo(a,'repos'))+' reposições');
  return ps.join(' + ')+' → '+saldos.join(' · ');
}
function togglePresencaUm(entryId){
  let entry=null;
  HORAS.forEach(h=>entriesFor(agDate,h).forEach(e=>{if(e.id===entryId)entry=e;}));
  if(!entry||!entry.alunoId)return;
  const a=DB.alunos.find(x=>x.id===entry.alunoId);
  if(!a){toast('Aluno não encontrado');return;}
  const k=presId(entry,agDate);
  /* Toque: ○ → ✓ confirma a aula (debita); ✓ → ○ desfaz (devolve).
     Falta e "avisou" antigos, se existirem, voltam para ○ no toque,
     devolvendo o que a falta tinha consumido.
     (Antes o ciclo era nada → presença → falta → avisou → nada.)
     Faltar CONSOME a aula: quem não avisou perde o crédito, igual a ter vindo.
     Avisar não consome: o crédito volta e a aula sai do fechamento, mas não
     vira reposição — o crédito apenas não foi gasto.
     Quem devolve é sempre o estornoPorRef(), que soma zero quando já devolveu:
     por isso dá para chamá-lo em toda passagem sem risco de devolver duas
     vezes. */
  const iAvisou=(DB.presencas||[]).findIndex(p=>p.k===k&&ehAvisou(p));
  if(iAvisou>=0){                                  // avisou → nada
    const reg=DB.presencas[iAvisou];
    marcarRemovida('presencas',reg);
    DB.presencas.splice(iAvisou,1);
    logAct('Tirar aviso: '+a.nome);toast('Aviso desmarcado · '+a.nome);
    persist();renderAgenda();renderAlunos();renderDash();return;
  }
  const iFalta=(DB.presencas||[]).findIndex(p=>p.k===k&&ehFalta(p));
  if(iFalta>=0){                                   // falta antiga → nada (devolve)
    const reg=DB.presencas[iFalta];
    marcarRemovida('presencas',reg);
    DB.presencas.splice(iFalta,1);
    const dev=estornoPorRef(a,k,reg);
    Object.keys(dev).forEach(cp=>mover(a,cp,dev[cp],'Presença desmarcada',k));
    logAct('Tirar falta: '+a.nome);toast('Desfeito · '+a.nome);
    persist();renderAgenda();renderAlunos();renderDash();return;
  }
  const idx=DB.presencas.findIndex(p=>p.k===k&&!ehFalta(p));
  const isRepo=!!entry.repo;
  const isLoc=(entry.tipo==='locacao');   // locação usa saldo próprio de horas, nunca crédito de aula
  const isTor=(entry.tipo==='torneio');   // jogo do torneio: inscrição já paga, não mexe em saldo nenhum
  const isGrp=(entry.tipo==='grupo');     // aula em grupo tem saldo próprio (custa menos que a particular)
  const c=creditoDaEntrada(entry,agDate);
  let bancoRef='';
  if(idx>=0){
    const reg=DB.presencas[idx];
    marcarRemovida('presencas',reg);   // sem isto ela voltava da nuvem
    DB.presencas.splice(idx,1);
    /* Devolve exatamente o que saiu, saldo por saldo — ver estornoPorRef().
       O tipo que vale é o GRAVADO na presença, não o do slot agora: o slot pode
       ter virado grupo (ou meia hora) depois que a presença foi marcada. */
    const tipoReal=reg.tipo||reg.modo||(isTor?'torneio':isLoc?'locacao':(isRepo?'reposicao':(isGrp?'grupo':'aula')));
    /* Segundo toque: desfaz. Devolve exatamente o que saiu, saldo por saldo. */
    const dev=estornoPorRef(a,k,reg);
    Object.keys(dev).forEach(cp=>mover(a,cp,dev[cp],ROTULO_DEVOLVE[cp]||'Presença desmarcada',k));
    if(tipoReal==='torneio'){logAct('Desmarcar jogo do torneio: '+a.nome);toast('Jogo do torneio desmarcado · '+a.nome);}
    else if(tipoReal==='locacao'){logAct('Desmarcar locação: '+a.nome);toast('Locação desfeita · '+a.nome+' → '+fmtCred(saldo(a,'locCred'))+'h de locação');}
    else{logAct('Desmarcar presença: '+a.nome);toast('Desfeito · '+a.nome);}
  }else{
    /* Só debita se a aula desse dia ainda não estiver registrada. Se ele já
       tinha apertado "Aula realizada" no cartão, marcar o ✓ aqui seria o
       segundo desconto pela mesma aula. Em vez de descontar de novo, troca: a
       linha solta do cartão sai e o crédito dela volta, e fica valendo a da
       agenda, que tem dia e hora certos. */
    bancoRef=!isTor?chaveBancoAula(a,entry,agDate):'';
    const jaTemMarcaConjunta=bancoRef&&(DB.presencas||[]).some(p=>p.bancoRef===bancoRef&&!ehAvisou(p));
    const refAtivo=!isTor&&!jaTemMarcaConjunta?refDoDescontoSemMarca(a,k,bancoRef):'';
    if(refAtivo)return recolocarMarcaDescontada(entry,a,agDate,k,refAtivo,bancoRef);
    if(!isTor&&!isLoc){
      const dupsM=(DB.presencas||[]).filter(p=>p.alunoId===a.id&&p.data===dKey(agDate)&&p.manual&&!p.extra&&!ehMarca(p)
                                              &&(p.tipo||p.modo||'aula')!=='locacao'&&(p.tipo||p.modo)!=='torneio');
      if(dupsM.length){
        if(!confirm(a.nome+' já tem esta aula lançada pelo cartão em '+fmtDataCurta(dKey(agDate))+'.\n\n'
          +'OK = marcar aqui no horário certo e apagar a do cartão (o crédito dela volta)\n'
          +'Cancelar = deixar como está'))return;
        dupsM.forEach(reg=>{
          const j=DB.presencas.indexOf(reg);if(j<0)return;
          marcarRemovida('presencas',reg);
          DB.presencas.splice(j,1);
          const dv=estornoPorRef(a,reg.k,reg);
          Object.keys(dv).forEach(cp=>mover(a,cp,dv[cp],'Aula repetida removida',reg.k));
        });
        logAct('Trocar aula do cartão pela da agenda: '+a.nome);
      }
    }
    if(jaTemMarcaConjunta){
      const existente=DB.presencas.find(p=>p.bancoRef===bancoRef&&!ehAvisou(p));
      if(Math.abs(Number(existente.custo)-c)>1e-7){toast('Os participantes da aula conjunta precisam ter a mesma duração.');return;}
      DB.presencas.push({k,alunoId:a.id,data:dKey(agDate),hora:entry.hora,tipo:existente.tipo,custo:c,bancoRef});
      (DB.movs||[]).filter(m=>m.ref===bancoRef).forEach(m=>{m.marcasRefs=[...new Set((m.marcasRefs||[]).concat(k))];});
      persist();renderAgenda();renderAlunos();renderDash();toast('Presença confirmada · saldo conjunto já descontado neste horário');return;
    }
    if(isTor){
      DB.presencas.push({k,alunoId:a.id,data:dKey(agDate),hora:entry.hora,tipo:'torneio',custo:0});
      logAct('Marcar jogo do torneio: '+a.nome);toast('🏆 Jogo do torneio · '+a.nome+' — sem desconto de crédito');
    }else if(isLoc){
      /* Locação já lançada pelo cartão nesse dia: pergunta antes de tirar
         outra hora pela mesma locação (05/11). */
      const dkLoc=dKey(agDate);
      if(movsDe(a.id,'locCred').some(m=>m.motivo==='Locação realizada'&&!m.ref&&dKey(new Date(m.ts))===dkLoc)
        &&!confirm(a.nome+' já teve locação lançada pelo cartão em '+fmtDataCurta(dkLoc)+'.\n\n'
          +'Marcar aqui desconta OUTRA hora.\n\nOK = foi outra locação\nCancelar = é a mesma, não marcar'))return;
      mover(a,'locCred',-c,'Locação na agenda',bancoRef||k);DB.presencas.push({k,alunoId:a.id,data:dKey(agDate),hora:entry.hora,tipo:'locacao',custo:c});
      logAct('Marcar locação: '+a.nome);toast('🔑 Locação ('+duracaoLocTxt(Math.round(c*60))+') · '+a.nome+' → '+fmtCred(saldo(a,'locCred'))+'h'+(saldo(a,'locCred')<0?' (devendo)':' restantes'));
    }else{
      /* Aula (particular, grupo ou reposição): usa o que o aluno já tem — ver
         debitarDoBanco(). Só o que nenhum saldo cobre fica negativo (extra). */
      /* Reposição de grupo não paga aula particular e vice-versa. */
      const tipoSlot=isGrp?'grupo':'aula', {ordem,campoTipo,podeRepos}=ordemDoDebito(a,isGrp,isRepo);
      const d=debitarDoBanco(a,ordem,campoTipo,c,bancoRef||k);
      const nota=(isRepo&&!podeRepos)?' (a reposição de '+a.nome.split(' ')[0]+' é de aula '+(isGrp?'particular':'em grupo')+', não vale aqui)':'';
      if(nota)d.natural=false;
      /* Tipo gravado = de onde a aula saiu: toda (ou, num horário de reposição,
         parte) da reposição conta como reposição no fechamento. */
      const tipo=(d.soRepos||(isRepo&&d.partes.repos))?'reposicao':tipoSlot;
      const reg={k,alunoId:a.id,data:dKey(agDate),hora:entry.hora,tipo,custo:c};
      if(!d.natural)reg.partes=d.partes;
      DB.presencas.push(reg);
      const qt=qtdAulaTxt(c);
      if(!d.natural){
        logAct('Marcar '+(isRepo?'reposição':isGrp?'aula em grupo':'presença')+' (usou outro saldo): '+a.nome);
        toast('✓ '+(isRepo?'Reposição':isGrp?'Aula em grupo':'Presença')+' ('+qt+') · '+a.nome+': '+textoDebito(a,d)+nota);
      }else if(isRepo){
        logAct('Marcar reposição: '+a.nome);toast('✓ Reposição ('+qt+') · '+a.nome+' → '+fmtCred(saldo(a,'repos'))+' reposições');
      }else if(isGrp){
        logAct('Marcar aula em grupo: '+a.nome);toast('👥 Aula em grupo · '+a.nome+' → '+(campoTipo==='credGrupo'?fmtCred(saldo(a,'credGrupo'))+' de grupo':fmtCred(saldo(a,'creditos'))+' créditos'));
      }else{
        logAct('Marcar presença: '+a.nome);toast('✓ Presença ('+qt+') · '+a.nome+' → '+(campoTipo==='credGrupo'?fmtCred(saldo(a,'credGrupo'))+' de grupo':fmtCred(saldo(a,'creditos'))+' créditos'));
      }
    }
  }
    if(bancoRef){
      const reg=DB.presencas.find(p=>p.k===k);if(reg)reg.bancoRef=bancoRef;
      (DB.movs||[]).filter(m=>m.ref===bancoRef).forEach(m=>{if(!m.marcaRef)m.marcaRef=k;m.marcasRefs=[...new Set((m.marcasRefs||[]).concat(k))];});
    }
  persist();renderAgenda();renderAlunos();renderDash();
}
/* ===== ✓ sumido com o desconto ainda no extrato (08/12, pedido do João) =====
   Se o ✓ de uma aula sumiu e o desconto dela continua no extrato, o ✓ não
   desconta de novo (05/12). Antes não havia volta: a aula ficava com ○, o
   fechamento a dava como não feita e a conferência mandava marcar. Agora o
   toque pergunta e só recoloca a marca, ligada ao desconto que já existe.
   Nenhum saldo muda. Versão salva antes; "desfazer" tira só a marca
   recolocada, sem mexer no extrato. Desmarcar depois, pelo ○, devolve o
   crédito como em qualquer aula. */
function refDoDescontoSemMarca(a,k,bancoRef){
  if(Object.keys(estornoPorRef(a,k,null)).length)return k;
  if(bancoRef&&Object.keys(estornoPorRef(a,bancoRef,null)).length)return bancoRef;
  return '';
}
/* A marca que o ✓ teria gravado, refeita a partir do que saiu no extrato. */
function marcaDoDesconto(a,entry,date,k,ref,bancoRef){
  const partes=estornoPorRef(a,ref,null),campos=Object.keys(partes);
  const custo=credExato(campos.reduce((t,cp)=>t+partes[cp],0));
  const loc=entry.tipo==='locacao',grp=entry.tipo==='grupo',repo=!!entry.repo;
  const tipo=loc?'locacao':(partes.repos&&(repo||campos.length===1))?'reposicao':grp?'grupo':'aula';
  const reg={k,alunoId:a.id,data:dKey(date),hora:entry.hora,tipo,custo,religada:dKey(new Date())};
  if(!loc){const natural=ordemDoDebito(a,grp,repo).ordem[0];if(campos.length!==1||campos[0]!==natural)reg.partes=partes;}
  if(bancoRef)reg.bancoRef=bancoRef;
  const saida=movimentosDaMarca(a,ref).filter(m=>Number(m.delta)<0).sort((x,y)=>(x.ts||0)-(y.ts||0))[0];
  const dia=saida&&saida.ts?dKey(new Date(saida.ts)):'';
  return {reg,custo,loc,quando:dia?dia.slice(8,10)+'/'+dia.slice(5,7):''};
}
async function recolocarMarcaDescontada(entry,a,dataAula,k,ref,bancoRef){
  const date=new Date(dataAula),m=marcaDoDesconto(a,entry,date,k,ref,bancoRef);
  const quanto=m.loc?duracaoLocTxt(Math.round(m.custo*60))+' de locação':qtdAulaTxt(m.custo);
  if(!confirm('Esta aula de '+a.nome+' já foi descontada no extrato'+(m.quando?' em '+m.quando:'')+' ('+quanto+'), mas está sem o ✓.\n\n'
    +'OK = recolocar o ✓ sem descontar de novo\nCancelar = deixar como está\n\n'
    +'Nenhum saldo muda. Antes, o app guarda uma versão.')){
    toast('Nada mudou. A aula continua sem ✓ e o extrato ficou como estava.');return false;
  }
  const antes=JSON.stringify(DB);
  if(!await guardarVersoes(antes)||JSON.stringify(DB)!==antes){toast('Não foi possível guardar a versão anterior. Nada mudou.');return false;}
  // Conferir de novo: entre a pergunta e agora, outra cópia pode ter chegado.
  if((DB.presencas||[]).some(p=>p.k===k)||refDoDescontoSemMarca(a,k,bancoRef)!==ref){
    toast('A aula mudou enquanto você confirmava. Confira na agenda.');renderAgenda();return false;
  }
  if(!DB.presencas)DB.presencas=[];
  DB.presencas.push(m.reg);
  const elos=bancoRef?(DB.movs||[]).filter(x=>x.ref===bancoRef).map(x=>({x,marcaRef:x.marcaRef,marcasRefs:x.marcasRefs})):[];
  elos.forEach(({x})=>{if(!x.marcaRef)x.marcaRef=k;x.marcasRefs=[...new Set((x.marcasRefs||[]).concat(k))];});
  logAct('Recolocar ✓ sem novo desconto: '+a.nome+' · '+m.reg.data+' '+m.reg.hora);
  persist();renderAgenda();renderAlunos();renderDash();
  toastDesfazer('✓ recolocado · '+a.nome+' · nenhum crédito descontado',()=>desfazerMarcaRecolocada(m.reg,elos));
  return true;
}
function desfazerMarcaRecolocada(reg,elos){
  const i=(DB.presencas||[]).indexOf(reg);
  if(i<0){toast('Essa marca já não está lá.');return;}
  marcarRemovida('presencas',reg);DB.presencas.splice(i,1);
  (elos||[]).forEach(({x,marcaRef,marcasRefs})=>{
    if(marcaRef===undefined)delete x.marcaRef;else x.marcaRef=marcaRef;
    if(marcasRefs===undefined)delete x.marcasRefs;else x.marcasRefs=marcasRefs;
  });
  logAct('Desfazer ✓ recolocado: '+(DB.alunos.find(x=>x.id===reg.alunoId)||{}).nome);
  persist();renderAgenda();renderAlunos();renderDash();
  toast('Desfeito · o ✓ saiu e o extrato ficou como estava');
}

/* Filtro por tipo: a legenda de cores virou filtro. Só esconde na tela —
   não muda nada salvo, e volta a "Todos" ao recarregar o app. */
let agTipoFiltro=null;
const AG_TIPOS=[['aula','Tênis','--c-aula'],['grupo','Grupo','--c-grupo'],['personal','Personal','--c-personal'],['locacao','Locação','--c-loc'],['torneio','Torneio','--c-tor'],['pessoal','Pessoal','--c-pess'],['bloqueio','Bloqueio','--c-bloq']];
function itemVisivelTipo(e){return !agTipoFiltro||e.tipo===agTipoFiltro;}
function filtrarTipoAg(t){agTipoFiltro=(t&&agTipoFiltro!==t)?t:null;renderAgenda();}
function renderLegendaAg(){
  const box=document.getElementById('ag-legenda');if(!box)return;
  const mostra=agView==='dia'||agView==='semana';
  box.hidden=!mostra;if(!mostra)return;
  box.innerHTML=`<button type="button" class="${agTipoFiltro?'':'on'}" aria-pressed="${!agTipoFiltro}" onclick="filtrarTipoAg(null)">Todos</button>`+
    AG_TIPOS.map(([t,n,c])=>`<button type="button" class="${agTipoFiltro===t?'on':''}" aria-pressed="${agTipoFiltro===t}" style="--cor:var(${c})" onclick="filtrarTipoAg('${t}')"><i></i>${n}</button>`).join('');
}
/* Horário "de agora": o último da grade que já começou hoje. */
function slotAgora(){
  const n=new Date(),m=n.getHours()*60+n.getMinutes();let r=null;
  HORAS_GRADE.forEach(h=>{const[a,b]=h.split(':').map(Number);if(a*60+b<=m)r=h;});
  return r;
}
/* Rola na hora, sem a animação do html{scroll-behavior:smooth}. No iPhone, a
   rolagem animada com o cabeçalho encolhendo no meio do caminho deixava a tela
   desencaixada: o topo sumia atrás do relógio e a barra de baixo subia para o
   meio da tela (print do João, 29/10). */
function rolarSemAnimacao(y){
  const h=document.documentElement,antes=h.style.scrollBehavior;
  h.style.scrollBehavior='auto';window.scrollTo(0,Math.max(0,y));h.style.scrollBehavior=antes;
}
function rolarAgendaAgora(){
  if(agView!=='dia'&&agView!=='semana')return;
  const el=document.querySelector('#pg-agenda .agora');if(!el)return;
  const alvo=()=>el.getBoundingClientRect().top+window.scrollY-Math.round(window.innerHeight*0.32);
  let y=alvo();if(y<=0)return;
  // o cabeçalho encolhe ANTES de rolar (é o que aconteceria na rolagem); a conta é refeita com ele já pequeno
  const t=document.querySelector('.top');if(y>40&&t&&!t.classList.contains('compacto')){t.classList.add('compacto');y=alvo();}
  if(y>0)rolarSemAnimacao(y);
}
/* Na grade da semana a coluna é estreita: palavra longa vira abreviação
   ("Grupo intermediário" → "Grupo interm.") em vez de quebrar no meio. */
function nomeCurtoWk(t){return esc(String(t||'').split(' ').map(w=>w.length>10?w.slice(0,6)+'.':w).join(' '));}
/* Linhas da grade: horas cheias sempre; meia hora antiga só onde ainda há algo
   marcado nela (nos dias mostrados) — assim nada já marcado some da tela. */
function horasVisiveis(dias){
  return HORAS.filter(h=>!ehMeiaHora(h)||dias.some(d=>entriesFor(d,h).length||outroNaTela(d,h)));
}
function renderAgenda(){
  renderProfFiltro();
  renderLegendaAg();
  pintarAgFerr();
  const hojeK=dKey(new Date()),agoraH=slotAgora();
  const el=document.getElementById('ag-view');
  const lbl=document.getElementById('ag-label');
  if(agView==='dia'){
    /* "Aulas" é o mesmo número do Início (dupla = 1 aula); "atendimentos"
       conta cada pessoa e também locação e torneio. Os dois lado a lado
       explicam por que o Início e a agenda pareciam não bater. */
    const dn=DIAS[agDate.getDay()],nAt=countDay(agDate),nAu=aulasDoDia(agDate).aulas.length;
    lbl.innerHTML=dn.charAt(0).toUpperCase()+dn.slice(1)+', '+agDate.getDate()+' de '+MESES[agDate.getMonth()].toLowerCase()+'<small>'+(nAu===1?'1 aula':nAu+' aulas')+' · '+(nAt===1?'1 atendimento':nAt+' atendimentos')+' · toque no ○ para registrar presença ou uso</small>';
    const ehHoje=dKey(agDate)===hojeK;
    el.innerHTML='<button class="btn btn-ghost ag-chuva" onclick="marcarChuvaDia()">☔ Marcar o dia inteiro como chuva</button>'+horasVisiveis([agDate]).map(h=>{
      const evs=entriesFor(agDate,h).filter(itemVisivelProf).filter(itemVisivelTipo);
      const outro=agTipoFiltro?null:outroNaTela(agDate,h);
      const ag=ehHoje&&h===agoraH;
      return `<div class="slot${ag?' agora':''}" data-drop-d="${dKey(agDate)}" data-drop-h="${h}"><div class="slot-h">${h}${ag?'<em>agora</em>':''}</div>
        <div class="slot-body ${(evs.length||outro)?'has':''}">
          ${evs.map(e=>{
            const linked=!!e.alunoId;
            const pres=linked&&isPres(e,agDate);
            const falt=linked&&isFalta(e,agDate);
            const avis=linked&&isAvisou(e,agDate);
            if(e.doDono)return `<span class="ev t-outro" title="Aula marcada pela academia no seu nome">👑 ${esc(e.titulo)}<small> · ${esc(e.tipo)} · da academia</small></span>`;
            return `<span class="ev t-${e.tipo} drag-item" data-eid="${e.id}" data-origem="${e.origem}" data-dk="${dKey(agDate)}">
              ${linked?`<button class="pres ${pres?'ok':''} ${falt?'falt':''} ${avis?'avis':''}" aria-label="${pres?'Presença confirmada — toque para desfazer':(falt?'Falta — toque para desfazer':(avis?'Avisou — toque para desfazer':(e.tipo==='locacao'?'Registrar uso da quadra':'Registrar presença')))}" onclick="tocarPresenca('${e.id}')">${pres?'✓':(falt?'✗':(avis?'🔁':'○'))}</button>`:''}
              <span onclick="openSlot('${h}')">${e.titulo}<small> · ${e.tipo==='grupo'?grupoTag(e.pessoas)+' · ':''}${e.repo?'reposição':(e.origem==='fixo'?'fixo':(e.origem==='compromisso'?'pessoal':'pontual'))}${foraDaQuadra(e)?' · 📍 fora da quadra':''}${profDaEntrada(e)?' · 👨‍🏫 '+esc(profNome(profDaEntrada(e))||'professor'):''}${e.doDono?' · 👑 marcada pela academia':''}</small></span>
            </span>`;
          }).join('')}
          ${(function(){
            const o=outro;
            if(o)return `<span class="ev t-outro" title="Horário de outro professor — a quadra está ocupada">👨‍🏫 ${esc(o.nome)}<small> · ${esc(rotuloTipoOutro(o.tipo))}</small></span>`;
            /* Compromisso seu fora da quadra: a hora é sua, a quadra não.
               Dizer isso na tela evita a dúvida "por que ele marcou aqui?". */
            /* hora liberada ao professor não aparece mais: só a aula dele */
            if(evs.length)return '';
            const md=slotModo(agDate,h);
            // hora vazia que não é sua: dizer por quê, em vez de deixar o "+"
            // prometer o que vai ser recusado no salvar
            if(!ehDono()&&md==='fechado')return '<span class="ev t-nliberado">não liberado</span>';
            return '';
            return '';
          })()}
          <button class="slot-add" onclick="openSlot('${h}')">+</button>
        </div></div>`;
    }).join('');
  }
  else if(agView==='semana'){
    const mon=new Date(agDate);mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
    const days=[...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(d.getDate()+i);return d;});
    const dd=d=>String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');
    lbl.innerHTML='Semana de '+dd(days[0])+' a '+dd(days[6])+'<small>toque para abrir · arraste para mover</small>';
    const hojeNa=days.some(d=>dKey(d)===hojeK);
    let html='<div class="wk-modo" role="group" aria-label="Tamanho da grade"><button type="button" class="wk-fit'+(wkAutoFit?' on':'')+'" aria-pressed="'+wkAutoFit+'" onclick="wkZoomFit()">Semana toda</button><button type="button" class="wk-amp'+(wkAutoFit?'':' on')+'" aria-pressed="'+!wkAutoFit+'" onclick="wkAmpliar()">Ampliada</button></div>';
    html+='<div class="wk-scroll"><table class="wk" style="'+wkVars(wkZoom)+'"><tr><th></th>'+days.map(d=>`<th${dKey(d)===hojeK?' class="hoje"':''}>${DIAS[d.getDay()]}<small>${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}</small></th>`).join('')+'</tr>';
    horasVisiveis(days).forEach(h=>{
      const ag=hojeNa&&h===agoraH;
      html+=`<tr${ag?' class="agora"':''}><td class="hr">${h}</td>`;
      days.forEach(d=>{
        const evs=entriesFor(d,h).filter(itemVisivelProf).filter(itemVisivelTipo);
        const outro=agTipoFiltro?null:outroNaTela(d,h);
        let cls='free',txt='',drag='';
        if(evs.length===1){cls='t-'+evs[0].tipo;txt=nomeCurtoWk(evs[0].titulo);drag=`drag-item" data-eid="${evs[0].id}" data-origem="${evs[0].origem}" data-dk="${dKey(d)}`;}
        // cada aluno é uma marcação: vários no mesmo horário = turma/dupla
        else if(evs.length>1){const ehAula=evs.every(e=>/^(aula|grupo|personal)$/.test(e.tipo));const soGrupo=evs.every(e=>e.tipo==='grupo');cls=soGrupo?'t-grupo':'multi';txt=soGrupo?'Grupo<small>'+evs.length+' alunos</small>':evs.length+(ehAula?' alunos':' itens');}
        // horário de outro professor só aparece onde eu não tenho nada: quadra
        // ocupada por dois é problema para resolver, não para esconder
        else if(outro){cls='t-outro';txt='👨‍🏫 '+outro.nome;}
        else{
          const md=slotModo(d,h);
          if(!ehDono()&&md==='fechado'){cls='t-nliberado';txt='—';}
        }
        html+=`<td${dKey(d)===hojeK?' class="hoje"':''} data-drop-d="${dKey(d)}" data-drop-h="${h}"><button class="wk-cell ${cls} ${drag}"${txt?'':` aria-label="${DIAS[d.getDay()]} ${h} livre"`} onclick="gotoSlot(${d.getFullYear()},${d.getMonth()},${d.getDate()},'${h}')">${txt}</button></td>`;
      });
      html+='</tr>';
    });
    el.innerHTML=html+'</table></div><p class="jv-ag-hint">Toque num horário vazio para marcar, ou numa aula para ver e editar.</p>';
    if(wkAutoFit)wkZoomFit();
  }
  else if(agView==='mes'){
    const y=agDate.getFullYear(),m=agDate.getMonth();
    lbl.innerHTML=MESES[m]+' '+y+'<small>toque no dia para abrir · arraste para mover</small>';
    el.innerHTML='<div class="cal"><div class="cal-head">'+['D','S','T','Q','Q','S','S'].map(d=>`<span>${d}</span>`).join('')+'</div><div class="cal-grid">'+monthCells(y,m,true)+'</div></div>';
  }
  else{
    const y=agDate.getFullYear(),m=agDate.getMonth();
    lbl.innerHTML='Trimestre<small>'+MESES[m]+' – '+MESES[(m+2)%12]+'</small>';
    let html='<div class="tri">';
    for(let i=0;i<3;i++){
      const mm=(m+i)%12,yy=y+Math.floor((m+i)/12);
      let total=0;const cells=monthCells(yy,mm,false,c=>total+=c);
      html+=`<div class="tri-month"><h4>${MESES[mm]} ${yy}<small>${total} atendimentos</small></h4><div class="tri-grid">${cells}</div></div>`;
    }
    el.innerHTML=html+'</div>';
  }
}
function monthCells(y,m,big,acc){
  const first=new Date(y,m,1),days=new Date(y,m+1,0).getDate();
  const today=dKey(new Date());
  let html='';
  for(let i=0;i<first.getDay();i++)html+=big?'<div class="cal-day out"></div>':'<button class="tri-day out"></button>';
  for(let d=1;d<=days;d++){
    const dt=new Date(y,m,d),c=countDay(dt);
    if(acc)acc(c);
    const o=c===0?'':c<=3?'o1':c<=6?'o2':c<=10?'o3':'o4';
    if(big){
      const dk=dKey(dt);
      const dragAttr=c?`drag-item" data-dayfrom="${dk}`:'';
      html+=`<button class="cal-day ${o} ${dk===today?'today':''} ${dragAttr}" data-drop-day="${dk}" onclick="gotoDay(${y},${m},${d})"><span class="n">${d}</span>${c?`<span class="c">${c}</span>`:''}</button>`;
    }else{
      html+=`<button class="tri-day ${o}" onclick="gotoDay(${y},${m},${d})">${d}</button>`;
    }
  }
  return html;
}
function gotoSlot(y,m,d,h){agDate=new Date(y,m,d);openSlot(h);}
/* Marca chuva/cancelado: tira as aulas daquele horário só naquela data (grade fica intacta) */
function aplicarChuva(date,hora){
  const dk=dKey(date),dia=date.getDay();
  // quem perdeu aula aqui — precisa ser lido ANTES de remover os eventos
  const atingidos=[],faltasElegiveis=[];
  entriesFor(date,hora).forEach(e=>{
    if(e.tipo==='bloqueio'||!e.alunoId)return;
    const a=DB.alunos.find(x=>x.id===e.alunoId);
    if(a&&a.codigo&&atingidos.indexOf(a.codigo)<0)atingidos.push(a.codigo);
    if(a&&['aula','grupo','personal'].includes(e.tipo))faltasElegiveis.push(titularSaldo(a,'repos'));
  });
  /* Quantas marcações de QUADRA a chuva derrubou aqui (tênis, grupo, locação).
     Precisa ser contado ANTES de remover — depois não há como saber, porque o
     DB.chuvas, que guardava isso, só vive 14 dias. Sem esse número o gráfico
     contava horário vazio marcado como chuva junto com aula perdida de verdade. */
  let nq=0;
  entriesFor(date,hora).forEach(e=>{if(e.tipo==='aula'||e.tipo==='grupo'||e.tipo==='locacao')nq++;});
  // chuva NÃO consome: se já havia presença marcada, devolve o crédito (ou reposição)
  entriesFor(date,hora).forEach(e=>{
    if(!e.alunoId)return;
    const k=presId(e,date);const i=DB.presencas.findIndex(p=>p.k===k);
    if(i>=0){const reg=DB.presencas[i];const a=DB.alunos.find(x=>x.id===e.alunoId);if(a){/* devolve o que saiu de verdade, e com a chave, para o par fechar em zero no extrato */const dev=estornoPorRef(a,k,reg);Object.keys(dev).forEach(cp=>mover(a,cp,dev[cp],'Chuva — devolvido',k));}marcarRemovida('presencas',reg);DB.presencas.splice(i,1);}
  });
  DB.agenda.fixos.filter(f=>f.dia===dia&&f.hora===hora&&fixoValeEm(f,dk)).forEach(f=>{
    if(!DB.agenda.excecoes.some(x=>x.fixoId===f.id&&x.data===dk))DB.agenda.excecoes.push({fixoId:f.id,data:dk});
  });
  DB.agenda.eventos=DB.agenda.eventos.filter(e=>!(e.data===dk&&e.hora===hora&&e.tipo!=='bloqueio'));
  const jaEv=DB.agenda.eventos.find(e=>e.data===dk&&e.hora===hora&&e.titulo==='☔ Chuva');
  if(jaEv){jaEv.nq=Math.max(Number(jaEv.nq)||0,nq);}   // remarcar não pode zerar o que já se sabia
  else DB.agenda.eventos.push({id:'e'+Date.now()+Math.random().toString(36).slice(2,6),data:dk,hora,titulo:'☔ Chuva',tipo:'bloqueio',motivo:'chuva',alunoId:null,nq});
  const bloqueio=DB.agenda.eventos.find(e=>e.data===dk&&e.hora===hora&&e.titulo==='☔ Chuva');
  if(bloqueio&&dk<=dKey(new Date()))faltasElegiveis.forEach(a=>{
    if(a.reposValidade!=='ultima-falta')return;
    const vencidas=reposPorIdade(a,dk).vencidas;if(vencidas)mover(a,'repos',-vencidas,'Reposição vencida antes da nova falta');
    if(!Array.isArray(a.reposFaltas))a.reposFaltas=[];
    if(!a.reposFaltas.some(f=>f.ref===bloqueio.id))a.reposFaltas.push({ref:bloqueio.id,data:dk});
  });
  if(!Array.isArray(DB.chuvas))DB.chuvas=[];
  const ja=DB.chuvas.find(c=>c.data===dk&&c.hora===hora);
  if(ja){atingidos.forEach(c=>{if(ja.cods.indexOf(c)<0)ja.cods.push(c);});ja.ts=Date.now();}
  else if(atingidos.length)DB.chuvas.push({data:dk,hora,cods:atingidos,ts:Date.now()});
  DB.chuvas=DB.chuvas.filter(c=>c.data>=dKey(new Date(Date.now()-14*864e5))).slice(-120);
}
function marcarChuvaSlot(){
  if(!slotCtx)return;
  aplicarChuva(slotCtx.date,slotCtx.hora);
  logAct('Marcar chuva/cancelar horário');
  persist();renderAgenda();renderSlotEvs();
  toast('☔ Horário marcado como chuva/cancelado');
}
function marcarChuvaDia(){
  const p=dKey(agDate).split('-');
  if(!confirm('Marcar TODOS os atendimentos de '+p[2]+'/'+p[1]+' como chuva/cancelado?\n\nA grade semanal continua intacta — vale só para esta data.'))return;
  let n=0;
  HORAS.forEach(h=>{if(entriesFor(agDate,h).some(e=>e.tipo!=='bloqueio')){aplicarChuva(agDate,h);n++;}});
  logAct('Marcar o dia como chuva ('+n+' horários)');
  persist();renderAgenda();
  toast('☔ '+n+' horário(s) marcado(s) como chuva');
}
/* ===== Cancelar um período (viagem, folga) =====
   Pedido do João (27/10): "cancelar todas as aulas daquele dia ou semana, de
   uma vez, e não aluno por aluno". Em cada dia do período, de agora em diante:
   - aula, grupo e personal saem só daquela data (fixo vira exceção, avulsa sai
     da agenda); a grade fixa continua;
   - normal (professor ausente): cada horário aberto ganha um bloqueio
     "Professor ausente": ninguém marca aula nem reposição, mas a quadra fica
     aberta e locação e torneio continuam e podem ser marcados;
   - só quando o João fala em fechar a quadra: locação e torneio também saem e
     os horários ficam Fechados ("se eu fechar é porque a quadra não estará
     disponível").
   Créditos não mudam: a aula não foi dada, e o que sobrar no mês vira reposição
   na virada, como sempre. Não conta como chuva. Aula de outro professor não é
   tocada. Cada cancelamento fica em DB.foras, para desfazer de uma vez. */
const FORA_TIT='Professor ausente';
function ehBloqueioFora(e){return !!(e&&e.tipo==='bloqueio'&&e.motivo==='fora');}
function planoCancelarPeriodo(ini,fim,fechar,agoraMs){
  const agora=new Date(agoraMs||Date.now()),hoje=dKey(agora),minAgora=agora.getHours()*60+agora.getMinutes();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(ini))||!/^\d{4}-\d{2}-\d{2}$/.test(String(fim))||ini>fim)throw Error('Período inválido.');
  if(fim<hoje)throw Error('Esse período já passou. O cancelamento vale de hoje em diante.');
  const de=ini<hoje?hoje:ini;
  if((new Date(fim+'T12:00:00')-new Date(de+'T12:00:00'))/864e5>62)throw Error('Escolha um período de até 2 meses.');
  const dias=[],alunos=[];let nAulas=0,nLocs=0,nMantidas=0,nBlocos=0,nFechar=0,nOutroProf=0;
  const nomeDe=e=>{const a=e.alunoId&&DB.alunos.find(x=>x.id===e.alunoId);return String(a&&a.nome||e.titulo||'—');};
  for(const d=new Date(de+'T12:00:00'),f=new Date(fim+'T12:00:00');d<=f;d.setDate(d.getDate()+1)){
    const dk=dKey(d),dia={data:dk,itens:[],blocos:[],fechar:[]};
    HORAS.forEach(h=>{
      const hm=h.split(':').map(Number);
      if(dk===hoje&&hm[0]*60+(hm[1]||0)<=minAgora)return;     // já começou: fica como está
      const evs=entriesFor(d,h);
      if(evs.some(ehEventoChuva))return;                        // chuva já cancelou tudo
      evs.forEach(e=>{
        if(e.origem!=='fixo'&&e.origem!=='pontual')return;      // compromisso e aula da academia
        const aula=['aula','grupo','personal'].includes(e.tipo),loc=['locacao','torneio'].includes(e.tipo);
        if(!aula&&!loc)return;
        if(loc&&!fechar){nMantidas++;return;}                   // não depende do professor
        if(aula&&profDaEntrada(e)){nOutroProf++;return;}
        dia.itens.push({hora:h,id:e.id,origem:e.origem,tipo:e.tipo,alunoId:e.alunoId||'',nome:nomeDe(e)});
        if(e.alunoId&&alunos.indexOf(e.alunoId)<0)alunos.push(e.alunoId);
        if(aula)nAulas++;else nLocs++;
      });
      const modo=slotModo(d,h);
      if(fechar){if(modo!=='fechado')dia.fechar.push(h);}
      else if(HORAS_GRADE.indexOf(h)>=0&&modo!=='fechado'&&!evs.some(ehBloqueioFora))dia.blocos.push(h);
    });
    nBlocos+=dia.blocos.length;nFechar+=dia.fechar.length;
    if(dia.itens.length||dia.blocos.length||dia.fechar.length)dias.push(dia);
  }
  return {ini:de,fim,fechar:!!fechar,dias,alunos,nAulas,nLocs,nMantidas,nBlocos,nFechar,nOutroProf};
}
function aplicarCancelarPeriodo(plano){
  const reg={id:'fora'+Date.now().toString(36),ini:plano.ini,fim:plano.fim,fechar:!!plano.fechar,ts:Date.now(),eventos:[],excecoes:[],blocos:[],horario:{}};
  plano.dias.forEach(dia=>{
    dia.itens.forEach(it=>{
      if(it.origem==='fixo'){
        if(!DB.agenda.excecoes.some(x=>x.fixoId===it.id&&x.data===dia.data)){
          DB.agenda.excecoes.push({fixoId:it.id,data:dia.data});reg.excecoes.push({fixoId:it.id,data:dia.data});
        }
      }else{
        const i=DB.agenda.eventos.findIndex(e=>e.id===it.id);
        if(i>=0){reg.eventos.push(DB.agenda.eventos[i]);DB.agenda.eventos.splice(i,1);}
      }
    });
    dia.blocos.forEach(h=>{
      const ev={id:'e'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),data:dia.data,hora:h,titulo:FORA_TIT,tipo:'bloqueio',motivo:'fora',alunoId:null,periodo:reg.id};
      DB.agenda.eventos.push(ev);reg.blocos.push(ev.id);
    });
    if(dia.fechar.length){
      // Mesmo formato da tela Funcionamento: o dia inteiro gravado, só estas horas como Fechado.
      const d=new Date(dia.data+'T12:00:00'),dow=d.getDay();
      DB.horarioData=DB.horarioData||{};
      reg.horario[dia.data]=DB.horarioData[dia.data]?Object.assign({},DB.horarioData[dia.data]):null;
      const m=Object.assign({},DB.horarioData[dia.data]||{});
      HORAS.forEach(h=>{if(!m[h])m[h]=(DB.horarioCfg&&DB.horarioCfg[dow]&&DB.horarioCfg[dow][h])||modoPadrao(d,h);});
      dia.fechar.forEach(h=>{m[h]='fechado';});
      DB.horarioData[dia.data]=m;
    }
  });
  DB.foras=(DB.foras||[]).concat(reg).slice(-30);
  return reg;
}
/* Desfazer: tira os bloqueios, devolve as aulas e o funcionamento de antes.
   Aula só volta se o horário ainda comportar (alguém pode ter marcado locação
   nele depois); a que não couber é listada e continua cancelada. */
function planoDesfazerPeriodo(ini,fim){
  const regs=(DB.foras||[]).filter(r=>!(r.fim<ini||r.ini>fim));
  if(!regs.length)throw Error('Não encontrei cancelamento de período nessas datas.');
  const voltam=[],excVoltam=[],conflitos=[];let nBlocos=0;
  const nomeDe=e=>String((e.alunoId&&(DB.alunos.find(a=>a.id===e.alunoId)||{}).nome)||e.titulo||'—');
  const cabe=(r,e,data)=>podeAdicionarAoHorario(entriesFor(new Date(data+'T12:00:00'),e.hora).filter(x=>!(x.periodo&&x.periodo===r.id)),e.tipo,e.pessoas,foraDaQuadra(e));
  regs.forEach(r=>{
    nBlocos+=r.blocos.length;
    r.excecoes.forEach(x=>{
      if(!DB.agenda.excecoes.some(y=>y.fixoId===x.fixoId&&y.data===x.data))return;   // já foi desfeita na agenda
      const f=DB.agenda.fixos.find(y=>y.id===x.fixoId);
      if(!f||cabe(r,f,x.data))excVoltam.push(x.fixoId+'|'+x.data);
      else conflitos.push(x.data+' '+f.hora+' '+nomeDe(f));
    });
    r.eventos.forEach(e=>{
      if(DB.agenda.eventos.some(x=>x.id===e.id))return;
      if(cabe(r,e,e.data))voltam.push({reg:r.id,id:e.id,data:e.data,hora:e.hora,nome:nomeDe(e)});
      else conflitos.push(e.data+' '+e.hora+' '+nomeDe(e));
    });
  });
  return {regs:regs.map(r=>({id:r.id,ini:r.ini,fim:r.fim})),voltam,excVoltam,conflitos,nExc:excVoltam.length,nBlocos};
}
function aplicarDesfazerPeriodo(plano){
  const ids=new Set(plano.regs.map(r=>r.id)),voltam=new Set(plano.voltam.map(v=>v.id)),exc=new Set(plano.excVoltam||[]);
  (DB.foras||[]).filter(r=>ids.has(r.id)).forEach(r=>{
    const blocos=new Set(r.blocos);
    DB.agenda.eventos=DB.agenda.eventos.filter(e=>!blocos.has(e.id));
    r.excecoes.forEach(x=>{if(exc.has(x.fixoId+'|'+x.data))DB.agenda.excecoes=DB.agenda.excecoes.filter(y=>!(y.fixoId===x.fixoId&&y.data===x.data));});
    r.eventos.forEach(e=>{if(voltam.has(e.id)&&!DB.agenda.eventos.some(x=>x.id===e.id))DB.agenda.eventos.push(e);});
    Object.keys(r.horario||{}).forEach(dk=>{
      DB.horarioData=DB.horarioData||{};
      if(r.horario[dk])DB.horarioData[dk]=r.horario[dk];else delete DB.horarioData[dk];
    });
  });
  DB.foras=(DB.foras||[]).filter(r=>!ids.has(r.id));
}
/* Mensagem para o aluno (ou para o responsável, no plano família). Sem valor e
   sem desconto. Locação e jogo do torneio só entram quando a quadra fechou. */
function msgCancelPeriodo(a,itens,ini,fim){
  const dest=responsavelFamilia(a)||a,prim=n=>String(n||'').trim().split(/\s+/)[0]||'';
  const br=dk=>dk.split('-').reverse().slice(0,2).join('/');
  const DS=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
  const de=dest.id!==a.id?' de '+prim(a.nome):'',e=l=>l.length>2?l.slice(0,-1).join(', ')+' e '+l[l.length-1]:l.join(' e ');
  const quais=l=>e(l.map(x=>DS[new Date(x.data+'T12:00:00').getDay()]+' '+br(x.data)+' às '+x.hora));
  const aulas=itens.filter(x=>!['locacao','torneio'].includes(x.tipo)),locs=itens.filter(x=>x.tipo==='locacao'),tor=itens.filter(x=>x.tipo==='torneio');
  const ola='Olá, '+prim(dest.nome)+'! Aqui é o João, da Academia JV Tênis. ',fimMsg='Qualquer dúvida, me chama aqui. 🎾';
  const credito=aulas.length?'Você não perde '+(aulas.length>1?'essas aulas':'essa aula')+': o crédito continua com você. ':'';
  if(!locs.length&&!tor.length){
    const varias=aulas.length>1;
    return ola+(ini===fim?'No dia '+br(ini)+' não vou poder dar aula':'De '+br(ini)+' a '+br(fim)+' vou estar fora')
      +', então '+(varias?'as aulas':'a aula')+de+' de '+quais(aulas)+(varias?' estão canceladas':' está cancelada')+'. '+credito+fimMsg;
  }
  const partes=[];
  if(aulas.length)partes.push((aulas.length>1?'as aulas':'a aula')+de+' de '+quais(aulas));
  if(locs.length)partes.push((locs.length>1?'as locações':'a locação')+de+' de '+quais(locs));
  if(tor.length)partes.push((tor.length>1?'os jogos do torneio':'o jogo do torneio')+de+' de '+quais(tor));
  return ola+(ini===fim?'No dia '+br(ini):'De '+br(ini)+' a '+br(fim))+' a quadra vai estar fechada, então precisei cancelar '+e(partes)+'. '+credito+fimMsg;
}
function avisarCancelPeriodo(alunoId,itens,ini,fim){
  const a=DB.alunos.find(x=>x.id===alunoId);if(!a)return false;
  const dest=responsavelFamilia(a)||a,fone=foneWhats(dest.tel);
  if(!fone){toast(dest.nome+' não tem WhatsApp no cadastro');return false;}
  window.open('https://wa.me/'+fone+'?text='+encodeURIComponent(msgCancelPeriodo(a,itens,ini,fim)),'_blank');
  return true;
}
/* ===== Quem dá cada aula =====
   Sem professor marcado, a aula é minha — como sempre foi. Com professor, ela
   continua na MINHA agenda e ocupando a quadra (a quadra é uma só), e passa a
   aparecer também no app dele, em jvtenis/agenda_prof/<uid>. Quem manda nela
   sou eu: no app dele ela é só leitura, senão eu marcaria a aula e ele
   apagaria sem eu saber. */
function profDaEntrada(e){return (e&&e.profId)?String(e.profId):'';}
/* O professor de um pedido vindo do app do aluno: o que ele escolheu na hora
   e, se nao escolheu, o do cadastro dele. So vale professor que ainda existe —
   professor removido nao pode deixar aula pendurada num uid que sumiu. */
function profPedido(p,a){
  const alvo=(p&&p.profId)?String(p.profId):profDoAluno(a);
  if(!alvo)return '';
  return profs().some(x=>x.id===alvo)?alvo:'';
}
function pintarSelProf(valor){
  const wrap=document.getElementById('s-prof-wrap');
  const sel=document.getElementById('s-prof');
  if(!sel||!wrap)return;
  const lista=profs();
  wrap.style.display=(ehDono()&&lista.length)?'':'none';
  sel.innerHTML='<option value="">Eu</option>'
    +lista.map(p=>'<option value="'+p.id+'">'+esc(p.nome)+'</option>').join('');
  sel.value=valor||'';
}
function profSelecionado(){
  const sel=document.getElementById('s-prof');
  if(!sel||!ehDono())return '';
  return sel.value||'';
}
function openSlot(hora){
  slotCtx={hora,date:new Date(agDate)};
  document.getElementById('slot-title').textContent=DIAS[slotCtx.date.getDay()]+' '+slotCtx.date.getDate()+'/'+(slotCtx.date.getMonth()+1)+' · '+hora;
  document.getElementById('s-titulo').value='';
  const sel=document.getElementById('s-aluno');
  /* Ativos primeiro; inativos no fim, marcados: com dois cadastros do mesmo
     nome, escolher o antigo fazia a aula sumir do app do aluno. */
  const ordem=DB.alunos.slice().sort((a,b)=>(ativoNaAgenda(a)?0:1)-(ativoNaAgenda(b)?0:1)||a.nome.localeCompare(b.nome));
  const repetido=n=>DB.alunos.filter(x=>normNome(x.nome)===normNome(n)).length>1;
  sel.innerHTML='<option value="">— sem vínculo —</option>'+ordem.map(a=>`<option value="${esc(a.id)}">${esc(a.nome)}${ativoNaAgenda(a)?'':' · inativo'}${repetido(a.nome)?' · cód. '+esc(a.codigo||'—'):''}${temAppAprovado(a)===true?' · 📱 app':''} (${fmtCred(saldo(a,'creditos'))} créd.${saldo(a,'locCred')?' · '+fmtCred(saldo(a,'locCred'))+'h locação':''})</option>`).join('');
  sel.value='';
  renderSlotEvs();
  pintarSelProf('');
  document.getElementById('ov-slot').classList.add('on');
  resetSlotForm();
}
/* Volta o formulário ao modo "adicionar" — some com qualquer edição em curso. */
function resetSlotForm(){
  if(slotCtx)slotCtx.editing=null;
  const ft=document.getElementById('s-form-title');if(ft)ft.textContent='Adicionar neste horário';
  const sb=document.getElementById('s-save-btn');if(sb)sb.textContent='Adicionar';
  const sr=document.getElementById('s-rec');if(sr){sr.disabled=false;sr.value='fixo';}
  const ti=document.getElementById('s-titulo');if(ti)ti.value='';
  const al=document.getElementById('s-aluno');if(al)al.value='';
  const tp=document.getElementById('s-tipo');if(tp){tp.value=slotCtx&&slotCtx.date.getDay()===0?'locacao':'aula';
    Array.from(tp.options).forEach(o=>{o.disabled=!!(slotCtx&&!atividadePermitidaNoDia(slotCtx.date,o.value));});}
  const gn=document.getElementById('s-grupo-n');if(gn)gn.value='2';
  const rp=document.getElementById('s-repo');if(rp)rp.checked=false;
  const fo=document.getElementById('s-fora');if(fo)fo.checked=false;
  pintarSelProf('');
  try{sincronizarFora((document.getElementById('s-tipo')||{}).value);}catch(e){}
  toggleGrupoWrap();
}
function closeSlot(){resetSlotForm();closeModal('ov-slot');}
function slotPickAluno(){
  const id=document.getElementById('s-aluno').value;
  if(!id)return;
  const a=DB.alunos.find(x=>x.id===id);
  document.getElementById('s-titulo').value=a.nome;
  /* O tipo vem do aluno, mas locação e torneio já escolhidos ficam: antes
     escolher o aluno voltava para "aula", e o horário "só locação" recusava
     ("não dá para agendar aula") ou, em horário de aula, a locação era gravada
     como aula e o ✓ descontava do pacote em vez das horas de locação. Cliente
     cadastrado como Locação/Torneio e horário "só locação" já vêm certos. */
  const selTipo=document.getElementById('s-tipo'),atual=selTipo.value,perfil=perfilDe(a);
  const modo=slotCtx&&slotCtx.date?slotModo(slotCtx.date,slotCtx.hora):'aula';
  selTipo.value=(atual==='locacao'||atual==='torneio')?atual
    :(perfil==='locacao'||perfil==='torneio')?perfil
    :modo==='loc'?'locacao'
    :(a.tipo==='Personal')?'personal':((['Grupo','Dupla','Trio','Quarteto'].indexOf(a.tipo)>=0)?'grupo':'aula');
  const nmap={Dupla:'2',Trio:'3',Quarteto:'4'};
  if(nmap[a.tipo])document.getElementById('s-grupo-n').value=nmap[a.tipo];
  /* Se o aluno já tem professor no cadastro, ele vem escolhido: é o caso
     normal, e digitar de novo a cada aula é como se erra. */
  pintarSelProf(profDoAluno(a));
  toggleGrupoWrap();
}
function toggleGrupoWrap(){
  const w=document.getElementById('s-grupo-wrap');if(!w)return;
  const t=document.getElementById('s-tipo').value;
  const isG=t==='grupo';
  w.style.display=isG?'block':'none';
  if(isG)atualizaGrupoPreco();
  const rw=document.getElementById('s-repo-wrap');
  if(rw)rw.style.display=!creditosUnicos()&&(t==='aula'||t==='grupo'||t==='personal')?'block':'none';
  sincronizarFora(t);
}
/* Ao escolher Personal, a caixinha já vem marcada — é o caso comum. Continua
   desmarcável, para o personal que acontece na quadra. */
function sincronizarFora(t){
  const fo=document.getElementById('s-fora');if(!fo)return;
  const hint=document.getElementById('s-fora-hint');
  const editando=!!(slotCtx&&slotCtx.editing);
  const alunoId=(document.getElementById('s-aluno')||{}).value||'';
  const porCadastro=ehAlunoPersonal(alunoId);
  const ehPersonal=(t==='personal')||porCadastro;
  if(!editando)fo.checked=ehPersonal;
  if(hint)hint.textContent=ehPersonal
    ? (porCadastro
        ? 'Este aluno está cadastrado como Personal, então o atendimento é em outro lugar e a quadra fica livre para o professor. Desmarque se este for na quadra.'
        : 'Personal já vem marcado: seus atendimentos são em outro lugar, então a quadra fica livre para o professor. Desmarque se este for na quadra.')
    : 'O horário segue ocupado para você, mas a quadra fica livre: o professor pode usar.';
}
function atualizaGrupoPreco(){
  const el=document.getElementById('s-grupo-preco');if(!el)return;
  const nv=Number(document.getElementById('s-grupo-n').value)||2;
  const size=nv===4?'Quarteto':(nv===3?'Trio':'Dupla');
  const pa=grupoPrecoAula(size);
  el.innerHTML='<b>R$ '+pa+'</b> por pessoa/aula · com '+nv+' pessoas = total <b>R$ '+(pa*nv)+'</b> por aula. &nbsp;No Flex 8: R$ '+(pa*8)+' cada · R$ '+(pa*nv*8)+' no total.';
}
function grupoLabel(n){n=Number(n)||2;return n===4?'Quarteto (4)':(n===3?'Trio (3)':'Dupla (2)');}
function grupoTag(n){n=Number(n)||2;return n===4?'quarteto':(n===3?'trio':'dupla');}
function setPessoas(id,origem,nv){
  const rec=(origem==='fixo'?DB.agenda.fixos:DB.agenda.eventos).find(x=>x.id===id);
  if(!rec)return;
  const limite=Number(nv)||2;
  if(![2,3,4].includes(limite))return;
  const pedido={data:dKey(slotCtx.date),hora:rec.hora,rec:origem==='fixo'?'fixo':'pontual'};
  const excede=datasConferenciaReserva(pedido).some(data=>{
    if(origem==='fixo'&&(!fixoValeEm(rec,data)||DB.agenda.excecoes.some(e=>e.fixoId===rec.id&&e.data===data)))return false;
    return entriesFor(new Date(data+'T12:00:00'),rec.hora).filter(e=>e.tipo==='grupo').length>limite;
  });
  if(excede){toast('Já há mais alunos que esse limite. Confira os participantes antes de reduzir a turma.');renderSlotEvs();return;}
  rec.pessoas=limite;
  logAct('Grupo: '+rec.titulo+' = '+grupoLabel(rec.pessoas));
  persist();renderSlotEvs();renderAgenda();toast(grupoLabel(rec.pessoas)+' ✓');
}
/* Turma do horário: na aula em grupo cada aluno é uma marcação com o mesmo
   título ("Dupla · Ana / Juliana"). A lista diz quem está nesta turma. */
function turmaDoHorario(evs){
  const nomes=[];
  evs.filter(e=>e.tipo==='grupo'&&e.alunoId).forEach(e=>{
    const a=DB.alunos.find(x=>x.id===e.alunoId);
    if(a&&nomes.indexOf(a.nome)<0)nomes.push(a.nome);
  });
  if(!nomes.length)return '';
  return `<div class="slot-turma"><b>👥 Aula em grupo · ${nomes.length===1?'1 aluno':nomes.length+' alunos'}</b><ul>${nomes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul></div>`;
}
function nomeNaLista(e){
  const a=e.tipo==='grupo'&&e.alunoId&&DB.alunos.find(x=>x.id===e.alunoId);
  return a?esc(a.nome):e.titulo;
}
function renderSlotEvs(){
  const evs=entriesFor(slotCtx.date,slotCtx.hora);
  const el=document.getElementById('slot-evs');
  el.innerHTML=turmaDoHorario(evs)+esperaNoSlotHtml()+(evs.length?evs.map(e=>{
  /* Aula que a academia marcou no nome dele: ele vê, não mexe. Mostrar botões
     que vão falhar (ou, pior, que apagariam só na tela dele) é pior que não
     mostrar botão nenhum. */
  if(e.doDono)return `
  <div class="mov"><div class="mov-l"><b>👑 ${esc(e.titulo)}</b><span>${esc(e.tipo)}${e.tipo==='grupo'?(' · '+grupoLabel(e.pessoas)):''} · ${e.origem==='dono'?'marcada pela academia':''}</span></div>
    <div style="font-size:11px;color:var(--muted);font-weight:700;text-align:right;max-width:150px">quem marcou foi a academia — fale com o João para mudar</div></div>`;
  return `
  <div class="mov"><div class="mov-l"><b>${nomeNaLista(e)}${e.alunoId?' 🔗':''}</b><span>${e.tipo==='grupo'&&nomeNaLista(e)!==e.titulo?'aula em grupo · '+grupoLabel(e.pessoas):e.tipo+(e.tipo==='grupo'?(' · '+grupoLabel(e.pessoas)):'')} · ${e.origem==='fixo'?'toda semana':'só nesta data'}</span>${e.tipo==='grupo'?'':(noAppDoAluno(e)?'<span class="na-app">'+esc(noAppDoAluno(e))+'</span>':'')}</div>
    <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">
      ${e.tipo==='grupo'?`<select onchange="setPessoas('${e.id}','${e.origem}',this.value)" style="padding:6px 8px;font-size:11px;border-radius:8px;border:1px solid var(--border);background:#fff;color:var(--text);font-weight:700">
        <option value="2"${(e.pessoas||2)==2?' selected':''}>👥 Dupla</option>
        <option value="3"${(e.pessoas||2)==3?' selected':''}>👥 Trio</option>
        <option value="4"${(e.pessoas||2)==4?' selected':''}>👥 Quarteto</option>
      </select>`:''}
      ${e.alunoId?`<button class="btn btn-ghost" onclick="editarDuracaoAula('${argJs(e.id)}')">${Math.round(creditoDaEntrada(e,slotCtx.date)*60)} min</button>`:''}
      <button class="btn btn-ghost" style="padding:6px 9px;font-size:11px" onclick="editarEntrada('${e.id}','${e.origem}')">✏️ Editar</button>
      ${e.origem==='fixo'?`<button class="btn btn-ghost" style="padding:6px 9px;font-size:11px" onclick="cancelarDia('${e.id}')">Só hoje ✕</button>
      <button class="btn btn-ghost" style="padding:6px 9px;font-size:11px;color:var(--bad)" onclick="removerFixo('${e.id}')">Da grade ✕</button>`
      :`<button class="btn btn-ghost" style="padding:6px 9px;font-size:11px;color:var(--bad)" onclick="removerEvento('${e.id}')">Remover ✕</button>`}
    </div></div>`;}).join('')
  :'<div class="empty" style="padding:14px">Horário livre.</div>');
}
function saveSlot(){
  const t=document.getElementById('s-titulo').value.trim();
  if(!t){toast('Informe o nome/descrição');return;}
  const tipo=document.getElementById('s-tipo').value;
  if(!atividadePermitidaNoDia(slotCtx.date,tipo)){toast('Domingo é reservado apenas para locações.');return;}
  let alunoId=document.getElementById('s-aluno').value||null;
  /* Nome digitado sem escolher o aluno: se parece um aluno ativo só, pergunta
     se liga (sem vínculo, o app dele mostra "Reserva" de outra pessoa). E
     cadastro inativo escolhido com um ativo de mesmo nome: pergunta também. */
  if(TIPOS_DO_ALUNO.includes(tipo)){
    if(!alunoId){
      const cands=DB.alunos.filter(a=>ativoNaAgenda(a)&&nomeBateCom(t,a));
      if(cands.length===1&&String(codigoDaEntrada({titulo:t})||'')!==String(cands[0].codigo||'')
        &&confirm('"'+t+'" parece ser '+cands[0].nome+'.\n\nLigar este horário ao cadastro dele? Assim aparece como aula dele no app do aluno.\n\nOK = ligar · Cancelar = deixar sem vínculo'))alunoId=cands[0].id;
    }else{
      const esc0=DB.alunos.find(a=>a.id===alunoId),ativo=esc0&&!ativoNaAgenda(esc0)&&DB.alunos.find(a=>a.id!==alunoId&&ativoNaAgenda(a)&&normNome(a.nome)===normNome(esc0.nome));
      if(ativo&&confirm(esc0.nome+' escolhido é um cadastro INATIVO, e existe um cadastro ativo com o mesmo nome.\n\nUsar o cadastro ativo? (OK = usar o ativo · Cancelar = manter o inativo)'))alunoId=ativo.id;
    }
  }
  const pessoas=(tipo==='grupo')?(Number((document.getElementById('s-grupo-n')||{}).value)||2):null;
  const anterior=slotCtx.editing?(slotCtx.editing.origem==='fixo'?DB.agenda.fixos:DB.agenda.eventos).find(e=>e.id===slotCtx.editing.id):null;
  const mudouTipo=!anterior||anterior.tipo!==tipo||tipo==='grupo'&&(Number(anterior.pessoas)||2)!==pessoas;
  if(mudouTipo&&['aula','grupo','personal','torneio','locacao'].includes(tipo)){
    const pedido={data:dKey(slotCtx.date),hora:slotCtx.hora,rec:anterior?(slotCtx.editing.origem==='fixo'?'fixo':'pontual'):document.getElementById('s-rec').value};
    const conflito=datasConferenciaReserva(pedido).some(data=>{
      if(anterior&&slotCtx.editing.origem==='fixo'&&(!fixoValeEm(anterior,data)||DB.agenda.excecoes.some(e=>e.fixoId===anterior.id&&e.data===data)))return false;
      const evs=entriesFor(new Date(data+'T12:00:00'),slotCtx.hora).filter(e=>!anterior||e.id!==anterior.id||e.origem!==slotCtx.editing.origem);
      return !podeAdicionarAoHorario(evs,tipo,pessoas,foraDaQuadraMarcado());
    });
    if(conflito){toast('Horário reservado. Só grupo com vaga, locação ou torneio da mesma atividade podem compartilhar.');return;}
  }

  if(slotCtx.editing){
    const {id,origem}=slotCtx.editing;
    const rec=(origem==='fixo'?DB.agenda.fixos:DB.agenda.eventos).find(x=>x.id===id);
    if(!rec){toast('Marcação não encontrada');resetSlotForm();renderSlotEvs();return;}
    const repoChk=document.getElementById('s-repo');
    const repo=(repoChk&&repoChk.checked&&(tipo==='aula'||tipo==='grupo'||tipo==='personal'))?1:0;
    rec.titulo=t;rec.tipo=tipo;rec.alunoId=alunoId;rec.repo=repo;
    rec.fora=foraDaQuadraMarcado()?1:0;
    const pf=profSelecionado();if(pf)rec.profId=pf;else delete rec.profId;
    if(tipo==='grupo')rec.pessoas=pessoas;else delete rec.pessoas;
    logAct('Editar marcação: '+t);
    resetSlotForm();
    persist();renderSlotEvs();renderAgenda();toast('Marcação atualizada ✓');
    return;
  }
  if((tipo==='aula'||tipo==='grupo'||tipo==='personal')){
    const modo=slotModo(slotCtx.date,slotCtx.hora);
    if(modo!=='aula'){
      toast(modo==='fechado'?('🔒 '+slotCtx.hora+' está fora do horário de aulas neste dia.')
           :('🔒 '+slotCtx.hora+' é só locação neste dia — não dá para agendar aula.'));return;
    }
  }
  /* Quadra ocupada é quadra ocupada, tanto faz de quem. Marcar por cima daria
     duas aulas no mesmo lugar e ninguém descobriria antes da hora. */
  const jaEh=ocupadoPorOutro(slotCtx.date,slotCtx.hora);
  if(jaEh){
    toast('🚫 '+slotCtx.hora+' é de '+jaEh.nome+' ('+rotuloTipoOutro(jaEh.tipo)+'). Combine a troca antes de marcar.');
    return;
  }
  /* O professor usa a quadra nas horas que a academia liberou para ele. */
  if(!ehDono()){
    const lib=horaLiberadaProf(slotCtx.date,slotCtx.hora);
    if(lib==='nao'){
      toast('🔒 '+slotCtx.hora+' não está liberado para você neste dia. Fale com o João para liberar.');
      return;
    }
    if(lib==='sem-lista')toast('⚠️ Ainda não recebi seus horários liberados. Abra o app com internet uma vez.');
  }
  const repoChk=document.getElementById('s-repo');
  const repo=(repoChk&&repoChk.checked&&(tipo==='aula'||tipo==='grupo'||tipo==='personal'))?1:0;
  if(document.getElementById('s-rec').value==='fixo'){
    const desde=dKey(slotCtx.date);
    const novoF={id:'f'+Date.now(),dia:slotCtx.date.getDay(),hora:slotCtx.hora,titulo:t,tipo,alunoId,pessoas,repo,desde};
    novoF.fora=foraDaQuadraMarcado()?1:0;
    const pfF=profSelecionado();if(pfF)novoF.profId=pfF;
    DB.agenda.fixos.push(novoF);
    toast(t+' fixado toda '+DIAS[slotCtx.date.getDay()]+' às '+slotCtx.hora+' a partir de '+desde.split('-').reverse().slice(0,2).join('/')+(repo?' · 🔁 reposição':''));
  }else{
    const novoE={id:'e'+Date.now(),data:dKey(slotCtx.date),hora:slotCtx.hora,titulo:t,tipo,alunoId,pessoas,repo};
    novoE.fora=foraDaQuadraMarcado()?1:0;
    const pfE=profSelecionado();if(pfE)novoE.profId=pfE;
    DB.agenda.eventos.push(novoE);
    toast(t+' marcado em '+slotCtx.date.getDate()+'/'+(slotCtx.date.getMonth()+1)+(repo?' · 🔁 reposição':''));
  }
  document.getElementById('s-titulo').value='';
  document.getElementById('s-aluno').value='';
  if(repoChk)repoChk.checked=false;
  logAct('Adicionar: '+t);
  persist();renderSlotEvs();renderAgenda();
}
/* Aula cancelada ou tirada da agenda depois do ✓ (05/11, pedido do João:
   crédito saindo a mais). O crédito tinha saído e ficava preso numa aula que
   não existe mais. Agora pergunta e devolve exatamente o que saiu
   (estornoPorRef), como a chuva já fazia. Aviso ("avisou") não descontou nada:
   só sai junto. */
/* "1 crédito", "2 reposições", "1 hora de locação" — para os avisos. */
function txtSaldos(dev){
  const nome={creditos:['crédito','créditos'],credGrupo:['crédito de grupo','créditos de grupo'],repos:['reposição','reposições'],locCred:['hora de locação','horas de locação']};
  return Object.keys(dev||{}).filter(cp=>dev[cp]).map(cp=>{const v=dev[cp],n=nome[cp]||[CAMPO_LABEL[cp],CAMPO_LABEL[cp]];
    return fmtCred(v)+' '+(Math.abs(v)<=1?n[0]:n[1]);}).join(', ');
}
function marcasDoHorario(alunoId,data,hora){
  const k=data+'|'+hora+'|'+alunoId;return (DB.presencas||[]).filter(p=>p.k===k);
}
function devolverMarcas(a,regs,motivo){
  const tot={};
  (regs||[]).forEach(reg=>{
    const i=(DB.presencas||[]).indexOf(reg);if(i<0)return;
    const dev=a?estornoPorRef(a,reg.k,reg):{};
    Object.keys(dev).forEach(cp=>{mover(a,cp,dev[cp],motivo,reg.k);tot[cp]=(tot[cp]||0)+dev[cp];});
    marcarRemovida('presencas',reg);DB.presencas.splice(i,1);
  });
  return txtSaldos(tot);
}
/* Pergunta antes de cancelar uma aula com ✓/falta. false = não cancelar. */
function confirmarDevolverMarcas(a,regs,quando){
  const pesa=(regs||[]).filter(p=>!ehAvisou(p));
  if(!a||!pesa.length)return true;
  return confirm('A aula de '+a.nome+' '+quando+' já está marcada ('+(pesa.some(ehFalta)?'falta':'✓ presença')+').\n\n'
    +'Tirar a aula devolve o que ela descontou.\n\nOK = tirar a aula e devolver · Cancelar = deixar a aula como está');
}
function cancelarDia(fixoId){
  const _f=DB.agenda.fixos.find(x=>x.id===fixoId);
  const dk=dKey(slotCtx.date),a=_f&&_f.alunoId&&DB.alunos.find(x=>x.id===_f.alunoId);
  const regs=a?marcasDoHorario(a.id,dk,_f.hora):[];
  if(!confirmarDevolverMarcas(a,regs,'de '+fmtDataCurta(dk)+' às '+(_f&&_f.hora)))return;
  DB.agenda.excecoes.push({fixoId,data:dk});
  const volta=regs.length?devolverMarcas(a,regs,'Aula cancelada — devolvido'):'';
  logAct('Cancelar aula (só nesta data): '+(_f?_f.titulo:''));
  persist();renderSlotEvs();renderAgenda();renderAlunos();toast('Cancelado só neste dia'+(volta?' · devolvido '+volta:''));
}
function removerFixo(id){
  const f=DB.agenda.fixos.find(x=>x.id===id);if(!f)return;
  const base=slotCtx&&slotCtx.date?new Date(slotCtx.date):new Date(agDate);
  const dkBase=dKey(base);
  const ontem=new Date(base.getFullYear(),base.getMonth(),base.getDate()-1);
  const dkOntem=dKey(ontem);
  const br=d=>d.split('-').reverse().slice(0,2).join('/');
  // se o fixo ainda não tinha começado, não há passado a preservar: apaga mesmo
  const nuncaValeu=f.desde&&f.desde>=dkBase;
  const msg=nuncaValeu
    ? 'Remover "'+f.titulo+'" da grade fixa de toda '+DIAS[f.dia]+'?'
    : 'Tirar "'+f.titulo+'" da grade fixa de toda '+DIAS[f.dia]+' a partir de '+br(dkBase)+'?\n\nOs dias anteriores continuam como estão, para a agenda antiga não mudar.';
  const a=f.alunoId&&DB.alunos.find(x=>x.id===f.alunoId);
  const regs=a?(DB.presencas||[]).filter(p=>p.alunoId===a.id&&p.data>=dkBase&&p.hora===f.hora&&fixoValeEm(f,p.data)
    &&/^\d{4}-\d{2}-\d{2}\|/.test(String(p.k||''))&&new Date(p.data+'T12:00:00').getDay()===f.dia):[];
  if(!confirmarDevolverMarcas(a,regs,'a partir de '+br(dkBase)))return;
  if(!confirm(msg))return;
  if(regs.length)devolverMarcas(a,regs,'Aula removida — devolvido');
  if(nuncaValeu){
    DB.agenda.fixos=DB.agenda.fixos.filter(x=>x.id!==id);
    DB.agenda.excecoes=DB.agenda.excecoes.filter(x=>x.fixoId!==id);
    logAct('Remover da grade: '+f.titulo);
    persist();renderSlotEvs();renderAgenda();toast('Removido da grade');
    return;
  }
  f.ate=dkOntem;                       // encerra a validade na véspera
  logAct('Encerrar na grade: '+f.titulo+' (até '+dkOntem+')');
  persist();renderSlotEvs();renderAgenda();
  toast('Fora da grade a partir de '+br(dkBase)+' · o histórico anterior foi mantido');
}
function removerEvento(id){
  const _e=DB.agenda.eventos.find(x=>x.id===id);
  const a=_e&&_e.alunoId&&DB.alunos.find(x=>x.id===_e.alunoId);
  const regs=a?marcasDoHorario(a.id,_e.data,_e.hora):[];
  if(!confirmarDevolverMarcas(a,regs,'de '+fmtDataCurta(_e&&_e.data)+' às '+(_e&&_e.hora)))return;
  DB.agenda.eventos=DB.agenda.eventos.filter(x=>x.id!==id);
  const volta=regs.length?devolverMarcas(a,regs,'Aula removida — devolvido'):'';
  logAct('Remover: '+(_e?_e.titulo:''));
  persist();renderSlotEvs();renderAgenda();renderAlunos();toast('Removido'+(volta?' · devolvido '+volta:''));
}
function editarEntrada(id,origem){
  if(origem==='compromisso'){toast('Compromisso pessoal — altere pela agenda pessoal');return;}
  const rec=(origem==='fixo'?DB.agenda.fixos:DB.agenda.eventos).find(x=>x.id===id);
  if(!rec){toast('Não encontrei este horário');return;}
  slotCtx.editing={id,origem};
  document.getElementById('s-aluno').value=rec.alunoId||'';   // atribuição direta não dispara slotPickAluno, então não sobrescreve os detalhes
  document.getElementById('s-titulo').value=rec.titulo||'';
  document.getElementById('s-tipo').value=rec.tipo||'aula';
  document.getElementById('s-grupo-n').value=String(rec.pessoas||2);
  const rp=document.getElementById('s-repo');if(rp)rp.checked=!!rec.repo;
  const fo=document.getElementById('s-fora');if(fo)fo.checked=foraDaQuadra(rec);
  pintarSelProf(profDaEntrada(rec));
  const sr=document.getElementById('s-rec');if(sr){sr.value=(origem==='fixo'?'fixo':'pontual');sr.disabled=true;} // recorrência não muda aqui: para isso use os botões da grade
  document.getElementById('s-form-title').textContent='✏️ Editar '+(origem==='fixo'?'(toda '+DIAS[rec.dia]+')':'(só nesta data)');
  document.getElementById('s-save-btn').textContent='Salvar alterações';
  toggleGrupoWrap();
  const ti=document.getElementById('s-titulo');ti.focus();ti.scrollIntoView({block:'center',behavior:'smooth'});
}

/* ===== Plano família: uma cobrança, aulas de cada pessoa ===== */
const FAM_PARENTESCOS=['Cônjuge','Filho(a)','Outro dependente'];
function dependentesFamilia(a){
  return a?(DB.alunos||[]).filter(x=>x.id!==a.id&&x.responsavelId===a.id):[];
}
function responsavelFamilia(a){
  if(!a||!a.responsavelId||a.responsavelId===a.id)return null;
  const r=(DB.alunos||[]).find(x=>x.id===a.responsavelId);
  return r&&!r.responsavelId?r:null;
}
function ehDependenteFamilia(a){return !!responsavelFamilia(a);}
function temFamilia(a){return ehDependenteFamilia(a)||dependentesFamilia(a).length>0;}
function pagadorFamilia(a){return responsavelFamilia(a)||a;}
function statusFinanceiro(a){return situacaoMensalidade(a,monthKey()).status;}
function dadosFamiliaAluno(a){
  const r=responsavelFamilia(a), deps=dependentesFamilia(a);
  if(r)return {papel:'dependente',responsavelNome:r.nome||'',parentesco:a.parentesco||'Outro dependente'};
  if(deps.length)return {papel:'responsavel',dependentes:deps.map(x=>({nome:x.nome||'',parentesco:x.parentesco||'Outro dependente'}))};
  return null;
}
function validarFamiliaAluno(id,responsavelId){
  if(!responsavelId)return '';
  if(id&&id===responsavelId)return 'O aluno não pode ser seu próprio responsável.';
  const r=(DB.alunos||[]).find(x=>x.id===responsavelId);
  if(!r)return 'Responsável não encontrado. Escolha outro cadastro.';
  if(r.responsavelId)return 'Escolha o pagador da família; um dependente não pode ser responsável.';
  if(id&&dependentesFamilia({id}).length)return 'Este aluno já tem dependentes. Transfira os dependentes antes de vinculá-lo a outro pagador.';
  if(!ehAtivoAluno(r))return 'Reative o responsável antes de vincular um dependente.';
  if(!(Number(r.mensalidade)>0))return 'Defina primeiro a mensalidade total da família no cadastro do responsável.';
  return '';
}
function preencherFamiliaModal(id){
  const sel=document.getElementById('a-responsavel');if(!sel)return;
  const a=id?(DB.alunos||[]).find(x=>x.id===id):null;
  const opts=(DB.alunos||[]).filter(x=>x.id!==id&&!x.responsavelId&&ehAtivoAluno(x)).sort((x,y)=>x.nome.localeCompare(y.nome));
  sel.innerHTML='<option value="">O próprio aluno paga</option>'+opts.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.nome)+'</option>').join('');
  if(a&&a.responsavelId&&!opts.some(x=>x.id===a.responsavelId))sel.innerHTML+='<option value="'+esc(a.responsavelId)+'">Responsável indisponível — escolha outro</option>';
  sel.value=a&&a.responsavelId||'';
  const par=document.getElementById('a-parentesco');if(par)par.value=a&&a.parentesco||'Outro dependente';
  const m=document.getElementById('a-mensalidade');if(m){m.readOnly=false;m.dataset.famIndividual=String(a?(a.familiaMensalidadeAnterior!=null?a.familiaMensalidadeAnterior:a.mensalidade):0);}
}
function pintarFamiliaModal(){
  const sel=document.getElementById('a-responsavel'),m=document.getElementById('a-mensalidade');if(!sel||!m)return;
  const id=(document.getElementById('a-id')||{}).value||'',a=(DB.alunos||[]).find(x=>x.id===id);
  const r=(DB.alunos||[]).find(x=>x.id===sel.value),dep=!!sel.value;
  const label=m.closest('.field').querySelector('label');
  if(dep){if(!m.readOnly&&Number(m.value)>0)m.dataset.famIndividual=m.value;m.value=0;m.readOnly=true;}
  else if(m.readOnly){m.readOnly=false;m.value=m.dataset.famIndividual||0;}
  if(label)label.textContent=dep?'Mensalidade incluída na família':(a&&dependentesFamilia(a).length?'Mensalidade total da família (R$)':'Mensalidade (R$)');
  const par=document.getElementById('a-parentesco-wrap');if(par)par.style.display=dep?'':'none';
  const note=document.getElementById('a-familia-nota');if(note)note.textContent=dep?
    'A cobrança fica somente em '+(r?r.nome:'um responsável válido')+'. Informe o valor total da família no cadastro dele. Créditos seguem o saldo configurado em cada ficha.':
    (a&&dependentesFamilia(a).length?'Este valor é a cobrança única da família. Alterar o número de aulas não recalcula a mensalidade familiar.':'Para esposa, filho ou outro dependente, escolha quem paga a família. Cada pessoa mantém suas aulas e seu acesso.');
  for(const key of ['a-status','a-venc','a-cardlink']){const el=document.getElementById(key);if(el)el.disabled=dep;}
  const exato=!!(a&&situacaoMensalidade(a,mesReal()).exato);
  const st=document.getElementById('a-status');if(st){st.disabled=true;if(exato)st.value=situacaoMensalidade(a,mesReal()).status;const opt=st.querySelector('[value="parcial"]');if(opt)opt.textContent=exato?'Parcial (valor registrado)':'Pagou 50% (registro antigo)';}
  const pn=document.getElementById('pm-cadastro-nota');if(pn)pn.textContent='Somente leitura. Para lançar um recebimento, use Registrar pagamento na ficha ou no Financeiro.';
  if(dep&&r){document.getElementById('a-status').value=statusFinanceiro(r);document.getElementById('a-venc').value=r.diaVenc||10;}
}
function novoDependenteFamilia(id){
  const r=DB.alunos.find(x=>x.id===id);if(!r||r.responsavelId)return;
  if(!(Number(r.mensalidade)>0)){toast('Defina a mensalidade total no cadastro do responsável antes de adicionar dependentes.');return;}
  openAlunoModal();
  const mais=document.getElementById('a-mais');if(mais)mais.open=true;   // o plano família fica em "Mais opções"
  document.getElementById('a-responsavel').value=id;pintarFamiliaModal();
}
function fichaFamilia(a){
  const r=responsavelFamilia(a),deps=dependentesFamilia(a);
  if(!r&&!deps.length)return '';
  const link=x=>'<button class="fic-b neutro" type="button" onclick="abrirFicha(\''+argJs(x.id)+'\')">'+esc(x.nome)+' ›</button>';
  if(r)return fxSecao('Plano família','<p class="fic-nota"><b>'+esc(a.parentesco||'Dependente')+'</b> · pagamento por <b>'+esc(r.nome)+'</b>. A mensalidade é cobrada uma vez no responsável. Suas aulas e reposições são individuais.</p>'+link(r));
  return fxSecao('Plano família','<p class="fic-nota">Você é o responsável pelo pagamento. Mensalidade total: <b>'+fmt(valorDoMes(a))+'</b> · '+deps.length+' dependente(s).</p><div class="fic-g2">'+deps.map(x=>'<div><small>'+esc(x.parentesco||'Dependente')+'</small>'+link(x)+'</div>').join('')+'</div>');
}
/* ================= ALUNOS ================= */
function openAlunoModal(id){
  _cadSessao++;_cadOrigem=id?JSON.stringify(DB.alunos.find(a=>a.id===id)||null):null;_cadModo=JSON.stringify(DB.pacoteUnico||null);
  const m=document.getElementById('ov-aluno');
  _cadMisto=false;_cadJuntar=null;
  document.getElementById('aluno-modal-title').textContent=id?'Editar aluno':'Novo aluno';
  preencherTiposAluno();   // inclui os pacotes personalizados no seletor
  preencherFamiliaModal(id);
  if(id){
    const a=DB.alunos.find(x=>x.id===id);
    ['nome','tel','tipo','plano','mensalidade','creditos','repos','status'].forEach(f=>{
      document.getElementById('a-'+f).value=['creditos','repos'].includes(f)?saldo(a,f):a[f];
    });
    document.getElementById('a-cardlink').value=a.cardLink||'';
    document.getElementById('a-valoraula').value=a.valorAula||(a.tipo==='Personal'?130:160);
    document.getElementById('a-loccred').value=saldo(a,'locCred');
    const pw=document.getElementById('a-prof-wrap'),ps=document.getElementById('a-prof');
    if(pw)pw.style.display=PRO_MULTI?'':'none';
    if(ps){ps.innerHTML='<option value="">—</option>'+profs().map(x=>'<option value="'+x.id+'">'+esc(x.nome)+'</option>').join('');ps.value=a.profId||'';}
    document.getElementById('a-credgrupo').value=saldo(a,'credGrupo');
    /* Pacote único: o cadastro mostra o saldo único nos créditos. */
    if(unificado(a)){document.getElementById('a-creditos').value=saldo(a,'creditos')+saldo(a,'credGrupo');document.getElementById('a-credgrupo').value=0;}
    document.getElementById('a-planogrupo').value=Number(a.planoGrupo)||0;
    document.getElementById('a-grupotipo').value=a.grupoTipo||'';
    document.getElementById('a-venc').value=a.diaVenc||10;
    document.getElementById('a-perfil').value=a.perfil||'';
    document.getElementById('a-id').value=id;
    applyAlunoTipoUI();
  }else{
    document.getElementById('a-id').value='';
    document.getElementById('a-nome').value='';document.getElementById('a-tel').value='';
    document.getElementById('a-tipo').value='Particular';document.getElementById('a-plano').value='4';
    document.getElementById('a-creditos').value=4;document.getElementById('a-repos').value=0;
    document.getElementById('a-planogrupo').value=0;document.getElementById('a-credgrupo').value=0;document.getElementById('a-grupotipo').value='';
    document.getElementById('a-status').value='pendente';
    document.getElementById('a-cardlink').value='';
    document.getElementById('a-valoraula').value=130;
    document.getElementById('a-loccred').value=0;
    document.getElementById('a-venc').value=10;
    document.getElementById('a-perfil').value='';
    applyAlunoTipoUI();
  }
  /* Abrir um cadastro não deve trocar um valor combinado pela tabela. */
  if(id){const a=DB.alunos.find(x=>x.id===id);if(a)document.getElementById('a-mensalidade').value=Number(a.mensalidade)||0;}
  pintarFamiliaModal();
  pintarPoliticaSaldoCad();
  /* Saldo e opções avançadas não desviam do cadastro principal. */
  const corr=document.getElementById('a-corrigir');if(corr)corr.open=false;
  const mais=document.getElementById('a-mais');if(mais)mais.open=false;
  ['a-creditos','a-credgrupo','a-repos','a-loccred'].forEach(x=>{const e=document.getElementById(x);if(e&&!e._cad){e._cad=1;e.addEventListener('input',pintarSaldosCad);}});
  pintarFormCad();
  const fiscalSessao=_cadSessao;document.getElementById('fisc-novo-admin').hidden=true;document.getElementById('a-fiscal-btn').hidden=true;
  if(fiscalAdmin())fiscalDisponivel().then(ok=>{if(fiscalSessao===_cadSessao){document.getElementById('fisc-novo-admin').hidden=!!id||!ok;document.getElementById('a-fiscal-btn').hidden=!id||!ok;}});
  ['cpf','endereco','cep','email','nascimento','pagador'].forEach(k=>document.getElementById('fna-'+k).value='');
  m.classList.add('on');
}
/* ===== Pacotes personalizados (ex.: Kids, Planilha Personal) ===== */
function tiposCustom(){return DB.tiposCustom||[];}
function tipoCustomObj(t){return tiposCustom().find(x=>x.nome===t)||null;}
function ehTipoCustom(t){return !!tipoCustomObj(t);}
function ehGrupoTipo(t){return ['Grupo','Dupla','Trio','Quarteto'].indexOf(t)>=0;}
function ehPersonalTipo(t){                       // conta como Personal p/ filtros e financeiro
  if(t==='Personal')return true;
  const c=tipoCustomObj(t);return !!(c&&c.cat==='personal');
}
/* perfil/categoria da pessoa na lista de alunos (tenis|personal|planilha|locacao|torneio) */
const PERFIL_LABELS={tenis:'🎾 Tênis',personal:'💪 Personal',planilha:'📋 Planilha',locacao:'🔑 Locação',torneio:'🏆 Torneio'};
function ehPlanilhaTipo(t){
  if(/planilha/i.test(String(t||'')))return true;
  const c=tipoCustomObj(t);return !!(c&&/planilha/i.test(String(c.nome||'')));
}
function perfilDe(a){
  if(a&&a.perfil&&PERFIL_LABELS[a.perfil])return a.perfil;   // marcado manualmente
  const t=a?a.tipo:'';
  if(ehPlanilhaTipo(t))return 'planilha';
  if(ehPersonalTipo(t))return 'personal';
  return 'tenis';
}
function catAgendaDe(t){                           // cor/categoria na agenda: personal|grupo|aula
  if(ehPersonalTipo(t))return 'personal';
  if(ehGrupoTipo(t))return 'grupo';
  return 'aula';
}
function preencherTiposAluno(sel){
  const el=document.getElementById('a-tipo');if(!el)return;
  let html='<option>Particular</option><option>Dupla</option><option>Trio</option><option>Quarteto</option><option value="Grupo">Grupo (antigo)</option><option>Personal</option>';
  tiposCustom().forEach(c=>{html+='<option value="'+c.nome+'">'+c.nome+'</option>';});
  el.innerHTML=html;
  if(sel)el.value=sel;
}
function novoPacote(){
  document.getElementById('pk-nome').value='';
  document.getElementById('pk-valor').value='';
  document.getElementById('pk-cat').value='tenis';
  const msg=document.getElementById('pk-msg');if(msg)msg.style.display='none';
  document.getElementById('ov-pacote').classList.add('on');
  setTimeout(()=>{const el=document.getElementById('pk-nome');if(el)el.focus();},60);
}
function salvarPacote(){
  const nome=(document.getElementById('pk-nome').value||'').trim();
  const msg=document.getElementById('pk-msg');
  const erro=(t)=>{if(msg){msg.textContent=t;msg.style.display='block';}};
  if(!nome){erro('Dê um nome ao pacote.');return;}
  if(['Particular','Personal','Dupla','Trio','Quarteto','Grupo'].indexOf(nome)>=0||ehTipoCustom(nome)){erro('Já existe um pacote com esse nome.');return;}
  const valor=Number(String(document.getElementById('pk-valor').value||'').replace(',','.'))||0;
  const cat=document.getElementById('pk-cat').value==='personal'?'personal':'tenis';
  DB.tiposCustom=DB.tiposCustom||[];
  DB.tiposCustom.push({nome:nome,valorAula:valor,cat:cat});
  persist();
  closeModal('ov-pacote');
  const ovA=document.getElementById('ov-aluno');
  if(ovA&&ovA.classList.contains('on')){preencherTiposAluno(nome);applyAlunoTipoUI();}   // seleciona no cadastro aberto
  toast('✓ Pacote "'+nome+'" criado ('+cat+' · '+fmt(valor)+'/aula)');
}
function gerenciarPacotes(){renderPacotesLista();document.getElementById('ov-pacotes-lista').classList.add('on');}
/* ===== Pacotes: como cada um funciona =====
   Antes a tela só listava os personalizados para criar/excluir. Agora cada
   pacote (os padrão e os criados) abre e explica: preço (da tabela que o app
   USA de verdade: PRECOS, grupoPreco, precos), créditos, virada, aula além do
   pacote e quantos alunos ativos usam. Só leitura: preço se muda em
   Financeiro → Valores avulsos; pacote personalizado se cria/exclui aqui. */
function tabelaPrecosHtml(t){
  const tb=PRECOS[t]||{};const ks=Object.keys(tb).map(Number).sort((a,b)=>a-b);
  return ks.length?'<div class="pk-tab">'+ks.map(k=>'<span><b>'+k+' aulas</b>'+fmt(tb[k])+'</span>').join('')+'</div>':'';
}
function pacotesPadrao(){
  const at=DB.alunos.filter(ehAtivoAluno),pr=DB.precos||{},n=(v,d)=>Number(v)>0?Number(v):d;
  const conta=f=>at.filter(f).length,unico=pacoteUnicoAtivo();
  const virada=creditosUnicos()?('Na virada do mês, o crédito que sobrou <b>continua como crédito</b>. Cada crédito vale '+CRED_VALIDADE+' meses (os mais antigos são usados primeiro).')
    :('Na virada do mês, o crédito que sobrou vira <b>reposição</b>, que vale '+REPOS_VALIDADE+' meses (as mais antigas saem primeiro).');
  const cancel=creditosUnicos()?('Desmarcou com '+LIMITE_CANCEL_H_GESTAO+' horas ou mais de antecedência: o crédito fica. Com menos de '+LIMITE_CANCEL_H_GESTAO+' horas ou falta: conta como aula dada. Chuva não desconta.')
    :('Desmarcou com '+LIMITE_CANCEL_H_GESTAO+' horas ou mais de antecedência: vira reposição. Com menos de '+LIMITE_CANCEL_H_GESTAO+' horas: conta como aula dada. Chuva não desconta.');
  const meia='Aula de 30 minutos desconta meio crédito.';
  return [
   {id:'part',ico:'🎾',nome:'Particular',res:'1 aluno por horário · '+fmt(160)+'/aula se o cadastro não disser outro valor',n:conta(a=>(a.tipo||'Particular')==='Particular'&&!ehMisto(a)&&perfilDe(a)==='tenis'),
    linhas:['Ocupa a quadra inteira: ninguém mais entra naquele horário.',
      'Mensalidade = nº de aulas do plano × valor da aula do cadastro (sem valor no cadastro: '+fmt(160)+'). Ex.: 4 aulas × '+fmt(160)+' = '+fmt(640)+'.',
      'Cada aula feita (✓) desconta 1 crédito particular. '+meia,
      'Aula além do pacote deixa o crédito negativo e é cobrada pelo valor da aula do próprio aluno.',virada,cancel]},
   {id:'grupo',ico:'👥',nome:'Dupla · Trio · Quarteto',res:'preço por pessoa, por aula · Dupla '+fmt(grupoPrecoAula('Dupla'))+' · Trio '+fmt(grupoPrecoAula('Trio'))+' · Quarteto '+fmt(grupoPrecoAula('Quarteto')),n:conta(a=>['Dupla','Trio','Quarteto'].includes(a.tipo)),
    linhas:['O horário aceita até 2, 3 ou 4 alunos, conforme o tipo.',
      'Mensalidade = nº de aulas no mês × valor da aula do tipo (por pessoa).',
      'Cada aula feita desconta 1 crédito de <b>grupo</b>'+(unico?' (com o pacote único ligado, sai do saldo único)':'')+'. '+meia,
      'Aula em família: no ✓ o app pergunta se marca também os outros da família que estão na mesma aula.',
      'Aula além do pacote é cobrada pelo valor da aula em grupo do tipo dele.',virada,cancel]},
   {id:'grupoant',ico:'👥',nome:'Grupo (antigo)',res:'tabela por número de aulas',n:conta(a=>a.tipo==='Grupo'),
    linhas:['Modelo antigo, mantido para quem já estava nele. Preço pela tabela:'+tabelaPrecosHtml('Grupo'),'Créditos, virada e cancelamento iguais aos de Dupla/Trio/Quarteto.']},
   {id:'personal',ico:'💪',nome:'Personal',res:fmt(130)+'/sessão se o cadastro não disser outro valor · avulsa '+fmt(n(pr.personal,130)),n:conta(a=>ehPersonalTipo(a.tipo)),
    linhas:['Mensalidade = nº de sessões do plano × valor da sessão do cadastro (sem valor no cadastro: '+fmt(130)+').','Cada sessão feita desconta 1 crédito. '+meia,virada,cancel]},
   {id:'misto',ico:'🔀',nome:'Misto (particular + grupo)',res:'dois planos e dois saldos',n:conta(ehMisto),
    linhas:['Para quem tem plano particular <b>e</b> plano de grupo ao mesmo tempo.',
      'A mensalidade soma as duas partes: aulas particulares × valor da aula + aulas de grupo × valor do grupo.',
      'Os saldos ficam separados: aula particular desconta do particular; aula em grupo, do grupo.'+(unico?' O pacote único não se aplica ao misto.':''),virada,cancel]},
   {id:'unico',ico:'🧮',nome:'Pacote único',res:unico?'ligado':'desligado',n:unico?conta(a=>!ehMisto(a)&&pacoteDoAluno(a)>0):0,
    linhas:['Para quem <b>não</b> é misto: crédito particular e de grupo viram um saldo só, então a aula sai do mesmo lugar em que o pacote entrou.',
      (unico?'Está <b>ligado</b>. Desliga em Mais → Segurança e dados → Pacote único (dá para voltar atrás).'
        :'Está <b>desligado</b>. Desde 07/11 cada aluno já tem um pacote só no cadastro; por isso a chave saiu da lista de ferramentas.')]},
   {id:'loc',ico:'🔑',nome:'Locação de quadra',res:fmt(n(pr.locacao,70))+'/hora',n:conta(a=>perfilDe(a)==='locacao'),
    linhas:['Na Caixa, informe a duração como horas:minutos. O valor inclui a primeira hora e os minutos adicionais proporcionais.',
      'Se a receita for virar saldo, vincule o locatário e marque Adicionar esta duração ao saldo de locação. Na Agenda, registre apenas o uso.',
      'Locação divide o horário só com outra locação, e não entra na taxa de ocupação das aulas.']},
   {id:'avulsa',ico:'🎟️',nome:'Aulas avulsas',res:'Particular '+fmt(n(pr.avulsaPart,170))+' · Grupo '+fmt(n(pr.avulsaGrupo,95)),n:null,
    linhas:['Aula fora de pacote: lança direto na Caixa pelos atalhos, sem mexer em crédito de ninguém.']}
  ];
}
let pkAberto='',pkTudo=false;
/* Abre um pacote por vez, mostrando só os 2 primeiros itens; o resto fica na
   setinha "ver mais" (pedido do João: menos texto aberto). */
function pkAlterna(id){pkAberto=pkAberto===id?'':id;pkTudo=false;renderPacotesLista();}
function pkVerTudo(){pkTudo=!pkTudo;renderPacotesLista();}
function renderPacotesLista(){
  const box=document.getElementById('pacotes-lista');if(!box)return;
  const item=(id,ico,nome,res,nAl,corpo,acoes)=>{const ab=pkAberto===id;
    return '<div class="pk-item'+(ab?' aberto':'')+'"><button type="button" class="pk-cab" aria-expanded="'+ab+'" onclick="pkAlterna(\''+argJs(id)+'\')"><span class="pk-ico">'+ico+'</span><span class="pk-t"><b>'+esc(nome)+'</b><small>'+res+'</small></span>'
      +(nAl===null?'':'<em>'+(nAl?nAl+' aluno'+(nAl>1?'s':''):'ninguém')+'</em>')+'<i>'+(ab?'−':'+')+'</i></button>'
      +(ab?'<div class="pk-corpo"><ul>'+corpo.slice(0,2).map(l=>'<li>'+l+'</li>').join('')+'</ul>'
        +(corpo.length>2?(pkTudo?'<ul>'+corpo.slice(2).map(l=>'<li>'+l+'</li>').join('')+'</ul>':'')
          +'<button type="button" class="enc-btn pk-mais" aria-expanded="'+pkTudo+'" onclick="pkVerTudo()">'+(pkTudo?'▴ ver menos':'▾ ver mais '+(corpo.length-2)+' detalhe'+(corpo.length>3?'s':''))+'</button>':'')
        +(acoes||'')+'</div>':'')+'</div>';};
  let h='<p class="pk-sec">Pacotes do app</p>';
  h+=pacotesPadrao().map(p=>item(p.id,p.ico,p.nome,p.res,p.n,p.linhas,p.id==='avulsa'||p.id==='loc'||p.id==='grupo'?'<button type="button" class="pk-ir" onclick="closeModal(\'ov-pacotes-lista\');irParaValores(\''+p.id+'\')">Mudar valores ›</button>':'')).join('');
  const cs=tiposCustom();
  h+='<p class="pk-sec">Pacotes personalizados</p>';
  if(!cs.length)h+='<div class="empty" style="padding:10px">Nenhum pacote personalizado ainda. Toque em <b>+ Novo pacote</b>.</div>';
  h+=cs.map(function(c){
    const usados=DB.alunos.filter(a=>a.tipo===c.nome),ativos=usados.filter(ehAtivoAluno),va=Number(c.valorAula)||0;
    const corpo=['Categoria: '+(c.cat==='personal'?'💪 Personal / planilha (conta como Personal nos filtros e no financeiro)':'🎾 Tênis')+'.',
      'Mensalidade = valor por aula × nº de aulas. Ex.: 4 aulas = '+fmt(va*4)+' · 8 aulas = '+fmt(va*8)+'.',
      'Cada aula feita desconta 1 crédito. Na virada a sobra vira reposição ('+REPOS_VALIDADE+' meses).',
      usados.length?'Usado por: '+usados.map(a=>esc(a.nome)+(ehAtivoAluno(a)?'':' (inativo)')).join(', ')+'.':'Nenhum aluno usa: pode excluir.'];
    return item('c:'+c.nome,c.cat==='personal'?'💪':'🎾',c.nome,fmt(va)+' / aula',ativos.length,corpo,
      '<button type="button" class="pk-ir pk-del" onclick="excluirPacote(\''+argJs(c.nome)+'\')">Excluir pacote</button>');
  }).join('');
  box.innerHTML=h;
}
function irParaValores(pacote){
  go('precos',document.getElementById('nav-fin'));
  const campo={avulsa:'pr-avpart',loc:'pr-loc',grupo:'pr-gdupla'}[pacote];
  if(!campo)return;
  requestAnimationFrame(()=>{
    if(document.body.dataset.pagina!=='precos')return;
    const el=document.getElementById(campo);
    if(el)rolarSemAnimacao(window.scrollY+el.getBoundingClientRect().top-window.innerHeight*0.42);
  });
}
function excluirPacote(nome){
  const usados=DB.alunos.filter(a=>a.tipo===nome).length;
  if(usados>0){toast('Não dá para excluir: '+usados+' aluno(s) usam "'+nome+'". Mude o tipo deles primeiro.');return;}
  if(!confirm('Excluir o pacote "'+nome+'"?'))return;
  DB.tiposCustom=tiposCustom().filter(c=>c.nome!==nome);persist();renderPacotesLista();toast('Pacote "'+nome+'" excluído.');
}
function applyAlunoTipoUI(){
  const t=document.getElementById('a-tipo').value;
  const isP=(t==='Personal');
  const custom=tipoCustomObj(t);
  const mostraVA=(t==='Personal'||t==='Particular'||!!custom);
  const w=document.getElementById('a-valoraula-wrap');if(w)w.style.display=mostraVA?'block':'none';
  const vaLbl=document.querySelector('#a-valoraula-wrap label');if(vaLbl)vaLbl.textContent=isP?'💪 Valor por treino — Personal (R$)':'🎾 Valor por aula (R$)';
  if(!document.getElementById('a-id').value){const va=document.getElementById('a-valoraula');if(va&&mostraVA)va.value=(isP?130:(custom?(custom.valorAula||160):160));}
  const lbl=document.getElementById('a-plano-lbl');if(lbl)lbl.textContent=(isP?'Pacote (treinos/mês)':'Plano (aulas/mês)')+' — 0 = sem pacote';
  pintarFormCad();
  sugerirMensalidade();
}
/* ===== Cadastro simples (07/11, pedido do João) =====
   O pacote é um só: tipo de aula (botões) + aulas por mês. O número fica no
   campo onde o saldo desse aluno já mora (plano → créditos; planoGrupo →
   grupo), então trocar Particular por Dupla não muda o saldo de lugar.
   "Também faz aula em grupo/particular" liga o misto: só aí aparecem as duas
   linhas e, no saldo, os dois números. Os campos salvos são os de sempre. */
let _cadMisto=false,_cadJuntar=null;
let _cadSalvando=false,_cadSessao=0,_cadOrigem=null,_cadModo='';
const CAD_ICONE={Particular:'🎾',Dupla:'👥',Trio:'👥',Quarteto:'👥',Grupo:'👥',Personal:'💪'};
function cadVal(id){return Number((document.getElementById(id)||{}).value)||0;}
function cadSet(id,v){const e=document.getElementById(id);if(e)e.value=v;}
function cadSoLocacao(){return (document.getElementById('a-perfil')||{}).value==='locacao'&&!cadVal('a-plano')&&!cadVal('a-planogrupo');}
function pintarTiposCad(){
  const box=document.getElementById('a-tipos'),sel=document.getElementById('a-tipo');if(!box||!sel)return;
  const loc=cadSoLocacao(),atual=sel.value;
  const tipos=[...sel.options].map(o=>o.value).filter(v=>v!=='Grupo'||v===atual);
  const modo=document.getElementById('a-modalidade-wrap');
  const simples=creditosUnicos(),grupo=ehGrupoTipo(atual)||(cadVal('a-planogrupo')>0&&!cadVal('a-plano'));
  if(modo)modo.hidden=!simples||loc;
  if(simples){
    const btn=(tipo,label,on)=>'<button type="button" class="'+(on?'on':'')+'" aria-pressed="'+on+'"'+(on?'':' onclick="escolherTipoCad(\''+argJs(tipo)+'\')"')+'>'+label+'</button>';
    const partAtual=!grupo&&atual?atual:'Particular',grupoAtual=ehGrupoTipo(atual)?atual:'Dupla';
    box.innerHTML=btn(partAtual,'Crédito particular',!loc&&!grupo)+btn(grupoAtual,'Crédito em grupo',!loc&&grupo)+btn('','Locação',loc);
    const detalhe=document.getElementById('a-modalidade'),rotulo=document.getElementById('a-modalidade-lbl');
    detalhe.replaceChildren(...tipos.filter(t=>ehGrupoTipo(t)===grupo).map(t=>new Option(t==='Grupo'?'Grupo (antigo)':t,t)));
    detalhe.value=grupo?grupoAtual:partAtual;
    rotulo.textContent=grupo?'Formato do grupo':'Modalidade particular';
    return;
  }

  box.innerHTML=tipos.map(t=>{const on=!loc&&t===atual;
    return '<button type="button" class="'+(on?'on':'')+'" aria-pressed="'+on+'" onclick="escolherTipoCad(\''+argJs(t)+'\')">'+(CAD_ICONE[t]||'📦')+' '+esc(t==='Grupo'?'Grupo (antigo)':t)+'</button>';}).join('')
    +'<button type="button" class="'+(loc?'on':'')+'" aria-pressed="'+loc+'" onclick="escolherTipoCad(\'\')">🔑 Só locação</button>';
}
function escolherTipoCad(t){
  const perfil=document.getElementById('a-perfil'),sel=document.getElementById('a-tipo');
  if(!t){                                   // só aluga a quadra: sem pacote de aula
    if(perfil)perfil.value='locacao';cadSet('a-plano',0);cadSet('a-planogrupo',0);_cadMisto=false;
    applyAlunoTipoUI();return;
  }
  const eraLoc=cadSoLocacao();
  if(perfil&&perfil.value==='locacao')perfil.value='';
  sel.value=t;
  if(ehGrupoTipo(t)&&t!=='Grupo')cadSet('a-grupotipo',t);
  if(eraLoc)cadSet('a-plano',4);            // voltando de "só locação": começa com 4 aulas
  /* Sem misto, grupo que vira particular leva o número para "plano" (o saldo
     vai junto ao salvar, e o app pergunta antes). Particular que vira dupla
     fica em "plano": o saldo não muda de lugar. */
  if(!_cadMisto&&!ehGrupoTipo(t)&&cadVal('a-planogrupo')>0&&!cadVal('a-plano')){cadSet('a-plano',cadVal('a-planogrupo'));cadSet('a-planogrupo',0);}
  applyAlunoTipoUI();
}
function alternarMistoCad(){
  const sel=document.getElementById('a-tipo');
  if(_cadMisto){_cadMisto=false;cadSet('a-planogrupo',0);applyAlunoTipoUI();return;}
  _cadMisto=true;
  if(ehGrupoTipo(sel.value)){               // era só grupo: o grupo vai para a linha de grupo e entra a particular
    const g=cadVal('a-planogrupo')||cadVal('a-plano');
    if(sel.value!=='Grupo')cadSet('a-grupotipo',sel.value);
    if(!(document.getElementById('a-grupotipo')||{}).value)cadSet('a-grupotipo','Dupla');
    cadSet('a-planogrupo',g);cadSet('a-plano',0);sel.value='Particular';
  }else if(!(document.getElementById('a-grupotipo')||{}).value)cadSet('a-grupotipo','Dupla');
  applyAlunoTipoUI();
}
function pintarFormCad(){
  const t=(document.getElementById('a-tipo')||{}).value||'',loc=cadSoLocacao();
  const pl=cadVal('a-plano'),pg=cadVal('a-planogrupo');
  if(pl>0&&pg>0)_cadMisto=true;
  const misto=_cadMisto&&!loc;
  const linhaGrupo=!misto&&!loc&&pg>0&&!pl;    // sem misto: aparece a linha onde o pacote mora
  const show=(id,v)=>{const e=document.getElementById(id);if(e)e.style.display=v?'':'none';};
  show('a-linha-part',!loc&&(misto||!linhaGrupo));
  show('a-grupo-wrap',!loc&&(misto||linhaGrupo));
  show('a-grupotipo-wrap',misto||(linhaGrupo&&!ehGrupoTipo(t)));
  const isP=t==='Personal';
  show('a-valoraula-wrap',!loc&&(isP||t==='Particular'||!!tipoCustomObj(t)));
  const lp=document.getElementById('a-plano-lbl');if(lp)lp.textContent=misto?'🎾 Aulas particulares por mês':(isP?'Treinos por mês':'Aulas por mês');
  const lg=document.getElementById('a-planogrupo-lbl');if(lg)lg.textContent=misto?'👥 Aulas em grupo por mês':'Aulas por mês';
  const bt=document.getElementById('a-misto-bt');
  if(bt){bt.style.display=loc?'none':'';
    bt.textContent=misto?'− Tirar a aula em grupo (fica um pacote só)':((ehGrupoTipo(t)||linhaGrupo)?'+ Também faz aula particular':'+ Também faz aula em grupo');}
  pintarTiposCad();pintarSaldosCad();
}
function pintarSaldosCad(){
  const box=document.getElementById('a-saldos');if(!box)return;
  const t=(document.getElementById('a-tipo')||{}).value||'',pl=cadVal('a-plano'),pg=cadVal('a-planogrupo');
  const misto=pl>0&&pg>0,campo=misto?null:campoDoPacote({tipo:t,plano:pl,planoGrupo:pg});
  const c=cadVal('a-creditos'),g=cadVal('a-credgrupo'),r=cadVal('a-repos'),l=cadVal('a-loccred');
  const um=(v,s,p)=>Math.abs(v)===1?s:p;
  const chip=(v,txt)=>'<span class="chip'+(v<0?' cad-neg':'')+'">'+fmtCred(v)+' '+txt+'</span>';
  const doTipo=ehGrupoTipo(t)&&t!=='Grupo'?' de '+t.toLowerCase():(t==='Personal'?' de personal':'');
  let h='';
  if(misto)h+=chip(c,um(c,'crédito particular','créditos particulares'))+chip(g,um(g,'crédito de grupo','créditos de grupo'));
  else if(campo){
    const v=campo==='credGrupo'?g:c,outro=campo==='credGrupo'?c:g;
    h+=chip(v,um(v,'crédito','créditos')+(doTipo||(campo==='credGrupo'?' de grupo':'')));
    const fp=saldoForaDoPacote({tipo:t,plano:pl,planoGrupo:pg,creditos:c,credGrupo:g});
    if(outro)h+=chip(outro,(campo==='credGrupo'?'particular(es)':'de grupo')+(outro<0&&!(fp&&fp.mesmoTipo)?' extra (aula de outro tipo)':' fora do pacote'));
  }
  if(r&&!creditosUnicos())h+=chip(r,um(r,'reposição','reposições'));
  if(l||cadSoLocacao())h+=chip(l,'h de locação');
  box.innerHTML=h||'<span class="hint">Sem saldo.</span>';
  /* Saldo fora do pacote (ex.: dupla antiga com −1 de grupo e 4 créditos):
     o João junta com um toque. Só muda os números aqui; grava ao salvar,
     no extrato, com versão salva antes. Nada é juntado sozinho. */
  const jb=document.getElementById('a-juntar');
  if(jb){
    const fp=misto?null:saldoForaDoPacote({tipo:t,plano:pl,planoGrupo:pg,creditos:c,credGrupo:g}),outro=fp?fp.v:0;
    if(fp&&fp.juntavel){
      const v=campo==='credGrupo'?g:c,fica=credExato(v+outro);
      jb.innerHTML='<button type="button" class="cad-juntar" onclick="juntarSaldoCad()">Juntar ao pacote: '+fmtCred(v)+(outro<0?' − '+fmtCred(-outro):' + '+fmtCred(outro))+' = '+fmtCred(fica)
        +'<small>'+(outro<0?'O '+fmtCred(outro)+' é aula deste pacote que saiu do saldo errado.':'Sobra de outro tipo de aula; junte só se for do mesmo pacote.')+' Grava ao salvar, fica no extrato.</small></button>';
    }else jb.innerHTML='';
  }
  const show=(id,v)=>{const e=document.getElementById(id);if(e)e.style.display=v?'':'none';};
  show('a-creditos-wrap',misto||campo==='creditos'||!!c);
  show('a-credgrupo-wrap',misto||campo==='credGrupo'||!!g);
  const lc=document.getElementById('a-creditos-lbl');if(lc)lc.textContent=campo==='creditos'&&ehGrupoTipo(t)?'Créditos em grupo':'Créditos particulares';
  const lg=document.querySelector('#a-credgrupo-wrap label');if(lg)lg.textContent='Créditos em grupo';
}
function abrirCorrecaoSaldoFicha(id){openAlunoModal(id);document.getElementById('a-corrigir').open=true;}
function abrirJuntarSaldo(id){
  openAlunoModal(id);
  const corr=document.getElementById('a-corrigir');if(corr)corr.open=true;
  const jb=document.querySelector('#a-juntar .cad-juntar');if(jb)try{jb.scrollIntoView({block:'center'});}catch(e){}
}
function juntarSaldoCad(){
  const t=(document.getElementById('a-tipo')||{}).value||'',pl=cadVal('a-plano'),pg=cadVal('a-planogrupo');
  const campo=campoDoPacote({tipo:t,plano:pl,planoGrupo:pg});if(!campo)return;
  const de=campo==='credGrupo'?'creditos':'credGrupo',idDe=de==='creditos'?'a-creditos':'a-credgrupo',idPara=campo==='creditos'?'a-creditos':'a-credgrupo';
  const qtd=cadVal(idDe);if(!qtd)return;
  cadSet(idPara,credExato(cadVal(idPara)+qtd));cadSet(idDe,0);
  _cadJuntar={de,para:campo};
  const corr=document.getElementById('a-corrigir');if(corr)corr.open=true;
  pintarSaldosCad();toast('Saldo juntado aqui. Confira e toque em Salvar aluno.');
}
function sugerirMensalidade(){
  const t=document.getElementById('a-tipo').value,p=Number(document.getElementById('a-plano').value)||0;
  const mEl=document.getElementById('a-mensalidade');
  const pg=Number((document.getElementById('a-planogrupo')||{}).value)||0;
  const gt=(document.getElementById('a-grupotipo')||{}).value||'';
  let base=0,detalhe=[];
  if(p>0){
    if(t==='Personal'||t==='Particular'||ehTipoCustom(t)){
      const v=Number(document.getElementById('a-valoraula').value)||(t==='Personal'?130:160);
      base=p*v; detalhe.push(p+' × '+fmt(v));
    }else{
      base=precoMensal(t,p); if(base>0)detalhe.push(p+' aula(s) de '+t);
    }
  }
  // parte em grupo do plano misto (preço por pessoa/aula)
  let extra=0;
  if(pg>0&&gt){const vg=grupoPrecoAula(gt);extra=pg*vg;detalhe.push(pg+' × '+fmt(vg)+' ('+gt+')');}
  const fid=(document.getElementById('a-id')||{}).value||'';
  const fa=DB.alunos.find(x=>x.id===fid),dep=(document.getElementById('a-responsavel')||{}).value;
  if(!dep&&!(fa&&dependentesFamilia(fa).length)){
    if(base+extra>0)mEl.value=base+extra;
    else if(p<=0&&pg<=0)mEl.value=0;
  }
  const cEl=document.getElementById('a-conta');
  if(cEl)cEl.textContent=detalhe.length?('Referência da tabela: '+detalhe.join('  +  ')+'  =  '+fmt(base+extra)):'';
  if(!document.getElementById('a-id').value){
    document.getElementById('a-creditos').value=p;
    const cg=document.getElementById('a-credgrupo');if(cg)cg.value=pg;
  }
  pintarAgendaModal();pintarFamiliaModal();
}
/* O que a agenda deste mês diz, ao lado do que está sendo digitado. O link
   "usar" preenche os campos de plano e deixa sugerirMensalidade() fazer a
   conta, em vez de escrever o valor por fora — um caminho só para o preço. */
function pintarAgendaModal(){
  const el=document.getElementById('a-agenda');if(!el)return;
  const id=document.getElementById('a-id').value;
  const a=id?DB.alunos.find(x=>x.id===id):null;
  if(!a){el.textContent='';return;}
  const g=agendaDoMes(a);
  if(g.total<=0){el.innerHTML='📅 Sem aula na agenda deste mês.';return;}
  const parts=[];
  if(g.part>0)parts.push(g.part+' aula(s)');
  if(g.grupo>0)parts.push(g.grupo+' em grupo');
  el.innerHTML='📅 Na agenda deste mês: <b>'+parts.join(' + ')+'</b> = <b>'+fmt(g.valor)+'</b> '
    +'<a href="javascript:void(0)" onclick="usarAgendaNoModal()" style="color:#9BE3B4;text-decoration:underline">usar</a>';
}
function usarAgendaNoModal(){
  const id=document.getElementById('a-id').value;
  const a=id?DB.alunos.find(x=>x.id===id):null;if(!a)return;
  const g=agendaDoMes(a);
  if(g.total<=0){toast('Sem aula na agenda deste mês');return;}
  if(a.tipo==='Dupla'||a.tipo==='Trio'||a.tipo==='Quarteto'||a.tipo==='Grupo'){
    document.getElementById('a-plano').value=g.grupo;
  }else{
    document.getElementById('a-plano').value=g.part;
    const pg=document.getElementById('a-planogrupo');
    if(pg&&(g.grupo>0||Number(pg.value)>0)){
      pg.value=g.grupo;
      const gt=document.getElementById('a-grupotipo');
      if(gt&&g.grupo>0&&!gt.value)gt.value=a.grupoTipo||'Dupla';
    }
  }
  sugerirMensalidade();
  toast('📅 Plano ajustado pela agenda do mês');
}
/* Trocar o pacote leva o saldo junto (07/11): o saldo mora no campo do
   pacote (campoDoPacote). Quando o campo muda — grupo que vira particular,
   dupla antiga que passa a ter aula particular também (misto) —, o saldo
   precisa ir junto, senão fica "0 de um lado e negativo do outro". Quando sai
   um dos pacotes do misto, a sobra dele pode ir para o pacote que fica.
   Só calcula; quem move é o saveAluno, depois de perguntar. Pacote único: nada. */
function nomeCampoSaldo(cp){return cp==='credGrupo'?'créditos de grupo':'créditos particulares';}
function mudancasSaldoPacote(a,data){
  if(!a||!saldoProprio(a)||pacoteUnicoAtivo())return [];
  const novo=Object.assign({},a,{tipo:data.tipo,plano:Number(data.plano)||0,planoGrupo:Number(data.planoGrupo)||0});
  const vm=ehMisto(a),nm=ehMisto(novo),out=[];
  const saldo=cp=>Number(a[cp])||0;
  if(!vm&&!nm){
    const de=campoDoPacote(a),para=campoDoPacote(novo);
    if(de&&para&&de!==para&&saldo(de))out.push({de,para,qtd:saldo(de)});
  }else if(!vm&&nm){
    const de=campoDoPacote(a),para=tipoDoPacote(a)==='grupo'?'credGrupo':'creditos';
    if(de&&de!==para&&saldo(de))out.push({de,para,qtd:saldo(de)});
  }else if(vm&&!nm){
    const para=campoDoPacote(novo),de=para==='credGrupo'?'creditos':'credGrupo';
    if(para&&saldo(de)>0)out.push({de,para,qtd:saldo(de),sobra:true});
  }
  return out;
}
/* Cópia confirmada ANTES de mudar pacote, saldos ou família. As confirmações
   só montam o pedido; fechar/editar o formulário ou mudar o banco invalida-o. */
function espacoCadastro(){return JSON.stringify([MODO,PROF_UID||'',window.AUTH_USER&&window.AUTH_USER.uid||'']);}
function assinaturaCadastro(){
  return JSON.stringify([...document.querySelectorAll('#ov-aluno input,#ov-aluno select,#ov-aluno textarea')]
    .map(e=>[e.id,e.value,e.type==='checkbox'?e.checked:null]).concat([_cadMisto,_cadJuntar]));
}
async function copiarAntesDoCadastro(contexto){
  const controles=[...document.querySelectorAll('#ov-aluno input,#ov-aluno select,#ov-aluno textarea,#ov-aluno [onclick="saveAluno()"]')];
  const estados=controles.map(e=>[e,e.disabled]);controles.forEach(e=>e.disabled=true);
  const botao=document.querySelector('#ov-aluno [onclick="saveAluno()"]'),rotulo=botao&&botao.textContent;
  if(botao)botao.textContent='Salvando…';
  contexto.liberar=()=>{estados.forEach(([e,desabilitado])=>{e.disabled=desabilitado;});if(botao)botao.textContent=rotulo;};
  let ok=false,timer;
  try{ok=await Promise.race([Promise.resolve().then(()=>guardarVersoes(contexto.antes)),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),8000);})]);}
  catch(e){}finally{clearTimeout(timer);}
  if(ok!==true){toast('Não consegui confirmar a cópia de segurança. Nada foi alterado. Confira o armazenamento e tente novamente.');return false;}
  if(contexto.sessao!==_cadSessao||!document.getElementById('ov-aluno').classList.contains('on')
     ||contexto.form!==assinaturaCadastro()){
    toast('O cadastro foi fechado ou mudou durante a cópia. Confira os campos e salve novamente.');return false;
  }
  /* _nuvemMuda fica true o resto do uso depois de UMA demora da nuvem na abertura
     (comPrazo): só barra se ela estourou DURANTE a cópia, senão um 4G lento na
     abertura travava todo cadastro com mensalidade/saldo (09/11). */
  if(contexto.espaco!==espacoCadastro()||_conflitoNuvem||(_nuvemMuda&&!contexto.nuvemMuda)||window._espacoTrocou){
    toast('A sessão ou a nuvem mudou durante a cópia. Confira os dados e reabra o cadastro.');return false;
  }
  if(DB!==contexto.banco||JSON.stringify(DB)!==contexto.antes){
    toast('Os dados mudaram durante a cópia. Reabra o cadastro antes de salvar.');return false;
  }
  return true;
}
async function saveAluno(){
  if(_cadSalvando)return false;
  _cadSalvando=true;const contexto={sessao:_cadSessao,banco:DB,antes:JSON.stringify(DB),form:assinaturaCadastro(),espaco:espacoCadastro(),nuvemMuda:!!_nuvemMuda,liberar:null};
  try{
  const id=document.getElementById('a-id').value;
  const nome=document.getElementById('a-nome').value.trim();
  if(!nome){toast('Informe o nome do aluno');return;}
  const data={
    nome,tel:document.getElementById('a-tel').value.replace(/\D/g,''),
    responsavelId:(document.getElementById('a-responsavel')||{}).value||'',
    parentesco:(document.getElementById('a-parentesco')||{}).value||'Outro dependente',
    tipo:document.getElementById('a-tipo').value,
    plano:Number(document.getElementById('a-plano').value),
    mensalidade:Number(document.getElementById('a-mensalidade').value)||0,
    creditos:Number(document.getElementById('a-creditos').value)||0,
    repos:Number(document.getElementById('a-repos').value)||0,
    reposModalidade:document.getElementById('a-repos-modalidade').value,
    reposValidade:document.getElementById('a-repos-validade').value,
    reposUltimaFalta:document.getElementById('a-repos-data').value,
    locCred:Number(document.getElementById('a-loccred').value)||0,
    profId:(document.getElementById('a-prof')||{}).value||'',
    credGrupo:Number(document.getElementById('a-credgrupo').value)||0,
    planoGrupo:Number(document.getElementById('a-planogrupo').value)||0,
    grupoTipo:document.getElementById('a-grupotipo').value||'',
    status:'pendente',
    diaVenc:Math.min(28,Math.max(1,Number(document.getElementById('a-venc').value)||10)),
    cardLink:document.getElementById('a-cardlink').value.trim(),
    perfil:document.getElementById('a-perfil').value,
    valorAula:Number(document.getElementById('a-valoraula').value)||(document.getElementById('a-tipo').value==='Personal'?130:160)
  };
  const erroFamilia=validarFamiliaAluno(id,data.responsavelId);
  if(erroFamilia){toast(erroFamilia);return;}
  const anterior=id?DB.alunos.find(x=>x.id===id):null;
  if(anterior)data.status=anterior.status||'pendente';
  // O campo MFit saiu da interface. Não apaga links existentes ao salvar.
  if(!anterior)data.mfitLink='';
  if(creditosUnicos()){
    // A ficha do novo modelo nunca altera saldo ou política de reposição antigos.
    data.repos=Number(anterior&&anterior.repos)||0;
    ['reposModalidade','reposValidade','reposUltimaFalta'].forEach(cp=>{
      if(anterior&&Object.prototype.hasOwnProperty.call(anterior,cp))data[cp]=anterior[cp];
      else if(anterior)delete data[cp];
    });
  }else if(data.reposUltimaFalta&&(!dataReposValida(data.reposUltimaFalta)||data.reposUltimaFalta>dKey(new Date()))){
    toast('Confira a data da última falta: ela não pode ser futura.');return;
  }
  if(anterior){
    if(!creditosUnicos()&&titularSaldo(anterior,'repos')!==anterior)['reposModalidade','reposValidade','reposUltimaFalta'].forEach(cp=>data[cp]=anterior[cp]||'');
    ['creditos','credGrupo','repos','locCred'].forEach(cp=>{if(titularSaldo(anterior,cp)!==anterior)data[cp]=Number(anterior[cp])||0;});
  }
  if(id&&(!anterior||JSON.stringify(anterior)!==_cadOrigem)||JSON.stringify(DB.pacoteUnico||null)!==_cadModo){
    toast('O cadastro mudou desde que foi aberto. Reabra para conferir os saldos antes de salvar.');return false;
  }
  if(data.responsavelId){
    data.mensalidade=0;
    data.parentesco=FAM_PARENTESCOS.includes(data.parentesco)?data.parentesco:'Outro dependente';
    if(anterior){data.status=anterior.status;data.diaVenc=anterior.diaVenc||10;}
  }else data.parentesco='';
  if(anterior&&dependentesFamilia(anterior).some(ehAtivoAluno)&&!(data.mensalidade>0)){
    toast('O responsável tem dependentes ativos. Informe a mensalidade total da família.');return;
  }
  // travas antes de gravar: número absurdo passava direto
  if(data.plano<0||data.planoGrupo<0){toast('Plano não pode ser negativo');return;}
  /* Pacote único (quem não é misto): crédito de grupo digitado soma ao saldo
     único, e o saldo de grupo fica zerado. */
  if(pacoteUnicoAtivo()&&!((Number(data.plano)||0)>0&&(Number(data.planoGrupo)||0)>0)){
    data.creditos=(Number(data.creditos)||0)+(Number(data.credGrupo)||0);data.credGrupo=0;
  }
  if(!data.responsavelId&&data.plano>0&&data.mensalidade<=0&&!confirm('Plano de '+data.plano+' aula(s) com mensalidade zerada.\n\nSalvar mesmo assim?'))return;
  const mudouFamilia=(anterior&&anterior.responsavelId||'')!==data.responsavelId;
  if(mudouFamilia){
    const r=DB.alunos.find(x=>x.id===data.responsavelId);
    const resumo=r?('Vincular '+nome+' como '+data.parentesco+' de '+r.nome+'?\n\nA mensalidade deste cadastro passa para R$ 0, incluída na cobrança única de '+fmtRs(r.mensalidade)+' em '+r.nome+'. O total do responsável não será somado automaticamente: confira se já cobre a família.'):
      ('Retirar '+nome+' do plano família?\n\nEle volta a ter cobrança individual de '+fmtRs(data.mensalidade)+'. Confira também o total da família no antigo responsável.');
    if(!confirm(resumo+'\n\nCréditos, reposições e histórico continuam em cada pessoa. Uma versão será salva antes da alteração.'))return;
  }
  if(id){
    const a=DB.alunos.find(x=>x.id===id);
    // os quatro saldos passam pelo extrato, com motivo "Correção manual" — antes
    // a alteração no cadastro sumia sem deixar rastro nenhum
    const saldos=['creditos','credGrupo','repos','locCred'];
    for(const c of saldos){
      const de=Number(a[c])||0, para=Number(data[c])||0, dif=para-de;
      if(!dif)continue;
      if(Math.abs(dif)>10&&!confirm('Mudança grande em '+CAMPO_LABEL[c]+' de '+a.nome+':\n\n'
        +fmtCred(de)+'  →  '+fmtCred(para)+'   ('+(dif>0?'+':'')+fmtCred(dif)+')\n\nConfirma?'))return;
    }
    /* saldo vai junto com o pacote: pergunta antes de mover */
    const mudSaldo=mudancasSaldoPacote(a,data);
    const levar=mudSaldo.filter(x=>!x.sobra),sobra=mudSaldo.filter(x=>x.sobra);
    if(levar.length&&!confirm('O pacote de '+a.nome+' mudou, e o saldo vai junto:\n\n'
      +levar.map(x=>'· '+fmtCred(x.qtd)+' '+nomeCampoSaldo(x.de)+' → '+nomeCampoSaldo(x.para)).join('\n')
      +'\n\nNenhuma aula some: o número é o mesmo, só muda de lugar. Fica registrado no extrato e dá para desfazer.\n\nOK = salvar levando o saldo · Cancelar = voltar ao cadastro'))return;
    const juntar=sobra.length&&confirm(sobra.map(x=>a.nome+' ainda tem '+fmtCred(x.qtd)+' '+nomeCampoSaldo(x.de)+' do pacote que saiu.').join('\n')
      +'\n\nOK = juntar ao pacote que fica · Cancelar = deixar separado');
    const mover_=levar.concat(juntar?sobra:[]);
    const junta=_cadJuntar&&saldos.some(c=>(c===_cadJuntar.de||c===_cadJuntar.para)&&(Number(data[c])||0)!==(Number(a[c])||0));
    const mudouSaldo=saldos.some(c=>(Number(data[c])||0)!==(Number(a[c])||0));
    const mudouPacote=['tipo','plano','planoGrupo','grupoTipo','mensalidade','diaVenc','valorAula','reposModalidade','reposValidade','reposUltimaFalta'].some(c=>String(a[c]||'')!==String(data[c]||''));
    if((mover_.length||junta||mudouSaldo||mudouPacote||mudouFamilia)&&!await copiarAntesDoCadastro(contexto))return false;
    if(mover_.length){
      mover_.forEach(x=>{
        // sem chave de aula: não é marcar/desmarcar (a conferência de devoluções não confunde)
        mover(a,x.de,-x.qtd,'Pacote trocado: saldo levado junto',undefined,true);
        mover(a,x.para,x.qtd,'Pacote trocado: saldo levado junto',undefined,true);
        data[x.de]=(Number(data[x.de])||0)-x.qtd;data[x.para]=(Number(data[x.para])||0)+x.qtd;
      });
    }
    if(mudouFamilia){data.familiaMensalidadeAnterior=data.responsavelId?(a.responsavelId?(a.familiaMensalidadeAnterior||0):(Number(a.mensalidade)||0)):null;logAct('Plano família: '+nome+' → '+(data.responsavelId?('dependente de '+(DB.alunos.find(x=>x.id===data.responsavelId)||{}).nome):'pagamento individual'));}
    const mudouMensalidade=Number(a.mensalidade)!==Number(data.mensalidade);
    const novo=Object.assign({},data);
    saldos.forEach(c=>delete novo[c]);      // esses vão pelo mover(), não por cima
    Object.assign(a,novo);
    if(mudouMensalidade)atualizarValorCombinadoAtual(a);
    saldos.forEach(c=>{
      const dif=(Number(data[c])||0)-(Number(a[c])||0);
      const mot=junta&&(c===_cadJuntar.de||c===_cadJuntar.para)?'Saldo de fora juntado ao pacote':'Correção manual no cadastro';
      if(dif)mover(a,c,dif,mot,undefined,c==='credGrupo');   // o cadastro manda no campo exato
    });
    atualizarSituacaoExata(a,mesReal());
    toast('Aluno atualizado');
  }
  else{
    let c;do{c=genCode();}while(DB.alunos.some(x=>x.codigo===c));
    if(data.responsavelId&&!await copiarAntesDoCadastro(contexto))return false;
    const novoId='a'+Date.now();
    const canalFiscal=fiscalAdmin()&&await fiscalDisponivel();
    if(canalFiscal){
      const f={nome:data.nome,tel:data.tel,ts:Date.now()};['cpf','endereco','cep','email','nascimento','pagador'].forEach(k=>f[k]=document.getElementById('fna-'+k).value.trim());
      ['cpf','cep'].forEach(k=>f[k]=f[k].replace(/\D/g,''));
      if(!fiscalValido(f)){toast('Preencha todos os dados fiscais do novo aluno.');return false;}
      if(cloudPending||_conflitoNuvem||_abriuSemConferir){toast('Confirme primeiro a sincronização.');return false;}
      try{await window.fbDB.ref(FISC_ROOT+'/'+novoId).set(f);}catch(e){toast('Canal fiscal protegido indisponível. Cadastro não criado.');return false;}
    }
    DB.alunos.push({id:novoId,ativo:true,codigo:c,...data});toast('Aluno cadastrado · código '+c);
  }
  persist();closeModal('ov-aluno');renderAll();return true;
  }catch(e){toast('Não consegui salvar o cadastro. Confira os dados antes de tentar novamente.');return false;}
  finally{if(contexto.liberar)contexto.liberar();_cadSalvando=false;}
}

/* ===== Avaliação de desenvolvimento (Da Base ao Topo · Anexo A) ===== */
const AVAL_ESCALA={
  mov:{titulo:'Movimento & base',itens:[
    {k:'espera',  lbl:'Posição de espera', n:['não tem','raramente','com lembrete','quase sempre','espontânea'],            n3:['não tem','com lembrete','espontânea']},
    {k:'prep',    lbl:'Preparação',        n:['atrasada','melhorando','às vezes pronta','quase sempre pronta','antecipada'],n3:['atrasada','às vezes pronta','antecipada']},
    {k:'desloc',  lbl:'Deslocamento',      n:['inseguro','melhorando','funcional','consistente','fluido'],                  n3:['inseguro','funcional','fluido']},
    {k:'percep',  lbl:'Percepção de bola', n:['difícil','melhorando','irregular','quase sempre pega','consistente'],        n3:['difícil','irregular','consistente']},
    {k:'final',   lbl:'Finalização',       n:['incompleta','melhorando','razoável','quase completa','completa'],            n3:['incompleta','razoável','completa']},
    {k:'equil',   lbl:'Equilíbrio',        n:['instável','melhorando','razoável','quase estável','estável'],                n3:['instável','razoável','estável']},
    {k:'recupera',lbl:'Recuperação',       n:['não volta','volta tarde','volta lenta','volta ok','volta pronta'],           n3:['não volta','volta lenta','volta pronta']}
  ]},
  tec:{titulo:'Fundamentos com raquete',itens:[
    {k:'forehand', lbl:'Forehand',  n:['iniciando','em construção','forma reconhecível','quase consistente','consistente'], n3:['iniciando','forma reconhecível','consistente']},
    {k:'backhand', lbl:'Backhand',  n:['iniciando','em construção','forma reconhecível','quase consistente','consistente'], n3:['iniciando','forma reconhecível','consistente']},
    {k:'voleio',   lbl:'Voleio',    n:['evita','tenta','bloqueio simples','coloca no canto','define o ponto'],              n3:['evita','bloqueio simples','define o ponto']},
    {k:'smash',    lbl:'Smash',     n:['evita','tenta','defensivo','controlado','ofensivo'],                                n3:['evita','defensivo','ofensivo']},
    {k:'saque',    lbl:'Saque',     n:['iniciando','em construção','gesto simplificado','quase completo','gesto completo'], n3:['iniciando','gesto simplificado','gesto completo']},
    {k:'devolucao',lbl:'Devolução', n:['insegura','melhorando','coloca na quadra','coloca com direção','com intenção'],     n3:['insegura','coloca na quadra','com intenção']}
  ]},
  jogo:{titulo:'Jogo & cabeça',itens:[
    {k:'troca',   lbl:'Consistência (troca)', n:['até 5 trocas','até 10 trocas','até 15 trocas','20+ trocas','30+ trocas'], n3:['até 5 trocas','até 10 trocas','15+ trocas','20+ trocas']},
    {k:'direcao', lbl:'Direção',      n:['sem controle','melhorando','às vezes no alvo','quase sempre no alvo','dirige a bola'], n3:['sem controle','às vezes no alvo','dirige a bola']},
    {k:'efeito',  lbl:'Efeito',       n:['sem efeito','tentando','topspin básico','topspin consistente','varia (top/slice)'],    n3:['sem efeito','topspin básico','varia (top/slice)']},
    {k:'profund', lbl:'Profundidade', n:['curta','curta/média','média','média/profunda','profunda'],                        n3:['curta','média','profunda']},
    {k:'leitura', lbl:'Leitura',      n:['reage tarde','melhorando','às vezes antecipa','quase sempre antecipa','antecipa e decide'], n3:['reage tarde','às vezes antecipa','antecipa e decide']},
    {k:'pressao', lbl:'Sob pressão',  n:['some na pressão','oscila muito','oscila','quase mantém','mantém'],                n3:['some na pressão','oscila','mantém']}
  ]}
};
// Escala usada por CADA avaliacao: as antigas (sem "esc") ficam nos rotulos de 3
// opcoes em que foram preenchidas; as novas usam 5. Assim o historico nao muda.
function opcoesDe(it,av){return (Number(av&&av.esc)||3)===5?it.n:(it.n3||it.n);}
const AVAL_ICO={mov:'🏃',tec:'🎾',jogo:'🧠'};
const TRILHA_NIVEIS=['Base','Impulso','Construção','Ascensão','Topo'];
// Cada nivel da Trilha veste um material precioso (igual ao app do aluno)
const LEVEL_MET={
  'Base':     {m:'#A06A34',d:'#7C4F24'},   // bronze
  'Impulso':  {m:'#9AA2AA',d:'#6E767E'},   // prata
  'Construção':{m:'#C9A04A',d:'#93701C'},  // ouro
  'Ascensão': {m:'#A81D38',d:'#7C1428'},   // rubi
  'Topo':     {m:'#33333A',d:'#1B1B20'}    // carbono
};
function metalDe(nivel){return LEVEL_MET[nivel]||LEVEL_MET['Construção'];}
let avalDraft=null;
function avalItemHTML(grupo,it){
  const val=(avalDraft[grupo]&&avalDraft[grupo][it.k])||0;
  const btns=it.n.map((txt,i)=>`<button type="button" class="${val===i+1?'on':''}" title="${txt}" onclick="setAval('${grupo}','${it.k}',${i+1})">${i+1}</button>`).join('');
  const rot=val>0?it.n[val-1]:'toque em 1 (menos) a 5 (mais)';
  return `<div class="aval-item"><label>${it.lbl}</label>`
    +`<div class="seg3 seg5" data-seg="${grupo}-${it.k}">${btns}</div>`
    +`<div class="aval-rot${val>0?' on':''}" data-rot="${grupo}-${it.k}">${rot}</div></div>`;
}
function renderAvalBlocos(){
  const wrap=document.getElementById('av-blocos');if(!wrap)return;
  wrap.innerHTML='';
  Object.keys(AVAL_ESCALA).forEach(g=>{
    let h='<div class="aval-blk"><h4>'+(AVAL_ICO[g]||'•')+' '+AVAL_ESCALA[g].titulo+'</h4>';
    AVAL_ESCALA[g].itens.forEach(it=>{h+=avalItemHTML(g,it);});
    h+='</div>';
    wrap.insertAdjacentHTML('beforeend',h);
  });
}
function setAval(grupo,key,val){
  avalDraft[grupo][key]=val;
  const seg=document.querySelector('[data-seg="'+grupo+'-'+key+'"]');
  if(seg)[...seg.children].forEach((b,i)=>b.classList.toggle('on',i+1===val));
  const rot=document.querySelector('[data-rot="'+grupo+'-'+key+'"]');
  const it=(AVAL_ESCALA[grupo].itens||[]).find(x=>x.k===key);
  if(rot&&it){rot.textContent=val>0?it.n[val-1]:'toque em 1 (menos) a 5 (mais)';rot.classList.toggle('on',val>0);}
}
function setAvalNivel(n){
  avalDraft.nivel=n;
  document.querySelectorAll('#av-nivel button').forEach(b=>b.classList.toggle('on',b.dataset.v===n));
}
let avalEditIdx=-1;   // -1 = nova avaliação; >=0 = editando a avaliação daquele índice
function openAvalModal(id,idx){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(!Array.isArray(a.avaliacoes))a.avaliacoes=[];
  avalEditIdx=(typeof idx==='number'&&a.avaliacoes[idx])?idx:-1;
  const edit=avalEditIdx>=0?a.avaliacoes[avalEditIdx]:null;
  // editando: carrega a própria avaliação. Nova: clona a última, para facilitar a reavaliação.
  const base=edit||a.avaliacoes[a.avaliacoes.length-1]||null;
  avalDraft={nivel:(base&&base.nivel)||''};
  Object.keys(AVAL_ESCALA).forEach(g=>{avalDraft[g]=Object.assign({},base&&base[g]);});
  document.getElementById('av-id').value=id;
  document.getElementById('aval-title').textContent=(edit?'Editar avaliação · ':'Avaliação · ')+a.nome;
  document.getElementById('av-data').value=(edit&&edit.data)||dKey(new Date());
  document.getElementById('av-objetivo').value=(base&&base.objetivo)||'';
  document.getElementById('av-formato').value=(base&&base.formato)||a.tipo||'Particular';
  document.getElementById('av-prioridade').value=(edit&&edit.prioridade)||'';
  document.getElementById('av-obs').value=(edit&&edit.obs)||'';
  const bs=document.getElementById('av-save');if(bs)bs.textContent=edit?'Salvar alterações':'Salvar avaliação';
  const ai=document.getElementById('av-editaviso');
  if(ai){ai.style.display=edit?'block':'none';
    if(edit)ai.textContent='✏️ Editando a avaliação de '+((edit.data||'').split('-').reverse().join('/'))+' — ao salvar, ela é atualizada no lugar.';}
  setAvalNivel(avalDraft.nivel);
  renderAvalBlocos();
  renderAvalHist(a);
  document.getElementById('ov-aval').classList.add('on');
}
function renderAvalHist(a){
  const wrap=document.getElementById('av-hist-wrap'),el=document.getElementById('av-hist');
  const av=a.avaliacoes||[];
  const mw=document.getElementById('av-mes-wrap');
  if(mw)mw.innerHTML=evoMesChartHTML(serieMensal(av,a.registros,6),'Evolução mês a mês');
  if(!av.length){wrap.style.display='none';el.innerHTML='';return;}
  wrap.style.display='block';
  el.innerHTML=av.slice().reverse().map((v,ri)=>{
    const idx=av.length-1-ri;
    return `<div class="hrow"><span class="hrow-ed" onclick="openAvalModal('${a.id}',${idx})" title="Tocar para editar">✏️ ${(v.data||'').split('-').reverse().join('/')} · <b>${v.nivel||'—'}</b>${v.prioridade?' · '+v.prioridade:''}</span><button class="del" onclick="delAvaliacao('${a.id}',${idx})">excluir</button></div>`;
  }).join('');
}
function saveAvaliacao(){
  const id=document.getElementById('av-id').value;
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(!avalDraft.nivel){toast('Selecione o nível da Trilha');return;}
  const rec={
    esc:5,
    data:document.getElementById('av-data').value||dKey(new Date()),
    nivel:avalDraft.nivel,
    formato:document.getElementById('av-formato').value,
    objetivo:document.getElementById('av-objetivo').value.trim(),
    prioridade:document.getElementById('av-prioridade').value.trim(),
    obs:document.getElementById('av-obs').value.trim()
  };
  Object.keys(AVAL_ESCALA).forEach(g=>{rec[g]={};AVAL_ESCALA[g].itens.forEach(it=>{rec[g][it.k]=(avalDraft[g]&&avalDraft[g][it.k])||0;});});
  if(!Array.isArray(a.avaliacoes))a.avaliacoes=[];
  const editando=avalEditIdx>=0&&a.avaliacoes[avalEditIdx];
  if(editando){rec.esc=Number(a.avaliacoes[avalEditIdx].esc)||5;a.avaliacoes[avalEditIdx]=rec;}
  else a.avaliacoes.push(rec);
  a.avaliacoes.sort((x,y)=>String(x.data||'').localeCompare(String(y.data||'')));
  avalEditIdx=-1;
  persist();renderAll();closeModal('ov-aval');
  toast(editando?('✏️ Avaliação atualizada · '+a.nome):('📈 Avaliação salva · '+a.nome+' → '+rec.nivel));
}
function delAvaliacao(id,idx){
  const a=DB.alunos.find(x=>x.id===id);if(!a||!a.avaliacoes)return;
  if(!confirm('Excluir esta avaliação?'))return;
  a.avaliacoes.splice(idx,1);persist();renderAll();renderAvalHist(a);
  toast('Avaliação excluída');
}

/* ===== Registro de aula (avaliação contínua · 7.2) ===== */
const CAMADAS=['1 · Pés no Saibro','2 · Deslocamento','3 · Leitura de Quadra','4 · A Batida','5 · O Jogo','6 · O Topo'];
let regDraft=null;
function setRegSeg(campo,val){
  regDraft[campo]=val;
  const seg=document.getElementById('rg-'+campo);
  if(seg)[...seg.children].forEach(b=>b.classList.toggle('on',b.dataset.v===val));
}
function openRegistroModal(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(!Array.isArray(a.registros))a.registros=[];
  regDraft={evoluiu:'',base:''};
  const ult=a.registros[a.registros.length-1]||null;
  document.getElementById('rg-id').value=id;
  document.getElementById('rg-title').textContent='Registro · '+a.nome;
  document.getElementById('rg-data').value=dKey(new Date());
  const sel=document.getElementById('rg-camada');
  sel.innerHTML='<option value="">—</option>'+CAMADAS.map(c=>'<option>'+c+'</option>').join('');
  // sugere a camada = tema da próxima aula do último registro (continuidade)
  sel.value=(ult&&ult.proximoCamada)||'';
  ['rg-proximo','rg-conteudo','rg-destaque','rg-casa','rg-intens','rg-humor'].forEach(i=>{const el=document.getElementById(i);if(el)el.value='';});
  setRegSeg('evoluiu','');setRegSeg('base','');
  renderRegHist(a);
  document.getElementById('ov-registro').classList.add('on');
}
/* Detalhe completo de um registro — o que foi digitado naquele dia. */
function htmlRegDetalhe(v){
  const INT={leve:'🟢 Leve',media:'🟡 Média',forte:'🔴 Forte'};
  const HUM={animado:'😄 Animado',normal:'🙂 Normal',cansado:'😮‍💨 Cansado',frustrado:'😕 Frustrado'};
  const linha=(lbl,val)=>val?`<div class="rgd-row"><span class="rgd-l">${lbl}</span><span class="rgd-v">${esc(val)}</span></div>`:'';
  let h='';
  h+=linha('Camada-alvo',v.camada);
  h+=linha('Evoluiu na camada',v.evoluiu==='sim'?'✅ Sim':(v.evoluiu==='nao'?'➖ Ainda não':''));
  h+=linha('Base',v.base==='sim'?'✅ Firme':(v.base==='nao'?'⚠️ Erro veio de baixo':''));
  h+=linha('Intensidade',INT[v.intens]||'');
  h+=linha('Como chegou',HUM[v.humor]||'');
  h+=linha('O que treinamos',v.conteudo);
  h+=linha('Ponto alto',v.destaque);
  h+=linha('Treino em casa',v.casa);
  h+=linha('Tema da próxima',v.proximo);
  return h||'<div class="rgd-row"><span class="rgd-v" style="color:var(--muted);font-weight:400">Sem detalhes preenchidos neste registro.</span></div>';
}
function toggleRegDet(head){if(head&&head.parentElement)head.parentElement.classList.toggle('open');}
function renderRegHist(a){
  const wrap=document.getElementById('rg-hist-wrap'),el=document.getElementById('rg-hist');
  const rg=a.registros||[];
  if(!rg.length){wrap.style.display='none';el.innerHTML='';return;}
  wrap.style.display='block';
  el.innerHTML=rg.slice().reverse().map((v,ri)=>{
    const idx=rg.length-1-ri;
    const ev=v.evoluiu==='sim'?'✅ evoluiu':(v.evoluiu==='nao'?'➖ manteve':'');
    return `<div class="reg-item">
      <div class="hrow reg-head" onclick="toggleRegDet(this)"><span><span class="reg-cur">▸</span>${(v.data||'').split('-').reverse().join('/')}${v.camada?' · '+v.camada:''} · <b>${ev}</b>${v.proximo?' → '+v.proximo:''}</span><button class="del" onclick="event.stopPropagation();delRegistro('${a.id}',${idx})">excluir</button></div>
      <div class="reg-det">${htmlRegDetalhe(v)}</div>
    </div>`;
  }).join('');
}
function saveRegistro(){
  const id=document.getElementById('rg-id').value;
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const gv=i=>{const el=document.getElementById(i);return el?String(el.value||'').trim():'';};
  const rec={
    data:document.getElementById('rg-data').value||dKey(new Date()),
    camada:document.getElementById('rg-camada').value,
    evoluiu:regDraft.evoluiu,
    base:regDraft.base,
    intens:gv('rg-intens'),humor:gv('rg-humor'),
    conteudo:gv('rg-conteudo'),destaque:gv('rg-destaque'),casa:gv('rg-casa'),
    proximo:gv('rg-proximo')
  };
  if(!Array.isArray(a.registros))a.registros=[];
  a.registros.push(rec);
  persist();renderAll();closeModal('ov-registro');
  toast('📝 Registro salvo · '+a.nome);
}
function delRegistro(id,idx){
  const a=DB.alunos.find(x=>x.id===id);if(!a||!a.registros)return;
  if(!confirm('Excluir este registro?'))return;
  a.registros.splice(idx,1);persist();renderAll();renderRegHist(a);
  toast('Registro excluído');
}

/* ===== Devolutiva da avaliação (imagem / PDF / WhatsApp p/ os pais) ===== */
let avalExpId='';
function pctAval(av){
  if(!av)return 0;
  let s=0,n=0;
  Object.keys(AVAL_ESCALA).forEach(g=>{AVAL_ESCALA[g].itens.forEach(it=>{s+=(Number(av[g]&&av[g][it.k])||0)/opcoesDe(it,av).length;n++;});});
  return n?Math.round(s/n*100):0;
}
// ===== Panorama de evolução MÊS A MÊS =====
// Uma linha por mês: vale a ÚLTIMA avaliação daquele mês. Mês sem avaliação
// herda o valor do anterior (barra mais clara), para a linha não quebrar.
const MES_EVO=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function mesLabelEvo(mk){const p=String(mk).split('-');return MES_EVO[Number(p[1])-1]+'/'+p[0].slice(2);}
function mesesAte(n){
  const out=[],d=new Date();
  for(let i=n-1;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);
    out.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0'));}
  return out;
}
function serieMensal(av,rg,n){
  const lista=(av||[]).slice().sort((a,b)=>String(a.data||'').localeCompare(String(b.data||'')));
  const porMes={};lista.forEach(v=>{porMes[String(v.data||'').slice(0,7)]=v;});
  const regs={};(rg||[]).forEach(v=>{const m=String(v.data||'').slice(0,7);regs[m]=(regs[m]||0)+1;});
  let ult=null;const out=[];
  mesesAte(n||6).forEach(m=>{
    const v=porMes[m];
    if(v)ult={p:pctAval(v),n:v.nivel||''};
    out.push({m:m,p:ult?ult.p:0,n:ult?ult.n:'',r:regs[m]||0,novo:!!v});
  });
  // Corta os meses anteriores a primeira avaliacao: o grafico comeca quando
  // a avaliacao comecou e vai crescendo mes a mes.
  const ini=out.findIndex(x=>x.novo);
  return ini<0?[]:out.slice(ini);
}
function evoMesChartHTML(serie,titulo){
  if(!serie||!serie.length)return '';
  if(!serie.some(x=>x.novo))return '';   // nenhuma avaliação no período
  const linhas=serie.map(x=>{
    const met=x.n?metalDe(x.n):{m:'#D8CFC0',d:'#B9AE9B'};
    const vazio=!x.n;
    const reg=x.r?('<i class="evo-mes-reg">'+x.r+' aula'+(x.r>1?'s':'')+'</i>'):'';
    return '<div class="evo-mes-row'+(x.novo?'':' carry')+'">'
      +'<span class="evo-mes-lab">'+mesLabelEvo(x.m)+'</span>'
      +'<span class="evo-mes-track"><span class="evo-mes-bar" style="width:'+(vazio?0:x.p)+'%;background:linear-gradient(90deg,'+met.m+','+met.d+')"></span></span>'
      +'<span class="evo-mes-val">'+(vazio?'—':x.p+'%')+reg+'</span>'
      +'</div>';
  }).join('');
  const comAval=serie.filter(x=>x.novo);
  const prim=comAval[0],ult=comAval[comAval.length-1];
  let resumo='';
  if(prim&&ult&&comAval.length>1){
    const d=ult.p-prim.p;
    resumo='<p class="evo-mes-cap">'+(d>0?'▲ +'+d+'% de '+mesLabelEvo(prim.m)+' até '+mesLabelEvo(ult.m):(d<0?'▼ '+d+'% no período':'➖ estável no período'))+'</p>';
  }
  return '<div class="evo-sec">📅 '+(titulo||'Mês a mês')+'</div><div class="evo-mes">'+linhas+'</div>'+resumo;
}
function ultimaAval(a){return (a&&a.avaliacoes&&a.avaliacoes.length)?a.avaliacoes[a.avaliacoes.length-1]:null;}
/* Mostra a avaliação já feita. Reusa montarAvalExport(), que já desenha o
   relatório inteiro — só que até agora ele era montado num elemento escondido,
   apenas para virar imagem. */
let avalVerId=null, avalVerIdx=-1;
function openAvalVer(id,idx){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const lista=(a.avaliacoes||[]);
  if(!lista.length){toast('Este aluno ainda não tem avaliação');return;}
  avalVerId=id;
  avalVerIdx=(idx===undefined||idx===null||idx<0||idx>=lista.length)?lista.length-1:idx;
  const av=lista[avalVerIdx];
  document.getElementById('avalver-sub').textContent=
    a.nome+' · Nível '+(av.nivel||'—')+' · '+((av.data||'').split('-').reverse().join('/'));
  // histórico: só aparece quando há mais de uma, para não poluir o comum
  const segs=document.getElementById('avalver-datas');
  if(lista.length>1){
    segs.style.display='';
    segs.innerHTML=lista.map((x,i)=>'<button class="'+(i===avalVerIdx?'on':'')+'" onclick="openAvalVer(\''+id+'\','+i+')">'
      +((x.data||'').split('-').reverse().slice(0,2).join('/'))+'</button>').join('');
  }else segs.style.display='none';
  document.getElementById('avalver-corpo').innerHTML=htmlAvalDe(a,av);
  document.getElementById('avalver-enviar').onclick=function(){
    closeModal('ov-avalver');openAvalExport(id);
  };
  document.getElementById('ov-avalver').classList.add('on');
}
function openAvalExport(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const av=ultimaAval(a);
  if(!av){toast('Faça a avaliação deste aluno primeiro');return;}
  avalExpId=id;
  document.getElementById('avalexp-sub').textContent=a.nome+' · Nível '+(av.nivel||'—')+' · '+((av.data||'').split('-').reverse().join('/'));
  const wa=document.getElementById('avalexp-wa');if(wa)wa.style.display=a.tel?'':'none';
  document.getElementById('ov-avalexp').classList.add('on');
}
/* Monta o relatório de UMA avaliação. Estava embutido no montarAvalExport, que
   só sabia a última e escrevia direto num elemento escondido — por isso não dava
   para simplesmente olhar uma avaliação na tela, nem rever as anteriores. */
function htmlAvalDe(a,av){
  if(!a||!av)return '';
  const ci=Math.max(0,TRILHA_NIVEIS.indexOf(av.nivel));
  const met=metalDe(av.nivel);
  const nome1=a.nome;
  let html='<div class="aex-wrap" style="--lc:'+met.m+';--lcd:'+met.d+'"><div class="tex-head"><div><b>Academia João Victor Tênis</b><span>Avaliação · '+((av.data||'').split('-').reverse().join('/'))+'</span></div><div class="tex-emb">JV</div></div>';
  html+='<div style="font-size:15px;font-weight:800;color:#2A2016;margin:-4px 0 2px">'+esc(nome1)+'</div>';
  html+='<div style="font-size:11px;color:#6B6458;margin-bottom:2px">Metodologia Da Base ao Topo'+(av.formato?' · '+esc(av.formato):'')+'</div>';
  html+='<div class="aex-nivel"><span class="aex-badge">Nível: '+(av.nivel||'—')+'</span></div>';
  html+='<div class="aex-trilha">'+TRILHA_NIVEIS.map((n,i)=>{
    const feito=i<=ci;
    return '<div class="aex-step '+(i<ci?'done':'')+' '+(i===ci?'cur':'')+'"'+(feito?' style="background:'+metalDe(n).d+'"':'')+'>'+n+'</div>';
  }).join('')+'</div>';
  if(av.objetivo)html+='<div class="aex-prio" style="background:#FBF6EC;border-color:#eadfc6">🎯 Objetivo: <b>'+esc(av.objetivo)+'</b></div>';
  if(av.prioridade)html+='<div class="aex-prio">Prioridade do ciclo: <b>'+esc(av.prioridade)+'</b></div>';
  Object.keys(AVAL_ESCALA).forEach(g=>{
    html+='<div class="aex-sec">'+(AVAL_ICO[g]||'•')+' '+AVAL_ESCALA[g].titulo+'</div>';
    AVAL_ESCALA[g].itens.forEach(it=>{
      const op=opcoesDe(it,av),v=Number(av[g]&&av[g][it.k])||0,pct=Math.round(v/op.length*100),rot=v>0?op[v-1]:'—';
      html+='<div class="aex-row"><div class="aex-top"><span>'+it.lbl+'</span><span class="st">'+rot+'</span></div><div class="aex-bar"><i style="width:'+pct+'%"></i></div></div>';
    });
  });
  const _mes=evoMesChartHTML(serieMensal(a.avaliacoes,a.registros,6),'Evolução mês a mês');
  if(_mes)html+='<div style="margin-top:14px">'+_mes+'</div>';
  if(av.obs)html+='<div class="aex-prio" style="margin-top:14px;background:#F7F4EE;border-color:#e7e0d2">📝 '+esc(av.obs)+'</div>';
  html+='<div class="tex-foot">Disciplina no treino. Evolução no jogo. 🎾 · Prof. João Victor</div></div>';
  return html;
}
function montarAvalExport(a){
  const av=ultimaAval(a);if(!av)return;
  document.getElementById('aval-export').innerHTML=htmlAvalDe(a,av);
}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
/* Texto vindo da nuvem (chave de pedido, cadastro, autoavaliação, torneio) que
   vira argumento '…' dentro de onclick="…". Só esc() não basta: o navegador
   desfaz o &#39; antes de rodar o JS e a aspa fecha a string. Primeiro escapa
   para JS, depois para HTML. */
function argJs(s){return esc(String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")
  .replace(/\r/g,'\\r').replace(/\n/g,'\\n').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029'));}
function avalExportCanvas(){
  const a=DB.alunos.find(x=>x.id===avalExpId);if(!a)return Promise.reject('semaluno');
  montarAvalExport(a);
  return html2canvas(document.getElementById('aval-export'),{backgroundColor:'#ffffff',scale:2});
}
async function exportarAvalImg(){
  toast('Preparando imagem…');
  try{await garantirExportLibs();}catch(e){toast('Sem internet para gerar a imagem agora');return;}
  if(typeof html2canvas==='undefined'){toast('Recurso indisponível agora');return;}
  const a=DB.alunos.find(x=>x.id===avalExpId);
  try{
    const canvas=await avalExportCanvas();
    canvas.toBlob(async(blob)=>{
      if(!blob){toast('Não consegui gerar a imagem');return;}
      const nome=(a?a.nome.split(' ')[0]:'aluno').toLowerCase();
      const file=new File([blob],'avaliacao-'+nome+'.png',{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        try{await navigator.share({files:[file],title:'Avaliação · JV Tênis',text:'Avaliação de '+(a?a.nome:'')+' 🎾'});return;}catch(e){}
      }
      const url=URL.createObjectURL(blob);const el=document.createElement('a');el.href=url;el.download='avaliacao-'+nome+'.png';
      document.body.appendChild(el);el.click();document.body.removeChild(el);URL.revokeObjectURL(url);
      toast('🖼️ Imagem salva!');
    },'image/png');
  }catch(e){toast('Erro ao gerar imagem');}
}
async function exportarAvalPDF(){
  toast('Preparando PDF…');
  try{await garantirExportLibs();}catch(e){toast('Sem internet para gerar o PDF agora');return;}
  if(typeof html2canvas==='undefined'||!window.jspdf){toast('Recurso indisponível agora');return;}
  const a=DB.alunos.find(x=>x.id===avalExpId);
  try{
    const canvas=await avalExportCanvas();
    const img=canvas.toDataURL('image/png');
    const {jsPDF}=window.jspdf;const pdf=new jsPDF('p','mm','a4');
    const margin=10,pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight();
    let iw=pw-margin*2,ih=canvas.height*iw/canvas.width;
    if(ih>ph-margin*2){ih=ph-margin*2;iw=canvas.width*ih/canvas.height;}
    pdf.addImage(img,'PNG',(pw-iw)/2,margin,iw,ih);
    pdf.save('avaliacao-'+(a?a.nome.split(' ')[0].toLowerCase():'aluno')+'.pdf');
    toast('📄 PDF salvo!');
  }catch(e){toast('Erro ao gerar PDF');}
}
function enviarDevolutivaWa(){
  const a=DB.alunos.find(x=>x.id===avalExpId);if(!a)return;
  if(!a.tel){toast('Sem telefone cadastrado para '+a.nome);return;}
  const av=ultimaAval(a);if(!av)return;
  const nome=a.nome.split(' ')[0];
  let linhas=['Olá! Segue a devolutiva da avaliação de *'+a.nome+'* na metodologia _Da Base ao Topo_ (JV Tênis):','','🎾 *Nível na Trilha:* '+(av.nivel||'—')];
  if(av.prioridade)linhas.push('🎯 *Prioridade do ciclo:* '+av.prioridade);
  linhas.push('');
  ['mov','tec'].forEach(g=>{
    AVAL_ESCALA[g].itens.forEach(it=>{const op=opcoesDe(it,av),v=Number(av[g]&&av[g][it.k])||0;if(v>0)linhas.push('• '+it.lbl+': '+op[v-1]);});
  });
  linhas.push('','Qualquer dúvida, estou à disposição! 👊');
  const msg=encodeURIComponent(linhas.join('\n'));
  window.open('https://wa.me/'+foneWhats(a.tel)+'?text='+msg,'_blank');
  closeModal('ov-avalexp');
}

/* ===== Aba Avaliações — visão geral de todos os alunos ===== */
let filtroAval='todos';
function setFiltroAval(f,btn){
  filtroAval=f;
  document.querySelectorAll('#aval-filtro button').forEach(b=>b.classList.remove('on'));
  if(btn)btn.classList.add('on');
  renderAvaliacoes();
}
function diasDesde(dstr){
  if(!dstr)return Infinity;
  const p=String(dstr).split('-').map(Number);
  const d=new Date(p[0],(p[1]||1)-1,p[2]||1);
  return Math.floor((Date.now()-d.getTime())/86400000);
}
function tempoDesde(dias){
  if(dias===Infinity)return 'nunca avaliado';
  if(dias<=0)return 'hoje';
  if(dias===1)return 'ontem';
  if(dias<7)return 'há '+dias+' dias';
  const sem=Math.floor(dias/7);
  return 'há '+sem+(sem===1?' semana':' semanas');
}
/* Uma barra só: a média de toda a avaliação. Antes era uma barrinha por item —
   dezenas delas, ilegíveis e sem dizer o essencial, que é "quanto ele já andou". */
function avMiniHTML(av){
  if(!av)return '';
  let soma=0,total=0;
  Object.keys(AVAL_ESCALA).forEach(g=>{AVAL_ESCALA[g].itens.forEach(it=>{
    soma+=Number(av[g]&&av[g][it.k])||0;
    total+=opcoesDe(it,av).length;
  });});
  const pct=total?Math.round(soma/total*100):0;
  return '<div class="avmini"><div class="avbar"><i style="width:'+pct+'%"></i></div><span class="avpct">'+pct+'%</span></div>';
}
function setAvalOff(id,val){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  a.avalOff=!!val;persist();renderAvaliacoes();
  toast(val?('🚫 '+a.nome.split(' ')[0]+' fora das avaliações'):('✅ '+a.nome.split(' ')[0]+' incluído nas avaliações'));
}
function renderAvaliacoes(){
  const list=document.getElementById('aval-list');if(!list)return;
  const q=(document.getElementById('aval-search').value||'').toLowerCase();
  const todos=DB.alunos.slice().sort((x,y)=>x.nome.localeCompare(y.nome));
  const alunos=todos.filter(a=>!a.avalOff);         // só quem participa das avaliações
  // resumo (conta só alunos de aula)
  let nAval=0,nPend=0;
  alunos.forEach(a=>{
    const tem=a.avaliacoes&&a.avaliacoes.length;
    const dias=tem?diasDesde(a.avaliacoes[a.avaliacoes.length-1].data):Infinity;
    if(tem)nAval++;
    if(!tem||dias>42)nPend++;
  });
  const res=document.getElementById('aval-resumo');
  if(res)res.innerHTML='<div class="rc"><b>'+alunos.length+'</b><span>alunos</span></div>'+
    '<div class="rc"><b>'+nAval+'</b><span>avaliados</span></div>'+
    '<div class="rc pend"><b>'+nPend+'</b><span>a avaliar</span></div>';
  // aba "Fora" — quem foi tirado das avaliações (locação/torneio)
  if(filtroAval==='fora'){
    const fora=todos.filter(a=>a.avalOff&&a.nome.toLowerCase().includes(q));
    if(!fora.length){list.innerHTML='<div class="empty">Ninguém fora das avaliações. Use o 🚫 num aluno para tirá-lo daqui (ex.: quem só loca quadra ou joga o torneio).</div>';return;}
    list.innerHTML=fora.map(a=>
      '<div class="avcard"><div class="avtop"><div><div class="avnome">'+esc(a.nome)+'</div><div class="avsub">'+a.tipo+' · fora das avaliações</div></div>'+
      '<span class="avnivel none">🚫 fora</span></div>'+
      '<div class="avacts"><button class="b3" onclick="setAvalOff(\''+a.id+'\',false)">✅ Incluir nas avaliações</button></div></div>'
    ).join('');
    return;
  }
  // lista normal
  const items=alunos.filter(a=>a.nome.toLowerCase().includes(q)).filter(a=>{
    const tem=a.avaliacoes&&a.avaliacoes.length;
    const dias=tem?diasDesde(a.avaliacoes[a.avaliacoes.length-1].data):Infinity;
    if(filtroAval==='avaliados')return tem;
    if(filtroAval==='pendentes')return !tem||dias>42;
    return true;
  });
  if(!items.length){list.innerHTML='<div class="empty">Nenhum aluno '+(q||filtroAval!=='todos'?'nesse filtro':'cadastrado')+'.</div>';return;}
  list.innerHTML=items.map(a=>{
    const av=(a.avaliacoes&&a.avaliacoes.length)?a.avaliacoes[a.avaliacoes.length-1]:null;
    const dias=av?diasDesde(av.data):Infinity;
    const due=(!av||dias>42);
    const nivel=av?('<span class="avnivel" style="background:'+metalDe(av.nivel).d+';color:#fff">'+(av.nivel||'—')+'</span>'):'<span class="avnivel none">Sem avaliação</span>';
    const sub=av?('Última: '+tempoDesde(dias)+(av.prioridade?' · 🎯 '+esc(av.prioridade):'')):(a.tipo+' · '+(a.plano>0?('Flex '+a.plano):'sem pacote'));
    return '<div class="avcard'+(av?' avcard-ver':'')+'"'+(av?' onclick="if(!event.target.closest(\'button\'))openAvalVer(\''+a.id+'\')"':'')+'>'+
      '<div class="avtop"><div><div class="avnome">'+(ehPersonalTipo(a.tipo)?'💪 ':'🎾 ')+esc(a.nome)+'</div><div class="avsub">'+sub+'</div></div>'+nivel+'</div>'+
      avMiniHTML(av)+
      (due?'<div class="avdue">⏰ '+(av?'reavaliar (6+ semanas)':'avaliar este aluno')+'</div>':'')+
      autoAvalDe(a).map(x=>'<div class="avauto">📝 <b>'+esc(x.nome||a.nome).split(' ')[0]+'</b> se autoavaliou em '+((x.data||'').split('-').reverse().join('/'))+
        '<div class="avauto-acts"><button onclick="usarAutoAval(\''+argJs(a.id)+'\',\''+argJs(x._k)+'\')">Abrir e revisar</button>'+
        '<button class="d" onclick="descartarAutoAval(\''+argJs(x._k)+'\')">Descartar</button></div></div>').join('')+
      '<div class="avacts">'+
        '<button class="b1" onclick="openAvalModal(\''+a.id+'\')">'+BI.chart+'Avaliar</button>'+
        '<button class="b2" onclick="openRegistroModal(\''+a.id+'\')">📝 Registro</button>'+
        (av?'<button class="b3" onclick="openAvalVer(\''+a.id+'\')">👁 Ver avaliação</button>':'')+
        (av?'<button class="b3" onclick="openAvalExport(\''+a.id+'\')">📤 Enviar</button>':'')+
        '<button class="b4" onclick="setAvalOff(\''+a.id+'\',true)">🚫 Tirar</button>'+
      '</div>'+
    '</div>';
  }).join('');
}

function delAluno(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(bancoSaldo(a,'creditos')||bancoSaldo(a,'locCred')){toast('Desvincule o saldo compartilhado antes de excluir este cadastro.');return;}
  if(dependentesFamilia(a).length){toast('Transfira ou desvincule os dependentes antes de excluir o responsável.');return;}
  if(confirm('Excluir '+a.nome+'? Essa ação não pode ser desfeita.')){
    DB.alunos=DB.alunos.filter(x=>x.id!==id);persist();renderAll();toast('Aluno excluído');
  }
}
/* Valor da aula EM GRUPO: preço por pessoa/aula do formato do aluno. */
function valorAulaGrupoDe(a){
  const gt=a.grupoTipo||'Dupla';
  return Math.round(grupoPrecoAula(gt))||0;
}
/* Valor da aula PARTICULAR. No plano misto a mensalidade cobre as duas partes,
   então a parte do grupo sai da conta antes de dividir — senão a aula extra
   sairia inflada (ex.: 1020/4 = 255 em vez de 160). */
function valorAulaDe(a){
  if(temFamilia(a))return Number(a.valorAula)||0; // total familiar não é preço da aula individual
  const p=Number(a.plano)||0,m=Number(a.mensalidade)||0;
  const pg=Number(a.planoGrupo)||0;
  if(p>0&&m>0){
    const parteGrupo=pg>0?pg*valorAulaGrupoDe(a):0;
    const so=m-parteGrupo;
    if(so>0)return Math.round(so/p);
  }
  if(p<=0&&pg>0)return valorAulaGrupoDe(a)||Number(a.valorAula)||0;   // só grupo: preço da aula em grupo
  return Number(a.valorAula)||0;
}
/* Cobrança das aulas além do pacote — cada modalidade pelo seu próprio preço. */
function devidoExtraPart(a){if(!saldoProprio(a))return 0;const neg=Math.max(0,Math.ceil(-saldo(a,'creditos')));return neg*valorAulaDe(a);}
function devidoExtraGrupo(a){if(!saldoProprio(a))return 0;const neg=Math.max(0,Math.ceil(-saldo(a,'credGrupo')));return neg*valorAulaGrupoDe(a);}
/* custo: quanto a aula desconta. Sai de creditoSlot() quando o horário é
   conhecido — meia hora custa 0,5. Sem horário (botão do cartão) vale 1. */
function aulaRealizada(id,modo,custo,hora){
  const a=DB.alunos.find(x=>x.id===id);
  const banco=bancoSaldo(a,'creditos');if(banco&&banco.modo==='horario'){toast('Para aula conjunta, confirme a presença na agenda: o horário garante uma única baixa.');return;}
  if(!DB.presencas)DB.presencas=[];
  const c=Number(custo)>0?Number(custo):1;
  const hoje=dKey(new Date());
  /* Só debita se a aula daquele dia ainda não foi registrada. Antes, marcar o ✓
     na agenda e depois apertar "Aula realizada" no cartão tirava dois créditos
     pela MESMA aula, sem avisar nada. Agora ele decide: ou é a mesma aula (e
     não lança), ou é uma aula a mais de verdade — e essa fica marcada como
     extra, para nunca ser confundida com repetição. */
  const jaHoje=(DB.presencas||[]).filter(p=>p.alunoId===a.id&&p.data===hoje&&!ehAvisou(p)
                                            &&(p.tipo||p.modo||'aula')!=='locacao'&&(p.tipo||p.modo)!=='torneio');
  let ehExtra=false;
  if(jaHoje.length){
    const quais=jaHoje.map(p=>((p.hora&&p.hora!=='—')?p.hora:'lançada no cartão')+(ehFalta(p)?' (falta)':'')).join(', ');
    if(!confirm(a.nome+' já tem aula registrada hoje ('+quais+').\n\n'
      +'Lançar de novo desconta OUTRO crédito.\n\n'
      +'OK = foi mesmo uma aula A MAIS hoje\n'
      +'Cancelar = é a mesma aula, não lançar'))return;
    ehExtra=true;
  }
  const k='m'+a.id+'-'+Date.now();
  const reg={k,alunoId:a.id,data:hoje,hora:hora||'—',manual:true,modo:modo||'aula',tipo:modo||'aula',custo:c};
  if(ehExtra)reg.extra=true;
  DB.presencas.push(reg);
  /* Mesma regra do ✓ da agenda: primeiro o saldo do tipo (grupo nunca usa o
     particular), depois a reposição válida; só o resto vira extra. */
  const {ordem:ordemC,campoTipo}=ordemDoDebito(a,modo==='grupo',false);
  const d=debitarDoBanco(a,ordemC,campoTipo,c,k,
    {creditos:'Aula realizada',credGrupo:'Aula em grupo realizada'});
  if(d.soRepos)reg.tipo=reg.modo='reposicao';
  if(!d.natural){
    reg.partes=d.partes;
    persist();renderAll();pulsarCredito(a.id);
    toastDesfazer('Aula registrada · '+a.nome+': '+textoDebito(a,d),()=>desfazerAula(id,k,d.soRepos?'reposicao':modo));
    return;
  }
  if(modo==='grupo'&&campoTipo==='credGrupo'){
    persist();renderAll();pulsarCredito(a.id);
    const extra=saldo(a,'credGrupo')<0?(' · extra de grupo a cobrar: '+fmt(valorAulaGrupoDe(a))):'';
    toastDesfazer('👥 Aula em grupo · '+a.nome+' → '+fmtCred(saldo(a,'credGrupo'))+' de grupo'+extra,()=>desfazerAula(id,k,'grupo'));
    return;
  }
  persist();renderAll();pulsarCredito(a.id);
  const extra=saldo(a,'creditos')<0?(' · aula extra a cobrar: '+fmt(valorAulaDe(a))):'';
  toastDesfazer('Aula registrada · '+a.nome+' → '+fmtCred(saldo(a,'creditos'))+(saldo(a,'creditos')<0?' aulas':' créditos')+extra,()=>desfazerAula(id,k,campoTipo==='credGrupo'?modo:'aula'));
}
/* Desfaz a aula que acabou de ser lançada: tira a presença exata pela chave e
   devolve o crédito ao saldo de origem. Antes, errar o aluno significava abrir
   o cadastro e corrigir o número na mão. */
function desfazerAula(id,k,modo){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const i=(DB.presencas||[]).findIndex(p=>p.k===k);
  if(i<0){toast('Esse lançamento já não está mais aqui');return;}
  const reg=DB.presencas[i];                        // guardar ANTES de tirar da lista
  marcarRemovida('presencas',reg);                  // sem isto ela voltava da nuvem
  DB.presencas.splice(i,1);
  /* Devolve o MESMO que saiu, lendo do extrato: com meia aula, devolver 1 fixo
     criaria crédito do nada. Olha TODOS os saldos, não só o do modo: se a aula
     saiu do saldo de grupo, é para lá que ela volta. */
  const dev=estornoPorRef(a,k,reg);
  Object.keys(dev).forEach(cp=>mover(a,cp,dev[cp],'Aula desfeita',k));
  persist();renderAll();pulsarCredito(a.id);
  toast('↩️ Desfeito · '+a.nome+' → '+(modo==='grupo'?fmtCred(saldo(a,'credGrupo'))+' de grupo':modo==='reposicao'?fmtCred(saldo(a,'repos'))+' reposições':fmtCred(saldo(a,'creditos'))+' créditos'));
}
/* O número mudou: dá um pulso no chip para o toque ter resposta visível. */
function pulsarCredito(id){
  document.querySelectorAll('[data-pulsa="'+id+'"]').forEach(el=>{
    el.classList.remove('pulsa');void el.offsetWidth;     // reinicia a animação
    el.classList.add('pulsa');
  });
}
/* Quem realmente usa locação: tem saldo, está marcado como perfil de locação,
   ou tem horário de locação na agenda. Para o resto, os três botões de locação
   eram peso morto no cartão. */
function usaLocacao(a){
  if(!a)return false;
  if(perfilDe(a)==='locacao')return true;
  if(saldo(a,'locCred')!==0)return true;
  const A=DB.agenda||{};
  const temEv=(A.eventos||[]).some(e=>e.alunoId===a.id&&e.tipo==='locacao');
  const temFx=(A.fixos||[]).some(f=>f.alunoId===a.id&&f.tipo==='locacao');
  return temEv||temFx;
}
/* A conta do mês corrente, que é a que aparece no card e no cadastro. */
function agendaDoMes(a){const d=new Date();return mensalidadeDaAgenda(a,d.getFullYear(),d.getMonth());}
/* Diferença entre o valor da agenda e o valor anotado: depois que o João decide
   (trocar ou manter), o aviso fica silenciado até a VIRADA do mês (pedido dele
   em 20/10). Antes voltava também quando os créditos zeravam — e isso é
   justamente o aluno que faz reposição ou aula extra com crédito que já tinha,
   o caso em que a diferença é esperada. O mês é o de hoje (o mesmo da conta da
   agenda), não o mês aberto no cabeçalho. */
/* Só créditos: o pacote é fixo (o que o aluno escolheu), não o número de aulas que o
   calendário do mês dá; a 5ª semana usa crédito guardado. A diferença não se aplica. */
function difSilenciada(a){return creditosUnicos()||temFamilia(a)||!!(a&&a.difOk&&a.difOk.mes===mesReal());}
/* Renovar começa um ciclo novo, mas a decisão sobre a diferença vale para o
   MÊS: se o João já decidiu neste mês, continua decidida. O desfazer some
   (desfazer depois de renovar trocaria o plano sem mexer nos créditos). */
function limparDifNaRenovacao(a){
  if(!(a.difOk&&a.difOk.mes===mesReal()))delete a.difOk;
  delete a.difUndo;
}
function manterValorAnotado(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  a.difUndo={mes:mesReal(),acao:'manter',mensalidade:Number(a.mensalidade)||0,valorCombinado:valorCombinadoEm(a,mesReal()),plano:Number(a.plano)||0,planoGrupo:Number(a.planoGrupo)||0,difOk:a.difOk||null};   // guarda para desfazer
  a.difOk={mes:mesReal()};
  logAct('Manter valor anotado (silenciar diferença da agenda): '+a.nome);
  persist();renderAll();
  toast('✓ Valor anotado mantido para '+a.nome.split(' ')[0]+' — aviso some até virar o mês.');
}
/* Desfaz a última decisão (cobrar pela agenda ou manter) daquele aluno neste mês
   — para quando o toque foi sem querer. Restaura mensalidade, plano e o estado
   do aviso exatamente como estavam antes. */
function desfazerDecisaoDif(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a||!a.difUndo)return;
  const u=a.difUndo;
  if(u.mensalidade!==undefined)a.mensalidade=u.mensalidade;
  if(u.plano!==undefined)a.plano=u.plano;
  if(u.planoGrupo!==undefined)a.planoGrupo=u.planoGrupo;
  if(Object.prototype.hasOwnProperty.call(u,'valorCombinado')){
    if(u.valorCombinado===null){if(a.valoresMensais)delete a.valoresMensais[mesReal()];}
    else{if(!a.valoresMensais)a.valoresMensais={};a.valoresMensais[mesReal()]=u.valorCombinado;}
  }else atualizarValorCombinadoAtual(a);
  atualizarSituacaoExata(a,mesReal());
  if(u.difOk)a.difOk=u.difOk;else delete a.difOk;
  delete a.difUndo;
  logAct('Desfazer decisão da diferença: '+a.nome);
  persist();renderAll();
  toast('↩︎ Desfeito · '+a.nome.split(' ')[0]+' voltou ao estado anterior. Escolha a ação correta.');
}
/* Aplica a conta da agenda como mensalidade. Só acontece por toque dele: a
   mensalidade é o valor que o aluno vê e paga pelo app, e desde o bloqueio por
   pagamento ela decide se o aluno consegue agendar. Nada muda sozinho. */
function cobrarPelaAgenda(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(temFamilia(a)){toast('Plano família: ajuste o valor total no cadastro do responsável.');return;}
  const g=agendaDoMes(a);
  if(g.total<=0){toast('📅 '+a.nome.split(' ')[0]+' não tem aula na agenda deste mês — mensalidade mantida.');return;}
  const atual=Number(a.mensalidade)||0;
  if(!confirm('Cobrar '+a.nome+' pelas aulas da agenda deste mês?\n\n'
    +g.detalhe+'\n= '+fmtRs(g.valor)+'\n\nMensalidade de hoje: '+fmtRs(atual)
    +'\nPlano do cadastro: '+(Number(a.plano)||0)+' aula(s)'+((Number(a.planoGrupo)||0)>0?(' + '+a.planoGrupo+' em grupo'):'')))return;
  a.difUndo={mes:mesReal(),acao:'cobrar',mensalidade:atual,valorCombinado:valorCombinadoEm(a,mesReal()),plano:Number(a.plano)||0,planoGrupo:Number(a.planoGrupo)||0,difOk:a.difOk||null};   // guarda para desfazer
  a.mensalidade=g.valor;atualizarValorCombinadoAtual(a);atualizarSituacaoExata(a,mesReal());
  delete a.difOk;   // valores agora iguais: nada a silenciar
  // o plano acompanha, senão "Renovar mês" devolveria o número antigo de créditos
  if(a.tipo==='Dupla'||a.tipo==='Trio'||a.tipo==='Quarteto'||a.tipo==='Grupo'){a.plano=g.grupo;}
  else{a.plano=g.part;if((Number(a.planoGrupo)||0)>0||g.grupo>0)a.planoGrupo=g.grupo;}
  logAct('Mensalidade pela agenda: '+a.nome+' → '+fmtRs(g.valor));
  persist();renderAll();
  toast('📅 '+a.nome.split(' ')[0]+' · '+g.detalhe+' = '+fmt(g.valor));
}
/* Locação paga: pergunta as horas, lança no caixa e credita o saldo — o mesmo
   papel que "Marcar pago" cumpre para a mensalidade. */
/* ===== Segurança contra duplicação =====
   Três coisas duplicavam sem o app perceber: o toque duplo no celular (dois
   toques em 1s viram dois lançamentos iguais), marcar pago duas vezes no mesmo
   mês, e renovar o mês duas vezes — que dobra os créditos do aluno. Nenhuma
   delas dava erro na tela; o número só ficava errado.

   Aqui são duas camadas: TRAVA (impede na hora) e CONFERÊNCIA (acha o que já
   passou). Nenhuma delas apaga nada sozinha — no máximo pedem confirmação. */
const _ultAcao={};
function acaoRepetida(chave,ms){
  const agora=Date.now(), ant=_ultAcao[chave]||0;
  if(agora-ant<(ms||2500))return true;
  _ultAcao[chave]=agora;
  return false;
}
function mesReal(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
function mesDoTs(ts){const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
/* Mensalidades já lançadas para este aluno no mês aberto no painel. */
function mensalidadesDoMes(a){
  const alvo='Mensalidade · '+a.nome;
  return pagamentosMensalidade(a,monthKey());
}
/* Renovações de crédito já feitas para este aluno no mês corrente. */
function renovacoesDoMes(a){
  const m=mesReal(), r=a.ultimaRenovacao;
  const doMes=campo=>movsDe(a.id,campo).filter(x=>String(x.motivo||'').indexOf('Renovação do mês')===0&&mesDoTs(x.ts)===m);
  const c=doMes('creditos'), g=doMes('credGrupo');
  // O registro no cadastro cobre a renovação sem diferença de saldo e o extrato arquivado.
  if(r&&(r.mes||mesDoTs(r.ts))===m)return [{ts:r.ts,motivo:r.origem==='manual'?'Renovação manual confirmada':'Renovação do mês'},...c,...g];
  return c.length?c:g;
}
/* Renovações que de fato LANÇARAM créditos no mês (uma por renovação). A marca
   `ultimaRenovacao` que renovacoesDoMes acrescenta serve para bloquear uma
   segunda renovação — contá-la aqui fazia toda renovação normal aparecer como
   "CRÉDITOS DUPLICADOS" em Conferir números. Só leitura. */
function renovacoesLancadasNoMes(a){
  const m=mesReal();
  const doMes=campo=>movsDe(a.id,campo).filter(x=>String(x.motivo||'').indexOf('Renovação do mês')===0&&mesDoTs(x.ts)===m);
  const c=doMes('creditos');
  return c.length?c:doMes('credGrupo');
}
/* Ajuste no cadastro pode ser uma renovação ou apenas uma correção. Não inferir
   pelo saldo: pedir que o João escolha, sem alterar créditos nem reposições. */
function ajusteManualRenovacao(a){
  if(renovacoesDoMes(a).length)return null;
  const m=mesReal(), liberado=a.revisaoRenovacaoManual;
  const lista=movsDe(a.id).filter(x=>['creditos','credGrupo','repos'].includes(x.campo)
    &&String(x.motivo||'').indexOf('Correção manual no cadastro')===0&&mesDoTs(x.ts)===m);
  const ts=lista.reduce((v,x)=>Math.max(v,Number(x.ts)||0),0);
  return ts&&!(liberado&&liberado.mes===m&&liberado.ts>=ts)?{ts}:null;
}
function rmConfirmarManual(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a||renovacoesDoMes(a).length)return;
  if(!confirm(a.nome+' já teve os créditos e reposições renovados manualmente em '+MESES[new Date().getMonth()]+'?\n\nOs saldos, o plano e a mensalidade ficam exatamente como estão. Ele ficará fora da renovação deste mês.'))return;
  guardarVersoes(JSON.stringify(DB));
  a.ultimaRenovacao={mes:mesReal(),ts:Date.now(),origem:'manual',creditos:saldo(a,'creditos'),credGrupo:saldo(a,'credGrupo'),repos:saldo(a,'repos')};
  rmSel[id]=false;
  logAct('Renovação manual confirmada: '+a.nome+' · '+mesReal()+' (saldos preservados)');
  persist();renderAll();renderRenovaMes();toast('Já renovado manualmente · saldos preservados');
}
function rmLiberarCorrecao(id){
  const a=DB.alunos.find(x=>x.id===id), ajuste=a&&ajusteManualRenovacao(a);if(!ajuste)return;
  if(!confirm('O ajuste de '+a.nome+' foi apenas uma correção, e ele AINDA precisa renovar o mês?\n\nEsta escolha só libera a caixa de seleção. Confira a prévia antes de renovar: a sobra será convertida em reposição.'))return;
  guardarVersoes(JSON.stringify(DB));
  a.revisaoRenovacaoManual={mes:mesReal(),ts:ajuste.ts};
  rmSel[id]=false;
  logAct('Ajuste manual conferido: '+a.nome+' ainda precisa renovar · '+mesReal());
  persist();renderAll();renderRenovaMes();toast('Liberado para conferir · marque a caixa se quiser renovar');
}
function locacaoPaga(id){abrirReceitaLocacao({alunoId:id,credito:true});}
/* Anotar reposição e somar hora de locação criam saldo sem aula e sem
   pagamento. Antes era um toque só, colado em "Usar reposição" e "Locação
   feita": um dedo errado virava crédito de presente sem ninguém ver. Agora
   pedem confirmação mostrando o antes → depois, e o aviso traz "desfazer". */
function addRepos(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const r=saldo(a,'repos');
  if(!confirm('Anotar 1 reposição para '+a.nome+'?\n\nReposições: '+fmtCred(r)+' → '+fmtCred(r+1)
    +'\nVale por 4 meses.\n\nUse quando a aula não aconteceu e vai ser reposta.'))return;
  if(acaoRepetida('repos+'+id)){toast('Reposição já anotada agora há pouco');return;}
  const t=titularSaldo(a,'repos');let dataFalta='';
  if(t.reposValidade==='ultima-falta'){
    const txt=prompt('Em qual data a aula deixou de acontecer? (AAAA-MM-DD)\nDeixe vazio se a data não está confirmada. A data de hoje não será presumida.','');
    if(txt===null)return;dataFalta=txt.trim();
    if(dataFalta&&(!dataReposValida(dataFalta)||dataFalta>dKey(new Date()))){toast('Data inválida ou futura.');return;}
  }
  const expiradas=dataFalta?reposPorIdade(a,dataFalta).vencidas:0;
  if(expiradas&&!confirm(fmtCred(expiradas)+' reposição(ões) já haviam vencido antes desta falta. Serão baixadas; somente a nova reposição entra no saldo. Confirmar?'))return;
  if(expiradas)mover(a,'repos',-expiradas,'Reposição vencida antes da nova falta');
  const ref='anot-'+Date.now();
  mover(a,'repos',1,'Reposição anotada',ref);
  if(t.reposValidade==='ultima-falta'){const m=movsDe(t.id,'repos').find(x=>x.ref===ref);if(m){if(dataFalta)m.reposData=dataFalta;else m.reposDataDesconhecida=true;}}
  logAct('Reposição anotada: '+a.nome);
  persist();renderAll();pulsarCredito(a.id);
  toastDesfazer('Reposição anotada · '+a.nome.split(' ')[0]+' → '+fmtCred(saldo(a,'repos')),()=>desfazerAnotacao(id,'repos',ref));
}
/* Tira exatamente o que a anotação pôs, pela chave dela no extrato. Já
   desfeito soma zero e não tira de novo. */
function desfazerAnotacao(id,campo,ref){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const pos=movsDe(titularSaldo(a,campo).id,campo).filter(m=>m.ref===ref).reduce((s,m)=>s+(Number(m.delta)||0),0);
  if(!(pos>0)){toast('Isso já foi desfeito');return;}
  const ehRepos=campo==='repos';
  mover(a,campo,-pos,ehRepos?'Reposição anotada desfeita':'Hora de locação desfeita',ref);
  logAct((ehRepos?'Desfazer reposição anotada: ':'Desfazer +1h locação: ')+a.nome);
  persist();renderAll();pulsarCredito(a.id);
  toast('↩️ Desfeito · '+a.nome.split(' ')[0]+' → '+fmtCred(a[campo])+(ehRepos?' reposição(ões)':'h de locação'));
}
/* "Usar reposição" no cartão (05/11, pedido do João: reposição saindo a
   mais). Antes tirava a reposição sem registrar a aula, e o ✓ da agenda no
   horário de reposição tirava outra pela mesma aula. Agora fica registrada
   como aula de hoje: a agenda reconhece e pergunta antes de descontar de novo
   (igual ao "Aula realizada"), e aqui também pergunta se já há aula hoje. */
function usarRepos(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const banco=bancoSaldo(a,'creditos');if(banco&&banco.modo==='horario'){toast('Para aula conjunta, confirme a presença na agenda: o horário garante uma única baixa.');return;}
  const morreu=purgarReposVencidas(a);
  if(morreu>0)toast('⏳ '+fmtCred(morreu)+' reposição(ões) passaram de 4 meses e saíram do saldo');
  if(saldo(a,'repos')<=0){toast('Sem reposições pendentes');return;}
  if(acaoRepetida('repos-'+id)){toast('Reposição já registrada agora há pouco');return;}
  const hoje=dKey(new Date());
  const jaHoje=(DB.presencas||[]).filter(p=>p.alunoId===a.id&&p.data===hoje&&!ehAvisou(p)
                                            &&(p.tipo||p.modo||'aula')!=='locacao'&&(p.tipo||p.modo)!=='torneio');
  let ehExtra=false;
  if(jaHoje.length){
    const quais=jaHoje.map(p=>((p.hora&&p.hora!=='—')?p.hora:'lançada no cartão')+(ehFalta(p)?' (falta)':'')).join(', ');
    if(!confirm(a.nome+' já tem aula registrada hoje ('+quais+').\n\n'
      +'Usar reposição desconta OUTRA.\n\n'
      +'OK = foi mesmo uma reposição A MAIS hoje\n'
      +'Cancelar = é a mesma aula, não descontar'))return;
    ehExtra=true;
  }
  const k='m'+a.id+'-'+Date.now(), q=Math.min(1,saldo(a,'repos'));
  const reg={k,alunoId:a.id,data:hoje,hora:'—',manual:true,modo:'reposicao',tipo:'reposicao',custo:q};
  if(ehExtra)reg.extra=true;
  if(!DB.presencas)DB.presencas=[];
  DB.presencas.push(reg);
  mover(a,'repos',-q,'Reposição realizada',k);
  persist();renderAll();pulsarCredito(a.id);
  toastDesfazer('Reposição realizada · '+a.nome.split(' ')[0]+' → restam '+fmtCred(saldo(a,'repos')),()=>desfazerAula(id,k,'reposicao'));
}
function addLocacao(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const l=saldo(a,'locCred');
  if(!confirm('Somar 1h de locação para '+a.nome+'?\n\nSaldo de locação: '+fmtCred(l)+'h → '+fmtCred(l+1)+'h'
    +'\n\nIsto NÃO lança pagamento no caixa. Se ele pagou, use "Locação paga".'))return;
  if(acaoRepetida('loc+'+id)){toast('Já somei essa hora agora há pouco');return;}
  const ref='anot-'+Date.now();
  mover(a,'locCred',1,'+1h de locação',ref);
  logAct('Locação +1h: '+a.nome);persist();renderAll();pulsarCredito(a.id);
  toastDesfazer('🔑 +1h de locação · '+a.nome.split(' ')[0]+' → '+fmtCred(saldo(a,'locCred'))+'h',()=>desfazerAnotacao(id,'locCred',ref));
}
function usarLocacao(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const banco=bancoSaldo(a,'locCred');
  if(banco&&banco.modo==='horario'){toast('Para locação conjunta, confirme na agenda: o horário garante uma única baixa.');return;}
  if(acaoRepetida('loc-'+id)){toast('Locação já registrada agora há pouco');return;}
  // locação já marcada na agenda hoje: pergunta antes de tirar outra hora (05/11)
  const hoje=dKey(new Date());
  if((DB.presencas||[]).some(p=>p.alunoId===a.id&&p.data===hoje&&(p.tipo||p.modo)==='locacao')
    &&!confirm(a.nome+' já tem locação marcada na agenda hoje.\n\nLançar de novo desconta OUTRA hora.\n\n'
      +'OK = foi outra locação\nCancelar = é a mesma, não lançar'))return;
  mover(a,'locCred',-1,'Locação realizada');
  logAct('Locação feita: '+a.nome);persist();renderAll();
  toast('🔑 Locação registrada · '+a.nome+' → '+fmtCred(saldo(a,'locCred'))+'h'+(saldo(a,'locCred')<0?' (devendo)':''));
}
/* A mensalidade é a mensalidade. O abatimento automático de reposição saiu:
   quem decide o que fazer com a reposição de cada aluno é o professor, na
   conversa com ele. O app não mexe mais em valor por conta própria. */
function cobrancaDoMes(a){
  const d=descontoDoMes(a);
  return {valor:valorDoMes(a),desc:'Mensalidade · '+a.nome,
          detalhe:d?(fmtCred(d.qtd)+' reposição(ões) descontada(s) = −'+fmtRs(d.valor)):''};
}

/* ===== Mensalidade: recebimentos exatos, por competência, sem migrar saldos ===== */
function centavosPagamento(v){return Math.round((Number(v)||0)*100);}
function dataPagamentoValida(k){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(k||'')))return false;
  const p=k.split('-').map(Number),d=new Date(p[0],p[1]-1,p[2],12);
  return dKey(d)===k;
}
function pagamentosMensalidade(a,mk){
  return (DB.lancamentos||[]).filter(l=>l.cat==='mensalidade'&&Number(l.valor)>0
    &&(l.competenciaMensalidade||l.mes)===mk
    &&(l.alunoId===a.id||(!l.alunoId&&l.desc==='Mensalidade · '+a.nome)));
}
/* Valor líquido explicitamente combinado para uma competência. Nunca inferir
   o contrato pelo valor de um recebimento parcial ou pela tabela de hoje. */
function valorCombinadoEm(a,mk){
  const valores=a&&a.valoresMensais;
  if(!valores||!Object.prototype.hasOwnProperty.call(valores,mk))return null;
  const bruto=valores[mk];if(bruto===null||bruto===''||typeof bruto==='boolean')return null;
  const v=Number(bruto);return Number.isFinite(v)&&v>=0?centavosPagamento(v)/100:null;
}
/* Só uma edição explícita atualiza a competência atual já identificada.
   Meses anteriores nunca seguem a alteração do cadastro de hoje. */
function atualizarValorCombinadoAtual(a){
  const mk=mesReal();if(valorCombinadoEm(a,mk)===null&&!(a.pagamentosExatos&&a.pagamentosExatos[mk]&&a.pagamentosExatos[mk].quitacaoSemRecebimentoEm))return;
  if(!a.valoresMensais)a.valoresMensais={};
  const desconto=a.descRepos&&a.descRepos.mes===mk?centavosPagamento(a.descRepos.valor):0;
  a.valoresMensais[mk]=Math.max(0,centavosPagamento(a.mensalidade)-desconto)/100;
}
/* Evidência confirmada por competência, sem entrada fictícia no caixa diário.
   Quando a data for localizada, a linha do caixa referencia este mesmo ID. */
function recebimentosSemData(a,mk){
  const vistos=new Set(),lancados=new Set((DB.lancamentos||[]).flatMap(l=>[l.id,l.recebimentoOrigemId].filter(Boolean)));
  return (a&&a.recebimentosSemData||[]).filter(r=>{
    if(!r||r.competencia!==mk||r.confirmado!==true||typeof r.id!=='string'||!r.id||vistos.has(r.id)||lancados.has(r.id))return false;
    const v=Number(r.valor);if(!Number.isFinite(v)||v<=0)return false;vistos.add(r.id);return true;
  });
}
function valorMensalidadeEm(a,mk){
  const combinado=valorCombinadoEm(a,mk);if(combinado!==null)return combinado;
  if(a&&a.pagamentosExatos&&a.pagamentosExatos[mk]&&a.pagamentosExatos[mk].quitacaoSemRecebimentoEm)return 0;
  const cheia=centavosPagamento(a&&a.mensalidade);
  const desc=a&&a.descRepos&&a.descRepos.mes===mk?centavosPagamento(a.descRepos.valor):0;
  return Math.max(0,cheia-desc)/100;
}
function situacaoMensalidade(a,mk){
  mk=mk||monthKey();a=pagadorFamilia(a);
  if(!a)return {total:0,recebido:0,falta:0,status:'pendente',exato:false,excedente:0};
  const total=centavosPagamento(valorMensalidadeEm(a,mk));
  const exato=a.pagamentosExatos&&a.pagamentosExatos[mk];
  const semData=recebimentosSemData(a,mk);
  if(!exato&&!semData.length&&valorCombinadoEm(a,mk)!==0){
    const status=(mk===monthKey()||mk===mesReal())?(a.status||'pendente'):(a.ultimoPago===mk?'pago':'pendente');
    const recebido=status==='pago'?total:status==='parcial'?Math.round(total/2):0;
    return {total:total/100,recebido:recebido/100,falta:Math.max(0,total-recebido)/100,status,exato:false,excedente:0};
  }
  const recebido=Math.max(0,centavosPagamento(exato&&exato.ajusteAnterior)
    +pagamentosMensalidade(a,mk).reduce((s,l)=>s+centavosPagamento(l.valor),0)
    +semData.reduce((s,r)=>s+centavosPagamento(r.valor),0));
  return {total:total/100,recebido:recebido/100,falta:Math.max(0,total-recebido)/100,
    excedente:Math.max(0,recebido-total)/100,status:recebido>=total?'pago':recebido>0?'parcial':'pendente',exato:true};
}
function saldoMensalidade(a,mk){return ehDependenteFamilia(a)?0:situacaoMensalidade(a,mk).falta;}
function atualizarSituacaoExata(a,mk){
  if(!a)return;
  if(mk!==mesReal())return; // status legado é só do mês real; histórico permanece por competência
  const q=situacaoMensalidade(a,mk);if(!q.exato)return;a.status=q.status;
  if(q.status==='pago')a.ultimoPago=mk;
  else if(a.ultimoPago===mk)a.ultimoPago='';
}
let PM_CTX=null;
function registrarPagamento(id,op){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const r=responsavelFamilia(a);
  if(r){toast('Registre o pagamento único na ficha de '+r.nome+'.');return;}
  if(op&&op.pedidoKey&&(DB.lancamentos||[]).some(l=>l.pedidoKey===op.pedidoKey)){toast('Este aviso já tem um recebimento registrado.');finalizarAvisosPagos();return;}
  PM_CTX={id,token:'pag-'+Date.now()+'-'+Math.random().toString(36).slice(2),pedidoKey:op&&op.pedidoKey||''};
  document.getElementById('pm-nome').textContent=a.nome+(dependentesFamilia(a).length?' · responsável pela família':'');
  document.getElementById('pm-mes').value=op&&/^\d{4}-(0[1-9]|1[0-2])$/.test(op.mes)?op.mes:monthKey();
  document.getElementById('pm-data').value=op&&dataPagamentoValida(op.data)?op.data:dKey(new Date());
  document.getElementById('pm-metodo').value=op&&['Pix','Dinheiro','Cartão','Transferência','Outro'].includes(op.metodo)?op.metodo:'Pix';
  prepararPagamentoMes();
  if(op&&Number(op.valor)>0){document.getElementById('pm-valor').value=Number(op.valor).toFixed(2);resumoPagamentoExato();}
  document.getElementById('ov-pagamento-exato').classList.add('on');
}
function prepararPagamentoMes(){
  if(!PM_CTX)return;
  const a=DB.alunos.find(x=>x.id===PM_CTX.id),mk=document.getElementById('pm-mes').value;
  if(!a)return;
  const q=situacaoMensalidade(a,mk);
  const anteriores=pagamentosMensalidade(a,mk).reduce((s,l)=>s+centavosPagamento(l.valor),0)/100;
  const inp=document.getElementById('pm-anterior');
  inp.value=(q.exato?q.recebido:(anteriores>0?anteriores:q.recebido)).toFixed(2);inp.readOnly=q.exato;
  document.getElementById('pm-anterior-nota').textContent=q.exato
    ?'Somado pelos recebimentos registrados. Para corrigir um recebimento, edite o lançamento na Caixa.'
    :'Confira o que já foi recebido antes deste registro.'+(anteriores>0?' A Caixa já tem '+fmt(anteriores)+' nesta competência.':'')+' Este valor anterior não cria uma receita nova na Caixa.';
  document.getElementById('pm-valor').value=Math.max(0,q.total-Number(inp.value)).toFixed(2);
  resumoPagamentoExato();
}
function resumoPagamentoExato(){
  if(!PM_CTX)return;
  const a=DB.alunos.find(x=>x.id===PM_CTX.id),mk=document.getElementById('pm-mes').value;
  const total=valorMensalidadeEm(a,mk),anterior=Number(document.getElementById('pm-anterior').value)||0;
  const novo=Number(document.getElementById('pm-valor').value)||0;
  const semValor=centavosPagamento(total)===0&&situacaoMensalidade(a,mk).status!=='pago'&&!PM_CTX.pedidoKey;
  document.getElementById('pm-sem-valor').style.display=semValor?'':'none';
  document.getElementById('pm-confirmar').style.display=semValor?'none':'';
  document.getElementById('pm-valor').disabled=semValor;
  document.getElementById('pm-metodo').disabled=semValor;
  const box=document.getElementById('pm-resumo');
  box.innerHTML='<span>Mensalidade <b>'+fmt(total)+'</b></span><span>Já recebido <b>'+fmt(anterior)+'</b></span>'
    +'<span>Após este pagamento, falta <b>'+fmt(Math.max(0,total-anterior-novo))+'</b></span>';
}
function salvarPagamentoExato(){
  if(!PM_CTX)return;
  const a=DB.alunos.find(x=>x.id===PM_CTX.id);
  if(!a||ehDependenteFamilia(a)){toast('Confira o responsável pelo pagamento.');return;}
  const mk=document.getElementById('pm-mes').value,data=document.getElementById('pm-data').value;
  const valor=Number(document.getElementById('pm-valor').value),anterior=Number(document.getElementById('pm-anterior').value);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(mk)||!dataPagamentoValida(data)){toast('Escolha mês e data válidos.');return;}
  if(!Number.isFinite(valor)||valor<=0||!Number.isFinite(anterior)||anterior<0){toast('Informe valores válidos. O novo pagamento deve ser maior que zero.');return;}
  if(centavosPagamento(valor)/100!==valor||centavosPagamento(anterior)/100!==anterior){toast('Use no máximo duas casas decimais.');return;}
  if((DB.lancamentos||[]).some(l=>l.id===PM_CTX.token)){toast('Este pagamento já foi registrado.');return;}
  if(PM_CTX.pedidoKey&&(DB.lancamentos||[]).some(l=>l.pedidoKey===PM_CTX.pedidoKey)){toast('Este aviso já foi registrado.');return;}
  const q=situacaoMensalidade(a,mk),base=q.exato?q.recebido:anterior;
  if(centavosPagamento(base)+centavosPagamento(valor)>centavosPagamento(q.total)){toast('O pagamento excede o saldo restante. Confira o valor e a mensalidade.');return;}
  const metodo=document.getElementById('pm-metodo').value;
  if(!['Pix','Dinheiro','Cartão','Transferência','Outro'].includes(metodo)){toast('Escolha a forma de pagamento.');return;}
  if(!confirm('Registrar '+fmt(valor)+' de '+a.nome+'?\n\nCompetência: '+mk+' · recebido em '+data.split('-').reverse().join('/')+' · '+metodo
      +'\nSaldo restante: '+fmt(Math.max(0,q.total-base-valor))+'\n\nAulas, créditos e reposições permanecem como estão.'))return;
  guardarVersoes(JSON.stringify(DB));
  if(!a.pagamentosExatos)a.pagamentosExatos={};
  if(!a.valoresMensais)a.valoresMensais={};a.valoresMensais[mk]=q.total;
  if(!a.pagamentosExatos[mk]){
    const lancado=pagamentosMensalidade(a,mk).reduce((s,l)=>s+centavosPagamento(l.valor),0);
    const semData=recebimentosSemData(a,mk).reduce((s,r)=>s+centavosPagamento(r.valor),0);
    a.pagamentosExatos[mk]={ajusteAnterior:(centavosPagamento(base)-lancado-semData)/100,recebidoAnterior:base,criadoEm:Date.now()};
  }
  const ctx=PM_CTX;
  DB.lancamentos.push({id:ctx.token,mes:data.slice(0,7),competenciaMensalidade:mk,
    desc:'Mensalidade · '+a.nome,valor:centavosPagamento(valor)/100,cat:'mensalidade',alunoId:a.id,
    modal:ehPersonalTipo(a.tipo)?'personal':'tenis',data,formaPagamento:metodo,pagamentoExato:true,
    pedidoKey:ctx.pedidoKey||''});
  atualizarSituacaoExata(a,mk);
  logAct('Recebimento de mensalidade: '+a.nome+' · '+fmtRs(valor)+' · '+metodo+' · competência '+mk);
  PM_CTX=null;closeModal('ov-pagamento-exato');persist();renderAll();
  if(fichaId===a.id)renderFicha(a.id);
  toast('Recebimento registrado · falta '+fmt(saldoMensalidade(a,mk)));
}
async function finalizarAvisosPagos(){
  if(!hasCloud()||cloudPending||_conflitoNuvem)return;
  const keys=[...new Set((DB.lancamentos||[]).filter(l=>l.pagamentoExato&&l.pedidoKey).map(l=>l.pedidoKey))];
  for(const key of keys){
    if(!/^[A-Za-z0-9_-]+$/.test(key))continue;
    try{
      await window.fbDB.ref('jvtenis/fila_pedidos/'+key).remove();
      pedFila=pedFila.filter(x=>x.key!==key);updatePedBadge();renderPedList();
    }catch(e){}
  }
}

/* Quitação manual de mensalidade zero: sem receita fictícia nem renovação. */
function quitarMensalidadeSemValor(){
  if(!PM_CTX)return false;
  const a=DB.alunos.find(x=>x.id===PM_CTX.id),mk=document.getElementById('pm-mes').value;
  if(!a||ehDependenteFamilia(a)||PM_CTX.pedidoKey||!/^\d{4}-(0[1-9]|1[0-2])$/.test(mk)){
    toast('Confira o aluno e a competência.');return false;
  }
  const q=situacaoMensalidade(a,mk);
  if(centavosPagamento(q.total)!==0){toast('Esta mensalidade tem valor. Use Registrar pagamento.');return false;}
  if(q.status==='pago'){toast('Este mês já está marcado como pago.');return false;}
  if(!confirm('Marcar a mensalidade de '+a.nome+' como paga em '+mk+'?\n\nO valor deste mês é R$ 0,00. Nenhum recebimento será lançado na Caixa. Aulas, créditos e reposições permanecem como estão.'))return false;
  if(centavosPagamento(valorMensalidadeEm(a,mk))!==0)return false;
  guardarVersoes(JSON.stringify(DB));
  if(!a.pagamentosExatos)a.pagamentosExatos={};
  if(!a.pagamentosExatos[mk])a.pagamentosExatos[mk]={ajusteAnterior:0,recebidoAnterior:0,criadoEm:Date.now()};
  a.pagamentosExatos[mk].quitacaoSemRecebimentoEm=Date.now();
  if(!a.valoresMensais)a.valoresMensais={};a.valoresMensais[mk]=0;
  atualizarSituacaoExata(a,mk);
  logAct('Mensalidade sem valor marcada como paga: '+a.nome+' · competência '+mk);
  PM_CTX=null;closeModal('ov-pagamento-exato');persist();renderAll();
  if(fichaId===a.id)renderFicha(a.id);
  toast('Mensalidade marcada como paga · sem recebimento na Caixa');return true;
}
function marcarPago(id){registrarPagamento(id);}
/* A virada de mês NÃO acontece mais sozinha.
   Antes, abrir o app no dia 1 convertia a sobra de todo mundo em reposição e
   vencia reposições de 4 meses, tudo de uma vez, sem perguntar. O saldo mudava
   sem o professor saber, e depois não havia como saber se aquele número era
   dele ou do app. Agora ela só DETECTA e deixa o aviso; quem aplica é você, em
   viradaPendente() → aplicarViradaMes(), depois de ver aluno por aluno o que
   vai mudar. */
function checarViradaMes(){
  const m=mesReal();
  let mudou=false;
  if(DB.mesCreditos===undefined){DB.mesCreditos=m;mudou=true;}   // primeira abertura: nada a converter
  if(zerarPagamentosDoMes())mudou=true;
  return mudou;
}
/* Mês novo, cobrança nova: todo aluno ATIVO volta a aparecer como pendente, e
   você vai marcando quem pagou. Antes o "pago" só voltava a "pendente" quando
   a virada era aplicada — e "Encerrar sem converter" nem isso —, então no fim
   do mês era preciso desativar aluno por aluno para zerar.
   Isto é SÓ o status de pagamento: créditos, reposições e mensalidades lançadas
   não mudam (a conversão de sobra continua esperando você em "Ver e converter").
   Quem já pagou no mês novo (ultimoPago = mês atual) fica como está. Roda uma
   vez por mês, em qualquer aparelho: DB.mesPagamentos guarda o mês já zerado. */
function zerarPagamentosDoMes(){
  const m=mesReal();
  if(DB.mesPagamentos===m)return false;
  // primeira vez com esta versão: o mês de referência é o da última virada
  const desde=DB.mesPagamentos||DB.mesCreditos;
  DB.mesPagamentos=m;
  if(desde===m)return true;               // a virada deste mês já tinha rodado
  let n=0;
  (DB.alunos||[]).forEach(a=>{
    if(!ehAtivoAluno(a))return;
    if((a.status==='pago'||a.status==='parcial')&&a.ultimoPago!==m){a.status='pendente';n++;}
  });
  if(n)logAct('Mês novo ('+m+'): '+n+' aluno(s) voltaram para "pendente" — marque quem já pagou');
  return true;
}
/* O que a virada faria, se você mandasse. Não muda nada — só calcula.
   Aluno inativo fica de fora: ele não está fazendo aula, então virar o mês
   dele só criava número — crédito que ninguém vai usar e uma mensalidade
   "não paga" que ninguém vai cobrar. O saldo dele congela como está, e se
   um dia voltar, você renova na mão. */
function viradaPendente(){
  const m=mesReal();
  if(!DB.mesCreditos||DB.mesCreditos===m)return null;
  const itens=[];let forinha=0;
  (DB.alunos||[]).forEach(a=>{
    if(!ehAtivoAluno(a)){forinha++;return;}
    if(!saldoProprio(a))return;
    if(creditosUnicos()){   // só créditos: nada se converte; só o que passou de 6 meses sai
      const venc=credExato(CAMPOS_CRED.reduce((t,cp)=>t+creditosVencidos(a,cp),0));
      if(venc)itens.push({a,sobra:0,sobraG:0,venc});return;
    }
    if(renovacoesDoMes(a).length||ajusteManualRenovacao(a))return;     // já renovado ou ajuste a conferir: o saldo é do mês novo, não é sobra
    const uni=unificado(a);
    const sobra=Math.max(0,saldo(a,'creditos')+(uni?saldo(a,'credGrupo'):0)), sobraG=uni?0:Math.max(0,saldo(a,'credGrupo'));
    const venc=reposVencidas(a);
    if(sobra||sobraG||venc)itens.push({a,sobra,sobraG,venc});
  });
  return {de:DB.mesCreditos,para:m,itens,forinha};
}
function aplicarViradaMes(){
  if(precisaPassagem()){avisarPassagem();return;}
  const V=viradaPendente();
  if(!V){toast('Não há virada pendente');return;}
  if(creditosUnicos()){
    const lin=V.itens.map(x=>'· '+x.a.nome+': '+fmtCred(x.venc)+' crédito(s) com mais de 6 meses');
    if(!confirm('Virar de '+V.de+' para '+V.para+'?\n\nNada vira reposição: o que sobrou de cada aluno continua como crédito.'
      +(lin.length?'\n\nSaem por ter passado de 6 meses:\n'+lin.join('\n'):'')
      +'\n\nOs ATIVOS ficam marcados como "não pago" até você renovar.'
      +(V.forinha?('\n'+V.forinha+' aluno(s) inativo(s) ficam de fora.'):'')+'\n\nIsto fica registrado no extrato de cada aluno.'))return;
    let tot=0;
    const ativos=(DB.alunos||[]).filter(ehAtivoAluno).filter(saldoProprio);
    ativos.forEach(a=>{tot=credExato(tot+vencerCreditos(a));});
    ativos.filter(a=>!renovacoesDoMes(a).length&&!ajusteManualRenovacao(a)).forEach(a=>{a.status='pendente';});
    DB.mesCreditos=V.para;
    logAct('Virada de mês aplicada por você: '+V.de+' → '+V.para+' (só créditos'+(tot?'; '+fmtCred(tot)+' crédito(s) vencido(s)':'')+')');
    persist();renderAll();toast('🗓️ Mês virado'+(tot?' · '+fmtCred(tot)+' crédito(s) vencido(s)':''));
    return;
  }
  const linhas=V.itens.map(x=>'· '+x.a.nome+': '
    +[x.sobra?fmtCred(x.sobra)+' crédito(s)':'',x.sobraG?fmtCred(x.sobraG)+' de grupo':'']
      .filter(Boolean).join(' + ')
    +((x.sobra||x.sobraG)?' → reposição':'')
    +(x.venc?((x.sobra||x.sobraG?' · ':'')+'vencem '+fmtCred(x.venc)+' reposição(ões)'):''));
  if(!confirm('Virar de '+V.de+' para '+V.para+'?\n\n'
    +(linhas.length?linhas.join('\n'):'Nenhum aluno tem sobra a converter.')
    +'\n\nOs ATIVOS ficam marcados como "não pago" até você renovar.'
    +(V.forinha?('\n'+V.forinha+' aluno(s) inativo(s) ficam de fora: saldo e situação não mudam.'):'')
    +'\n\nIsto fica registrado no extrato de cada aluno.'))return;
  let venc=0,vencN=0,n=0;
  /* Quem já foi renovado neste mês fica de fora: o crédito dele é do mês novo.
     Converter de novo daria aula em dobro (crédito novo virando reposição). */
  const ativos=(DB.alunos||[]).filter(ehAtivoAluno).filter(saldoProprio).filter(a=>!renovacoesDoMes(a).length&&!ajusteManualRenovacao(a));
  ativos.forEach(a=>{const v=purgarReposVencidas(a);if(v>0){venc+=v;vencN++;}});
  ativos.forEach(a=>{
    if(unificado(a)&&saldo(a,'credGrupo')!==0)juntarGrupo(a);
    const sobra=saldo(a,'creditos'), sobraG=saldo(a,'credGrupo');
    if(sobra>0||sobraG>0){mover(a,'repos',Math.max(0,sobra)+Math.max(0,sobraG),'Sobra do mês virou reposição');n++;}
    if(sobra>0)mover(a,'creditos',-sobra,'Virada de mês — sobra convertida');
    if(sobraG>0)mover(a,'credGrupo',-sobraG,'Virada de mês — sobra convertida');
  });
  ativos.forEach(a=>{a.status='pendente';});
  DB.mesCreditos=V.para;
  if(venc>0)logAct('Reposições vencidas: '+fmtCred(venc)+' de '+vencN+' aluno(s) passaram de 4 meses');
  logAct('Virada de mês aplicada por você: '+V.de+' → '+V.para+' ('+n+' aluno(s) com sobra'
    +(V.forinha?('; '+V.forinha+' inativo(s) fora'):'')+')');
  persist();renderAll();
  toast('🗓️ Virada aplicada · '+n+' aluno(s) tiveram sobra convertida'+(venc>0?(' · '+fmtCred(venc)+' vencida(s)'):''));
}
/* Deixa o mês para trás sem converter nada. Para quando você já acertou na mão
   ou não quer que a sobra daquele mês vire reposição. */
function pularViradaMes(){
  const V=viradaPendente();if(!V)return;
  if(!confirm('Marcar '+V.de+' como encerrado SEM converter nada?\n\nOs saldos ficam como estão. Nenhuma sobra vira reposição.'))return;
  DB.mesCreditos=V.para;
  logAct('Virada de mês dispensada por você: '+V.de+' → '+V.para+' (nada convertido)');
  persist();renderAll();toast('Mês encerrado sem converter nada');
}
/* Renovar = créditos IGUAIS ao pacote do aluno + o que sobrou do mês passado
   vira REPOSIÇÃO. Plano de 3 com 1 aula não feita: 3 créditos e +1 reposição —
   é isso que o aluno vê no app. O crédito nunca passa do pacote, então renovar
   duas vezes no mesmo mês é bloqueado. Saldo negativo (devendo) volta para o
   pacote. Se a virada já converteu a sobra, não há o que converter de novo. */
function renovarMes(id){
  if(precisaPassagem()){avisarPassagem();return;}
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(!saldoProprio(a)){toast('Renove o saldo compartilhado no cadastro de '+titularSaldo(a,'creditos').nome);return;}
  const uni=unificado(a);       // pacote único: um saldo só, com o pacote inteiro
  const p=uni?pacoteDoAluno(a):(Number(a.plano)||0), pg=uni?0:(Number(a.planoGrupo)||0);
  const cAnt=saldo(a,'creditos')+(uni?saldo(a,'credGrupo'):0), gAnt=uni?0:saldo(a,'credGrupo'), rAnt=saldo(a,'repos');
  if(acaoRepetida('renov-'+id)){toast('Já renovei agora há pouco — confira os créditos antes de repetir');return;}

  /* ===== Barreira 1: sem pacote, não há o que renovar =====
     Renovar com plano 0 zeraria os créditos do aluno. */
  if(p<=0&&pg<=0){
    alert('🔒 Renovação bloqueada\n\n'+a.nome+' não tem pacote no cadastro (plano = 0).\n\nAbra o cadastro, escolha o número de aulas do mês e renove de novo.');
    return;
  }
  const jaRenov=renovacoesDoMes(a);
  if(jaRenov.length){toast('Já renovado neste mês — saldos preservados');return;}
  if(ajusteManualRenovacao(a)){toast('Ajuste manual a conferir — escolha em Renovar o mês');abrirRenovaMes();return;}
  /* Só a PRIMEIRA renovação do mês converte sobra: numa segunda, o que está no
     saldo é crédito deste mês, e virar reposição de novo daria aula a mais. */
  const soCred=creditosUnicos();      // só créditos: o pacote entra por cima do que sobrou
  const sobra=(jaRenov.length||soCred)?0:Math.max(0,cAnt)+(pg>0?Math.max(0,gAnt):0);
  /* Aula feita além do pacote e ainda não paga (saldo negativo): sai desta
     renovação (pedido do João, 19/10). Antes a renovação zerava a dívida e o
     aviso mandava cobrar à parte. Se ele já cobrou, escolhe "já cobrei". */
  const deve=cAnt<0?-cAnt:0, devG=(pg>0&&gAnt<0)?-gAnt:0;
  const descontar=(deve||devG)?confirm(a.nome+' fez '+fmtCred(deve+devG)+' aula(s) além do pacote que ainda não foram pagas.\n\n'
    +'OK = descontar desta renovação (recebe '+fmtCred(p-deve)+(pg>0?' + '+fmtCred(pg-devG)+' em grupo':'')+' em vez de '+fmtCred(p)+(pg>0?' + '+fmtCred(pg):'')+')\n'
    +'Cancelar = já cobrei à parte (renova o pacote cheio)'):false;
  /* Só créditos: mês com mais aulas na agenda do que o pacote e sem crédito
     guardado para cobrir → a aula a mais entra junto, pelo valor de 1 aula. */
  let extra=soCred&&!uni?aulasAMaisDoMes(a,agendaDoMes(a),cAnt,gAnt):null;
  if(extra&&extra.qtd>0&&!confirm(MESES[new Date().getMonth()]+' tem '+fmtCred(extra.aulasMes)+' aulas na agenda de '+a.nome+': '+fmtCred(extra.incluidas)+' do pacote'
    +(extra.guardados>0?' + '+fmtCred(extra.guardados)+' com crédito guardado':'')+' + '+fmtCred(extra.qtd)+' a mais.\n\n'
    +'OK = cobrar '+fmtCred(extra.qtd)+' aula(s) a mais junto ('+fmtRs(extra.valor)+'; mês fica em '+fmtRs((Number(a.mensalidade)||0)+extra.valor)+')\n'
    +'Cancelar = só o pacote agora'))extra=null;
  const xc=extra&&extra.qtd>0?extra.porCampo:{creditos:0,credGrupo:0};
  const depois=soCred?{c:(cAnt<0&&!descontar?0:cAnt)+p+xc.creditos, g:pg>0?((gAnt<0&&!descontar?0:gAnt)+pg+xc.credGrupo):credExato(gAnt+xc.credGrupo), r:rAnt}
                     :{c:p-(descontar?deve:0), g:pg>0?pg-(descontar?devG:0):gAnt, r:rAnt+sobra};
  const dispAnt=Math.max(0,cAnt)+Math.max(0,gAnt)+rAnt, dispDep=Math.max(0,depois.c)+Math.max(0,depois.g)+depois.r;

  /* ===== Barreira 2: renovar nunca pode TIRAR aula do aluno =====
     Créditos + grupo + reposições depois da renovação têm de ser pelo menos o
     que ele tinha antes. Se não forem, algo está errado (pacote menor que o
     saldo, renovação repetida) — melhor parar do que sumir com crédito. */
  if(dispDep<dispAnt){
    alert('🔒 Renovação bloqueada\n\n'+a.nome+' ficaria com MENOS aulas do que tem hoje:\n'
      +'hoje '+fmtCred(dispAnt)+' → depois '+fmtCred(dispDep)+'.\n\n'
      +'Isso acontece quando o pacote do cadastro é menor que o saldo ou quando ele já foi renovado neste mês. '
      +'Confira o cadastro e o extrato dele; nada foi alterado.');
    return;
  }
  /* ===== Prévia: o que muda, linha a linha, antes de mudar ===== */
  const g=agendaDoMes(a);
  const linha=(nome,de,para)=>'  '+nome+': '+fmtCred(de)+' → '+fmtCred(para)+(de===para?'':(para>de?'  (+'+fmtCred(para-de)+')':'  ('+fmtCred(para-de)+')'));
  let txt='Renovar o mês de '+a.nome+'?\n\n'
    +linha('Créditos',cAnt,depois.c)+'\n'
    +(pg>0||gAnt?linha('Créditos de grupo',gAnt,depois.g)+'\n':'')
    +(soCred?'':linha('Reposições',rAnt,depois.r)+'\n')
    +'  Total de aulas disponíveis: '+fmtCred(dispAnt)+' → '+fmtCred(dispDep)+'\n';
  if(sobra>0)txt+='\nAs '+fmtCred(sobra)+' aula(s) que sobraram do mês passado viram reposição — o aluno não perde nenhuma.';
  if(soCred&&(cAnt>0||gAnt>0))txt+='\nO que sobrou ('+fmtCred(Math.max(0,cAnt)+Math.max(0,gAnt))+') continua como crédito, válido por 6 meses.';
  if(extra&&extra.qtd>0)txt+='\nInclui '+fmtCred(extra.qtd)+' aula(s) a mais deste mês: '+fmtRs(extra.valor)+'. Mensalidade deste mês: '+fmtRs((valorCombinadoEm(a,mesReal())??(Number(a.mensalidade)||0))+extra.valor)+' (o cadastro continua '+fmtRs(Number(a.mensalidade)||0)+').';
  if(deve||devG)txt+=descontar?('\n'+fmtCred(deve+devG)+' aula(s) já feita(s) além do pacote saem desta renovação.')
    :('\n⚠️ O saldo estava negativo ('+fmtCred(cAnt+(pg>0?Math.min(0,gAnt):0))+'): você disse que já cobrou à parte, então volta para o pacote cheio.');
  if(!soCred&&g.total>0&&g.total!==(p+pg))txt+='\n⚠️ A agenda deste mês tem '+g.total+' aula(s), mas o pacote é de '+(p+pg)+'. Confira o cadastro se mudou o plano.';
  if(!ehAtivoAluno(a))txt+='\n⚠️ '+a.nome+' está como INATIVO. Se voltou a treinar, acerte o cadastro primeiro.';
  txt+='\n\nMarca a mensalidade como pendente. Dá para desfazer em Menu → Histórico de mudanças.';
  if(!confirm(txt))return;

  /* ===== Aplica, conferindo no fim; se não bater, desfaz tudo ===== */
  const antes=JSON.stringify(a), nMovs=(DB.movs||[]).length;
  try{
    if(uni&&saldo(a,'credGrupo')!==0)juntarGrupo(a);
    if(soCred){
      if(cAnt<0&&!descontar)mover(a,'creditos',-cAnt,'Aula a mais já cobrada à parte');
      if(p)mover(a,'creditos',p,'Renovação do mês');
      if(pg>0){if(gAnt<0&&!descontar)mover(a,'credGrupo',-gAnt,'Aula a mais já cobrada à parte');mover(a,'credGrupo',pg,'Renovação do mês (grupo)');}
      if(xc.creditos)mover(a,'creditos',xc.creditos,'Aula a mais do mês (cobrada junto)');
      if(xc.credGrupo)mover(a,'credGrupo',xc.credGrupo,'Aula a mais do mês (cobrada junto)');
      if(extra&&extra.qtd>0)gravarValorDoMesComExtra(a,extra);
    }else{
    // a sobra vai para reposição com o mesmo nome que a virada usa (a conferência conta igual)
    if(sobra>0)mover(a,'repos',sobra,'Sobra do mês virou reposição');
    /* No extrato ficam duas linhas: o saldo anterior zerado e o pacote entrando.
       Assim o extrato continua somando o saldo, e a conferência do mês lê a
       renovação como o pacote inteiro (igual ao plano), não como diferença. */
    if(cAnt!==p){
      // descontando, o negativo fica e o pacote entra por cima: −2 + 8 = 6
      if(cAnt!==0&&!(descontar&&cAnt<0))mover(a,'creditos',-cAnt,(cAnt>0&&sobra>0)?'Virada de mês — sobra convertida':'Saldo anterior zerado na renovação');
      mover(a,'creditos',p,'Renovação do mês');
    }
    if(pg>0&&gAnt!==pg){   // plano misto renova as duas partes
      if(gAnt!==0&&!(descontar&&gAnt<0))mover(a,'credGrupo',-gAnt,(gAnt>0&&sobra>0)?'Virada de mês — sobra convertida':'Saldo de grupo anterior zerado na renovação');
      mover(a,'credGrupo',pg,'Renovação do mês (grupo)');
    }
    }
    const ok=saldo(a,'creditos')===depois.c&&saldo(a,'credGrupo')===depois.g&&saldo(a,'repos')===depois.r;
    if(!ok)throw new Error('saldo não bateu com a prévia');
  }catch(e){
    // volta o aluno e o extrato exatamente como estavam
    const idx=DB.alunos.indexOf(a);if(idx>=0)DB.alunos[idx]=Object.assign(a,JSON.parse(antes));
    if(DB.movs)DB.movs.length=nMovs;
    alert('🔒 A renovação de '+a.nome+' foi desfeita: o resultado não bateu com a prévia ('+(e&&e.message||e)+'). Nada mudou.');
    renderAll();return;
  }
  if(!ehDependenteFamilia(a)&&a.ultimoPago!==mesReal())a.status='pendente';limparDifNaRenovacao(a);
  a.ultimaRenovacao={mes:mesReal(),origem:'individual',ts:Date.now(),creditos:depois.c,credGrupo:depois.g,repos:depois.r};   // registro do que entrou na última renovação
  logAct('Renovação do mês: '+a.nome+' → '+fmtCred(depois.c)+' crédito(s)'+(pg>0?(' + '+fmtCred(depois.g)+' grupo'):'')+(soCred?'':' · '+fmtCred(depois.r)+' reposição(ões)'));
  persist();renderAll();
  toast('Mês renovado para '+a.nome+' · '+fmtCred(depois.c)+' crédito(s)'+(sobra>0?(' + '+fmtCred(sobra)+' reposição(ões)'):''));
  /* Para o aluno saber como ficou o banco de créditos dele, na hora. */
  if(a.tel&&confirm('Mandar para '+a.nome.split(' ')[0]+' o resumo da renovação no WhatsApp?'))enviarResumoRenovacao(a,sobra);
}
function enviarResumoRenovacao(a,sobra){
  const pg=Number(a.planoGrupo)||0;
  const msg=encodeURIComponent('Olá '+a.nome.split(' ')[0]+'! 🎾 Sua mensalidade da JV Tênis foi renovada.\n\n'
    +(creditosUnicos()?('📋 Créditos: *'+fmtCred(saldo(a,'creditos'))+'*'+(pg>0?(' + *'+fmtCred(saldo(a,'credGrupo'))+'* em grupo'):'')
      +'\nAula não feita continua como crédito, válido por 6 meses.'):
    ('📋 Aulas do pacote: *'+fmtCred(saldo(a,'creditos'))+'*'+(pg>0?(' + *'+fmtCred(saldo(a,'credGrupo'))+'* em grupo'):'')
    +'\n🔁 Reposições: *'+fmtCred(saldo(a,'repos'))+'*'+(sobra>0?(' (inclui '+fmtCred(sobra)+' que sobrou do mês passado)'):'')))
    +'\n\nVocê confere tudo no app do aluno. Qualquer dúvida me chama! 😊');
  window.open('https://wa.me/'+foneWhats(a.tel)+'?text='+msg,'_blank');
}
/* ===== Desconto de reposições na mensalidade (até 25%) =====
   Regra da academia: quem não consegue repor as aulas pode trocar reposições
   acumuladas por desconto na mensalidade do mês — no máximo 25% do valor.
   Só VOCÊ aplica (fica na ficha, nunca no app do aluno nem nas mensagens),
   uma vez por mês, e só enquanto a mensalidade do mês está em aberto.

   Cada reposição vale o preço médio da aula do pacote (mensalidade ÷ aulas do
   pacote). Como 25% do valor = 25% das aulas, o teto em aulas é 25% do pacote,
   arredondado PARA BAIXO de meia em meia aula — nunca passa dos 25%:
   Flex 8 → 2 · Flex 6 → 1,5 · Flex 4 → 1 · Flex 3 → 0,5 · Flex 1 → 0. */
const DESC_REPOS_TETO=0.25;
function descReposInfo(a){
  if(temFamilia(a))return null; // desconto individual não calcula o total familiar
  if(!a)return null;
  const aulas=(Number(a.plano)||0)+(Number(a.planoGrupo)||0), m=Number(a.mensalidade)||0;
  if(aulas<=0||m<=0)return null;
  const valorAula=m/aulas;
  const teto=Math.floor(aulas*DESC_REPOS_TETO*2)/2;
  const validas=reposValidas(a);
  const qtd=Math.min(teto,Math.floor(validas*2)/2);
  return {aulas,valorAula,teto,validas,qtd,valor:Math.round(qtd*valorAula),tetoValor:Math.round(m*DESC_REPOS_TETO)};
}
function descontoDoMes(a){const d=a&&a.descRepos;return (d&&d.mes===mesReal())?d:null;}
/* O que o aluno paga ESTE mês: a mensalidade menos o desconto de reposições,
   se houver. É este o número que entra no "A receber", na cobrança e no
   lançamento do pagamento. */
function valorDoMes(a){
  if(ehDependenteFamilia(a))return 0;
  const combinado=valorCombinadoEm(a,monthKey());if(combinado!==null)return combinado;
  const m=Number(a&&a.mensalidade)||0, d=descontoDoMes(a);
  return Math.max(0,m-(d?Number(d.valor)||0:0));
}
function descontarReposicoes(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(temFamilia(a)){toast('Plano família: combine o valor total e ajuste no cadastro do responsável.');return;}
  if(descontoDoMes(a)){toast(a.nome.split(' ')[0]+' já teve desconto de reposições este mês');return;}
  if(!ehAtivoAluno(a)){alert('🔒 '+a.nome+' está inativo — o desconto vale só para quem está pagando a mensalidade.');return;}
  if(statusFinanceiro(a)!=='pendente'){
    alert('🔒 A mensalidade deste mês de '+a.nome+' já foi '+(statusFinanceiro(a)==='pago'?'paga':'paga parcialmente')+'.\n\nO desconto entra só em mensalidade em aberto. Faça depois de renovar o próximo mês.');
    return;
  }
  const morreu=purgarReposVencidas(a);
  const i=descReposInfo(a);
  if(!i){alert('🔒 '+a.nome+' não tem pacote ou mensalidade no cadastro — não dá para calcular o desconto.');return;}
  if(i.teto<=0){alert('🔒 O pacote de '+a.nome+' ('+fmtCred(i.aulas)+' aula(s)) é pequeno demais: 25% dá menos de meia aula.');return;}
  if(i.qtd<=0){alert(a.nome+' não tem reposição válida para descontar'+(morreu>0?(' ('+fmtCred(morreu)+' passaram de 4 meses e saíram agora)'):'')+'.');return;}
  const m=Number(a.mensalidade)||0;
  if(!confirm('Descontar reposições na mensalidade de '+a.nome+'?\n\n'
    +'Reposições válidas: '+fmtCred(i.validas)+'\n'
    +'Teto do mês: 25% de '+fmtRs(m)+' = '+fmtRs(i.tetoValor)+' ('+fmtCred(i.teto)+' aula(s))\n'
    +'Cada aula do pacote: '+fmtRs(Math.round(i.valorAula))+'\n\n'
    +'Saem '+fmtCred(i.qtd)+' reposição(ões) = '+fmtRs(i.valor)+' de desconto.\n'
    +'Mensalidade deste mês: '+fmtRs(m)+' → '+fmtRs(m-i.valor)+'\n'
    +'Ficam '+fmtCred(i.validas-i.qtd)+' reposição(ões).\n\n'
    +'Um desconto por mês. Dá para desfazer enquanto não marcar pago.'))return;
  mover(a,'repos',-i.qtd,'Reposições descontadas na mensalidade');
  a.descRepos={mes:mesReal(),qtd:i.qtd,valor:i.valor,ts:Date.now()};
  atualizarValorCombinadoAtual(a);
  logAct('Desconto de reposições: '+a.nome+' · '+fmtCred(i.qtd)+' reposição(ões) = '+fmtRs(i.valor)+' (mensalidade '+fmtRs(m)+' → '+fmtRs(m-i.valor)+')');
  persist();renderAll();
  toast('💸 Desconto de '+fmtCred(i.qtd)+' reposição(ões) · '+a.nome.split(' ')[0]+' paga '+fmt(m-i.valor)+' este mês');
}
function desfazerDescontoRepos(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const d=descontoDoMes(a);if(!d)return;
  if(a.status==='pago'){alert('🔒 A mensalidade com desconto já foi lançada como paga.\n\nPara desfazer, apague primeiro o lançamento do pagamento no Caixa.');return;}
  if(!confirm('Desfazer o desconto de '+a.nome+'?\n\nVoltam '+fmtCred(d.qtd)+' reposição(ões) e a mensalidade volta para '+fmtRs(Number(a.mensalidade)||0)+'.'))return;
  mover(a,'repos',Number(d.qtd)||0,'Desconto de reposições desfeito');
  delete a.descRepos;atualizarValorCombinadoAtual(a);
  logAct('Desconto de reposições desfeito: '+a.nome);
  persist();renderAll();toast('↩︎ Desconto desfeito · '+a.nome.split(' ')[0]);
}

/* ===== Passar para só créditos (a ferramenta que o João aciona uma vez) =====
   Mostra aluno por aluno o que tem hoje e como fica: a sobra do pacote continua
   como crédito com o mês em que entrou; as aulas antigas guardadas viram crédito
   do tipo delas com a data original (6 meses dali); o que passou dos 6 meses sai.
   O João pode corrigir o número final (com motivo) e, para quem faz particular +
   grupo, dizer quantas aulas antigas são de cada tipo. Versão salva antes, tudo
   no extrato com a mesma chave, desfazer. Não muda nada sozinho. */
let scSel={},scEscolha={},scAberta=false,scSalvando=false;
function lotesAntigos(a){
  const t=titularSaldo(a,'repos');if(!t)return [];
  if(t.reposValidade==='ultima-falta'){const q=Number(t.repos)||0;if(q<=0)return [];const u=ultimaFaltaRepos(t);return [{mes:u?u.slice(0,7):null,qtd:q}];}
  return lotesRepos(t).map(l=>({mes:l.mes,qtd:l.qtd}));
}
function mesDaSobra(a,campo){
  if(a.ultimaRenovacao&&a.ultimaRenovacao.mes)return a.ultimaRenovacao.mes;
  const ent=movsDe(a.id,campo).filter(m=>Number(m.delta)>0).sort((x,y)=>(y.ts||0)-(x.ts||0))[0];
  return ent?mesDoTs(ent.ts):somarMesKey(mesReal(),-1);
}
function destinoAntigas(a){
  const t=tipoReposDe(a);
  if(t==='part')return 'creditos';
  if(t==='grupo')return (!ehMisto(a)&&campoDoPacote(a)==='creditos')?'creditos':'credGrupo';
  return ehMisto(a)?null:(campoDoPacote(a)||'creditos');
}
function ajustarLotes(lotes,alvo,mesNovo){
  lotes=lotes.map(l=>({mes:l.mes,qtd:credExato(l.qtd)})).filter(l=>l.qtd>1e-9).sort((x,y)=>String(x.mes).localeCompare(String(y.mes)));
  const soma=credExato(lotes.reduce((t,l)=>t+l.qtd,0));alvo=Math.max(0,credExato(alvo));
  if(alvo>soma+1e-9)lotes.push({mes:mesNovo,qtd:credExato(alvo-soma)});
  else if(alvo<soma-1e-9){let s=credExato(soma-alvo);for(let i=lotes.length-1;i>=0&&s>1e-9;i--){const t=Math.min(lotes[i].qtd,s);lotes[i].qtd=credExato(lotes[i].qtd-t);s=credExato(s-t);}}
  const por={};lotes.filter(l=>l.qtd>1e-9).forEach(l=>{por[l.mes]=credExato((por[l.mes]||0)+l.qtd);});
  return Object.keys(por).sort().map(m=>({mes:m,qtd:por[m]}));
}
function planoPassagem(a){
  const e=scEscolha[a.id]||{},ref=mesReal();
  const hoje={};['creditos','credGrupo','locCred','repos'].forEach(cp=>{hoje[cp]=Number(a[cp])||0;});
  const viram=[],caem=[];
  lotesAntigos(a).forEach(l=>{if(l.mes&&mesesEntre(l.mes,ref)>=CRED_VALIDADE)caem.push(l);else viram.push({mes:l.mes||ref,qtd:l.qtd,semData:!l.mes});});
  const totViram=credExato(viram.reduce((t,l)=>t+l.qtd,0));
  const dest=destinoAntigas(a),parte={creditos:0,credGrupo:0};
  const precisaTipo=!dest&&totViram>0&&(e.partAntigas==null||e.partAntigas==='');
  if(dest)parte[dest]=totViram;
  else if(totViram>0){const p=Math.max(0,Math.min(totViram,Number(e.partAntigas)||0));parte.creditos=p;parte.credGrupo=credExato(totViram-p);}
  const lotes={creditos:[],credGrupo:[],locCred:[]};
  CAMPOS_CRED.forEach(cp=>{if(hoje[cp]>0)lotes[cp].push({mes:mesDaSobra(a,cp),qtd:hoje[cp]});});
  const rest=Object.assign({},parte);
  viram.slice().sort((x,y)=>String(x.mes).localeCompare(String(y.mes))).forEach(l=>{let q=l.qtd;
    ['creditos','credGrupo'].forEach(cp=>{const t=Math.min(q,rest[cp]);if(t>1e-9){lotes[cp].push({mes:l.mes,qtd:t});rest[cp]=credExato(rest[cp]-t);q=credExato(q-t);}});});
  const para={creditos:credExato(hoje.creditos+parte.creditos),credGrupo:credExato(hoje.credGrupo+parte.credGrupo),locCred:hoje.locCred};
  if(hoje.repos<0){const cp=dest||'creditos';para[cp]=credExato(para[cp]+hoje.repos);}
  const corr={};
  CAMPOS_CRED.forEach(cp=>{const v=e.alvo&&e.alvo[cp];if(v!=null&&v!==''&&Number.isFinite(Number(v))){const n=credExato(Number(v));if(n!==para[cp]){corr[cp]=n;para[cp]=n;}}});
  CAMPOS_CRED.forEach(cp=>{lotes[cp]=ajustarLotes(lotes[cp],para[cp],ref);});
  const avisos=[];
  if(!ehAtivoAluno(a))avisos.push('Inativo: os créditos ficam guardados para se voltar.');
  CAMPOS_CRED.forEach(cp=>{if(para[cp]<0)avisos.push('Deve '+fmtCred(-para[cp])+(cp==='locCred'?'h de locação':(' aula(s) '+(cp==='credGrupo'?'em grupo':'particular(es)')))+'. Se já está certo, deixe assim.');});
  if(caem.length)avisos.push(fmtCred(caem.reduce((t,l)=>t+l.qtd,0))+' aula(s) antiga(s) de '+caem.map(l=>nomeMesKey(l.mes)).join(', ')+' passaram de 6 meses e saem.');
  if(viram.some(l=>l.semData))avisos.push('Aulas antigas sem data contam a partir de '+nomeMesKey(ref)+'.');
  if(precisaTipo)avisos.push('Faz particular e grupo: diga quantas das '+fmtCred(totViram)+' aulas antigas são particulares.');
  const nada=!CAMPOS_CRED.concat('repos').some(cp=>hoje[cp])&&!Object.keys(corr).length;
  return {a,hoje,viram,caem,totViram,parte,para,lotes,corr,motivo:String(e.motivo||'').trim(),precisaTipo,dest,avisos,nada};
}
function nomeMesKey(m){const p=String(m||'').split('-');return p.length===2?(MESES[Number(p[1])-1]||'').toLowerCase()+'/'+p[0].slice(2):'';}
function scLinhas(){
  return (DB.alunos||[]).filter(saldoProprio).filter(a=>perfilDe(a)!=='torneio').map(planoPassagem).filter(x=>!x.nada)
    .sort((x,y)=>(!!y.precisaTipo-!!x.precisaTipo)||(ehAtivoAluno(y.a)-ehAtivoAluno(x.a))||x.a.nome.localeCompare(y.a.nome));
}
function scSaldoTxt(v,ant){
  const p=[],deve=n=>'deve '+fmtCred(-n);
  if(v.creditos)p.push(v.creditos<0?deve(v.creditos)+' aula'+(v.creditos===-1?'':'s')+' particular'+(v.creditos===-1?'':'es'):fmtCred(v.creditos)+' particular'+(v.creditos===1?'':'es'));
  if(v.credGrupo)p.push(v.credGrupo<0?deve(v.credGrupo)+' aula'+(v.credGrupo===-1?'':'s')+' em grupo':fmtCred(v.credGrupo)+' em grupo');
  if(v.locCred)p.push(v.locCred<0?deve(v.locCred)+'h de locação':fmtCred(v.locCred)+'h de locação');
  if(ant&&v.repos)p.push(fmtCred(v.repos)+' aula'+(v.repos===1?'':'s')+' antiga'+(v.repos===1?'':'s')+' guardada'+(v.repos===1?'':'s'));
  return p.join(' + ')||'0';
}
function scLotesTxt(lotes){
  const por={};CAMPOS_CRED.forEach(cp=>(lotes[cp]||[]).forEach(l=>{const d=venceCredito(l.mes);por[d]=credExato((por[d]||0)+l.qtd);}));
  return Object.keys(por).sort().map(d=>fmtCred(por[d])+' vence'+(por[d]>1?'m':'')+' '+dataCurta(d)).join(' · ');
}
function scPacoteTxt(a){
  const p=Number(a.plano)||0,g=Number(a.planoGrupo)||0,m=Number(a.mensalidade)||0;
  const q=p&&g?(p+' particular'+(p===1?'':'es')+' + '+g+' em grupo'):(p||g)?((p||g)+' aulas'+(g&&!p?' em grupo':'')):'sem pacote';
  return q+(m?' · '+fmtRs(m):'');
}
function abrirPassagem(){
  scSel={};scEscolha={};
  const f=document.getElementById('so-creditos');if(!f)return;
  scAberta=true;renderPassagem();
  ajustarTopoFicha('so-creditos');f.scrollTop=0;
  f.classList.add('on');f.setAttribute('aria-hidden','false');document.body.classList.add('ficha-on');
  try{if(!(history.state&&history.state.passagem))history.pushState({passagem:1},'');}catch(e){}
}
function esconderPassagem(){
  scAberta=false;const f=document.getElementById('so-creditos');
  if(f){f.classList.remove('on');f.setAttribute('aria-hidden','true');}
  if(!fichaId)document.body.classList.remove('ficha-on');
}
function fecharPassagem(){if(!scAberta)return;esconderPassagem();try{if(history.state&&history.state.passagem)history.back();}catch(e){}}
window.addEventListener('popstate',()=>{if(scAberta&&!(history.state&&history.state.passagem))esconderPassagem();});
function scMarcar(id,v){scSel[id]=!!v;renderPassagem();}
function scEsc(id){return scEscolha[id]||(scEscolha[id]={});}
function scTipo(id,v){scEsc(id).partAntigas=v===''?'':Math.max(0,Number(v)||0);renderPassagem();}
function scCorrigir(id){
  const e=scEsc(id),alvo={};
  CAMPOS_CRED.forEach(cp=>{const el=document.getElementById('sc-'+cp+'-'+id);if(el&&el.value!=='')alvo[cp]=el.value;});
  const mo=document.getElementById('sc-motivo-'+id);
  if(Object.keys(alvo).length&&!(mo&&mo.value.trim())){toast('Escreva o motivo da correção (fica no extrato).');return;}
  e.alvo=alvo;e.motivo=mo?mo.value:'';renderPassagem();
}
function scLimparCorrecao(id){const e=scEsc(id);delete e.alvo;delete e.motivo;renderPassagem();}
function renderPassagem(){
  const box=document.getElementById('sc-corpo'),pe=document.getElementById('sc-pe');if(!box)return;
  if(creditosUnicos()){
    const U=DB.creditosUnicos,n=(U.alunos||[]).length;
    box.innerHTML='<div class="rm-intro">✅ <b>Só créditos desde '+esc(String(U.em||'').split('-').reverse().join('/'))+'.</b> '
      +fmtCred(n)+' aluno(s) passaram. Tudo é crédito: a aula não feita continua como crédito, e cada crédito vale 6 meses.'
      +'<br>O extrato de cada aluno mostra a passagem. Se algo ficou errado, corrija no cadastro do aluno (fica no extrato).</div>';
    if(pe)pe.innerHTML='<button class="fic-b" onclick="desfazerPassagem()">↩︎ Desfazer a passagem</button>';
    return;
  }
  const L=scLinhas(),sel=L.filter(x=>scSel[x.a.id]!==false);
  const nAt=L.filter(x=>x.avisos.length||x.precisaTipo).length,antigas=credExato(L.reduce((t,x)=>t+x.totViram,0));
  let h='<div class="rm-intro">A partir de <b>'+esc(nomeMesKey(mesReal()).split('/')[0])+'</b> tudo é <b>crédito</b>: a aula não feita no mês continua como crédito na virada e vale 6 meses. '
    +'Confira cada aluno; corrija o número final se precisar. O app salva uma versão antes e você pode desfazer.'
    +'<div class="rm-chips"><span>'+L.length+' alunos</span><span>'+fmtCred(antigas)+' aulas antigas viram crédito</span>'
    +(nAt?'<span class="at">⚠️ '+nAt+(nAt===1?' pede':' pedem')+' atenção</span>':'')+'</div></div>';
  h+=L.map(x=>{
    const a=x.a,id=a.id,idJs=argJs(id),on=scSel[id]!==false,e=scEscolha[id]||{};
    let t='<div class="rm-row'+((x.avisos.length||x.precisaTipo)?' at':'')+(on?'':' off')+'">'
      +'<label class="rm-chk"><input type="checkbox" '+(on?'checked':'')+' onchange="scMarcar(\''+idJs+'\',this.checked)"></label>'
      +'<div class="rm-info"><div class="rm-nome">'+rmNomeLink(a)+'</div>'
      +'<div class="rm-l">Hoje: <b>'+esc(scSaldoTxt(x.hoje,true))+'</b></div>'
      +'<div class="rm-l">Fica: <b>'+esc(scSaldoTxt(x.para))+'</b>'+(scLotesTxt(x.lotes)?' <small>('+esc(scLotesTxt(x.lotes))+')</small>':'')+'</div>'
      +'<div class="rm-l">Pacote: '+esc(scPacoteTxt(a))+'</div>';
    if(!x.dest&&x.totViram>0)t+='<div class="rm-l">Das '+fmtCred(x.totViram)+' aulas antigas, quantas são <b>particulares</b>? '
      +'<input type="number" min="0" max="'+x.totViram+'" step="1" inputmode="numeric" style="width:64px" id="sc-tipo-'+esc(id)+'" value="'+esc(e.partAntigas==null?'':e.partAntigas)+'" onchange="scTipo(\''+idJs+'\',this.value)"> <small>o resto é em grupo</small></div>';
    x.avisos.forEach(v=>{t+='<div class="rm-aviso">'+esc(v)+'</div>';});
    if(Object.keys(x.corr).length)t+='<div class="rm-aviso">✏️ Corrigido por você'+(x.motivo?': '+esc(x.motivo):'')+'</div><div class="rm-esc"><button onclick="scLimparCorrecao(\''+idJs+'\')">Tirar a correção</button></div>';
    t+='<details class="sc-corr"><summary>Corrigir o número final</summary><div class="rm-l">'
      +CAMPOS_CRED.map(cp=>'<label style="display:inline-block;margin:4px 8px 4px 0">'+(cp==='locCred'?'Locação (h)':cp==='credGrupo'?'Grupo':'Particular')+' <input type="number" step="0.5" inputmode="decimal" style="width:64px" id="sc-'+cp+'-'+esc(id)+'" placeholder="'+esc(fmtCred(x.para[cp]))+'" value="'+esc(e.alvo&&e.alvo[cp]!=null?e.alvo[cp]:'')+'"></label>').join('')
      +'<br><input type="text" maxlength="80" style="width:100%;margin-top:6px" id="sc-motivo-'+esc(id)+'" placeholder="Motivo (ex.: pagou 4, fez 2)" value="'+esc(e.motivo||'')+'">'
      +'</div><div class="rm-esc"><button onclick="scCorrigir(\''+idJs+'\')">Usar estes números</button></div></details>';
    return t+'</div></div>';
  }).join('');
  if(!L.length)h+='<div class="rm-intro">Nenhum aluno com crédito ou aula antiga guardada.</div>';
  box.innerHTML=h;
  const falta=sel.filter(x=>x.precisaTipo).length;
  if(pe)pe.innerHTML='<button class="fic-b prim" '+(sel.length&&!falta?'':'disabled')+' onclick="passarParaCreditos()">🧮 '
    +(falta?'Falta o tipo das aulas antigas de '+falta+' aluno(s)':'Passar '+sel.length+' aluno'+(sel.length===1?'':'s')+' para só créditos')+'</button>';
}
async function passarParaCreditos(){
  if(!ehDono()||scSalvando)return;
  if(creditosUnicos()){toast('Já está em só créditos');return;}
  if(_conflitoNuvem){toast('Outra sessão alterou os dados. Confira as diferenças (Mais → Segurança e dados) antes de passar para só créditos.');return;}
  const L=scLinhas().filter(x=>scSel[x.a.id]!==false);
  if(!L.length)return;
  if(L.some(x=>x.precisaTipo)){toast('Falta dizer o tipo das aulas antigas de quem faz particular e grupo.');return;}
  const antigas=credExato(L.reduce((t,x)=>t+x.totViram,0)),corr=L.filter(x=>Object.keys(x.corr).length).length;
  if(!confirm('Passar '+L.length+' aluno(s) para só créditos?\n\n· '+fmtCred(antigas)+' aula(s) antiga(s) guardada(s) viram crédito, com a data de origem\n· a sobra de cada pacote continua como crédito'
    +(corr?'\n· '+corr+' correção(ões) suas, com motivo no extrato':'')+'\n\nUma versão será salva antes. Dá para desfazer depois.'))return;
  scSalvando=true;
  try{
    const antes=JSON.stringify(DB),banco=DB,nuvem={espaco:espacoCadastro(),nuvemMuda:!!_nuvemMuda};
    let ok=false;try{ok=await guardarVersoes(antes);}catch(e){ok=false;}
    if(!ok||DB!==banco||JSON.stringify(DB)!==antes){toast('A cópia não foi confirmada ou os dados mudaram. Nada foi alterado. Abra de novo e confira.');return;}
    if(_conflitoNuvem||(_nuvemMuda&&!nuvem.nuvemMuda)||nuvem.espaco!==espacoCadastro()){toast('A nuvem mudou durante a cópia. Nada foi alterado. Confira os dados e abra de novo.');return;}
    const R='passagem-'+Date.now();
    L.forEach(x=>{
      const a=x.a;
      if(x.hoje.repos)mover(a,'repos',-x.hoje.repos,'Passagem para só créditos',R,true);
      ['creditos','credGrupo'].forEach(cp=>{if(x.parte[cp])mover(a,cp,x.parte[cp],'Aulas antigas guardadas viraram crédito',R,true);});
      CAMPOS_CRED.forEach(cp=>{const d=credExato(x.para[cp]-(Number(a[cp])||0));
        if(d)mover(a,cp,d,x.corr[cp]!=null?('Correção na passagem'+(x.motivo?': '+x.motivo:'')):'Passagem para só créditos',R,true);});
      a.lotesCred=x.lotes;
    });
    DB.creditosUnicos={desde:mesReal(),ts:Date.now(),em:dKey(new Date()),ref:R,alunos:L.map(x=>x.a.id)};
    logAct('Passagem para só créditos: '+L.length+' aluno(s), '+fmtCred(antigas)+' aula(s) antiga(s) viraram crédito');
    persist();renderAll();renderPassagem();
    toast('🧮 Pronto: '+L.length+' aluno(s) só com créditos');
  }finally{scSalvando=false;}
}
async function desfazerPassagem(){
  const U=DB.creditosUnicos;if(!U||!ehDono())return;
  const depois=(DB.movs||[]).filter(m=>(Number(m.ts)||0)>U.ts&&CAMPOS_CRED.includes(m.campo)).length;
  if(!confirm('Desfazer a passagem para só créditos?\n\nOs saldos voltam a ser créditos + aulas antigas separados, como antes.'
    +(depois?'\n\n⚠️ Já houve '+depois+' movimento(s) de crédito depois da passagem (aulas, renovações). Eles continuam valendo.':'')
    +'\n\nUma versão será salva antes.'))return;
  let ok=false;try{ok=await guardarVersoes(JSON.stringify(DB));}catch(e){ok=false;}
  if(!ok){toast('A cópia não foi confirmada. Nada foi alterado.');return;}
  (DB.movs||[]).filter(m=>m.ref===U.ref).slice().reverse().forEach(m=>{
    const a=DB.alunos.find(x=>x.id===m.alunoId);if(a)mover(a,m.campo,-(Number(m.delta)||0),'Passagem para só créditos desfeita',U.ref+'-desfeita',true);});
  (DB.alunos||[]).forEach(a=>{delete a.lotesCred;});
  delete DB.creditosUnicos;
  logAct('Passagem para só créditos desfeita');
  persist();renderAll();renderPassagem();toast('Passagem desfeita: créditos e aulas antigas como antes');
}
/* ===== Renovar o mês (todos de uma vez) =====
   A conta que era feita na mão, aluno por aluno, numa tela só:
   · aulas do mês = o que está na AGENDA do mês (mês de 5 semanas = 5 aulas,
     e a 5ª entra no valor), ou o pacote do cadastro se não houver agenda;
   · tudo que não foi feito no mês vira reposição;
   · reposição com mais de 4 meses vence.
   Nada muda até você tocar em "Renovar". Cada aluno passa pelos mesmos passos
   e pelos mesmos nomes no extrato que o "Renovar créditos do mês" da ficha —
   a conferência e o extrato leem igual. Antes de aplicar, a versão atual é
   guardada (Versões salvas). */
let rmSel={}, rmEscolha={}, rmFeitos=null, rmAberta=false, rmAgCache={}, rmDebito={}, rmExtra={};
/* As aulas do aluno no mês, com dia e hora — mesmas regras de contarAulasAluno
   (sem reposição, locação, torneio, bloqueio e compromisso). */
function aulasDoMesLista(a,ano,mes){
  const out=[];if(!a)return out;
  const cur=new Date(ano,mes,1), fim=new Date(ano,mes+1,0).getDate();
  for(let d=1;d<=fim;d++){
    cur.setFullYear(ano,mes,d);
    HORAS.forEach(h=>{
      entriesFor(cur,h).forEach(e=>{
        if(e.origem==='compromisso'||e.alunoId!==a.id||e.repo)return;
        if(e.tipo==='aula'||e.tipo==='personal'||e.tipo==='grupo')out.push({dia:d,dow:cur.getDay(),hora:h,tipo:e.tipo});
      });
    });
  }
  return out;
}
/* "Ter 16:00 — 4, 11, 18, 25" — uma linha por horário fixo. */
function datasDoMesTexto(lista){
  const g={},ordem=[];
  lista.forEach(x=>{const k=x.dow+'|'+x.hora;if(!g[k]){g[k]=[];ordem.push(k);}g[k].push(x.dia);});
  ordem.sort((p,q)=>{const a=p.split('|'),b=q.split('|');return ((+a[0]+6)%7)-((+b[0]+6)%7)||a[1].localeCompare(b[1]);});
  return ordem.map(k=>{const p=k.split('|');return DIASEM_CURTO[+p[0]]+' '+p[1]+' — '+g[k].join(', ');});
}
/* Só créditos (João, 28/11): o mês com mais aulas na agenda do que o pacote (5ª
   semana, aula marcada a mais) usa primeiro o crédito guardado; o que faltar
   entra na renovação como aula a mais, pelo valor de 1 aula do pacote
   (mensalidade ÷ aulas do pacote; no particular + grupo, o valor da aula de
   cada tipo). A mensalidade do cadastro não muda: só o valor deste mês. */
/* Crédito que as aulas DESTE mês já gastaram antes da renovação (✓ e falta
   descontados; devolução entra de volta). A conta da aula a mais é do mês
   inteiro: o guardado que pagou a aula do dia 2 também cobre o mês. Sem isto,
   renovar depois de algumas aulas fazia o guardado sumir da conta e o app
   sugeria cobrar uma aula a mais que o aluno não devia (conferência de 30/11). */
function usadoNoMesAntesDaRenovacao(a,campo){
  const mk=mesReal();
  const v=-movsDe(a.id,campo).filter(m=>{const r=String(m.ref||'');return /^\d{4}-\d{2}-\d{2}\|/.test(r)&&r.slice(0,7)===mk;})
    .reduce((t,m)=>t+(Number(m.delta)||0),0);
  return Math.max(0,credExato(v));
}
function aulasAMaisDoMes(a,ag,c,g){
  const z={qtd:0,valor:0,porCampo:{creditos:0,credGrupo:0},aulasMes:ag?ag.total:0,incluidas:0,guardados:0,unit:0};
  if(!creditosUnicos()||!a||!ag||!(ag.total>0)||temFamilia(a))return z;
  /* saldo do começo do mês = saldo de agora + o que as aulas deste mês já gastaram */
  c=credExato((Number(c)||0)+usadoNoMesAntesDaRenovacao(a,'creditos'));
  g=credExato((Number(g)||0)+usadoNoMesAntesDaRenovacao(a,'credGrupo'));
  const p=Number(a.plano)||0,pg=Number(a.planoGrupo)||0,mens=Number(a.mensalidade)||0;
  if(ehMisto(a)){
    const xp=Math.max(0,credExato(ag.part-p-Math.max(0,c))),xg=Math.max(0,credExato(ag.grupo-pg-Math.max(0,g)));
    const v=xp*precoAulaCadastro(a)+xg*grupoPrecoAula(a.grupoTipo||'Dupla');
    return {qtd:credExato(xp+xg),valor:Math.round(v*100)/100,porCampo:{creditos:xp,credGrupo:xg},aulasMes:ag.total,incluidas:p+pg,guardados:Math.max(0,c)+Math.max(0,g),unit:0};
  }
  const incl=p+pg;if(incl<=0)return z;
  const campo=campoDoPacote(a)||'creditos',guard=Math.max(0,campo==='credGrupo'?g:c);
  const x=Math.max(0,credExato(ag.total-incl-guard)),unit=Math.round(mens/incl*100)/100;
  const porCampo={creditos:0,credGrupo:0};porCampo[campo]=x;
  return {qtd:x,valor:Math.round(x*unit*100)/100,porCampo,aulasMes:ag.total,incluidas:incl,guardados:guard,unit};
}
function rmExtraUsar(id,qual){rmExtra[id]=qual;renderRenovaMes();}
/* Grava o valor deste mês com a aula a mais, sem mexer na mensalidade do cadastro. */
function gravarValorDoMesComExtra(a,extra){
  if(!extra||!(extra.valor>0))return;
  const mk=mesReal(),base=valorCombinadoEm(a,mk)??(Number(a.mensalidade)||0);
  if(!a.valoresMensais)a.valoresMensais={};
  a.valoresMensais[mk]=(centavosPagamento(base)+centavosPagamento(extra.valor))/100;
  a.aulasAMais=Object.assign({},a.aulasAMais,{[mk]:{qtd:extra.qtd,valor:extra.valor}});
  try{atualizarSituacaoExata(a,mk);}catch(e){}
}
function rmLinha(a){
  const hoje=new Date();
  const ag=rmAgCache[a.id]||(rmAgCache[a.id]=mensalidadeDaAgenda(a,hoje.getFullYear(),hoje.getMonth()));
  const uni=unificado(a);
  let p=Number(a.plano)||0, pg=Number(a.planoGrupo)||0;
  const mens=Number(a.mensalidade)||0;
  let c=saldo(a,'creditos'), g=saldo(a,'credGrupo');
  const r=saldo(a,'repos');
  const grupoSo=ehGrupoTipo(a.tipo);
  /* Quem só faz grupo e tem o pacote em "planoGrupo" recebe no saldo de grupo,
     que é de onde a aula dele sai — pôr no "plano" o transformava em misto. */
  const soGrupoPG=grupoSo&&pg>0&&p===0;
  const temAg=ag.total>0;
  let agP=grupoSo?(soGrupoPG?0:ag.grupo):ag.part, agPG=grupoSo?(soGrupoPG?ag.grupo:0):((pg>0||ag.grupo>0)?ag.grupo:pg);
  if(uni){p=p+pg;pg=0;c=c+g;g=0;agP=ag.total;agPG=0;}
  const soCredR=creditosUnicos();
  const difere=!soCredR&&temAg&&(agP!==p||agPG!==pg||(!temFamilia(a)&&ag.valor!==mens));
  const fam=temFamilia(a);
  const usa=(temAg&&!soCredR)?(rmEscolha[a.id]||(fam?'pacote':'agenda')):'pacote';
  const porSemana=vezesPorSemana(a),pacoteSemana=porSemana*4,dicaSemana=soCredR&&porSemana>0&&!ehMisto(a)&&pacoteSemana!==(p+pg);
  const novo=(usa==='agenda')?{p:agP,pg:agPG,mens:fam?mens:ag.valor}:{p,pg,mens};
  const jaRenov=renovacoesDoMes(a).length>0, ajusteManual=ajusteManualRenovacao(a);
  const soCred=creditosUnicos();                       // só créditos: nada vira reposição
  const venc=soCred?0:reposVencidas(a);
  const sobra=(jaRenov||soCred)?0:Math.max(0,c)+(novo.pg>0?Math.max(0,g):0);
  const reposDepois=r-venc+sobra;
  /* Aula feita além do pacote e ainda não paga: sai da renovação, a não ser
     que o João marque "já cobrei à parte" nesta linha (19/10). */
  const deve=c<0?-c:0, devG=(novo.pg>0&&g<0)?-g:0, descontar=rmDebito[a.id]!=='cobrado';
  const extraSug=soCred&&usa==='pacote'?aulasAMaisDoMes(a,ag,c,g):null;
  const extra=extraSug&&extraSug.qtd>0&&rmExtra[a.id]!=='nao'?extraSug:{qtd:0,valor:0,porCampo:{creditos:0,credGrupo:0}};
  const cFinal=soCred?((c<0&&!descontar?0:c)+novo.p+extra.porCampo.creditos):novo.p-(descontar?deve:0);
  const gDep=novo.pg>0?(soCred?((g<0&&!descontar?0:g)+novo.pg+extra.porCampo.credGrupo):novo.pg-(descontar?devG:0)):credExato(g+(soCred?extra.porCampo.credGrupo:0));
  const valorMes=credExato(novo.mens+extra.valor);
  const devia=c<0||g<0?(devidoExtraPart(a)+devidoExtraGrupo(a)):0;
  let bloqueio=null;
  if(jaRenov)bloqueio='já renovado neste mês — saldos preservados';
  else if(ajusteManual)bloqueio='ajuste manual neste mês — confira antes de renovar';
  else if(novo.p+novo.pg<=0)bloqueio='sem pacote no cadastro e sem aula na agenda';
  else{
    const dispAnt=Math.max(0,c)+Math.max(0,g)+(r-venc), dispDep=Math.max(0,cFinal)+Math.max(0,gDep)+reposDepois;
    if(dispDep<dispAnt)bloqueio='ficaria com menos aulas do que tem hoje — confira o cadastro';
  }
  const atencao=!bloqueio&&(difere||(!temAg&&!soCredR)||devia>0||dicaSemana);
  return {a,ag,temAg,difere,usa,novo,p,pg,mens,c,g,r,venc,sobra,reposDepois,gDep,cFinal,deve,devG,descontar,devia,bloqueio,atencao,grupoSo,uni,soGrupoPG,jaRenov,ajusteManual,soCred,porSemana,pacoteSemana,dicaSemana,extraSug,extra,valorMes};
}
function rmLinhas(){
  return (DB.alunos||[]).filter(ehAtivoAluno).filter(a=>perfilDe(a)!=='torneio').filter(saldoProprio).map(rmLinha)
    .sort((x,y)=>(!!y.atencao-!!x.atencao)||(!!x.bloqueio-!!y.bloqueio)||x.a.nome.localeCompare(y.a.nome));
}
/* Em Renovar o mês, o nome abre a ficha do aluno por cima da lista; fechar a
   ficha volta para a lista com as mesmas marcações. Só navegação. */
function rmNomeLink(a){return '<span class="rm-link" role="button" onclick="abrirFicha(\''+argJs(a.id)+'\')">'+esc(a.nome)+' ›</span>';}
function abrirRenovaMes(){
  if(precisaPassagem()){avisarPassagem();return;}
  rmSel={};rmEscolha={};rmFeitos=null;rmAgCache={};rmDebito={};rmExtra={};
  rmLinhas().forEach(x=>{rmSel[x.a.id]=!x.bloqueio;});
  const f=document.getElementById('renova-mes');if(!f)return;
  rmAberta=true;renderRenovaMes();
  ajustarTopoFicha('renova-mes');f.scrollTop=0;
  f.classList.add('on');f.setAttribute('aria-hidden','false');document.body.classList.add('ficha-on');
  try{if(!(history.state&&history.state.renova))history.pushState({renova:1},'');}catch(e){}
}
function esconderRenovaMes(){
  rmAberta=false;
  const f=document.getElementById('renova-mes');
  if(f){f.classList.remove('on');f.setAttribute('aria-hidden','true');}
  if(!fichaId)document.body.classList.remove('ficha-on');
}
function fecharRenovaMes(){
  if(!rmAberta)return;
  esconderRenovaMes();
  try{if(history.state&&history.state.renova)history.back();}catch(e){}
}
// Voltar da ficha preserva a renovação e suas marcações.
window.addEventListener('popstate',()=>{if(rmAberta&&!(history.state&&history.state.renova))esconderRenovaMes();});
function rmMarcar(id,v){rmSel[id]=!!v;renderRenovaMes();}
function rmUsar(id,qual){rmEscolha[id]=qual;renderRenovaMes();}
function rmDebitoUsar(id,qual){rmDebito[id]=qual;renderRenovaMes();}
function rmQtdTxt(n,pg,grupoSo){
  if(grupoSo)return fmtCred(n)+' aula(s) em grupo';
  return fmtCred(n)+' aula(s)'+(pg>0?(' + '+fmtCred(pg)+' em grupo'):'');
}
function renderRenovaMes(){
  const box=document.getElementById('rm-corpo');if(!box)return;
  const hoje=new Date(), nomeMes=MESES[hoje.getMonth()];
  if(rmFeitos){renderRenovaEnvio(box,nomeMes);return;}
  const L=rmLinhas();
  const sel=L.filter(x=>!x.bloqueio&&rmSel[x.a.id]);
  const nAt=L.filter(x=>x.atencao).length, nBl=L.filter(x=>x.bloqueio).length;
  let h='<div class="rm-intro"><b>'+nomeMes+'</b> · confira e renove de uma vez. Marque somente quem ainda precisa renovar. Desmarcados e já renovados ficam sem alteração.'
    +'<div class="rm-chips"><span>'+L.length+' ativos</span>'
    +(nAt?'<span class="at">⚠️ '+nAt+(nAt===1?' pede':' pedem')+' atenção</span>':'')
    +(nBl?'<span class="bl">🔒 '+nBl+' fora</span>':'')+'</div></div>';
  h+=L.map(x=>{
    const a=x.a, id=a.id, on=!x.bloqueio&&rmSel[id];
    const valorMuda=x.novo.mens!==x.mens;
    let t='<div class="rm-row'+(x.bloqueio&&!x.ajusteManual?' bloq':'')+((x.atencao||x.ajusteManual)?' at':'')+((on||x.ajusteManual)?'':' off')+'">';
    t+=x.bloqueio?'<span class="rm-chk dis">🔒</span>'
      :'<label class="rm-chk"><input type="checkbox" '+(on?'checked':'')+' onchange="rmMarcar(\''+id+'\',this.checked)"></label>';
    t+='<div class="rm-info"><div class="rm-nome">'+rmNomeLink(a)+'<b>'+fmt(x.soCred?x.valorMes:x.novo.mens)+'</b></div>';
    if(x.bloqueio){
      t+='<div class="rm-aviso">'+esc(x.bloqueio)+'</div>';
      if(x.ajusteManual)t+='<div class="rm-esc"><button onclick="rmConfirmarManual(\''+argJs(id)+'\')">✓ Já renovei manualmente</button>'
        +'<button onclick="rmLiberarCorrecao(\''+argJs(id)+'\')">Foi só correção · conferir renovação</button></div>';
      t+='</div></div>';return t;
    }
    if(!x.soCred)t+='<div class="rm-l">'+(x.temAg?('📅 '+x.ag.total+' aula(s) na agenda de '+nomeMes):'📅 sem horário fixo na agenda — usa o pacote do cadastro')
      +(x.temAg&&(x.ag.total!==x.p+x.pg)?' <span class="rm-dif">· cadastro: '+fmtCred(x.p+x.pg)+'</span>':'')+'</div>';
    if(x.difere)t+='<div class="rm-esc">'
      +'<button class="'+(x.usa==='agenda'?'on':'')+'" onclick="rmUsar(\''+id+'\',\'agenda\')">Agenda · '+fmtCred(x.ag.total)+' · '+fmt(x.ag.valor)+'</button>'
      +'<button class="'+(x.usa==='pacote'?'on':'')+'" onclick="rmUsar(\''+id+'\',\'pacote\')">Cadastro · '+fmtCred(x.p+x.pg)+' · '+fmt(x.mens)+'</button></div>';
    if(x.soCred){
      /* Só créditos: o pacote soma ao que sobrou; nenhuma linha de reposição. */
      t+='<div class="rm-l">Pacote: <b>'+(ehMisto(a)?fmtCred(x.novo.p)+' particulares + '+fmtCred(x.novo.pg)+' em grupo':fmtCred(x.novo.p+x.novo.pg)+' aulas')+'</b> · '+fmt(x.novo.mens)+' <small>(o que ele escolheu; os créditos guardados não mudam o valor)</small></div>';
      if(x.dicaSemana)t+='<div class="rm-aviso">📅 A agenda tem '+x.porSemana+'x por semana (pacote de '+x.pacoteSemana+'). Se ele mudou o pacote, troque no cadastro antes de renovar.</div>';
      const xs=x.extraSug;
      if(xs&&xs.aulasMes>xs.incluidas){
        if(xs.qtd>0)t+='<div class="rm-aviso">📅 '+nomeMes+' tem '+fmtCred(xs.aulasMes)+' aulas na agenda: '+fmtCred(xs.incluidas)+' do pacote'
          +(xs.guardados>0?' + '+fmtCred(xs.guardados)+' com crédito guardado':'')+' + <b>'+fmtCred(xs.qtd)+' a mais</b> ('+fmt(xs.valor)+').'
          +(x.extra.qtd>0?' Este mês: <b>'+fmt(x.valorMes)+'</b>.':' Você escolheu não cobrar agora.')+'</div>'
          +'<div class="rm-esc"><button class="'+(x.extra.qtd>0?'on':'')+'" onclick="rmExtraUsar(\''+argJs(id)+'\',\'cobrar\')">Cobrar a aula a mais · '+fmt(xs.valor)+'</button>'
          +'<button class="'+(x.extra.qtd>0?'':'on')+'" onclick="rmExtraUsar(\''+argJs(id)+'\',\'nao\')">Não cobrar agora</button></div>';
        else t+='<div class="rm-l">📅 '+nomeMes+' tem '+fmtCred(xs.aulasMes)+' aulas na agenda: as que passam do pacote usam crédito guardado.</div>';
      }
      const gLinha=x.novo.pg>0||(x.g&&!x.grupoSo);
      t+='<div class="rm-l">Créditos <b>'+fmtCred(x.grupoSo&&x.soGrupoPG?x.g:x.c)+' → '+fmtCred(x.grupoSo&&x.soGrupoPG?x.gDep:x.cFinal)+'</b> <small>(+'+fmtCred(x.grupoSo&&x.soGrupoPG?x.novo.pg:x.novo.p)+' do pacote'
        +((x.grupoSo&&x.soGrupoPG?x.extra.porCampo.credGrupo:x.extra.porCampo.creditos)>0?' + '+fmtCred(x.grupoSo&&x.soGrupoPG?x.extra.porCampo.credGrupo:x.extra.porCampo.creditos)+' a mais':'')+'; o que sobrou continua)</small>'
        +(valorMuda&&!x.difere?' · valor '+fmt(x.mens)+' → '+fmt(x.novo.mens):'')+'</div>';
      if(gLinha&&!(x.grupoSo&&x.soGrupoPG))t+='<div class="rm-l">Créditos em grupo <b>'+fmtCred(x.g)+' → '+fmtCred(x.gDep)+'</b></div>';
    }else{
    t+='<div class="rm-l">Recebe <b>'+rmQtdTxt(x.cFinal,x.novo.pg>0?x.gDep:0,x.grupoSo)+'</b>'+((x.deve||x.devG)&&x.descontar?' <small>('+rmQtdTxt(x.novo.p,x.novo.pg,x.grupoSo)+' − '+fmtCred(x.deve+x.devG)+' já feita(s))</small>':'')+(valorMuda&&!x.difere?' · valor '+fmt(x.mens)+' → '+fmt(x.novo.mens):'')+'</div>';
    t+='<div class="rm-l">🔁 Reposições <b>'+fmtCred(x.r)+' → '+fmtCred(x.reposDepois)+'</b>'
      +((x.sobra||x.venc)?' <small>('+[x.sobra?'+'+fmtCred(x.sobra)+' não feita(s)':'',x.venc?'−'+fmtCred(x.venc)+' vencida(s)':''].filter(Boolean).join(', ')+')</small>':'')+'</div>';
    }
    t+='<div class="rm-esc"><button onclick="rmConfirmarManual(\''+argJs(id)+'\')">✓ Já renovei manualmente · manter saldos</button></div>';
    if(x.deve||x.devG)t+='<div class="rm-aviso">⚠️ Fez '+fmtCred(x.deve+x.devG)+' aula(s) além do pacote, ainda não paga(s). '
      +(x.descontar?'Saem desta renovação.':'Você marcou que já cobrou à parte: renova o pacote cheio.')+'</div>'
      +'<div class="rm-esc"><button class="'+(x.descontar?'on':'')+'" onclick="rmDebitoUsar(\''+argJs(id)+'\',\'descontar\')">Descontar da renovação</button>'
      +'<button class="'+(x.descontar?'':'on')+'" onclick="rmDebitoUsar(\''+argJs(id)+'\',\'cobrado\')">Já cobrei à parte · '+fmt(x.devia)+'</button></div>';
    t+='</div></div>';
    return t;
  }).join('');
  box.innerHTML=h;
  const pe=document.getElementById('rm-pe');
  if(pe)pe.innerHTML='<button class="fic-b prim" '+(sel.length?'':'disabled')+' onclick="rmAplicar()">🔄 Renovar '+sel.length+' aluno'+(sel.length===1?'':'s')+'</button>';
}
function rmAplicarUm(x){
  const atual=DB.alunos.find(a=>a.id===x.a.id);
  if(!atual||!ehAtivoAluno(atual)||perfilDe(atual)==='torneio')return {ok:false,erro:'aluno fora da renovação'};
  x=rmLinha(atual);
  if(x.bloqueio)return {ok:false,erro:x.bloqueio};
  const a=x.a, antes=JSON.stringify(a), nMovs=(DB.movs||[]).length;
  try{
    if(x.venc>0&&!x.soCred)purgarReposVencidas(a);
    if(x.uni&&saldo(a,'credGrupo')!==0)juntarGrupo(a);
    if(x.usa==='agenda'&&x.temAg){
      if(x.uni){
        if((Number(a.planoGrupo)||0)>0&&!(Number(a.plano)||0))a.planoGrupo=x.novo.p; else a.plano=x.novo.p;
      }else if(x.soGrupoPG){a.planoGrupo=x.novo.pg;}
      else{a.plano=x.novo.p;if(!x.grupoSo)a.planoGrupo=x.novo.pg;}
      a.mensalidade=x.novo.mens;atualizarValorCombinadoAtual(a);
    }
    if(x.soCred){
      /* Só créditos: o pacote entra por cima do que sobrou. Aula a mais ainda
         não paga (saldo negativo) sai do pacote novo, a não ser que o João
         tenha marcado que já cobrou à parte. */
      const cAnt=saldo(a,'creditos');
      if(cAnt<0&&!x.descontar)mover(a,'creditos',-cAnt,'Aula a mais já cobrada à parte');
      if(x.novo.p)mover(a,'creditos',x.novo.p,'Renovação do mês');
      if(x.novo.pg>0){const gAnt=saldo(a,'credGrupo');
        if(gAnt<0&&!x.descontar)mover(a,'credGrupo',-gAnt,'Aula a mais já cobrada à parte');
        mover(a,'credGrupo',x.novo.pg,'Renovação do mês (grupo)');}
      if(x.extra.porCampo.creditos)mover(a,'creditos',x.extra.porCampo.creditos,'Aula a mais do mês (cobrada junto)');
      if(x.extra.porCampo.credGrupo)mover(a,'credGrupo',x.extra.porCampo.credGrupo,'Aula a mais do mês (cobrada junto)');
      gravarValorDoMesComExtra(a,x.extra);
    }else{
    if(x.sobra>0)mover(a,'repos',x.sobra,'Sobra do mês virou reposição');
    const cAnt=saldo(a,'creditos');
    if(cAnt!==0&&!(x.descontar&&cAnt<0))mover(a,'creditos',-cAnt,(cAnt>0&&x.sobra>0)?'Virada de mês — sobra convertida':'Saldo anterior zerado na renovação');
    mover(a,'creditos',x.novo.p,'Renovação do mês');
    if(x.novo.pg>0){
      const gAnt=saldo(a,'credGrupo');
      if(gAnt!==0&&!(x.descontar&&gAnt<0))mover(a,'credGrupo',-gAnt,(gAnt>0&&x.sobra>0)?'Virada de mês — sobra convertida':'Saldo de grupo anterior zerado na renovação');
      mover(a,'credGrupo',x.novo.pg,'Renovação do mês (grupo)');
    }
    }
    const ok=saldo(a,'creditos')===x.cFinal&&saldo(a,'credGrupo')===x.gDep&&Math.abs(saldo(a,'repos')-x.reposDepois)<1e-9;
    if(!ok)throw new Error('saldo não bateu com a prévia');
  }catch(e){
    const idx=DB.alunos.indexOf(a);if(idx>=0)DB.alunos[idx]=Object.assign(a,JSON.parse(antes));
    if(DB.movs)DB.movs.length=nMovs;
    return {ok:false,erro:(e&&e.message)||String(e)};
  }
  if(!ehDependenteFamilia(a)&&a.ultimoPago!==mesReal())a.status='pendente';
  limparDifNaRenovacao(a);
  a.ultimaRenovacao={mes:mesReal(),origem:'lote',ts:Date.now(),creditos:x.cFinal,credGrupo:x.gDep,repos:x.reposDepois};
  return {ok:true};
}
function rmAplicar(){
  if(precisaPassagem()){avisarPassagem();return;}
  const L=rmLinhas().filter(x=>!x.bloqueio&&rmSel[x.a.id]);
  if(!L.length)return;
  const nomeMes=MESES[new Date().getMonth()];
  const tot=L.reduce((s,x)=>s+(x.soCred?x.valorMes:x.novo.mens),0), aulas=L.reduce((s,x)=>s+x.novo.p+x.novo.pg+(x.extra?x.extra.qtd:0),0), rep=L.reduce((s,x)=>s+x.sobra,0);
  if(!confirm('Renovar '+L.length+' aluno(s) para '+nomeMes+'?\n\n'
    +'· '+fmtCred(aulas)+' aulas no total\n'
    +(creditosUnicos()?'· o que sobrou de cada um continua como crédito\n':'· '+fmtCred(rep)+' aula(s) não feita(s) viram reposição\n')
    +'· mensalidades somando '+fmtRs(tot)+'\n\n'
    +'Fica tudo no extrato de cada aluno, e a versão de agora é guardada antes (Versões salvas).'))return;
  try{guardarVersoes(JSON.stringify(DB));}catch(e){}
  const feitos=[],falhas=[];
  L.forEach(x=>{const r=rmAplicarUm(x);(r.ok?feitos:falhas).push({id:x.a.id,nome:x.a.nome,erro:r.erro});});
  DB.mesCreditos=mesReal();                  // a virada deste mês está feita
  logAct('Renovar o mês ('+nomeMes+'): '+feitos.length+' aluno(s) renovado(s)'+(falhas.length?(' · '+falhas.length+' desfeito(s) por não bater'):''));
  persist();renderAll();
  rmFeitos={ids:feitos.map(x=>x.id),enviados:{}};
  renderRenovaMes();
  const f=document.getElementById('renova-mes');if(f)f.scrollTop=0;
  if(falhas.length)alert('🔒 '+falhas.length+' renovação(ões) foram desfeitas porque o resultado não bateu com a prévia:\n\n'
    +falhas.map(x=>'· '+x.nome+' ('+x.erro+')').join('\n')+'\n\nEsses alunos ficaram exatamente como estavam.');
  else toast('🔄 '+feitos.length+' aluno(s) renovados para '+nomeMes);
}
/* Mensagem do mês: o número exato de aulas, com as datas, e as reposições.
   Não fala em desconto — isso é decisão sua, caso a caso. */
function msgMesAluno(a){
  const hoje=new Date(), ano=hoje.getFullYear(), mes=hoje.getMonth();
  const lista=aulasDoMesLista(a,ano,mes);
  const pg=Number(a.planoGrupo)||0, c=saldo(a,'creditos'), g=saldo(a,'credGrupo');
  const r=saldo(a,'repos'), venc=reposVencendo(a);
  const qtd=ehGrupoTipo(a.tipo)?('*'+fmtCred(c)+'* aula(s) em grupo'):('*'+fmtCred(c)+'* aula(s)'+(pg>0?(' + *'+fmtCred(g)+'* em grupo'):''));
  const datas=datasDoMesTexto(lista);
  return 'Olá '+a.nome.split(' ')[0]+'! 🎾 Seu mês de '+MESES[mes]+' na JV Tênis:\n\n'
    +'📅 '+qtd+' no pacote'+(datas.length?(':\n'+datas.map(x=>'• '+x).join('\n')):'')
    +(creditosUnicos()?(vencimentoTxt(a)?'\n\n⏳ Créditos: '+vencimentoTxt(a)+' (os mais antigos são usados primeiro)':'')
      :'\n\n🔁 Reposições: *'+fmtCred(r)+'*'+(venc>0?(' ('+fmtCred(venc)+' vence(m) '+prazoReposTxt(a)+')'):''))
    +((Number(a.mensalidade)||0)>0?('\n💰 Mensalidade: *'+fmtRs(valorDoMes(a))+'*'):'')
    +'\n\nVocê confere tudo no app do aluno. Qualquer dúvida me chama! 😊';
}
function rmEnviar(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a||!a.tel)return;
  window.open('https://wa.me/'+foneWhats(a.tel)+'?text='+encodeURIComponent(msgMesAluno(a)),'_blank');
  if(rmFeitos){rmFeitos.enviados[id]=1;renderRenovaMes();}
}
function renderRenovaEnvio(box,nomeMes){
  const al=rmFeitos.ids.map(id=>DB.alunos.find(x=>x.id===id)).filter(Boolean);
  const env=Object.keys(rmFeitos.enviados).length, comTel=al.filter(a=>a.tel).length;
  let h='<div class="rm-intro">✅ <b>'+al.length+' aluno(s) renovados para '+nomeMes+'.</b><br>Agora mande a cada um o mês dele — as aulas com as datas'+(creditosUnicos()?' e os créditos.':' e as reposições.')
    +'<div class="rm-chips"><span>'+env+' de '+comTel+' enviadas</span></div></div>';
  h+=al.map(a=>{
    const feito=!!rmFeitos.enviados[a.id];
    const pg=Number(a.planoGrupo)||0;
    return '<div class="rm-row'+(feito?' off':'')+'"><span class="rm-chk dis">'+(feito?'✓':'📲')+'</span><div class="rm-info">'
      +'<div class="rm-nome">'+rmNomeLink(a)+'<b>'+fmt(valorDoMes(a))+'</b></div>'
      +'<div class="rm-l">'+rmQtdTxt(saldo(a,'creditos'),pg>0?saldo(a,'credGrupo'):0,ehGrupoTipo(a.tipo))+' · 🔁 '+fmtCred(saldo(a,'repos'))+' reposição(ões)</div>'
      +(a.tel?'<button class="fic-b wa rm-env" onclick="rmEnviar(\''+a.id+'\')">'+(feito?'Enviar de novo':'📲 Enviar no WhatsApp')+'</button>'
             :'<div class="rm-aviso">sem telefone no cadastro</div>')
      +'</div></div>';
  }).join('');
  box.innerHTML=h;
  const pe=document.getElementById('rm-pe');
  if(pe)pe.innerHTML='<button class="fic-b neutro" onclick="fecharRenovaMes()">Concluir</button>';
}

function enviarAcesso(id){
  const a=DB.alunos.find(x=>x.id===id);
  const msg=encodeURIComponent(`Olá ${a.nome.split(' ')[0]}! 🎾 Agora você pode acompanhar seu saldo de aulas, reposições e horários no app da Academia João Victor Tênis.\n\n🔑 Seu código de acesso: *${a.codigo}*\n\nÉ só abrir o App do Aluno e digitar esse código. Qualquer dúvida me chama!`);
  window.open(`https://wa.me/${foneWhats(a.tel)}?text=${msg}`,'_blank');
}
function enviarRenovacaoWa(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(!a.tel){toast('Sem telefone cadastrado para '+a.nome);return;}
  const nome=a.nome.split(' ')[0];
  const plano=Number(a.plano)||0;
  const isP=ehPersonalTipo(a.tipo);
  const planoTxt=plano>0?(isP?(a.tipo+' · '+plano+' treinos/mês'):(a.tipo+' · Flex '+plano+' — '+plano+' aulas/mês')):'sem pacote ativo';
  const msg=encodeURIComponent(
    'Olá '+nome+'! 🎾 Passando para combinar a *renovação da sua mensalidade* na JV Tênis.\n\n'
    +'📋 Plano atual: *'+planoTxt+'*'
    +(a.mensalidade?('\n💰 Mensalidade: *'+fmtRs(a.mensalidade)+'*'):'')
    +'\n\nVocê prefere *renovar do mesmo jeito* ou *mudar o número de aulas* do próximo mês? '
    +'Me responde aqui que eu já deixo tudo certo. 😊');
  window.open('https://wa.me/'+foneWhats(a.tel)+'?text='+msg,'_blank');
}
let filtroAluno='todos';
let focoRepos=false;
let focoDif=false;
/* Ativo = tem pacote contratado. a.arquivado, quando existe, manda na regra:
   é como o João corrige quem parou mas ficou com plano no cadastro, ou quem
   está sem pacote no momento mas continua na academia. */
/* Quem entra no fechamento. Fora os inativos e quem só joga torneio: torneio
   se paga por inscrição, não por mensalidade, então o fechamento dessa gente
   seria uma folha com zero aula e zero valor — e o nome na fila fazia parecer
   que faltava mandar o de alguém. */
function ehDoFechamento(a){
  return !ehDependenteFamilia(a)&&ehAtivoAluno(a)&&a.status!=='inativo'&&perfilDe(a)!=='torneio';
}
function ehAtivoAluno(a){
  if(!a)return false;
  if(a.arquivado===true)return false;
  if(a.arquivado===false)return true;
  return (Number(a.plano)||0)>0||(Number(a.planoGrupo)||0)>0||(Number(a.mensalidade)||0)>0;
}
function contagemAlunos(){
  const t=(DB.alunos||[]).length;
  const at=(DB.alunos||[]).filter(ehAtivoAluno).length;
  return {total:t,ativos:at,inativos:t-at};
}
function arquivarAluno(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(a.bancosSaldos&&Object.keys(a.bancosSaldos).length){toast('Transfira ou desvincule o saldo compartilhado antes de inativar o titular.');return;}
  const ativo=ehAtivoAluno(a);
  const r=responsavelFamilia(a);if(!ativo&&r&&!ehAtivoAluno(r)){toast('Reative o responsável '+r.nome+' antes de reativar o dependente.');return;}
  if(ativo&&dependentesFamilia(a).some(ehAtivoAluno)){toast('Transfira ou desvincule os dependentes ativos antes de inativar o responsável.');return;}
  if(ativo){
    if(!confirm('Marcar '+a.nome+' como INATIVO?\n\nEle continua no cadastro e com todo o histórico — só sai da conta de alunos ativos.'))return;
    /* Inativar não mexia na agenda: os fixos seguiam valendo e as aulas
       continuavam contando no Início e no gráfico. Agora o app pergunta (decisão
       do João em 19/10). Só encerra com o OK dele, guarda a versão antes e
       oferece desfazer. Hoje e o passado não mudam. */
    const fut=agendaFuturaDoAluno(a),nFut=fut.fx.length+fut.ev.length;
    const encerrar=nFut>0&&confirm(a.nome+' ainda tem na agenda, de amanhã em diante:\n'
      +linhasAgendaFutura(fut,8)
      +'\n\nEncerrar esses horários?\n\nOK = encerrar: '+(fut.fx.length?'os fixos param depois de hoje':'')+(fut.fx.length&&fut.ev.length?' e ':'')
      +(fut.ev.length?'as aulas marcadas de amanhã em diante saem da agenda':'')+'. O que já passou, e o dia de hoje, ficam como estão.'
      +'\nCancelar = deixar a agenda como está (ele fica inativo do mesmo jeito).');
    if(encerrar)guardarVersoes(JSON.stringify(DB));
    const arqAntes=a.arquivado;
    a.arquivado=true;logAct('Aluno marcado como inativo: '+a.nome);
    if(encerrar){
      const desf=encerrarAgendaFutura(a);
      logAct('Horários encerrados ao inativar: '+a.nome+' ('+nFut+')');
      persist();renderAll();
      toastDesfazer(a.nome.split(' ')[0]+' inativo · '+nFut+' horário(s) encerrado(s) na agenda',()=>desfazerInativar(a.id,arqAntes,desf));
      return;
    }
    persist();renderAll();
    toast(a.nome+' agora conta como inativo'+(nFut?' · os horários continuam na agenda':''));
    return;
  }
  a.arquivado=false;logAct('Aluno reativado: '+a.nome);
  persist();renderAll();
  toast(a.nome+' voltou para os ativos');
}
/* Horários do aluno que ainda vão acontecer DEPOIS de hoje: fixo que vale
   além de hoje e avulsa de amanhã em diante. Hoje fica de fora de propósito:
   a aula de hoje pode já ter acontecido e ter presença marcada. */
function agendaFuturaDoAluno(a){
  const hojeK=dKey(new Date()),ag=DB.agenda||{};
  return {fx:(ag.fixos||[]).filter(f=>f.alunoId===a.id&&(!f.ate||f.ate>hojeK)),
          ev:(ag.eventos||[]).filter(e=>e.alunoId===a.id&&e.data>hojeK).sort((x,y)=>(x.data+x.hora).localeCompare(y.data+y.hora))};
}
function linhasAgendaFutura(fut,max){
  const l=fut.fx.map(f=>'· toda '+DIAS[f.dia]+' às '+f.hora+(f.desde&&f.desde>dKey(new Date())?' (começaria em '+fmtDataCurta(f.desde).slice(0,5)+')':''))
    .concat(fut.ev.map(e=>'· '+fmtDataCurta(e.data)+' às '+e.hora));
  return l.slice(0,max).join('\n')+(l.length>max?'\n· e mais '+(l.length-max):'');
}
/* Encerra como a grade já faz em "Da grade ✕": o fixo para na data (ate),
   sem apagar o passado; fixo que nem tinha começado sai inteiro. Devolve o
   necessário para desfazer exatamente isso, e nada além. */
function encerrarAgendaFutura(a){
  const hojeK=dKey(new Date()),ag=DB.agenda,fut=agendaFuturaDoAluno(a);
  const d={ates:[],fixos:[],excecoes:[],eventos:fut.ev.slice()};
  fut.fx.forEach(f=>{
    if(f.desde&&f.desde>hojeK)d.fixos.push(f);
    else{d.ates.push({id:f.id,ate:f.ate});f.ate=hojeK;}
  });
  const fora=new Set(d.fixos.map(f=>f.id)),evFora=new Set(d.eventos);
  d.excecoes=ag.excecoes.filter(x=>fora.has(x.fixoId));
  ag.fixos=ag.fixos.filter(f=>!fora.has(f.id));
  ag.excecoes=ag.excecoes.filter(x=>!fora.has(x.fixoId));
  ag.eventos=ag.eventos.filter(e=>!evFora.has(e));
  return d;
}
function desfazerInativar(id,arqAntes,d){
  const a=DB.alunos.find(x=>x.id===id),ag=DB.agenda;if(!a||!ag)return;
  d.ates.forEach(x=>{const f=ag.fixos.find(y=>y.id===x.id);if(!f)return;if(x.ate)f.ate=x.ate;else delete f.ate;});
  d.fixos.forEach(f=>{if(!ag.fixos.some(y=>y.id===f.id))ag.fixos.push(f);});
  d.excecoes.forEach(x=>{if(!ag.excecoes.some(y=>y.fixoId===x.fixoId&&y.data===x.data))ag.excecoes.push(x);});
  d.eventos.forEach(e=>{if(!ag.eventos.some(y=>y.id===e.id))ag.eventos.push(e);});
  if(arqAntes===undefined)delete a.arquivado;else a.arquivado=arqAntes;
  logAct('Desfazer inativação e horários: '+a.nome);
  persist();renderAll();
  toast('↩️ Desfeito · '+a.nome.split(' ')[0]+' voltou para os ativos e os horários voltaram para a agenda');
}
/* Um seletor só de tipo: todos (ativos), um perfil, ou os inativos. Antes eram
   três filtros sobrepostos (cartões cadastro/ativos/inativos, perfil e
   pagamento), com "Todos" repetido e Locação/Torneio escondidos à direita. */
function setFiltroTipo(f){
  filtroAluno=f||'todos';
  focoRepos=false;focoDif=false;   // escolher um tipo sai de qualquer foco
  renderAlunos();
}
/* ===== Fechamento mensal: a imagem que vai para o aluno =====
   Reaproveita o mesmo caminho da imagem do histórico: html2canvas + o
   compartilhamento nativo, que no iPhone anexa o arquivo direto na conversa. */
function fcMesesDisponiveis(){
  const hoje=new Date(), out=[];
  for(let i=0;i<12;i++){
    const d=new Date(hoje.getFullYear(),hoje.getMonth()-i,1);
    out.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'));
  }
  return out;
}
function fcRotuloMes(mk){
  const p=String(mk).split('-');
  return MESES[Number(p[1])-1]+' '+p[0];
}
function pendenteDoFechamento(a,mk){
  if(!ehDoFechamento(a))return false;
  const status=situacaoMensalidade(a,mk).status;
  return status==='pendente'||status==='parcial';
}
function abrirFechamento(){
  const sa=document.getElementById('fc-aluno'), sm=document.getElementById('fc-mes');
  if(sm&&!sm.options.length){
    sm.innerHTML=fcMesesDisponiveis().map(m=>'<option value="'+m+'">'+fcRotuloMes(m)+'</option>').join('');
  }
  if(sa){
    const antes=sa.value;
    sa.innerHTML='<option value="">— escolha o aluno —</option>'+
      DB.alunos.filter(ehDoFechamento).slice()
        .sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR',{sensitivity:'base'}))
        .map(a=>'<option value="'+esc(a.id)+'">'+esc(fmcNome(a))+'</option>').join('');
    if(antes&&Array.from(sa.options).some(o=>o.value===antes))sa.value=antes;
  }
  renderFechamento();fmcRender();
}
/* Fechamento de leitura. Anotações antigas só são consultadas para evitar
   compartilhar um fechamento que contraria uma pausa ou um acordo anotado. */
function fmcMes(){return (document.getElementById('fc-mes')||{}).value||monthKey();}
function fmcChave(mk){return KEY_DONO+'__conferencia-'+(window.AUTH_USER?.uid||'local')+'-'+mk;}
function fmcAnotacoes(mk){try{return JSON.parse(lsGet(fmcChave(mk)))||{};}catch(e){return {};}}

function fmcNome(a){
  const homonimo=DB.alunos.some(x=>x.id!==a.id&&x.nome.trim().toLowerCase()===a.nome.trim().toLowerCase());
  return a.nome+(homonimo?' · cadastro '+String(a.id).slice(-8):'');
}
function fcMoeda(v){return hideVals?'R$ ••••':'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});}
function fcValorCadastrado(a,mk){
  const doMes=valorCombinadoEm(a,mk);
  if(doMes!==null)return doMes;
  // Sem registro histórico, nunca retroagir o valor vigente no cadastro.
  if(mk!==mesReal())return null;
  const v=a?.mensalidade;
  if((typeof v!=='number'&&typeof v!=='string')||String(v).trim()===''||!Number.isFinite(Number(v))||Number(v)<0)return null;
  return valorMensalidadeEm(a,mk);
}
function fcFinanceiro(a,mk,anot=fmcAnotacoes(mk)){
  const total=fcValorCadastrado(a,mk), ativo=ehDoFechamento(a);
  const reg=Object.hasOwn(anot,a.id)?anot[a.id]:null;
  const equipe=[a,...dependentesFamilia(a)], ids=new Set(equipe.map(x=>x.id));
  const normaliza=n=>String(n||'').trim().toLocaleLowerCase('pt-BR');
  const nomes=new Set(equipe.map(x=>normaliza(x.nome)));
  const exato=a.pagamentosExatos?.[mk], ganhos=new Map();
  let ambiguo=!!a.responsavelId, adiantado=false;
  const soma=(chave,v)=>{
    if(!Number.isFinite(Number(v))||Number(v)<=0){ambiguo=true;return;}
    const valor=centavosPagamento(v);
    if(ganhos.has(chave)){ambiguo=true;return;}
    ganhos.set(chave,valor);
  };
  const lanc=(DB.lancamentos||[]).filter(l=>l.cat==='mensalidade'&&(l.competenciaMensalidade||l.mes)===mk);
  const origens=new Map();
  for(const l of lanc){
    const nome=normaliza(String(l.desc||'').replace(/^Mensalidade · /,''));
    if(l.alunoId?!ids.has(l.alunoId):!String(l.desc||'').startsWith('Mensalidade · ')||!nomes.has(nome))continue;
    if(l.alunoId&&l.alunoId!==a.id||!l.alunoId&&(nome!==normaliza(a.nome)||DB.alunos.filter(x=>normaliza(x.nome)===nome).length!==1)){ambiguo=true;continue;}
    const chave=l.recebimentoOrigemId||l.id;
    if(!chave){ambiguo=true;continue;}
    if(!l.competenciaMensalidade)ambiguo=true; // data do caixa não comprova o mês cobrado
    soma(chave,l.valor);
    if(l.recebimentoOrigemId)origens.set(l.recebimentoOrigemId,l);
    if(l.mes<mk)adiantado=true;
  }
  const vistos=new Set();
  for(const pessoa of equipe){
    for(const r of pessoa.recebimentosSemData||[]){
      if(!r||r.competencia!==mk)continue;
      if(pessoa.id!==a.id||!r.id||r.confirmado!==true||vistos.has(r.id)){ambiguo=true;continue;}
      vistos.add(r.id);
      const origem=origens.get(r.id);
      if(origem){
        if(centavosPagamento(origem.valor)!==centavosPagamento(r.valor))ambiguo=true;
      }else soma(r.id,r.valor);
    }
    if(pessoa.id!==a.id&&(pessoa.pagamentosExatos?.[mk]||Number(valorCombinadoEm(pessoa,mk))>0))ambiguo=true;
  }
  // O ajuste legado pode incluir um valor estimado, não um recebimento confirmado.
  if(centavosPagamento(exato?.ajusteAnterior))ambiguo=true;
  if(exato?.quitacaoSemRecebimentoEm&&(total!==0||ganhos.size))ambiguo=true;
  const cent=[...ganhos.values()].reduce((s,v)=>s+v,0), recebido=cent/100;
  const legado=(mk===mesReal()||mk===monthKey())?a.status:(a.ultimoPago===mk?'pago':'');
  if(legado==='pago'&&(total===null||cent<centavosPagamento(total)||(!cent&&total!==0))||legado==='parcial'&&!cent||total!==null&&cent>centavosPagamento(total))ambiguo=true;
  const motivo=!ativo?'Cadastro sem cobrança.':reg?.modo==='pausa'?'Pausa anotada na conferência.':
    ambiguo?'Há recebimento ou vínculo familiar a conferir.':
    total===null?'Não há mensalidade registrada para este mês.':
    reg&&centavosPagamento(reg.valor)!==centavosPagamento(total)?'Uma anotação antiga diverge do cadastro.':
    total===0?'Não há mensalidade oficial para cobrar neste mês.':'';
  const falta=total===null||ambiguo?null:Math.max(0,centavosPagamento(total)-cent)/100;
  const status=!ativo||reg?.modo==='pausa'||total===0?'pausa':motivo?'rever':falta>0?'pendente':'pago';
  return {ativo,reg,total,recebido,falta,status,motivo,ambiguo,adiantado,semRegistro:ambiguo};
}
function fmcTrocarMes(){abrirFechamento();}
function fmcRender(){
  if(!document.getElementById('fmc-totais'))return;
  const mk=fmcMes(), valores=DB.alunos.filter(ehDoFechamento).map(a=>fcValorCadastrado(a,mk));
  document.getElementById('fmc-titulo').textContent=fcRotuloMes(mk);
  const semValor=valores.filter(v=>v===null).length;
  const soma=valores.reduce((s,v)=>s+centavosPagamento(v),0)/100;
  document.getElementById('fmc-totais').innerHTML='<div class="fin-card"><div class="l">'+
    (semValor?'Total registrado no mês':'Total de mensalidades')+'</div><div class="v">'+fcMoeda(soma)+'</div></div>';
  document.getElementById('fmc-nota').textContent=semValor?semValor+' sem valor registrado neste mês não entram no total.':'';
}
function fcDescartarAnotacao(){
  const id=document.getElementById('fc-aluno').value,mk=fmcMes(),chave=fmcChave(mk);
  const dados=fmcAnotacoes(mk);
  if(!id||!Object.hasOwn(dados,id)||!confirm('Remover somente a anotação antiga deste aparelho? Nenhum dado do aluno será alterado.'))return;
  delete dados[id];
  if(!lsSet(chave,JSON.stringify(dados))){toast('Não consegui remover a anotação.');return;}
  renderFechamento();toast('Anotação removida deste aparelho.');
}
/* A agenda informa os horários e a presença confirma quais aconteceram.
   Faltas e avisos ficam nas suas próprias linhas de saldo. Chuva e
   cancelamentos já são filtrados por entriesFor. */
function fcAulasDoMes(a,mk){
  const [ano,mes]=String(mk).split('-').map(Number);
  if(!ano||!mes)return [];
  const ultimo=new Date(ano,mes,0).getDate();
  const porChave={};
  (DB.presencas||[]).forEach(p=>{if(p.alunoId===a.id&&p.k)porChave[p.k]=p;});
  const out=[], jaEntrou=new Set(), diasComAula=new Set();
  for(let d=1;d<=ultimo;d++){
    const data=new Date(ano,mes-1,d,12,0,0,0);
    HORAS.forEach(hora=>{
      entriesFor(data,hora).forEach(e=>{
        if(e.alunoId!==a.id)return;
        if(ehLocacao(e)||e.tipo==='torneio'||e.tipo==='bloqueio')return;   // não é aula
        const k=presId(e,data), reg=porChave[k];
        if(ehMarca(reg))return;                       // faltou ou avisou: fora da conta
        /* Um horário conta uma vez. Dois alunos no mesmo slot são duas linhas
           na agenda, mas para ESTE aluno é uma aula só. */
        const chaveSlot=dKey(data)+'|'+hora;
        if(jaEntrou.has(chaveSlot))return;
        jaEntrou.add(chaveSlot);
        /* Com ✓, vale o que foi debitado (aula sem crédito que saiu da
           reposição, reposição sem saldo que saiu do crédito); sem ✓, a agenda. */
        const tipoReg=reg&&['aula','grupo','reposicao'].indexOf(reg.tipo)>=0?reg.tipo:null;
        const tipo=tipoReg||(e.repo?'reposicao':(e.tipo==='grupo'?'grupo':'aula'));
        diasComAula.add(dKey(data));
        out.push({k,data:dKey(data),hora,tipo,repo:!!e.repo,
                  custo:reg?(Number(reg.custo)||0):creditoDaEntrada(e,data),
                  marcada:!!reg});
      });
    });
  }
  /* Aula avulsa lançada pelo cartão ("Aula realizada") não tem horário na
     agenda, então entra pela presença mesmo — MAS só se aquele dia ainda não
     tiver aula. Marcar o ✓ na agenda e apertar "Aula realizada" no cartão
     registra a mesma aula duas vezes, e ela aparecia como duas linhas no
     fechamento. Sem horário não dá para saber se é outra aula; num dia que já
     tem aula, o mais provável, de longe, é ser a mesma. */
  (DB.presencas||[]).forEach(p=>{
    if(p.alunoId!==a.id||ehMarca(p)||!p.manual)return;
    if(String(p.data||'').indexOf(mk)!==0)return;
    if(diasComAula.has(p.data)||ehDupManual(p))return;
    out.push({k:p.k,data:p.data,hora:p.hora,tipo:p.tipo||'aula',repo:false,
              custo:Number(p.custo)||1,marcada:true});
  });
  return out.sort((x,y)=>String(x.data).localeCompare(String(y.data))||String(x.hora).localeCompare(String(y.hora)));
}
/* Faltas e cancelamentos avisados do mês — vão no rodapé do fechamento, cada
   um na sua linha: um consumiu a aula, o outro não. */
function fcFaltasDoMes(a,mk){
  return (DB.presencas||[]).filter(p=>p.alunoId===a.id&&ehFalta(p)&&String(p.data||'').indexOf(mk)===0).length;
}
function fcAvisadosDoMes(a,mk){
  return (DB.presencas||[]).filter(p=>p.alunoId===a.id&&ehAvisou(p)&&String(p.data||'').indexOf(mk)===0).length;
}
/* Conciliação do mês: de onde vieram as aulas e para onde foram.
   Tudo sai do extrato, que marca cada evento com nome próprio — "Renovação do
   mês", "Sobra do mês virou reposição" — e da agenda. Mostra o plano do
   cadastro AO LADO do que o extrato realmente renovou: quando os dois não
   batem, ou faltou renovar, ou renovou duas vezes. Era essa conta que não
   dava para fazer em lugar nenhum. */
function fcConciliacao(a,mk){
  const doMes=movsDe(a.id).filter(m=>mesDoTs(m.ts)===mk);
  const somaSe=(f,campos)=>doMes.filter(m=>f(String(m.motivo||''))&&campos.indexOf(m.campo)>=0)
                                .reduce((t,m)=>t+(Number(m.delta)||0),0);
  const renovou=/^Renovação do mês/;
  const renovado    =somaSe(s=>renovou.test(s),['creditos']);
  const renovadoGrp =somaSe(s=>renovou.test(s),['credGrupo']);
  const reposEntrou =somaSe(s=>s==='Sobra do mês virou reposição',['repos']);
  /* Líquido por aula: desmarcar e marcar de novo a mesma reposição contava
     duas. Soma tudo o que mexeu na reposição com a chave de cada aula marcada. */
  const refsRepo=new Set(doMes.filter(m=>m.campo==='repos'&&m.motivo==='Reposição na agenda'&&m.ref).map(m=>m.ref));
  const reposUsadas =Math.max(0,-doMes.filter(m=>m.campo==='repos'&&refsRepo.has(m.ref)).reduce((t,m)=>t+(Number(m.delta)||0),0));
  const planoCad    =Number(a.plano)||0, planoGrp=Number(a.planoGrupo)||0;

  /* O que já passou e o que ainda vem são contas diferentes, e misturar as
     duas era o que fazia a diferença dar um número negativo sem sentido: aula
     de daqui a duas semanas entrava como se já tivesse sido dada.
     No passado ainda há duas situações que não são a mesma: a aula marcada e
     CONFIRMADA no ✓, e a aula que passou sem você dizer nada. A segunda não é
     erro — é decisão pendente sua. */
  const agora=new Date();
  const aulas=fcAulasDoMes(a,mk);
  const soma=l=>l.reduce((t,x)=>t+(Number(x.custo)||0),0);
  const passadas=aulas.filter(x=>fcHorarioEncerrado(x,agora));
  const confirmadas =soma(passadas.filter(x=>x.marcada));
  const semConfirmar=soma(passadas.filter(x=>!x.marcada));
  const aRealizar   =soma(aulas.filter(x=>!fcHorarioEncerrado(x,agora)));
  const faltas=fcFaltasDoMes(a,mk), avisados=fcAvisadosDoMes(a,mk);

  const contratado=renovado+renovadoGrp+reposEntrou;
  /* Consumido = o que você confirmou mais as faltas, que também consomem.
     Aula futura e aula sem confirmação NÃO entram: a diferença é só do que já
     dá para conferir. */
  const consumido=confirmadas+faltas;
  return {planoCad,planoGrp,renovado,renovadoGrp,reposEntrou,reposUsadas,
          confirmadas,semConfirmar,aRealizar,consumido,contratado,
          naAgenda:confirmadas+semConfirmar+aRealizar,
          sobra:contratado-consumido,
          faltas,avisados,
          divergeRenovacao:(renovado+renovadoGrp)!==(planoCad+planoGrp)};
}
/* A aula de hoje só é "realizada" depois de a HORA chegar.
   A conta era por data: às 8 da manhã o fechamento já dava a aula das 18h como
   feita, e o aluno recebia cobrando uma aula que ainda ia acontecer. Quem
   marcou o tique manda — aí aconteceu, tanto faz a hora. */
function aulaJaAconteceu(p,agora){
  if(!p)return false;
  if(p.marcada)return true;
  const d=String(p.data||'');if(!d)return false;
  const hoje=dKey(agora||new Date());
  if(d<hoje)return true;
  if(d>hoje)return false;
  const n=agora||new Date();
  /* Sem hora (lançamento avulso do cartão) só vira "realizada" no fim do dia —
     antes disso não há como saber se já foi. */
  const h=(p.hora&&p.hora!=='—')?p.hora:'23:59';
  return _hm(h)<=(n.getHours()*60+n.getMinutes());
}
function fcHorarioEncerrado(p,agora){
  if(p?.marcada)return true;
  if(!aulaJaAconteceu(p,agora))return false;
  if(p.data!==dKey(agora)||!p.hora||p.hora==='—')return true;
  return _hm(p.hora)+Math.max(0,Number(p.custo)||0)*60<=agora.getHours()*60+agora.getMinutes();
}
function fcDados(a,mk){
  const membros=[a,...dependentesFamilia(a).filter(ehAtivoAluno)];
  const aulas=membros.flatMap(x=>fcAulasDoMes(x,mk).map(p=>({...p,alunoId:x.id,alunoNome:x.nome})));
  const feitas=aulas.filter(p=>p.marcada).reduce((t,p)=>t+(Number(p.custo)||1),0);
  const faltas=membros.reduce((s,x)=>s+fcFaltasDoMes(x,mk),0), avisados=membros.reduce((s,x)=>s+fcAvisadosDoMes(x,mk),0);
  const agora=new Date(), financeiro=fcFinanceiro(a,mk);
  const confirmadas=aulas.filter(p=>p.marcada);
  const pendentes=aulas.filter(p=>!p.marcada&&fcHorarioEncerrado(p,agora));
  const futuras=aulas.filter(p=>!aulaJaAconteceu(p,agora));
  const saldos=titularesUnicos(membros,'creditos').map(p=>({nome:p.nome,
    compartilhado:!!bancoSaldo(p,'creditos'),total:saldo(p,'creditos')+saldo(p,'credGrupo')+reposValidas(p)}));
  return {aulas,feitas,faltas,avisados,total:financeiro.total,membros,financeiro,confirmadas,pendentes,futuras,saldos};
}
function renderFechamento(){
  const box=document.getElementById('fech-export');if(!box)return;
  const a=DB.alunos.find(x=>x.id===(document.getElementById('fc-aluno')||{}).value&&ehDoFechamento(x));
  const mk=fmcMes(),acoes=document.getElementById('fc-acoes');
  fcPrevia=null;
  if(acoes)acoes.hidden=!a;
  if(!a){
    const obs=document.getElementById('fc-obs');if(obs){obs.value='';delete obs.dataset.contexto;}
    box.replaceChildren();return;
  }
  const D=fcDados(a,mk), F=D.financeiro;
  const campoObs=document.getElementById('fc-obs');
  const contextoObs=JSON.stringify([espacoCadastro(),a.id,mk]);
  if(campoObs&&campoObs.dataset.contexto!==contextoObs){
    campoObs.value='';campoObs.dataset.contexto=contextoObs;
    const painel=document.getElementById('fc-compartilhar');if(painel)painel.open=false;
  }
  const obs=campoObs?.value||'';
  fcPrevia=fcChavePrevia(a,mk,D,obs);
  fcAtualizarAcoes(a,mk,D);
  const linha=(rotulo,val)=>'<div class="fx-linha"><span>'+rotulo+'</span><span>'+val+'</span></div>';
  const linhaAula=p=>linha(esc(fmtDataCurta(p.data)),esc(((p.hora&&p.hora!=='—')?p.hora:'Sem horário')+
    (D.membros.length>1?' · '+p.alunoNome:'')));
  const bloco=(titulo,lista)=>'<div class="fx-sec">'+titulo+' · '+lista.length+'</div>'+
    (lista.length?lista.map(linhaAula).join(''):linha('Nenhuma neste mês',''));
  const anot=document.getElementById('fmc-anotacao');
  if(anot)anot.innerHTML=F.reg&&(F.reg.modo==='pausa'||centavosPagamento(F.reg.valor)!==centavosPagamento(F.total))
    ?'<p class="hint">Há uma anotação antiga neste aparelho ('+(F.reg.modo==='pausa'?'pausa':fmt(F.reg.valor))+'). O cartão usa o cadastro.</p>'+
      '<button class="btn btn-ghost" type="button" onclick="fcDescartarAnotacao()">Remover anotação antiga</button>':'';
  box.innerHTML='<div class="fx-card">'
   +'<div class="fx-topo"><img src="jv-icone-gestao.png" alt=""><div><b>ACADEMIA JOÃO VICTOR TÊNIS</b><span>Fechamento mensal</span></div></div>'
   +'<div class="fx-nome">'+esc(a.nome)+'</div>'
   +'<div class="fx-mes">'+fcRotuloMes(mk)+'</div>'
   +'<div class="fx-total"><span>Mensalidade</span><b>'+(F.total===null?'Sem valor registrado':fcMoeda(F.total))+'</b></div>'
   +'<div class="fx-sec">Créditos disponíveis hoje</div>'
   +D.saldos.map(x=>linha(x.compartilhado?'Saldo compartilhado'+(D.saldos.length>1?' · '+esc(x.nome):''):
     D.saldos.length>1?esc(x.nome):'Saldo de aulas',fmtCred(x.total))).join('')
   +bloco('Aulas realizadas',D.confirmadas)
   +bloco('Próximas aulas agendadas',D.futuras)
   +(obs?'<div class="fx-obs">'+esc(obs)+'</div>':'')
   +'</div>';
}
function fcTexto(a,mk,D,obs=''){
  const aulas=l=>l.map(p=>fmtDataCurta(p.data)+(p.hora&&p.hora!=='—'?' às '+p.hora:'')+
    (D.membros.length>1?' · '+p.alunoNome:'')).join('; ')||'nenhuma';
  const creditos=D.saldos.map(x=>(D.saldos.length>1?x.nome+': ':'')+fmtCred(x.total)).join(' · ');
  return 'Olá '+a.nome.split(' ')[0]+'! 🎾 Fechamento de '+fcRotuloMes(mk).toLowerCase()+':\n'
    +'Mensalidade: '+(D.total===null?'sem valor registrado':fcMoeda(D.total))+'.\n'
    +'Créditos disponíveis hoje: '+creditos+'.\n'
    +'Aulas realizadas: '+aulas(D.confirmadas)+'.\nPróximas aulas: '+aulas(D.futuras)+'.'
    +(obs.trim()?'\n'+obs.trim():'');
}
function fcBloqueioSync(){
  if(hideVals)return 'Mostre os valores para compartilhar o fechamento.';
  return (_conflitoNuvem||_abriuSemConferir||_nuvemMuda||window._espacoTrocou||hasCloud()&&(cloudPending||lastCloudError))
    ?'Confira a sincronização em Mais → Segurança e dados antes de continuar.':'';
}
function foneWhats(tel){
  const d=String(tel||'').replace(/\D/g,'');
  if(!d)return '';
  if(d.length>11&&d.indexOf('55')===0)return d;   // já veio com o país
  return '55'+d;
}
function fcTelefone(a){
  const tel=foneWhats(a.tel);
  return /^55[1-9][1-9](?:9\d{8}|[2-5]\d{7})$/.test(tel)&&!DB.alunos.some(x=>
    x.id!==a.id&&pagadorFamilia(x).id!==a.id&&foneWhats(x.tel)===tel)?tel:'';
}
let fcPrevia=null;
function fcChavePrevia(a,mk,D,obs){
  return JSON.stringify([espacoCadastro(),a.id,mk,a.nome,fcTelefone(a),a.diaVenc,DB.pix,DB.pixNome,obs,D.financeiro,
    D.confirmadas,D.pendentes,D.futuras,D.saldos,D.membros.map(x=>[x.id,x.nome,x.plano,x.planoGrupo,
      saldo(x,'creditos'),saldo(x,'credGrupo'),reposValidas(x),reposVencendo(x),fcFaltasDoMes(x,mk),fcAvisadosDoMes(x,mk)])]);
}
function fcAtualizarAcoes(a,mk,D){
  a=a||DB.alunos.find(x=>x.id===(document.getElementById('fc-aluno')||{}).value);
  if(!a)return;
  mk=mk||fmcMes();D=D||fcDados(a,mk);
  const obs=(document.getElementById('fc-obs')||{}).value||'';
  const F=D.financeiro,tel=fcTelefone(a),h=document.getElementById('fc-envio-hint');
  const motivo=fcBloqueioSync()||F.motivo;
  const btn=(id,disabled)=>{const b=document.getElementById(id);if(b)b.disabled=disabled;};
  const mudou=fcChavePrevia(a,mk,D,obs)!==fcPrevia;
  btn('fc-baixar',!!motivo);btn('fc-wa',!!motivo||!tel);
  btn('fc-marcar',!!motivo||fcJaEnviado(a.id,mk));
  if(h)h.textContent=motivo?'Somente prévia. '+motivo:
    mudou?'Os dados mudaram. Confira novamente a prévia antes de continuar.':
    (tel?'WhatsApp de '+fmcNome(a)+' · +'+tel+'. Nada é enviado automaticamente.':
      'Sem número válido e exclusivo no cadastro do responsável. Não será aberto o WhatsApp.');
}
function fcLiberado(){
  const a=DB.alunos.find(x=>x.id===(document.getElementById('fc-aluno')||{}).value), mk=fmcMes();
  if(!a){toast('Escolha o aluno primeiro.');return null;}
  const D=fcDados(a,mk),obs=(document.getElementById('fc-obs')||{}).value||'';
  const motivo=fcBloqueioSync()||D.financeiro.motivo;
  if(motivo){renderFechamento();toast(motivo);return null;}
  const chave=fcChavePrevia(a,mk,D,obs);
  if(chave!==fcPrevia){renderFechamento();toast('A prévia mudou. Revise antes de continuar.');return null;}
  return {a,mk,D,obs,chave};
}
function escolherFech(id){
  const sa=document.getElementById('fc-aluno');
  if(sa)sa.value=String(id||'');
  renderFechamento();
}
async function baixarFechamento(){
  const p=fcLiberado();if(!p)return;
  try{
    await garantirExportLibs();
    if(fcLiberado()?.chave!==p.chave)return;
    const el=document.querySelector('#fech-export .fx-card');if(!el)return;
    const canvas=await html2canvas(el,{backgroundColor:'#FBF8F2',scale:2});
    const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
    if(!blob||fcLiberado()?.chave!==p.chave)return;
    const url=URL.createObjectURL(blob),l=document.createElement('a');
    l.href=url;l.download='fechamento-'+p.mk+'-'+p.a.nome.split(' ')[0].toLowerCase()+'.png';
    document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
    toast('Imagem salva. O envio não foi marcado.');
  }catch(e){toast('Não consegui gerar a imagem agora.');}
}
function enviarFechamento(){
  const p=fcLiberado();if(!p)return;
  const tel=fcTelefone(p.a);if(!tel){toast('Confira o WhatsApp no cadastro do responsável.');return;}
  const link=document.createElement('a');
  link.href='https://wa.me/'+tel+'?text='+encodeURIComponent(fcTexto(p.a,p.mk,p.D,p.obs));
  link.target='_blank';link.rel='noopener noreferrer';link.click();
}
function fcJaEnviado(id,mk){
  return DB.fechEnviado?.[mk]?.[id]?.confirmado===true;
}
function marcarFechEnviado(){
  const p=fcLiberado();if(!p||fcJaEnviado(p.a.id,p.mk))return;
  if(!confirm('Você já enviou o fechamento de '+fmcNome(p.a)+' · '+fcRotuloMes(p.mk)+'?'))return;
  if(fcLiberado()?.chave!==p.chave)return;
  if(!DB.fechEnviado)DB.fechEnviado={};
  if(!DB.fechEnviado[p.mk])DB.fechEnviado[p.mk]={};
  DB.fechEnviado[p.mk][p.a.id]={em:Date.now(),confirmado:true};
  logAct('Fechamento confirmado como enviado: '+p.a.nome+' · '+p.mk);
  persist();fmcRender();renderFechamento();
}
/* ===== Início: "O que pede ação" =====
   Só reúne o que o app já sabe: pendentes e reposições vêm de renderDash (que
   já contou), e a diferença da agenda é o mesmo teste que o cartão do aluno usa
   para oferecer "Cobrar pela agenda". Alerta com zero não entra na tela, e sem
   nenhum alerta a seção inteira some. */
function alunosComDiferenca(){
  return (DB.alunos||[]).filter(a=>{
    const ag=agendaDoMes(a);
    return ag.total>0&&ag.valor!==(Number(a.mensalidade)||0)&&!difSilenciada(a);
  });
}
function renderAcoes(pendAlunos,pendValor){
  const wrap=document.getElementById('acao-wrap'), box=document.getElementById('acao-list');
  if(!wrap||!box)return;
  const itens=[];

  /* Mensalidades pendentes saíram daqui: o Início já mostra "Cobranças
     pendentes" logo acima, com o mesmo número e a mesma lista. */
  if(false&&pendAlunos.length){
    const urgentes=pendAlunos.filter(a=>{const d=vencDe(a);return d!==null&&d<=0;}).length;
    itens.push({ico:'💵',cls:'',n:pendAlunos.length,
      t:pendAlunos.length+' mensalidade'+(pendAlunos.length===1?'':'s')+' pendente'+(pendAlunos.length===1?'':'s'),
      s:fmt(pendValor)+(urgentes?(' · '+urgentes+' vencida(s) ou vencendo hoje'):' · abrir a lista de cobrança'),
      fn:'verPendentes()'});
  }

  const comRepos=titularesUnicos(DB.alunos||[],'repos').filter(a=>saldo(a,'repos')>0);
  if(!creditosUnicos()&&comRepos.length){
    const total=comRepos.reduce((t,a)=>t+saldo(a,'repos'),0);
    const vencendo=comRepos.filter(a=>reposVencendo(a)>0).length;
    itens.push({ico:'🔁',cls:' ouro',n:comRepos.length,
      t:fmtCred(total)+' reposição(ões) a organizar',
      s:vencendo?(vencendo+' aluno(s) com reposição vencendo neste mês'):(comRepos.length+' aluno(s) com reposição em aberto'),
      fn:'verReposicoes()'});
  }

  vagasLiberadasEspera().slice(0,3).forEach(v=>{
    const nomes=v.lista.map(e=>(DB.alunos.find(a=>a.id===e.alunoId)||{}).nome||'').filter(Boolean).map(n=>n.split(' ')[0]);
    itens.push({ico:'🔔',cls:'',n:v.lista.length,
      t:'Vaga liberada: '+dataEspera(v.data)+' às '+v.hora,
      s:v.lista.length+' na lista de espera ('+esc(nomes.join(', '))+') · avisar',
      fn:"abrirHorarioEspera('"+v.data+"','"+v.hora+"')"});
  });

  const dif=alunosComDiferenca();
  if(dif.length){
    itens.push({ico:'📅',cls:' ouro',n:dif.length,
      t:dif.length+' valor(es) a confirmar',
      s:'a agenda do mês não bate com o plano cadastrado',
      fn:'verDiferencas()'});
  }

  if(!itens.length){wrap.style.display='none';box.innerHTML='';return;}
  box.innerHTML=itens.map(i=>
    '<button class="acao-item'+i.cls+'" onclick="'+i.fn+'">'+
    '<span class="ai-ico">'+i.ico+'</span>'+
    '<span class="ai-txt"><b>'+i.t+'</b><small>'+i.s+'</small></span>'+
    '<span class="ai-n">'+i.n+'</span></button>').join('');
  wrap.style.display='block';
}
/* Leva à lista de alunos mostrando só quem tem a agenda diferente do plano. */
function verDiferencas(){
  focoDif=alunosComDiferenca().length>0;
  focoRepos=false;
  irParaAba('alunos');renderAlunos();
  const list=document.getElementById('alunos-list');
  if(list)list.scrollIntoView({behavior:'smooth',block:'start'});
}
function limparFocoDif(){focoDif=false;renderAlunos();}
/* ===== Atalhos ===== */
/* Atalho de leitura; a presença só é registrada nos controles da Agenda. */
function aulasDeHoje(){
  const hoje=new Date(),out=[];
  HORAS.forEach(h=>{
    entriesFor(hoje,h).forEach(e=>{
      if(!e.alunoId||!['aula','grupo','personal','locacao','torneio'].includes(e.tipo))return;
      const a=DB.alunos.find(x=>x.id===e.alunoId);
      if(a)out.push({hora:h,aluno:a,feita:isPres(e,hoje),tipo:e.tipo});
    });
  });
  return out;
}
function abrirAulasDeHoje(){
  renderAulasDeHoje();
  document.getElementById('ov-hoje').classList.add('on');
}
function renderAulasDeHoje(){
  const box=document.getElementById('hoje-lista');if(!box)return;
  const arr=aulasDeHoje();
  if(!arr.length){box.innerHTML='<div class="empty">Nada agendado hoje. Para uma aula sem horário, abra a ficha do aluno e toque em Mais ações.</div>';return;}
  box.innerHTML=arr.map((x,i)=>
    '<div class="ah-linha"><span class="ah-h">'+x.hora+'</span>'+
    '<span class="ah-n">'+esc(x.aluno.nome)+'<small>'+({grupo:'👥 em grupo',locacao:'🔑 locação',personal:'Personal',torneio:'Torneio'}[x.tipo]||'🎾 particular')+'</small></span>'+
    (x.feita?'<button disabled>✓ já registrada</button>'
            :'<button onclick="marcarDaFolha('+i+')">Abrir na agenda</button>')+
    '</div>').join('');
}
function marcarDaFolha(i){
  const arr=aulasDeHoje(), x=arr[i];
  if(!x||x.feita)return;
  closeModal('ov-hoje');irAgendaOperacao(x.hora);
}
function irAgendaOperacao(hora){
  if(fichaId)fecharFicha();
  go('agenda',document.querySelector('.nav button:nth-child(2)'));
  agDate=new Date();agView='dia';renderAgenda();
  if(hora)document.querySelector('.slot[data-drop-h="'+hora+'"]')?.scrollIntoView({block:'center'});
}
function temAulaAgendadaHoje(id){
  const d=new Date();
  return comIndiceAgenda(()=>HORAS.some(h=>entriesFor(d,h).some(e=>e.alunoId===id&&['aula','grupo','personal'].includes(e.tipo))));
}
function lancarAulaAvulsaFicha(id,modo){
  if(temAulaAgendadaHoje(id)){toast('Este aluno tem aula hoje. Registre a presença na Agenda.');return false;}
  if(!DB.alunos.some(a=>a.id===id))return false;
  if(!confirm('Registrar uma aula avulsa fora da Agenda? Esta ação desconta crédito.'))return false;
  return aulaRealizada(id,modo);
}
function ultimasAulas(id,lim){
  return presencasDe(id).sort((a,b)=>String(b.data).localeCompare(String(a.data))).slice(0,lim||8);
}
function fmtDataCurta(s){
  if(!s)return '—';const pr=String(s).split('-').map(Number);const dt=new Date(pr[0],(pr[1]||1)-1,pr[2]||1);
  const dows=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  return String(pr[2]||0).padStart(2,'0')+'/'+String(pr[1]||0).padStart(2,'0')+' · '+dows[dt.getDay()];
}
const BI={
check:'<svg viewBox="0 0 24 24"><polyline points="4 12 10 18 20 6"/></svg>',
plus:'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
money:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
undo:'<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.6M20 6v5h-5"/></svg>',
keyplus:'<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="4"/><path d="M11 11l7 7M15 15l2-2 2 2-2 2z"/></svg>',
key:'<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="4"/><path d="M11 11l7 7M14 20h6"/></svg>',
chart:'<svg viewBox="0 0 24 24"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/></svg>'
};
/* ===== Lista de alunos + ficha do aluno =====
   O cartão que abria dentro da lista tinha chegado a 22 botões, com alguns
   repetidos ("Usar reposição" para quem não tinha reposição, "Cobrar pela
   agenda" duas vezes) e dois quase homônimos que fazem coisas diferentes
   ("Renovar mês" mexe nos créditos; "Renovação" só abre o WhatsApp).

   Agora a lista é uma linha por aluno — nome, saldo e só os avisos que pedem
   ação — com o botão de aula à mão. Tocar no nome abre a ficha em tela cheia,
   com tudo separado por assunto. Os botões chamam exatamente as mesmas funções
   de antes, com as mesmas travas (aula repetida no dia, desfazer, confirmação). */
let fichaId=null;
function saldoLinhaAluno(a){
  const c=saldo(a,'creditos'),g=saldo(a,'credGrupo'),r=reposValidas(a),l=saldo(a,'locCred');
  const p=[];
  p.push(c<0?'<b class="neg">'+fmtCred(c)+' devendo</b>':'<b>'+fmtCred(c)+'</b> crédito'+(c===1?'':'s'));
  if(unificado(a)?g!==0:((Number(a.planoGrupo)||0)>0||g!==0))p.push('<span'+(g<0?' class="neg"':'')+'>👥 '+fmtCred(g)+'</span>');
  if(r>0)p.push('🔁 '+fmtCred(r));
  if(usaLocacao(a))p.push('<span'+(l<0?' class="neg"':'')+'>🔑 '+fmtCred(l)+'h</span>');
  return p.join(' · ');
}
/* Situação do mês para o selo e para o filtro. Inativo não entra em
   "pendente": ele já não entra no "A receber" do Início, e o selo aqui segue
   a mesma regra. */
function situacaoPag(a){
  if(!ehAtivoAluno(a))return 'inativo';
  const s=statusFinanceiro(a);
  if(s==='pago')return 'pago';
  return s==='parcial'?'parcial':'pendente';
}
function seloPagamento(a){
  const s=situacaoPag(a);
  const R={pago:'PAGO',parcial:situacaoMensalidade(a).exato?'PARCIAL':'50%',pendente:'PENDENTE',inativo:'INATIVO'};
  return '<span class="al-selo '+s+'">'+R[s]+'</span>';
}
let filtroPag='todos';                     // todos · pendentes · pagos
function passaFiltroPag(a,f){
  const s=situacaoPag(a);
  if(f==='pagos')return s==='pago';
  if(f==='pendentes')return pendenteDoFechamento(a,monthKey());
  return true;
}
function setFiltroPag(f){
  filtroPag=(filtroPag===f&&f!=='todos')?'todos':f;   // tocar de novo volta para todos
  renderAlunos();
}
function linhaAluno(a){
  const ativo=ehAtivoAluno(a);
  const ag=agendaDoMes(a);
  const difere=ag.total>0&&ag.valor!==(Number(a.mensalidade)||0)&&!difSilenciada(a);
  const venc=reposVencendo(a);
  const tags=[];
  if(difere)tags.push('<span class="al-tag ouro">📅 conferir valor: agenda dá '+fmt(ag.valor)+'</span>');
  if(venc>0)tags.push('<span class="al-tag ouro">⏳ '+fmtCred(venc)+' repos. vencem</span>');
  const resp=responsavelFamilia(a),deps=dependentesFamilia(a);
  if(resp)tags.push('<span class="al-tag cinza">👪 '+esc(a.parentesco||'Dependente')+' · paga '+esc(resp.nome)+'</span>');
  else if(deps.length)tags.push('<span class="al-tag cinza">👪 Responsável · '+deps.length+' dependente(s)</span>');
  if(perfilDe(a)==='torneio')tags.push('<span class="al-tag cinza">🏆 torneio</span>');
  const hr=horarioFixoTxt(a);
  return `<div class="al-row${ativo?'':' inativo'}" id="al-${a.id}" onclick="abrirFicha('${a.id}')">
    <div class="al-info">
      <div class="al-topo"><div class="al-nome">${ehPersonalTipo(a.tipo)?'💪':'🎾'} ${esc(a.nome)}</div>${seloPagamento(a)}</div>
      <div class="al-saldo" data-pulsa="${a.id}">${hr?'<span class="al-hora">'+esc(hr)+'</span> · ':''}${saldoLinhaAluno(a)}</div>
      ${tags.length?'<div class="al-tags">'+tags.join('')+'</div>':''}
    </div>
    <span class="al-seta">›</span>
  </div>`;
}
/* Todos · Pendentes · Pagos, com quantos há em cada um dentro do que já está
   escolhido (perfil, ativos/inativos, busca). */
/* Atalho para "Renovar o mês": aparece enquanto houver aluno ativo com pacote
   que ainda não foi renovado neste mês. */
function renderAtalhoRenova(){
  const el=document.getElementById('alunos-renova');if(!el)return;
  const falta=(DB.alunos||[]).filter(a=>ehAtivoAluno(a)&&perfilDe(a)!=='torneio'
    &&((Number(a.plano)||0)+(Number(a.planoGrupo)||0))>0&&!renovacoesDoMes(a).length).length;
  el.innerHTML=falta?'<button class="al-renova" onclick="abrirRenovaMes()">🔄 <span><b>Renovar o mês</b> · '+falta+' aluno'+(falta===1?'':'s')+' ainda não renovado'+(falta===1?'':'s')+' em '+MESES[new Date().getMonth()]+'</span>›</button>':'';
}
function renderFiltroPag(base){
  const el=document.getElementById('alunos-pag');if(!el)return;
  const n=f=>base.filter(a=>passaFiltroPag(a,f)).length;
  const bt=(f,rot)=>'<button class="'+(filtroPag===f?'on':'')+'" onclick="setFiltroPag(\''+f+'\')">'+rot+' <b>'+n(f)+'</b></button>';
  el.innerHTML=bt('todos','Todos')+bt('pendentes','Pendentes')+bt('pagos','Pagos');
}
/* O total do que está na tela agora, e quanto falta receber dele. */
function renderTotalAlunos(items){
  const el=document.getElementById('alunos-total');if(!el)return;
  const pagos=items.filter(a=>situacaoPag(a)==='pago').length;
  const pend=items.filter(a=>pendenteDoFechamento(a,monthKey()));
  const falta=pend.reduce((t,a)=>t+saldoMensalidade(a),0);
  el.innerHTML='<b>'+items.length+'</b> aluno'+(items.length===1?'':'s')+' na seleção'
    +' · <span class="ok">'+pagos+' pago'+(pagos===1?'':'s')+'</span>'
    +' · <span class="pend">'+pend.length+' pendente'+(pend.length===1?'':'s')+(pend.length?' ('+fmt(falta)+')':'')+'</span>';
}
/* Horário fixo da agenda, curto: "Seg/Qua 16h" ou "Seg 16h · Qua 18h30".
   Vale o que está em vigor hoje ou começa depois (fixo encerrado não conta). */
function horaCurta(h){const p=String(h||'').split(':');return Number(p[0])+'h'+(p[1]&&p[1]!=='00'?p[1]:'');}
/* Quantos horários fixos por semana o aluno tem hoje (1x = 4 aulas, 2x = 8, 3x = 12). */
function vezesPorSemana(a){
  const dk=dKey(new Date()),vistos={};
  ((DB.agenda&&DB.agenda.fixos)||[]).forEach(f=>{if(a&&f.alunoId===a.id&&!(f.ate&&f.ate<dk))vistos[f.dia+'|'+f.hora]=1;});
  return Object.keys(vistos).length;
}
function horarioFixoTxt(a){
  const AL_DIA=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  const dk=dKey(new Date());
  const vistos={},fx=[];
  ((DB.agenda&&DB.agenda.fixos)||[]).forEach(f=>{
    if(f.alunoId!==a.id||(f.ate&&f.ate<dk))return;
    const k=f.dia+'|'+f.hora;if(vistos[k])return;vistos[k]=1;
    fx.push(f);
  });
  if(!fx.length)return '';
  fx.sort((x,y)=>((x.dia+6)%7)-((y.dia+6)%7)||String(x.hora).localeCompare(String(y.hora)));   // semana começa na segunda
  const horas=[...new Set(fx.map(f=>f.hora))];
  if(horas.length===1)return [...new Set(fx.map(f=>AL_DIA[f.dia]))].join('/')+' '+horaCurta(horas[0]);
  const t=fx.slice(0,3).map(f=>AL_DIA[f.dia]+' '+horaCurta(f.hora)).join(' · ');
  return fx.length>3?t+' +'+(fx.length-3):t;
}
/* Próxima aula de cada aluno nos próximos 7 dias (hoje incluído), lida da
   agenda do mesmo jeito que a conta do mês: fixos com exceções, avulsas e
   reposições. Devolve {alunoId:{i:dias a partir de hoje, hora}}. */
/* Lista por nome completo; horários ficam no cartão de cada aluno. */
function listaAlfabetica(items){
  return '<div class="al-lista">'+items.slice()
    .sort((x,y)=>String(x.nome||'').trim().localeCompare(String(y.nome||'').trim(),'pt-BR',{sensitivity:'base',numeric:true}))
    .map(linhaAluno).join('')+'</div>';
}
function renderAlunos(){
  try{if(fichaId)renderFicha();}catch(e){console.warn('ficha',e);}
  const list=document.getElementById('alunos-list');
  const q=(document.getElementById('search').value||'').toLowerCase();
  const sel=document.getElementById('alunos-tipo');if(sel&&sel.value!==filtroAluno)sel.value=filtroAluno;
  /* Inativo fica fora da lista normal; aparece em "Inativos", ao buscar pelo
     nome, ou no foco "valor da agenda" vindo do Início. No foco de reposição
     não: o número do Início conta só quem está ativo, e a lista tem de bater. */
  const base=DB.alunos.filter(a=>a.nome.toLowerCase().includes(q)).filter(a=>{
    if(filtroAluno==='inativos')return !ehAtivoAluno(a);
    if(!ehAtivoAluno(a))return filtroAluno==='todos'&&(!!q||focoDif);
    return filtroAluno==='todos'||perfilDe(a)===filtroAluno;
  })
    .filter(a=>!focoRepos||reposValidas(a)>0)
    .filter(a=>{if(!focoDif)return true;const ag=agendaDoMes(a);return ag.total>0&&ag.valor!==(Number(a.mensalidade)||0)&&!difSilenciada(a);})
    .sort((x,y)=>x.nome.localeCompare(y.nome));
  renderAtalhoRenova();
  renderFiltroPag(base);
  const items=base.filter(a=>passaFiltroPag(a,filtroPag));
  renderTotalAlunos(items);
  const avisoRepos=focoRepos?'<div class="foco-repos">🔁 Mostrando só quem tem <b>reposição pendente</b> · <a onclick="limparFocoRepos()">ver todos</a></div>':
    (focoDif?'<div class="foco-repos">📅 Mostrando só quem tem <b>valor para conferir com a agenda</b> · <a onclick="limparFocoDif()">ver todos</a></div>':'');
  if(!items.length){list.innerHTML=avisoRepos+'<div class="empty">Nenhum aluno '+(q||filtroAluno!=='todos'||filtroPag!=='todos'||focoRepos||focoDif||DB.alunos.length?'encontrado':'cadastrado ainda — toque em <b>+ Novo</b> para começar')+'.</div>';return;}
  list.innerHTML=avisoRepos+listaAlfabetica(items);
}

/* ----- a ficha ----- */
function abrirFicha(id){
  if(!DB.alunos.find(x=>x.id===id))return;
  fichaId=id;
  const f=document.getElementById('ficha-aluno');if(!f)return;
  renderFicha();
  ajustarTopoFicha();
  f.scrollTop=0;
  f.classList.add('on');f.setAttribute('aria-hidden','false');
  document.body.classList.add('ficha-on');
  /* O "voltar" do Android fecha a ficha em vez de sair do app. */
  try{if(!(history.state&&history.state.ficha))history.pushState({ficha:1},'');}catch(e){}
}
/* As faixas de aviso do topo (endereço reserva, versão, grade-semente) ficam
   por cima de tudo. A ficha começa logo abaixo delas — senão a faixa cobria o
   "‹ Alunos" e não havia como voltar. */
function ajustarTopoFicha(qual){
  const f=document.getElementById(qual||'ficha-aluno');if(!f)return;
  let y=0;
  ['barra-versao','barra-semente'].forEach(i=>{
    const b=document.getElementById(i);
    if(!b||b.style.display==='none'||!b.offsetHeight)return;
    const r=b.getBoundingClientRect();if(r.top<=1)y=Math.max(y,r.bottom);
  });
  f.style.top=y>0?Math.round(y)+'px':'';
  f.classList.toggle('sob-faixa',y>0);
}
function esconderFicha(){
  fichaId=null;
  const f=document.getElementById('ficha-aluno');
  if(f){f.classList.remove('on');f.setAttribute('aria-hidden','true');}
  if(!rmAberta)document.body.classList.remove('ficha-on');
  else{try{renderRenovaMes();}catch(e){}}
}
function fecharFicha(){
  if(!fichaId)return;
  esconderFicha();
  try{if(history.state&&history.state.ficha)history.back();}catch(e){}
}
window.addEventListener('popstate',()=>{if(fichaId)esconderFicha();});

/* Abre o discador do celular com o número do cadastro. */
function ligarAluno(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const d=String(a.tel||'').replace(/\D/g,'');
  if(!d){toast('Sem telefone no cadastro');return;}
  location.href='tel:'+d;
}
function fxBotao(cls,fn,txt){return '<button class="fic-b '+cls+'" onclick="'+fn+'">'+txt+'</button>';}
function fxSecao(titulo,corpo){return corpo?'<div class="fic-sec"><div class="fic-sec-t">'+titulo+'</div>'+corpo+'</div>':'';}
function renderFicha(){
  const box=document.getElementById('fic-corpo');if(!box)return;
  const a=DB.alunos.find(x=>x.id===fichaId);
  if(!a){fecharFicha();return;}                 // excluído: a ficha sai sozinha
  const id=a.id, ativo=ehAtivoAluno(a);
  const ag=agendaDoMes(a), mens=Number(a.mensalidade)||0;
  const agDif=!creditosUnicos()&&!temFamilia(a)&&ag.total>0&&ag.valor!==mens;
  const difere=agDif&&!difSilenciada(a);
  const loc=usaLocacao(a);
  const c=saldo(a,'creditos'), g=saldo(a,'credGrupo'), r=reposValidas(a), l=saldo(a,'locCred');
  /* Um pacote só (07/11): quem não é misto vê UM saldo, o do pacote, e um
     botão de aula; os dois saldos e os dois botões só para quem tem os dois. */
  const temGrupo=ehMisto(a)&&!unificado(a);
  const campo=campoDoPacote(a),grpPac=tipoDoPacote(a)==='grupo';
  const nomePac=ehGrupoTipo(a.tipo)&&a.tipo!=='Grupo'?a.tipo:(grpPac?(a.grupoTipo||'Grupo'):(a.tipo||'Particular'));
  const venc=reposVencendo(a);
  const dep=ehDependenteFamilia(a),status=statusFinanceiro(a);
  const devendo=!dep&&status!=='pago';
  const av=(a.avaliacoes&&a.avaliacoes.length)?a.avaliacoes[a.avaliacoes.length-1]:null;
  const nomeTopo=document.getElementById('fic-top-nome');if(nomeTopo)nomeTopo.textContent=a.nome;

  /* cabeçalho */
  const qtdPac=campo==='credGrupo'?(Number(a.planoGrupo)||0):(unificado(a)?pacoteDoAluno(a):(Number(a.plano)||0));
  const gtM=String(a.grupoTipo||'grupo').toLowerCase();
  const plano=temGrupo?((Number(a.plano)||0)+' particular'+(Number(a.plano)===1?'':'es')+' + '+(Number(a.planoGrupo)||0)+' em '+gtM+' por mês'):(qtdPac>0?('Pacote '+nomePac+' · '+qtdPac+' aula'+(qtdPac===1?'':'s')+'/mês'):'sem pacote');
  const chips=[];
  if(PRO_MULTI&&profDoAluno(a))chips.push('<span class="fic-chip">👨‍🏫 '+esc(profNome(profDoAluno(a)))+'</span>');
  const pf=perfilDe(a);if(pf!=='tenis'&&pf!=='personal')chips.push('<span class="fic-chip">'+(PERFIL_LABELS[pf]||'')+'</span>');
  if(av)chips.push('<span class="fic-chip" style="background:'+metalDe(av.nivel).d+';color:#fff;-webkit-text-fill-color:#fff">📈 '+esc(av.nivel||'—')+'</span>');
  if(a.termoAceitoEm)chips.push('<span class="fic-chip">📄 termo aceito</span>');
  if(!ativo)chips.push('<span class="fic-chip">📦 inativo</span>');
  let h='<div class="fic-hero">'
    +'<div class="fic-hero-l"><div class="fic-nome">'+(ehPersonalTipo(a.tipo)?'💪 ':'🎾 ')+esc(a.nome)+'</div>'
    +'<div class="fic-sub">'+[esc(plano),(dep?'Incluído no plano família':fmt(mens)+'/mês')].filter(Boolean).map(x=>'<span class="fic-nw">'+x+'</span>').join(' · ')+'</div>'
    +(horarioFixoTxt(a)?'<div class="fic-sub fic-hora">🕐 '+esc(horarioFixoTxt(a))+'</div>':'')+'</div>'
    +'<span class="badge '+esc(status)+'">'+(status==='parcial'?(situacaoMensalidade(a).exato?'Parcial':'50%'):esc(status))+'</span></div>'
    +(chips.length?'<div class="fic-chips">'+chips.join('')+'</div>':'');

  h+=fichaFamilia(a);
  h+='<p class="hint">'+esc(saldoCompartilhadoTxt(a))+'</p><button type="button" class="btn btn-ghost" onclick="abrirBancoSaldo(\''+argJs(id)+'\')">Configurar saldo compartilhado</button>';
  if(!dep&&situacaoMensalidade(a).exato){
    const q=situacaoMensalidade(a);
    h+='<div class="pm-ficha"><span>Recebido: <b>'+fmt(q.recebido)+'</b></span><span>Falta: <b>'+fmt(q.falta)+'</b></span>'
      +(q.excedente?'<p>Recebido acima da mensalidade atual: '+fmt(q.excedente)+'. Confira o cadastro e os lançamentos.</p>':'')+'</div>';
  }
  /* saldos */
  /* Barra de créditos igual à do app do aluno: quanto do pacote ainda resta. */
  const barra=(v,tot)=>{tot=Number(tot)||0;if(tot<=0||v<0)return '';
    return '<i class="fic-prog" title="'+v+' de '+tot+'"><i style="width:'+Math.max(0,Math.min(100,Math.round(v/tot*100)))+'%"></i></i>';};
  const tile=(v,rot,extra,neg,bar)=>'<div class="fic-tile'+(neg?' neg':'')+'" data-pulsa="'+id+'"><b>'+v+'</b><span>'+rot+'</span>'+(extra?'<small>'+extra+'</small>':'')+(bar||'')+'</div>';
  const totPart=Number(unificado(a)?pacoteDoAluno(a):a.plano)||0;   // pacote único soma particular + grupo
  let t='';
  if(temGrupo){                                   // misto: os dois saldos
    t+=tile(fmtCred(c),c<0?'aula(s) devendo':'crédito'+(c===1?'':'s')+' particular'+(c===1?'':'es')+(totPart>0?' · de '+totPart:''),c<0?fmt(devidoExtraPart(a))+' extra a cobrar':(creditosUnicos()?vencimentoTxt(a,['creditos']):''),c<0,barra(c,totPart));
    t+=tile(fmtCred(g),'grupo'+(Number(a.planoGrupo)>0?' · de '+Number(a.planoGrupo):''),g<0?fmt(devidoExtraGrupo(a))+' extra a cobrar':(creditosUnicos()?vencimentoTxt(a,['credGrupo']):''),g<0,barra(g,a.planoGrupo));
  }else{                                          // um pacote: um saldo, o do pacote
    const v=campo==='credGrupo'?g:c,outro=campo==='credGrupo'?c:g,doNome=grpPac?' de '+String(nomePac).toLowerCase():'';
    const devido=campo==='credGrupo'?devidoExtraGrupo(a):devidoExtraPart(a);
    t+=tile(fmtCred(v),v<0?'aula(s) devendo':'crédito'+(v===1?'':'s')+doNome+(qtdPac>0?(creditosUnicos()?' · pacote de ':' · de ')+qtdPac:''),v<0?fmt(devido)+' extra a cobrar':(creditosUnicos()?vencimentoTxt(a,[campo]):''),v<0,barra(v,qtdPac));
    const fp=saldoForaDoPacote(a);
    if(outro)t+=tile(fmtCred(outro),(campo==='credGrupo'?'particular':'grupo')+(outro<0&&!(fp&&fp.mesmoTipo)?' · aula de outro tipo':' · fora do pacote'),
      outro<0?(fp&&fp.mesmoTipo?'conferir no cadastro':fmt(campo==='credGrupo'?devidoExtraPart(a):devidoExtraGrupo(a))+' extra a cobrar'):'',outro<0);
  }
  if(!creditosUnicos()&&(r>0||venc>0))t+=tile(fmtCred(r),'reposiç'+(r===1?'ão':'ões'),venc>0?fmtCred(venc)+' vence(m) '+prazoReposTxt(a):'',false);
  if(loc)t+=tile(fmtCred(l)+'h','locação',l<0?'devendo':'',l<0);
  h+='<div class="fic-tiles">'+t+'</div>';
  if(ag.total>0)h+='<div class="fic-agenda">📅 '+(ag.part>0&&ag.grupo>0?(ag.part+' aula(s) + '+ag.grupo+' em grupo'):(ag.total+' aula(s)'))+' na agenda deste mês</div>';

  /* pendências: só o que pede decisão agora */
  let pend='';
  if(devendo&&ativo)pend+='<div class="fic-pend"><p>💸 Mensalidade do mês '+(status==='parcial'?'paga parcialmente':'em aberto')+' · falta <b>'+fmt(saldoMensalidade(a))+'</b>'+(descontoDoMes(a)?' <small>(com desconto)</small>':'')+'</p>'
    +(a.tel?'<div class="fic-g2">'+fxBotao('ok',"marcarPago('"+id+"')",BI.money+'Registrar pagamento')+fxBotao('wa',"cobrar('"+id+"')",'💬 Cobrar no WhatsApp')+'</div>'
      :fxBotao('ok',"marcarPago('"+id+"')",BI.money+'Registrar pagamento'))+'</div>';
  if(difere)pend+='<div class="fic-pend"><p>📅 A agenda do mês dá <b>'+fmt(ag.valor)+'</b>; o cadastro diz <b>'+fmt(mens)+'</b>.</p><div class="fic-g2">'
    +fxBotao('ouro',"cobrarPelaAgenda('"+id+"')",'Cobrar '+fmt(ag.valor))
    +fxBotao('neutro',"manterValorAnotado('"+id+"')",'Manter '+fmt(mens))+'</div></div>';
  if(a.difUndo&&a.difUndo.mes===mesReal()){const manteve=a.difUndo.acao==='manter'||(!a.difUndo.acao&&a.difOk);
    pend+='<div class="fic-pend"><p>↩︎ '+(manteve?'Você manteve '+fmt(mens)+' este mês (a diferença da agenda volta a ser conferida na virada).':'Você cobrou pela agenda este mês.')+'</p>'
    +fxBotao('neutro',"desfazerDecisaoDif('"+id+"')",manteve?'Desfazer':'Desfazer cobrança')+'</div>';}
  {const fp=saldoForaDoPacote(a);
   if(fp&&fp.mesmoTipo)pend+='<div class="fic-pend"><p>🧮 '+fmtCred(fp.v)+' '+(fp.cp==='credGrupo'?'de grupo':'particular(es)')+' fora do pacote'
     +(fp.v<0&&fp.mesmoTipo?' (aula do pacote que saiu do saldo errado)':'')+'. No cadastro, "Juntar ao pacote" deixa um saldo só.</p>'
     +fxBotao('neutro',"abrirJuntarSaldo('"+id+"')",'Conferir e juntar')+'</div>';}
  if(venc>0&&!creditosUnicos())pend+='<div class="fic-pend"><p>⏳ '+fmtCred(venc)+' reposição(ões) vencem '+prazoReposTxt(a)+'.</p>'
    +fxBotao('neutro',"usarRepos('"+id+"')",BI.undo+'Usar reposição')+'</div>';
  if(pend)h+='<div class="fic-sec fic-sec-pend"><div class="fic-sec-t">Pede atenção</div>'+pend+'</div>';

  h+=fxSecao('Presença e locação',fxBotao('prim','irAgendaOperacao()',BI.check+'Abrir Agenda para registrar'));
  const avulsa=ativo&&perfilDe(a)!=='locacao'&&perfilDe(a)!=='torneio'&&!temAulaAgendadaHoje(id)&&bancoSaldo(a,'creditos')?.modo!=='horario'
    ?fxBotao('neutro',"lancarAulaAvulsaFicha('"+id+"'"+(grpPac&&!temGrupo?",'grupo'":"")+")",BI.check+(temGrupo?'Registrar avulsa particular':'Registrar aula avulsa'))
      +(temGrupo?fxBotao('neutro',"lancarAulaAvulsaFicha('"+id+"','grupo')",BI.check+'Registrar avulsa em grupo'):'')
    :'';

  /* dinheiro */
  let din='';
  if(devendo&&!ativo)din+=fxBotao('ok',"marcarPago('"+id+"')",BI.money+'Registrar pagamento');
  if(agDif&&!difere)din+=fxBotao('neutro',"cobrarPelaAgenda('"+id+"')",'📅 Cobrar pela agenda ('+fmt(ag.valor)+')');

  /* Já renovado: mostra a data; renovarMes preserva o saldo numa segunda tentativa. */
  const renov=renovacoesDoMes(a);
  const ultRenov=renov.length?new Date(Math.max(...renov.map(x=>x.ts||0))):null;
  din+=ultRenov?fxBotao('neutro feito',"renovarMes('"+id+"')",'✓ Renovado em '+String(ultRenov.getDate()).padStart(2,'0')+'/'+String(ultRenov.getMonth()+1).padStart(2,'0'))
    :fxBotao('neutro',"renovarMes('"+id+"')",'🔄 Renovar créditos do mês');
  /* Desconto de reposições: só aparece quando dá para usar (ativo, mês em
     aberto, reposição válida e pacote que comporte meia aula de 25%). */
  const dsc=descontoDoMes(a);
  let descH='';
  if(dsc)descH='<div class="fic-desc">💸 Desconto deste mês: <b>'+fmtCred(dsc.qtd)+' reposição(ões) = '+fmt(dsc.valor)+'</b> · paga <b>'+fmt(valorDoMes(a))+'</b></div>'
    +(a.status!=='pago'?fxBotao('neutro',"desfazerDescontoRepos('"+id+"')",'↩︎ Desfazer desconto'):'');
  else if(!creditosUnicos()&&ativo&&a.status==='pendente'&&r>0){
    const di=descReposInfo(a);
    if(di&&di.teto>0)din+=fxBotao('neutro',"descontarReposicoes('"+id+"')",'💸 Descontar reposições (até 25%)');
  }
  h+=fxSecao('Dinheiro','<div class="fic-g2">'+din+'</div>'+descH);

  /* histórico */
  const ult=ultimasAulas(id,5);
  const lista=ult.length?ult.map(p=>'<div class="fic-li"><span>'+fmtDataCurta(p.data)+'</span><span>'+(p.hora&&p.hora!=='—'?esc(p.hora)+'h':'')+'</span></div>').join('')
    :'<div class="fic-vazio">Nenhuma aula registrada ainda.</div>';
  h+=fxSecao('Últimas aulas','<div class="fic-lista">'+lista+'</div><div class="fic-g2">'
    +fxBotao('neutro',"openHistAulas('"+id+"')",'📅 Todas as aulas')
    +fxBotao('neutro',"abrirExtrato('"+id+"')",'📋 Extrato de créditos')+'</div>');

  /* ajustes: somam saldo sem aula nem pagamento — longe dos botões de aula,
     e cada um pede confirmação */
  const ajustes=fxSecao('Ajustes de saldo','<p class="fic-nota">Use só para corrigir o saldo sem registrar pagamento.</p><div class="fic-g2">'
    +(creditosUnicos()?'':fxBotao('neutro',"addRepos('"+id+"')",BI.plus+'Anotar reposição'))
    +fxBotao('neutro',"abrirCorrecaoSaldoFicha('"+id+"')",'Corrigir saldo')+'</div>');

  /* pedagógico */
  let ped=fxBotao('neutro',"openRegistroModal('"+id+"')",'📝 Registro da aula')
    +fxBotao('neutro',"openAvalModal('"+id+"')",BI.chart+'Avaliar');
  if(av)ped+=fxBotao('neutro',"openAvalExport('"+id+"')",'📤 Devolutiva');
  h+=fxSecao('Treino','<div class="fic-g2">'+ped+'</div>');

  /* Ações ocasionais ficam disponíveis sem alongar a ficha inicial. */
  h+='<details class="fic-sec" id="fic-mais-acoes"><summary class="fic-sec-t" style="cursor:pointer;min-height:44px;display:list-item;padding-top:12px">Mais ações</summary>'+avulsa+ajustes;

  /* whatsapp */
  const wa=a.tel
    ?'<div class="fic-g2">'+fxBotao('wa',"enviarAcesso('"+id+"')",'🔑 Enviar acesso · '+esc(a.codigo||'—'))
      +fxBotao('wa',"enviarRenovacaoWa('"+id+"')",'📲 Mensagem de renovação')
      +fxBotao('neutro',"ligarAluno('"+id+"')",'📞 Ligar · '+esc(a.tel))+'</div>'
    :'<div class="fic-vazio">🔑 Código de acesso: <b>'+esc(a.codigo||'—')+'</b> · sem telefone no cadastro</div>';
  h+=fxSecao('WhatsApp',wa);

  /* cadastro */
  let cad=(!dep?fxBotao('neutro',"novoDependenteFamilia('"+id+"')",'👪 Adicionar dependente'):'')+fxBotao('neutro',"openAlunoModal('"+id+"')",'✏️ Editar cadastro')
    +fxBotao('neutro',"arquivarAluno('"+id+"')",ativo?'📦 Marcar inativo':'✅ Reativar aluno');
  h+=fxSecao('Cadastro','<div class="fic-g2">'+cad+'</div>'
    +'<button class="fic-excluir" onclick="delAluno(\''+id+'\')">Excluir aluno</button>');

  h+='</details>';
  box.innerHTML=h;
  ajustarTopoFicha();
}

/* ================= LANÇAMENTOS ================= */
/* ===== Caixa enxuta (2026-10) =====
   Tudo que se lança na Caixa cai no dia que ela está mostrando (hoje, ou o dia
   escolhido nas setas, para lançar o que ficou esquecido) e o mês segue a data,
   sempre — antes o lançamento rápido gravava o mês do cabeçalho com a data de
   hoje, e com outro mês aberto ele sumia das duas listas. Os atalhos usam os
   valores do Financeiro, e todo lançamento novo oferece "desfazer" por 6s:
   botão menor erra mais, desfazer custa um toque. */
function cxDiaLanc(){return caixaDia||dKey(new Date());}
/* Dia padrão para lançar fora da Caixa: hoje, ou um dia do mês que está aberto
   no cabeçalho (para não sumir de onde ele está olhando). */
function diaPadraoDoMes(){
  const mk=monthKey(),hoje=dKey(new Date());
  if(mk===hoje.slice(0,7))return hoje;
  if(mk>hoje.slice(0,7))return mk+'-01';
  const p=mk.split('-');return dKey(new Date(Number(p[0]),Number(p[1]),0));
}
/* Aberto da Caixa: o dia que ela mostra. De outra tela: diaPadraoDoMes. */
function diaDoModal(){const pg=document.getElementById('pg-lanc');return (pg&&pg.classList.contains('on'))?cxDiaLanc():diaPadraoDoMes();}
function dataValida(k){return /^\d{4}-\d{2}-\d{2}$/.test(String(k||''))&&!isNaN(new Date(k+'T12:00:00'));}
function diaCurto(k){const p=String(k).split('-');return p[2]+'/'+p[1];}
function lancarNovo(rec,txt){
  rec.id='l'+Date.now()+(rec.locacaoCredito?'-loc-'+Math.random().toString(36).slice(2):'');
  if(!dataValida(rec.data))rec.data=dKey(new Date());
  rec.mes=rec.data.slice(0,7);
  DB.lancamentos.push(rec);
  if(rec.locacaoCredito){const a=DB.alunos.find(a=>a.id===rec.alunoId);mover(a,'locCred',rec.horas,'Locação paga · '+duracaoLocTxt(rec.duracaoMin),rec.id);}
  if(rec.cat==='mensalidade'&&rec.alunoId)atualizarSituacaoExata(DB.alunos.find(a=>a.id===rec.alunoId),rec.competenciaMensalidade||rec.mes);
  persist();renderAll();
  const quando=rec.data===dKey(new Date())?'':' em '+diaCurto(rec.data);
  toastDesfazer(txt+quando,()=>desfazerLancNovo(rec.id));
  return rec;
}
function desfazerLancNovo(id){
  if(!(DB.lancamentos||[]).some(l=>l.id===id)){toast('Esse lançamento já não está lá');return;}
  if(delLanc(id)!==false)toast('Lançamento desfeito');
}
function quickLanc(desc,valor,modal){
  quickLancFull(desc,valor,desc.includes('Locação')?'locacao':'avulsa',modal);
}
/* Botão rápido com categoria explícita (usado pelos botões que o João cria). */
function quickLancFull(desc,valor,cat,modal,horas){
  if(cat==='locacao'){abrirReceitaLocacao({desc,valor,horas,data:cxDiaLanc()});return;}
  if(acaoRepetida('q-'+desc+'-'+valor)){toast('Esse lançamento acabou de ser feito');return;}
  const v=Number(valor)||0,rec={desc,valor:v,cat:cat||'avulsa',modal:modal||'tenis',data:cxDiaLanc()};
  if(Number(horas)>0)rec.horas=Number(horas);
  lancarNovo(rec,desc+' · '+fmt(v)+' lançado');
}
/* Locação: calcula em minutos inteiros e arredonda apenas o total em centavos. */
function precoHoraLocacao(){const v=Number((DB.precos||{}).locacao);return Number.isFinite(v)&&v>0?v:0;}
function minutosTextoLocacao(val){
  const t=String(val??'').trim().toLowerCase();
  if(!t)return 0;
  const hh=t.match(/^(\d{1,2})\s*(?::|h)\s*([0-5]?\d)(?:\s*min)?$/);
  const soH=t.match(/^(\d{1,2})\s*h$/);
  const n=hh?60*Number(hh[1])+Number(hh[2]):soH?60*Number(soH[1]):/^\d{1,2}(?:[.,]\d+)?$/.test(t)?Math.round(60*Number(t.replace(',','.'))):NaN;
  return Number.isInteger(n)&&n>0&&n<=1440?n:null;
}
function duracaoLocEntrada(min){return Math.floor(min/60)+':'+String(min%60).padStart(2,'0');}
function duracaoLocTxt(min){return (min>=60?Math.floor(min/60)+'h':'')+(min%60?(min>=60?' ':'')+min%60+' min':'');}
function valorLocacaoPorMinutos(min,vh){
  return Math.round(centavosPagamento(vh)*Math.max(60,min)/60)/100;
}
function lancMinutosLidos(px){return minutosTextoLocacao((document.getElementById(px+'-horas')||{}).value);}
function lancHorasLidas(px){const m=lancMinutosLidos(px);return m===null?null:m/60;}
function lancCatMudou(px,soMostrar){
  const cat=(document.getElementById(px+'-cat')||{}).value,w=document.getElementById(px+'-horas-wrap');if(!w)return;
  w.style.display=cat==='locacao'?'':'none';
  if(px==='l'){
    const temAluno=!!document.getElementById('l-aluno').value;
    document.getElementById('l-loc-saldo-wrap').hidden=cat!=='locacao'||!temAluno;
    document.getElementById('l-loc-saldo').disabled=!temAluno||cat!=='locacao';
    if(!temAluno||cat!=='locacao')document.getElementById('l-loc-saldo').checked=false;
    document.getElementById('l-salvar').textContent=cat==='locacao'?'Registrar pagamento de locação':cat==='mensalidade'?'Abrir formulário de mensalidade':'Lançar';
  }
  if(cat==='locacao'&&!soMostrar){const el=document.getElementById(px+'-horas');if(el&&!el.value){el.value='1:00';lancHorasMudou(px);return;}}
  lancHorasDica(px);
}
function lancHorasMudou(px){
  const min=lancMinutosLidos(px),vh=precoHoraLocacao(),v=document.getElementById(px+'-valor');
  if(v&&vh){v.value=min?valorLocacaoPorMinutos(min,vh).toFixed(2):'';}
  lancHorasDica(px);
}
function lancHorasPasso(px,d){
  const el=document.getElementById(px+'-horas');if(!el)return;
  el.value=duracaoLocEntrada(Math.min(1440,Math.max(1,(lancMinutosLidos(px)||60)+Math.round(d*60))));lancHorasMudou(px);
}
function lancHorasDica(px){
  const el=document.getElementById(px+'-horas-dica');if(!el)return;
  const min=lancMinutosLidos(px),vh=precoHoraLocacao();
  el.textContent=min===null?'Use horas:minutos (ex.: 1:47), de 0:01 até 24:00.'
    :!vh?'Sem tarifa configurada. Defina em Financeiro → Valores avulsos ou informe o valor combinado.'
    :min?duracaoLocTxt(min)+' · 1ª hora '+fmt(vh)+(min>60?' + '+(min-60)+' min':' (mínimo)')+' · total sugerido '+fmt(valorLocacaoPorMinutos(min,vh)):'Use horas:minutos (ex.: 1:47).';
}
function abrirReceitaLocacao(o={}){
  openLancModal();
  if(o.alunoId)document.getElementById('l-aluno').value=o.alunoId;
  document.getElementById('l-cat').value='locacao';
  if(o.data)document.getElementById('l-data').value=o.data;
  if(o.horas>0)document.getElementById('l-horas').value=duracaoLocEntrada(Math.round(o.horas*60));
  lancCatMudou('l');lancHorasMudou('l');
  if(o.desc&&!o.horas)document.getElementById('l-desc').value=o.desc;
  if(Number(o.valor)>0&&!precoHoraLocacao())document.getElementById('l-valor').value=Number(o.valor).toFixed(2);
  document.getElementById('l-loc-saldo').checked=!!(o.credito&&document.getElementById('l-aluno').value);
}
function lancAlunoMudou(){
  const id=(document.getElementById('l-aluno')||{}).value,a=id&&DB.alunos.find(x=>x.id===id),c=document.getElementById('l-cat');
  if(a&&a.perfil==='locacao'&&c&&c.value==='avulsa')c.value='locacao';
  document.getElementById('l-loc-saldo').checked=false;lancCatMudou('l');
}
function quickLancCustom(i){const b=(DB.botoesLanc||[])[i];if(!b)return;quickLancFull(b.label,b.valor,b.cat,b.modal);}
function quickLancFixo(i){const f=atalhosFixos()[i];if(!f)return;
  if(f.horas)quickLancFull(f.desc+' '+fmtCred(f.horas)+'h',f.valor,'locacao',f.modal,f.horas);else quickLanc(f.desc,f.valor,f.modal);}
function atalhosFixos(){
  const pr=DB.precos||{},n=(v,d)=>Number(v)>0?Number(v):d;
  return [
    {desc:'Avulsa Particular',rot:'Avulsa particular',valor:n(pr.avulsaPart,170)},
    {desc:'Avulsa Grupo',rot:'Avulsa grupo',valor:n(pr.avulsaGrupo,95)},
    {desc:'Locação de Quadra',rot:'Registrar locação',valor:n(pr.locacao,70),horas:1},
    {desc:'Personal avulso',rot:'Personal',valor:n(pr.personal,130),modal:'personal'}];
}
let cxEditando=false;
function cxAlternaEdicao(){cxEditando=!cxEditando;renderQuickLanc();}
/* Atalhos em fichas pequenas, três por linha: os 4 fixos e os que o João criou.
   O ✕ e o "＋ Novo atalho" só aparecem em "Editar atalhos". */
function renderQuickLanc(){
  const el=document.getElementById('quick-lanc');if(!el)return;
  const ficha=(onc,rot,valor,cls,x)=>'<button class="cx-at'+(cls?' '+cls:'')+'" onclick="'+onc+'"><span>'+esc(rot)+'</span><b>'+fmt(Number(valor)||0)+'</b>'+(x||'')+'</button>';
  let h=atalhosFixos().map((f,i)=>ficha('quickLancFixo('+i+')',f.rot,f.valor,cxEditando?'fixo':'')).join('');
  (DB.botoesLanc||[]).forEach((b,i)=>{
    h+=ficha('quickLancCustom('+i+')',b.label,b.valor,'meu',
      cxEditando?'<i class="cx-at-x" title="Remover atalho" onclick="event.stopPropagation();delBotaoLanc('+i+')">✕</i>':'');
  });
  if(cxEditando)h+='<button class="cx-at novo" onclick="openBotaoModal()"><span>＋ Novo atalho</span><b>criar</b></button>';
  el.innerHTML=h;
  const ed=document.getElementById('cx-editar');if(ed)ed.textContent=cxEditando?'✓ Pronto':'✎ Editar atalhos';
  const t=document.getElementById('cx-lancar-t'),d=cxDiaLanc();
  if(t)t.textContent=d===dKey(new Date())?'Lançar hoje':('Lançar em '+diaCurto(d));
}
function openBotaoModal(){
  document.getElementById('bt-nome').value='';
  document.getElementById('bt-valor').value='';
  document.getElementById('bt-cat').value='avulsa';
  document.getElementById('bt-tipo').value='tenis';
  document.getElementById('ov-botao').classList.add('on');
}
function salvarBotaoLanc(){
  const label=document.getElementById('bt-nome').value.trim();
  const valor=Number(document.getElementById('bt-valor').value);
  if(!label||!valor){toast('Dê um nome e um valor ao botão');return;}
  if(!Array.isArray(DB.botoesLanc))DB.botoesLanc=[];
  DB.botoesLanc.push({label,valor,cat:document.getElementById('bt-cat').value,modal:document.getElementById('bt-tipo').value});
  logAct('Novo botão de lançamento: '+label);
  persist();closeModal('ov-botao');renderQuickLanc();toast('Atalho "'+label+'" criado ✓');
}
function delBotaoLanc(i){
  if(!Array.isArray(DB.botoesLanc)||!DB.botoesLanc[i])return;
  if(!confirm('Remover o atalho "'+DB.botoesLanc[i].label+'"?\n\nOs lançamentos já feitos com ele continuam.'))return;
  DB.botoesLanc.splice(i,1);persist();renderQuickLanc();toast('Atalho removido');
}
function openLancModal(){
  document.getElementById('l-desc').value='';document.getElementById('l-valor').value='';
  const sel=document.getElementById('l-aluno');
  if(sel){sel.innerHTML='<option value="">— ninguém —</option>'+DB.alunos.slice().sort((a,b)=>a.nome.localeCompare(b.nome)).map(a=>`<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join('');sel.value='';}
  document.getElementById('l-loc-saldo').checked=false;
  document.getElementById('l-cat').value='avulsa';
  const lh=document.getElementById('l-horas');if(lh)lh.value='';lancCatMudou('l');
  const dt=document.getElementById('l-data');if(dt)dt.value=diaDoModal();
  document.getElementById('ov-lanc').classList.add('on');
}
function saveLanc(){
  if(!document.getElementById('ov-lanc').classList.contains('on'))return;
  const desc0=document.getElementById('l-desc').value.trim();
  const valor=Number(document.getElementById('l-valor').value);
  const alunoId=document.getElementById('l-aluno')?document.getElementById('l-aluno').value:'';
  const a=alunoId?DB.alunos.find(x=>x.id===alunoId):null;
  const catSel=document.getElementById('l-cat').value,min=catSel==='locacao'?lancMinutosLidos('l'):0;
  const data=(document.getElementById('l-data')||{}).value||cxDiaLanc();
  if(!dataPagamentoValida(data)){toast('Escolha uma data válida');return;}
  if(catSel==='mensalidade'){
    if(!a){toast('Vincule um aluno para registrar a mensalidade por mês.');return;}
    if(ehDependenteFamilia(a)){toast('Mensalidade da família: vincule o recebimento ao responsável.');return;}
    closeModal('ov-lanc');registrarPagamento(a.id,{valor,mes:data.slice(0,7),data});return;
  }
  if(catSel==='locacao'&&!min){toast('Informe a duração da locação. Ex.: 1:47.');return;}
  const desc=desc0||(catSel==='locacao'?('Locação '+duracaoLocTxt(min)+(a?' · '+a.nome:'')):(a?a.nome:''));
  if(!Number.isFinite(valor)||valor<=0||!desc){toast('Informe um valor positivo e uma descrição (ou vincule um aluno)');return;}
  const rec={desc,valor:centavosPagamento(valor)/100,cat:catSel,data};
  if(catSel==='locacao'){
    rec.horas=min/60;rec.duracaoMin=min;
    if(document.getElementById('l-loc-saldo').checked){
      if(!a||!ehDono()||_conflitoNuvem||window._espacoTrocou){toast('Confira o locatário e a sincronização antes de lançar saldo.');return;}
      if(!confirm('Registrar '+fmtRs(rec.valor)+' de '+a.nome+' e adicionar '+duracaoLocTxt(min)+' ao saldo de locação?'))return;
      rec.locacaoCredito=true;
    }
  }
  if(a){rec.alunoId=a.id;if(ehPersonalTipo(a.tipo)&&catSel!=='locacao')rec.modal='personal';}
  if(catSel==='locacao')rec.modal='tenis';
  closeModal('ov-lanc');
  lancarNovo(rec,'Receita lançada'+(a?(' · '+a.nome.split(' ')[0]):'')+' · '+fmt(valor));
}
function delLanc(id){
  const morta=(DB.lancamentos||[]).find(l=>l.id===id);
  if(morta&&morta.locacaoCredito){
    const a=DB.alunos.find(x=>x.id===morta.alunoId);
    const mov=(DB.movs||[]).find(m=>m.ref===morta.id&&m.campo==='locCred'&&m.delta>0);
    const titular=mov&&DB.alunos.find(x=>x.id===mov.alunoId);
    if(!a||!titular||titularSaldo(a,'locCred')!==titular){toast('Confira o vínculo e o extrato antes de remover esta locação. Nada mudou.');return false;}
    mover(a,'locCred',-Number(mov.delta),'Locação paga estornada',morta.id);
  }
  if(morta)marcarRemovida('lancamentos',morta);   // para sair da nuvem também
  DB.lancamentos=DB.lancamentos.filter(l=>l.id!==id);
  if(morta&&morta.alunoId)atualizarSituacaoExata(DB.alunos.find(a=>a.id===morta.alunoId),morta.competenciaMensalidade||morta.mes);
  persist();renderAll();
}
/* ===== Editar um lançamento =====
   Corrigir um valor digitado errado custava apagar e lançar de novo — e apagar
   levava junto a data e o vínculo com o aluno, que ninguém lembra de refazer.
   Agora a linha da Caixa abre para edição.

   O mês vem da data, e não de um campo próprio: mudar a data para outro mês
   tem de mudar o mês junto, senão o lançamento fica escondido — some da Caixa
   de agosto e não aparece na de setembro. */
let lancEditId=null;
function abrirLancEdit(id){
  const l=(DB.lancamentos||[]).find(x=>x.id===id);
  if(!l){toast('Lançamento não encontrado');return;}
  lancEditId=id;
  const av=l.alunoId?DB.alunos.find(x=>x.id===l.alunoId):null;
  document.getElementById('le-sub').textContent=av?('Vinculado a '+av.nome):'Sem vínculo com aluno';
  document.getElementById('le-desc').value=l.desc||'';
  document.getElementById('le-valor').value=Math.abs(Number(l.valor)||0);
  document.getElementById('le-data').value=l.data||'';
  document.getElementById('le-cat').value=l.cat||'outro';
  document.getElementById('le-despcat').value=l.despCat||'';
  const leh=document.getElementById('le-horas');if(leh){leh.value=Number(l.horas)>0?duracaoLocEntrada(Math.round(Number(l.horas)*60)):'';leh.readOnly=!!l.locacaoCredito;}
  document.getElementById('le-cat').disabled=!!l.locacaoCredito;
  document.querySelectorAll('#le-horas-wrap button').forEach(b=>b.disabled=!!l.locacaoCredito);
  leTrocouCat();
  document.getElementById('ov-lanc-edit').classList.add('on');
}
function leTrocouCat(){
  const c=(document.getElementById('le-cat')||{}).value;
  const w=document.getElementById('le-despcat-wrap');if(w)w.style.display=(c==='despesa')?'':'none';
  lancCatMudou('le',true);
  const lb=document.getElementById('le-valor-lbl');
  if(lb)lb.textContent=(c==='despesa')?'Valor da despesa (R$)':'Valor recebido (R$)';
  const av=document.getElementById('le-aviso');
  if(av)av.textContent=(c==='despesa')
    ? 'Despesa sai do saldo do mês. Digite o valor positivo — o app guarda como saída.'
    : '';
}
function salvarLancEdit(){
  const l=(DB.lancamentos||[]).find(x=>x.id===lancEditId);
  if(!l){toast('Lançamento não encontrado');closeModal('ov-lanc-edit');return;}
  const desc=(document.getElementById('le-desc').value||'').trim();
  const bruto=Number(document.getElementById('le-valor').value);
  const data=document.getElementById('le-data').value||'';
  const cat=document.getElementById('le-cat').value||'outro';
  if(!desc){toast('Informe a descrição');return;}
  if(!isFinite(bruto)||bruto<=0){toast('Informe um valor maior que zero');return;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(data)){toast('Escolha uma data válida');return;}
  const horasEd=cat==='locacao'?lancHorasLidas('le'):0;
  if(horasEd===null){toast('Tempo locado: use horas:minutos (ex.: 1:47).');return;}
  if(l.locacaoCredito&&(cat!=='locacao'||Math.round(horasEd*60)!==Math.round(l.horas*60))){toast('Esta duração virou saldo. Remova o lançamento e refaça com a duração correta.');return;}
  const antes=l.mes,competenciaAntes=l.competenciaMensalidade||l.mes;
  l.desc=desc;
  l.valor=(cat==='despesa')?-Math.abs(bruto):Math.abs(bruto);
  l.data=data;
  l.mes=data.slice(0,7);          // o mês segue a data, sempre
  l.cat=cat;
  if(cat==='despesa'){l.despCat=(document.getElementById('le-despcat').value||'').trim()||'Outros';}
  else delete l.despCat;
  if(cat==='locacao'&&horasEd){l.horas=horasEd;l.duracaoMin=Math.round(horasEd*60);}else{delete l.horas;delete l.duracaoMin;}
  if(l.alunoId){const a=DB.alunos.find(a=>a.id===l.alunoId);atualizarSituacaoExata(a,competenciaAntes);atualizarSituacaoExata(a,l.competenciaMensalidade||l.mes);}
  logAct('Editar lançamento: '+desc);
  persist();renderAll();closeModal('ov-lanc-edit');
  toast(antes!==l.mes
    ? ('✓ Salvo — mudou para '+(MESES[Number(l.mes.slice(5,7))-1]||'')+', abra aquele mês para ver')
    : '✓ Lançamento atualizado');
}
function removerLancEdit(){
  const l=(DB.lancamentos||[]).find(x=>x.id===lancEditId);
  if(!l){closeModal('ov-lanc-edit');return;}
  if(!confirm('Remover "'+l.desc+'" de '+fmt(Math.abs(Number(l.valor)||0))+'?\n\nIsso sai da Caixa e do Financeiro do mês.'+(l.locacaoCredito?' Também estorna o saldo de locação lançado junto.':'')))return;
  logAct('Remover lançamento: '+l.desc);
  if(delLanc(lancEditId)===false)return;
  closeModal('ov-lanc-edit');
  toast('Lançamento removido');
}
let filtroLancCat=null;   // null = tudo; 'in' | 'out' | 'mensalidade' | 'avulsa' | 'locacao' | 'outro'
let cxBusca='';
const LANC_CAT_LBL={mensalidade:'Mensalidades',avulsa:'Avulsas',locacao:'Locações',outro:'Outros'};
const CX_FILTROS=[['','Tudo'],['in','Entradas'],['out','Saídas'],['mensalidade','Mensal.'],['avulsa','Avulsas'],['locacao','Locações'],['outro','Outros']];
function cxFiltrar(f){filtroLancCat=f||null;renderMovs();}
function cxBuscar(v){cxBusca=String(v||'');renderMovs();}
function semAcentoCx(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();}
function catDoLanc(l){
  if(Number(l.valor)<0)return l.despCat||'Despesa';
  return {mensalidade:'Mensalidade',avulsa:'Avulsa',locacao:'Locação',outro:'Outro'}[l.cat]||'Outro';
}
/* Movimentações do mês aberto no cabeçalho: resumo (entrou/saiu/saldo),
   filtros, busca e a lista agrupada por dia. A lixeira saiu da linha (apagava
   sem perguntar); remover fica dentro do lançamento, com confirmação. */
function renderMovs(){
  try{renderCaixaDia();}catch(e){console.warn('caixa do dia',e);}
  try{renderQuickLanc();}catch(e){console.warn('atalhos',e);}
  const mk=monthKey();
  const doMes=(DB.lancamentos||[]).filter(l=>l.mes===mk);
  const ent=doMes.filter(l=>Number(l.valor)>0).reduce((t,l)=>t+Number(l.valor),0);
  const sai=doMes.filter(l=>Number(l.valor)<0).reduce((t,l)=>t-Number(l.valor),0);
  const tit=document.getElementById('cx-mes-t');
  if(tit)tit.textContent='Movimentações de '+((MESES[Number(mk.slice(5,7))-1]||'').toLowerCase()||mk);
  const res=document.getElementById('cx-mes-resumo');
  if(res)res.innerHTML='<div class="cx-res"><div><span>Entrou</span><b class="in">'+fmt(ent)+'</b></div>'
    +'<div><span>Saiu</span><b class="out">'+fmt(sai)+'</b></div>'
    +'<div><span>Saldo</span><b class="'+(ent-sai<0?'out':'in')+'">'+fmt(ent-sai)+'</b></div></div>';
  const fl=document.getElementById('cx-filtros');
  if(fl)fl.innerHTML=CX_FILTROS.map(([k,r])=>'<button class="'+((filtroLancCat||'')===k?'on':'')+'" onclick="cxFiltrar(\''+k+'\')">'+r+'</button>').join('');
  const bx=document.getElementById('cx-busca');if(bx&&bx.value!==cxBusca)bx.value=cxBusca;
  let movs=doMes;
  const f=filtroLancCat;
  if(f==='in')movs=movs.filter(l=>Number(l.valor)>0);
  else if(f==='out')movs=movs.filter(l=>Number(l.valor)<0);
  else if(f)movs=movs.filter(l=>l.cat===f&&Number(l.valor)>0);
  const q=semAcentoCx(cxBusca).trim();
  const nomeDe=l=>{const av=l.alunoId?DB.alunos.find(x=>x.id===l.alunoId):null;return av?av.nome:'';};
  if(q)movs=movs.filter(l=>semAcentoCx((l.desc||'')+' '+nomeDe(l)+' '+catDoLanc(l)).includes(q));
  movs=movs.slice().sort((a,b)=>{const da=diaDoLanc(a),db=diaDoLanc(b);return da!==db?(db>da?1:-1):String(b.id).localeCompare(String(a.id));});
  const el=document.getElementById('mov-list');if(!el)return;
  if(!movs.length){el.innerHTML='<div class="cx-vazio-mes">Nenhum lançamento'+((f||q)?' com esse filtro':'')+' neste mês.'
    +((f||q)?' <a onclick="cxFiltrar(\'\');cxBuscar(\'\')">ver tudo</a>':'')+'</div>';return;}
  const DS=['dom','seg','ter','qua','qui','sex','sáb'];
  let h='',diaAtual='';
  const grupos={};movs.forEach(l=>{const d=diaDoLanc(l);(grupos[d]=grupos[d]||[]).push(l);});
  movs.forEach(l=>{
    const d=diaDoLanc(l);
    if(d!==diaAtual){
      diaAtual=d;
      const g=grupos[d],e=g.filter(x=>Number(x.valor)>0).reduce((t,x)=>t+Number(x.valor),0),s=g.filter(x=>Number(x.valor)<0).reduce((t,x)=>t-Number(x.valor),0);
      const dow=dataValida(d)?DS[new Date(d+'T12:00:00').getDay()]+' · ':'';
      h+='<div class="cx-dia-t"><span>'+(d===dKey(new Date())?'Hoje · ':dow)+(dataValida(d)?diaCurto(d):'sem data')+'</span><b>'
        +(e?'<i class="in">+ '+fmt(e)+'</i>':'')+(s?' <i class="out">− '+fmt(s)+'</i>':'')+'</b></div>';
    }
    const saida=Number(l.valor)<0, nm=nomeDe(l);
    const vinc=(nm&&!(l.desc||'').includes(nm))?' · 🔗 '+esc(nm.split(' ')[0]):(nm?' · 🔗':'');
    h+='<div class="cx-mv" onclick="abrirLancEdit(\''+argJs(l.id)+'\')"><div class="cx-mv-l"><b>'+esc(l.desc||'—')+'</b><span>'+esc(catDoLanc(l))+(Number(l.horas)>0&&l.cat==='locacao'?' · ⏱ '+esc(duracaoLocTxt(Math.round(Number(l.horas)*60))):'')+vinc+(l.formaPagamento?' · '+esc(l.formaPagamento):'')+(l.competenciaMensalidade?' · mensalidade '+esc(l.competenciaMensalidade):'')+'</span></div>'
      +'<b class="cx-mv-v '+(saida?'out':'in')+'">'+(saida?'− ':'+ ')+fmt(Math.abs(Number(l.valor)||0))+'</b></div>';
  });
  el.innerHTML=h;
}
/* Cartão de categoria do Financeiro leva à Caixa filtrada naquela categoria. */
function verLancCategoria(cat){
  irParaAba('lanc');
  filtroLancCat=cat;cxBusca='';
  renderMovs();
  const el=document.getElementById('cx-filtros');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
}

/* ================= DASHBOARD & FINANCEIRO ================= */
/* ===== Vencimento com prazo =====
   O dia de vencimento de cada aluno já era guardado, editado e publicado — e
   nada lia esse campo. A lista de pendentes ordenava por valor: quem devia mais
   vinha primeiro, estivesse atrasado ou faltando duas semanas para vencer.

   diasAteVencer resolve a virada do mês: se o dia já passou há mais de 3, ele
   pertence ao mês que vem (dia 28 com hoje dia 2 = "vence em 26d", não "venceu
   há 4d"). A folga de 3 dias é o que mantém o vencido recente ainda como
   vencido, em vez de virar "falta um mês". */
function diasAteVencer(dia){
  const d=Number(dia);
  if(!(d>=1&&d<=31))return null;
  const hoje=new Date().getDate();
  let dif=d-hoje;
  if(dif<-3)dif+=30;
  return dif;
}
function vencDe(a){return diasAteVencer((a&&a.diaVenc)||10);}
/* Etiqueta e cor de urgência, no mesmo padrão que o resto do app usa. */
function rotuloVenc(dias){
  if(dias===null)return {txt:'sem dia',cls:'mut'};
  if(dias<0)return {txt:'venceu há '+(-dias)+'d',cls:'late'};
  if(dias===0)return {txt:'vence hoje',cls:'late'};
  if(dias<=5)return {txt:'vence em '+dias+'d',cls:'soon'};
  return {txt:'vence em '+dias+'d',cls:'mut'};
}
/* O aviso da virada pendente. Fica no Início porque é decisão que muda o
   saldo de todo mundo: tem que estar na cara, não escondido num menu. */
function renderViradaAviso(){
  const box=document.getElementById('virada-aviso');if(!box)return;
  if(precisaPassagem()){
    box.innerHTML='<div class="cons bad" style="margin-bottom:14px"><h4><span>🧮</span>Dezembro: passar para só créditos</h4>'
      +'<p>Antes de virar o mês e renovar, passe os saldos para só créditos: a sobra de novembro e as aulas antigas guardadas viram crédito, sem perder nenhuma. Você confere aluno por aluno antes, e dá para desfazer.'
      +'<br><button class="btn btn-clay" style="margin-top:9px;padding:7px 12px;font-size:12px" onclick="abrirPassagem()">🧮 Passar para só créditos</button></p></div>';
    return;
  }
  const V=viradaPendente();
  if(!V){box.innerHTML='';return;}
  if(creditosUnicos()){
    const venc=credExato(V.itens.reduce((t,x)=>t+x.venc,0));
    box.innerHTML='<div class="cons bad" style="margin-bottom:14px"><h4><span>🗓️</span>O mês virou — '+esc(V.de)+' → '+esc(V.para)+'</h4>'
      +'<p>Nada foi alterado ainda. O que sobrou de cada aluno continua como crédito.'
      +(venc?' '+fmtCred(venc)+' crédito(s) de '+V.itens.length+' aluno(s) passaram de 6 meses e saem quando você virar o mês.':'')
      +'<br><span class="hint">Renovar soma o pacote de cada um ao que sobrou. Virar o mês marca todos como "não pago".</span>'
      +'<br><button class="btn btn-clay" style="margin-top:9px;padding:7px 12px;font-size:12px" onclick="abrirRenovaMes()">🔄 Renovar o mês (todos)</button>'
      +' <button class="btn btn-ghost" style="margin-top:9px;padding:7px 12px;font-size:12px" onclick="aplicarViradaMes()">Só virar o mês</button></p></div>';
    return;
  }
  const comSobra=V.itens.filter(x=>x.sobra||x.sobraG).length;
  const comVenc=V.itens.filter(x=>x.venc).length;
  const detalhe=[comSobra?(comSobra+' aluno(s) com sobra a converter em reposição'):'',
                 comVenc?(comVenc+' com reposição passando de 4 meses'):'']
                .filter(Boolean).join(' · ')||'nenhum aluno tem sobra';
  box.innerHTML='<div class="cons bad" style="margin-bottom:14px"><h4><span>🗓️</span>O mês virou — '
    +esc(V.de)+' → '+esc(V.para)+'</h4>'
    +'<p>Nada foi alterado ainda. '+esc(detalhe)+'.'
    +'<br><span class="hint">Converter transforma o crédito que sobrou em reposição e marca todos como "não pago". Enquanto você não decidir, os saldos ficam como estão.</span>'
    +'<br><button class="btn btn-clay" style="margin-top:9px;padding:7px 12px;font-size:12px" onclick="abrirRenovaMes()">🔄 Renovar o mês (todos)</button>'
    +' <button class="btn btn-ghost" style="margin-top:9px;padding:7px 12px;font-size:12px" onclick="aplicarViradaMes()">Só converter</button>'
    +' <button class="btn btn-ghost" style="margin-top:9px;padding:7px 12px;font-size:12px" onclick="pularViradaMes()">Encerrar sem converter</button>'
    +'</p></div>';
}
/* ===== Início no layout de referência (30/09/2026) ========================
   Só apresentação: todos os números saem das mesmas contas de antes
   (contarAulas, ocupacao, contagemAlunos, atividadesHoje). O que é novo é a
   comparação com o mês anterior e o gráfico dia a dia — e os dois também são
   contarAulas, só que rodando para outro intervalo. */
const MESES_CURTO=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const DIASEM_CURTO=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
let atvInicioAberta=true, atvInicioTodas=false;

function deltaAulas(atual,anterior){
  // sem base no mês anterior não existe porcentagem honesta: não mostra nada
  if(!anterior)return null;
  return Math.round((atual-anterior)/anterior*100);
}
function pintarDelta(id,p){
  const e=document.getElementById(id);if(!e)return;
  if(p===null||!isFinite(p)){e.textContent='';e.className='jh-delta vazio';return;}
  e.textContent=(p>0?'↑ ':p<0?'↓ ':'= ')+Math.abs(p)+'%';
  e.className='jh-delta '+(p>0?'sobe':p<0?'desce':'igual');
}
function pintarAnel(id,frac){
  const c=document.getElementById(id);if(!c)return;
  const C=2*Math.PI*50, f=Math.max(0,Math.min(1,Number(frac)||0));
  c.style.strokeDasharray=(C*f).toFixed(1)+' '+C.toFixed(1);
  c.style.opacity=f>0?'1':'0';
}
function arcoPizza(pct){
  const p=Math.max(0,Math.min(100,Number(pct)||0));
  if(p<=0)return '';
  if(p>=100)return 'M18 7a11 11 0 1 1 0 22a11 11 0 1 1 0-22z';
  const a=p/100*2*Math.PI, x=18+11*Math.sin(a), y=18-11*Math.cos(a);
  return 'M18 18V7A11 11 0 '+(p>50?1:0)+' 1 '+x.toFixed(2)+' '+y.toFixed(2)+'z';
}
/* Série do gráfico: aulas acumuladas no mês, dia a dia. Acumulado porque o
   número do fim da linha é exatamente o da legenda — dá para conferir. */
function serieAulasMes(ano,mes){return comIndiceAgenda(()=>serieAulasMes_(ano,mes));}
function serieAulasMes_(ano,mes){
  const ult=new Date(ano,mes+1,0).getDate(), out=[];
  let t=0,p=0,te=0;
  for(let d=1;d<=ult;d++){
    const dia=new Date(ano,mes,d), c=contarAulas(dia,dia);
    t+=c.total;p+=c.personal;te+=c.tenis;
    out.push({total:t,personal:p,tenis:te});
  }
  return out;
}
/* O gráfico é a SOMA das aulas do mês dia a dia, então só sobe: um mês fraco
   não "desce", ele sobe mais devagar. Para isso aparecer (o João só via a
   linha subir num mês com menos aulas, 19/10), o Total do mês anterior vem
   junto, tracejado, na mesma régua de dias: ficar abaixo dele = menos aulas. */
function mesAntGraf(ano,mes){return mes===0?{ano:ano-1,mes:11}:{ano,mes:mes-1};}
function renderGraficoInicio(){
  const svg=document.getElementById('jh-graf');if(!svg)return;
  const s=serieAulasMes(curYear,curMonth), n=s.length;
  const ma=mesAntGraf(curYear,curMonth), s0=serieAulasMes(ma.ano,ma.mes);
  const temAnt=s0.length&&s0[s0.length-1].total>0;
  const W=300,H=120,top=8,base=112;
  const max=Math.max(1,s.length?s[n-1].total:0,temAnt?s0[Math.min(n,s0.length)-1].total:0);
  const xDe=i=>(n<=1?0:i/(n-1)*W);
  const yDe=v=>base-(v/max)*(base-top);
  const linha=k=>s.map((v,i)=>(i?'L':'M')+xDe(i).toFixed(1)+' '+yDe(v[k]).toFixed(1)).join(' ');
  const area=k=>linha(k)+' L'+W+' '+base+' L0 '+base+' Z';
  let hoje='';
  const h=new Date();
  if(h.getFullYear()===curYear&&h.getMonth()===curMonth){
    const x=xDe(h.getDate()-1).toFixed(1);
    hoje='<line class="hoje" x1="'+x+'" x2="'+x+'" y1="'+top+'" y2="'+base+'"/>';
  }
  const grade=[0.25,0.5,0.75,1].map(f=>'<line class="grade" x1="0" x2="'+W+'" y1="'+yDe(max*f).toFixed(1)+'" y2="'+yDe(max*f).toFixed(1)+'"/>').join('');
  svg.innerHTML='<defs>'
    +'<linearGradient id="jhg-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--jh-total,#FFC53D)" stop-opacity=".55"/><stop offset="1" style="stop-color:var(--jh-total,#FFC53D)" stop-opacity="0"/></linearGradient>'
    +'<linearGradient id="jhg-p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4CE06E" stop-opacity=".42"/><stop offset="1" stop-color="#4CE06E" stop-opacity="0"/></linearGradient>'
    +'<linearGradient id="jhg-e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8740" stop-opacity=".42"/><stop offset="1" stop-color="#FF8740" stop-opacity="0"/></linearGradient>'
    +'</defs>'+grade+hoje
    +'<path class="area" fill="url(#jhg-t)" d="'+area('total')+'"/>'
    +'<path class="area" fill="url(#jhg-p)" d="'+area('personal')+'"/>'
    +'<path class="area" fill="url(#jhg-e)" d="'+area('tenis')+'"/>'
    +'<path class="ln tenis" d="'+linha('tenis')+'"/>'
    +'<path class="ln personal" d="'+linha('personal')+'"/>'
    +(temAnt?'<path class="ln ant" d="'+s0.slice(0,n).map((v,i)=>(i?'L':'M')+xDe(i).toFixed(1)+' '+yDe(v.total).toFixed(1)).join(' ')+'"/>':'')
    +'<path class="ln total" d="'+linha('total')+'"/>';
  const li=document.getElementById('jh-leg-ant');if(li)li.hidden=!temAnt;
  pintarComparacaoGrafico(s,s0);
}
/* A comparação em números, embaixo do gráfico: o mesmo trecho dos dois meses
   (mês atual: do dia 1 até hoje, como no Comparativo; mês fechado: inteiro). */
function pintarComparacaoGrafico(s,s0){
  const el=document.getElementById('jh-graf-cmp');if(!el)return;
  const h=new Date(),hojeD=new Date(h.getFullYear(),h.getMonth(),h.getDate());
  const ehAtual=curYear===h.getFullYear()&&curMonth===h.getMonth(),ehFuturo=new Date(curYear,curMonth,1)>hojeD;
  const ma=mesAntGraf(curYear,curMonth),nomeAnt=MESES[ma.mes].toLowerCase();
  const fim=s.length?s[s.length-1].total:0;
  if(ehFuturo){el.innerHTML='Agendado para o mês: <b>'+fim+'</b> aula'+(fim===1?'':'s');return;}
  const dia=ehAtual?h.getDate():s.length;
  const atual=s.length?s[Math.min(dia,s.length)-1].total:0;
  const diaAnt=Math.min(dia,s0.length),ant=diaAnt?s0[diaAnt-1].total:0;
  const quando=ehAtual?'Até hoje (dia '+dia+')':MESES[curMonth]+' inteiro';
  const quandoAnt=ehAtual?nomeAnt+' até o dia '+diaAnt:nomeAnt+' inteiro';
  let txt=quando+': <b>'+atual+'</b> aula'+(atual===1?'':'s');
  if(!ant){el.innerHTML=txt+' · '+nomeAnt+' sem aula registrada para comparar';return;}
  const p=deltaAulas(atual,ant);
  txt+=' · '+quandoAnt+': <b>'+ant+'</b> <em class="jh-delta '+(p>0?'sobe':p<0?'desce':'igual')+'">'+(p>0?'↑ ':p<0?'↓ ':'= ')+Math.abs(p)+'%</em>';
  el.innerHTML=txt;
}
/* Período do comparativo do Início: semana ou mês (lembrado no aparelho). */
function periodoCmp(){try{const v=localStorage.getItem('jvt-cmp-periodo');return v==='mes'||v==='ano'?v:'semana';}catch(e){return 'semana';}}
function trocarPeriodoCmp(m){try{localStorage.setItem('jvt-cmp-periodo',m==='mes'||m==='ano'?m:'semana');}catch(e){}renderAll();}
/* As setas do comparativo andam de mês em mês ou, no modo Ano, de ano em ano. */
function navCmp(d){if(periodoCmp()==='ano'){curYear+=d;renderAll();}else shiftMonth(d);}
function renderInicioRef(aulasDia,aulasMes,ocHoje,ocMes){
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
  const h=new Date(), hr=h.getHours();
  // o painel também abre no modo professor: lá a saudação não leva o nome do dono
  const dono=(typeof ehDono!=='function')||ehDono();
  set('jh-saud',(hr<12?'Bom dia':hr<18?'Boa tarde':'Boa noite')+'');
  set('jh-data',DIASEM_CURTO[h.getDay()]+', '+h.getDate()+' de '+MESES_CURTO[h.getMonth()]);
  set('jh-mes-label',MESES[curMonth]+' '+curYear);
  set('jh-hoje-label','Hoje · '+DIASEM_CURTO[h.getDay()]+', '+String(h.getDate()).padStart(2,'0')+'/'+String(h.getMonth()+1).padStart(2,'0'));

  /* Comparativo justo: compara períodos do mesmo tamanho.
     - mês atual: do dia 1 até hoje, contra o dia 1 até o mesmo dia do mês
       anterior (comparar o mês inteiro agendado com um mês já encerrado
       inflava o começo do mês, porque o futuro ainda não teve cancelamentos);
     - mês que já passou: mês inteiro contra o mês anterior inteiro;
     - mês futuro: só o que está agendado, sem porcentagem. */
  const hojeD=new Date(h.getFullYear(),h.getMonth(),h.getDate());
  const iniSel=new Date(curYear,curMonth,1), fimSel=new Date(curYear,curMonth+1,0);
  const ehAtual=(curYear===h.getFullYear()&&curMonth===h.getMonth());
  const ehFuturo=iniSel>hojeD;
  const mesAntNome=MESES[(curMonth+11)%12].toLowerCase();
  let base=aulasMes, ant=null, sub='', semBase='o período anterior não teve aula registrada';
  const modo=periodoCmp();
  ['semana','mes','ano'].forEach(m=>{const b=document.getElementById('jh-cmp-'+m);if(b){b.classList.toggle('on',m===modo);b.setAttribute('aria-selected',String(m===modo));}});
  const nav=document.getElementById('jh-cmp-mesnav');if(nav)nav.hidden=(modo==='semana');
  if(modo==='ano')set('jh-mes-label',String(curYear));
  if(modo==='semana'){
    /* Semana: de segunda até hoje, contra os mesmos dias da semana passada. */
    const seg=new Date(hojeD);seg.setDate(seg.getDate()-((seg.getDay()+6)%7));
    const segAnt=new Date(seg);segAnt.setDate(segAnt.getDate()-7);
    const hojeAnt=new Date(hojeD);hojeAnt.setDate(hojeAnt.getDate()-7);
    base=contarAulas(seg,hojeD);ant=contarAulas(segAnt,hojeAnt);
    const dd=d=>String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');
    // na segunda-feira a semana é um dia só: "19/10 a 19/10" não dizia nada
    const umDia=+seg===+hojeD;
    sub=umDia?('Hoje ('+dd(hojeD)+') · % contra a segunda passada ('+dd(hojeAnt)+')')
      :('Esta semana ('+dd(seg)+' a '+dd(hojeD)+') · % contra os mesmos dias da semana passada');
    semBase=umDia?('a segunda passada ('+dd(hojeAnt)+') não teve aula registrada'):'os mesmos dias da semana passada não tiveram aula registrada';
  }else if(modo==='ano'){
    /* Ano: de 1º de janeiro até hoje, contra o mesmo trecho do ano passado.
       Sem registro no app desde o começo do ano passado, não há porcentagem
       honesta — o número aparece sozinho. */
    const ano=curYear,anoAtual=h.getFullYear(),ini=inicioRegistros();
    const dd=d=>d.getDate()+'/'+String(d.getMonth()+1).padStart(2,'0');
    const iniAno=new Date(ano,0,1);
    let fimAnt=null;
    if(ano>anoAtual){base=contarAulas(iniAno,new Date(ano,11,31));sub='Aulas agendadas para '+ano;}
    else if(ano===anoAtual){
      base=contarAulas(iniAno,hojeD);
      fimAnt=new Date(ano-1,h.getMonth(),Math.min(h.getDate(),new Date(ano-1,h.getMonth()+1,0).getDate()));
      sub='Desde 1º de janeiro até hoje ('+dd(hojeD)+')';
    }else{base=contarAulas(iniAno,new Date(ano,11,31));fimAnt=new Date(ano-1,11,31);sub='Ano de '+ano+' inteiro';}
    if(ini&&ini>dKey(iniAno)){const p=ini.split('-');sub+=' · registros desde '+Number(p[2])+'/'+p[1];}
    if(fimAnt){
      // começar a usar o app em janeiro ainda conta como o ano inteiro
      if(ini&&ini>=dKey(new Date(ano-1,1,1)))sub+=' · sem '+(ano-1)+' inteiro no app para comparar';
      else{ant=contarAulas(new Date(ano-1,0,1),fimAnt);sub+=' · % contra '+(ano===anoAtual?'o mesmo período de ':'')+(ano-1);
        semBase=(ano===anoAtual?'o mesmo período de ':'')+(ano-1)+' não teve aula registrada';}
    }
  }else if(ehAtual){
    base=contarAulas(iniSel,hojeD);
    const dia=Math.min(h.getDate(),new Date(curYear,curMonth,0).getDate());
    ant=contarAulas(new Date(curYear,curMonth-1,1),new Date(curYear,curMonth-1,dia));
    sub='Até hoje ('+h.getDate()+'/'+String(h.getMonth()+1).padStart(2,'0')+') · % contra o mesmo período de '+mesAntNome;
    semBase='o mesmo período de '+mesAntNome+' não teve aula registrada';
  }else if(ehFuturo){
    sub='Aulas agendadas para o mês';
  }else{
    ant=contarAulas(new Date(curYear,curMonth-1,1),new Date(curYear,curMonth,0));
    sub='Mês fechado · % contra '+mesAntNome;
    semBase=mesAntNome+' não teve aula registrada';
  }
  /* Sem nenhuma aula no período de comparação (feriado, férias, começo do
     app) não existe %: o texto não pode prometer uma porcentagem que não vem. */
  if(ant&&!(Number(ant.total)>0))sub=sub.replace(/ · % contra .*$/,'')+' · '+semBase+', então não há % para comparar';
  set('jh-cmp-sub',sub);
  const longo=['total','personal','tenis'].some(k=>Number(base[k])>=100);
  ['total','personal','tenis'].forEach(k=>{
    const t=document.getElementById('jh-cmp-'+k);if(t&&t.parentNode)t.parentNode.classList.toggle('longo',longo);
    set('jh-cmp-'+k,base[k]);
    pintarDelta('jh-cmp-'+k+'-d',ant?deltaAulas(base[k],ant[k]):null);
  });

  /* Anéis do dia: o Total mostra quanto do dia já foi dado (e deixa de ser um
     anel sempre cheio); Personal e Tênis mostram a fatia de cada um no dia. */
  const tot=Number(aulasDia.total)||0;
  let feitas=0,conferir=0;
  try{
    const minAgora=h.getHours()*60+h.getMinutes(),dia=aulasDoDia(hojeD);
    feitas=dia.aulas.filter(a=>a.min+60<=minAgora).length;
    conferir=dia.sobrepostas.length+dia.repetidas.length;
  }catch(e){}
  pintarAnel('jh-ring-total',tot?Math.min(1,feitas/tot):0);
  const subDia=document.getElementById('jh-ring-total-sub');
  if(subDia)subDia.innerHTML=tot?(feitas+' de '+tot+' já dadas · <button type="button" class="ca-link'+(conferir?' ca-alerta':'')+'" onclick="abrirConferenciaAulas()">'
    +(conferir?'⚠️ '+conferir+' repetida'+(conferir===1?'':'s')+' na agenda':'conferir')+'</button>'):'';
  pintarAnel('jh-ring-personal',tot?aulasDia.personal/tot:0);
  pintarAnel('jh-ring-tenis',tot?aulasDia.tenis/tot:0);

  const nota=document.getElementById('jh-graf-nota');
  if(nota)nota.textContent='A linha soma as aulas do mês, por isso só sobe. A tracejada azul é o mês passado: ficar abaixo dela é ter menos aulas.'
    +(ehAtual?' Depois da linha de hoje, é o que está agendado.':'');

  renderGraficoInicio();

  // ocupação e locações de HOJE em destaque; o mês fica na linha de baixo
  set('jh-ocup-hoje',ocHoje.disp?ocHoje.pct+'%':'—');
  const pie=document.getElementById('jh-ocup-pie');if(pie)pie.setAttribute('d',arcoPizza(ocHoje.pct));
  set('ocup-txt',ocMes.pct+'% no mês');
  set('jh-loc-hoje',ocHoje.locUsados);
  set('loc-txt',ocMes.locUsados+'h no mês');

  const olho=hideVals?'Mostrar valores':'Ocultar valores';
  const ob=document.getElementById('jh-olho-btn'),oe=document.getElementById('eye-btn');
  if(ob&&oe){ob.innerHTML=oe.innerHTML;ob.classList.toggle('off',hideVals);ob.setAttribute('aria-label',olho);ob.title=olho;}
  renderQuadraInicio();espelharTopoInicio();
}

/* O cabeçalho antigo continua existindo (as outras telas usam), então o
   Início só espelha o que ele mostra: selos, foto e situação da nuvem. */
function espelharTopoInicio(){
  const copia=(de,para)=>{
    const a=document.getElementById(de),b=document.getElementById(para);if(!a||!b)return 0;
    const vis=a.style.display!=='none'&&String(a.textContent||'').trim()!==''&&String(a.textContent).trim()!=='0';
    b.textContent=a.textContent;b.hidden=!vis;return vis?1:0;
  };
  copia('bell-badge','jh-bell-badge');
  const temPed=copia('ped-badge','jh-ped-badge');
  const dot=document.getElementById('jh-menu-dot');if(dot)dot.hidden=!temPed;
  const ss=document.getElementById('save-state'),js=document.getElementById('jh-sync');
  if(ss&&js){js.textContent=ss.textContent?('· '+ss.textContent):'';js.className='jh-sync '+(ss.className||'').replace('save-state','');}
  const im=document.getElementById('avatar-gestao-img'),ji=document.getElementById('jh-avatar-img'),jf=document.getElementById('jh-avatar-fb');
  if(im&&ji&&jf){
    const tem=im.style.display==='block'&&im.getAttribute('src');
    if(tem){ji.src=im.getAttribute('src');ji.style.display='block';jf.style.display='none';}
    else{ji.removeAttribute('src');ji.style.display='none';jf.style.display='flex';}
  }
}
(function observarTopoInicio(){
  if(typeof MutationObserver!=='function')return;
  const ob=new MutationObserver(()=>{try{espelharTopoInicio();}catch(e){}});
  ['bell-badge','ped-badge','save-state','avatar-gestao-img'].forEach(id=>{
    const e=document.getElementById(id);
    if(e)ob.observe(e,{attributes:true,childList:true,characterData:true,subtree:true});
  });
})();

function tempoRelativo(ts){
  if(!ts)return '';
  const m=Math.floor((Date.now()-ts)/60000);
  if(m<1)return 'Atualizado agora';
  if(m<60)return 'Atualizado há '+m+' min';
  const hh=Math.floor(m/60);
  if(hh<24)return 'Atualizado há '+hh+' h';
  const d=new Date(ts);
  return 'Atualizado em '+String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');
}
function renderQuadraInicio(){
  const card=document.getElementById('jh-quadra');if(!card||typeof statusQuadraValor!=='function')return;
  const v=statusQuadraValor();
  const ROT={liberada:'Liberada',avaliacao:'Em avaliação',chuva:'Chuva',fechada:'Fechada'};
  card.setAttribute('data-state',v.status);
  const r=document.getElementById('jh-quadra-rot');if(r)r.textContent=ROT[v.status]||'—';
  const t=document.getElementById('jh-quadra-tempo');
  if(t)t.textContent=tempoRelativo(v.ts)||(v.atualizado_em?('Atualizado '+v.atualizado_em):'Toque para atualizar');
}
setInterval(()=>{try{renderQuadraInicio();}catch(e){}},60000);
/* ===== Tempo em Curitiba (Open-Meteo: gratuito, sem chave) =====
   O mesmo quadrinho do app do aluno: temperatura agora e o céu, com aviso de
   chuva prevista nas próximas 6 h. Falhou a rede, ele some. Guarda 30 min.
   Tocar abre a previsão hora a hora (até 12 h) e atualiza.
   Ícones desenhados aqui, não emoji: o emoji de neblina do iPhone é um
   quadrado cinza que parecia imagem quebrada (19/10). */
const CLIMA_URL='https://api.open-meteo.com/v1/forecast?latitude=-25.43&longitude=-49.27'
  +'&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day'
  +'&forecast_hours=12&timezone=America%2FSao_Paulo';
function climaDoCodigo(c,dia){
  if(c===0)return dia?['sol','Sol']:['lua','Céu limpo'];
  if(c===1||c===2)return [dia?'solnuvem':'luanuvem','Poucas nuvens'];
  if(c===3)return ['nuvem','Nublado'];
  if(c===45||c===48)return ['neblina','Neblina'];
  if(c>=51&&c<=57)return ['garoa','Garoa'];
  if((c>=61&&c<=67)||(c>=80&&c<=82))return ['chuva','Chuva'];
  if((c>=71&&c<=77)||c===85||c===86)return ['neve','Frio intenso'];
  if(c>=95)return ['temporal','Temporal'];
  return [dia?'solnuvem':'luanuvem','—'];
}
function iconeClima(k){
  const nv=(x,y,s,cor)=>'<g transform="translate('+x+' '+y+') scale('+s+')" fill="'+(cor||'#EEF2F4')+'"><circle cx="11" cy="19" r="5"/><circle cx="16" cy="14.5" r="7"/><circle cx="22.5" cy="18.5" r="5.5"/><rect x="11" y="18" width="11.5" height="6"/></g>';
  const sol=(x,y,r)=>{let raios='';for(let i=0;i<8;i++){const a=i*Math.PI/4,c=Math.cos(a),n=Math.sin(a);
    raios+='M'+(x+c*(r+2.2)).toFixed(1)+' '+(y+n*(r+2.2)).toFixed(1)+'L'+(x+c*(r+4.6)).toFixed(1)+' '+(y+n*(r+4.6)).toFixed(1);}
    return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#FFC93C"/><path d="'+raios+'" stroke="#FFC93C" stroke-width="2.2" stroke-linecap="round"/>';};
  const lua=(x,y,s)=>'<path transform="translate('+x+' '+y+') scale('+s+')" d="M19.5 4.5A11 11 0 1 0 27.5 20 8.6 8.6 0 0 1 19.5 4.5z" fill="#F3E6B5"/>';
  const gotas=(cor,traco)=>'<path d="'+(traco?'M11 25.5l-1.6 3.6M16.5 25.5l-1.6 3.6M22 25.5l-1.6 3.6':'M11 26.2v.1M16.5 27.6v.1M22 26.2v.1')+'" stroke="'+cor+'" stroke-width="'+(traco?2.2:3)+'" stroke-linecap="round"/>';
  const D={
    sol:sol(16,16,6.2),
    lua:lua(0,0,1),
    solnuvem:sol(11.5,11,4.6)+nv(3,4,.85),
    luanuvem:lua(-3,-3,.72)+nv(3,4,.85),
    nuvem:nv(0,1,1),
    neblina:nv(1,-3,.9,'#DDE4E8')+'<path d="M6 24.5h20M9 29h15" stroke="#C9D3D9" stroke-width="2.4" stroke-linecap="round"/>',
    garoa:nv(0,-3,1)+gotas('#8FCBFF',false),
    chuva:nv(0,-3,1)+gotas('#5AB0FF',true),
    solchuva:sol(11.5,9,4.4)+nv(3,0,.85)+gotas('#5AB0FF',true),
    neve:'<path d="M16 4v24M5.6 10l20.8 12M5.6 22l20.8-12M12.5 5.5 16 8.5l3.5-3M12.5 26.5 16 23.5l3.5 3" stroke="#BFE6FF" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
    temporal:nv(0,-3,1,'#B8C3CA')+'<path d="M17.5 20.5 13 27h4l-2 5 6.5-8h-4.2l2-3.5z" fill="#FFC93C"/>'
  };
  return '<svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true" focusable="false">'+(D[k]||D.nuvem)+'</svg>';
}
let CLIMA_ULT=null;
function pintarClimaGestao(){
  const el=document.getElementById('jh-clima');if(!el)return;
  const v=CLIMA_ULT;
  if(!v||typeof v.temp!=='number'){el.hidden=true;return;}
  const [ic,txt]=climaDoCodigo(v.code,v.dia);
  const chovendo=/Chuva|Garoa|Temporal/.test(txt), prevista=!chovendo&&v.chuva>=60;
  el.hidden=false;
  document.getElementById('jh-clima-ic').innerHTML=iconeClima(prevista?'solchuva':ic);
  document.getElementById('jh-clima-temp').textContent=Math.round(v.temp)+'°C';
  document.getElementById('jh-clima-txt').textContent=prevista?(window.innerWidth<400?('Chuva '+v.chuva+'%'):('Chuva prevista ('+v.chuva+'%)')):txt;
  el.setAttribute('aria-label','Tempo em Curitiba: '+Math.round(v.temp)+' graus, '+(prevista?'chuva prevista':txt.toLowerCase())+'. Toque para ver a previsão das próximas horas');
}
async function carregarClimaGestao(forcar){
  if(!forcar){try{const c=JSON.parse(localStorage.getItem('jvt-clima')||'null');if(c&&Date.now()-c.ts<30*60000){CLIMA_ULT=c;pintarClimaGestao();return true;}}catch(e){}}
  let ok=false;
  try{
    const r=await fetch(CLIMA_URL,{cache:'no-store'});if(!r.ok)throw 0;
    const d=await r.json(),cur=d&&d.current;if(!cur||typeof cur.temperature_2m!=='number')throw 0;
    const hr=d.hourly||{},tempos=hr.time||[];
    // "chuva prevista" do quadrinho continua olhando só as próximas 6 h
    const probs=(hr.precipitation_probability||[]).slice(0,6).filter(x=>typeof x==='number');
    const horas=tempos.map((t,i)=>({h:String(t).slice(11,13),temp:(hr.temperature_2m||[])[i],code:(hr.weather_code||[])[i],dia:(hr.is_day||[])[i]===1,chuva:(hr.precipitation_probability||[])[i]}))
      .filter(x=>/^\d\d$/.test(x.h)&&typeof x.temp==='number').slice(0,12);
    CLIMA_ULT={ts:Date.now(),temp:cur.temperature_2m,code:cur.weather_code,dia:cur.is_day===1,chuva:probs.length?Math.max.apply(null,probs):0,horas};
    try{localStorage.setItem('jvt-clima',JSON.stringify(CLIMA_ULT));}catch(e){}
    ok=true;
  }catch(e){if(!CLIMA_ULT){try{CLIMA_ULT=JSON.parse(localStorage.getItem('jvt-clima')||'null');}catch(_){}}}
  pintarClimaGestao();
  return ok;
}
setTimeout(()=>{try{carregarClimaGestao();}catch(e){}},1500);
setInterval(()=>{if(!document.hidden){try{carregarClimaGestao();}catch(e){}}},30*60000);
/* Previsão hora a hora: abre com o que já está guardado e atualiza por baixo.
   Sem internet, fica o último dado com o horário dele. */
function abrirClimaGestao(){
  pintarPrevisaoClima('carregando');
  document.getElementById('ov-clima').classList.add('on');
  carregarClimaGestao(true).then(ok=>pintarPrevisaoClima(ok?'':'offline')).catch(()=>pintarPrevisaoClima('offline'));
}
function pintarPrevisaoClima(estado){
  const corpo=document.getElementById('clm-corpo');if(!corpo)return;
  const v=CLIMA_ULT;
  if(!v||typeof v.temp!=='number'){
    corpo.innerHTML='<p class="clm-nota">'+(estado==='carregando'?'Buscando a previsão…':'Sem internet agora. Tente de novo em instantes.')+'</p>';return;
  }
  const [ic,txt]=climaDoCodigo(v.code,v.dia);
  const hh=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  const horas=Array.isArray(v.horas)?v.horas:[];
  const chuva6=typeof v.chuva==='number'?v.chuva:0;
  let html='<div class="clm-agora"><span class="clm-ic">'+iconeClima(ic)+'</span><div><b>'+Math.round(v.temp)+'°C</b><span>'+esc(txt)+'</span></div></div>'
    +'<p class="clm-chuva'+(chuva6>=60?' alta':'')+'">Chance de chuva nas próximas 6 h: <b>até '+chuva6+'%</b></p>';
  if(horas.length){
    html+='<div class="clm-horas" role="list">'+horas.map(x=>{
      const [k]=climaDoCodigo(x.code,x.dia),pc=typeof x.chuva==='number'?x.chuva:null;
      return '<div class="clm-h" role="listitem" aria-label="'+esc(x.h+' horas: '+Math.round(x.temp)+' graus'+(pc!==null?', chuva '+pc+'%':''))+'">'
        +'<small>'+esc(x.h)+'h</small><span class="clm-ic">'+iconeClima(k)+'</span><b>'+Math.round(x.temp)+'°</b>'
        +'<em class="'+(pc>=60?'alta':pc>=30?'media':'')+'">'+(pc!==null?pc+'%':'—')+'</em></div>';
    }).join('')+'</div><p class="clm-legenda">% = chance de chuva naquela hora</p>';
  }else if(estado!=='carregando'){
    html+='<p class="clm-nota">A previsão por hora aparece na próxima atualização.</p>';
  }
  html+='<p class="clm-nota">'+(estado==='carregando'?'Atualizando…':estado==='offline'?'Sem internet: dado de '+hh(new Date(v.ts))+'.':'Atualizado às '+hh(new Date(v.ts))+'.')+' Fonte: Open-Meteo.</p>';
  corpo.innerHTML=html;
}
function abrirStatusQuadra(){
  if(typeof ehDono==='function'&&!ehDono()){toast('Só a conta da academia altera a situação da quadra.');return;}
  if(typeof renderStatusQuadraGestao==='function')renderStatusQuadraGestao();
  document.getElementById('ov-quadra').classList.add('on');
}
function abrirMenuInicio(){
  espelharTopoInicio();
  document.getElementById('ov-menu-inicio').classList.add('on');
}
function alternarAtividadesInicio(){
  atvInicioAberta=!atvInicioAberta;
  const c=document.getElementById('jh-atv');if(c)c.classList.toggle('aberta',atvInicioAberta);
  const b=document.getElementById('jh-atv-cab');if(b)b.setAttribute('aria-expanded',String(atvInicioAberta));
}
function verTodasAtividadesInicio(){
  const r=atividadesHoje();
  if(r.list.length<=4){verAgendaHoje();return;}
  atvInicioTodas=!atvInicioTodas;renderAtividadesHoje();
}

function renderDash(){
  renderViradaAviso();
  const movs=DB.lancamentos.filter(l=>l.mes===monthKey());
  const recebido=movs.filter(l=>l.valor>0).reduce((s,l)=>s+l.valor,0);
  // inativo não faz aula nem paga mensalidade: não entra no "A receber"
  const pendAlunos=DB.alunos.filter(a=>pendenteDoFechamento(a,monthKey()));
  const pendValor=pendAlunos.reduce((s,a)=>s+(saldoMensalidade(a)),0);
  /* Em aberto = aulas pagas que o aluno ainda tem para fazer. Só de quem está
     ativo; quem deve aula (saldo negativo) não desconta do saldo dos outros; o
     de grupo do aluno misto entra junto. Reposição: só as que ainda valem — as
     vencidas somem na virada, e até lá inflavam o número. */
  const ativosKpi=DB.alunos.filter(ehAtivoAluno);
  const creditos=titularesUnicos(ativosKpi,'creditos').reduce((s,a)=>s+Math.max(0,saldo(a,'creditos'))+(unificado(a)?0:Math.max(0,saldo(a,'credGrupo'))),0);
  const repos=ativosKpi.reduce((s,a)=>s+reposValidas(a),0);
  const despesas=Math.abs(movs.filter(l=>Number(l.valor)<0).reduce((s,l)=>s+Number(l.valor||0),0));

  document.getElementById('k-recebido').textContent=fmt(recebido);
  document.getElementById('k-recebido-s').textContent='Total recebido no mês';
  document.getElementById('k-pendente').textContent=fmt(pendValor);
  document.getElementById('k-pendente-s').textContent=pendAlunos.length+' mensalidade'+(pendAlunos.length===1?'':'s')+' pendente'+(pendAlunos.length===1?'':'s');
  const _km=document.getElementById('k-ref-meta');if(_km)_km.textContent=fmt(DB.meta);
  const _kd=document.getElementById('k-ref-desp');if(_kd)_kd.textContent=fmt(despesas);
  const _kds=document.getElementById('k-ref-desp-s');if(_kds)_kds.textContent=despesas?'Saídas registradas no mês':'Nenhuma saída registrada';
  const _cmpMax=Math.max(Number(DB.meta)||0,recebido,pendValor,despesas,1);
  const _cmpSet=(idTxt,idFill,val)=>{const t=document.getElementById(idTxt),f=document.getElementById(idFill);if(t)t.textContent=fmt(val);if(f)f.style.width=(hideVals?0:Math.min(100,Math.round((Number(val)||0)/_cmpMax*100)))+'%';};
  _cmpSet('cmp-meta','cmp-meta-fill',DB.meta);_cmpSet('cmp-rec','cmp-rec-fill',recebido);
  _cmpSet('cmp-pend','cmp-pend-fill',pendValor);_cmpSet('cmp-desp','cmp-desp-fill',despesas);
  // só vira botão quando há alguém para mostrar: prometer toque sem destino é pior que não ter
  const kp=document.getElementById('kpi-pendente');
  if(kp)kp.classList.toggle('tocavel',pendAlunos.length>0);
  const cAl=contagemAlunos();
  document.getElementById('k-alunos').textContent=cAl.ativos;
  document.getElementById('k-alunos-s').textContent=cAl.inativos>0
    ? ('de '+cAl.total+' no cadastro · '+cAl.inativos+' inativo(s)') : 'no cadastro';
  document.getElementById('k-creditos').textContent=fmtCred(creditos);
  document.getElementById('k-repos-s').textContent=fmtCred(repos)+' reposições pendentes';
  const kc=document.getElementById('kpi-cred');
  if(kc)kc.classList.toggle('tocavel',(creditos>0||repos>0));   // vira botão só quando há algo para ver

  const pctReal=Math.round(recebido/(DB.meta||1)*100);   // % de verdade, sem teto — mostra 127%, 200%, o que for
  const pctBar=Math.min(100,pctReal);                     // largura da barra tem limite físico: não passa da caixa
  const barFill=document.getElementById('bar-fill');
  barFill.style.width=(hideVals?0:pctBar)+'%';
  barFill.classList.toggle('batida',pctReal>=100);        // meta atingida/superada: destaque
  document.getElementById('bar-txt').textContent=hideVals?'R$ ••••':(fmt(recebido)+' / '+fmt(DB.meta)+' ('+pctReal+'%)');

  renderAcoes(pendAlunos,pendValor);
  const pl=document.getElementById('pend-list');
  // Aulas AGENDADAS na grade — conta só Tênis (aula+grupo) e Personal; ignora locação, bloqueio, pessoal e compromissos
  const setTxt=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
  const _hoje=new Date();
  const aulasDia=contarAulas(_hoje,_hoje);
  const _ini=new Date(curYear,curMonth,1), _fim=new Date(curYear,curMonth+1,0);
  const aulasMes=contarAulas(_ini,_fim);
  setTxt('k-aulas-dia-total',aulasDia.total);setTxt('k-aulas-dia-personal',aulasDia.personal);setTxt('k-aulas-dia-tenis',aulasDia.tenis);
  setTxt('k-aulas-total',aulasMes.total);setTxt('k-aulas-personal',aulasMes.personal);setTxt('k-aulas-tenis',aulasMes.tenis);
  const aml=document.getElementById('aulas-mes-label');if(aml)aml.textContent=MESES[curMonth]+' '+curYear;
  const ocMes=ocupacao(_ini,_fim), ocHoje=ocupacao(_hoje,_hoje);
  setTxt('ocup-txt',ocMes.pct+'% no mês');
  setTxt('ocup-sub','· hoje '+ocHoje.pct+'% · '+ocMes.ocup+'/'+ocMes.disp+' horários de aula');
  setTxt('loc-txt',ocMes.locUsados+'h no mês');
  setTxt('loc-sub',ocMes.locDisp?('· '+ocMes.locPct+'% da grade de locação'):'');
  try{renderInicioRef(aulasDia,aulasMes,ocHoje,ocMes);}catch(e){console.warn('Início (layout novo) falhou:',e);}
  renderCompromissos();renderDatasInicio();
  marcarDobra('dob-pend-n',pendAlunos.length,pendAlunos.length===0);
  if(!pendAlunos.length){pl.innerHTML='<div class="empty">🎉 Todos os alunos estão em dia!</div>';}
  else{
    // por urgência, não por valor: quem já venceu vem antes de quem deve mais
    const ord=pendAlunos.map(a=>({a,d:vencDe(a)}))
      .sort((x,y)=>{
        const dx=x.d===null?999:x.d, dy=y.d===null?999:y.d;
        if(dx!==dy)return dx-dy;
        return y.a.mensalidade-x.a.mensalidade;   // empate no prazo: maior valor primeiro
      });
    pl.innerHTML=ord.map(({a,d})=>{
      const r=rotuloVenc(d);
      return `
    <div class="pend-item ${a.status}">
      <div><b>${esc(a.nome)}</b><br><span>${statusFinanceiro(a)==='parcial'?'Pagamento parcial — falta '+fmt(saldoMensalidade(a)):'Pendente — '+fmt(saldoMensalidade(a))}</span>
        <span class="venc-tag ${r.cls}">${r.txt}${d!==null?(' · dia '+((a.diaVenc)||10)):''}</span></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-clay" style="min-height:44px;padding:7px 11px;font-size:11px" onclick="marcarPago('${argJs(a.id)}')">${valorDoMes(a)===0?'Marcar como pago':'Registrar pagamento'}</button>
      ${a.tel&&saldoMensalidade(a)>0?`<button class="btn btn-ghost" style="min-height:44px;padding:7px 11px;font-size:11px" onclick="cobrar('${argJs(a.id)}')">Cobrar 📲</button>`:''}</div>
    </div>`;}).join('');
  }
  copiarCobrancas();
  renderConselhos();
}
/* ===== O que merece sua atenção =====
   O app sempre teve os números; faltava alguém ler os números por ele. Cada
   conselho sai de dado que já existe, sempre com o número dentro — conselho sem
   número não entra. Quando não há o que dizer, o painel diz isso, em vez de
   inventar recomendação genérica. */
function renderConselhos(){
  const box=document.getElementById('conselhos-box');if(!box)return;
  const t=[];   // [nivel, icone, titulo, texto]
  const nomes=arr=>arr.slice(0,4).map(a=>a.nome.split(' ')[0]).join(', ')+(arr.length>4?' e mais '+(arr.length-4):'');
  const alunos=DB.alunos||[];

  // 1. mensalidades vencidas / vencendo
  const pend=alunos.filter(a=>pendenteDoFechamento(a,monthKey())&&(Number(a.mensalidade)||0)>0);
  const venc=pend.filter(a=>{const d=vencDe(a);return d!==null&&d<0;});
  if(venc.length){
    const tot=venc.reduce((s,a)=>s+(saldoMensalidade(a)),0);
    t.push(['bad','⏰','Mensalidade vencida',venc.length+' aluno(s) com mensalidade vencida somando '+fmt(tot)+': '+nomes(venc)+'. O botão "Cobrar 📲" na lista acima já abre o WhatsApp com a mensagem pronta.']);
  }
  const perto=pend.filter(a=>{const d=vencDe(a);return d!==null&&d>=0&&d<=5;});
  if(perto.length)t.push(['warn','📅','Vence nos próximos dias',perto.length+' mensalidade(s) vencem em até 5 dias, somando '+fmt(perto.reduce((s,a)=>s+valorDoMes(a),0))+': '+nomes(perto)+'.']);

  // 2. saldo negativo — aula além do pacote, cada modalidade pelo seu preço
  const neg=titularesUnicos(alunos,'creditos').filter(a=>saldo(a,'creditos')<0||saldo(a,'credGrupo')<0);
  if(neg.length){
    const tot=neg.reduce((s,a)=>s+devidoExtraPart(a)+devidoExtraGrupo(a),0);
    t.push(['bad','💸','Aulas além do pacote',neg.length+' aluno(s) com saldo negativo — '+fmt(tot)+' de aula extra a cobrar: '+nomes(neg)+'.']);
  }

  // 3. agenda diferente do plano contratado
  const dif=alunos.map(a=>({a,g:agendaDoMes(a)})).filter(x=>x.g.total>0&&x.g.valor!==(Number(x.a.mensalidade)||0)&&!difSilenciada(x.a));
  if(false&&dif.length){   // já aparece em "Atenção hoje" (valores a confirmar)
    const delta=dif.reduce((s,x)=>s+(x.g.valor-(Number(x.a.mensalidade)||0)),0);
    t.push([delta>0?'warn':'info','📅','Agenda diferente do plano',dif.length+' aluno(s) com a agenda deste mês fora do plano cadastrado — '+(delta>0?'R$ '+Math.abs(delta).toLocaleString('pt-BR')+' a mais':'R$ '+Math.abs(delta).toLocaleString('pt-BR')+' a menos')+' no total: '+nomes(dif.map(x=>x.a))+'. O botão "Cobrar pela agenda" no card de cada um acerta o valor.']);
  }

  // 4. faturamento contra o mês anterior
  const mesesUlt=ultimosMeses(2), mAnt=mesesUlt[0], mAtu=mesesUlt[1];
  const fatDe=mk=>(DB.lancamentos||[]).filter(l=>l.mes===mk&&l.valor>0).reduce((s,l)=>s+l.valor,0);
  const fa=fatDe(mAnt), fh=fatDe(mAtu);
  if(fa>0){
    const p=Math.round((fh-fa)/fa*100);
    if(p<=-10)t.push(['warn','📉','Faturamento abaixo do mês passado','Este mês soma '+fmt(fh)+' contra '+fmt(fa)+' em '+labelMes(mAnt)+' — '+Math.abs(p)+'% a menos. Se o mês ainda não fechou, é normal; se já fechou, vale olhar quem parou de renovar.']);
    else if(p>=10)t.push(['good','📈','Faturamento acima do mês passado','Este mês soma '+fmt(fh)+' contra '+fmt(fa)+' em '+labelMes(mAnt)+' — '+p+'% a mais.']);
  }

  // 5. meta do mês
  const meta=Number(DB.meta)||0;
  if(meta>0){
    const hoje=new Date(), fimMes=new Date(hoje.getFullYear(),hoje.getMonth()+1,0).getDate();
    const faltamDias=fimMes-hoje.getDate();
    const falta=meta-fh;
    // meta batida já aparece na barra da meta do Início; aqui só o que falta
    if(falta>0)t.push([faltamDias<=7?'warn':'info','🎯','Meta do mês','Faltam '+fmt(falta)+' para a meta de '+fmt(meta)+', com '+faltamDias+' dia(s) restantes no mês.']);
  }

  // 6. horários livres na semana
  try{
    const {out}=horariosLivresSemana(new Date());
    const livres=out.reduce((s,o)=>s+o.livres.length,0);
    if(livres>0)t.push(['info','🕐','Horários livres esta semana','Sua semana tem '+livres+' horário(s) de aula em aberto. O botão de enviar os horários livres no grupo dos alunos está na Agenda.']);
  }catch(e){}

  // 7. quem está sem avaliação há muito tempo
  const semAval=alunos.filter(a=>{
    if(perfilDe(a)==='locacao'||perfilDe(a)==='torneio')return false;
    const av=a.avaliacoes||[];
    if(!av.length)return true;
    const ult=av[av.length-1].data;
    if(!ult)return true;
    return (Date.now()-new Date(ult+'T12:00:00').getTime())>90*864e5;
  });
  if(semAval.length)t.push(['info','📈','Avaliação atrasada',semAval.length+' aluno(s) sem avaliação há mais de 3 meses: '+nomes(semAval)+'. A devolutiva é o que mostra a evolução para eles.']);

  // 8. reposições acumuladas
  const rep=titularesUnicos(alunos,'repos').filter(a=>saldo(a,'repos')>=3);
  if(rep.length)t.push(['warn','🔁','Reposições acumuladas',rep.length+' aluno(s) com 3 ou mais reposições guardadas: '+nomes(rep)+'. Quanto mais acumula, mais difícil encaixar todas depois.']);

  // 9. locação devendo
  const loc=titularesUnicos(alunos,'locCred').filter(a=>saldo(a,'locCred')<0);
  if(loc.length)t.push(['warn','🔑','Locação a acertar',loc.length+' aluno(s) com saldo de locação negativo: '+nomes(loc)+'. Use "Locação paga" no card para lançar e zerar.']);

  marcarDobra('dob-consel-n',t.length,t.length===0);
  if(!t.length){box.innerHTML='<div class="cons good"><h4><span>✅</span>Tudo em ordem</h4><p>Nenhuma pendência de cobrança, saldo ou avaliação para hoje.</p></div>';return;}
  box.innerHTML=t.map(x=>`<div class="cons ${x[0]}"><h4><span>${x[1]}</span>${esc(x[2])}</h4><p>${esc(x[3])}</p></div>`).join('');
}
function renderDatasInicio(){
  const el=document.getElementById('datas-inicio');if(!el)return;
  const hoje=dKey(new Date());
  const keys=Object.keys(DB.horarioData||{}).filter(k=>k>=hoje).sort().slice(0,6);
  if(!keys.length){el.innerHTML='';return;}
  const MES3=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
  const itens=keys.map(k=>{
    const m=DB.horarioData[k]||{};const vals=HORAS_GRADE.map(h=>m[h]||'aula');
    const nF=vals.filter(v=>v==='fechado').length,nL=vals.filter(v=>v==='loc').length,nA=vals.filter(v=>v==='aula').length;
    let resumo,cor;
    if(nF===HORAS_GRADE.length){resumo='🔴 Fechado o dia todo';cor='#B23A3A';}
    else if(nL===HORAS_GRADE.length){resumo='🟡 Só locação o dia todo';cor='#9A7B2E';}
    else if(nA===HORAS_GRADE.length){resumo='🟢 Aula liberada o dia todo';cor='#2E7D52';}
    else {resumo='Horário personalizado';cor='#9A7B2E';}
    const pr=k.split('-').map(Number);const d=new Date(pr[0],pr[1]-1,pr[2]);
    return '<div class="comp-item"><div class="comp-date" style="background:'+cor+'"><div class="cd-d" style="color:#fff">'+String(pr[2]).padStart(2,'0')+'</div><div class="cd-m" style="color:#fff">'+MES3[pr[1]-1]+'</div></div>'
      +'<div class="comp-info"><b>'+DIASEM_FULL[d.getDay()]+'</b><span>'+resumo+'</span></div>'
      +'<button class="comp-x" title="Editar" onclick="abrirHorario();setTimeout(function(){abrirDataEspecial(\''+k+'\');},60)">✎</button></div>';
  }).join('');
  el.innerHTML='<p class="sec-eyebrow" style="margin-top:2px">📅 Datas especiais</p><div class="comp-list">'+itens+'</div>';
}
function renderCompromissos(){
  const el=document.getElementById('comp-list');if(!el)return;
  if(!DB.compromissos)DB.compromissos=[];
  const hoje=dKey(new Date());
  const arr=DB.compromissos.filter(c=>c.data>=hoje).sort((a,b)=>(a.data+(a.hora||'')).localeCompare(b.data+(b.hora||'')));
  if(!arr.length){el.innerHTML='<div class="empty">Nenhum compromisso futuro. Toque em <b>＋ Novo</b> para adicionar. 🗓️</div>';return;}
  const MES3=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
  el.innerHTML=arr.map(c=>{
    const pr=String(c.data).split('-').map(Number);
    return '<div class="comp-item"><div class="comp-date"><div class="cd-d">'+String(pr[2]||0).padStart(2,'0')+'</div><div class="cd-m">'+(MES3[(pr[1]||1)-1]||'')+'</div></div>'
      +'<div class="comp-info"><b>'+esc(c.titulo)+'</b><span>'+(c.hora?c.hora+'h':'Dia todo')+(c.nota?' · '+esc(c.nota):'')+'</span></div>'
      +'<button class="comp-x" title="Remover" onclick="delCompromisso(\''+c.id+'\')">✕</button></div>';
  }).join('');
}
function abrirNovoCompromisso(){
  document.getElementById('cp-titulo').value='';
  document.getElementById('cp-data').value=dKey(new Date());
  document.getElementById('cp-hora').value='';
  document.getElementById('cp-nota').value='';
  document.getElementById('ov-comp').classList.add('on');
}
function salvarCompromisso(){
  const titulo=document.getElementById('cp-titulo').value.trim();
  const data=document.getElementById('cp-data').value;
  if(!titulo){toast('Digite o título do compromisso');return;}
  if(!data){toast('Escolha a data');return;}
  if(!DB.compromissos)DB.compromissos=[];
  logAct('Adicionar compromisso: '+titulo);
  DB.compromissos.push({id:'c'+Date.now(),titulo,data,hora:document.getElementById('cp-hora').value||'',nota:document.getElementById('cp-nota').value.trim()});
  persist();closeModal('ov-comp');renderDash();toast('Compromisso salvo 🗓️');
}
var HEDIT=null,HPROF=null,HDIA=1,HMODE='semana',HDATA='',HDMAP=null,HDPROF=null;
const DIASEM=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const DIASEM_FULL=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
function abrirHorario(){
  HEDIT={};HPROF={};
  for(let d=0;d<7;d++){
    HEDIT[d]={};HPROF[d]={};
    HORAS.forEach(h=>{
      const c=DB.horarioCfg&&DB.horarioCfg[d];HEDIT[d][h]=(c&&c[h])||modoPadrao({getDay:()=>d},h);
      const pc=DB.horarioProf&&DB.horarioProf[d];HPROF[d][h]=!!(pc&&pc[h]);
    });
  }
  HDIA=1;HMODE='semana';HDATA='';HDMAP=null;HDPROF=null;
  setHMode('semana');
  document.getElementById('ov-horario').classList.add('on');
}
function setHMode(mode){
  HMODE=mode;
  document.getElementById('h-semana').style.display=mode==='semana'?'block':'none';
  document.getElementById('h-data').style.display=mode==='data'?'block':'none';
  const bs=document.getElementById('hmode-sem'),bd=document.getElementById('hmode-dat');
  bs.style.background=mode==='semana'?'#A9471F':'rgba(255,255,255,.06)';bs.style.color=mode==='semana'?'#fff':'#E4DED3';
  bd.style.background=mode==='data'?'#A9471F':'rgba(255,255,255,.06)';bd.style.color=mode==='data'?'#fff':'#E4DED3';
  if(mode==='data'){
    if(!HDATA){const t=new Date();HDATA=dKey(t);document.getElementById('h-date').value=HDATA;}
    selData();renderDatasEspeciais();
  } else { renderHorarioTabs();renderHorarioList(); }
}
function renderDatasEspeciais(){
  const box=document.getElementById('h-datas-list');if(!box)return;
  const keys=Object.keys(DB.horarioData||{}).sort();
  if(!keys.length){box.innerHTML='<div style="color:var(--muted);font-size:11px;padding:8px 2px;text-align:center">Nenhuma data especial salva ainda.</div>';return;}
  box.innerHTML='<div style="font-size:11px;font-weight:800;color:var(--muted);margin:10px 2px 5px">📅 DATAS ESPECIAIS SALVAS</div>'+keys.map(k=>{
    const m=DB.horarioData[k]||{};
    const vals=HORAS_GRADE.map(h=>m[h]||'aula');
    const nA=vals.filter(v=>v==='aula').length,nL=vals.filter(v=>v==='loc').length,
          nF=vals.filter(v=>v==='fechado').length;
    const pd=(DB.horarioProfData||{})[k]||{};
    const nP=HORAS_GRADE.filter(x=>pd[x]).length;
    let resumo;
    if(nF===HORAS_GRADE.length)resumo='🔴 Fechado o dia todo';
    else if(nL===HORAS_GRADE.length)resumo='🟡 Só locação o dia todo';
    else if(nA===HORAS_GRADE.length)resumo='🟢 Aula o dia todo';
    else resumo=nA+' aula · '+nL+' loc · '+nF+' fech.';
    if(nP)resumo+=' · 👨‍🏫 '+nP;
    const d=hParse(k);
    return '<div style="display:flex;align-items:center;gap:8px;border:1px solid var(--border);border-radius:9px;padding:7px 9px;margin-bottom:5px">'
      +'<button onclick="abrirDataEspecial(\''+k+'\')" style="flex:1;text-align:left;background:none;border:none;cursor:pointer;padding:0"><div style="font-size:12.5px;font-weight:700;color:var(--text)">'+DIASEM[d.getDay()]+' '+String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear()+'</div><div style="font-size:11px;color:var(--muted)">'+resumo+'</div></button>'
      +'<button onclick="removerDataEspecial(\''+k+'\')" title="Remover" style="flex-shrink:0;width:30px;height:30px;border-radius:8px;border:1px solid var(--border);background:#fff;color:#B23A3A;font-weight:700;cursor:pointer">✕</button>'
      +'</div>';
  }).join('');
}
function abrirDataEspecial(k){HMODE='data';document.getElementById('h-date').value=k;selData();}
function removerDataEspecial(k){
  if(!confirm('Remover a data especial de '+k+'? Esse dia volta ao padrão da semana.'))return;
  if(DB.horarioData)delete DB.horarioData[k];
  logAct('Remover data especial '+k);persist();
  if(HDATA===k)selData();
  renderDatasEspeciais();toast('Data especial removida');
}
function hParse(s){const p=String(s).split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);}
function selData(){
  HDATA=document.getElementById('h-date').value;
  const info=document.getElementById('h-data-info');
  if(!HDATA){HDMAP=null;info.textContent='Escolha uma data acima.';renderHorarioList();return;}
  const d=hParse(HDATA),dow=d.getDay();
  const existing=DB.horarioData&&DB.horarioData[HDATA];
  HDMAP={};HORAS.forEach(h=>{HDMAP[h]=(existing&&existing[h])||(HEDIT[dow]&&HEDIT[dow][h])||modoPadrao({getDay:()=>dow},h);});
  const exP=DB.horarioProfData&&DB.horarioProfData[HDATA];
  HDPROF={};HORAS.forEach(h=>{HDPROF[h]=exP?!!exP[h]:!!(HPROF[dow]&&HPROF[dow][h]);});
  info.innerHTML=DIASEM_FULL[dow]+', '+d.getDate()+'/'+(d.getMonth()+1)+(existing?' · <b style="color:var(--clay,#B86B4B)">personalizado</b>':' · seguindo o padrão da semana');
  renderHorarioList();
}
function removerData(){
  if(HDATA&&DB.horarioData&&DB.horarioData[HDATA]){delete DB.horarioData[HDATA];persist();}
  selData();renderDatasEspeciais();toast('Voltou ao padrão da semana nesta data');
}
function activeMap(){return HMODE==='data'?HDMAP:HEDIT[HDIA];}
function renderHorarioTabs(){
  document.getElementById('hdia-tabs').innerHTML=DIASEM.map((n,d)=>'<button onclick="selDiaHorario('+d+')" style="flex:1;min-width:36px;padding:6px 3px;border-radius:9px;border:1px solid var(--border);font-size:11px;font-weight:700;background:'+(d===HDIA?'#A9471F':'rgba(255,255,255,.06)')+';color:'+(d===HDIA?'#fff':'#E4DED3')+'">'+n+'</button>').join('');
}
function selDiaHorario(d){HDIA=d;renderHorarioTabs();renderHorarioList();}
function renderHorarioList(){
  const m=activeMap();
  if(!m){document.getElementById('hhoras-list').innerHTML='<div style="color:var(--muted);font-size:12px;padding:10px;text-align:center">Escolha uma data acima.</div>';return;}
  const opt=(h,st,lbl,cor)=>{const on=m[h]===st;return '<button onclick="setEstadoH(\''+h+'\',\''+st+'\')" style="flex:1;padding:6px 2px;border-radius:8px;border:1px solid '+(on?cor:'rgba(255,255,255,.16)')+';background:'+(on?cor:'rgba(255,255,255,.06)')+';color:'+(on?'#fff':'#D8D2C7')+';font-size:10.5px;font-weight:700">'+lbl+'</button>';};
  /* O que a hora É para você continua sendo uma escolha só. Liberar a quadra
     para o professor é OUTRA pergunta, e por isso é um alternador ao lado —
     marcável junto com qualquer uma das três. */
  const P=activeProf();
  const btnProf=h=>{
    if(!ehDono()||!P)return '';
    const on=!!P[h];
    return '<button onclick="toggleProfH(\''+h+'\')" title="A quadra fica livre para o professor nesta hora"'
      +' style="width:46px;flex-shrink:0;padding:6px 2px;border-radius:8px;border:1px solid '+(on?'#2E5E8C':'var(--border)')
      +';background:'+(on?'#2E5E8C':'rgba(255,255,255,.06)')+';color:'+(on?'#fff':'#B9B2A6')+';font-size:13px;font-weight:700">👨‍🏫</button>';
  };
  document.getElementById('hhoras-list').innerHTML=HORAS_GRADE.map(h=>'<div style="display:flex;align-items:center;gap:6px"><span style="width:42px;font-size:11px;font-weight:700;color:var(--muted);flex-shrink:0">'+h+'</span>'+opt(h,'aula','Aula','#2E7D52')+opt(h,'loc','Locação','#7A5F1E')+opt(h,'fechado','Fechado','#B23A3A')+btnProf(h)+'</div>').join('');
}
function activeProf(){return HMODE==='data'?HDPROF:(HPROF&&HPROF[HDIA]);}
function setEstadoH(h,st){const m=activeMap();if(!m)return;m[h]=st;renderHorarioList();}
/* Alternador, não quarta opção: liga e desliga sem mexer no que a hora é para
   você. É assim que "dou personal fora daqui das 6 às 10" cabe na tela — a hora
   continua Aula e a quadra fica liberada. */
function toggleProfH(h){const p=activeProf();if(!p)return;p[h]=!p[h];renderHorarioList();}
function todosProf(v){const p=activeProf();if(!p)return;HORAS_GRADE.forEach(h=>p[h]=v);renderHorarioList();}
function diaTodo(st){const m=activeMap();if(!m)return;HORAS_GRADE.forEach(h=>m[h]=st);renderHorarioList();}
function copiarParaUteis(){for(let d=1;d<=5;d++){HEDIT[d]=JSON.parse(JSON.stringify(HEDIT[HDIA]));HPROF[d]=JSON.parse(JSON.stringify(HPROF[HDIA]));}renderHorarioTabs();renderHorarioList();toast('Copiado para seg–sex ✓');}
function restaurarPadrao(){
  if(!confirm('Restaurar todos os dias da semana para o padrão recomendado? Suas alterações da semana serão substituídas quando você Salvar.'))return;
  for(let d=0;d<7;d++){HEDIT[d]={};HPROF[d]={};HORAS.forEach(h=>{HEDIT[d][h]=modoPadrao({getDay:()=>d},h);HPROF[d][h]=false;});}
  renderHorarioTabs();renderHorarioList();toast('Padrão restaurado — confirme em Salvar');
}
function salvarHorario(){
  if(HMODE==='data'){
    if(!HDATA){toast('Escolha uma data');return;}
    if(!DB.horarioData)DB.horarioData={};
    DB.horarioData[HDATA]=HDMAP;
    if(!DB.horarioProfData)DB.horarioProfData={};
    DB.horarioProfData[HDATA]=HDPROF||{};
    logAct('Editar funcionamento (data '+HDATA+')');
    persist();closeModal('ov-horario');renderAgenda();toast('📅 Data salva');
  } else {
    DB.horarioCfg=HEDIT;
    DB.horarioProf=HPROF;
    logAct('Editar funcionamento da agenda');
    persist();closeModal('ov-horario');renderAgenda();toast('🗓️ Funcionamento salvo');
  }
  publicarMapaQuadra();   // liberar hora só vale quando o professor souber
}
function delCompromisso(id){
  if(!confirm('Remover este compromisso?'))return;
  logAct('Remover compromisso');
  DB.compromissos=(DB.compromissos||[]).filter(c=>c.id!==id);
  persist();renderDash();toast('Compromisso removido');
}
function cobrar(id){
  let a=DB.alunos.find(x=>x.id===id);if(!a)return;
  a=pagadorFamilia(a);
  const falta=saldoMensalidade(a);
  const msg=encodeURIComponent(`Olá ${a.nome.split(' ')[0]}! 🎾 Passando para lembrar da mensalidade${dependentesFamilia(a).length?' da família':''} de ${MESES[curMonth]}: ${fmtRs(falta)}. Qualquer dúvida é só chamar!`);
  window.open(`https://wa.me/${foneWhats(a.tel)}?text=${msg}`,'_blank');
}
function modalDe(l){
  if(l.modal)return l.modal;
  if(l.cat==='mensalidade'){const nm=(l.desc||'').split('· ')[1];const a=nm&&DB.alunos.find(x=>x.nome===nm);if(a&&ehPersonalTipo(a.tipo))return 'personal';}
  return 'tenis';
}
function renderConfigAppAluno(){
  const aviso=document.getElementById('aviso-input'),termo=document.getElementById('termo-input');
  if(aviso&&document.activeElement!==aviso)aviso.value=DB.aviso||'';
  if(termo&&document.activeElement!==termo)termo.value=DB.termo||'';
}
function renderFin(){
  const movs=DB.lancamentos.filter(l=>l.mes===monthKey());
  const recCat=c=>movs.filter(l=>l.cat===c&&l.valor>0).reduce((s,l)=>s+l.valor,0);
  const receitas=movs.filter(l=>l.valor>0).reduce((s,l)=>s+l.valor,0);
  const despesas=movs.filter(l=>l.valor<0).reduce((s,l)=>s+Math.abs(l.valor),0);
  document.getElementById('f-total').textContent=fmt(receitas);
  document.getElementById('f-despesas').textContent=fmt(despesas);
  document.getElementById('f-saldo').textContent=fmt(receitas-despesas);
  document.getElementById('f-mens').textContent=fmt(recCat('mensalidade'));
  document.getElementById('f-avulsas').textContent=fmt(recCat('avulsa'));
  document.getElementById('f-loc').textContent=fmt(recCat('locacao'));
  document.getElementById('f-outros').textContent=fmt(recCat('outro'));
  const recModal=m=>movs.filter(l=>l.valor>0&&modalDe(l)===m).reduce((s,l)=>s+l.valor,0);
  if(document.getElementById('f-tenis'))document.getElementById('f-tenis').textContent=fmt(recModal('tenis'));
  if(document.getElementById('f-personal'))document.getElementById('f-personal').textContent=fmt(recModal('personal'));
  // mês fora da janela e com ano no arquivo: avisa em vez de mostrar vazio
  const anoVisto=String(curYear);
  const foraDaJanela=new Date(curYear,curMonth,15)<limiteArquivo();
  const noArquivo=(DB.anosArquivados||[]).indexOf(anoVisto)>=0;
  const av=document.getElementById('arq-aviso');
  if(av){
    if(foraDaJanela&&noArquivo&&!_anosCarregados[anoVisto]){
      av.innerHTML='<div class="cons info"><h4><span>📂</span>Este mês está no arquivo</h4>'
        +'<p>Os lançamentos de '+anoVisto+' foram arquivados para o app ficar leve. '
        +'<button class="btn btn-ghost" style="margin-top:8px;padding:7px 12px;font-size:12px" onclick="carregarAnoArquivado(\''+anoVisto+'\')">Carregar '+anoVisto+'</button></p></div>';
    }else av.innerHTML='';
  }
  const previsto=DB.alunos.reduce((s,a)=>s+valorDoMes(a),0);
  document.getElementById('f-previsto').textContent=fmt(previsto);
  // o mesmo previsto, mas contando o que está de fato marcado na agenda do mês
  // que ele está olhando — lado a lado mostra se o mês fugiu do contratado
  const prevAg=DB.alunos.reduce((s,a)=>s+mensalidadeDaAgenda(a,curYear,curMonth).valor,0);
  const elPA=document.getElementById('f-prev-agenda');
  if(elPA)elPA.textContent=fmt(prevAg);
  const inad=DB.alunos.filter(a=>pendenteDoFechamento(a,monthKey())).reduce((s,a)=>s+(saldoMensalidade(a)),0);
  document.getElementById('f-inad').textContent=fmt(inad);
  const mi=document.getElementById('meta-input');
  if(hideVals){mi.type='text';mi.value='••••';mi.readOnly=true;}
  else{mi.type='number';mi.value=DB.meta;mi.readOnly=false;}
  renderConfigAppAluno();
  if(document.getElementById('pix-input'))document.getElementById('pix-input').value=DB.pix||'';
  if(document.getElementById('pixtipo-input'))document.getElementById('pixtipo-input').value=DB.pixTipo||'celular';
  {const _pv=document.getElementById('pix-preview');if(_pv)_pv.innerHTML=DB.pix?('✅ Chave usada no Pix: <b>'+DB.pix+'</b>'):'';}
  if(document.getElementById('pixnome-input'))document.getElementById('pixnome-input').value=DB.pixNome||'';
  if(document.getElementById('pixcidade-input'))document.getElementById('pixcidade-input').value=DB.pixCidade||'';
  if(document.getElementById('card-input'))document.getElementById('card-input').value=DB.cardLink||'';
  const pr=DB.precos||{avulsaPart:170,avulsaGrupo:95,locacao:70,personal:130};
  if(document.getElementById('pr-avpart'))document.getElementById('pr-avpart').value=pr.avulsaPart;
  if(document.getElementById('pr-avgrupo'))document.getElementById('pr-avgrupo').value=pr.avulsaGrupo;
  if(document.getElementById('pr-loc'))document.getElementById('pr-loc').value=pr.locacao;
  if(document.getElementById('pr-personal'))document.getElementById('pr-personal').value=(pr.personal!=null?pr.personal:130);
  if(document.getElementById('pr-planilha'))document.getElementById('pr-planilha').value=(pr.planilha!=null&&pr.planilha!==0?pr.planilha:'');
  if(document.getElementById('pr-kids'))document.getElementById('pr-kids').value=(pr.kids!=null&&pr.kids!==0?pr.kids:'');
  const gp=DB.grupoPreco||{dupla:90,trio:85,quarteto:80};
  if(document.getElementById('pr-gdupla'))document.getElementById('pr-gdupla').value=(gp.dupla!=null?gp.dupla:90);
  if(document.getElementById('pr-gtrio'))document.getElementById('pr-gtrio').value=(gp.trio!=null?gp.trio:85);
  if(document.getElementById('pr-gquarteto'))document.getElementById('pr-gquarteto').value=(gp.quarteto!=null?gp.quarteto:80);
  renderChart(receitas,inad,despesas);
  renderDespesas(movs);
}
function renderChart(recebido,aReceber,despesas){
  const el=document.getElementById('fin-chart');if(!el)return;
  const meta=DB.meta||0;
  const max=Math.max(meta,recebido,aReceber,despesas,1);
  const linhas=[
    ['Meta','meta',meta],
    ['Recebido','rec',recebido],
    ['A receber','arec',aReceber],
    ['Despesas','desp',despesas]
  ];
  el.innerHTML=linhas.map(([lab,cls,val])=>`
    <div class="chart-row">
      <span class="chart-lab">${lab}</span>
      <span class="chart-track"><span class="chart-bar ${cls}" style="width:${hideVals?0:Math.round(val/max*100)}%"></span></span>
      <span class="chart-val">${fmt(val)}</span>
    </div>`).join('');
}
function renderDespesas(movs){
  const el=document.getElementById('desp-list');if(!el)return;
  const desp=movs.filter(l=>l.valor<0).sort((a,b)=>b.id.localeCompare(a.id));
  if(!desp.length){el.innerHTML='<div class="empty">Nenhuma despesa lançada neste mês.</div>';return;}
  el.innerHTML=desp.map(l=>`
    <div class="desp-item">
      <div><div class="di-d">${l.desc}</div><div class="di-c">${l.despCat||'Despesa'}</div></div>
      <div style="display:flex;align-items:center">
        <span class="di-v">− ${fmt(Math.abs(l.valor))}</span>
        <button class="di-x" onclick="delLanc('${l.id}')" title="Excluir">✕</button>
      </div>
    </div>`).join('');
}
function openDespesaModal(){
  document.getElementById('d-desc').value='';
  document.getElementById('d-valor').value='';
  document.getElementById('d-cat').value='Aluguel';
  const dt=document.getElementById('d-data');if(dt)dt.value=diaDoModal();
  document.getElementById('ov-desp').classList.add('on');
}
function saveDespesa(){
  const desc=document.getElementById('d-desc').value.trim();
  const valor=Math.abs(Number(document.getElementById('d-valor').value)||0);
  if(!desc){toast('Descreva a despesa');return;}
  if(!valor){toast('Informe o valor da despesa');return;}
  const data=(document.getElementById('d-data')||{}).value||diaPadraoDoMes();
  if(!dataValida(data)){toast('Escolha uma data válida');return;}
  closeModal('ov-desp');
  lancarNovo({desc,valor:-valor,cat:'despesa',despCat:document.getElementById('d-cat').value,data},'Despesa lançada · −'+fmt(valor));
}

/* ================= GRÁFICOS ================= */
const MES_CURTO=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function monthKeyNow(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
function labelMes(mk){const p=mk.split('-');return MES_CURTO[Number(p[1])-1]+'/'+p[0].slice(2);}
function ultimosMeses(n){const out=[];const d=new Date();for(let i=n-1;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);out.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0'));}return out;}
function barChart(el,linhas,fmtVal){
  if(!el)return;
  if(!linhas.length){el.innerHTML='<div class="empty">Ainda sem dados para exibir.</div>';return;}
  const max=Math.max.apply(null,linhas.map(l=>Math.abs(l.value)).concat([1]));
  el.innerHTML=linhas.map(l=>`
    <div class="chart-row${l.mk?' chart-row-clic':''}"${l.mk?` onclick="irParaMes('${l.mk}','${l.destino||'fin'}')" title="Ver ${l.label} em detalhe"`:''}>
      <span class="chart-lab">${l.label}${l.mk?' ›':''}</span>
      <span class="chart-track"><span class="chart-bar ${l.cls||'rec'}" style="width:${Math.round(Math.abs(l.value)/max*100)}%"></span></span>
      <span class="chart-val ${l.valCls||''}">${fmtVal(l.value)}</span>
    </div>`).join('');
}
/* Clicar numa barra de mês leva o painel para aquele mês e abre a aba de detalhe. */
function irParaMes(mk,destino){
  if(!mk)return;
  const p=String(mk).split('-');const y=Number(p[0]),m=Number(p[1])-1;
  if(!y||m<0||m>11)return;
  curYear=y;curMonth=m;
  renderAll();
  if(destino==='agenda'){irParaAgenda('mes',new Date(y,m,1));return;}
  irParaAba(destino||'fin');
}
/* ===== Detalhe dos quadrinhos do Início (20/10, pedido do João) =====
   Tocar em Alunos, Créditos, Ocupação ou Locações abre a lista que explica o
   número, em vez de só pular para outra tela. Tudo só lê; nada muda. Cada
   lista usa a MESMA conta do quadrinho, para os números baterem. */
function abrirDetInicio(tit,html){
  document.getElementById('jhd-tit').textContent=tit;
  document.getElementById('jhd-corpo').innerHTML=html;
  document.getElementById('ov-jh-det').classList.add('on');
}
const ddmm=dk=>dk.split('-').reverse().slice(0,2).join('/');
/* Alunos: quem treinou em cada mês (aluno com aula na agenda), separado em
   particular, grupo e personal; e o cadastro de hoje por tipo. */
function alunosQueTreinaram(ano,mes){
  const part=new Set(),grupo=new Set(),pers=new Set(),todos=new Set();
  const fim=new Date(ano,mes+1,0).getDate();
  comIndiceAgenda(()=>{for(let d=1;d<=fim;d++){aulasDoDia(new Date(ano,mes,d)).aulas.forEach(au=>au.entradas.forEach(e=>{
    if(!e.alunoId)return;todos.add(e.alunoId);
    (e.tipo==='personal'?pers:e.tipo==='grupo'?grupo:part).add(e.alunoId);}));}});
  return {total:todos.size,part:part.size,grupo:grupo.size,pers:pers.size};
}
function abrirDetAlunos(){
  const hoje=new Date(),linhas=[];
  for(let i=5;i>=0;i--){const d=new Date(hoje.getFullYear(),hoje.getMonth()-i,1);linhas.push({d,r:alunosQueTreinaram(d.getFullYear(),d.getMonth())});}
  const at=(DB.alunos||[]).filter(ehAtivoAluno),cnt={part:0,grupo:0,misto:0,pers:0,outro:0};
  at.forEach(a=>{const pf=perfilDe(a);
    if(pf==='personal')cnt.pers++;else if(pf!=='tenis')cnt.outro++;
    else if(ehMisto(a))cnt.misto++;else if(ehGrupoTipo(a.tipo)||((Number(a.planoGrupo)||0)>0&&!(Number(a.plano)||0)))cnt.grupo++;else cnt.part++;});
  const c=contagemAlunos();
  let h='<p class="jhd-res"><b>'+c.ativos+'</b> ativos hoje · '+c.total+' no cadastro</p>'
    +'<div class="jhd-chips"><span>🎾 '+cnt.part+' particular</span><span>👥 '+cnt.grupo+' em grupo</span>'+(cnt.misto?'<span>🔀 '+cnt.misto+' misto</span>':'')
    +'<span>💪 '+cnt.pers+' personal</span>'+(cnt.outro?'<span>🔑 '+cnt.outro+' locação/torneio</span>':'')+'</div>'
    +'<p class="jhd-sub">Quem treinou em cada mês (pela agenda)</p><table class="jhd-tab"><tr><th>Mês</th><th>Total</th><th>Partic.</th><th>Grupo</th><th>Personal</th></tr>'
    +linhas.map((x,i)=>{const ant=i?linhas[i-1].r.total:null,dif=ant===null?'':(x.r.total-ant);
      return '<tr><td>'+MES_CURTO[x.d.getMonth()]+'/'+String(x.d.getFullYear()).slice(2)+'</td><td><b>'+x.r.total+'</b>'
        +(dif===''||dif===0?'':' <small class="'+(dif>0?'up':'dn')+'">'+(dif>0?'↑':'↓')+Math.abs(dif)+'</small>')+'</td><td>'+x.r.part+'</td><td>'+x.r.grupo+'</td><td>'+x.r.pers+'</td></tr>';}).join('')
    +'</table><p class="jhd-nota">Um aluno pode aparecer em mais de uma coluna (quem é misto faz particular e grupo).</p>'
    +'<button type="button" class="jhd-ir" onclick="closeModal(\'ov-jh-det\');verAlunosAtivos()">Ver a lista de alunos ›</button>';
  abrirDetInicio('Alunos',h);
}
/* Créditos em aberto: aluno por aluno, créditos, reposições válidas e até
   quando cada lote vale (a reposição vence 4 meses depois do mês em que
   entrou; o lote sem data é de antes do extrato e não vence). */
function validadeRepos(a){
  a=titularSaldo(a,'repos');
  if(a&&a.reposValidade==='ultima-falta'){
    const qtd=reposValidas(a),v=vencimentoRepos(a);
    return qtd?[{qtd,txt:v?'até '+v.split('-').reverse().join('/'):'data da última falta não confirmada (saldo preservado)',urg:reposVencendo(a)>0}]:[];
  }
  const ref=mesReal(),out=[];
  lotesRepos(a).forEach(l=>{
    if(!l.mes){out.push({qtd:l.qtd,txt:'sem data (não vence)'});return;}
    const idade=mesesEntre(l.mes,ref);if(idade>=REPOS_VALIDADE)return;
    const p=l.mes.split('-').map(Number),fim=new Date(p[0],p[1]-1+REPOS_VALIDADE-1,1);
    out.push({qtd:l.qtd,txt:'até o fim de '+MES_CURTO[fim.getMonth()]+'/'+String(fim.getFullYear()).slice(2),urg:idade===REPOS_VALIDADE-1});
  });
  return out;
}
function abrirDetCreditos(){
  const at=titularesUnicos((DB.alunos||[]).filter(ehAtivoAluno),'creditos').map(a=>({a,cred:Math.max(0,saldo(a,'creditos'))+(unificado(a)?0:Math.max(0,saldo(a,'credGrupo'))),rep:reposValidas(a)}))
    .filter(x=>x.cred>0||x.rep>0).sort((x,y)=>y.rep-x.rep||y.cred-x.cred||x.a.nome.localeCompare(y.a.nome,'pt-BR'));
  const tc=at.reduce((t,x)=>t+x.cred,0),tr=at.reduce((t,x)=>t+x.rep,0);
  let h='<p class="jhd-res"><b>'+fmtCred(tc)+'</b> créditos · <b>'+fmtCred(tr)+'</b> reposições · '+at.length+' aluno(s)</p>';
  h+=at.length?'<ul class="jhd-lista">'+at.map(x=>{
    const val=x.rep?validadeRepos(x.a).map(v=>'<span class="'+(v.urg?'urg':'')+'">'+fmtCred(v.qtd)+' '+esc(v.txt)+'</span>').join(' · '):'';
    return '<li onclick="closeModal(\'ov-jh-det\');abrirFicha(\''+argJs(x.a.id)+'\')"><div class="jhd-l1"><b>'+esc(x.a.nome)+'</b><em>'
      +fmtCred(x.cred)+' créd.'+(x.rep?' · '+fmtCred(x.rep)+' repos.':'')+'</em></div>'+(val?'<div class="jhd-val">🔁 '+val+'</div>':'')+'</li>';}).join('')+'</ul>'
    :'<p class="jhd-nota">Ninguém com crédito ou reposição em aberto.</p>';
  h+='<p class="jhd-nota">Confira a validade indicada em cada saldo. Toque no nome para abrir a ficha.</p>';
  abrirDetInicio('Créditos em aberto',h);
}
/* Ocupação: horário por horário do dia, com a mesma conta do quadrinho
   (ocupacao_): horário aberto a aula está ocupado se há aula começando a
   menos de 1 h; bloqueio e locação ficam fora da conta. */
let _detOcupDia=null;
function slotsDoDia(d){
  const inicios=aulasDoDia(d).aulas,out=[];
  HORAS.forEach(h=>{
    const modo=slotModo(d,h),evs=entriesFor(d,h);
    if(evs.some(ehLocacao)){out.push({h,est:'loc',nomes:evs.filter(ehLocacao).map(e=>e.titulo||'Locação')});return;}
    if(modo!=='aula')return;
    if(evs.some(e=>e.tipo==='bloqueio')){out.push({h,est:'bloq',nomes:evs.filter(e=>e.tipo==='bloqueio').map(e=>e.titulo||'Bloqueio')});return;}
    const au=inicios.filter(a=>Math.abs(a.min-_hm(h))<60);
    out.push({h,est:au.length?'ocup':'livre',nomes:au.flatMap(a=>a.entradas.map(e=>nomeNaLista(e)))});
  });
  return out;
}
/* Ocupação em três prazos, para o dia que está na tela:
   - dia: os horários daquele dia;
   - mês: o mês inteiro, a mesma conta do quadrinho do Início (inclui o que
     já está marcado para os dias que faltam);
   - ano: de 1º de janeiro até hoje (o que já aconteceu). Se os registros
     começam depois de 1º/jan, a conta começa no 1º registro e a tela avisa
     que o ano ainda está incompleto. Ano passado = o ano todo. */
function ocupacaoAno(ano){
  const hoje=new Date();hoje.setHours(12,0,0,0);
  let ini=new Date(ano,0,1,12),fim=new Date(ano,11,31,12),parcial=false;
  const pri=inicioRegistros();
  if(pri){const p=new Date(pri+'T12:00:00');if(p>ini){ini=p;parcial=true;}}
  if(fim>hoje)fim=hoje;
  if(ini>fim)return {oc:{disp:0,ocup:0,pct:0},ini,fim,parcial};
  return {oc:ocupacao(ini,fim),ini,fim,parcial};
}
function ocupacaoTresPrazos(d,ocDia){
  const ini=new Date(d.getFullYear(),d.getMonth(),1,12),fim=new Date(d.getFullYear(),d.getMonth()+1,0,12);
  const ocMes=ocupacao(ini,fim),A=ocupacaoAno(d.getFullYear());
  const caixa=(rot,oc,sub)=>'<div><small>'+rot+'</small><b>'+(oc.disp?oc.pct+'%':'—')+'</b><span>'+oc.ocup+' de '+oc.disp+' horários</span>'+(sub?'<em>'+sub+'</em>':'')+'</div>';
  const futuro=d.getFullYear()>new Date().getFullYear(),atual=d.getFullYear()===new Date().getFullYear();
  const subAno=futuro?'ainda não começou':(A.parcial?'desde '+ddmm(dKey(A.ini))+' (início dos registros)':(atual?'até hoje':'ano todo'));
  return '<div class="jhd-oc3">'+caixa('Dia',ocDia,ddmm(dKey(d)))+caixa('Mês',ocMes,MESES[d.getMonth()])+caixa('Ano '+d.getFullYear(),A.oc,subAno)+'</div>';
}
function abrirDetOcupacao(delta){
  const base=new Date();base.setHours(12,0,0,0);
  if(delta===undefined)_detOcupDia=new Date(base);else{_detOcupDia=new Date(_detOcupDia||base);_detOcupDia.setDate(_detOcupDia.getDate()+delta);}
  const d=_detOcupDia,sl=slotsDoDia(d),oc=ocupacao(d,d);
  const ROT={ocup:'Ocupado',livre:'Livre',bloq:'Bloqueado',loc:'Locação'};
  let h='<div class="jhd-nav"><button type="button" onclick="abrirDetOcupacao(-1)" aria-label="Dia anterior">‹</button><b>'+esc(fmtDataCurta(dKey(d)))+'</b>'
    +'<button type="button" onclick="abrirDetOcupacao(1)" aria-label="Próximo dia">›</button></div>'
    +ocupacaoTresPrazos(d,oc)
    +'<p class="jhd-res"><b>'+(oc.disp?oc.pct+'%':'—')+'</b> ocupado neste dia · '+oc.ocup+' de '+oc.disp+' horários de aula · '+sl.filter(x=>x.est==='livre').length+' livre(s)</p>';
  h+=sl.length?'<ul class="jhd-slots">'+sl.map(x=>'<li class="'+x.est+'"><span class="h">'+esc(x.h)+'</span><span class="e">'+ROT[x.est]+'</span><span class="n">'+esc(x.nomes.join(', '))+'</span></li>').join('')+'</ul>'
    :'<p class="jhd-nota">Nenhum horário aberto a aula neste dia.</p>';
  h+='<button type="button" class="jhd-ir" onclick="closeModal(\'ov-jh-det\');irParaAgenda(\'dia\',new Date(\''+dKey(d)+'T12:00:00\'))">Abrir a agenda deste dia ›</button>';
  abrirDetInicio('Horários livres e ocupados',h);
}
/* Locações do mês: cada horário com locação (marcada ou escrita como
   locação, com ou sem aluno), a mesma conta das "h no mês" do quadrinho. */
function abrirDetLocacoes(){
  const ano=curYear,mes=curMonth,fim=new Date(ano,mes+1,0).getDate(),dias=[];let tot=0;
  comIndiceAgenda(()=>{for(let d=1;d<=fim;d++){const dt=new Date(ano,mes,d,12),l=[];
    HORAS.forEach(h=>{const evs=entriesFor(dt,h).filter(ehLocacao);if(!evs.length)return;tot++;
      l.push({h,nomes:evs.map(e=>{const a=e.alunoId&&DB.alunos.find(x=>x.id===e.alunoId);return (a?a.nome:(e.titulo||'Locação'))+(a?'':' (sem vínculo)');})});});
    if(l.length)dias.push({dk:dKey(dt),l});}});
  const hoje=dKey(new Date());
  let h='<p class="jhd-res"><b>'+tot+'h</b> de locação em '+MESES[mes]+' · '+dias.length+' dia(s)</p>';
  h+=dias.length?'<ul class="jhd-lista">'+dias.map(x=>'<li class="'+(x.dk===hoje?'hoje':'')+'"><div class="jhd-l1"><b>'+esc(fmtDataCurta(x.dk))+(x.dk===hoje?' · hoje':'')+'</b><em>'+x.l.length+'h</em></div>'
      +x.l.map(y=>'<div class="jhd-val"><span>'+esc(y.h)+'</span> '+esc(y.nomes.join(', '))+'</div>').join('')+'</li>').join('')+'</ul>'
    :'<p class="jhd-nota">Nenhuma locação neste mês.</p>';
  h+='<button type="button" class="jhd-ir" onclick="closeModal(\'ov-jh-det\');verAgendaMes()">Abrir a agenda do mês ›</button>';
  abrirDetInicio('Locações',h);
}
/* Atalhos do Início: cada número leva ao lugar onde ele é detalhado. */
function verCaixaMes(){irParaAba('lanc');}
function verAlunosAtivos(){irParaAba('alunos');}
function irParaAgenda(view,date){
  if(date)agDate=new Date(date);
  irParaAba('agenda');
  const idx={dia:0,semana:1,mes:2,tri:3}[view]||0;
  const btns=document.querySelectorAll('#pg-agenda .seg button');
  if(btns[idx])btns[idx].click(); else {agView=view;renderAgenda();}
}
function verAgendaHoje(){irParaAgenda('dia',new Date());}
function verAgendaMes(){irParaAgenda('mes',new Date(curYear,curMonth,1));}
/* ===== Chuva: quanto do ano foi perdido =====
   O registro que dura é o evento de bloqueio com motivo 'chuva' na agenda
   (DB.chuvas guarda só 14 dias, para avisar os alunos, e não serve de histórico).
   Conta HORÁRIOS perdidos — quantos alunos havia em cada um não fica gravado
   depois de 14 dias, então não dá para dizer "aulas de fulano" sem inventar.
   A porcentagem é por DIA de quadra: quantos dos dias com tênis (aula, grupo ou
   locação) tiveram chuva. Personal e almoço não entram — a chuva não os atinge.
   Dias que ainda não chegaram também não entram. */
function ehEventoChuva(e){return !!(e&&e.tipo==='bloqueio'&&(e.motivo==='chuva'||/chuva/i.test(e.titulo||'')));}
/* Dia exposto à chuva = dia em que havia TÊNIS na quadra: aula, aula em grupo ou
   locação. Personal e almoço ficam de fora — não são afetados pela chuva.
   O dia de chuva conta sempre: ao marcar chuva o app apaga as aulas daquele
   horário, então sem essa regra o próprio dia chuvoso sumiria do denominador. */
function diaDeQuadra(dt){
  return HORAS.some(h=>entriesFor(dt,h).some(e=>e.tipo==='aula'||e.tipo==='grupo'||e.tipo==='locacao'));
}
function chuvaAno(ano){
  const eventos=(DB.agenda&&DB.agenda.eventos)||[];
  const hoje=new Date();hoje.setHours(0,0,0,0);
  const ultimoMes=(ano===hoje.getFullYear())?hoje.getMonth():11;
  /* Por data, separa os horários de chuva em três: os que sabemos que tinham
     aula (nq>0), os que sabemos que estavam vazios (nq===0) e os antigos, de
     antes deste registro existir (sem o campo). Vazio confirmado não conta como
     aula perdida; o antigo continua contando, senão o histórico dele sumiria. */
  const porData={};
  eventos.forEach(e=>{
    if(!ehEventoChuva(e))return;
    const d=String(e.data||'');
    if(d.slice(0,4)!==String(ano))return;
    const r=porData[d]||(porData[d]={comAula:0,vazio:0,semReg:0});
    if(e.nq===undefined||e.nq===null)r.semReg++;
    else if(Number(e.nq)>0)r.comAula++;
    else r.vazio++;
  });
  const meses=[];
  let totComAula=0,totVazio=0,totSemReg=0,totDiasChuva=0,totDiasQuadra=0;
  for(let m=0;m<=ultimoMes;m++){
    const fim=new Date(ano,m+1,0).getDate();
    let comAula=0,vazio=0,semReg=0,diasChuva=0,diasQuadra=0;
    for(let d=1;d<=fim;d++){
      const dt=new Date(ano,m,d);
      if(dt>hoje)break;                                   // dia que ainda não chegou não entra na conta
      const r=porData[dKey(dt)];
      if(r||diaDeQuadra(dt))diasQuadra++;
      if(r){comAula+=r.comAula;vazio+=r.vazio;semReg+=r.semReg;diasChuva++;}
    }
    const perdidas=comAula+semReg;                        // o que vale como aula perdida
    meses.push({m,n:perdidas,comAula,vazio,semReg,diasChuva,diasQuadra,
      pct:diasQuadra?Math.round(diasChuva/diasQuadra*100):0});
    totComAula+=comAula;totVazio+=vazio;totSemReg+=semReg;
    totDiasChuva+=diasChuva;totDiasQuadra+=diasQuadra;
  }
  return {meses,comAula:totComAula,vazio:totVazio,semReg:totSemReg,
    perdidas:totComAula+totSemReg,totChuva:totComAula+totVazio+totSemReg,
    dias:totDiasChuva,diasQuadra:totDiasQuadra,
    pct:totDiasQuadra?Math.round(totDiasChuva/totDiasQuadra*100):0,ultimoMes};
}
/* ===== Reposições mês a mês (Gráficos) =====
   Só lê o extrato (DB.movs, saldo "repos"); não muda nada.
   De onde vem a reposição: aula que não aconteceu e não foi cobrada (o aluno
   desmarcou com 4h ou mais de aviso, chuva, ou você cancelou). Ela fica como
   crédito sobrando no mês e vira reposição na virada, por isso entra no mês da
   virada. Aviso com menos de 4h não vira reposição: a aula fica na agenda e
   conta como dada (regra do João, 19/10).
   Marcação desfeita não conta: as linhas com a mesma chave (✓ marcado e
   tirado, chuva que devolveu, anotação desfeita) somam zero e saem juntas. */
function classeMovRepos(motivo){
  const mt=String(motivo||'');
  if(mt==='Sobra do mês virou reposição')return 'sobra';
  if(mt==='Reposição anotada')return 'anotada';
  if(mt==='Reposição na agenda'||mt==='Reposição realizada')return 'reposta';
  if(mt==='Reposição vencida (4 meses)')return 'vencida';
  if(/descont/i.test(mt))return 'desconto';
  return 'ajuste';
}
function reposLiquidas(){
  const ids=new Set((DB.alunos||[]).map(a=>a.id)),grupos=new Map(),out=[];
  const linha=(m,qtd)=>({alunoId:m.alunoId,ts:m.ts,mes:mesDoTs(m.ts),classe:classeMovRepos(m.motivo),qtd});
  (DB.movs||[]).forEach(m=>{
    // resumo (linhas antigas podadas) e abertura (saldo do dia em que o extrato
    // começou) não são acontecimentos daquele mês: ficam fora do gráfico
    if(!m||m.campo!=='repos'||!ids.has(m.alunoId)||m.ref==='resumo'||m.ref==='abertura')return;
    const ref=String(m.ref||'');
    if(ref&&ref!=='ajuste'){const k=m.alunoId+'|'+ref;if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(m);}
    else if(Number(m.delta))out.push(linha(m,Number(m.delta)));
  });
  grupos.forEach(l=>{
    const q=l.reduce((t,m)=>t+(Number(m.delta)||0),0);
    if(Math.abs(q)<1e-9)return;
    // vale a última linha que foi no mesmo sentido do resultado (o ✓ que ficou)
    const m=l.slice().sort((x,y)=>(x.ts||0)-(y.ts||0)).filter(x=>Math.sign(Number(x.delta)||0)===Math.sign(q)).pop();
    out.push(linha(m,q));
  });
  return out;
}
function reposPorMes(meses){
  const base=()=>({entraram:0,sobra:0,anotada:0,repostas:0,venceram:0,desconto:0,ajuste:0,alunos:{}});
  const M={};meses.forEach(mk=>{M[mk]=base();});
  reposLiquidas().forEach(x=>{
    const r=M[x.mes];if(!r)return;
    const al=r.alunos[x.alunoId]||(r.alunos[x.alunoId]=base());
    [r,al].forEach(o=>{
      if(x.classe==='sobra'||x.classe==='anotada'){o.entraram+=x.qtd;o[x.classe]+=x.qtd;}
      else if(x.classe==='reposta')o.repostas-=x.qtd;
      else if(x.classe==='vencida')o.venceram-=x.qtd;
      else if(x.classe==='desconto')o.desconto-=x.qtd;
      else o.ajuste+=x.qtd;
    });
  });
  return M;
}
/* O mesmo número do Início ("reposições pendentes"): só quem está ativo, só
   as que ainda valem. As de aluno inativo ficam à parte, para não sumirem. */
function reposResumoHoje(){
  const at=titularesUnicos((DB.alunos||[]).filter(ehAtivoAluno),'repos'),ids=new Set(at.map(a=>a.id)),in_=titularesUnicos((DB.alunos||[]).filter(a=>!ehAtivoAluno(a)),'repos').filter(a=>!ids.has(a.id));
  return {pend:at.reduce((s,a)=>s+reposValidas(a),0),vencendo:at.reduce((s,a)=>s+reposVencendo(a),0),
          inativos:in_.reduce((s,a)=>s+reposValidas(a),0)};
}
const nRepos=(n,um,varios)=>fmtCred(n)+' '+(n===1?um:varios);
function extrasReposMes(r){
  return [r.venceram?nRepos(r.venceram,'venceu','venceram'):'',
    r.desconto?nRepos(r.desconto,'trocada por desconto','trocadas por desconto'):'',
    r.ajuste?(r.ajuste>0?'+':'')+fmtCred(r.ajuste)+' em ajuste à mão':''].filter(Boolean).join(' · ');
}
function renderGrafRepos(){
  const el=document.getElementById('graf-repos');if(!el)return;
  const meses=ultimosMeses(6),M=reposPorMes(meses),R=reposResumoHoje(),mkHoje=meses[meses.length-1];
  const setT=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
  setT('g-rep-pend',fmtCred(R.pend));setT('g-rep-venc',fmtCred(R.vencendo));
  setT('g-rep-mes',MES_CURTO[Number(mkHoje.slice(5))-1]);setT('g-rep-usadas',fmtCred(M[mkHoje].repostas));
  const max=Math.max(1,...meses.map(mk=>Math.max(M[mk].entraram,M[mk].repostas)));
  const algum=meses.some(mk=>{const r=M[mk];return r.entraram||r.repostas||r.venceram||r.desconto||r.ajuste;});
  const barra=(v,cls,txt)=>'<span class="rpg-l"><span class="chart-track"><span class="chart-bar '+cls+'" style="width:'+Math.round(Math.max(0,v)/max*100)+'%"></span></span><span class="chart-val">'+txt+'</span></span>';
  el.innerHTML=algum
    ? meses.map(mk=>{const r=M[mk],x=extrasReposMes(r);
        return '<div class="chart-row chart-row-clic rpg-row" onclick="abrirReposMes(\''+mk+'\')" title="Ver quem, em '+labelMes(mk)+'"'
          +' aria-label="'+labelMesLongo(mk)+': '+fmtCred(r.entraram)+' entraram, '+fmtCred(r.repostas)+' repostas'+(x?', '+x:'')+'">'
          +'<span class="chart-lab">'+labelMes(mk)+' ›</span><span class="rpg-par">'+barra(r.entraram,'rec',nRepos(r.entraram,'entrou','entraram'))+barra(r.repostas,'meta',nRepos(r.repostas,'reposta','repostas'))
          +(x?'<small class="rpg-x">'+x+'</small>':'')+'</span></div>';}).join('')
    : '<div class="empty">Nenhuma reposição no extrato nos últimos 6 meses.</div>';
  const h=document.getElementById('g-rep-hint');
  if(h)h.innerHTML='🔁 <b>Entraram</b>: aula que não aconteceu e não foi cobrada (o aluno avisou com <b>4h ou mais</b>, chuva, ou você cancelou). '
    +'Ela fica como crédito sobrando e <b>vira reposição na virada do mês</b>, por isso aparece no mês da virada. '
    +'Aviso com <b>menos de 4h</b> não vira reposição: a aula fica na agenda e conta como <b>dada</b>. '
    +'<b>Repostas</b>: reposição usada na agenda ou no cartão. Marcação desfeita não conta.'
    +(R.inativos?'<br><small>Fora da conta de pendentes: '+fmtCred(R.inativos)+' reposição(ões) de aluno(s) inativo(s).</small>':'')
    +'<br><small>Toque num mês para ver aluno por aluno.</small>';
}
function abrirReposMes(mk){
  const M=reposPorMes([mk]),r=M[mk],box=document.getElementById('rpm-corpo');if(!box||!r)return;
  document.getElementById('rpm-tit').textContent='Reposições · '+labelMesLongo(mk);
  const nome=id=>{const a=DB.alunos.find(x=>x.id===id);return a?a.nome:'—';};
  const ids=Object.keys(r.alunos).sort((x,y)=>nome(x).localeCompare(nome(y),'pt-BR'));
  const x=extrasReposMes(r);
  box.innerHTML='<p class="rpm-res"><b>'+fmtCred(r.entraram)+'</b> '+(r.entraram===1?'entrou':'entraram')+' · <b>'+fmtCred(r.repostas)+'</b> '+(r.repostas===1?'reposta':'repostas')+(x?' · '+x:'')+'</p>'
    +(ids.length?'<ul class="rpm-lista">'+ids.map(id=>{const al=r.alunos[id],p=[];
      if(al.sobra)p.push('+'+fmtCred(al.sobra)+' da virada');
      if(al.anotada)p.push('+'+nRepos(al.anotada,'anotada à mão','anotadas à mão'));
      if(al.repostas)p.push(nRepos(al.repostas,'reposta','repostas'));
      const xa=extrasReposMes(al);if(xa)p.push(xa);
      return '<li><b>'+esc(nome(id))+'</b><span>'+p.join(' · ')+'</span></li>';}).join('')+'</ul>'
      :'<p class="rpm-vazio">Nada neste mês.</p>')
    +'<p class="rpm-nota">Lido do extrato de cada aluno. Nada foi alterado.</p>';
  document.getElementById('ov-repos-mes').classList.add('on');
}
/* ===== Meses de antes do app (vindos da planilha) =====
   O Caixa só tem o que passou por ele. O que veio antes existiu, e sem isso o
   gráfico do ano conta menos do que a academia faturou de verdade.

   Fica em DB.histMes, SEPARADO dos lançamentos de propósito: não vira linha de
   caixa, não entra em fechamento, não entra em "a receber" e não mexe em saldo
   de aluno nenhum. Alimenta só os gráficos — e só no mês em que o Caixa não tem
   nada. Havendo lançamento naquele mês, quem manda é sempre o Caixa. */
function histMes(){if(!DB.histMes)DB.histMes={};return DB.histMes;}
/* Lido dos prints da planilha (linhas TOTAL QUADRAS e LIVRE de cada aba).
   Mora aqui só como sugestão de preenchimento: nada entra no banco sem você
   confirmar vendo os números na tela. */
const HIST_PLANILHA={
  '2026-01':{bruto:15287,desp:2100},
  '2026-02':{bruto:18575,desp:2100},
  '2026-03':{bruto:20350,desp:2100},
  '2026-04':{bruto:23660,desp:2500},
  '2026-05':{bruto:22120,desp:2500}
};
function mesesComCaixa(){
  const s=new Set();(DB.lancamentos||[]).forEach(l=>{if(l.mes)s.add(l.mes);});return s;
}
function labelMesLongo(mk){const p=String(mk).split('-');return (MESES[Number(p[1])-1]||mk)+' de '+p[0];}
function renderHistLista(){
  const box=document.getElementById('hist-lista');if(!box)return;
  const H=histMes(),mks=Object.keys(H).sort(),caixa=mesesComCaixa();
  if(!mks.length){
    box.innerHTML='<div class="empty">Nenhum mês antigo guardado ainda.</div>'
      +'<div class="backup-row" style="margin-top:8px"><button class="btn btn-ghost" onclick="sugerirHistPlanilha()">📥 Carregar jan–mai/2026 da planilha</button></div>';
    return;
  }
  box.innerHTML=mks.map(mk=>{
    const h=H[mk]||{},b=Number(h.bruto)||0,d=Number(h.desp)||0;
    const ignorado=caixa.has(mk);
    return '<div class="fq-linha'+(ignorado?'':' ok')+'" style="gap:10px">'
      +'<button class="fq-nome" onclick="abrirHistMes(\''+mk+'\')" style="flex:1">'
        +labelMesLongo(mk)+'<br><small style="font-weight:600;color:var(--muted)">'
        +fmt(b)+(d?(' − '+fmt(d)+' = '+fmt(b-d)):'')
        +(ignorado?' · ignorado, este mês já tem Caixa':'')+'</small></button>'
      +'<button class="fq-mark" title="remover" onclick="removerHistMes(\''+mk+'\')" style="color:#B23A3A">✕</button>'
      +'</div>';
  }).join('');
}
function sugerirHistPlanilha(){
  const H=histMes(),novos=Object.keys(HIST_PLANILHA).filter(mk=>H[mk]===undefined);
  if(!novos.length){toast('Esses meses já estão guardados');return;}
  const linhas=novos.map(mk=>{const h=HIST_PLANILHA[mk];
    return '· '+labelMesLongo(mk)+': '+fmt(h.bruto)+' − '+fmt(h.desp)+' = '+fmt(h.bruto-h.desp);});
  if(!confirm('Guardar estes meses como histórico dos gráficos?\n\n'+linhas.join('\n')
    +'\n\nNão cria lançamento nenhum no Caixa e não mexe em saldo de aluno. Dá para editar ou remover depois, um a um.'))return;
  novos.forEach(mk=>{H[mk]={bruto:HIST_PLANILHA[mk].bruto,desp:HIST_PLANILHA[mk].desp,fonte:'planilha'};});
  logAct('Meses antigos guardados dos gráficos: '+novos.join(', '));
  persist();renderAll();toast('📥 '+novos.length+' mês(es) guardado(s)');
}
function abrirHistMes(mk){
  const H=histMes(),h=(mk&&H[mk])||{};
  const el=id=>document.getElementById(id);
  if(el('hm-mes'))el('hm-mes').value=mk||'';
  if(el('hm-bruto'))el('hm-bruto').value=(h.bruto!==undefined)?h.bruto:'';
  if(el('hm-pers'))el('hm-pers').value=(h.personal!==undefined&&h.personal!=='')?h.personal:'';
  if(el('hm-desp'))el('hm-desp').value=(h.desp!==undefined)?h.desp:'';
  histMesConta();
  document.getElementById('ov-hist-mes').classList.add('on');
}
function histMesConta(){
  const n=id=>{const e=document.getElementById(id);return e?(Number(e.value)||0):0;};
  const el=document.getElementById('hm-conta');if(!el)return;
  const b=n('hm-bruto'),d=n('hm-desp');
  const mk=(document.getElementById('hm-mes')||{}).value||'';
  const jaTem=mk&&mesesComCaixa().has(mk);
  el.innerHTML=(b||d)?('Sobra no mês: <b>'+fmt(b-d)+'</b>'):'';
  if(jaTem)el.innerHTML+=(el.innerHTML?'<br>':'')+'⚠️ '+labelMesLongo(mk)+' já tem lançamento no Caixa. O valor fica guardado, mas o gráfico continua usando o Caixa.';
}
function salvarHistMes(){
  const v=id=>{const e=document.getElementById(id);return e?String(e.value||'').trim():'';};
  const mk=v('hm-mes');
  if(!/^\d{4}-\d{2}$/.test(mk)){toast('Escolha o mês');return;}
  const bruto=Number(v('hm-bruto'))||0;
  if(bruto<=0){toast('Informe o faturamento do mês');return;}
  const desp=Number(v('hm-desp'))||0;
  const pers=v('hm-pers');
  const H=histMes();
  const reg={bruto,desp,fonte:'planilha'};
  if(pers!==''&&Number(pers)>0)reg.personal=Number(pers);
  const antes=H[mk];
  H[mk]=reg;
  logAct((antes?'Mês antigo corrigido: ':'Mês antigo guardado: ')+mk+' · '+fmt(bruto));
  persist();renderAll();closeModal('ov-hist-mes');
  toast((antes?'Corrigido · ':'Guardado · ')+labelMesLongo(mk));
}
function removerHistMes(mk){
  const H=histMes();if(!H[mk])return;
  if(!confirm('Tirar '+labelMesLongo(mk)+' do histórico dos gráficos?\n\nNada mais é afetado.'))return;
  delete H[mk];
  logAct('Mês antigo removido dos gráficos: '+mk);
  persist();renderAll();toast('Removido · '+labelMesLongo(mk));
}
function renderGraf(){
  // Faturamento (receitas positivas) por mês
  const fatPorMes={};
  DB.lancamentos.forEach(l=>{if(l.valor>0)fatPorMes[l.mes]=(fatPorMes[l.mes]||0)+l.valor;});
  const fatTenis={},fatPersonal={};
  DB.lancamentos.forEach(l=>{if(l.valor>0){if(modalDe(l)==='personal')fatPersonal[l.mes]=(fatPersonal[l.mes]||0)+l.valor;else fatTenis[l.mes]=(fatTenis[l.mes]||0)+l.valor;}});
  // Despesas (valores negativos) por mês
  const despPorMes={};
  DB.lancamentos.forEach(l=>{if(l.valor<0)despPorMes[l.mes]=(despPorMes[l.mes]||0)+Math.abs(l.valor);});
  // Alunos pagantes por mês (proxy para meses sem snapshot)
  const pagPorMes={};
  DB.lancamentos.forEach(l=>{if(l.cat==='mensalidade'&&l.valor>0){(pagPorMes[l.mes]=pagPorMes[l.mes]||new Set()).add(l.desc);}});

  /* Antes de montar as barras, os meses de antes do app entram — e SÓ onde o
     Caixa não tem nada. Um mês com lançamento ignora o valor da planilha. */
  const comCaixa=new Set(Object.keys(fatPorMes).concat(Object.keys(despPorMes)));
  const H=histMes(),ehHist={};
  Object.keys(H).forEach(mk=>{
    if(comCaixa.has(mk))return;
    const h=H[mk]||{},b=Number(h.bruto)||0;
    fatPorMes[mk]=b;despPorMes[mk]=Number(h.desp)||0;ehHist[mk]=1;
    /* a separação tênis × personal só existe se você tiver informado quanto
       daquele mês foi personal; sem isso o app não chuta */
    if(h.personal!==undefined&&h.personal!==''){
      fatPersonal[mk]=Number(h.personal)||0;fatTenis[mk]=b-(Number(h.personal)||0);
    }
  });
  const lab=mk=>labelMes(mk)+(ehHist[mk]?'*':'');

  const setMeses=new Set(Object.keys(fatPorMes).concat(Object.keys(despPorMes)).concat(Object.keys(DB.snapAlunos||{})));
  setMeses.add(monthKeyNow());
  ultimosMeses(6).forEach(m=>setMeses.add(m));
  const meses=Array.from(setMeses).sort().slice(-12);

  barChart(document.getElementById('graf-fat'),
    meses.map(mk=>({label:lab(mk),value:fatPorMes[mk]||0,cls:'rec',mk})),fmt);
  const _gft=document.getElementById('graf-fat-tenis');
  if(_gft)barChart(_gft,meses.map(mk=>({label:lab(mk),value:fatTenis[mk]||0,cls:'rec',mk})),fmt);
  const _gfp=document.getElementById('graf-fat-personal');
  if(_gfp)barChart(_gfp,meses.map(mk=>({label:lab(mk),value:fatPersonal[mk]||0,cls:'meta',mk})),fmt);

  barChart(document.getElementById('graf-desp'),
    meses.map(mk=>({label:lab(mk),value:despPorMes[mk]||0,cls:'desp',mk})),fmt);

  barChart(document.getElementById('graf-lucro'),
    meses.map(mk=>{
      const lucro=(fatPorMes[mk]||0)-(despPorMes[mk]||0);
      return {label:lab(mk),value:lucro,cls:lucro<0?'neg':'rec',valCls:lucro<0?'neg':'',mk};
    }),fmt);

  barChart(document.getElementById('graf-alunos'),
    meses.map(mk=>{
      const v=(DB.snapAlunos&&DB.snapAlunos[mk]!=null)?DB.snapAlunos[mk]:(pagPorMes[mk]?pagPorMes[mk].size:0);
      return {label:labelMes(mk),value:v,cls:'meta',mk,destino:'dash'};
    }),v=>String(v));

  renderGrafRepos();

  // Chuva no ano
  const ch=chuvaAno(curYear);
  const setC=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
  setC('g-chuva-ano',curYear);
  setC('g-chuva-pct',ch.pct+'%');
  setC('g-chuva-hor',ch.perdidas);
  setC('g-chuva-dias',ch.dias);
  setC('g-chuva-vazio',ch.vazio);
  barChart(document.getElementById('graf-chuva'),
    ch.meses.map(x=>({label:MES_CURTO[x.m]+'/'+String(curYear).slice(2),value:x.n,cls:'desp',
      mk:curYear+'-'+String(x.m+1).padStart(2,'0'),destino:'agenda'})),v=>String(v)+'h');
  const pior=ch.meses.slice().sort((a,b)=>b.n-a.n)[0];
  const hintC=document.getElementById('g-chuva-hint');
  if(hintC)hintC.innerHTML=ch.totChuva
    ? '☔ Em '+curYear+', <b>'+ch.perdidas+' horário(s) com aula</b> caíram por chuva, em <b>'+ch.dias+'</b> de <b>'+ch.diasQuadra+'</b> dias com tênis na quadra — <b>'+ch.pct+'%</b> dos seus dias de quadra. Mês mais chuvoso: <b>'+MESES[pior.m]+'</b> ('+pior.n+'h em '+pior.diasChuva+' dia(s)). Toque numa barra para ver a agenda daquele mês.'
      +'<br><small>'+(ch.vazio?('<b>'+ch.vazio+'</b> horário(s) foram marcados como chuva mas estavam <b>vazios</b> — esses não entram na conta. '):'')
      +(ch.semReg?('<b>'+ch.semReg+'</b> são de antes desta versão, quando o app ainda não guardava se o horário tinha aula; eles continuam contando, para não apagar seu histórico. '):'')
      +'Só entram <b>tênis, grupo e locação</b> — personal e almoço não são afetados. E o número é de <b>horários</b>, não de alunos.</small>'
    : '☔ Nenhum horário marcado como chuva em '+curYear+' ainda. Cada vez que você usa <b>"Marcar chuva / cancelar este horário"</b> na Agenda, ele entra nesta conta.';

  // Comparativo anual
  const fatPorAno={};
  Object.keys(fatPorMes).forEach(mk=>{const y=mk.slice(0,4);fatPorAno[y]=(fatPorAno[y]||0)+fatPorMes[mk];});
  const anos=Object.keys(fatPorAno).sort();
  barChart(document.getElementById('graf-ano'),
    anos.map(y=>({label:y,value:fatPorAno[y],cls:'rec'})),fmt);

  // Cards resumo (ano atual)
  const anoAtual=String(new Date().getFullYear());
  const fatAno=fatPorAno[anoAtual]||0;
  const mesesComFat=Object.keys(fatPorMes).filter(mk=>mk.slice(0,4)===anoAtual).length||1;
  document.getElementById('g-ano-lbl').textContent=anoAtual;
  document.getElementById('g-ano-fat').textContent=fmt(fatAno);
  document.getElementById('g-alunos-hoje').textContent=contagemAlunos().ativos;
  document.getElementById('g-media-mes').textContent=fmt(Math.round(fatAno/mesesComFat));
  renderHistLista();
  const nHist=Object.keys(ehHist).length;
  const dicaH=document.getElementById('g-hist-hint');
  if(dicaH)dicaH.innerHTML=nHist
    ? '* '+nHist+' mês(es) marcados com asterisco vêm da sua planilha antiga, não do Caixa do app.'
    : '';
  renderOcupacao();
}
function renderOcupacao(){
  const el=document.getElementById('graf-ocup');if(!el)return;
  const DIAS=28,hoje=new Date(),cont={};
  HORAS.forEach(h=>cont[h]=0);
  let houve=false;
  for(let i=0;i<DIAS;i++){
    const d=new Date(hoje.getFullYear(),hoje.getMonth(),hoje.getDate()-i,12);
    HORAS.forEach(h=>{
      const evs=entriesFor(d,h).filter(e=>e.origem!=='compromisso'&&['aula','grupo','personal','locacao','torneio'].indexOf(e.tipo)>=0);
      if(evs.length){cont[h]++;houve=true;}
    });
  }
  if(!houve){el.innerHTML='<div class="empty">Ainda sem histórico suficiente. Conforme você usar a agenda, a ocupação por horário aparece aqui.</div>';return;}
  barChart(el,HORAS.filter(h=>!ehMeiaHora(h)||cont[h]>0).map(h=>({label:h,value:cont[h],cls:'rec'})),n=>n+'x');
}
function saveMeta(v){DB.meta=Number(v)||0;persist();renderAll();toast('Meta atualizada');}
function saveAviso(v){DB.aviso=v.trim();persist();toast('Aviso publicado no app do aluno');}
function saveTermo(v){v=(v||'').trim();if(DB.termo!==v){DB.termo=v;DB.termoVer=Date.now();}persist();toast(v?'Termo publicado — alunos aceitam no próximo acesso':'Termo removido');}
function normalizaPix(chave,tipo){
  chave=String(chave||'').trim();
  if(!chave)return '';
  if(chave.indexOf('@')>=0)return chave.toLowerCase();          // e-mail (auto)
  if(/[a-zA-Z]/.test(chave))return chave.replace(/\s+/g,'');    // chave aleatória (tem letras) — usa como está
  const d=chave.replace(/\D/g,'');
  if(tipo==='cpf'||tipo==='cnpj')return d;                       // CPF/CNPJ: só dígitos
  if(d.length===14)return d;                                     // CNPJ (14 dígitos) — nunca leva "+"
  if(d.length===11&&tipo==='cpf')return d;                       // CPF explícito
  if(d.length>=10&&d.length<=13)return '+'+(d.length<=11?('55'+d):d); // telefone
  return d;                                                      // fallback: só dígitos
}
function savePag(){
  DB.pixTipo=(document.getElementById('pixtipo-input')||{}).value||'celular';
  DB.pix=normalizaPix(document.getElementById('pix-input').value,DB.pixTipo);
  {const pv=document.getElementById('pix-preview');if(pv)pv.innerHTML=DB.pix?('✅ Chave usada no Pix: <b>'+DB.pix+'</b>'):'';}
  if(document.getElementById('pixnome-input'))DB.pixNome=document.getElementById('pixnome-input').value.trim();
  if(document.getElementById('pixcidade-input'))DB.pixCidade=document.getElementById('pixcidade-input').value.trim();
  DB.cardLink=document.getElementById('card-input').value.trim();
  const num=(id,def)=>{const v=Number(document.getElementById(id).value);return v>0?v:def;};
  DB.precos={
    avulsaPart:num('pr-avpart',170),
    avulsaGrupo:num('pr-avgrupo',95),
    locacao:num('pr-loc',70),
    personal:num('pr-personal',130),
    planilha:num('pr-planilha',0),
    kids:num('pr-kids',0)
  };
  DB.grupoPreco={dupla:num('pr-gdupla',85),trio:num('pr-gtrio',80),quarteto:num('pr-gquarteto',75)};
  persist();toast('Formas de pagamento e valores atualizados');
}
/* Reinstala a grade-padrão da planilha, preservando alunos, lançamentos e agendamentos */
function instalarGrade(){
  if(!confirm('Isto vai REPOR a grade fixa com a semana-padrão (só os horários, sem nomes de alunos).\n\n✅ Preserva: alunos, lançamentos, agendamentos de alunos e marcações pontuais.\n♻️ Substitui: apenas a grade fixa semanal (os horários recorrentes).\n\nDeseja continuar?'))return;
  const nova=seedAgenda();
  // mantém marcações fixas vinculadas a alunos reais (ex.: agendamentos confirmados)
  const linkados=(DB.agenda&&DB.agenda.fixos?DB.agenda.fixos.filter(f=>f.alunoId):[]);
  nova.fixos=nova.fixos.concat(linkados);
  nova.eventos=(DB.agenda&&DB.agenda.eventos)?DB.agenda.eventos:[];
  nova.excecoes=(DB.agenda&&DB.agenda.excecoes)?DB.agenda.excecoes:[];
  DB.agenda=nova;
  persist();renderAll();toast('✓ Grade da planilha instalada');
}
/* Exporta a semana atual da agenda para um arquivo que abre no Excel/Planilhas */
function exportAgendaExcel(){
  const base=new Date(agDate);
  const mon=new Date(base);mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
  const days=[...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(d.getDate()+i);return d;});
  const sep=';';
  let csv='HORARIOS'+sep+days.map(d=>DIAS[d.getDay()]+' '+String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')).join(sep)+'\n';
  horasVisiveis(days).forEach(h=>{
    const linha=[h];
    days.forEach(d=>{
      const evs=entriesFor(d,h).map(e=>e.titulo);
      linha.push(evs.join(' / ').replace(/;/g,','));
    });
    csv+=linha.join(sep)+'\n';
  });
  const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='agenda-jvtenis-'+dKey(days[0])+'.csv';
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  toast('Agenda da semana exportada para Excel');
}

/* ================= BACKUP ================= */
function exportBackup(){
  const blob=new Blob([JSON.stringify(DB,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='jvtenis-backup-'+dKey(new Date())+'.json';
  a.click();
  // Baixar uma cópia não edita o banco: guardar só o lembrete neste aparelho.
  guardarMetaProtecao({backupLocal:Date.now()});
  toast('Backup exportado');
}
/* Mostra o retrato do que sairia, antes de qualquer coisa acontecer. */
function mostrarPreviaArquivo(){
  const box=document.getElementById('arq-box');if(!box)return;
  soEsteFerr('arq-box');
  const p=previaArquivo();
  const anos=Object.keys(p.porAno).sort();
  if(!p.linhas){
    box.innerHTML='<div class="cons good"><h4><span>✅</span>Nada a arquivar</h4><p>Não há nada com mais de '
      +MESES_JANELA+' meses. O app já está no tamanho enxuto.</p></div>';
    return;
  }
  const br=d=>d?String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear():'—';
  box.innerHTML='<div class="cons warn"><h4><span>📦</span>'+p.linhas+' linha(s) · '+Math.round(p.bytes/1024)+' KB</h4>'
    +'<p>Mais antiga: '+br(p.maisAntiga)+' · anos: '+anos.join(', ')+'<br>'
    +'extrato '+p.partes.movs+' · presenças '+p.partes.presencas+' · lançamentos '+p.partes.lancamentos
    +'<br><button class="btn btn-ghost" style="margin-top:8px;padding:7px 12px;font-size:12px" onclick="arquivarAntigos()">Arquivar agora</button></p></div>'
    +((DB.anosArquivados||[]).length?('<div class="cons info"><h4><span>📂</span>Já no arquivo</h4><p>'
      +DB.anosArquivados.map(a=>'<button class="btn btn-ghost" style="padding:6px 11px;font-size:12px;margin:3px 4px 0 0" onclick="carregarAnoArquivado(\''+a+'\')">Carregar '+a+'</button>').join('')
      +'</p></div>'):'');
}
/* ===== Extrato de um aluno =====
   A resposta para "por que esse aluno está com 3 e não com 5". */
/* Resumido (19/10, pedido do João): o extrato cru ficava longo e confuso
   com marcar/desmarcar, chuva que devolvia e correções. O resumo junta o que
   é a mesma coisa e fala a língua da academia:
   - ✓ marcado e tirado (mesma chave) soma zero e some; o que ficou vira uma
     linha só ("Aula realizada −1", "Locação −1h"), com a data da AULA;
   - chuva e aula cancelada com antecedência aparecem como "sem desconto";
   - correções manuais do mesmo dia e do mesmo saldo viram um "Ajuste manual".
   Nada muda nos dados: o detalhado continua a um toque, igual ao de antes. */
const EXT_ROTULO={'Presença na agenda':'Aula realizada','Aula realizada':'Aula realizada','Aula em grupo na agenda':'Aula em grupo realizada',
  'Aula em grupo realizada':'Aula em grupo realizada','Reposição na agenda':'Reposição realizada','Reposição realizada':'Reposição realizada',
  'Locação na agenda':'Locação','Locação realizada':'Locação','Correção manual no cadastro':'Ajuste manual','Saldo de fora juntado ao pacote':'Saldo juntado ao pacote','Pacote trocado: saldo levado junto':'Saldo mudou junto com o pacote','Correção':'Ajuste manual',
  'Sobra do mês virou reposição':'Sobra do mês virou reposição','Virada de mês — sobra convertida':'Sobra do mês saiu dos créditos',
  'Saldo anterior zerado na renovação':'Saldo anterior zerado','Saldo inicial':'Saldo inicial','Saldo anterior (linhas antigas resumidas)':'Saldo anterior'};
function rotuloExtrato(m){
  const mt=String(m.motivo||'');
  if(EXT_ROTULO[mt])return EXT_ROTULO[mt];
  if(/^Locação paga/.test(mt))return mt.replace(/^Locação paga/,'Locação paga');
  return mt||'—';
}
function extratoResumido(a){
  const todas=movsDe(a.id).slice().sort((x,y)=>(x.ts||0)-(y.ts||0)),grupos=new Map(),linhas=[];
  const diaTs=ts=>dKey(new Date(ts));
  /* Renovação numa linha só (19/10): "Renovação do mês +8", com a sobra que
     virou reposição e as aulas já feitas que saíram dela no texto de baixo.
     As linhas irmãs (gravadas no mesmo instante) somem do resumo. */
  const IRMA=/^(Sobra do mês virou reposição|Virada de mês — sobra convertida|Saldo anterior zerado na renovação|Saldo de grupo anterior zerado na renovação)$/;
  const usadas=new Set();
  todas.filter(m=>/^Renovação do mês/.test(m.motivo||'')).forEach(r=>{
    const irmas=todas.filter(m=>m!==r&&!usadas.has(m)&&IRMA.test(m.motivo||'')&&Math.abs((m.ts||0)-(r.ts||0))<=3000
      &&(m.campo==='repos'||m.campo===r.campo));
    irmas.forEach(m=>usadas.add(m));
    const rep=irmas.filter(m=>m.campo==='repos').reduce((t,m)=>t+(Number(m.delta)||0),0);
    const zerou=irmas.filter(m=>/zerado/.test(m.motivo||'')&&Number(m.de)<0).reduce((t,m)=>t+(Number(m.delta)||0),0);
    const descontou=Number(r.de)<0&&!zerou?-Number(r.de):0;
    const obs=[rep>0?'+'+fmtCred(rep)+' que sobrou(aram) virou(aram) reposição':'',
      descontou?'−'+fmtCred(descontou)+' aula(s) já feita(s) descontada(s)':'',
      zerou?'zerou '+fmtCred(Math.abs(zerou))+' aula(s) além do pacote (cobradas à parte)':''].filter(Boolean).join(' · ');
    linhas.push({ts:r.ts,aula:null,txt:r.campo==='credGrupo'?'Renovação do mês (grupo)':'Renovação do mês',campo:r.campo,q:Number(r.delta)||0,para:r.para,obs});
    usadas.add(r);
  });
  /* Virada do mês numa linha só (05/11, pedido do João: "saiu um, saiu
     outro"). A sobra sai dos créditos e entra na reposição no mesmo instante;
     eram duas linhas soltas (−1 nos créditos e +1 na reposição). */
  todas.filter(m=>!usadas.has(m)&&m.motivo==='Sobra do mês virou reposição'&&m.campo==='repos').forEach(r=>{
    const irmas=todas.filter(m=>m!==r&&!usadas.has(m)&&/^Virada de mês — sobra convertida$/.test(m.motivo||'')&&Math.abs((m.ts||0)-(r.ts||0))<=3000);
    irmas.forEach(m=>usadas.add(m));usadas.add(r);
    const mesAnt=MESES[(new Date(r.ts).getMonth()+11)%12].toLowerCase();
    const q=Number(r.delta)||0;
    linhas.push({ts:r.ts,aula:null,txt:'Sobra de '+mesAnt+' virou reposição',campo:'repos',q,para:r.para,
      obs:(irmas.length?(q===1?'1 aula que sobrou saiu dos créditos':fmtCred(q)+' aulas que sobraram saíram dos créditos')+' · ':'')+'vale 4 meses'});
  });
  const ms=todas.filter(m=>!usadas.has(m));
  ms.forEach(m=>{
    const ref=String(m.ref||'');let k;
    if(ref&&ref!=='resumo'&&ref!=='abertura'&&ref!=='ajuste')k='r|'+ref;
    else if(/^Correção/.test(m.motivo||''))k='c|'+diaTs(m.ts)+'|'+m.campo;
    else k='m|'+m.ts+'|'+m.campo+'|'+m.motivo;
    if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(m);
  });
  grupos.forEach((l,k)=>{
    const porCampo={};l.forEach(m=>{porCampo[m.campo]=(porCampo[m.campo]||0)+(Number(m.delta)||0);});
    const ref=String(l[0].ref||''),pk=ref.split('|'),aula=pk.length===3&&/^\d{4}-\d{2}-\d{2}$/.test(pk[0])?{data:pk[0],hora:pk[1]}:null;
    const choveu=l.some(m=>/^Chuva/.test(m.motivo||''));
    Object.keys(porCampo).forEach(campo=>{
      const q=porCampo[campo];
      if(Math.abs(q)<1e-9){
        if(choveu&&aula)linhas.push({ts:l[l.length-1].ts,aula,txt:'☔ Chuva',campo,q:0,para:null,obs:'sem desconto'});
        return;                                   // marcado e desmarcado: não aconteceu
      }
      const doCampo=l.filter(m=>m.campo===campo),ult=doCampo[doCampo.length-1];
      const base=doCampo.slice().reverse().find(m=>Math.sign(Number(m.delta)||0)===Math.sign(q))||ult;
      linhas.push({ts:ult.ts,aula,txt:rotuloExtrato(base),campo,q,para:ult.para});
    });
  });
  /* Agenda: chuva e aula cancelada não mexem em saldo, mas o João quer vê-las.
     Só fixos do aluno (a avulsa cancelada sai da agenda sem deixar rastro). */
  const A=DB.agenda||{},hoje=dKey(new Date()),lim=dKey(new Date(Date.now()-120*864e5));
  const chuvas=new Set((A.eventos||[]).filter(ehEventoChuva).map(e=>e.data+'|'+e.hora));
  const meus=new Map((A.fixos||[]).filter(f=>f.alunoId===a.id).map(f=>[f.id,f]));
  (A.excecoes||[]).forEach(x=>{
    const f=meus.get(x.fixoId);if(!f||x.data>hoje||x.data<lim)return;
    const jaTem=linhas.some(r=>r.aula&&r.aula.data===x.data&&r.aula.hora===f.hora&&r.txt==='☔ Chuva');
    if(chuvas.has(x.data+'|'+f.hora)){if(!jaTem)linhas.push({ts:new Date(x.data+'T'+f.hora+':00').getTime(),aula:{data:x.data,hora:f.hora},txt:'☔ Chuva',campo:null,q:0,para:null,obs:'sem desconto'});}
    else linhas.push({ts:new Date(x.data+'T'+f.hora+':00').getTime(),aula:{data:x.data,hora:f.hora},txt:'Aula cancelada',campo:null,q:0,para:null,obs:'sem desconto'});
  });
  return linhas.sort((x,y)=>(y.ts||0)-(x.ts||0));
}
let _extId=null,_extDetalhe=false;
function abrirExtrato(id){_extId=id;_extDetalhe=false;pintarExtrato();document.getElementById('ov-extrato').classList.add('on');}
function alternarExtrato(){_extDetalhe=!_extDetalhe;pintarExtrato();}
function pintarExtrato(){
  const id=_extId,a=DB.alunos.find(x=>x.id===id);if(!a)return;
  const dt=ts=>{const d=new Date(ts);return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');};
  const cor=q=>q<0?'#FF9A8E':(q>0?'#7FDDA5':'#D8D2C7');
  const un=c=>c==='locCred'?'h':'';
  let corpo,n;
  if(_extDetalhe){
    const ms=movsDe(id).slice().sort((x,y)=>y.ts-x.ts).slice(0,60);n=ms.length;
    corpo=ms.map(m=>
      '<tr><td style="white-space:nowrap;color:var(--muted)">'+dt(m.ts)+'</td>'
      +'<td>'+esc(m.motivo)+'<small style="display:block;color:var(--muted)">'+CAMPO_LABEL[m.campo]+'</small></td>'
      +'<td style="text-align:right;font-weight:800;color:'+cor(m.delta)+'">'+(m.delta>0?'+':'')+fmtCred(m.delta)+'</td>'
      +'<td style="text-align:right;font-weight:700">'+fmtCred(m.para)+'</td></tr>').join('');
  }else{
    const ls=extratoResumido(a).slice(0,60);n=ls.length;
    /* Separado por mês e com o nome do saldo ao lado do "Ficou" (05/11, pedido
       do João: extrato extenso e confuso). Antes o "Ficou" pulava de créditos
       para reposições de uma linha para outra sem dizer qual era qual. */
    const mesDe=r=>r.aula?r.aula.data.slice(0,7):mesDoTs(r.ts);
    let mesAtual='';
    corpo=ls.map(r=>{
      const quando=r.aula?(r.aula.data.split('-').reverse().slice(0,2).join('/')):dt(r.ts);
      const sub=[r.aula?r.aula.hora:'',r.obs||''].filter(Boolean).join(' · ');
      const mk=mesDe(r);let cab='';
      if(mk!==mesAtual){mesAtual=mk;const pm=mk.split('-');
        cab='<tr><td colspan="4" style="padding-top:12px;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)">'+MESES[Number(pm[1])-1]+' de '+pm[0]+'</td></tr>';}
      return cab+'<tr><td style="white-space:nowrap;color:var(--muted)">'+quando+'</td>'
        +'<td>'+esc(r.txt)+(sub?'<small style="display:block;color:var(--muted)">'+esc(sub)+'</small>':'')+'</td>'
        +'<td style="text-align:right;font-weight:800;color:'+cor(r.q)+'">'+(r.q?(r.q>0?'+':'')+fmtCred(r.q)+un(r.campo):'0')+'</td>'
        +'<td style="text-align:right;font-weight:700;white-space:nowrap">'+(r.para===null?'—':fmtCred(r.para)+un(r.campo)
          +'<small style="display:block;font-weight:500;color:var(--muted)">'+(r.campo?CAMPO_LABEL[r.campo]:'')+'</small>')+'</td></tr>';
    }).join('');
  }
  const saldos=['creditos','credGrupo','repos','locCred'].map(c=>{
    const bate=(Number(a[c])||0)===saldoPeloExtrato(a,c);
    return '<span class="chip" style="'+(bate?'':'background:#F6D7D2;color:#8E2C1E;font-weight:800')+'">'
      +CAMPO_LABEL[c]+': '+fmtCred(Number(a[c])||0)+(bate?' ✓':' ⚠ extrato diz '+fmtCred(saldoPeloExtrato(a,c)))+'</span>';
  }).join('');
  document.getElementById('ext-nome').textContent=a.nome;
  document.getElementById('ext-saldos').innerHTML=saldos;
  const dica=document.getElementById('ext-dica');
  if(dica)dica.textContent=_extDetalhe?'Detalhado: cada lançamento como foi gravado, inclusive o que foi desfeito.'
    :'Resumido: o que aconteceu de verdade. Marcação desfeita não aparece; chuva e aula cancelada não descontam.';
  const bt=document.getElementById('ext-modo');if(bt)bt.textContent=_extDetalhe?'Ver resumido':'Ver detalhado';
  document.getElementById('ext-corpo').innerHTML=n
    ? '<table class="tbl-ext"><tr><th>Dia</th><th>O que foi</th><th style="text-align:right">Mudou</th><th style="text-align:right">Ficou</th></tr>'+corpo+'</table>'
    : '<div class="empty">Sem movimentações ainda.</div>';
}
/* ===== Histórico de aulas (comprovante exportável) =====
   Lista as aulas do aluno com data e hora, separando normais de reposições e
   grupo, e mostra o saldo do pacote — para não se perder no número de aulas. */
let haId=null;
const HA_TIPO={aula:{l:'Aula',c:'#3B6FB5'},reposicao:{l:'Reposição',c:'#C9A227'},grupo:{l:'Grupo',c:'#6A4FA3'},locacao:{l:'Locação',c:'#2E8B45'},torneio:{l:'Torneio',c:'#B8912B'}};
function openHistAulas(id){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  haId=id;
  const ps=presencasDe(id);
  const meses=Array.from(new Set(ps.map(p=>String(p.data||'').slice(0,7)).filter(Boolean))).sort().reverse();
  const sel=document.getElementById('ha-mes');
  sel.innerHTML='<option value="tudo">Histórico completo</option>'+meses.map(mk=>{const p=mk.split('-');return '<option value="'+mk+'">'+MESES[Number(p[1])-1]+' '+p[0]+'</option>';}).join('');
  sel.value=meses[0]||'tudo';
  renderHistAulas();
  document.getElementById('ov-histaulas').classList.add('on');
}
function renderHistAulas(){
  const a=DB.alunos.find(x=>x.id===haId);if(!a)return;
  const filtro=document.getElementById('ha-mes').value;
  let ps=presencasDe(a.id);
  if(filtro&&filtro!=='tudo')ps=ps.filter(p=>String(p.data||'').startsWith(filtro));
  ps=ps.slice().sort((x,y)=>String(y.data).localeCompare(String(x.data))||String(y.hora||'').localeCompare(String(x.hora||'')));
  const cont={aula:0,reposicao:0,grupo:0,locacao:0,torneio:0};
  ps.forEach(p=>{const t=p.tipo||p.modo||'aula';cont[t]=(cont[t]||0)+1;});
  const dow=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  const linhas=ps.map(p=>{
    const t=p.tipo||p.modo||'aula';const T=HA_TIPO[t]||HA_TIPO.aula;
    const pr=String(p.data||'').split('-');const dt=new Date(pr[0],(pr[1]||1)-1,pr[2]||1);
    const dataBr=String(pr[2]||'').padStart(2,'0')+'/'+String(pr[1]||'').padStart(2,'0')+'/'+(pr[0]||'');
    return '<tr><td style="border-top:1px solid #eee5d3;padding:6px;white-space:nowrap">'+dataBr+'<small style="display:block;color:#6B6458">'+dow[dt.getDay()]+'</small></td>'
      +'<td style="border-top:1px solid #eee5d3;padding:6px;white-space:nowrap;font-weight:700">'+((p.hora&&p.hora!=='—')?p.hora:'—')+'</td>'
      +'<td style="border-top:1px solid #eee5d3;padding:6px"><span style="display:inline-block;padding:2px 8px;border-radius:8px;font-size:11px;font-weight:800;color:#fff;background:'+T.c+'">'+T.l+'</span></td></tr>';
  }).join('');
  const plano=Number(a.plano)||0,planoG=Number(a.planoGrupo)||0;
  const periodoTxt=(filtro==='tudo')?'Histórico completo':(function(){const p=filtro.split('-');return MESES[Number(p[1])-1]+' '+p[0];})();
  const chip=(lbl,val,cor)=>'<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 10px;border-radius:9px;background:#fff;border:1px solid #eadfc6;font-size:12px;font-weight:700">'+lbl+': <b style="color:'+cor+'">'+fmtCred(val)+'</b></span>';
  const K=coresImg();
  let h='<div style="font-family:\'DM Sans\',sans-serif;background:#FBF8F2;padding:16px;border-radius:12px;color:#2A2016">';
  h+='<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid '+K.linha+';padding-bottom:8px;margin-bottom:10px"><div><div style="font-weight:800;font-size:15px">Academia João Victor Tênis</div><div style="font-size:11px;color:#6B6458">Comprovante de aulas · '+periodoTxt+'</div></div><div style="width:40px;height:40px;border-radius:50%;background:'+K.emb+';color:'+K.embTxt+';display:flex;align-items:center;justify-content:center;font-weight:800;flex-shrink:0">JV</div></div>';
  h+='<div style="font-size:15px;font-weight:800">'+esc(a.nome)+'</div>';
  h+='<div style="font-size:11px;color:#6B6458;margin-bottom:8px">'+esc(a.tipo||'')+(plano?' · pacote de '+plano+' aula(s)/mês'+(planoG?' + '+planoG+' em grupo':''):'')+'</div>';
  h+='<div style="margin-bottom:8px">'+chip('Créditos hoje',saldo(a,'creditos'),K.pos)+chip('Reposições',saldo(a,'repos'),K.repo)+((planoG||Number(saldo(a,'credGrupo')))?chip('Grupo',saldo(a,'credGrupo'),'#6A4FA3'):'')+'</div>';
  h+='<div style="background:'+K.caixa+';border:1px solid '+K.caixaBorda+';border-radius:9px;padding:8px 11px;font-size:12.5px;margin-bottom:10px">No período: <b>'+(cont.aula||0)+'</b> aula(s) normal(is)'+(cont.reposicao?' · <b>'+cont.reposicao+'</b> reposição(ões)':'')+(cont.grupo?' · <b>'+cont.grupo+'</b> em grupo':'')+(cont.locacao?' · <b>'+cont.locacao+'</b> locação':'')+'.</div>';
  h+=ps.length?('<table style="width:100%;border-collapse:collapse;font-size:12.5px"><tr style="text-align:left;color:#6B6458;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em"><th style="padding:4px 6px">Data</th><th style="padding:4px 6px">Hora</th><th style="padding:4px 6px">Tipo</th></tr>'+linhas+'</table>'):'<div style="color:#6B6458;padding:10px 0">Nenhuma aula registrada neste período.</div>';
  h+='<div style="margin-top:10px;font-size:10.5px;color:#6B6458">Emitido em '+new Date().toLocaleDateString('pt-BR')+' · Prof. João Victor 🎾</div>';
  h+='</div>';
  document.getElementById('ha-export').innerHTML=h;
  renderHistDups();renderHistFora();
}
/* Aulas repetidas que ficaram guardadas de antes. Elas não entram mais na lista
   nem no comprovante, mas o crédito delas já foi descontado duas vezes — e isso
   só o professor pode desfazer. Fica aqui embaixo, fora do comprovante, com o
   dia e a hora da aula que ficou valendo, e só sai daqui se ele mandar. */
function renderHistDups(){
  const box=document.getElementById('ha-dups');if(!box)return;
  const a=DB.alunos.find(x=>x.id===haId);
  const dups=a?dupsManuaisDe(a.id):[];
  if(!dups.length){box.innerHTML='';return;}
  const todas=DB.presencas||[];
  box.innerHTML='<div class="ha-caixa" style="margin-top:10px;border:1px solid #E5C0BA;background:#FCF3F1;color:#2A2016;border-radius:11px;padding:10px 12px">'
    +'<div style="font-weight:800;font-size:13px;margin-bottom:4px">🔁 '+dups.length+' aula repetida'+(dups.length>1?'s':'')+' fora da lista</div>'
    +'<p class="hint" style="margin:0 0 8px;color:#5A4F40">Lançamento do cartão no mesmo dia de uma aula que já estava marcada na agenda. Já não conta no histórico, no cartão nem no fechamento — mas o crédito saiu duas vezes. Se você já acertou o número na mão no cadastro, use <b>só apagar</b>.</p>'
    +dups.map(p=>{
      const ag=todas.filter(q=>q.alunoId===p.alunoId&&q.data===p.data&&!q.manual&&!ehMarca(q)).map(q=>q.hora).join(' e ');
      const dev=estornoPorRef(a,p.k,p);
      const txtDev=txtSaldos(dev);
      return '<div style="padding:7px 0;border-top:1px solid #f0dcd7">'
        +'<div style="font-size:12.5px;margin-bottom:5px"><b>'+fmtDataCurta(p.data)+'</b> — vale a da agenda ('+esc(ag||'sem hora')+') · descontou '+esc(txtDev||'nada')+'</div>'
        +'<div style="display:flex;gap:6px;flex-wrap:wrap">'
        +(txtDev?('<button class="btn btn-clay" style="padding:5px 10px;font-size:12px" onclick="apagarDupAula(\''+p.k+'\',1)">apagar e devolver '+esc(txtDev)+'</button>'):'')
        +'<button class="btn btn-ghost" style="padding:5px 10px;font-size:12px;color:#2A2016;background:#fff;border-color:#D9C7B8" onclick="apagarDupAula(\''+p.k+'\',0)">só apagar (não mexe no saldo)</button>'
        +'</div></div>';
    }).join('')+'</div>';
}
/* ✓ fora da agenda, no Histórico de aulas (05/11): ver marcasForaDaAgenda().
   Fica fora do comprovante e só muda se você mandar. Antes de mudar, uma
   versão é guardada e a ação entra no Histórico de mudanças (dá para desfazer). */
function renderHistFora(){
  const box=document.getElementById('ha-fora');if(!box)return;
  const a=DB.alunos.find(x=>x.id===haId);
  const fora=a?marcasForaDaAgenda(a):[];
  if(!fora.length){box.innerHTML='';return;}
  box.innerHTML='<div class="ha-caixa" style="margin-top:10px;border:1px solid #E5C0BA;background:#FCF3F1;color:#2A2016;border-radius:11px;padding:10px 12px">'
    +'<div style="font-weight:800;font-size:13px;margin-bottom:4px">📌 '+fora.length+' marcação'+(fora.length>1?'ões':'')+' fora do horário da agenda</div>'
    +'<p class="hint" style="margin:0 0 8px;color:#5A4F40">O ✓ ficou num horário em que a aula dele não está mais (a aula foi arrastada, cancelada ou apagada). O crédito saiu por ela. Escolha o que fazer com cada uma.</p>'
    +fora.map((x,i)=>{
      const dev=estornoPorRef(a,x.p.k,x.p),txtDev=txtSaldos(dev);
      const marca=ehFalta(x.p)?'falta':ehAvisou(x.p)?'aviso':'✓';
      const onde=x.comMarca.length?'a aula desse dia está às '+x.comMarca.join(' e ')+' e já tem ✓ — descontou duas vezes'
        :x.outras.length?'a aula desse dia está às '+x.outras.join(' e ')+', sem ✓':'não há aula dele nesse dia (cancelada ou apagada)';
      const bt=(cls,acao,txt)=>'<button class="btn '+cls+'" style="padding:5px 10px;font-size:12px'+(cls==='btn-ghost'?';color:#2A2016;background:#fff;border-color:#D9C7B8':'')+'" onclick="acertarFora('+i+',\''+acao+'\')">'+esc(txt)+'</button>';
      return '<div style="padding:7px 0;border-top:1px solid #f0dcd7">'
        +'<div style="font-size:12.5px;margin-bottom:5px"><b>'+fmtDataCurta(x.data)+' às '+x.hora+'</b> ('+marca+(txtDev?', descontou '+esc(txtDev):'')+') — '+esc(onde)+'</div>'
        +'<div style="display:flex;gap:6px;flex-wrap:wrap">'
        +(x.semMarca.length===1&&!x.comMarca.length?bt('btn-clay','levar','levar para '+x.semMarca[0]+' (não mexe no saldo)'):'')
        +(txtDev?bt(x.comMarca.length?'btn-clay':'btn-ghost','devolver','apagar e devolver '+txtDev):'')
        +bt('btn-ghost','apagar','só apagar (não mexe no saldo)')
        +'</div></div>';
    }).join('')+'</div>';
}
function acertarFora(i,acao){
  const a=DB.alunos.find(x=>x.id===haId);if(!a)return;
  const x=marcasForaDaAgenda(a)[i];if(!x){renderHistFora();return;}
  const quando=fmtDataCurta(x.data)+' às '+x.hora;
  const dev=estornoPorRef(a,x.p.k,x.p),txtDev=txtSaldos(dev);
  const pergunta=acao==='levar'?'Levar a marcação de '+quando+' para '+x.semMarca[0]+'?\n\nO saldo NÃO muda: o desconto que já saiu passa a valer para a aula das '+x.semMarca[0]+'.'
    :acao==='devolver'?'Apagar a marcação de '+quando+' de '+a.nome+' e devolver '+txtDev+'?'
    :'Apagar a marcação de '+quando+' de '+a.nome+'?\n\nO saldo NÃO muda — só a marcação sai.';
  if(!confirm(pergunta+'\n\nUma versão é guardada antes, e dá para desfazer em Menu → Histórico de mudanças.'))return;
  try{guardarVersoes(JSON.stringify(DB));}catch(e){}
  if(acao==='levar')levarMarcas(a.id,{data:x.data,hora:x.hora},{data:x.data,hora:x.semMarca[0]});
  else if(acao==='devolver')devolverMarcas(a,[x.p],'Marcação fora da agenda — devolvido');
  else{const j=DB.presencas.indexOf(x.p);if(j>=0){marcarRemovida('presencas',x.p);DB.presencas.splice(j,1);}}
  logAct('Acertar marcação fora da agenda ('+acao+'): '+a.nome);
  persist();renderAll();renderHistAulas();
  toast(acao==='levar'?'📌 Marcação levada para '+x.semMarca[0]:acao==='devolver'?'📌 Marcação apagada · devolvido '+txtDev:'📌 Marcação apagada · saldo intacto');
}
function apagarDupAula(k,devolver){
  const a=DB.alunos.find(x=>x.id===haId);if(!a)return;
  const i=(DB.presencas||[]).findIndex(p=>p.k===k);
  if(i<0){renderHistDups();return;}
  const reg=DB.presencas[i];
  const dev=devolver?estornoPorRef(a,k,reg):{};
  const volta=txtSaldos(dev);
  if(!confirm('Apagar a aula repetida de '+fmtDataCurta(reg.data)+' de '+a.nome+'?\n\n'
    +(volta?('Devolve '+volta+'.'):'O saldo NÃO muda — só a linha repetida sai.')))return;
  marcarRemovida('presencas',reg);
  DB.presencas.splice(i,1);
  Object.keys(dev).forEach(cp=>mover(a,cp,dev[cp],'Aula repetida removida',k));
  logAct('Apagar aula repetida: '+a.nome);
  persist();renderAll();renderHistAulas();
  toast('🧹 Aula repetida apagada · '+a.nome+(volta?(' → devolvido '+volta):' · saldo intacto'));
}
async function _histCanvas(){
  const el=document.getElementById('ha-export');
  const oMax=el.style.maxHeight,oOv=el.style.overflow;
  el.style.maxHeight='none';el.style.overflow='visible';
  try{return await html2canvas(el,{backgroundColor:'#FBF8F2',scale:2});}
  finally{el.style.maxHeight=oMax;el.style.overflow=oOv;}
}
async function exportarHistImg(){
  toast('Preparando imagem…');
  try{await garantirExportLibs();}catch(e){toast('Sem internet para gerar a imagem agora');return;}
  if(typeof html2canvas==='undefined'){toast('Recurso indisponível agora');return;}
  const a=DB.alunos.find(x=>x.id===haId);
  try{
    const canvas=await _histCanvas();
    canvas.toBlob(async(blob)=>{
      if(!blob){toast('Não consegui gerar a imagem');return;}
      const nome=(a?a.nome.split(' ')[0]:'aluno').toLowerCase();
      const file=new File([blob],'aulas-'+nome+'.png',{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Aulas · JV Tênis'});return;}catch(e){}}
      const url=URL.createObjectURL(blob);const l=document.createElement('a');l.href=url;l.download='aulas-'+nome+'.png';document.body.appendChild(l);l.click();document.body.removeChild(l);URL.revokeObjectURL(url);
      toast('🖼️ Imagem salva!');
    },'image/png');
  }catch(e){toast('Erro ao gerar imagem');}
}
async function exportarHistPDF(){
  toast('Preparando PDF…');
  try{await garantirExportLibs();}catch(e){toast('Sem internet para gerar o PDF agora');return;}
  if(typeof html2canvas==='undefined'||!window.jspdf){toast('Recurso indisponível agora');return;}
  const a=DB.alunos.find(x=>x.id===haId);
  try{
    const canvas=await _histCanvas();
    const img=canvas.toDataURL('image/png');
    const {jsPDF}=window.jspdf;const pdf=new jsPDF('p','mm','a4');
    const margin=10,pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight();
    const iw=pw-margin*2,fullH=canvas.height*iw/canvas.width,pageH=ph-margin*2;
    if(fullH<=pageH){pdf.addImage(img,'PNG',margin,margin,iw,fullH);}
    else{                       // fatia em várias páginas para a lista não encolher
      const sliceCanvasH=Math.floor(pageH*canvas.width/iw);
      const c2=document.createElement('canvas');c2.width=canvas.width;const ctx=c2.getContext('2d');
      let sy=0,first=true;
      while(sy<canvas.height){
        const hh=Math.min(sliceCanvasH,canvas.height-sy);
        c2.height=hh;ctx.clearRect(0,0,c2.width,hh);ctx.drawImage(canvas,0,sy,canvas.width,hh,0,0,canvas.width,hh);
        if(!first)pdf.addPage();
        pdf.addImage(c2.toDataURL('image/png'),'PNG',margin,margin,iw,hh*iw/canvas.width);
        sy+=hh;first=false;
      }
    }
    pdf.save('aulas-'+(a?a.nome.split(' ')[0].toLowerCase():'aluno')+'.pdf');
    toast('📄 PDF salvo!');
  }catch(e){toast('Erro ao gerar PDF');}
}
/* ===== Este endereço está atualizado? =====
   O app vive em dois endereços publicados em momentos diferentes, e os dois
   gravam no MESMO banco. Uma cópia velha pode carregar um defeito já corrigido
   — foi assim que a perda de dados aconteceu — e o estrago aparece nos dois
   endereços. A nuvem guarda o carimbo da cópia mais nova que já abriu; quem
   abrir mais velho fica sabendo, com o endereço certo escrito na tela.

   AVISA, NÃO BLOQUEIA. Impedir a cópia velha de gravar protegeria mais, mas
   criaria justamente o que não pode acontecer: abrir o app e não conseguir
   salvar. */
const ENDERECO_ATUAL='https://cursoecapacitacao.netlify.app/demo/';
function dataBonita(v){
  const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m?(m[3]+'/'+m[2]):String(v||'?');
}
/* Comparar carimbo como TEXTO mente a partir do décimo lançamento do dia:
   '2026-09-01-10' < '2026-09-01-9' é verdadeiro para o JavaScript, porque ele
   compara caractere a caractere e '1' vem antes de '9'. Por isso a data e a
   sequência viram números antes da comparação. */
function versaoPartes(v){
  const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})(?:-(\d+))?$/);
  return m?[Number(m[1]),Number(m[2]),Number(m[3]),Number(m[4]||0)]:null;
}
function versaoCmp(a,b){
  const x=versaoPartes(a),y=versaoPartes(b);
  if(!x||!y)return String(a||'')<String(b||'')?-1:(String(a||'')>String(b||'')?1:0);
  for(let i=0;i<4;i++){if(x[i]!==y[i])return x[i]<y[i]?-1:1;}
  return 0;
}
async function conferirVersao(){
  if(!hasCloud())return;
  try{
    const MARCA={_prazo:1};
    const snap=await comPrazo(window.fbDB.ref('jvtenis/versao_app').get(),PRAZO_NUVEM,MARCA);
    if(snap===MARCA)return;                 // nuvem muda: não é motivo de alarme
    const naNuvem=snap.exists()?String(snap.val()||''):'';
    if(!naNuvem||versaoCmp(VERSAO,naNuvem)>0){
      // esta é a mais nova que já abriu: registra para as outras se compararem
      try{await window.fbDB.ref('jvtenis/versao_app').set(VERSAO);}catch(e){}
      return;
    }
    if(versaoCmp(VERSAO,naNuvem)<0)mostrarBarraVersao(naNuvem);
  }catch(e){/* nunca atrapalhar a abertura por causa de um aviso */}
}
/* ===== Dois endereços, duas cópias =====
   O app vive em dois lugares (GitHub Pages e Netlify) de propósito: se um cair,
   o outro serve. Mas o celular guarda uma cópia SEPARADA para cada endereço.
   Alternar entre eles é o jeito mais fácil de trazer de volta um banco velho —
   e a pessoa não tem como adivinhar isso olhando a tela. Então a tela diz. */
function conferirEndereco(){return; /* DEMO */
  const bar=document.getElementById('barra-versao');
  if(!bar||bar.style.display==='block')return;     // o aviso de versão é mais urgente
  let aqui='';try{aqui=location.href||'';}catch(e){return;}
  if(!aqui||aqui.indexOf('http')!==0)return;       // aberto de arquivo: não é o caso
  if(aqui.indexOf(ENDERECO_ATUAL)===0)return;      // está no endereço de sempre
  const t=document.getElementById('bv-texto'), l=document.getElementById('bv-link');
  if(t)t.textContent=' Você abriu pelo endereço reserva. Cada endereço guarda uma '
    +'cópia própria neste celular, e alternar entre eles pode trazer dados antigos '
    +'de volta. Use sempre este: ';
  if(l){l.textContent=ENDERECO_ATUAL;l.href=ENDERECO_ATUAL;}
  bar.style.display='block';
}
/* Abrir o app sem dado nenhum e sem conseguir falar com a nuvem e o pior
   estado possivel: qualquer toque a partir dali vira "dado novo" e sobe por
   cima do que existe de verdade. Melhor nao abrir. */
function telaSemNuvem(){
  if(document.getElementById('ov-semnuvem'))return;
  var d=document.createElement('div');
  d.id='ov-semnuvem';
  d.style.cssText='position:fixed;inset:0;z-index:99998;background:#1A2E14;color:#FAF7F2;display:flex;'
    +'align-items:center;justify-content:center;text-align:center;padding:28px;'
    +'font:15px/1.55 system-ui,-apple-system,sans-serif';
  d.innerHTML='<div style="max-width:330px"><div style="font-size:38px;margin-bottom:10px">&#9729;&#65039;</div>'
    +'<b style="font-size:17px">Nao consegui falar com a nuvem</b>'
    +'<p style="margin:9px 0 0;opacity:.88;font-size:13.5px">Este aparelho esta sem os seus dados e a nuvem nao '
    +'respondeu. <b>Nao vou abrir com a agenda em branco</b>: se voce mexesse em algo agora, isso subiria por '
    +'cima dos seus dados de verdade.</p>'
    +'<button style="margin-top:18px;padding:12px 20px;border-radius:11px;border:0;background:#C9472B;'
    +'color:#fff;font-weight:700;font-size:15px" onclick="location.reload()">Tentar de novo</button>'
    +'<p style="margin:14px 0 0;opacity:.72;font-size:12px">Confira a internet e tente de novo. Seus dados '
    +'continuam guardados na nuvem — o que faltou foi chegar ate eles.</p></div>';
  document.body.appendChild(d);
}
function mostrarBarraVersao(naNuvem){return; /* DEMO */
  const bar=document.getElementById('barra-versao');
  if(!bar)return;
  const t=document.getElementById('bv-texto'), l=document.getElementById('bv-link');
  const mesmaData=dataBonita(VERSAO)===dataBonita(naNuvem);
  const eu=mesmaData?VERSAO:dataBonita(VERSAO), la=mesmaData?naNuvem:dataBonita(naNuvem);
  if(t)t.textContent=' Esta cópia é a '+eu+' e já existe a '+la
                    +'. Seus dados estão salvos — mas abra o endereço atual: ';
  if(l){l.textContent=ENDERECO_ATUAL;l.href=ENDERECO_ATUAL;}
  bar.style.display='block';
}

/* ===== Conta: entrar e sair =====
   Falhar aqui não pode custar nada: o app inteiro segue funcionando deslogado
   enquanto as regras do banco estiverem abertas. */
/* ===== Cores do app (Saibro / Verde clássico) =====
   Só troca o arquivo de estilo (estilo-saibro.css é gerado de estilo.css por
   ferramentas/tema-saibro.py). Preferência do aparelho, não vai para a nuvem. */
function temaAtual(){try{return localStorage.getItem('jv-tema')==='classico'?'classico':'saibro';}catch(e){return 'saibro';}}
/* Cores das imagens e comprovantes que vão para o aluno: Saibro com bolinha no
   tema Saibro (pedido do João, 28/10); no Verde clássico, as de antes. */
function coresImg(){
  return temaAtual()==='classico'
    ?{linha:'#C9A227',emb:'#1F3D2B',embTxt:'#EFE7D0',pos:'#2E7D52',repo:'#8A6A12',caixa:'#F1F6EE',caixaBorda:'#d8e6d2'}
    :{linha:'#C2582E',emb:'#101E18',embTxt:'#E0824F',pos:'#4E5E12',repo:'#B54E29',caixa:'#F6F1E8',caixaBorda:'#E3D8C6'};
}
function marcarTema(){
  const t=temaAtual();
  document.querySelectorAll('#tema-esc button').forEach(b=>b.classList.toggle('on',b.dataset.tema===t));
}
function escolherTema(t){
  try{localStorage.setItem('jv-tema',t==='classico'?'classico':'saibro');}catch(e){}
  const l=document.getElementById('css-tema');
  if(l){const h=l.getAttribute('href').replace('estilo-saibro.css','estilo.css');
    l.setAttribute('href',t==='classico'?h:h.replace('estilo.css','estilo-saibro.css'));}
  document.documentElement.classList.toggle('tema-saibro',t!=='classico');
  marcarTema();
  toast(t==='classico'?'Cores: Verde clássico':'Cores: Saibro');
}
function renderConta(){
  try{marcarTema();}catch(e){}
  var lv=document.getElementById('versao-linha');
  if(lv)lv.textContent='Versão deste endereço: '+dataBonita(VERSAO)+'  ('+VERSAO+')';
  var el=document.getElementById('conta-box');if(!el)return;
  if(typeof firebase==='undefined'||!firebase.auth){
    el.innerHTML='<p class="hint">⚪ Login indisponível neste aparelho — o app segue funcionando normalmente.</p>';
    return;
  }
  var u=window.AUTH_USER;
  if(u){
    var temGoogle=(u.providerData||[]).some(function(p){return p&&p.providerId==='google.com';});
    el.innerHTML='<p class="hint" style="color:var(--ok,#2E7D32);font-weight:700">✅ Conectado como '+esc(u.email||'conta sem e-mail')
        +(temGoogle?' · Google ligado':'')+'</p>'
      +(temGoogle?'':'<p class="hint">Ligar o Google deixa você entrar sem digitar senha, <b>na mesma conta</b> — os dados continuam os mesmos.</p>')
      +'<div class="backup-row">'
      +(temGoogle?'':'<button class="btn btn-ghost" id="conta-link-btn" onclick="ligarGoogle()">🔗 Ligar conta Google</button>')
      +'<button class="btn btn-ghost" onclick="sairConta()">Sair desta conta</button></div>'
      +'<div class="backup-row"><button class="btn btn-ghost" style="color:var(--bad,#C0392B)" onclick="sairEApagar()">🧹 Sair e apagar deste aparelho</button></div>'
      +'<p class="hint">Use num celular emprestado, vendido ou perdido: confere a nuvem, apaga a Gestão daqui e passa a pedir login.</p>'
      +'<p class="hint" id="conta-msg"></p>';
    return;
  }
  var est='width:100%;padding:11px 12px;margin-bottom:8px;border:1px solid var(--border);border-radius:10px;font-size:14px;background:#fff;color:var(--text)';
  el.innerHTML='<input id="conta-email" type="email" inputmode="email" autocomplete="username" placeholder="seu e-mail" style="'+est+'">'
    +'<input id="conta-senha" type="password" autocomplete="current-password" placeholder="sua senha" style="'+est+'">'
    +'<div class="backup-row"><button class="btn btn-ghost" id="conta-btn" onclick="entrarConta()">🔑 Entrar</button>'
    +'<button class="btn btn-ghost" id="conta-g-btn" onclick="entrarComGoogle()">Entrar com o Google</button></div>'
    +'<p class="hint" id="conta-msg"></p>';
}
/* ===== Entrar com o Google =====
   A armadilha aqui não é o botão, é a IDENTIDADE. O app decide de quem é o
   banco pelo uid: o do João abre a academia, o de um professor cadastrado abre
   o espaço dele. Uma conta Google nova tem uid NOVO — então entrar pelo Google
   sem mais nada abriria um banco vazio, como se fosse outra pessoa, e daria a
   impressão de que os dados sumiram.

   Por isso o caminho certo é LIGAR, não trocar: estando logado por e-mail e
   senha, o Google é vinculado à mesma conta e o uid continua o mesmo. Da
   próxima vez, entrar pelo Google cai no mesmo lugar de sempre.

   E quem entrar por uma conta Google que ninguém ligou é avisado e desconectado
   em vez de cair num banco vazio sem entender por quê. */
function provedorGoogle(){
  var p=new firebase.auth.GoogleAuthProvider();
  p.setCustomParameters({prompt:'select_account'});
  return p;
}
/* Popup é melhor quando funciona: não recarrega a página nem perde o estado.
   No app instalado na tela de início, porém, ele costuma ser engolido sem erro
   visível — daí o redirecionamento como reserva. */
async function comGoogle(fn){
  try{return await fn(provedorGoogle());}
  catch(err){
    var c=String(err&&err.code||'');
    if(c.indexOf('popup')>=0||c.indexOf('cancelled')>=0||c.indexOf('operation-not-supported')>=0)return {redirecionar:true,err:err};
    throw err;
  }
}
function erroGoogleTexto(err){
  var c=String(err&&err.code||'');
  if(c.indexOf('operation-not-allowed')>=0)return 'O login pelo Google ainda não foi ativado no painel do Firebase (Authentication → Sign-in method → Google).';
  if(c.indexOf('unauthorized-domain')>=0){
    /* Dizer "adicione o domínio" e deixar a pessoa descobrir qual é só adia o
       problema — o endereço está aqui, é só ler. */
    var dom='';try{dom=location.hostname||'';}catch(e){}
    return 'Falta autorizar este endereço no Firebase.\n\nVá em Authentication → Settings → Authorized domains → Add domain e adicione:\n\n'
      +(dom||'(o endereço deste app)')+'\n\nDepois tente de novo.';
  }
  if(c.indexOf('account-exists-with-different-credential')>=0)return 'Já existe uma conta com esse e-mail. Entre com e-mail e senha e use "Ligar conta Google".';
  if(c.indexOf('credential-already-in-use')>=0)return 'Essa conta Google já está ligada a outro login.';
  if(c.indexOf('network')>=0)return 'Sem conexão agora. Tente de novo.';
  return String(err&&err.message||err);
}
async function ligarGoogle(){
  var b=document.getElementById('conta-link-btn');
  var u=firebase.auth().currentUser;
  if(!u){contaMsg('Entre com e-mail e senha primeiro.',true);return;}
  if(b){b.disabled=true;b.textContent='Ligando…';}
  contaMsg('');
  try{
    var r=await comGoogle(function(p){return u.linkWithPopup(p);});
    if(r&&r.redirecionar){
      try{lsSet('jvt-google-ligar','1');}catch(e){}
      await u.linkWithRedirect(provedorGoogle());return;
    }
    toast('🔗 Google ligado — a conta é a mesma');
    renderConta();
  }catch(err){
    contaMsg(erroGoogleTexto(err),true);
    if(b){b.disabled=false;b.textContent='🔗 Ligar conta Google';}
  }
}
async function entrarComGoogle(){
  var b=document.getElementById('conta-g-btn');
  if(b){b.disabled=true;b.textContent='Abrindo…';}
  contaMsg('');
  try{
    var r=await comGoogle(function(p){return firebase.auth().signInWithPopup(p);});
    if(r&&r.redirecionar){await firebase.auth().signInWithRedirect(provedorGoogle());return;}
    await conferirContaGoogle();
  }catch(err){
    contaMsg(erroGoogleTexto(err),true);
    if(b){b.disabled=false;b.textContent='Entrar com o Google';}
  }
}
/* O uid que entrou é conhecido? Sem isso, uma conta Google qualquer abriria um
   banco vazio e pareceria perda de dados. */
async function conferirContaGoogle(){
  var u=firebase.auth().currentUser;
  if(!u)return;
  if(u.uid===UID_DONO){toast('✅ Conectado');renderConta();return;}
  if(!hasCloud()){renderConta();return;}
  try{
    var snap=await window.fbDB.ref('jvtenis/professores/'+u.uid).get();
    if(snap.exists()){toast('✅ Conectado');renderConta();return;}
  }catch(e){renderConta();return;}   // não deu para conferir: não expulsa ninguém
  contaMsg('Esta conta Google ('+(u.email||'')+') ainda não está ligada a nenhum acesso daqui. '
    +'Entre com e-mail e senha e use "🔗 Ligar conta Google" — assim o Google passa a valer para a MESMA conta.',true);
  renderConta();
}
/* Volta do redirecionamento: o navegador saiu do app e voltou, então o
   resultado chega aqui e não no clique. */
function conferirVoltaGoogle(){
  if(typeof firebase==='undefined'||!firebase.auth)return;
  var pediuLigar=false;
  try{pediuLigar=lsGet('jvt-google-ligar')==='1';localStorage.removeItem('jvt-google-ligar');}catch(e){}
  firebase.auth().getRedirectResult().then(function(res){
    if(!res||!res.user)return;
    if(pediuLigar){toast('🔗 Google ligado — a conta é a mesma');renderConta();return;}
    conferirContaGoogle();
  }).catch(function(err){
    var c=String(err&&err.code||'');
    if(c&&c!=='auth/no-auth-event')contaMsg(erroGoogleTexto(err),true);
  });
}
function contaMsg(txt,erro){
  var m=document.getElementById('conta-msg');if(!m)return;
  // as mensagens de erro têm passo a passo em várias linhas; sem isto o texto
  // vira um parágrafo só e o endereço a copiar se perde no meio
  m.style.whiteSpace='pre-line';
  m.textContent=txt;m.style.color=erro?'var(--bad,#C0392B)':'var(--muted)';m.style.fontWeight=erro?'700':'';
}
async function entrarConta(){
  var e=document.getElementById('conta-email'), s=document.getElementById('conta-senha');
  var b=document.getElementById('conta-btn');
  if(!e||!s)return;
  var email=(e.value||'').trim(), senha=s.value||'';
  if(!email||!senha){contaMsg('Preencha e-mail e senha.',true);return;}
  if(b){b.disabled=true;b.textContent='Entrando…';}
  contaMsg('');
  try{
    await firebase.auth().signInWithEmailAndPassword(email,senha);
    toast('✅ Conectado');
    renderConta();
  }catch(err){
    var c=String(err&&err.code||'');
    var txt=c.indexOf('wrong-password')>=0||c.indexOf('invalid-credential')>=0 ? 'E-mail ou senha não conferem.'
          : c.indexOf('user-not-found')>=0 ? 'Não existe conta com esse e-mail. Ela precisa ser criada no painel do Firebase.'
          : c.indexOf('operation-not-allowed')>=0 ? 'O login por e-mail ainda não foi ativado no painel do Firebase.'
          : c.indexOf('too-many-requests')>=0 ? 'Muitas tentativas seguidas. Espere alguns minutos.'
          : c.indexOf('network')>=0 ? 'Sem conexão agora. Tente de novo.'
          : String(err&&err.message||err);
    contaMsg(txt,true);
    if(b){b.disabled=false;b.textContent='🔑 Entrar';}
  }
}
function sairConta(){
  if(!confirm('Sair da conta neste aparelho?\n\nSeus dados continuam aqui e na nuvem — nada é apagado.\n\nAtenção: com os dados guardados aqui, o app continua abrindo neste aparelho sem pedir login. Para um celular emprestado ou que vai trocar de dono, use "Sair e apagar deste aparelho".'))return;
  try{firebase.auth().signOut().then(function(){toast('Você saiu');renderConta();});}catch(e){}
}
/* ===== Sair e apagar deste aparelho =====
   "Sair" só desliga a conta: os dados ficam no aparelho e o app abre sem pedir
   login (precisaEntrar() deixa passar quem já tem dados). Num celular
   emprestado, vendido ou perdido, isso é a Gestão inteira aberta.

   Aqui apaga — mas só depois de PROVAR que a nuvem tem tudo: sobe o que estiver
   pendente agora e, se a nuvem não confirmar, não apaga nada. Apaga só o que é
   da Gestão (banco, versões e histórico de mudanças); app do aluno e app da
   Família, que moram no mesmo endereço, ficam como estão. */
function chavesDaGestaoNoAparelho(){
  const out=[];
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||'';
      if(k===KEY_DONO||k.indexOf(KEY_DONO+'__')===0||k.indexOf('jvtenis-prof-')===0
         ||k===HIST.LOGKEY||k===AVATAR_GESTAO_KEY)out.push(k);
    }
  }catch(e){}
  return out;
}
async function sairEApagar(){
  if(!window.AUTH_USER||!hasCloud()){
    alert('Para apagar com segurança, entre na conta primeiro.\n\nSó dá para apagar deste aparelho depois de confirmar que a nuvem tem tudo — e isso precisa da conta conectada.');
    return;
  }
  const txt=prompt('Sair e APAGAR os dados da Gestão deste aparelho?\n\n'
    +'• Antes de apagar, o app sobe para a nuvem o que estiver pendente. Se a nuvem não confirmar, nada é apagado.\n'
    +'• Seus dados continuam na nuvem: em outro aparelho, é só entrar com a sua conta.\n'
    +'• Neste aparelho, o app vai pedir e-mail e senha para abrir de novo.\n'
    +'• O app do aluno e o app da Família não são tocados.\n\n'
    +'Para confirmar, digite APAGAR:','');
  if(txt===null||String(txt).trim().toUpperCase()!=='APAGAR'){toast('Nada foi apagado');return;}
  toast('☁️ Conferindo a nuvem antes de apagar…');
  clearTimeout(saveTimer);
  let env=null;
  try{env=await subirPartes();}catch(e){env=null;}
  if(!env||cloudPending){
    alert('⚠️ A nuvem não confirmou o envio agora.\n\nNada foi apagado. Confira a internet, espere aparecer "✓ salvo na nuvem" e tente de novo.');
    return;
  }
  cloudPending=false;
  /* daqui em diante nada pode regravar o banco no aparelho */
  window._espacoAberto=false;CARREGADO=false;
  const chaves=chavesDaGestaoNoAparelho();
  chaves.forEach(k=>{try{localStorage.removeItem(k);}catch(e){}});
  try{if(_idb){_idb.close();_idb=null;}}catch(e){}
  try{indexedDB.deleteDatabase(IDB_NOME);}catch(e){}
  try{await firebase.auth().signOut();}catch(e){}
  alert('✓ Pronto. Os dados da Gestão foram apagados deste aparelho ('+chaves.length+' item(ns)) e continuam na nuvem.');
  location.reload();
}

/* ===== Autoteste de conexão =====
   Depois de mexer nas regras do banco, a pergunta "funcionou?" não tinha
   resposta: a tela parece boa mesmo quando a nuvem não responde, porque os apps
   guardam cópia local. E o modo de falha que mais importa é o do ALUNO — se a
   entrada anônima estiver desligada, ele para de ler e de mandar pedidos, e
   isso só aparece quando alguém reclama, dias depois.

   Este teste faz, de dentro do app do João, o que cada um faz de verdade —
   inclusive o aluno. Para entrar como aluno sem derrubar a sessão do João, usa
   uma SEGUNDA instância do Firebase, com autenticação própria, apagada no fim. */
const TESTE_PASSOS=10;
function _tl(ok,titulo,detalhe,acao){
  const cor=ok===true?'#2E7D32':ok===false?'#C0392B':'#8A7E6B';
  const ic=ok===true?'✅':ok===false?'❌':'⏳';
  return '<div style="padding:7px 0;border-top:1px solid var(--border)">'
    +'<b style="color:'+cor+'">'+ic+' '+titulo+'</b>'
    +(detalhe?'<br><span class="hint">'+detalhe+'</span>':'')
    +(acao&&ok!==true?'<br><span class="hint" style="color:#C0392B;font-weight:700">→ '+acao+'</span>':'')
    +'</div>';
}
async function testarConexao(){
  const el=document.getElementById('teste-box');if(!el)return;
  soEsteFerr('teste-box');
  const r=[];
  const pinta=()=>{el.innerHTML='<div style="border:1px solid var(--border);border-radius:12px;padding:4px 12px 10px;margin-top:8px">'
    +r.join('')+'</div>';};
  r.push(_tl(null,'testando…','são 10 verificações, algumas falam com a nuvem'));pinta();
  const feito=[];
  const passo=(ok,t,d,a)=>{r[r.length-1]=_tl(ok,t,d,a);feito.push(ok===true);r.push(_tl(null,'testando…',''));pinta();};

  // 1) o João está logado?
  if(typeof firebase==='undefined'||!firebase.auth)
    passo(false,'Login','a biblioteca de login não carregou','recarregue o app');
  else if(!window.AUTH_USER)
    passo(false,'Login','você não está conectado','entre em "Sua conta", logo acima');
  else passo(true,'Login','conectado como '+(window.AUTH_USER.email||'conta anônima'));

  if(!hasCloud()){
    r[r.length-1]=_tl(false,'Nuvem','o Firebase não conectou neste aparelho','confira a internet e recarregue');
    pinta();return;
  }
  const MARCA={_prazo:1};
  const tenta=async fn=>{try{const v=await comPrazo(fn(),12000,MARCA);
    return v===MARCA?{prazo:true}:{ok:true,v:v};}catch(e){return {erro:String(e&&e.message||e)};}};

  // 2) ler o banco
  {
    const x=await tenta(()=>window.fbDB.ref(fbPath(KEY)).get());
    if(x.ok)passo(true,'Ler seus dados','o banco respondeu');
    else if(x.prazo)passo(false,'Ler seus dados','a nuvem não respondeu em 12s','tente de novo com internet melhor');
    else passo(false,'Ler seus dados',x.erro,'confira as regras: '+fbPath(KEY)+' precisa de leitura para o seu UID');
  }
  // 3) gravar e apagar
  {
    const cam=RAIZ+'/'+V2+'/teste';
    const x=await tenta(()=>window.fbDB.ref(cam).set({quando:Date.now()}));
    if(x.ok){
      try{await window.fbDB.ref(cam).remove();}catch(e){}
      passo(true,'Gravar seus dados','gravou e apagou a marca de teste');
    }
    else if(x.prazo)passo(false,'Gravar seus dados','a nuvem não respondeu em 12s','tente de novo');
    else passo(false,'Gravar seus dados',x.erro,'confira se o UID nas regras é o mesmo de Authentication → Users');
  }
  // 4) o site público, sem login nenhum
  {
    try{
      // o endereço sai da configuração, nunca escrito na mão: assim ele não
      // vaza para a demo do JV Pro, que tem a configuração arrancada
      const base=(typeof firebaseConfig!=='undefined'&&firebaseConfig.databaseURL)||'';
      if(!base)throw new Error('sem endereço de banco configurado');
      const u=base.replace(/\/$/,'')+'/jvtenis/precos_publicos.json';
      const resp=await comPrazo(fetch(u).then(x=>x.ok?x.json():Promise.reject(new Error('HTTP '+x.status))),12000,MARCA);
      if(resp===MARCA)passo(false,'Site público','sem resposta em 12s','tente de novo');
      else if(resp&&resp.dupla)passo(true,'Site público','lê os preços de grupo sem login (dupla: R$ '+resp.dupla+')');
      else passo(false,'Site público','o nó dos preços está vazio','abra o app e mexa em algo: publicar grava os preços');
    }catch(e){
      passo(false,'Site público',String(e&&e.message||e),'em precos_publicos, ".read" precisa ser true');
    }
  }

  // 5, 6 e 7 — o lado do ALUNO, numa instância separada
  let app2=null, db2=null;
  try{
    app2=firebase.apps.filter(a=>a.name==='teste')[0]||firebase.initializeApp(firebaseConfig,'teste');
    if(typeof APPCHECK_SITE_KEY!=='undefined'&&APPCHECK_SITE_KEY&&!ligarAppCheck(app2))
      throw new Error('App Check não iniciou na sessão de teste; confira a chave e o cadastro no Firebase.');
    const cred=await comPrazo(app2.auth().signInAnonymously(),12000,MARCA);
    if(cred===MARCA)throw new Error('sem resposta');
    db2=app2.database();
    passo(true,'Aluno se identifica','a entrada anônima está ligada');
  }catch(e){
    const c=String(e&&e.code||e&&e.message||e);
    const desligado=c.indexOf('operation-not-allowed')>=0||c.indexOf('admin-restricted')>=0;
    passo(false,'Aluno se identifica',c,
      desligado?'ative "Anônimo" em Authentication → Sign-in method — sem isso o aluno não recebe nem manda nada'
               :'tente de novo com internet melhor');
    r.pop();
    r.push(_tl(false,'Aluno lê a publicação','não dá para testar sem a identificação'));
    r.push(_tl(false,'Fila fechada para o aluno','não dá para testar sem a identificação'));
    r.push(_tl(false,'Pedidos pendentes do aluno','não dá para testar sem a identificação'));
    pinta();
    try{if(app2)await app2.delete();}catch(e){}
    return resumoTeste(r,feito.filter(Boolean).length);
  }
  // 6) o aluno lê a publicação segura e consegue solicitar vínculo
  {
    const uid2=(app2.auth().currentUser&&app2.auth().currentUser.uid)||'';
    const a=await tenta(()=>db2.ref('jvtenis/'+SECUREPUBKEY).get());
    if(!a.ok){
      passo(false,'Aluno lê a publicação segura',a.prazo?'sem resposta':a.erro,
        'publique o app novo e as regras P0: jvtenis-app-publico precisa aceitar auth != null');
    }else{
      const cam='jvtenis/'+VINC_REQ_KEY+'/'+uid2;
      const b=uid2?await tenta(()=>db2.ref(cam).set({uid:uid2,codigo:'0000',ts:Date.now()})):{ok:false,erro:'sem identificação'};
      try{if(uid2)await window.fbDB.ref(cam).remove();}catch(e){}
      if(b.ok)passo(true,'Aluno pede vínculo','a publicação segura chega e o aparelho consegue pedir autorização');
      else passo(false,'Aluno pede vínculo',b.prazo?'sem resposta':b.erro,
        'em fila_vinculos/$uid, o próprio auth.uid precisa poder criar o pedido');
    }
  }
  // 7) e NÃO pode ler a fila dos outros
  {
    let leu=false;
    try{const s=await comPrazo(db2.ref('jvtenis/fila_pedidos').get(),12000,MARCA);
        if(s!==MARCA)leu=true;}catch(e){}
    if(leu)passo(false,'Fila fechada para o aluno','o aluno CONSEGUIU ler a fila de pedidos',
      'confira a regra vigente no Firebase com o responsável; a fila não deve permitir leitura do aluno');
    else passo(true,'Fila fechada para o aluno','o aluno não lê o pedido dos outros — a tranca está fechada');
  }
  // 8) o caminho pessoal do aluno — onde ficam os pedidos pendentes dele.
  //    Fica num bloco de regra à parte (aluno-estado/$uid), então quebra sozinho
  //    sem nenhum dos outros passos acusar, e quem sofre é o aluno, não o João.
  {
    const uid2=(app2.auth().currentUser&&app2.auth().currentUser.uid)||'';
    const cam='jvtenis/aluno-estado/'+uid2;
    const a=uid2?await tenta(()=>db2.ref(cam).set(JSON.stringify({teste:true,ts:Date.now()}))):{ok:false,erro:'sem identificação'};
    let leu=false;
    if(a.ok){
      const b=await tenta(()=>db2.ref(cam).get());
      leu=!!b.ok;
    }
    try{await db2.ref(cam).remove();}catch(e){}   // o próprio aluno limpa: o João não alcança esse nó
    if(a.ok&&leu)passo(true,'Pedidos pendentes do aluno','ele guarda e relê o que deixou pela metade');
    else passo(false,'Pedidos pendentes do aluno',a.ok?'gravou mas não conseguiu reler':(a.prazo?'sem resposta':a.erro),
      'em "aluno-estado/$uid", ".read" e ".write" precisam aceitar auth.uid === $uid');
  }
  // 8b) e o espaço do colega tem que estar fechado para ele
  {
    const cam='jvtenis/aluno-estado/uid-de-outro-aluno';
    const a=await tenta(()=>db2.ref(cam).get());
    passo(!a.ok,'Espaço pessoal de cada um','o aluno não alcança o espaço de outro aluno',
      'em "aluno-estado/$uid" o ".read" precisa exigir auth.uid === $uid');
  }
  /* 9) As regras dos professores estão no ar?
     Sem elas o app do professor é recusado em TODAS as gravações e fica preso
     em "salvo só no aparelho" — sintoma que não diz a causa. Este passo
     responde a pergunta daqui, antes de alguém descobrir do lado de lá.
     Não dá para testar entrando como ele (a senha é dele), mas alcançar o nó
     prof/ prova que as regras novas foram publicadas. */
  {
    const cam='jvtenis/prof/_teste-do-joao';
    const g=await tenta(()=>window.fbDB.ref(cam).set(String(Date.now())));
    if(g.ok)try{await window.fbDB.ref(cam).remove();}catch(e){}
    const l=await tenta(()=>window.fbDB.ref('jvtenis/professores').get());
    passo(g.ok&&l.ok,'Espaço dos professores',
      g.ok&&l.ok?'as regras dos professores estão publicadas':'o nó dos professores não respondeu',
      'confira o UID, o espaço do professor e a regra vigente no console. Não publique uma etapa antiga para resolver este teste.');
  }

  try{await app2.delete();}catch(e){}
  r.pop();pinta();
  return resumoTeste(r,feito.filter(Boolean).length);
}
function resumoTeste(r,verdes){
  const el=document.getElementById('teste-box');if(!el)return;
  const tudo=verdes>=TESTE_PASSOS;
  el.innerHTML='<div style="border:1px solid var(--border);border-radius:12px;padding:4px 12px 10px;margin-top:8px">'
    +r.filter(x=>x.indexOf('testando…')<0).join('')
    +'<p class="hint" style="margin-top:9px;font-weight:800;color:'+(tudo?'#2E7D32':'#C0392B')+'">'
    +(tudo?'✅ Tudo funcionando — você, o site, o aluno e o professor.'
          :verdes+' de '+TESTE_PASSOS+' passaram. Veja os itens em vermelho acima.')
    +'</p></div>';
}

/* ===== Quanto espaço os dados ocupam =====
   O João acabou de perder o site por bater num limite de hospedagem sem aviso
   nenhum. A mesma pergunta vale para os dados, e até aqui não havia como
   responder sem chutar.

   O limite que aperta primeiro é o do APARELHO (~5 MB de localStorage), não o
   da nuvem (1 GB) — o contrário do que a intuição diz.

   E a projeção é MEDIDA, não estimada: o app já guarda a primeira versão de
   cada dia dos últimos 60 dias no IndexedDB. Isso é uma série histórica do
   tamanho do banco; comparar a mais antiga com a de hoje dá o crescimento real. */
const LIMITE_APARELHO=5*1024*1024;          // ~5 MB, o teto usual do localStorage
const LIMITE_NUVEM=1024*1024*1024;          // 1 GB do plano gratuito do Firebase
const MAX_BACKUPS=30;                       // quantas cópias por hora ficam na nuvem

function kb(n){
  n=Number(n)||0;
  if(n<1024)return n+' B';
  if(n<1024*1024)return (n/1024).toFixed(n<10240?1:0)+' KB';
  return (n/1024/1024).toFixed(2)+' MB';
}
function barra(usado,total,cor){
  const pc=Math.min(100,Math.max(0.6,usado*100/total));
  return '<div style="height:9px;border-radius:6px;background:rgba(0,0,0,.10);overflow:hidden;margin:5px 0 3px">'
        +'<div style="height:100%;width:'+pc.toFixed(1)+'%;background:'+cor+'"></div></div>';
}
function corDe(fr){return fr>0.85?'#C0392B':fr>0.6?'#D98324':'#4E7C3F';}

/* Tamanho de cada chave do localStorage, separado pelo que é o quê. */
function medirAparelho(){
  const r={total:0,banco:0,historico:0,versoes:0,resto:0,chaves:0};
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i), v=localStorage.getItem(k)||'';
      const t=(k.length+v.length);
      r.total+=t;r.chaves++;
      if(k===KEY)r.banco+=t;
      else if(k.indexOf(KEY+'__')===0)r.versoes+=t;   // reserva de quem não tem IndexedDB
      else if(k===HIST.LOGKEY)r.historico+=t;
      else r.resto+=t;
    }
  }catch(e){}
  return r;
}

/* As versões no IndexedDB: quanto ocupam e, principalmente, o histórico de
   tamanhos que permite medir o crescimento. */
async function medirVersoes(){
  const r={bytes:0,itens:0,serie:[]};
  try{
    const ks=await idbKeys();
    for(const k of (ks||[])){
      const v=await idbGet(k);
      if(typeof v!=='string')continue;
      r.bytes+=v.length;r.itens++;
      const m=String(k).match(/__dia-(\d{4}-\d{2}-\d{2})$/);
      if(m)r.serie.push({dia:m[1],bytes:v.length});
    }
    r.serie.sort((a,b)=>a.dia.localeCompare(b.dia));
  }catch(e){r.indisponivel=true;}
  return r;
}

/* Crescimento medido: primeira versão diária guardada × hoje. */
function projetarCrescimento(serie,hoje){
  // basta UMA versão antiga: o segundo ponto da reta é o tamanho de hoje
  if(!serie||!serie.length)return {podeProjetar:false,motivo:'ainda não há versão de nenhum dia anterior guardada'};
  const a=serie[0], b={dia:hojeStr(),bytes:hoje};
  const dias=Math.round((new Date(b.dia)-new Date(a.dia))/86400000);
  if(dias<7)return {podeProjetar:false,motivo:'só '+dias+' dia(s) de histórico — preciso de 7 para uma conta honesta',dias:dias};
  const cresceu=hoje-a.bytes;
  const porDia=cresceu/dias;
  const o={podeProjetar:true,dias:dias,de:a.bytes,para:hoje,porDia:porDia,desde:a.dia};
  if(porDia<=0){o.encolheu=true;return o;}
  const falta=LIMITE_APARELHO-hoje;
  o.diasAteEncher=falta/porDia;
  o.anosAteEncher=o.diasAteEncher/365;
  return o;
}

async function medirEspaco(){
  const el=document.getElementById('espaco-box');if(!el)return;
  soEsteFerr('espaco-box');
  el.innerHTML='<p class="hint">medindo…</p>';
  const ap=medirAparelho();
  const vs=await medirVersoes();
  const bancoAgora=(()=>{try{return JSON.stringify(DB).length;}catch(e){return ap.banco;}})();

  // o navegador sabe o número de verdade; usamos quando ele conta
  let real=null;
  try{ if(navigator.storage&&navigator.storage.estimate)real=await navigator.storage.estimate(); }catch(e){}

  const proj=projetarCrescimento(vs.serie,ap.banco||bancoAgora);
  const prev=(()=>{try{return previaArquivo();}catch(e){return null;}})();
  const nuvemBanco=bancoAgora, nuvemPartes=Math.round(bancoAgora*1.15), nuvemBkp=bancoAgora*MAX_BACKUPS;
  const nuvemTotal=nuvemBanco+nuvemPartes+nuvemBkp;

  const frAp=ap.total/LIMITE_APARELHO, frNu=nuvemTotal/LIMITE_NUVEM;
  let h='';

  h+='<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-top:8px">'
    +'<b>No aparelho</b> — o limite que aperta primeiro'
    +barra(ap.total,LIMITE_APARELHO,corDe(frAp))
    +'<p class="hint" style="margin:0"><b>'+kb(ap.total)+'</b> de ~5 MB · sobra '+(100-frAp*100).toFixed(1)+'%</p>'
    +'<p class="hint" style="margin:6px 0 0">banco: '+kb(ap.banco)+' · histórico de mudanças: '+kb(ap.historico)
    +(ap.versoes?' · versões antigas aqui: '+kb(ap.versoes):'')+' · resto: '+kb(ap.resto)+'</p>';
  if(vs.indisponivel)h+='<p class="hint" style="margin:6px 0 0">Versões: o IndexedDB não respondeu neste aparelho (o app funciona igual).</p>';
  else h+='<p class="hint" style="margin:6px 0 0">Versões guardadas à parte (IndexedDB, tem gigabytes): '+kb(vs.bytes)+' em '+vs.itens+' cópia(s)</p>';
  if(real&&real.quota)h+='<p class="hint" style="margin:6px 0 0">O navegador reserva '+kb(real.quota)+' no total para este endereço e diz que '+kb(real.usage||0)+' estão em uso.</p>';
  h+='</div>';

  h+='<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-top:8px">'
    +'<b>Crescimento</b> — medido, não estimado';
  if(!proj.podeProjetar){
    h+='<p class="hint" style="margin:4px 0 0">Ainda não dá para projetar: '+proj.motivo+'.'
      +' O app guarda uma versão por dia; volte aqui em uma semana.</p>';
  }else if(proj.encolheu){
    h+='<p class="hint" style="margin:4px 0 0">Nos últimos '+proj.dias+' dias o banco <b>não cresceu</b> ('
      +kb(proj.de)+' → '+kb(proj.para)+'). Provavelmente por causa do arquivamento.</p>';
  }else{
    const anos=proj.anosAteEncher;
    const prazo = anos>50 ? 'mais de 50 anos' : anos>=2 ? ('~'+Math.round(anos)+' anos')
                : anos>=1 ? '~1 ano' : ('~'+Math.round(proj.diasAteEncher/30)+' meses');
    h+='<p class="hint" style="margin:4px 0 0">Em '+proj.dias+' dias (desde '+proj.desde.split('-').reverse().slice(0,2).join('/')+'): '
      +kb(proj.de)+' → '+kb(proj.para)+', ou <b>'+kb(proj.porDia)+' por dia</b>.</p>'
      +'<p class="hint" style="margin:4px 0 0">Nesse ritmo, o limite do aparelho chega em <b>'+prazo+'</b>.'
      +(anos<2?' Vale arquivar dados antigos.':'')+'</p>';
  }
  h+='</div>';

  h+='<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-top:8px">'
    +'<b>Na nuvem</b> — estimativa'
    +barra(nuvemTotal,LIMITE_NUVEM,corDe(frNu))
    +'<p class="hint" style="margin:0"><b>'+kb(nuvemTotal)+'</b> de 1 GB do plano gratuito · '+(frNu*100).toFixed(2)+'% usado</p>'
    +'<p class="hint" style="margin:6px 0 0">banco: '+kb(nuvemBanco)+' · partes: ~'+kb(nuvemPartes)
    +' · <b>backups: ~'+kb(nuvemBkp)+'</b> (até '+MAX_BACKUPS+' cópias por hora — é o maior peso, e o menos óbvio)</p>'
    +'<p class="hint" style="margin:6px 0 0">É conta de casa: o Firebase não informa o tamanho ao app. '
    +'Medir de verdade <b>consome cota de download</b>.</p>'
    +'<div class="backup-row" style="margin-top:6px"><button class="btn btn-ghost" onclick="medirNuvemDeVerdade()">Medir de verdade</button></div>'
    +'<div id="nuvem-real"></div></div>';

  h+='<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-top:8px">'
    +'<b>O que está crescendo</b>'
    +'<p class="hint" style="margin:4px 0 0">'
    +(DB.alunos||[]).length+' alunos · '+(DB.movs||[]).length+' linhas de extrato · '
    +(DB.presencas||[]).length+' presenças · '+(DB.lancamentos||[]).length+' lançamentos</p>';
  if(prev&&prev.linhas)h+='<p class="hint" style="margin:6px 0 0">Dá para arquivar <b>'+prev.linhas+' linha(s)</b> ('
    +kb(prev.bytes)+') com mais de '+MESES_JANELA+' meses — use o botão "Ver o que dá para arquivar" acima.</p>';
  else h+='<p class="hint" style="margin:6px 0 0">Nada com mais de '+MESES_JANELA+' meses para arquivar.</p>';
  h+='</div>';

  el.innerHTML=h;
}

/* Só quando pedido: baixa os nós e mede o tamanho real. Custa download. */
async function medirNuvemDeVerdade(){
  const el=document.getElementById('nuvem-real');if(!el)return;
  if(!hasCloud()){el.innerHTML='<p class="hint">Sem nuvem agora.</p>';return;}
  if(!confirm('Medir de verdade baixa o conteúdo do banco, das partes e dos backups para pesar.\n\n'
             +'Isso consome cota de download do plano gratuito. Continuar?'))return;
  el.innerHTML='<p class="hint">baixando para medir…</p>';
  const alvos=[['banco',fbPath(KEY)],['partes',RAIZ+'/'+V2],
               ['backups',RAIZ+'/backups'],['arquivo',RAIZ+'/arquivo']];
  const r={};let total=0;
  for(const [rot,cam] of alvos){
    try{
      const MARCA={_prazo:1};
      const snap=await comPrazo(window.fbDB.ref(cam).get(),20000,MARCA);
      if(snap===MARCA){r[rot]=null;continue;}
      const v=snap.exists()?snap.val():null;
      const n=v==null?0:(typeof v==='string'?v.length:JSON.stringify(v).length);
      r[rot]=n;total+=n;
    }catch(e){r[rot]=null;}
  }
  const fr=total/LIMITE_NUVEM;
  el.innerHTML='<p class="hint" style="margin-top:8px"><b>Medido agora: '+kb(total)+'</b> de 1 GB · '
    +(fr*100).toFixed(2)+'%</p>'
    +'<p class="hint" style="margin:4px 0 0">'
    +alvos.map(([rot])=>rot+': '+(r[rot]==null?'não respondeu':kb(r[rot]))).join(' · ')+'</p>';
}

/* ===== Conferir números =====
   Seis checagens. Cada divergência mostra os dois números e um botão que grava
   a correção COMO MOVIMENTO, preservando a trilha. Nunca corrige sozinho. */
/* A conta do mês, aluno por aluno, que é o que se quer saber ao conferir:
   quanto entrou, quanto foi usado e com quanto o aluno está agora. Sai do
   extrato e da agenda, e não muda nada — é leitura. */
function tabelaDoMes(){
  const mk=monthKey();
  const linhas=(DB.alunos||[]).filter(a=>a.status!=='inativo').map(a=>{
    const C=fcConciliacao(a,mk);
    const entrou=C.renovado+C.renovadoGrp;
    const sobra=saldo(a,'creditos')+saldo(a,'credGrupo');
    return {a,entrou,repos:C.reposEntrou,usou:C.consumido,sobra,
            rep:reposValidas(a),alerta:C.divergeRenovacao};
  }).sort((x,y)=>x.a.nome.localeCompare(y.a.nome));
  if(!linhas.length)return '';
  const cel=(t,e)=>'<span style="min-width:38px;text-align:right'+(e||'')+'">'+t+'</span>';
  return '<div class="cons info"><h4><span>📋</span>O mês de '+fcRotuloMes(mk)+'</h4>'
    +'<p>Quanto cada aluno adquiriu na renovação, quanto já usou e com quanto está agora.</p>'
    +'<div style="margin-top:8px;font-size:12px">'
    +'<div class="fx-linha" style="font-weight:800;color:#C9BDA6"><span style="flex:1">Aluno</span>'
      +cel('entrou')+cel('usou')+cel('sobra')+'</div>'
    +linhas.map(l=>'<div class="fx-linha"><span style="flex:1">'+esc(l.a.nome)
        +(l.alerta?'<br><span class="hint" style="color:#FF9A8E">renovação não bate com o plano</span>':'')
        +(l.repos?('<br><span class="hint">'+fmtCred(l.repos)+' reposição(ões) guardada(s)</span>'):'')
        +'</span>'
      +cel(fmtCred(l.entrou))
      +cel(fmtCred(l.usou))
      +cel('<b>'+fmtCred(l.sobra)+'</b>',l.sobra<0?';color:#FF9A8E':'')
      +'</div>').join('')
    +'</div>'
    +'<p class="hint" style="margin-top:9px">"Entrou" é a renovação lançada neste mês. "Usou" conta só o que já aconteceu e você confirmou, mais as faltas — aula futura e aula sem ✓ ficam de fora. "Sobra" é o saldo de hoje, créditos e grupo somados.</p>'
    +'</div>';
}
/* Conferência de UM aluno: saldo × extrato, presença fantasma, devolução torta,
   reposição vencida, mensalidade × plano e × agenda, cobranças e créditos
   duplicados. É a mesma conta do "Conferir números" e do relatório em PDF. */
/* ✓ preso fora da agenda (05/11, pedido do João: crédito saindo a mais).
   Presença com chave dia|hora|aluno, mas a aula dele naquele dia não está
   mais nesse horário: foi arrastada (antes de o ✓ ir junto), cancelada ou
   apagada. O crédito saiu e, se a aula foi para outro horário, ela aparece lá
   sem ✓: marcada de novo, tira outro. Só lê. Torneio não desconta: fica fora. */
function marcasForaDaAgenda(a){
  const out=[],pres=DB.presencas||[];
  pres.forEach(p=>{
    if(p.alunoId!==a.id||p.manual||(p.tipo||p.modo)==='torneio')return;
    const m=/^(\d{4}-\d{2}-\d{2})\|(\d{2}:\d{2})\|/.exec(String(p.k||''));if(!m)return;
    const data=m[1],hora=m[2],dia=new Date(data+'T12:00:00');
    if(entriesFor(dia,hora).some(e=>e.alunoId===a.id))return;
    const outras=HORAS.filter(h=>h!==hora&&entriesFor(dia,h).some(e=>e.alunoId===a.id));
    const comMarca=outras.filter(h=>pres.some(q=>q.k===data+'|'+h+'|'+a.id));
    out.push({p,data,hora,outras,comMarca,semMarca:outras.filter(h=>comMarca.indexOf(h)<0)});
  });
  return out.sort((x,y)=>(x.data+x.hora).localeCompare(y.data+y.hora));
}
/* Aula que já passou sem ✓ nem falta (05/11, pedido do João: "fez a aula e o
   crédito não saiu"). Só o ✓ desconta; o app não marca sozinho. Mês atual e o
   anterior, a mesma conta do fechamento. Só lê. */
function aulasSemMarca(a){
  const mk=mesReal(),out=[];
  [mesAnteriorDe(mk),mk].forEach(m=>{try{fcAulasDoMes(a,m).forEach(x=>{if(!x.marcada&&aulaJaAconteceu(x))out.push(x);});}catch(e){}});
  return out;
}
/* A aula sem ✓ que ainda tem desconto ativo no extrato (só lê). */
function descontoAtivoDaAula(a,x){
  try{
    const dia=new Date(x.data+'T12:00:00');
    const e=entriesFor(dia,x.hora).find(y=>y.alunoId===a.id&&presId(y,dia)===x.k);
    return !!refDoDescontoSemMarca(a,x.k,e?chaveBancoAula(a,e,dia):'');
  }catch(e){return false;}
}
function achadosDoAluno(a){
  const achados=[];
  const dataBr=d=>String(d||'').split('-').reverse().slice(0,2).join('/');
  {
    const fora=marcasForaDaAgenda(a);
    if(fora.length){
      const dobro=fora.filter(x=>x.comMarca.length).length;
      achados.push({tipo:dobro?'dup':'aviso',a,txt:(dobro?'POSSÍVEL DESCONTO EM DOBRO: ':'')+a.nome+': '+fora.length
        +' marcação(ões) num horário em que a aula dele não está mais ('+fora.slice(0,4).map(x=>dataBr(x.data)+' '+x.hora
          +(x.comMarca.length?' — já tem ✓ às '+x.comMarca.join(' e '):x.outras.length?' — a aula está às '+x.outras.join(' e ')+' sem ✓':' — aula cancelada ou apagada')).join('; ')
        +(fora.length>4?'…':'')+'). O crédito saiu por ela. Para acertar: ficha do aluno → Histórico de aulas.'});
    }
    /* Sem ✓ há dois casos (08/12): a aula que não descontou nada e a que já
       descontou, mas perdeu o ✓. Na segunda, marcar não desconta de novo. */
    const semTodas=aulasSemMarca(a),descontadas=semTodas.filter(x=>descontoAtivoDaAula(a,x));
    const sem=semTodas.filter(x=>descontadas.indexOf(x)<0);
    const datas=l=>l.slice(0,6).map(x=>dataBr(x.data)+' '+x.hora).join(', ')+(l.length>6?'…':'');
    if(descontadas.length)achados.push({tipo:'aviso',a,txt:a.nome+': '+descontadas.length+' aula(s) já descontada(s) no extrato, mas sem ✓ ('
      +datas(descontadas)+'). Toque no ○ na agenda: o app pergunta e recoloca o ✓ sem descontar de novo.'});
    if(sem.length)achados.push({tipo:'aviso',a,txt:a.nome+': '+sem.length+' aula(s) que já passaram sem ✓ nem falta, sem descontar crédito ('
      +datas(sem)+'). Se ele fez a aula, marque o ✓ na agenda.'});
    // reposição usada pelo botão do cartão no mesmo dia de uma reposição marcada na agenda (antes de 05/11 não perguntava)
    const diasRepAg=new Set((DB.presencas||[]).filter(p=>p.alunoId===a.id&&!p.manual&&!ehMarca(p)&&(p.tipo==='reposicao'||(p.partes&&p.partes.repos))).map(p=>p.data));
    const repDobro=movsDe(a.id,'repos').filter(m=>m.motivo==='Reposição realizada'&&!m.ref&&diasRepAg.has(dKey(new Date(m.ts))));
    if(repDobro.length)achados.push({tipo:'dup',a,txt:'POSSÍVEL REPOSIÇÃO EM DOBRO: '+a.nome+' usou reposição pelo botão do cartão e teve reposição marcada na agenda no mesmo dia ('
      +repDobro.slice(0,4).map(m=>dataBr(dKey(new Date(m.ts)))).join(', ')+'). Se foi a mesma aula, saiu uma reposição a mais: acerte no cadastro (Reposições).'});
  }
    {const fp=saldoForaDoPacote(a);
     if(fp&&fp.mesmoTipo&&fp.v<0)achados.push({tipo:'aviso',a,txt:a.nome+': '+fmtCred(fp.v)+' '+(fp.cp==='credGrupo'?'de grupo':'particular')
       +' fora do pacote — aula do pacote que saiu do saldo errado (antes de 07/11). Pode aparecer como aula extra a cobrar. Para acertar: cadastro do aluno → Juntar ao pacote.'});}
    ['creditos','credGrupo','repos','locCred'].forEach(c=>{
      const atual=Number(a[c])||0, esperado=saldoPeloExtrato(a,c);
      /* Extrato MENOR que o saldo é o normal: linhas antigas saem para o app
         caber no aparelho, e o começo da história do aluno deixa de aparecer.
         Isso nunca foi erro, e acusar como erro fez a conferência pedir para
         "acertar" alunos que estavam certos. Só entra aqui o outro lado, o
         extrato MAIOR, que é lançamento que não chegou ao saldo. */
      if(esperado>atual)achados.push({tipo:'aviso',a,campo:c,atual,esperado,
        txt:CAMPO_LABEL[c]+' de '+a.nome+': o extrato soma '+fmtCred(esperado)+', mais que o saldo ('+fmtCred(atual)+'). '
           +'Vale abrir o extrato dele para ver o que entrou e não chegou ao saldo. Ajuste no cadastro, se for o caso.'});
    });
    // presença sem débito e débito sem presença
    const pres=presencasDe(a.id);
    const refs=new Set(movsDe(a.id).map(m=>m.ref).filter(Boolean));
    /* Presença fantasma: o extrato já devolveu o crédito daquela aula (você
       desfez ou desmarcou), mas a linha voltou. É a assinatura do defeito que
       deixava a remoção só no aparelho — a soma do extrato para aquela aula dá
       zero e mesmo assim a presença está lá. Marcada de novo depois somaria −1,
       então só o zero exato é fantasma. */
    const porRef={};
    movsDe(a.id).forEach(m=>{if(m.ref)porRef[m.ref]=(porRef[m.ref]||0)+(Number(m.delta)||0);});
    const fantasmas=pres.filter(p=>p.k&&porRef[p.k]!==undefined&&porRef[p.k]===0);
    if(fantasmas.length)achados.push({tipo:'fantasma',a,chaves:fantasmas.map(p=>p.k),
      txt:a.nome+': '+fantasmas.length+' aula(s) que você desfez voltaram para a lista. O crédito já foi devolvido, então a aula está sobrando — apagar não mexe em saldo.'});
    const semDeb=pres.filter(p=>p.k&&!refs.has(p.k));
    if(semDeb.length)achados.push({tipo:'aviso',a,
      txt:a.nome+': '+semDeb.length+' presença(s) sem débito no extrato. Normal para aulas anteriores ao extrato começar.'});
    const torto=devolucoesTortas(a,pres);
    if(torto.length){
      const resumo={};torto.forEach(t=>{resumo[t.campo]=(resumo[t.campo]||0)+t.resto;});
      const partes=Object.keys(resumo).filter(cp=>resumo[cp]).map(cp=>CAMPO_LABEL[cp]+' '+(resumo[cp]>0?'+':'')+fmtCred(resumo[cp]));
      achados.push({tipo:'estorno',a,itens:torto,
        txt:a.nome+': '+torto.length+' devolução(ões) que não fecham com o que saiu ('+partes.join(', ')+'). A aula mudou de tipo ou de duração entre marcar e desmarcar, e o crédito voltou no saldo errado. Acertar deixa cada par em zero.'});
    }
    // desconto por reposição: teto do mês, desconto esquecido e vencida ainda no saldo
    /* Sobra do tempo em que o app abatia reposição sozinho. As reposições já
       saíram do saldo, mas o desconto nunca virou dinheiro. Fica como aviso
       para você resolver na conversa — o app não mexe nisso. */
    if(a.descontoMes&&Number(a.descontoMes.valor)>0)achados.push({tipo:'aviso',a,
      txt:a.nome+': ficou '+fmt(a.descontoMes.valor||0)+' de desconto guardado de '+(a.descontoMes.mes||'antes')+', do tempo em que o app abatia reposição sozinho. '
         +fmtCred(a.descontoMes.qtd||0)+' reposição(ões) já saíram do saldo dele. Resolva direto com o aluno.'});
    const venc=reposVencidas(a);
    if(venc>0)achados.push({tipo:'aviso',a,
      txt:a.nome+': '+fmtCred(venc)+' reposição(ões) já passaram de 4 meses e ainda contam no saldo — abra o app uma vez no mês novo para a virada rodar.'});
    /* Locação gravada como aula: até 08/10, escolher o cliente no horário
       trocava o tipo para "aula", e o ✓ descontava do pacote em vez das horas
       de locação. Só lista, para o João conferir; nada é alterado aqui. */
    const soLocacao=perfilDe(a)==='locacao'||(!(Number(a.plano)||0)&&!(Number(a.planoGrupo)||0)
      &&(saldo(a,'locCred')!==0||movsDe(a.id).some(m=>m.campo==='locCred')));
    if(soLocacao){
      const hojeK=dKey(new Date()),ehAulaPres=p=>!ehMarca(p)&&['aula','grupo','reposicao'].includes(p.tipo||p.modo||'aula');
      const presAula=presencasDe(a.id).filter(ehAulaPres).sort((x,y)=>String(x.data).localeCompare(String(y.data)));
      const ag=DB.agenda||{},ehAulaAg=e=>e.alunoId===a.id&&['aula','grupo','personal'].includes(e.tipo);
      const marc=(ag.fixos||[]).filter(f=>ehAulaAg(f)&&(!f.ate||f.ate>=hojeK)).length+(ag.eventos||[]).filter(e=>ehAulaAg(e)&&e.data>=hojeK).length;
      if(presAula.length||marc){
        const datas=presAula.slice(-5).map(p=>String(p.data||'').split('-').reverse().slice(0,2).join('/')+(p.hora&&p.hora!=='—'?' '+p.hora:''));
        achados.push({tipo:'aviso',a,
          txt:a.nome+' é cliente de locação, mas '+(presAula.length?'tem '+presAula.length+' aula(s) com ✓ descontada(s) do pacote ('+datas.join(', ')+(presAula.length>5?'…':'')+')':'')
             +(presAula.length&&marc?' e ':'')+(marc?marc+' marcação(ões) futura(s) como aula':'')
             +'. Pode ser locação gravada como aula. Confira na agenda e, se for o caso, ajuste no cadastro.'});
      }
    }
    /* Horário do aluno escrito como locação mas salvo como aula/grupo, no mês
       aberto: a contagem já trata como locação, mas o ✓ desconta crédito de
       aula. Só lista; quem muda o tipo é o João. */
    {
      const mk=monthKey(),[an,me]=mk.split('-').map(Number),fim=new Date(an,me,0).getDate(),quais=[];
      comIndiceAgenda(()=>{for(let d=1;d<=fim;d++){const dt=new Date(an,me-1,d,12);HORAS.forEach(h=>entriesFor(dt,h).forEach(e=>{
        if(e.alunoId===a.id&&e.tipo!=='locacao'&&ehLocacao(e))quais.push(String(d).padStart(2,'0')+'/'+String(me).padStart(2,'0')+' '+h);}));}});
      if(quais.length)achados.push({tipo:'aviso',a,
        txt:a.nome+' tem '+quais.length+' horário(s) neste mês escrito(s) como locação, mas salvo(s) como aula ('+quais.slice(0,4).join(', ')+(quais.length>4?'…':'')+'). '
           +'Eles já contam como locação no Início, mas o ✓ desconta crédito de aula, não hora de locação. Se for locação, mude o tipo para Locação no horário.'});
    }
    /* Aula em grupo da família com presença de um e não do outro, no mês
       aberto. Só lista: pode ser que só um tenha ido. Olhada pelo pagador,
       para a família aparecer uma vez só. */
    if(!ehDependenteFamilia(a)&&dependentesFamilia(a).length){
      const membros=[a].concat(dependentesFamilia(a)),mk=monthKey(),ids=new Set(membros.map(x=>x.id));
      const pres=(DB.presencas||[]).filter(p=>ids.has(p.alunoId)&&!ehMarca(p)&&(p.tipo||p.modo)==='grupo'&&String(p.data||'').indexOf(mk)===0);
      const vistos=new Set(),difs=[];
      pres.forEach(p=>{
        const ch=p.data+'|'+p.hora;if(vistos.has(ch))return;vistos.add(ch);
        const com=new Set(pres.filter(q=>q.data===p.data&&q.hora===p.hora).map(q=>q.alunoId));
        // só conta quem estava neste horário (marcação própria ou nome escrito nele), como no ✓
        const [an,me,di]=String(p.data).split('-').map(Number),evs=entriesFor(new Date(an,me-1,di,12),p.hora);
        const sem=membros.filter(m=>!com.has(m.id)&&ehAtivoAluno(m)&&familiarNoHorario(evs,m));
        if(sem.length&&com.size)difs.push(p.data.split('-').reverse().slice(0,2).join('/')+' '+p.hora+' (sem ✓: '+sem.map(m=>m.nome.split(' ')[0]).join(', ')+')');
      });
      if(difs.length)achados.push({tipo:'aviso',a,
        txt:'Família de '+a.nome+': '+difs.length+' aula(s) em grupo neste mês com presença de um e não do outro: '+difs.slice(0,5).join('; ')+(difs.length>5?'…':'')
           +'. Se fizeram juntos, marque o ✓ que falta na agenda.'});
    }
    /* Aluno inativo com horário na agenda depois de hoje: essas aulas seguem
       contando no Início, no gráfico e na ocupação. Só lista (19/10). Ao
       inativar, o app já pergunta se encerra; isto pega quem ficou de antes
       ou quem respondeu "deixar como está". */
    if(!ehAtivoAluno(a)){
      const {fx,ev}=agendaFuturaDoAluno(a);
      if(fx.length||ev.length){
        const quais=fx.slice(0,4).map(f=>DIAS[f.dia]+' '+f.hora).concat(ev.slice(0,Math.max(0,4-fx.length)).map(e=>e.data.split('-').reverse().slice(0,2).join('/')+' '+e.hora));
        achados.push({tipo:'aviso',a,
          txt:a.nome+' está inativo, mas ainda tem '+(fx.length?fx.length+' horário(s) fixo(s)':'')+(fx.length&&ev.length?' e ':'')+(ev.length?ev.length+' aula(s) marcada(s)':'')
             +' na agenda depois de hoje ('+quais.join(', ')+((fx.length+ev.length)>4?'…':'')+'). Essas aulas entram na conta do Início e do gráfico. '
             +'Se ele saiu mesmo, encerre esses horários na agenda.'});
      }
    }
    // dois cadastros ativos com o mesmo nome (aula vai para um, o app usa o outro)
    const gemeos=DB.alunos.filter(x=>x.id!==a.id&&ativoNaAgenda(x)&&normNome(x.nome)===normNome(a.nome));
    if(ativoNaAgenda(a)&&gemeos.length){
      const comApp=[a].concat(gemeos).filter(x=>temAppAprovado(x)===true);
      achados.push({tipo:'aviso',a,txt:'Há '+(gemeos.length+1)+' cadastros ativos com o nome '+a.nome+' (cód. '+[a].concat(gemeos).map(x=>x.codigo||'—').join(', ')+'). '
        +(comApp.length===1?'O app do aluno usa o cód. '+comApp[0].codigo+': as aulas ligadas ao outro aparecem para ele como "Reserva". ':'Aula ligada a um cadastro não aparece no app do outro. ')
        +'Vale deixar só um ativo (Alunos → ficha → inativar o que sobra).'});
    }
    /* Cancelou pelo app e a aula foi marcada de novo no mesmo dia e hora: o
       app do aluno anterior a 20/10 guardava o cancelamento para sempre e
       mostrava "Reserva" no lugar de "Sua aula". Só lista. */
    const recriadas=(DB.respostasReservas||[]).filter(r=>r.estado==='cancelado'&&String(r.codigo||'')===String(a.codigo||'')&&r.data>=dKey(new Date())
      &&entriesFor(new Date(r.data+'T12:00:00'),r.hora).some(e=>String(codigoDaEntrada(e)||'')===String(a.codigo||'')));
    if(recriadas.length)achados.push({tipo:'aviso',a,
      txt:a.nome+' cancelou pelo app '+recriadas.map(r=>r.data.split('-').reverse().slice(0,2).join('/')+' '+r.hora).join(', ')+' e a aula foi marcada de novo nesse horário. '
        +'No app dele pode aparecer "Reserva" no lugar de "Sua aula" até ele abrir o app atualizado (fechar e abrir de novo).'});
    // horários com o nome dele que o app dele não mostra como dele
    const nv=horariosQueOAlunoNaoVe(a);
    if(nv.length)achados.push({tipo:'aviso',a,
      txt:nv.length+' horário(s) com o nome de '+a.nome+' não aparecem como aula dele no app ('+nv.slice(0,4).map(h=>h.quando+': '+h.motivo).join('; ')+(nv.length>4?'…':'')+'). '
        +'No app ele vê "Reserva". Para ligar: Agenda → botão 🔗 vincular.'});
    // mensalidade contra o plano
    const p=Number(a.plano)||0, pg=Number(a.planoGrupo)||0;
    if(!temFamilia(a)&&(p>0||pg>0)){
      const esp=p*(Number(a.valorAula)||160)+(pg>0?pg*grupoPrecoAula(a.grupoTipo||'Dupla'):0);
      const m=Number(a.mensalidade)||0;
      if(esp>0&&Math.abs(esp-m)>1)achados.push({tipo:'aviso',a,
        txt:'Mensalidade de '+a.nome+': cadastrada '+fmt(m)+', mas o plano dá '+fmt(esp)+'.'});
    }
    // mensalidade contra a agenda do mês
    const g=agendaDoMes(a);
    if(!temFamilia(a)&&g.total>0&&g.valor!==(Number(a.mensalidade)||0))achados.push({tipo:'aviso',a,
      txt:'Agenda de '+a.nome+': '+g.total+' aula(s) dão '+fmt(g.valor)+', a mensalidade é '+fmt(Number(a.mensalidade)||0)+'.'});
    // DUPLICIDADE 1: mais de uma mensalidade lançada no mesmo mês
    const mens=mensalidadesDoMes(a);
    if(mens.length>1&&!(a.pagamentosExatos&&a.pagamentosExatos[monthKey()]))achados.push({tipo:'dup',a,
      txt:'COBRANÇA DUPLICADA: '+a.nome+' tem '+mens.length+' mensalidades lançadas neste mês ('+mens.map(l=>fmt(l.valor)).join(' + ')+'). Se foi engano, apague a repetida na Caixa.'});
    // DUPLICIDADE 2: renovação de créditos repetida no mês
    const rn=renovacoesLancadasNoMes(a);
    if(rn.length>1)achados.push({tipo:'dup',a,
      txt:'CRÉDITOS DUPLICADOS: '+a.nome+' foi renovado '+rn.length+'x neste mês, somando '+fmtCred(rn.reduce((t,x)=>t+(Number(x.delta)||0),0))+' crédito(s). O plano dele é de '+(Number(a.plano)||0)+'.'});
    // DUPLICIDADE 3: duas presenças no mesmo dia e hora
    const vistos={},dupPres=[];
    presencasDe(a.id).forEach(p=>{
      const ch=String(p.data||'')+'|'+String(p.hora||'');
      if(p.hora&&p.hora!=='—'){ if(vistos[ch])dupPres.push(ch); else vistos[ch]=1; }
    });
    if(dupPres.length)achados.push({tipo:'dup',a,
      txt:'AULA DUPLICADA: '+a.nome+' tem duas presenças no mesmo horário ('+dupPres.slice(0,3).map(x=>x.split('|')[0].split('-').reverse().join('/')+' '+x.split('|')[1]).join(', ')+'). Cada uma descontou um crédito.'});
    /* Repetida de outro jeito: a mesma aula lançada pelo cartão E marcada na
       agenda. Não bate data+hora (a do cartão não tem hora), então a checagem
       de cima nunca via. Ela já saiu do histórico e do fechamento sozinha; o
       que sobra é o crédito descontado duas vezes, e isso é ele quem resolve —
       em Aulas do aluno, no fim da lista. */
    const dm=dupsManuaisDe(a.id);
    if(dm.length)achados.push({tipo:'dup',a,
      txt:'AULA REPETIDA: '+a.nome+' tem '+dm.length+' aula(s) lançada(s) pelo cartão no mesmo dia de uma aula que já estava marcada na agenda ('
         +dm.slice(0,3).map(p=>String(p.data||'').split('-').reverse().join('/')).join(', ')+'). '
         +'Já não contam no histórico nem no fechamento, mas o crédito saiu duas vezes. Abra 📅 Aulas no cartão dele para apagar e devolver.'});
  return achados;
}
function conferirNumeros(){
  const box=document.getElementById('conf-box');if(!box)return;
  soEsteFerr('conf-box');
  const achados=[];
  (DB.alunos||[]).forEach(a=>{achadosDoAluno(a).forEach(x=>achados.push(x));});
  // DUPLICIDADE 4: lançamentos idênticos no mesmo dia (possível toque duplo)
  const porChave={};
  (DB.lancamentos||[]).filter(l=>l.mes===monthKey()&&l.valor>0).forEach(l=>{
    const ch=String(l.desc||'')+'|'+l.valor+'|'+String(l.data||'');
    (porChave[ch]=porChave[ch]||[]).push(l);
  });
  Object.keys(porChave).forEach(ch=>{
    const g2=porChave[ch];
    if(g2.length>1)achados.push({tipo:'dup',a:{nome:g2[0].desc||'Caixa'},
      txt:'LANÇAMENTO REPETIDO: '+g2.length+'x "'+(g2[0].desc||'')+'" de '+fmt(g2[0].valor)+' no mesmo dia ('+String(g2[0].data||'').split('-').reverse().join('/')+'). Confira na Caixa se não foi toque duplo.'});
  });
  // "a receber" do painel contra a soma aluno a aluno
  const soma=(DB.alunos||[]).filter(a=>pendenteDoFechamento(a,monthKey()))
    .reduce((s,a)=>s+(saldoMensalidade(a)),0);
  const cab='<div class="cons info"><h4><span>🔎</span>Esta tela não altera nada</h4>'
    +'<p>Ela só mostra. Nenhum botão aqui mexe em crédito, saldo ou aula — quando algo precisar ser acertado, você acerta no cadastro do aluno.</p></div>'
    +'<div class="cons info"><h4><span>💰</span>A receber</h4><p>Somando aluno por aluno: <b>'+fmt(soma)+'</b>. É o mesmo número que o painel mostra.</p></div>'
    +tabelaDoMes();
  if(!achados.length){box.innerHTML=cab+'<div class="cons good"><h4><span>✅</span>Tudo confere</h4><p>Nenhuma divergência entre saldos, extrato, planos e agenda — e nenhuma cobrança, crédito ou aula duplicada.</p></div>';return;}
  window._conf=achados;
  box.innerHTML=cab+achados.map((x,i)=>
    '<div class="cons '+((x.tipo==='saldo'||x.tipo==='dup'||x.tipo==='fantasma'||x.tipo==='estorno')?'bad':'warn')+'"><h4><span>'+(x.tipo==='saldo'?'⚠️':(x.tipo==='dup'?'🔁':(x.tipo==='fantasma'?'👻':(x.tipo==='estorno'?'↩️':'📋'))))+'</span>'+esc(x.a.nome)+'</h4>'
    +'<p>'+esc(x.txt)
    +'</p></div>').join('');
}
/* ===== Ferramentas do Financeiro: uma de cada vez =====
   Cada botão escreve o resultado numa caixa embaixo da grade. Antes elas se
   empilhavam (conexão + conferência + versões…) e a tela virava um rolo.
   Agora abrir uma fecha as outras, e tocar de novo na mesma fecha ela. */
/* Domingo: novas reservas da quadra somente para locação. Marcações antigas
   continuam visíveis e podem ser canceladas; bloqueios de manutenção continuam. */
function atividadePermitidaNoDia(date,tipo){
  return date.getDay()!==0||['locacao','bloqueio','pessoal'].includes(tipo);
}
const FERR_BOXES=['teste-box','arq-box','espaco-box','conf-box','versoes-box','rel-box','pu-box','esc-box'];
let ferrAberto='';
function soEsteFerr(box){
  FERR_BOXES.forEach(b=>{if(b!==box){const e=document.getElementById(b);if(e)e.innerHTML='';}});
  ferrAberto=box;
  document.querySelectorAll('.ferr-grid button[data-box]').forEach(bt=>bt.classList.toggle('on',bt.dataset.box===box));
}
function abrirFerr(box,fn){
  const el=document.getElementById(box);
  if(ferrAberto===box&&el&&el.innerHTML.trim()){          // tocou de novo: fecha
    el.innerHTML='';ferrAberto='';
    document.querySelectorAll('.ferr-grid button[data-box]').forEach(bt=>bt.classList.remove('on'));
    return;
  }
  soEsteFerr(box);
  try{fn();}catch(e){console.warn(e);}
  setTimeout(()=>{const e=document.getElementById(box);if(e&&e.scrollIntoView)e.scrollIntoView({behavior:'smooth',block:'start'});},80);
}

/* ===== Resumo para o Escritório JV =====
   O Escritório JV (os agentes de IA, em outro endereço) não lê este banco. A
   ponte é este resumo: sai das mesmas contas da tela Início — mensalidade por
   competência (pendenteDoFechamento/saldoMensalidade), vencimento (vencDe),
   aula além do pacote (devidoExtra*), reposição por idade (reposPorIdade) —
   sempre no mês de hoje, não no mês que estiver aberto na tela. Dependente de
   família não entra: quem paga é o responsável. Só lê; não muda nenhum dado.
   Leva primeiro nome + inicial do sobrenome; o telefone vai para o envio
   revisado no Escritório, que não o repassa à IA. */
const ESCRITORIO_URL='https://escritorio-jv.joaovictorteniscoach.chatgpt.site/#ferramentas';
function nomeCurtoEscritorio(n){
  const p=String(n||'').trim().split(/\s+/).filter(Boolean);
  if(!p.length)return 'Sem nome';
  return (p.length>1?p[0]+' '+p[p.length-1].charAt(0)+'.':p[0]).slice(0,60);
}
function refEscritorio(a){return String(a&&a.id||'').replace(/[^A-Za-z0-9_.:-]/g,'_').slice(0,64)||'sem-id';}
function foneEscritorio(a){const f=foneWhats(a&&a.tel);return /^\d{10,15}$/.test(f)?f:'';}
function mesAnteriorDe(mk){const p=mk.split('-').map(Number),d=new Date(p[0],p[1]-2,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
function resumoParaEscritorio(){
  const mk=mesReal(), alunos=DB.alunos||[], ativos=alunos.filter(ehAtivoAluno);
  const cent=v=>Math.round((Number(v)||0)*100)/100;
  // mesma regra das Cobranças pendentes do Início (pendenteDoFechamento: sem dependente, inativo ou torneio)
  const cobrancas=alunos.filter(a=>pendenteDoFechamento(a,mk)).map(a=>({a,s:situacaoMensalidade(a,mk),falta:saldoMensalidade(a,mk)}))
  .filter(x=>x.falta>0).map(x=>({
    ref:refEscritorio(x.a),nome:nomeCurtoEscritorio(x.a.nome),valor:cent(x.falta),
    situacao:x.s.status==='parcial'?'parcial':'pendente',diasParaVencer:vencDe(x.a),
    familia:dependentesFamilia(x.a).length>0,telefone:foneEscritorio(x.a)
  })).sort((x,y)=>(x.diasParaVencer===null?999:x.diasParaVencer)-(y.diasParaVencer===null?999:y.diasParaVencer));
  const extras=titularesUnicos(alunos,'creditos').filter(a=>saldo(a,'creditos')<0||saldo(a,'credGrupo')<0).map(a=>{
    const pag=pagadorFamilia(a);
    return {ref:refEscritorio(a),nome:nomeCurtoEscritorio(a.nome),
      aulas:Math.ceil(-Math.min(0,saldo(a,'creditos')))+Math.ceil(-Math.min(0,saldo(a,'credGrupo'))),
      valor:cent(devidoExtraPart(a)+devidoExtraGrupo(a)),
      pagador:pag&&pag.id!==a.id?nomeCurtoEscritorio(pag.nome):'',telefone:foneEscritorio(pag)};
  }).filter(x=>x.aulas>0);   // valor 0 = preço da aula não cadastrado; vai assim, o Escritório avisa
  const reposicoes=ativos.map(a=>({a,r:reposPorIdade(a,mk)})).filter(x=>x.r.validas>0).map(x=>({
    ref:refEscritorio(x.a),nome:nomeCurtoEscritorio(x.a.nome),quantidade:x.r.validas,
    vencendoEsteMes:x.r.vencendo,telefone:foneEscritorio(pagadorFamilia(x.a))
  }));
  const receitas=m=>(DB.lancamentos||[]).filter(l=>l.mes===m&&Number(l.valor)>0).reduce((t,l)=>t+Number(l.valor),0);
  let livres=0;try{livres=horariosLivresSemana(new Date()).out.reduce((t,o)=>t+o.livres.length,0);}catch(e){}
  const avisos=[];
  const V=viradaPendente();
  if(V)avisos.push('O mês virou ('+V.de+' → '+V.para+') e a renovação ainda não foi feita no app: a situação das mensalidades pode estar desatualizada.');
  const venc=cobrancas.filter(c=>c.diasParaVencer!==null&&c.diasParaVencer<0);
  return {formato:'jv-escritorio-resumo',versao:1,geradoEm:new Date().toISOString(),appVersao:VERSAO,mes:mk,
    totais:{alunosAtivos:ativos.length,mensalidadesPendentes:cobrancas.length,valorPendente:cent(cobrancas.reduce((t,c)=>t+c.valor,0)),
      vencidas:venc.length,valorVencido:cent(venc.reduce((t,c)=>t+c.valor,0)),
      alunosComExtra:extras.length,valorExtras:cent(extras.reduce((t,x)=>t+x.valor,0)),
      reposicoes:reposicoes.reduce((t,x)=>t+x.quantidade,0),alunosComReposicao:reposicoes.length,
      reposicoesVencendo:reposicoes.reduce((t,x)=>t+x.vencendoEsteMes,0),
      receitasDoMes:cent(receitas(mk)),receitasMesAnterior:cent(receitas(mesAnteriorDe(mk))),
      meta:cent(DB.meta),horariosLivresSemana:livres},
    cobrancas,extras,reposicoes,avisos};
}
function abrirResumoEscritorio(){
  const box=document.getElementById('esc-box');if(!box)return;
  const R=resumoParaEscritorio(),T=R.totais;
  box.innerHTML='<div class="cons info"><h4><span>🏢</span>Resumo para o Escritório JV</h4>'
    +'<p>Os agentes do Escritório não leem este banco. Copie o resumo e cole lá em <b>Minhas ferramentas → Dados da academia</b>. <b>Só leitura:</b> nada muda aqui.</p>'
    +'<p>'+T.mensalidadesPendentes+' mensalidade(s) em aberto ('+fmt(T.valorPendente)+'), '+T.vencidas+' vencida(s) · '
    +T.alunosComExtra+' com aula além do pacote · '+fmtCred(T.reposicoes)+' reposição(ões) válidas</p>'
    +R.avisos.map(a=>'<p><b>⚠️ '+esc(a)+'</b></p>').join('')
    +'<p class="hint">Vai: primeiro nome e inicial do sobrenome, valores do mês de hoje, telefone de quem paga (o Escritório não passa o telefone para a IA). Dependentes de família entram pelo responsável. Copie de novo depois de receber pagamentos.</p>'
    +'<div class="backup-row"><button class="btn btn-clay" onclick="copiarResumoEscritorio()">📋 Copiar resumo</button>'
    +'<a class="btn btn-ghost" href="'+ESCRITORIO_URL+'" target="_blank" rel="noopener">Abrir o Escritório</a></div>'
    +'<textarea id="esc-texto" readonly rows="4" style="display:none;width:100%;margin-top:8px;font-size:12px"></textarea></div>';
}
async function copiarResumoEscritorio(){
  const txt=JSON.stringify(resumoParaEscritorio());
  try{await navigator.clipboard.writeText(txt);toast('📋 Resumo copiado — cole no Escritório JV, em Dados da academia');}
  catch(e){
    const t=document.getElementById('esc-texto');
    if(t){t.value=txt;t.style.display='block';t.focus();t.select();}
    toast('Selecione o texto abaixo e copie');
  }
}
/* ===== Relatório de aulas (PDF): os últimos 3 meses, aluno por aluno =====
   Para conferir fora do app: em cada mês, quanto foi pago, quantas aulas
   entraram (renovação), quantas foram feitas, faltas, reposições ganhas e
   usadas; e hoje, o saldo de cada um conferido contra o extrato. No fim, a
   lista do que parece errado — com o mês em que aconteceu.
   Tudo sai das mesmas contas do fechamento e do "Conferir números". Nada é
   alterado: o relatório só lê. */
function relPagoNoMes(a,mk){
  const alvo='Mensalidade · '+a.nome;
  const ls=(DB.lancamentos||[]).filter(l=>l.mes===mk&&l.cat==='mensalidade'&&Number(l.valor)>0&&(l.alunoId===a.id||l.desc===alvo));
  if(a.pagamentosExatos&&a.pagamentosExatos[mk])return {valor:situacaoMensalidade(a,mk).recebido,n:pagamentosMensalidade(a,mk).length};
  return {valor:ls.reduce((t,l)=>t+(Number(l.valor)||0),0),n:ls.length};
}
function relMes(a,mk){
  const c=fcConciliacao(a,mk), pg=relPagoNoMes(a,mk), agora=new Date();
  const aulas=fcAulasDoMes(a,mk);
  const soma=l=>l.reduce((t,x)=>t+(Number(x.custo)||0),0);
  const passadas=aulas.filter(x=>aulaJaAconteceu(x,agora));
  const futuras=aulas.filter(x=>!aulaJaAconteceu(x,agora));
  const normais=passadas.filter(x=>x.tipo!=='reposicao'), repFeitas=passadas.filter(x=>x.tipo==='reposicao');
  const rm=movsDe(a.id,'repos').filter(m=>mesDoTs(m.ts)===mk&&m.ref!=='resumo');
  const ganhas=rm.filter(m=>m.delta>0).reduce((t,m)=>t+m.delta,0);
  const vencidas=-rm.filter(m=>m.delta<0&&/vencida/i.test(m.motivo||'')).reduce((t,m)=>t+m.delta,0);
  const descont=-rm.filter(m=>m.delta<0&&/descontada/i.test(m.motivo||'')).reduce((t,m)=>t+m.delta,0);
  const saidas=-rm.filter(m=>m.delta<0).reduce((t,m)=>t+m.delta,0);
  const nRenov=movsDe(a.id,'creditos').filter(x=>String(x.motivo||'').indexOf('Renovação do mês')===0&&mesDoTs(x.ts)===mk).length;
  const pagas=c.renovado+c.renovadoGrp;
  const feitas=soma(normais);
  /* Aula registrada no mês cujo crédito nunca saiu: a presença existe, mas
     nenhuma linha do extrato aponta para ela. Antes do extrato existir é
     normal; dentro dos meses do relatório é aula que não descontou. */
  const refs=new Set(movsDe(a.id).map(m=>m.ref).filter(Boolean));
  const semDebito=(DB.presencas||[]).filter(p=>p.alunoId===a.id&&String(p.data||'').indexOf(mk)===0&&p.k&&!ehAvisou(p)
    &&(p.tipo||p.modo)!=='torneio'&&(p.tipo||p.modo)!=='locacao'&&!refs.has(p.k)).length;
  return {mk,pago:pg.valor,nPag:pg.n,pagas,nRenov,semDebito,
    feitas,confirmadas:soma(normais.filter(x=>x.marcada)),semConf:soma(normais.filter(x=>!x.marcada)),
    repFeitas:soma(repFeitas),aFazer:soma(futuras),faltas:c.faltas,avisados:c.avisados,
    ganhas,usadas:saidas-vencidas-descont,vencidas,descont,
    saldo:pagas-feitas-c.faltas};
}
function relAtual(a){
  const ext=c=>saldoPeloExtrato(a,c);
  const semData=lotesRepos(a).filter(l=>!l.mes).reduce((t,l)=>t+l.qtd,0);
  return {creditos:saldo(a,'creditos'),grupo:saldo(a,'credGrupo'),repos:saldo(a,'repos'),
    validas:reposValidas(a),vencendo:reposVencendo(a),vencidas:reposVencidas(a),semData,
    extCred:ext('creditos'),extGrupo:ext('credGrupo'),extRepos:ext('repos'),
    resumido:movsDe(a.id).some(m=>m.ref==='resumo')};
}
/* O que parece errado, mês a mês. Nada aqui é corrigido: é a lista para você
   olhar o extrato do aluno e decidir. */
function relAchados(a,M,atual,mesAtual){
  const out=[];const nomeM=mk=>MESES[Number(mk.split('-')[1])-1];
  M.forEach(m=>{
    const passado=m.mk<mesAtual;
    if(m.nRenov>1)out.push(nomeM(m.mk)+': créditos renovados '+m.nRenov+' vezes no mesmo mês (somam '+fmtCred(m.pagas)+').');
    if(m.nPag>1&&!(a.pagamentosExatos&&a.pagamentosExatos[m.mk]))out.push(nomeM(m.mk)+': '+m.nPag+' mensalidades lançadas no mesmo mês ('+fmtRs(m.pago)+').');
    if(m.pago>0&&!m.nRenov&&((Number(a.plano)||0)+(Number(a.planoGrupo)||0))>0)out.push(nomeM(m.mk)+': pagou '+fmtRs(m.pago)+' mas não há renovação de créditos registrada no mês.');
    if(!ehDependenteFamilia(a)&&passado&&m.nRenov&&!m.pago&&ehAtivoAluno(a))out.push(nomeM(m.mk)+': créditos renovados, mas nenhuma mensalidade lançada no mês.');
    if(passado&&m.pagas>0&&m.feitas+m.faltas>m.pagas)out.push(nomeM(m.mk)+': fez '+fmtCred(m.feitas+m.faltas)+' aula(s) (com faltas) para '+fmtCred(m.pagas)+' paga(s) — '+fmtCred(m.feitas+m.faltas-m.pagas)+' além do pacote: foram cobradas como extra?');
    if(m.semDebito>0)out.push(nomeM(m.mk)+': '+m.semDebito+' aula(s) registrada(s) sem desconto de crédito no extrato — o crédito pode não ter saído.');
    if(passado&&m.semConf>0)out.push(nomeM(m.mk)+': '+fmtCred(m.semConf)+' aula(s) da agenda sem confirmação — conferir se aconteceram.');
  });
  if(atual.extCred>atual.creditos)out.push('Hoje: o extrato de créditos soma '+fmtCred(atual.extCred)+', mais que o saldo ('+fmtCred(atual.creditos)+').');
  if(atual.extRepos>atual.repos)out.push('Hoje: o extrato de reposições soma '+fmtCred(atual.extRepos)+', mais que o saldo ('+fmtCred(atual.repos)+').');
  if(atual.semData>0)out.push('Hoje: '+fmtCred(atual.semData)+' reposição(ões) de antes do extrato começar — sem data, não dá para saber de que mês são nem conferir.');
  if(atual.vencidas>0)out.push('Hoje: '+fmtCred(atual.vencidas)+' reposição(ões) com mais de 4 meses ainda no saldo.');
  achadosDoAluno(a).forEach(x=>{
    const t=String(x.txt||'');
    if(/extrato soma|passaram de 4 meses|presença\(s\) sem débito/.test(t))return;   // já entrou acima, mês a mês
    out.push(t);
  });
  return out;
}
function relDados(){
  const meses=ultimosMeses(3), mesAtual=mesReal();
  const alunos=(DB.alunos||[]).map(a=>{
    const M=meses.map(mk=>relMes(a,mk)), atual=relAtual(a);
    const mexeu=M.some(m=>m.pago||m.pagas||m.feitas||m.repFeitas||m.faltas||m.ganhas||m.usadas);
    return {a,M,atual,ativo:ehAtivoAluno(a),mexeu};
  }).filter(x=>x.ativo||x.mexeu).sort((x,y)=>x.a.nome.localeCompare(y.a.nome));
  alunos.forEach(x=>{x.erros=relAchados(x.a,x.M,x.atual,mesAtual);});
  return {meses,mesAtual,alunos};
}
/* jsPDF com a fonte padrão não tem emoji nem alguns símbolos: troca antes. */
function pdfTxt(s){
  return String(s==null?'':s).replace(/→/g,'->').replace(/[−–—]/g,'-').replace(/✓/g,'(v)').replace(/[•●]/g,'-')
    .replace(/[\u{1F000}-\u{1FFFF}☀-➿️‍]/gu,'').replace(/\s+/g,' ').trim();
}
async function gerarRelatorioPDF(){
  toast('Preparando o relatório…');
  try{if(!window.jspdf)await libLocalOuCdn('lib/jspdf.umd.min.js','https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');}
  catch(e){toast('Sem internet para gerar o PDF agora');return;}
  /* O PDF é para você guardar: sai sempre com os valores de verdade, mesmo
     com o olho fechado (fmt() trocaria por R$ ••••). A tela continua
     respeitando o olho. */
  const _olho=hideVals;hideVals=false;let R;
  try{R=relDados();}finally{hideVals=_olho;}
  const {jsPDF}=window.jspdf;const pdf=new jsPDF('l','mm','a4');
  const PW=pdf.internal.pageSize.getWidth(), PH=pdf.internal.pageSize.getHeight(), MG=10;
  const SB=temaAtual()!=='classico';   // relatório no tema: Saibro com bolinha ou Verde clássico
  const VERDE=SB?[16,30,24]:[11,60,43], OURO=SB?[194,88,46]:[201,162,39], CINZA=[110,104,94];
  const nomeM=mk=>MESES[Number(mk.split('-')[1])-1]+' '+mk.split('-')[0];
  const hoje=new Date(), dataBR=String(hoje.getDate()).padStart(2,'0')+'/'+String(hoje.getMonth()+1).padStart(2,'0')+'/'+hoje.getFullYear();
  let y=MG;
  const cabecalho=(titulo,sub)=>{
    pdf.setFillColor(...VERDE);pdf.rect(0,0,PW,20,'F');
    pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(13);
    pdf.text(pdfTxt('Academia João Victor Tênis · '+titulo),MG,9);
    pdf.setFont('helvetica','normal');pdf.setFontSize(8.5);pdf.text(pdfTxt(sub),MG,15);
    pdf.text(pdfTxt('Gerado em '+dataBR),PW-MG,15,{align:'right'});
    y=26;pdf.setTextColor(30,30,30);
  };
  const rodapes=()=>{
    const n=pdf.getNumberOfPages();
    for(let i=1;i<=n;i++){pdf.setPage(i);pdf.setFontSize(7);pdf.setTextColor(...CINZA);
      pdf.text('Página '+i+' de '+n,PW-MG,PH-5,{align:'right'});
      pdf.text(pdfTxt('Só leitura: este relatório não altera nenhum dado do app.'),MG,PH-5);}
  };
  /* Tabela simples: cabeçalho repetido a cada página, linhas zebradas. */
  const tabela=(cols,linhas,tituloPag,subPag)=>{
    const total=cols.reduce((t,c)=>t+c.w,0), esc=(PW-2*MG)/total;
    const desenhaCab=()=>{
      pdf.setFillColor(234,226,207);pdf.rect(MG,y,PW-2*MG,8,'F');
      pdf.setFont('helvetica','bold');pdf.setFontSize(7.2);pdf.setTextColor(40,40,40);
      let x=MG;cols.forEach(c=>{const w=c.w*esc;
        const ls=pdf.splitTextToSize(pdfTxt(c.t),w-2);
        pdf.text(ls,c.al==='l'?x+1.5:x+w/2,y+3.2,{align:c.al==='l'?'left':'center',lineHeightFactor:1.05});x+=w;});
      y+=8;pdf.setFont('helvetica','normal');
    };
    desenhaCab();
    linhas.forEach((ln,i)=>{
      if(y>PH-14){pdf.addPage();cabecalho(tituloPag,subPag);desenhaCab();}
      if(i%2===0){pdf.setFillColor(247,244,236);pdf.rect(MG,y,PW-2*MG,6,'F');}
      let x=MG;pdf.setFontSize(7.6);
      cols.forEach((c,j)=>{const w=c.w*esc;const v=ln.cel[j];
        const cor=(ln.cor&&ln.cor[j])||[30,30,30];pdf.setTextColor(...cor);
        pdf.setFont('helvetica',(ln.neg&&ln.neg[j])?'bold':'normal');
        let t=pdfTxt(v);if(pdf.getTextWidth(t)>w-2){while(t.length>1&&pdf.getTextWidth(t+'.')>w-2)t=t.slice(0,-1);t+='.';}
        pdf.text(t,c.al==='l'?x+1.5:x+w/2,y+4.1,{align:c.al==='l'?'left':'center'});x+=w;});
      y+=6;
    });
    pdf.setTextColor(30,30,30);pdf.setFont('helvetica','normal');
  };
  const n=v=>(v===0||v===undefined||v===null)?'-':fmtCred(v);
  const VERM=[160,40,30], VERDE2=[30,110,60];

  /* --- página 1: resumo --- */
  const subGeral=R.meses.map(nomeM).join(' · ')+' · '+R.alunos.length+' aluno(s)';
  cabecalho('Controle de aulas e reposições',subGeral);
  pdf.setFont('helvetica','bold');pdf.setFontSize(11);pdf.text('Resumo dos meses',MG,y+2);y+=7;
  tabela([{t:'Mês',w:40,al:'l'},{t:'Mensalidades recebidas',w:34},{t:'Aulas pagas (renovadas)',w:30},{t:'Aulas feitas',w:24},
          {t:'Reposições feitas',w:24},{t:'Faltas',w:18},{t:'Reposições ganhas',w:24},{t:'Reposições usadas',w:24},{t:'Vencidas',w:18}],
    R.meses.map((mk,k)=>{const S=f=>R.alunos.reduce((t,x)=>t+(x.M[k][f]||0),0);
      return {cel:[nomeM(mk)+(mk===R.mesAtual?' (até hoje)':''),fmtRs(S('pago')),n(S('pagas')),n(S('feitas')),n(S('repFeitas')),n(S('faltas')),n(S('ganhas')),n(S('usadas')),n(S('vencidas'))],neg:[true]};}),
    'Controle de aulas e reposições',subGeral);
  y+=6;
  const comErro=R.alunos.filter(x=>x.erros.length).length;
  pdf.setFontSize(9);pdf.setTextColor(...(comErro?VERM:VERDE2));pdf.setFont('helvetica','bold');
  pdf.text(pdfTxt(comErro?(comErro+' aluno(s) com algo a conferir — veja a lista nas últimas páginas.'):'Nenhuma divergência encontrada nos três meses.'),MG,y);y+=6;
  pdf.setTextColor(...CINZA);pdf.setFont('helvetica','normal');pdf.setFontSize(7.6);
  pdf.splitTextToSize(pdfTxt('Como ler: "Aulas pagas" = créditos que entraram pela renovação do mês. "Feitas" = aulas da agenda que já aconteceram (sem faltas nem avisos), confirmadas ou não. "Saldo do mês" = pagas - feitas - faltas: positivo sobrou (vira reposição na virada); negativo foi além do pacote. Reposições "ganhas" incluem a sobra convertida e as anotadas à mão; "usadas" são as reposições realizadas.'),PW-2*MG).forEach(l=>{pdf.text(l,MG,y);y+=3.8;});

  /* --- uma página por mês --- */
  R.meses.forEach((mk,k)=>{
    const tit='Mês a mês · '+nomeM(mk), sub=mk===R.mesAtual?'Mês atual: "feitas" vai até hoje; "a fazer" é o que ainda está na agenda':'Mês fechado';
    pdf.addPage();cabecalho(tit,sub);
    const cols=[{t:'Aluno',w:46,al:'l'},{t:'Pago (R$)',w:20},{t:'Aulas pagas',w:15},{t:'Feitas',w:13},{t:'Sem confirm.',w:14},
      {t:'Repos. feitas',w:15},{t:'Faltas',w:12},{t:'Avisou',w:12},{t:'Repos. ganhas',w:15},{t:'Repos. usadas',w:15},{t:'Vencidas',w:13},{t:'Saldo do mês',w:15}];
    if(mk===R.mesAtual)cols.splice(4,0,{t:'A fazer',w:13});
    tabela(cols,R.alunos.map(x=>{const m=x.M[k];
      const cel=[x.a.nome+(x.ativo?'':' (inativo)'),m.pago?fmtRs(m.pago)+(m.nPag>1?' ('+m.nPag+'x)':''):'-',n(m.pagas)+(m.nRenov>1?' ('+m.nRenov+'x)':''),n(m.feitas),n(m.semConf),
        n(m.repFeitas),n(m.faltas),n(m.avisados),n(m.ganhas),n(m.usadas),n(m.vencidas),m.pagas?(m.saldo>0?'+':'')+fmtCred(m.saldo):'-'];
      const cor=[];cor[11]=m.pagas?(m.saldo<0?VERM:VERDE2):null;if(m.nPag>1&&!(x.a.pagamentosExatos&&x.a.pagamentosExatos[m.mk]))cor[1]=VERM;if(m.nRenov>1)cor[2]=VERM;
      if(mk===R.mesAtual){cel.splice(4,0,n(m.aFazer));cor.splice(4,0,null);}
      return {cel,cor,neg:[true]};
    }),tit,sub);
  });

  /* --- hoje --- */
  {const tit='Situação de hoje · o que cada um tem', sub='Saldo no app ao lado do que o extrato soma. "Confere" = os dois batem';
   pdf.addPage();cabecalho(tit,sub);
   tabela([{t:'Aluno',w:48,al:'l'},{t:'Pacote',w:16},{t:'Mensalidade',w:20},{t:'Situação',w:18},{t:'Créditos',w:15},{t:'pelo extrato',w:16},{t:'Grupo',w:13},
     {t:'Reposições',w:16},{t:'pelo extrato',w:16},{t:'Válidas',w:14},{t:'Vencem no fim do mês',w:20},{t:'Sem data (antigas)',w:18},{t:'Confere',w:15}],
     R.alunos.map(x=>{const a=x.a,t=x.atual;const ok=t.extCred<=t.creditos&&t.extRepos<=t.repos&&!t.vencidas;
       const p=(Number(a.plano)||0),pg=(Number(a.planoGrupo)||0);
       return {cel:[a.nome+(x.ativo?'':' (inativo)'),p||pg?(fmtCred(p)+(pg?'+'+fmtCred(pg)+'g':'')):'-',fmtRs(Number(a.mensalidade)||0),x.ativo?(statusFinanceiro(a)==='pago'?'pago':(statusFinanceiro(a)==='parcial'?(situacaoMensalidade(a).exato?'parcial':'50%'):'pendente')):'inativo',
         fmtCred(t.creditos),fmtCred(t.extCred),t.grupo||pg?fmtCred(t.grupo):'-',fmtCred(t.repos),fmtCred(t.extRepos),fmtCred(t.validas),n(t.vencendo),n(t.semData),ok?'sim':'conferir'],
         cor:{4:t.creditos<0?VERM:null,12:ok?VERDE2:VERM},neg:[true,false,false,false,true,false,false,true]};
     }),tit,sub);
   y+=5;pdf.setFontSize(7.4);pdf.setTextColor(...CINZA);
   ['"pelo extrato" menor que o saldo é normal para quem já tinha saldo antes do extrato começar a ser gravado; maior que o saldo é lançamento que não chegou ao saldo.',
    '"Sem data (antigas)": reposições que vieram de antes do extrato — o app não sabe de que mês são, então não vencem sozinhas e não dá para conferir a origem.']
    .forEach(l=>{if(y>PH-12){pdf.addPage();cabecalho(tit,sub);}pdf.text(pdfTxt(l),MG,y);y+=4;});
  }

  /* --- possíveis erros --- */
  {const tit='Possíveis erros para conferir', sub='Nada foi corrigido. Abra o extrato do aluno no app para ver cada caso';
   pdf.addPage();cabecalho(tit,sub);
   const lista=R.alunos.filter(x=>x.erros.length);
   if(!lista.length){pdf.setFontSize(11);pdf.setTextColor(...VERDE2);pdf.text('Nenhuma divergência encontrada.',MG,y+4);}
   lista.forEach(x=>{
     const linhas=x.erros.map(e=>pdf.splitTextToSize('- '+pdfTxt(e),PW-2*MG-6));
     const altura=7+linhas.reduce((t,l)=>t+l.length*3.9,0);
     if(y+Math.min(altura,40)>PH-12){pdf.addPage();cabecalho(tit,sub);}
     pdf.setFillColor(...OURO);pdf.rect(MG,y,1.4,5,'F');
     pdf.setFont('helvetica','bold');pdf.setFontSize(9.5);pdf.setTextColor(30,30,30);pdf.text(pdfTxt(x.a.nome),MG+4,y+4);y+=7;
     pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.setTextColor(60,60,60);
     linhas.forEach(l=>{l.forEach(t=>{if(y>PH-12){pdf.addPage();cabecalho(tit,sub);}pdf.text(t,MG+4,y);y+=3.9;});});
     y+=3;
   });
  }
  rodapes();
  const nome='relatorio-aulas-'+R.meses[0]+'-a-'+R.meses[R.meses.length-1]+'.pdf';
  /* Na tela: o resumo do que saiu no PDF (os erros também aparecem aqui). */
  const box=document.getElementById('rel-box');
  if(box){
    soEsteFerr('rel-box');
    const lista=(hideVals?relDados():R).alunos.filter(x=>x.erros.length);
    box.innerHTML='<div class="cons info"><h4><span>📄</span>Relatório gerado</h4><p>'+esc(R.meses.map(nomeM).join(' · '))+' · '+R.alunos.length+' aluno(s). '
      +'O PDF tem o resumo, uma página por mês, a situação de hoje e a lista do que conferir.</p></div>'
      +(lista.length?lista.map(x=>'<div class="cons warn"><h4><span>⚠️</span>'+esc(x.a.nome)+'</h4><p>'+x.erros.map(e=>esc(e)).join('<br>')+'</p></div>').join('')
        :'<div class="cons good"><h4><span>✅</span>Nada a conferir</h4><p>Nenhuma divergência nos três meses.</p></div>');
  }
  try{
    const blob=pdf.output('blob');
    const file=new File([blob],nome,{type:'application/pdf'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:'Relatório de aulas · JV Tênis'});toast('📄 Relatório pronto');return;}catch(e){}
    }
  }catch(e){}
  pdf.save(nome);toast('📄 Relatório salvo');
}

/* ----- Pacote único: ligar, desligar (voltar atrás) e a tela ----- */
function juntarGrupo(a){
  const g=saldo(a,'credGrupo');if(!g)return 0;
  mover(a,'credGrupo',-g,'Pacote único: grupo juntado aos créditos','pacote-unico',true);
  mover(a,'creditos',g,'Pacote único: grupo juntado aos créditos','pacote-unico',true);
  return g;
}
/* Onde o saldo morava antes (para desligar): quem só faz grupo tinha o saldo
   no grupo; o resto, nos créditos. */
function puCampoAntigo(a){
  return ((Number(a.planoGrupo)||0)>0||(!(Number(a.plano)||0)&&ehGrupoTipo(a.tipo)))?'credGrupo':'creditos';
}
function puMudancasLigar(){
  return (DB.alunos||[]).filter(saldoProprio).filter(a=>!ehMisto(a)&&saldo(a,'credGrupo')!==0)
    .map(a=>({a,de:{c:saldo(a,'creditos'),g:saldo(a,'credGrupo')},para:{c:saldo(a,'creditos')+saldo(a,'credGrupo'),g:0}}));
}
function puMudancasDesligar(){
  return (DB.alunos||[]).filter(saldoProprio).filter(a=>!ehMisto(a)&&puCampoAntigo(a)==='credGrupo'&&saldo(a,'creditos')!==0)
    .map(a=>({a,de:{c:saldo(a,'creditos'),g:saldo(a,'credGrupo')},para:{c:0,g:saldo(a,'credGrupo')+saldo(a,'creditos')}}));
}
function ativarPacoteUnico(){
  if(pacoteUnicoAtivo())return;
  const L=puMudancasLigar();
  if(!confirm('Ligar o pacote único?\n\nQuem não tem plano misto passa a ter UM saldo de créditos: toda aula, particular ou em grupo, sai dele.\n\n'
    +(L.length?('Saldos que vão ser juntados agora ('+L.length+'):\n'+L.slice(0,12).map(x=>'· '+x.a.nome+': créditos '+fmtCred(x.de.c)+' + grupo '+fmtCred(x.de.g)+' → créditos '+fmtCred(x.para.c)).join('\n')+(L.length>12?'\n· e mais '+(L.length-12):'')):'Ninguém tem saldo de grupo separado agora — nenhum número muda.')
    +'\n\nAlunos com plano misto não mudam. A versão de agora é guardada antes, e dá para desligar depois.'))return;
  try{guardarVersoes(JSON.stringify(DB));}catch(e){}
  L.forEach(x=>juntarGrupo(x.a));
  DB.pacoteUnico={ativo:true,desde:Date.now()};
  logAct('Pacote único LIGADO'+(L.length?(' · '+L.length+' saldo(s) de grupo juntado(s) aos créditos'):''));
  persist();renderAll();renderPacoteUnico();
  toast('🎾 Pacote único ligado'+(L.length?(' · '+L.length+' saldo(s) juntado(s)'):''));
}
function desativarPacoteUnico(){
  if(!pacoteUnicoAtivo())return;
  const L=puMudancasDesligar();
  if(!confirm('Desligar o pacote único (voltar como era)?\n\nCrédito particular e de grupo voltam a ser saldos separados, e cada aula volta a sair do saldo do tipo dela.\n\n'
    +(L.length?('Quem só faz grupo tem o saldo devolvido ao grupo ('+L.length+'):\n'+L.slice(0,12).map(x=>'· '+x.a.nome+': créditos '+fmtCred(x.de.c)+' → grupo '+fmtCred(x.para.g)).join('\n')+(L.length>12?'\n· e mais '+(L.length-12):'')):'Nenhum saldo precisa mudar de lugar.')
    +'\n\nA versão de agora é guardada antes.'))return;
  try{guardarVersoes(JSON.stringify(DB));}catch(e){}
  L.forEach(x=>{const c=Number(saldo(x.a,'creditos'))||0;
    mover(x.a,'creditos',-c,'Pacote único desligado: saldo volta para o grupo','pacote-unico',true);
    mover(x.a,'credGrupo',c,'Pacote único desligado: saldo volta para o grupo','pacote-unico',true);});
  DB.pacoteUnico={ativo:false,desde:(DB.pacoteUnico&&DB.pacoteUnico.desde)||0,desligadoEm:Date.now()};
  logAct('Pacote único DESLIGADO'+(L.length?(' · '+L.length+' saldo(s) devolvido(s) ao grupo'):''));
  persist();renderAll();renderPacoteUnico();
  toast('Pacote único desligado — como era antes');
}
function renderPacoteUnico(){
  const box=document.getElementById('pu-box');if(!box)return;
  soEsteFerr('pu-box');
  const on=pacoteUnicoAtivo();
  const nMisto=(DB.alunos||[]).filter(a=>ehAtivoAluno(a)&&ehMisto(a)).length;
  const L=on?puMudancasDesligar():puMudancasLigar();
  const quando=on&&DB.pacoteUnico.desde?new Date(DB.pacoteUnico.desde).toLocaleDateString('pt-BR'):'';
  box.innerHTML='<div class="cons '+(on?'good':'info')+'"><h4><span>🎾</span>Pacote único · '+(on?'LIGADO'+(quando?' desde '+quando:''):'desligado')+'</h4>'
    +'<p>Para quem <b>não</b> tem plano misto, crédito particular e de grupo viram <b>um saldo só</b>: toda aula sai dele, a renovação põe o pacote inteiro nele e a virada converte a sobra de verdade. '
    +'Acaba o erro de o pacote entrar num tipo e a aula sair do outro.<br>'
    +(nMisto?('<span class="hint">'+nMisto+' aluno(s) com plano misto (particular + grupo) continuam com os dois saldos.</span><br>'):'')
    +(L.length?('<br><b>'+(on?'Ao desligar, voltam para o grupo:':'Ao ligar, serão juntados:')+'</b><br>'+L.map(x=>esc(x.a.nome)+': '+(on?('créditos '+fmtCred(x.de.c)+' → grupo '+fmtCred(x.para.g)):('créditos '+fmtCred(x.de.c)+' + grupo '+fmtCred(x.de.g)+' → '+fmtCred(x.para.c)))).join('<br>')):'')
    +'<br><button class="btn '+(on?'btn-ghost':'btn-clay')+'" style="margin-top:10px;padding:8px 14px;font-size:12.5px" onclick="'+(on?'desativarPacoteUnico()':'ativarPacoteUnico()')+'">'
    +(on?'↩︎ Desligar (voltar como era)':'Ligar o pacote único')+'</button></p></div>';
}

/* ===== Caixa: a movimentação do dia =====
   Só o dia: quanto entrou, quanto saiu e o quê. O resto do mês já está nos
   Gráficos. As setas andam para os dias anteriores. */
let caixaDia=null;
/* Lançamentos antigos guardavam a data em UTC: depois das 21h caíam no dia
   seguinte. O id carrega o instante do lançamento — quando a data gravada é
   exatamente a UTC daquele instante e não a do Brasil, vale a do Brasil. */
function diaDoLanc(l){
  const m=/^l(\d{13})/.exec(String(l&&l.id||''));
  if(m){const ts=+m[1],utc=new Date(ts).toISOString().slice(0,10),loc=dKey(new Date(ts));
    if(l.data===utc&&utc!==loc)return loc;}
  return String(l&&l.data||'');
}
function caixaMudaDia(n){
  const hoje=dKey(new Date());
  const d=new Date((caixaDia||hoje)+'T12:00:00');d.setDate(d.getDate()+n);
  const k=dKey(d);if(k>hoje)return;
  caixaDia=(k===hoje)?null:k;renderCaixaDia();renderQuickLanc();
}
/* Faixa fina de uma linha: dia + quanto entrou/saiu. A lista do dia está logo
   abaixo, em Movimentações (o grupo "Hoje"), então não se repete aqui. */
function renderCaixaDia(){
  const el=document.getElementById('caixa-dia');if(!el)return;
  const hoje=dKey(new Date()), dia=caixaDia||hoje;
  const ls=(DB.lancamentos||[]).filter(l=>diaDoLanc(l)===dia);
  const entrou=ls.filter(l=>Number(l.valor)>0).reduce((t,l)=>t+Number(l.valor),0);
  const saiu=ls.filter(l=>Number(l.valor)<0).reduce((t,l)=>t-Number(l.valor),0);
  const p=dia.split('-'), dow=['dom','seg','ter','qua','qui','sex','sáb'][new Date(dia+'T12:00:00').getDay()];
  el.innerHTML='<div class="cx-dia">'
    +'<button class="cx-seta" onclick="caixaMudaDia(-1)" aria-label="Dia anterior">‹</button>'
    +'<div class="cx-tit"'+(dia===hoje?'':' onclick="caixaHoje()" title="Voltar para hoje"')+'><b>'+(dia===hoje?'Hoje':(p[2]+'/'+p[1]))+'</b>'
    +'<span>'+(dia===hoje?dow+' · '+p[2]+'/'+p[1]:dow+' · voltar p/ hoje')+'</span></div>'
    +'<div class="cx-vals"><span class="in">'+fmt(entrou)+'</span>'
    +'<small>'+(saiu?('saiu <i>'+fmt(saiu)+'</i> · '):'')+ls.length+' lanç.</small></div>'
    +'<button class="cx-seta" onclick="caixaMudaDia(1)" '+(dia===hoje?'disabled':'')+' aria-label="Dia seguinte">›</button>'
    +'</div>';
}
function caixaHoje(){caixaDia=null;renderCaixaDia();renderQuickLanc();}

/* ===== Voltar a uma versão anterior =====
   Junta o que está guardado no aparelho e na nuvem, mostra o retrato de cada
   versão (alunos, lançamentos, caixa) e deixa ele escolher. Antes de restaurar,
   a versão atual vira mais um snapshot — dá para desfazer a volta. */
/* A lista de versões não pode ficar presa esperando a nuvem: com sinal fraco
   o Firebase tenta para sempre e a lista nunca aparecia — nem as cópias do
   próprio aparelho. Aqui o prazo só desiste da nuvem; não marca o app como
   "sem nuvem" (isso é trabalho do boot). */
function nuvemOuNada(promessa,ms){
  return Promise.race([Promise.resolve(promessa),new Promise(r=>setTimeout(()=>r(null),ms||8000))]);
}
async function listarVersoes(){
  const box=document.getElementById('versoes-box');if(!box)return;
  soEsteFerr('versoes-box');
  box.innerHTML='<div class="empty">Procurando versões…</div>';
  const itens=[];
  // versões vêm do IndexedDB; o localStorage só é lido como reserva
  const leia=async k=>{try{const v=await idbGet(k);if(v!=null)return v;}catch(e){}return lsGet(k);};
  try{
    const dupla=JSON.parse(await leia(chaveCopiaConflito(KEY))||'null');
    if(dupla)for(const [campo,rot] of [['aparelho','aparelho antes da última substituição'],['nuvem','nuvem antes da última substituição']]){
      const raw=dupla[campo];
      if(raw)itens.push({origem:'aparelho',rot,raw,r:resumoBanco(raw)});
    }
  }catch(e){}
  for(let i=0;i<SNAP_N;i++){
    const raw=await leia(snapKey(i));
    if(raw)itens.push({origem:'aparelho',rot:i===0?'mais recente':(i+1)+'ª anterior',raw,r:resumoBanco(raw)});
  }
  try{
    const pref=KEY+'__dia-';
    let ks=[];
    try{ks=(await idbKeys()||[]).map(String).filter(k=>k.indexOf(pref)===0);}catch(e){}
    if(!ks.length){for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf(pref)===0)ks.push(k);}}
    for(const k of ks.sort().reverse()){
      const raw=await leia(k);
      if(raw)itens.push({origem:'aparelho',rot:'início do dia '+k.replace(pref,'').split('-').reverse().slice(0,2).join('/'),raw,r:resumoBanco(raw)});
    }
  }catch(e){}
  if(hasCloud()){
    try{
      const snap=await nuvemOuNada(window.fbDB.ref(RAIZ+'/backups').get(),10000);
      if(snap&&snap.exists()){
        const v=snap.val()||{};
        Object.keys(v).sort().reverse().slice(0,12).forEach(k=>{
          const raw=v[k];
          const p=k.split('-');
          itens.push({origem:'nuvem',rot:p[2]+'/'+p[1]+' às '+p[3]+'h',raw,r:resumoBanco(raw)});
        });
      }
    }catch(e){}
  }
  /* As cópias do dia vêm do índice: número sem baixar a cópia inteira. */
  let dias=[];
  if(hasCloud()){
    try{
      const s2=await nuvemOuNada(window.fbDB.ref(RAIZ+'/backups_dia_idx').get(),8000);
      if(s2&&s2.exists()){
        const v=s2.val()||{};
        dias=Object.keys(v).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse().map(k=>({dia:k,r:v[k]}));
      }
    }catch(e){}
  }
  if(!itens.length&&!dias.length){box.innerHTML='<div class="empty">Nenhuma versão guardada ainda. A partir de agora o app começa a guardar sozinho.</div>';return;}
  const atual=resumoBanco(JSON.stringify(DB));
  box.innerHTML='<div class="cons info" style="margin-bottom:8px"><h4><span>📌</span>Como está agora</h4><p>'
    +esc(descreveResumo(atual)).replace(/\n/g,'<br>')+'</p></div>'
    +itens.map((it,i)=>{
      const menor=atual&&it.r&&(it.r.lancamentos>atual.lancamentos||it.r.alunos>atual.alunos);
      /* O que mais importa depois do estrago da semente: esta cópia tem a
         agenda de verdade? E os dias de chuva? Dizer isso na própria lista
         poupa você de restaurar uma por uma para descobrir. */
      const agendaMelhor=atual&&it.r&&!it.r.semente&&(
        (it.r.fixosAluno||0)>(atual.fixosAluno||0)||(it.r.chuvaDias||0)>(atual.chuvaDias||0));
      return '<div class="cons '+(it.r&&it.r.semente?'bad':((menor||agendaMelhor)?'warn':'info'))+'">'
        +'<h4><span>'+(it.origem==='nuvem'?'☁️':'📱')+'</span>'+esc(it.rot)+' · '+it.origem+'</h4>'
        +'<p>'+esc(descreveResumo(it.r)).replace(/\n/g,'<br>')
        +(menor?'<br><b>Tem mais dados que o atual.</b>':'')
        +(agendaMelhor?'<br><b>A agenda desta cópia está mais completa que a atual.</b>':'')
        +'<br><button class="btn btn-ghost" style="margin-top:8px;padding:7px 12px;font-size:12px" onclick="restaurarVersao('+i+')">Restaurar esta versão</button>'
        +((it.r&&!it.r.semente)?' <button class="btn btn-ghost" style="margin-top:8px;padding:7px 12px;font-size:12px" onclick="recuperarAgenda('+i+')">Trazer só a agenda</button>':'')
        +'</p></div>';
    }).join('')
    +(dias.length?('<p class="sec-eyebrow" style="margin-top:14px">Uma por dia · até 45 dias</p>'
      +dias.map(x=>{
        const r=x.r||{};
        const rotulo=x.dia.split('-').reverse().join('/');
        const agendaMelhor=atual&&((r.fixosAluno||0)>(atual.fixosAluno||0)||(r.chuvaDias||0)>(atual.chuvaDias||0));
        return '<div class="cons '+(agendaMelhor?'warn':'info')+'">'
          +'<h4><span>📅</span>início do dia '+esc(rotulo)+' · nuvem</h4>'
          +'<p>'+esc(descreveResumo(r)).replace(/\n/g,'<br>')
          +(agendaMelhor?'<br><b>A agenda desta cópia está mais completa que a atual.</b>':'')
          +'<br><button class="btn btn-ghost" style="margin-top:8px;padding:7px 12px;font-size:12px" onclick="usarCopiaDoDia(\''+x.dia+'\',\'tudo\')">Restaurar esta versão</button>'
          +' <button class="btn btn-ghost" style="margin-top:8px;padding:7px 12px;font-size:12px" onclick="usarCopiaDoDia(\''+x.dia+'\',\'agenda\')">Trazer só a agenda</button>'
          +'</p></div>';
      }).join('')):'');
  window._versoes=itens;
}
/* Trazer de volta SÓ a agenda de uma cópia — ver juntarAgenda(). */
function aplicarAgendaRecuperada(antiga,rotulo){
  if(!antiga||!antiga.agenda){toast('Esta cópia não tem agenda');return false;}
  if(pareceSemente(antiga.agenda)){
    toast('Esta cópia também tem a grade-semente antiga — escolha outra');return false;
  }
  const r=juntarAgenda(DB.agenda,antiga.agenda);
  const comAluno=r.agenda.fixos.filter(f=>f.alunoId).length;
  if(!confirm('Trazer de volta a AGENDA de '+rotulo+'?\n\n'
    +'FICA ASSIM:\n'
    +'· '+r.agenda.fixos.length+' horários fixos ('+comAluno+' com aluno vinculado)\n'
    +'· '+diasDeChuva(r.agenda)+' dia(s) de chuva\n'
    +'· '+r.agenda.eventos.length+' marcações avulsas e bloqueios\n\n'
    +'Da agenda de agora continua junto o que não existe na antiga: '
    +r.fixosNovos+' fixo(s) e '+r.eventosNovos+' avulsa(s).\n\n'
    +'NÃO MUDA: alunos, créditos, lançamentos, presenças, extrato.\n\n'
    +'A agenda atual é guardada antes — dá para voltar atrás em Versões salvas.'))return false;
  guardarVersoes(JSON.stringify(DB));      // o atual fica guardado antes de trocar
  DB.agenda=r.agenda;
  logAct('Recuperou a agenda de '+rotulo);
  persist();renderAll();
  try{esconderBarraSemente();}catch(e){}
  toast('✓ Agenda de '+rotulo+' recuperada');
  return true;
}
function recuperarAgenda(i){
  const it=(window._versoes||[])[i];if(!it)return;
  let antiga;try{antiga=JSON.parse(it.raw);}catch(e){toast('Cópia ilegível');return;}
  if(aplicarAgendaRecuperada(antiga,it.rot+' ('+it.origem+')'))listarVersoes();
}
function importarSoAgenda(input){
  const f=input.files&&input.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{
    let d=null;try{d=JSON.parse(r.result);}catch(e){}
    if(!d||typeof d!=='object'){toast('Arquivo inválido');return;}
    aplicarAgendaRecuperada(d,'o arquivo '+f.name);
  };
  r.readAsText(f);input.value='';
}
/* Aviso fixo no topo quando a agenda que está na tela tem cara de semente.
   Não trava nada — só não deixa você trabalhar em cima dela sem saber. */
function conferirSemente(){
  if(!ehDono()||!DB||!pareceSemente(DB.agenda)){esconderBarraSemente();return;}
  if(document.getElementById('barra-semente'))return;
  const d=document.createElement('div');
  d.id='barra-semente';
  d.style.cssText='position:sticky;top:0;z-index:285;background:#8A2C18;color:#fff;padding:12px 14px;'
    +'font-size:13.5px;line-height:1.45;font-weight:600';
  d.innerHTML='⚠️ <b>Esta agenda parece a grade antiga do app</b> sem nenhum aluno vinculado — '
    +'por isso não aparece o botão de presença. Seus alunos, créditos e lançamentos não foram tocados.'
    +'<br><button style="margin-top:8px;padding:8px 13px;border-radius:9px;border:0;background:#fff;color:#8A2C18;font-weight:800;font-size:13px" '
    +'onclick="abrirRecuperacaoAgenda()">Recuperar a agenda de verdade</button>';
  document.body.insertBefore(d,document.body.firstChild);
  // e o app do aluno não pode receber isto: ver doPublish()
}
function esconderBarraSemente(){const b=document.getElementById('barra-semente');if(b)b.remove();}
function abrirRecuperacaoAgenda(){
  irParaAba('seg');
  setTimeout(()=>{
    listarVersoes();
    const b=document.getElementById('versoes-box');
    if(b)b.scrollIntoView({behavior:'smooth',block:'start'});
  },150);
}
function lerBancoParaRestaurar(raw){
  const d=JSON.parse(raw);
  if(!d||typeof d!=='object'||Array.isArray(d)||!Array.isArray(d.alunos)||!Array.isArray(d.lancamentos))
    throw new Error('Estrutura de backup inválida');
  for(const nome of ['alunos','lancamentos','movs','presencas']){
    if(d[nome]===undefined)continue;
    if(!Array.isArray(d[nome])||d[nome].some(x=>!x||typeof x!=='object'||Array.isArray(x)))
      throw new Error('Lista de backup inválida');
  }
  if(!d.agenda)d.agenda={fixos:[],eventos:[],excecoes:[]};
  if(typeof d.agenda!=='object'||Array.isArray(d.agenda))throw new Error('Agenda inválida');
  for(const nome of ['fixos','eventos','excecoes']){
    if(d.agenda[nome]===undefined)d.agenda[nome]=[];
    if(!Array.isArray(d.agenda[nome]))throw new Error('Agenda inválida');
  }
  return d;
}
function prepararMovimentosRestaurados(d){
  const vivos=new Set((d.movs||[]).map(m=>chaveFb(CHAVE_LINHA.movs(m))));
  // Só retira movimentos conhecidos no aparelho e guardados na cópia anterior.
  // O histórico antigo podado só da memória continua protegido na nuvem.
  for(const m of DB.movs||[])if(!vivos.has(chaveFb(CHAVE_LINHA.movs(m))))marcarRemovida('movs',m);
  for(const k of vivos)delete _removidos.movs[k];
}
let _restauracaoBancoEmCurso=false;
async function restaurarBancoConfirmado(d,rot,origem){
  if(_restauracaoBancoEmCurso){toast('Já há uma restauração em andamento.');return false;}
  const anterior=JSON.stringify(DB),atual=resumoBanco(anterior),destino=resumoBanco(d);
  if(!confirm('Restaurar '+rot+' ('+origem+')?\n\n'
    +'FICARÁ ASSIM:\n'+descreveResumo(destino)+'\n\n'
    +'SUBSTITUINDO:\n'+descreveResumo(atual)+'\n\n'
    +'A versão atual é guardada antes, então dá para voltar atrás. Esta troca também substitui os movimentos do extrato conhecidos neste aparelho.'))return false;
  _restauracaoBancoEmCurso=true;
  const removidosAntes=JSON.parse(JSON.stringify(_removidos));let trocou=false;
  try{
    toast('Guardando a versão anterior antes de restaurar…');
    const salvo=await guardarVersoes(anterior);
    if(salvo===false){toast('Não consegui guardar a versão anterior. Seus dados foram mantidos.');return false;}
    if(JSON.stringify(DB)!==anterior){toast('Os dados mudaram durante a conferência. Confira novamente antes de restaurar.');return false;}
    prepararMovimentosRestaurados(d);
    DB=d;trocou=true;ensureFields();
    logAct('Restaurou '+rot+' ('+origem+')');
    persist();renderAll();
    toast('✓ Versão restaurada');listarVersoes();
    return true;
  }catch(e){
    if(trocou){DB=JSON.parse(anterior);_removidos=removidosAntes;renderAll();}
    toast('Não consegui concluir a restauração. A cópia anterior foi mantida.');return false;
  }finally{_restauracaoBancoEmCurso=false;}
}
function restaurarVersao(i){
  const it=(window._versoes||[])[i];if(!it)return;
  let d;try{d=lerBancoParaRestaurar(it.raw);}catch(e){toast('Versão ilegível ou inválida; seus dados foram mantidos.');return;}
  return restaurarBancoConfirmado(d,'a versão de '+it.rot,it.origem);
}
/* ===== Lembrete de backup =====
   O backup existia mas nunca se lembrava dele. Como os dados vivem no
   navegador, é a diferença entre ter e não ter cópia no dia em que o aparelho
   der problema. Considera cópias confirmadas na nuvem e baixadas no aparelho.
   Cobra depois de 30 dias; "depois" adia por sete dias neste aparelho. */
function checarBackup(){
  const b=document.getElementById('bk-banner');if(!b)return;
  const agora=Date.now();
  let adiado=false;try{adiado=!!sessionStorage.getItem('jv-bk-adiar');}catch(e){}
  if(adiado||Number(lsGet(KEY+'__lembreteBackup'))>agora){b.style.display='none';return;}
  // A cópia automática confirmada é um backup, mesmo sem baixar um arquivo.
  const ult=Math.max(Number(DB.ultimoBackup)||0,Number(metaProtecao().backup)||0,Number(metaProtecao().backupLocal)||0);
  const dias=ult?(agora-ult)/864e5:999;
  if(dias>=30){
    b.querySelector('.bk-msg').textContent=ult
      ? ('⚠️ Já faz '+Math.floor(dias)+' dias desde a última cópia de segurança — vale guardar uma cópia.')
      : '⚠️ Ainda não há uma cópia de segurança confirmada. Você pode baixar uma cópia do aparelho.';
    b.style.display='flex';
  }else b.style.display='none';
}
function adiarBackup(){
  try{sessionStorage.setItem('jv-bk-adiar','1');}catch(e){}
  lsSet(KEY+'__lembreteBackup',String(Date.now()+7*864e5));
  const b=document.getElementById('bk-banner');if(b)b.style.display='none';
}
function importBackup(input){
  const f=input.files[0];if(!f)return;
  const r=new FileReader();
  r.onerror=()=>toast('Não consegui ler o arquivo; seus dados foram mantidos.');
  r.onload=()=>{
    let d;try{d=lerBancoParaRestaurar(r.result);}catch(e){toast('Arquivo inválido; seus dados foram mantidos.');return;}
    restaurarBancoConfirmado(d,'o arquivo '+f.name,'arquivo');
  };
  r.readAsText(f);input.value='';
}

/* ================= RENDER ================= */
/* ================= TORNEIO ================= */
const GRUPOS_TOR=['A','B','C','D','E'];
/* texto que vira argumento de string JS dentro de um atributo (onclick/onchange):
   a barra invertida sobrevive ao parser de HTML, a entidade &#39; nao — ela vira aspa de novo.
   Escapar so a aspa simples nao basta: a aspa DUPLA fecharia o proprio atributo. */
function torAttr(s){return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
/* Arraste (toque + mouse) para mover/reordenar jogadores entre os grupos.
   torDragFim: o toque que encerra um arraste não deve abrir a ficha do jogador. */
let torDrag=null,torDragFim=0;
function torDragDown(e){
  const row=e.currentTarget.closest('.tg-row');if(!row)return;
  e.preventDefault();
  const rect=row.getBoundingClientRect();
  const ghost=document.createElement('div');
  ghost.className='tg-ghost';ghost.textContent='⠿  '+(row.dataset.name||'');
  ghost.style.left=rect.left+'px';ghost.style.top=rect.top+'px';
  document.body.appendChild(ghost);
  row.classList.add('tg-dragging');
  torDrag={group:row.dataset.group,name:row.dataset.name,ghost,row,offY:e.clientY-rect.top};
  document.addEventListener('pointermove',torDragMove);
  document.addEventListener('pointerup',torDragUp);
}
function torClearDropHints(){
  document.querySelectorAll('.tg-drop').forEach(el=>el.classList.remove('tg-drop'));
  document.querySelectorAll('.tg-before,.tg-after').forEach(el=>el.classList.remove('tg-before','tg-after'));
}
function torDragMove(e){
  if(!torDrag)return;
  torDrag.ghost.style.top=(e.clientY-torDrag.offY)+'px';
  torClearDropHints();
  torDrag.ghost.style.display='none';
  const under=document.elementFromPoint(e.clientX,e.clientY);
  torDrag.ghost.style.display='';
  if(!under)return;
  const tb=under.closest('.trn-lista[data-group]');if(tb)tb.classList.add('tg-drop');
  const over=under.closest('.tg-row');
  if(over&&over!==torDrag.row){const r=over.getBoundingClientRect();over.classList.add((e.clientY-r.top)<r.height/2?'tg-before':'tg-after');}
}
function torDragUp(e){
  if(!torDrag)return;
  torDragFim=Date.now();
  document.removeEventListener('pointermove',torDragMove);
  document.removeEventListener('pointerup',torDragUp);
  torDrag.ghost.style.display='none';
  const under=document.elementFromPoint(e.clientX,e.clientY);
  torDrag.ghost.remove();torDrag.row.classList.remove('tg-dragging');
  torClearDropHints();
  const ctx=torDrag;torDrag=null;
  if(!under)return;
  const tb=under.closest('.trn-lista[data-group]');if(!tb)return;
  const targetGroup=tb.dataset.group;
  const t=torAtual();
  const p=t.jogadores.find(x=>x.group===ctx.group&&x.name===ctx.name);if(!p)return;
  if(targetGroup!==p.group&&t.jogadores.some(x=>x.group===targetGroup&&x.name.toLowerCase()===p.name.toLowerCase())){toast('Já existe esse jogador no grupo '+targetGroup);return;}
  const groupPlayers=t.jogadores.filter(x=>x.group===targetGroup&&x!==p);
  const over=under.closest('.tg-row');
  let idx=groupPlayers.length;
  if(over){const overName=over.dataset.name,overGroup=over.dataset.group;if(overGroup===targetGroup){const r=over.getBoundingClientRect();const before=(e.clientY-r.top)<r.height/2;const j=groupPlayers.findIndex(x=>x.name===overName);if(j!==-1)idx=before?j:j+1;}}
  const oldGroup=p.group;p.group=targetGroup;
  groupPlayers.splice(idx,0,p);groupPlayers.forEach((pl,k)=>pl.order=k);
  persist();renderTorneio();
  toast(oldGroup!==targetGroup?(p.name+' → Grupo '+targetGroup):'Ordem atualizada ✓');
}
/* O torneio novo começa vazio: a lista que vinha aqui tinha nomes reais de
   jogadores, e este código é público. */
function seedBarragem(){return [];}
function ensureTorneios(){
  if(!DB.torneios||typeof DB.torneios!=='object')DB.torneios={atual:null,lista:{}};
  if(!DB.torneios.lista)DB.torneios.lista={};
  if(Object.keys(DB.torneios.lista).length===0){
    const id='t'+Date.now();
    DB.torneios.lista[id]={id,nome:'Barragem '+new Date().getFullYear(),tipo:'barragem',jogadores:seedBarragem(),criadoEm:Date.now()};
    DB.torneios.atual=id;
    DB.torneios.seeded=true;
  } else if(!DB.torneios.seeded){
    // preenche a Barragem se ela estiver vazia (sem sobrescrever nada que você já tenha digitado)
    const ids=Object.keys(DB.torneios.lista);
    if(ids.length===1){
      const t=DB.torneios.lista[ids[0]];
      if(t.tipo==='barragem'&&(!t.jogadores||t.jogadores.length===0))t.jogadores=seedBarragem();
    }
    DB.torneios.seeded=true;
  }
  if(!DB.torneios.atual||!DB.torneios.lista[DB.torneios.atual])DB.torneios.atual=Object.keys(DB.torneios.lista)[0];
  // etapas: cada torneio tem uma etapa atual, status e histórico
  Object.keys(DB.torneios.lista).forEach(id=>{
    const t=DB.torneios.lista[id];
    if(t.etapa==null)t.etapa=1;
    if(t.encerrada==null)t.encerrada=false;
    if(!Array.isArray(t.etapasFin))t.etapasFin=[];
    if(!t.nomesGrupos||typeof t.nomesGrupos!=='object')t.nomesGrupos={};   // nome próprio de cada grupo (categoria); vazio = "Grupo X"
    if(!Array.isArray(t.grupos)||!t.grupos.length){
      // deriva das categorias que já têm jogador (para não surpreender torneios antigos);
      // torneio vazio começa com A–E, como sempre foi
      const pres=Array.from(new Set((t.jogadores||[]).map(p=>p.group))).filter(Boolean).sort();
      t.grupos=pres.length?pres:['A','B','C','D','E'];
    }
  });
}
/* A escada de categorias deste torneio, em ordem (A é a mais forte). Substitui as
   listas fixas antigas — agora dá para ter quantas categorias você quiser. */
function gruposDe(t){return (t&&Array.isArray(t.grupos)&&t.grupos.length)?t.grupos:['A','B','C','D','E'];}
const ALFA_TOR='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
function adicionarCategoria(){
  const t=torAtual();
  const prox=ALFA_TOR.find(l=>t.grupos.indexOf(l)<0);
  if(!prox){toast('Chegou ao limite de categorias (Z) 🙂');return;}
  t.grupos.push(prox);t.grupos.sort();
  logAct('Nova categoria no torneio: Grupo '+prox);
  persist();renderTorneio();toast('Categoria "Grupo '+prox+'" criada — dê um nome tocando no título, ou adicione jogadores.');
}
function removerCategoria(g){
  const t=torAtual();
  if(t.jogadores.some(p=>p.group===g)){toast('Tire os jogadores desta categoria antes de removê-la');return;}
  if(t.grupos.length<=1){toast('O torneio precisa de ao menos uma categoria');return;}
  if(!confirm('Remover a categoria "'+nomeGrupo(t,g)+'" (vazia)?'))return;
  t.grupos=t.grupos.filter(x=>x!==g);
  if(t.nomesGrupos)delete t.nomesGrupos[g];
  logAct('Categoria removida do torneio: Grupo '+g);
  persist();renderTorneio();toast('Categoria removida');
}
/* Nome que o João deu ao grupo; sem nome, cai no padrão "Grupo A". A letra
   (A–E) continua sendo a identidade interna e a posição na escada — só o rótulo
   visível muda. */
function nomeGrupo(t,g){const n=t&&t.nomesGrupos&&t.nomesGrupos[g];return (n&&String(n).trim())?String(n).trim():('Grupo '+g);}
function renomearGrupoTor(g){
  const t=torAtual();
  const atual=(t.nomesGrupos&&t.nomesGrupos[g])||'';
  const novo=prompt('Nome da categoria do Grupo '+g+' (deixe vazio para voltar a "Grupo '+g+'"):',atual);
  if(novo===null)return;
  const v=novo.trim();
  if(v)t.nomesGrupos[g]=v; else delete t.nomesGrupos[g];
  logAct('Categoria do Grupo '+g+': '+(v||'(padrão)'));
  persist();renderTorneio();toast(v?('Grupo '+g+' agora é "'+v+'"'):('Grupo '+g+' voltou ao padrão'));
}
function torAtual(){ensureTorneios();return DB.torneios.lista[DB.torneios.atual];}
function etapaLabel(t){return 'Etapa '+((t&&t.etapa)||1);}
function campeoesDe(t){
  // vencedores por grupo (1º e 2º) segundo a classificação atual
  const grupos=gruposDe(t).filter(g=>t.jogadores.some(p=>p.group===g));
  return grupos.map(g=>{
    const ps=rankingDetalhesTor(t,t.jogadores.filter(p=>p.group===g));
    return {grupo:g,campeao:ps[0]&&!ps[0].empatado?ps[0].p.name:'—',vice:ps[1]&&!ps[1].empatado?ps[1].p.name:'—'};
  });
}
function encerrarEtapa(){
  const t=torAtual();
  if(!t.jogadores||!t.jogadores.length){toast('Adicione jogadores antes de encerrar');return;}
  if(t.encerrada){toast('Esta etapa já está encerrada');return;}
  const pend=pendenciaPremioTor(t);if(pend.length){toast('Desempate pendente em '+pend.map(g=>nomeGrupo(t,g)).join(', ')+'. Confira os games antes de encerrar.');return;}
  if(!confirm('Encerrar a '+etapaLabel(t)+' de "'+t.nome+'"?\nOs campeões e vices serão definidos pela classificação atual e a premiação aparecerá para os alunos.'))return;
  const campeoes=campeoesDe(t);
  t.etapasFin=t.etapasFin||[];
  // remove registro anterior desta mesma etapa (reencerrar) e regrava
  t.etapasFin=t.etapasFin.filter(e=>e.etapa!==t.etapa);
  t.etapasFin.push({etapa:t.etapa,data:dKey(new Date()),campeoes});
  t.encerrada=true;
  persist();renderTorneio();
  toast('🏁 '+etapaLabel(t)+' encerrada — campeões definidos!');
}
function novaEtapa(){
  const t=torAtual();
  const pend=gruposDe(t).filter(g=>{const r=rankingDetalhesTor(t,t.jogadores.filter(p=>p.group===g));return r.length>1&&((grupoAcima(t,g)&&r[0].empatado)||(grupoAbaixo(t,g)&&r[r.length-1].empatado));});
  if(pend.length){toast('Desempate pendente para subir/descer em '+pend.map(g=>nomeGrupo(t,g)).join(', ')+'.');return;}
  const mov=movimentosEtapa(t);
  // ele confirma sabendo quem sobe e quem desce, em vez de descobrir depois
  let resumo='';
  if(mov.sobem.length)resumo+='\n⬆️ SOBEM (pontos zerados)\n'+mov.sobem.map(m=>'· '+m.p.name+': '+m.de+' → '+m.para).join('\n')+'\n';
  if(mov.descem.length)resumo+='\n⬇️ DESCEM (pontos zerados)\n'+mov.descem.map(m=>'· '+m.p.name+': '+m.de+' → '+m.para).join('\n')+'\n';
  if(mov.ficam.length)resumo+='\n➡️ PERMANECEM (mantêm os pontos)\n'
    +mov.ficam.map(p=>'· '+p.name+' ('+p.group+'): '+calcPtsTor(p)+' pts').join('\n')+'\n';
  const aviso=(t.encerrada?'Iniciar a próxima etapa?':'A '+etapaLabel(t)+' ainda não foi encerrada. Iniciar a próxima mesmo assim?')
    +'\n'+resumo+'\nOs placares V/D/WO zeram para todos.';
  if(!confirm(aviso))return;
  // 1) primeiro grava o acumulado e move de categoria...
  mov.ficam.forEach(p=>{p.ptsAcum=calcPtsTor(p);});
  mov.sobem.forEach(m=>{m.p.group=m.para;m.p.ptsAcum=0;});
  mov.descem.forEach(m=>{m.p.group=m.para;m.p.ptsAcum=0;});
  // 2) ...e só então zera os placares da etapa
  t.etapa=(Number(t.etapa)||1)+1;
  t.encerrada=false;
  (t.jogadores||[]).forEach(p=>{p.v=0;p.d=0;p.wo=0;delete p.gamesManualEtapa;});
  t.etapasFin=t.etapasFin||[];
  const reg=t.etapasFin.find(e=>e.etapa===(t.etapa-1));
  const movRec={sobem:mov.sobem.map(m=>({nome:m.p.name,de:m.de,para:m.para})),
                descem:mov.descem.map(m=>({nome:m.p.name,de:m.de,para:m.para}))};
  if(reg)reg.movimentos=movRec;
  else t.etapasFin.push({etapa:t.etapa-1,data:dKey(new Date()),campeoes:[],movimentos:movRec});
  logAct('Nova etapa do torneio: '+etapaLabel(t));
  persist();renderTorneio();
  toast('🎾 '+etapaLabel(t)+' iniciada · '+mov.sobem.length+' subiram, '+mov.descem.length+' desceram');
}
function editarEtapaNum(){
  const t=torAtual();
  const v=prompt('Número da etapa atual:',String(t.etapa||1));
  if(v==null)return;
  const n=parseInt(v,10);
  if(isNaN(n)||n<1){toast('Número inválido');return;}
  t.etapa=n;persist();renderTorneio();toast('Etapa definida: '+etapaLabel(t));
}
/* ===== Pontos acumulativos =====
   Antes os pontos zeravam para todo mundo a cada etapa e não existia pontuação
   de ano. Agora quem PERMANECE na categoria mantém o que somou; só quem sobe ou
   desce começa do zero. A pontuação anual continua informativa; a posição da etapa é por vitórias,
   menos derrotas e games. Quem nunca teve etapa anterior tem ptsAcum=0 e se comporta
   exatamente como antes — nada a migrar. */
/* Quanto vale cada resultado (decisão do João em 18/10, conferida com
   regulamentos de barragem de clubes): vitória em quadra 3, derrota em quadra 1
   (prêmio por ter jogado), W.O. 3 para quem compareceu e 0 para quem faltou.
   Antes o W.O. dava 1 ao vencedor, o mesmo que perder em quadra. O app do aluno
   faz a mesma conta em calcPtsTorAl. */
const PTS_TOR={v:3,d:1,wo:3};
function ptsEtapa(p){return (p.v||0)*PTS_TOR.v+(p.d||0)*PTS_TOR.d+(p.wo||0)*PTS_TOR.wo;}
function calcPtsTor(p){return (Number(p.ptsAcum)||0)+ptsEtapa(p);}
/* A classificação é da etapa atual: V em quadra, menos derrotas, depois games ganhos
   (inclusive em derrotas). Pontos acumulados e W.O. não desempatarão jogos.
   Placar sem registro não vira zero; um super tie-break de 3º set são pontos. */
function gamesJogoTor(j,p){
  if(j.tipo==='wo'||(j.p1!==p.name&&j.p2!==p.name))return null;
  let sets=j.sets;
  if(!Array.isArray(sets)||!sets.length){
    const txt=String(j.placar||'').trim();
    if(!/^\d{1,2}\s*[\/-]\s*\d{1,2}(?:\s+\d{1,2}\s*[\/-]\s*\d{1,2}){0,2}$/.test(txt))return null;
    const pares=Array.from(txt.matchAll(/(\d{1,2})\s*[\/-]\s*(\d{1,2})/g),m=>[Number(m[1]),Number(m[2])]);
    if(j.venc!==j.p1&&j.venc!==j.p2)return null;
    sets=j.venc===j.p1?pares:pares.map(([a,b])=>[b,a]); // texto legado é do vencedor
  }
  const r=avaliarSetsTor(sets);
  if(r.erro||r.lado<0||(r.lado===0?j.p1:j.p2)!==j.venc)return null;
  const lado=p.name===j.p1?0:1;
  return r.sets.reduce((n,par,i)=>n+(i===2&&Math.max(...par)>=10?0:par[lado]),0);
}
function gamesInfoTor(t,p){
  const jogos=jogosDaEtapaTor(t).filter(j=>j.grupo===p.group&&j.tipo!=='wo'&&(j.p1===p.name||j.p2===p.name));
  const valores=jogos.map(j=>gamesJogoTor(j,p)).filter(x=>x!==null);
  const total=valores.reduce((n,x)=>n+x,0);
  const esperados=(Number(p.v)||0)+(Number(p.d)||0);
  const faltam=Math.max(0,esperados-valores.length,jogos.length-valores.length);
  const inconsistente=jogos.length>esperados||jogos.filter(j=>j.venc===p.name).length>(Number(p.v)||0)||jogos.filter(j=>j.venc!==p.name).length>(Number(p.d)||0);
  const m=p.gamesManualEtapa;
  const auto=total;
  // Correção agregada dos jogos sem placar; fica restrita à etapa/categoria e
  // é invalidada se os resultados ou a quantidade de jogos mudarem.
  const assinatura=JSON.stringify([Number(p.v)||0,Number(p.d)||0,jogos.map(j=>[j.id,j.p1,j.p2,j.venc,j.sets||null,j.placar||''])]);
  const valido=m&&m.etapa===(Number(t.etapa)||1)&&m.grupo===p.group&&m.assinatura===assinatura&&Number.isInteger(m.extra)&&m.extra>=0;
  return {total:total+(valido?m.extra:0),auto,faltam,inconsistente,assinatura,manual:!!valido,completo:!inconsistente&&(faltam===0||!!valido)};
}
function gamesTextoTor(info){return info.completo?String(info.total):info.total?String(info.total)+'*':'—';}
function rankingDetalhesTor(t,jogs){
  const ordenados=jogs.map(p=>({p,info:gamesInfoTor(t,p),v:Number(p.v)||0,d:Number(p.d)||0})).sort((a,b)=>b.v-a.v||a.d-b.d||(Number(a.p.order)||0)-(Number(b.p.order)||0));
  const out=[];
  for(let i=0;i<ordenados.length;){
    let fim=i+1;while(fim<ordenados.length&&ordenados[fim].v===ordenados[i].v&&ordenados[fim].d===ordenados[i].d)fim++;
    const bloco=ordenados.slice(i,fim),completo=bloco.every(x=>x.info.completo);
    if(completo)bloco.sort((a,b)=>b.info.total-a.info.total||(Number(a.p.order)||0)-(Number(b.p.order)||0));
    for(let k=0;k<bloco.length;){
      let f=k+1;while(f<bloco.length&&(!completo||bloco[f].info.total===bloco[k].info.total))f++;
      for(let x=k;x<f;x++)out.push({...bloco[x],pos:i+k+1,empatado:f-k>1});
      k=f;
    }
    i=fim;
  }
  return out;
}
function rankPlayersTor(jogs,t=torAtual()){return rankingDetalhesTor(t,jogs).map(x=>x.p);}
function pendenciaPremioTor(t){
  return gruposDe(t).filter(g=>rankingDetalhesTor(t,t.jogadores.filter(p=>p.group===g)).slice(0,2).some(x=>x.empatado));
}
function ajustarGamesTor(){
  const t=torAtual(),p=jogTorAtual();if(!p)return;
  const i=gamesInfoTor(t,p);
  if(i.inconsistente){toast('Confira primeiro as vitórias, derrotas e jogos registrados.');return;}
  if(!i.faltam){toast('Todos os games já estão calculados pelos placares.');return;}
  const antes=i.manual?String(i.total-i.auto):'';
  const raw=prompt('Games ganhos nos '+i.faltam+' jogo(s) sem placar — somente os games que faltam. Já existem '+i.auto+' games registrados. Deixe vazio para remover a correção.',antes);
  if(raw===null)return;
  if(raw.trim()===''){delete p.gamesManualEtapa;}
  else{
    if(!/^\d{1,4}$/.test(raw.trim())){toast('Informe um total inteiro de games.');return;}
    p.gamesManualEtapa={etapa:Number(t.etapa)||1,grupo:p.group,assinatura:i.assinatura,extra:Number(raw)};
  }
  persist();renderTorneio();renderJogTor();
}
/* Sobe = letra anterior (B→A). Desce = letra seguinte (B→C). Nas pontas não há
   para onde ir: quem está lá permanece — e, por permanecer, mantém os pontos. */
function grupoAcima(t,g){const L=gruposDe(t);const i=L.indexOf(g);return (i>0)?L[i-1]:null;}
function grupoAbaixo(t,g){const L=gruposDe(t);const i=L.indexOf(g);return (i>=0&&i<L.length-1)?L[i+1]:null;}
/* Quem sobe, quem desce e quem fica — calculado ANTES de zerar os placares. */
function movimentosEtapa(t){
  const porGrupo={};
  (t.jogadores||[]).forEach(p=>{(porGrupo[p.group]=porGrupo[p.group]||[]).push(p);});
  const sobem=[],descem=[],ficam=[];
  Object.keys(porGrupo).forEach(g=>{
    const ord=rankPlayersTor(porGrupo[g],t);
    if(!ord.length)return;
    // categoria com um jogador só não tem barragem: sem ninguém para enfrentar,
    // ele permanece e segue acumulando, em vez de subir de graça toda etapa
    if(ord.length<2){ficam.push(ord[0]);return;}
    const primeiro=ord[0], ultimo=ord[ord.length-1];
    const acima=grupoAcima(t,g), abaixo=grupoAbaixo(t,g);
    ord.forEach(p=>{
      if(p===primeiro&&acima)sobem.push({p,de:g,para:acima});
      else if(p===ultimo&&abaixo&&ord.length>1)descem.push({p,de:g,para:abaixo});
      else ficam.push(p);
    });
  });
  return {sobem,descem,ficam};
}

function renderTorneio(){
  const sel=document.getElementById('tor-sel');if(!sel)return;
  ensureTorneios();
  const ids=Object.keys(DB.torneios.lista);
  sel.innerHTML=ids.map(id=>`<option value="${id}" ${id===DB.torneios.atual?'selected':''}>${esc(DB.torneios.lista[id].nome)}</option>`).join('');
  const t=torAtual();
  renderTorEtapa(t);
  const wrap=document.getElementById('tor-grupos');
  const temJogador=(t.jogadores||[]).length>0;
  // com jogadores, mostra TODAS as categorias definidas (uma nova, ainda vazia, aparece)
  wrap.innerHTML=temJogador
    ?gruposDe(t).map(g=>renderGrupoTor(t,g)).join('')+'<button class="trn-novacat" onclick="adicionarCategoria()">＋ Nova categoria</button>'
    :'<div class="tor-empty">Nenhum jogador ainda neste torneio. 🎾<br><button class="trn-addv" onclick="abrirAddJogador()">＋ Adicionar jogador</button></div>';
  renderJogosTor(t);
  renderTorLog();
}
/* Etapa numa linha só. O botão segue a ordem da etapa: enquanto ela corre,
   "Encerrar" (define campeões e vices); depois de encerrada, "Nova etapa"
   (sobe e desce). Assim não se começa uma etapa nova sem fechar a anterior. */
function renderTorEtapa(t){
  const el=document.getElementById('tor-etapa');if(!el)return;
  const status=t.encerrada?'<span class="te-badge fim">encerrada ✓</span>':'<span class="te-badge on">em andamento</span>';
  let hist='';
  const fins=(t.etapasFin||[]).slice().sort((a,b)=>b.etapa-a.etapa);
  if(fins.length){
    hist='<details class="te-hist trn-hist"><summary>🏆 Etapas encerradas ('+fins.length+')</summary>'+fins.map(e=>{
      const linhas=(e.campeoes||[]).map(c=>esc(nomeGrupo(t,c.grupo))+': 🏆 '+esc(c.campeao)+' · 🥈 '+esc(c.vice)).join('<br>');
      return '<div class="te-hrow"><b>Etapa '+e.etapa+'</b> <span>'+((e.data||'').split('-').reverse().join('/'))+'</span><div class="te-camp">'+linhas+'</div></div>';
    }).join('')+'</details>';
  }
  const acao=t.encerrada
    ?'<button class="te-nova" onclick="novaEtapa()">➕ Nova etapa</button>'
    :'<button class="te-fim" onclick="encerrarEtapa()">🏁 Encerrar etapa</button>';
  el.innerHTML='<div class="te-bar trn-etapa"><div class="trn-et-txt"><div class="te-etapa" onclick="editarEtapaNum()" title="Tocar para editar o número" role="button" tabindex="0">'+etapaLabel(t)+' ✎</div>'+status+'</div>'+acao+'</div>'+hist;
}
/* Classificação que cabe na tela do celular: posição, nome, V, D, WO e pontos.
   Antes era uma tabela de 640px com campos de digitar e botões na linha, e o
   João tinha de arrastar para o lado. Tocar na linha abre a ficha do jogador,
   onde ficam a correção dos números e as ações (renomear, pontos, mover, remover). */
function renderGrupoTor(t,g){
  const ranking=rankingDetalhesTor(t,t.jogadores.filter(p=>p.group===g));
  const players=ranking.map(x=>x.p);
  const maxPts=players.length?calcPtsTor(players[0]):0;
  const ga=argJs(g);
  const rows=ranking.map(({p,pos,info,empatado},i)=>{
    const lead=pos===1&&!empatado&&maxPts>0, rk=empatado?'':pos===1?'r1':pos===2?'r2':pos===3?'r3':'';
    const acum=Number(p.ptsAcum)||0;
    const fala=p.name+': '+calcPtsTor(p)+' pontos, '+(p.v||0)+' vitórias, '+(p.d||0)+' derrotas, '+(p.wo||0)+' W.O., '+gamesTextoTor(info)+' games'+(empatado?', desempate pendente':'');
    return `<div class="tg-row trn-row" data-group="${torAttr(g)}" data-name="${torAttr(p.name)}" role="button" tabindex="0" aria-label="${torAttr(fala)}" onclick="abrirJogTor('${ga}','${argJs(p.name)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}">
      <span class="tg-drag" title="Arraste para mover ou reordenar" onpointerdown="torDragDown(event)" onclick="event.stopPropagation()">⠿</span>
      <span class="tg-rank ${rk}">${pos}${empatado?"=":""}</span>
      <span class="tg-name">${esc(p.name)}${p.cod?'<i class="trn-link" title="Vinculado ao app do aluno"> 🔗</i>':''}</span>
      <span class="trn-n">${p.v||0}</span><span class="trn-n">${p.d||0}</span><span class="trn-n" title="Games ganhos">${gamesTextoTor(info)}</span><span class="trn-n">${p.wo||0}</span>
      <span class="trn-pts"><b class="tg-pts${lead?' lead':''}">${calcPtsTor(p)}</b>${acum>0?`<small class="tg-acum">${ptsEtapa(p)}+${acum}</small>`:''}</span>
    </div>`;
  }).join('');
  const head=`<div class="tg-head trn-head"><div class="tg-badge">${esc(g)}</div><div class="trn-head-txt"><div class="tg-title" title="Tocar para dar um nome à categoria" role="button" tabindex="0" onclick="renomearGrupoTor('${ga}')">${esc(nomeGrupo(t,g))} ✎</div><div class="tg-count">${players.length} jogador${players.length!==1?'es':''}</div></div>${players.length===0?`<button class="trn-hbtn" title="Remover categoria vazia" aria-label="Remover categoria vazia" onclick="removerCategoria('${ga}')">🗑️</button>`:''}<button class="trn-hbtn" onclick="abrirAddJogador('${ga}')">＋ Jogador</button></div>`;
  if(players.length===0)
    return `<div class="tg-card">${head}<div class="tg-count trn-vazia">Categoria vazia: toque em <b>＋ Jogador</b> para adicionar aqui.</div></div>`;
  return `<div class="tg-card">${head}<div class="trn-cab" aria-hidden="true"><span></span><span>#</span><span>Jogador</span><span title="Vitórias">V</span><span title="Derrotas">D</span><span title="Games ganhos">G</span><span title="W.O.">WO</span><span>Pts</span></div><div class="trn-lista" data-group="${torAttr(g)}">${rows}</div>${ranking.some(x=>x.empatado)?'<p class="trj-dica">= Desempate pendente: confira os games ou os placares.</p>':''}</div>`;
}
/* ===== Ficha do jogador no torneio =====
   Os campos de V/D/WO e os botões ↔ ✕ que ocupavam a linha moram aqui. Os
   botões ＋/− só corrigem números; jogo novo entra por "Lançar resultado",
   que guarda o placar e pode ser desfeito. */
let jogTorCtx=null;
function abrirJogTor(g,name){
  if(Date.now()-torDragFim<500)return;
  jogTorCtx={g,name};
  if(renderJogTor())document.getElementById('ov-tor-jog').classList.add('on');
}
function jogTorAtual(){const t=torAtual();return jogTorCtx?t.jogadores.find(x=>x.group===jogTorCtx.g&&x.name===jogTorCtx.name):null;}
function renderJogTor(){
  const t=torAtual(),p=jogTorAtual(),el=document.getElementById('trj-corpo');
  if(!p||!el){closeModal('ov-tor-jog');return false;}
  const r=rankingDetalhesTor(t,t.jogadores.filter(x=>x.group===p.group)).find(x=>x.p===p), pos=r.pos, info=r.info;
  const acum=Number(p.ptsAcum)||0;
  const al=p.alunoId?DB.alunos.find(a=>a.id===p.alunoId):null;
  const passo=(f,rot)=>`<div class="trj-st"><span>${rot}</span><div><button aria-label="Tirar 1 de ${rot}" onclick="passoStatTor('${f}',-1)">−</button><b>${Number(p[f])||0}</b><button aria-label="Somar 1 em ${rot}" onclick="passoStatTor('${f}',1)">＋</button></div></div>`;
  const meus=jogosDaEtapaTor(t).filter(j=>j.grupo===p.group&&(j.p1===p.name||j.p2===p.name)).sort((a,b)=>(a.ts||0)-(b.ts||0));
  const jogos=meus.length?'<div class="trj-jogos"><div class="trj-t">Jogos nesta etapa</div>'+meus.map(j=>{
    const ganhou=j.venc===p.name, adv=j.p1===p.name?j.p2:j.p1, pl=j.tipo==='wo'?'W.O.':placarDoJogo(j,p.name);
    return '<div class="'+(ganhou?'trj-v':'trj-d')+'">'+(ganhou?'✓ Venceu ':'✗ Perdeu para ')+esc(adv)+(pl?' · '+esc(pl):'')+'</div>';
  }).join('')+'</div>':'';
  el.innerHTML=`<h3>${esc(p.name)}</h3>
    <p class="trj-sub">${esc(nomeGrupo(t,p.group))} · ${pos}º lugar${r.empatado?" (desempate pendente)":""} · <b>${calcPtsTor(p)} pts</b>${acum>0?` (${ptsEtapa(p)} desta etapa + ${acum} de fora)`:''}${p.cod?`<br>🔗 Vinculado ao app${al?' de '+esc(al.nome):''}`:''}</p>
    <div class="trj-stats">${passo('v','Vitórias')}${passo('d','Derrotas')}${passo('wo','W.O.')}</div>
    <p class="trj-dica"><b>Games ganhos: ${gamesTextoTor(info)}</b>${info.faltam&&!info.manual?' · '+info.faltam+' jogo(s) sem placar':''}${info.inconsistente?' · Confira os resultados registrados':''}</p>
    ${info.faltam&&!info.inconsistente?'<button class="btn btn-ghost" onclick="ajustarGamesTor()">Conferir games sem placar</button>':''}
    <p class="trj-dica">＋ e − só corrigem os números. Jogo novo: <b>🎾 Lançar resultado</b>, que guarda o placar.</p>
    ${jogos}
    <div class="trj-acts">
      <button onclick="trjAcao('renomear')">✎ Renomear</button>
      <button onclick="trjAcao('pontos')">⭐ Ajustar pontos</button>
      <button onclick="trjAcao('mover')">↔ Mudar de categoria</button>
      <button class="trj-del" onclick="trjAcao('remover')">🗑️ Remover</button>
    </div>`;
  return true;
}
function passoStatTor(f,d){
  const p=jogTorAtual();if(!p||['v','d','wo'].indexOf(f)<0)return;
  p[f]=Math.max(0,(Number(p[f])||0)+d);
  persist();renderTorneio();renderJogTor();
}
function trjAcao(a){
  const c=jogTorCtx;if(!c)return;
  closeModal('ov-tor-jog');
  if(a==='renomear')renomearJogadorTor(c.g,c.name);
  else if(a==='pontos')ajustarPontosTor(c.g,c.name);
  else if(a==='mover')abrirMoverTor(c.g,c.name);
  else if(a==='remover')removerJogadorTor(c.g,c.name);
}
function selTorneio(id){ensureTorneios();if(DB.torneios.lista[id]){DB.torneios.atual=id;persist();renderTorneio();}}
function abrirNovoTorneio(){document.getElementById('tn-nome').value='';document.getElementById('tn-tipo').value='barragem';document.getElementById('ov-tor-novo').classList.add('on');}
function criarTorneio(){
  const nome=document.getElementById('tn-nome').value.trim();
  if(!nome){toast('Dê um nome ao torneio');return;}
  ensureTorneios();
  const id='t'+Date.now();
  DB.torneios.lista[id]={id,nome,tipo:document.getElementById('tn-tipo').value,jogadores:[],criadoEm:Date.now()};
  DB.torneios.atual=id;persist();closeModal('ov-tor-novo');renderTorneio();toast('Torneio criado ✓');
}
function excluirTorneio(){
  ensureTorneios();
  if(Object.keys(DB.torneios.lista).length<=1){toast('Crie outro torneio antes de excluir este 🙂');return;}
  const t=torAtual();
  if(!confirm('Excluir "'+t.nome+'" e todos os seus dados? Isso não pode ser desfeito.'))return;
  delete DB.torneios.lista[t.id];
  DB.torneios.atual=Object.keys(DB.torneios.lista)[0];
  persist();renderTorneio();toast('Torneio excluído');
}
function abrirAddJogador(g){
  const sg=document.getElementById('tj-grupo');
  sg.innerHTML=gruposDe(torAtual()).map(x=>`<option value="${esc(x)}">${esc(nomeGrupo(torAtual(),x))}</option>`).join('');
  if(g&&gruposDe(torAtual()).indexOf(g)>=0)sg.value=g;
  const sel=document.getElementById('tj-aluno');
  if(sel)sel.innerHTML='<option value="">— Avulso (digitar nome) —</option>'+DB.alunos.slice().sort((a,b)=>a.nome.localeCompare(b.nome)).map(a=>`<option value="${a.id}">${esc(a.nome)}</option>`).join('');
  document.getElementById('tj-nome').value='';
  document.getElementById('ov-tor-jogador').classList.add('on');
}
function tjAlunoSel(){
  const a=DB.alunos.find(x=>x.id===document.getElementById('tj-aluno').value);
  if(a)document.getElementById('tj-nome').value=a.nome;
}
function addJogadorTor(){
  const av=DB.alunos.find(x=>x.id===document.getElementById('tj-aluno').value);
  const nome=(av?av.nome:document.getElementById('tj-nome').value.trim());
  const g=document.getElementById('tj-grupo').value;
  if(!nome){toast('Digite o nome ou escolha um aluno');return;}
  const t=torAtual();
  if(t.jogadores.some(p=>p.group===g&&p.name.toLowerCase()===nome.toLowerCase())){toast('Esse jogador já está no grupo '+g);return;}
  const novo={group:g,name:nome,v:0,d:0,wo:0,order:t.jogadores.length};
  if(av){novo.alunoId=av.id;novo.cod=av.codigo;}
  t.jogadores.push(novo);
  persist();closeModal('ov-tor-jogador');renderTorneio();toast(nome+' → Grupo '+g+(av?' · vinculado 🔗':''));
}
function removerJogadorTor(g,name){
  if(!confirm('Remover "'+name+'" do grupo '+g+'?'))return;
  const t=torAtual();t.jogadores=t.jogadores.filter(p=>!(p.group===g&&p.name===name));
  persist();renderTorneio();
}
function renomearJogadorTor(g,name){
  const novo=prompt('Renomear jogador:',name);if(novo===null)return;
  const nv=novo.trim();if(!nv||nv===name)return;
  const t=torAtual();const p=t.jogadores.find(x=>x.group===g&&x.name===name);if(!p)return;
  if(t.jogadores.some(x=>x!==p&&x.group===g&&x.name.toLowerCase()===nv.toLowerCase())){toast('Já existe '+nv+' nesta categoria');return;}
  p.name=nv;
  // os jogos lançados guardam o nome: troca junto (nos outros grupos só se ninguém mais tiver o nome antigo)
  const unico=!t.jogadores.some(x=>x!==p&&x.name===name);
  (t.jogos||[]).forEach(j=>{if(j.grupo!==g&&!unico)return;['p1','p2','venc'].forEach(k=>{if(j[k]===name)j[k]=nv;});});
  persist();renderTorneio();
}
/* ===== Ajustar os pontos de um jogador =====
   V, D e WO já eram editáveis; o total, não — ele é calculado. Mas torneio
   real tem correção: jogo lançado errado, resultado que chegou depois, ponto
   combinado fora da tabela. Sem um lugar para isso, a saída era mexer no V/D,
   que inventa uma vitória que não houve e some no meio dos placares.

   O ajuste entra no ptsAcum, que é o mesmo campo que carrega o ponto das
   etapas anteriores — e a tabela já mostra "3+7" embaixo do total, então quem
   olha vê que parte veio dos jogos desta etapa e que parte veio de fora. */
function ajustarPontosTor(g,name){
  const t=torAtual();const p=t.jogadores.find(x=>x.group===g&&x.name===name);if(!p)return;
  const daEtapa=ptsEtapa(p), acum=Number(p.ptsAcum)||0, total=daEtapa+acum;
  const resp=prompt(name+'\n\nPontos totais: '+total
    +'\n· '+daEtapa+' dos jogos desta etapa ('+(p.v||0)+'V '+(p.d||0)+'D '+(p.wo||0)+'WO)'
    +'\n· '+acum+' de fora da etapa\n\nDigite o TOTAL que ele deve ficar:',String(total));
  if(resp===null)return;
  /* Campo apagado e OK não é "zero": Number('') dá 0, e isso zeraria os pontos
     de quem só queria desistir do ajuste. */
  const txt=String(resp).trim();
  if(!txt)return;
  const novo=Number(txt.replace(',','.'));
  if(!isFinite(novo)||novo<0){toast('Digite um número de 0 para cima');return;}
  if(novo<daEtapa){
    toast('Os jogos desta etapa já valem '+daEtapa+'. Para ficar abaixo disso, corrija V/D/WO.');
    return;
  }
  p.ptsAcum=novo-daEtapa;
  logAct('Ajustar pontos no torneio: '+name+' '+total+' → '+novo);
  persist();renderTorneio();
  toast('Pontos de '+name+': '+total+' → '+novo);
}
let moveTorCtx=null;
function abrirMoverTor(g,name){
  moveTorCtx={g,name};
  document.getElementById('tm-info').textContent=name+' · atualmente em '+nomeGrupo(torAtual(),g);
  document.getElementById('tm-grupo').innerHTML=gruposDe(torAtual()).filter(x=>x!==g).map(x=>`<option value="${x}">${esc(nomeGrupo(torAtual(),x))}</option>`).join('');
  document.getElementById('ov-tor-move').classList.add('on');
}
function confirmarMoverTor(){
  if(!moveTorCtx)return;
  const t=torAtual();const p=t.jogadores.find(x=>x.group===moveTorCtx.g&&x.name===moveTorCtx.name);if(!p)return;
  p.group=document.getElementById('tm-grupo').value;persist();closeModal('ov-tor-move');renderTorneio();toast('Movido para o Grupo '+p.group);
}
/* ===== Lançar resultado com o placar =====
   Antes a janela só tinha os jogadores e o vencedor: os games não tinham onde
   entrar e o placar que o aluno mandava se perdia ao aplicar. Agora cada set
   tem os games dos dois; quando há placar, é ele que decide o vencedor (não dá
   para gravar 6/4 6/3 com o vencedor trocado). O placar é opcional e o W.O.
   não tem placar. Cada jogo fica guardado em t.jogos e pode ser desfeito. */
function abrirResultadoTor(){
  const t=torAtual();
  const grupos=gruposDe(t).filter(g=>t.jogadores.some(p=>p.group===g));
  if(!grupos.length){toast('Adicione jogadores primeiro 🙂');return;}
  const sg=document.getElementById('tr-grupo');
  sg.innerHTML=(grupos.length>1?'<option value="">Escolher categoria…</option>':'')+grupos.map(g=>`<option value="${esc(g)}">${esc(nomeGrupo(t,g))}</option>`).join('');
  sg.value=grupos.length===1?grupos[0]:'';
  document.querySelectorAll('#ov-tor-result .trs-g').forEach(i=>{i.value='';});
  const n=document.querySelector('input[name="tr-tipo"][value="normal"]');if(n)n.checked=true;
  document.getElementById('tr-venc').innerHTML='<option value="">—</option>';
  trVencAuto=false;
  trPlayers();
  document.getElementById('ov-tor-result').classList.add('on');
}
function trPlayers(){
  const t=torAtual();const g=document.getElementById('tr-grupo').value;
  const nomes=g?t.jogadores.filter(p=>p.group===g).map(p=>p.name).sort((a,b)=>a.localeCompare(b,'pt-BR')):[];
  const opts='<option value="">'+(g?'Escolher…':'—')+'</option>'+nomes.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
  document.getElementById('tr-p1').innerHTML=opts;document.getElementById('tr-p2').innerHTML=opts;
  trAtualiza();
}
/* Games digitados, set a set: [[j1,j2],[j1,j2],[j1,j2]] como texto. */
function trSetsDigitados(){const v=[...document.querySelectorAll('#ov-tor-result .trs-g')].map(i=>i.value),r=[];for(let i=0;i+1<v.length;i+=2)r.push([v[i],v[i+1]]);return r;}
function trTemPlacar(){return trSetsDigitados().some(x=>String(x[0]).trim()!==''||String(x[1]).trim()!=='');}
/* Confere os sets (melhor de 3; o 3º pode ser super tie-break) e diz quem
   venceu: lado 0 = jogador 1, lado 1 = jogador 2, -1 = sem placar.
   Não julga se 6/5 "existe" (há barragem com pro-set e outros formatos);
   barra só o que não fecha: set empatado, set pulado, número faltando,
   set depois de o jogo acabar e empate em sets. */
function avaliarSetsTor(raw){
  const sets=[];let vazio=-1;
  for(let i=0;i<(raw||[]).length;i++){
    const par=raw[i]||[];
    const a=String(par[0]==null?'':par[0]).trim(), b=String(par[1]==null?'':par[1]).trim();
    if(a===''&&b===''){if(vazio<0)vazio=i;continue;}
    if(vazio>=0)return {erro:'Preencha o '+(vazio+1)+'º set antes do '+(i+1)+'º.'};
    if(a===''||b==='')return {erro:'Falta o número de um dos jogadores no '+(i+1)+'º set.',incompleto:true};
    if(!/^\d{1,2}$/.test(a)||!/^\d{1,2}$/.test(b))return {erro:'Use só números no '+(i+1)+'º set.'};
    const x=Number(a),y=Number(b);
    if(x===y)return {erro:'O '+(i+1)+'º set não pode terminar empatado ('+x+'/'+y+').'};
    sets.push([x,y]);
  }
  if(!sets.length)return {sets:[],lado:-1};
  let s1=0,s2=0;
  for(let k=0;k<sets.length;k++){
    if(s1===2||s2===2)return {erro:'O jogo acabou em '+k+' sets: apague o '+(k+1)+'º set.'};
    if(sets[k][0]>sets[k][1])s1++;else s2++;
  }
  if(s1===s2)return {erro:'Empate em sets ('+s1+' a '+s2+'): falta o 3º set ou o super tie-break.'};
  return {sets,lado:s1>s2?0:1,sets1:s1,sets2:s2};
}
/* Placar escrito do ponto de vista de um lado (0 = jogador 1): "6/4 3/6 10/8". */
function placarTorTxt(sets,lado){return (sets||[]).map(x=>lado===1?x[1]+'/'+x[0]:x[0]+'/'+x[1]).join(' ');}
/* Placar de um jogo guardado, visto por um jogador (sem nome: pelo vencedor).
   Placar que veio só em texto (aluno, versão antiga) aparece como chegou. */
function placarDoJogo(j,nome){
  if(Array.isArray(j.sets)&&j.sets.length){const quem=nome||j.venc;return placarTorTxt(j.sets,quem===j.p1?0:1);}
  return j.placar||'';
}
/* trVencAuto: o vencedor foi posto pelo placar, não escolhido. Se o placar for
   apagado ou ele mudar para W.O., esse vencedor não vale e volta em branco. */
let trVencAuto=false;
function trAtualiza(){
  const p1=document.getElementById('tr-p1').value,p2=document.getElementById('tr-p2').value;
  const wo=(document.querySelector('input[name="tr-tipo"]:checked')||{}).value==='wo';
  document.getElementById('tr-n1').textContent=p1||'Jogador 1';
  document.getElementById('tr-n2').textContent=p2||'Jogador 2';
  document.getElementById('tr-placar').hidden=wo;
  document.querySelectorAll('#ov-tor-result .trs-tipo label').forEach(l=>l.classList.toggle('on',!!(l.querySelector('input')||{}).checked));
  document.getElementById('tr-venc-lbl').textContent=wo?'Quem venceu por W.O.?':'Vencedor';
  const sv=document.getElementById('tr-venc'),dupla=!!(p1&&p2&&p1!==p2);
  // com placar digitado, quem decide o vencedor é o placar: o campo some
  const pelosSets=!wo&&trTemPlacar();
  if(!pelosSets&&trVencAuto){sv.value='';trVencAuto=false;}
  const antes=sv.value;
  sv.innerHTML='<option value="">'+(dupla?'Escolher…':'—')+'</option>'+(dupla?[p1,p2].map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join(''):'');
  if(dupla&&(antes===p1||antes===p2))sv.value=antes;
  const info=document.getElementById('tr-info');let msg='',cls='';
  sv.closest('.field').hidden=pelosSets;
  if(p1&&p2&&p1===p2){msg='Escolha dois jogadores diferentes.';cls='erro';}
  else if(pelosSets){
    const r=avaliarSetsTor(trSetsDigitados());
    if(r.erro){msg=r.incompleto?'Digite os games dos dois jogadores em cada set.':r.erro;cls=r.incompleto?'':'erro';}
    else if(!dupla)msg='Escolha os dois jogadores.';
    else{const ganhou=r.lado===0?p1:p2;sv.value=ganhou;trVencAuto=true;msg='✓ '+ganhou+' venceu por '+Math.max(r.sets1,r.sets2)+' a '+Math.min(r.sets1,r.sets2)+' · '+placarTorTxt(r.sets,r.lado);cls='ok';}
  }
  else if(!wo)msg='Sem o placar, escolha só o vencedor.';
  info.textContent=msg;info.className='trs-info'+(cls?' '+cls:'');
}
function aplicarResultadoTor(t,g,p1,p2,venc,tipo){
  const perd=venc===p1?p2:p1;
  const pw=t.jogadores.find(p=>p.group===g&&p.name===venc);
  const pl=t.jogadores.find(p=>p.group===g&&p.name===perd);
  if(!pw||!pl)return false;
  if(tipo==='wo'){pw.wo=(pw.wo||0)+1;}else{pw.v=(pw.v||0)+1;pl.d=(pl.d||0)+1;}
  return true;
}
/* Guarda o jogo para mostrar a lista da etapa, o placar na ficha e para poder desfazer. */
function registrarJogoTor(t,j){
  if(!Array.isArray(t.jogos))t.jogos=[];
  const agora=Date.now();
  const reg={id:'j'+agora.toString(36)+Math.random().toString(36).slice(2,6),etapa:Number(t.etapa)||1,grupo:j.grupo,
    p1:j.p1,p2:j.p2,venc:j.venc,tipo:j.tipo==='wo'?'wo':'normal',data:dKey(new Date()),ts:agora,origem:j.origem||'gestao'};
  if(Array.isArray(j.sets)&&j.sets.length)reg.sets=j.sets;
  if(j.placar)reg.placar=String(j.placar).slice(0,40);
  if(j.por)reg.por=String(j.por).slice(0,80);
  t.jogos.push(reg);
  return reg;
}
function jogosDaEtapaTor(t){const e=Number(t.etapa)||1;return (t.jogos||[]).filter(j=>j.etapa===e);}
/* Mesmo par já lançado nesta etapa: pergunta antes, para não contar duas vezes
   o resultado que o aluno mandou e o João também lançou. */
function jogoRepetidoTor(t,g,p1,p2){return jogosDaEtapaTor(t).find(j=>j.grupo===g&&((j.p1===p1&&j.p2===p2)||(j.p1===p2&&j.p2===p1)));}
function salvarResultadoTor(){
  const t=torAtual();
  const g=document.getElementById('tr-grupo').value,p1=document.getElementById('tr-p1').value,p2=document.getElementById('tr-p2').value;
  const wo=(document.querySelector('input[name="tr-tipo"]:checked')||{}).value==='wo';
  if(!g||!p1||!p2){toast('Escolha a categoria e os dois jogadores');return;}
  if(p1===p2){toast('Escolha jogadores diferentes');return;}
  let venc=document.getElementById('tr-venc').value,sets=[],placar='';
  if(!wo&&trTemPlacar()){
    const r=avaliarSetsTor(trSetsDigitados());
    if(r.erro){toast(r.erro);return;}
    venc=r.lado===0?p1:p2;sets=r.sets;placar=placarTorTxt(r.sets,r.lado);
  }
  if(!venc){toast(wo?'Escolha quem venceu por W.O.':'Digite o placar ou escolha o vencedor');return;}
  if(venc!==p1&&venc!==p2){toast('O vencedor deve ser um dos dois');return;}
  const rep=jogoRepetidoTor(t,g,p1,p2);
  if(rep&&!confirm(p1+' × '+p2+' já tem jogo lançado nesta etapa ('+rep.venc+' venceu'+(placarDoJogo(rep)?' · '+placarDoJogo(rep):'')+').\nLançar outro jogo entre os dois?'))return;
  if(!aplicarResultadoTor(t,g,p1,p2,venc,wo?'wo':'normal')){toast('Jogador não encontrado');return;}
  registrarJogoTor(t,{grupo:g,p1,p2,venc,tipo:wo?'wo':'normal',sets,placar,origem:'gestao'});
  persist();closeModal('ov-tor-result');renderTorneio();
  toast('✓ '+venc+' venceu'+(wo?' por W.O.':(placar?' · '+placar:'')));
}
/* ===== Jogos da etapa =====
   Lista do que foi lançado, do mais novo para o mais antigo. "Desfazer" tira a
   vitória e a derrota da tabela e apaga o jogo; só na etapa em andamento. */
let torJogosAberto=false;
function renderJogosTor(t){
  const el=document.getElementById('tor-jogos');if(!el)return;
  const js=jogosDaEtapaTor(t).slice().sort((a,b)=>(b.ts||0)-(a.ts||0));
  if(!js.length){el.innerHTML='';return;}
  const pode=!t.encerrada;
  el.innerHTML='<details class="trn-jogos"'+(torJogosAberto?' open':'')+' ontoggle="torJogosAberto=this.open"><summary>🎾 Jogos da '+esc(etapaLabel(t).toLowerCase())+' ('+js.length+')</summary>'+js.map(j=>{
    const perd=j.venc===j.p1?j.p2:j.p1, pl=j.tipo==='wo'?'W.O.':placarDoJogo(j);
    const sub=[pl?esc(pl):'',esc(nomeGrupo(t,j.grupo)),(j.data||'').split('-').reverse().slice(0,2).join('/'),j.origem==='aluno'?'📱 enviado pelo aluno':''].filter(Boolean).join(' · ');
    return '<div class="trn-jogo"><div class="trn-jg-txt"><b>'+esc(j.venc)+'</b> venceu '+esc(perd)+'<small>'+sub+'</small></div>'
      +(pode?'<button class="trn-desf" onclick="desfazerJogoTor(\''+argJs(j.id)+'\')">↩︎ Desfazer</button>':'')+'</div>';
  }).join('')+(pode?'':'<p class="trn-jg-nota">Etapa encerrada: os jogos ficam só para consulta.</p>')+'</details>';
}
function desfazerJogoTor(id){
  const t=torAtual();const j=(t.jogos||[]).find(x=>x.id===id);if(!j)return;
  if(t.encerrada||j.etapa!==(Number(t.etapa)||1)){toast('Só dá para desfazer jogos da etapa em andamento');return;}
  const perd=j.venc===j.p1?j.p2:j.p1;
  const pw=t.jogadores.find(p=>p.group===j.grupo&&p.name===j.venc),pl=t.jogadores.find(p=>p.group===j.grupo&&p.name===perd);
  if(!pw||!pl){toast('Não achei '+(pw?perd:j.venc)+' em '+nomeGrupo(t,j.grupo)+'. Corrija os números tocando no jogador.');return;}
  const pl2=placarDoJogo(j);
  if(!confirm('Desfazer o jogo '+j.venc+' × '+perd+(j.tipo==='wo'?' (W.O.)':(pl2?' ('+pl2+')':''))+'?\n'
    +(j.tipo==='wo'?'O W.O. sai da tabela de '+j.venc+'.':'A vitória de '+j.venc+' e a derrota de '+perd+' saem da tabela.')))return;
  if(j.tipo==='wo')pw.wo=Math.max(0,(pw.wo||0)-1);
  else{pw.v=Math.max(0,(pw.v||0)-1);pl.d=Math.max(0,(pl.d||0)-1);}
  t.jogos=t.jogos.filter(x=>x!==j);
  logAct('Desfazer jogo do torneio: '+j.venc+' × '+perd);
  persist();renderTorneio();toast('Jogo desfeito');
}
/* Compartilhar: um botão só na tela; aqui se escolhe o formato. */
function abrirCompartilharTor(){
  const t=torAtual();
  if(!(t.jogadores||[]).length){toast('Sem jogadores para compartilhar');return;}
  document.getElementById('trc-jogos').hidden=!jogosDaEtapaTor(t).length;
  document.getElementById('ov-tor-comp').classList.add('on');
}
function compartilharJogosTor(){
  const t=torAtual();const js=jogosDaEtapaTor(t).slice().sort((a,b)=>(a.ts||0)-(b.ts||0));
  if(!js.length){toast('Nenhum jogo lançado nesta etapa');return;}
  let txt='🎾 *'+t.nome.toUpperCase()+' · '+etapaLabel(t).toUpperCase()+'*\n_Resultados_\n';
  const ordem=gruposDe(t).concat(Array.from(new Set(js.map(j=>j.grupo))).filter(g=>gruposDe(t).indexOf(g)<0));
  ordem.forEach(g=>{
    const dg=js.filter(j=>j.grupo===g);if(!dg.length)return;
    txt+='\n*── '+nomeGrupo(t,g).toUpperCase()+' ──*\n';
    dg.forEach(j=>{const perd=j.venc===j.p1?j.p2:j.p1,pl=j.tipo==='wo'?'W.O.':placarDoJogo(j);txt+='✅ '+j.venc+' venceu '+perd+(pl?' · '+pl:'')+'\n';});
  });
  txt+='\n_Acompanhe sua evolução em quadra!_ 🎾';
  window.open('https://api.whatsapp.com/send?text='+encodeURIComponent(txt),'_blank');
}
function compartilharTorneio(){
  const t=torAtual();
  let txt='🏆 *'+t.nome.toUpperCase()+' — Academia João Victor Tênis*\n\n';
  const grupos=gruposDe(t).filter(g=>t.jogadores.some(p=>p.group===g));
  if(!grupos.length){toast('Sem jogadores para compartilhar');return;}
  grupos.forEach(g=>{
    txt+='*── GRUPO '+g+' ──*\n';
    rankingDetalhesTor(t,t.jogadores.filter(p=>p.group===g)).forEach(({p,pos,info,empatado})=>{
      const m=empatado?pos+'º=':pos===1?'🥇':pos===2?'🥈':pos===3?'🥉':'▫️';
      txt+=m+' '+p.name+' — '+(p.v||0)+'V · '+(p.d||0)+'D · '+gamesTextoTor(info)+'G · '+calcPtsTor(p)+' pts'+((p.wo||0)?(' · '+p.wo+'WO'):'')+'\n';
    });
    txt+='\n';
  });
  txt+='_Vitórias, menos derrotas, depois games. * Parcial · — sem placar · = desempate pendente._ 🎾';
  window.open('https://api.whatsapp.com/send?text='+encodeURIComponent(txt),'_blank');
}
/* Local primeiro: resolve o CDN sair do ar e faz funcionar offline.
   O CDN fica de reserva para o caso de o arquivo local faltar num deploy
   incompleto — as duas juntas cobrem mais que qualquer uma sozinha. */
async function libLocalOuCdn(local,cdn){
  try{await carregarLib(local);}catch(e){await carregarLib(cdn);}
}
function carregarLib(src){
  return new Promise(function(resolve,reject){
    var ex=document.querySelector('script[data-lib="'+src+'"]');
    if(ex&&ex.getAttribute('data-ok')==='1')return resolve();
    var s=document.createElement('script');s.src=src;s.async=true;s.setAttribute('data-lib',src);
    s.onload=function(){s.setAttribute('data-ok','1');resolve();};
    s.onerror=function(){reject(new Error('falha ao carregar'));};
    document.head.appendChild(s);
  });
}
async function garantirExportLibs(){
  if(typeof html2canvas==='undefined')await libLocalOuCdn('lib/html2canvas.min.js','https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  if(!window.jspdf)await libLocalOuCdn('lib/jspdf.umd.min.js','https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
}
/* Imagem da semana para mandar ao aluno: mostra o que está livre e o que está
   ocupado, SEM o nome de ninguém — a agenda é informação dos outros alunos. */
function montarSemanaExport(days){
  const br=d=>String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');
  let html='<div class="sx-head"><div><b>Academia João Victor Tênis</b>'
    +'<span>Horários da semana · '+br(days[0])+' a '+br(days[days.length-1])+'</span></div>'
    +'<div class="sx-emb">JV</div></div>';
  html+='<table class="sx-tbl"><tr><th></th>'
    +days.map(d=>'<th>'+DIAS[d.getDay()]+'<small>'+br(d)+'</small></th>').join('')+'</tr>';
  let algumLivre=false;
  HORAS.forEach(h=>{
    // linha some quando o horário está fechado em todos os dias da semana
    const linha=days.map(d=>{
      const modo=slotModo(d,h);
      // hora do professor não é hora livre da academia: não se oferece ao aluno
      // hora liberada ao professor não é hora livre da academia
      if(modo==='fechado'||slotProfLiberado(d,h))return {cls:'sx-off',txt:'—'};
      const evs=entriesFor(d,h).filter(e=>e.tipo!=='pessoal');
      if(evs.length)return {cls:'sx-ocup',txt:'ocupado'};
      const [hh,mm]=h.split(':');
      const quando=new Date(d.getFullYear(),d.getMonth(),d.getDate(),Number(hh),Number(mm||0));
      if(quando.getTime()<=Date.now())return {cls:'sx-off',txt:'—'};   // já passou
      algumLivre=true;
      return modo==='loc'?{cls:'sx-loc',txt:'livre<br>locação'}:{cls:'sx-livre',txt:'livre'};
    });
    if(linha.every(c=>c.cls==='sx-off'))return;
    html+='<tr><td class="h">'+h+'</td>'+linha.map(c=>'<td><div class="sx-c '+c.cls+'">'+c.txt+'</div></td>').join('')+'</tr>';
  });
  html+='</table>';
  html+='<div class="sx-leg"><span><i class="sx-livre"></i>livre para aula</span>'
    +'<span><i class="sx-loc"></i>livre só para locação</span>'
    +'<span><i class="sx-ocup"></i>ocupado</span></div>';
  html+='<div class="sx-foot">'+(algumLivre?'Escolha um horário livre e me chame no WhatsApp 🎾':'Semana cheia — me chame que a gente encaixa 🎾')+'</div>';
  document.getElementById('sem-export').innerHTML=html;
  return algumLivre;
}
function semanaDias(){
  const mon=new Date(agDate);mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
  return [...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(d.getDate()+i);return d;});
}
async function enviarSemanaImg(){
  toast('Preparando a imagem…');
  try{await garantirExportLibs();}catch(e){toast('Sem internet para gerar a imagem agora');return;}
  if(typeof html2canvas==='undefined'){toast('Recurso indisponível agora');return;}
  const days=semanaDias();
  try{
    montarSemanaExport(days);
    const canvas=await html2canvas(document.getElementById('sem-export'),{backgroundColor:'#FAF7F2',scale:2});
    canvas.toBlob(async(blob)=>{
      if(!blob){toast('Não consegui gerar a imagem');return;}
      const nome='horarios-'+dKey(days[0])+'.png';
      const file=new File([blob],nome,{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        try{await navigator.share({files:[file],title:'Horários da semana · JV Tênis',text:'Horários livres desta semana 🎾'});return;}catch(e){}
      }
      const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=nome;
      document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
      toast('🖼️ Imagem salva — é só mandar no WhatsApp');
    },'image/png');
  }catch(e){toast('Erro ao gerar a imagem');}
}
function montarTorExport(t){
  const grupos=gruposDe(t).filter(g=>t.jogadores.some(p=>p.group===g));
  let html='<div class="tex-head"><div><b>Academia João Victor Tênis</b><span>'+esc(t.nome)+' · '+new Date().toLocaleDateString('pt-BR')+'</span></div><div class="tex-emb">JV</div></div>';
  grupos.forEach(g=>{
    const ranking=rankingDetalhesTor(t,t.jogadores.filter(p=>p.group===g));
    const rows=ranking.map(({p,pos,info,empatado})=>'<tr class="'+(pos===1&&!empatado?'r1':'')+'"><td>'+pos+(empatado?'=':'.')+' '+esc(p.name)+'</td><td>'+(p.v||0)+'</td><td>'+(p.d||0)+'</td><td>'+gamesTextoTor(info)+'</td><td>'+(p.wo||0)+'</td><td class="tex-pts">'+calcPtsTor(p)+'</td></tr>').join('');
    html+='<div class="tex-grp"><h4>Grupo '+g+'</h4><table class="tex-tbl"><thead><tr><th>Jogador</th><th>V</th><th>D</th><th>G</th><th>WO</th><th>Pts</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  });
  html+='<div class="tex-foot">Vitórias, menos derrotas, depois games. * Games parciais · — sem placar · = desempate pendente.</div>';
  document.getElementById('tor-export').innerHTML=html;
}
function barragemCanvas(){
  const t=torAtual();
  const grupos=gruposDe(t).filter(g=>t.jogadores.some(p=>p.group===g));
  if(!grupos.length){toast('Sem jogadores para compartilhar');return Promise.reject('vazio');}
  montarTorExport(t);
  return html2canvas(document.getElementById('tor-export'),{backgroundColor:'#ffffff',scale:2});
}
async function salvarBarragemImg(){
  toast('Preparando imagem…');
  try{await garantirExportLibs();}catch(e){toast('Sem internet para gerar a imagem agora');return;}
  if(typeof html2canvas==='undefined'){toast('Recurso indisponível agora');return;}
  try{
    const canvas=await barragemCanvas();
    canvas.toBlob(async(blob)=>{
      if(!blob){toast('Não consegui gerar a imagem');return;}
      const file=new File([blob],'barragem-jvtenis.png',{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        try{await navigator.share({files:[file],title:'Barragem · JV Tênis',text:'Classificação da Barragem 🎾'});return;}catch(e){}
      }
      const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='barragem-jvtenis.png';
      document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
      toast('🖼️ Imagem salva!');
    },'image/png');
  }catch(e){if(e!=='vazio')toast('Erro ao gerar imagem');}
}
async function baixarBarragemPDF(){
  toast('Preparando PDF…');
  try{await garantirExportLibs();}catch(e){toast('Sem internet para gerar o PDF agora');return;}
  if(typeof html2canvas==='undefined'||!window.jspdf){toast('Recurso indisponível agora');return;}
  try{
    const canvas=await barragemCanvas();
    const img=canvas.toDataURL('image/png');
    const {jsPDF}=window.jspdf;const pdf=new jsPDF('p','mm','a4');
    const margin=10,pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight();
    let iw=pw-margin*2,ih=canvas.height*iw/canvas.width;
    if(ih>ph-margin*2){ih=ph-margin*2;iw=canvas.width*ih/canvas.height;}
    pdf.addImage(img,'PNG',(pw-iw)/2,margin,iw,ih);
    pdf.save('barragem-jvtenis.pdf');
    toast('📄 PDF salvo!');
  }catch(e){if(e!=='vazio')toast('Erro ao gerar PDF');}
}
/* ===== Homenagens do torneio: arte + mensagem para 1º e 2º de cada categoria =====
   De onde vêm os nomes: a etapa em andamento (ou encerrada) pela mesma
   classificação que encerrarEtapa() usa. Se a etapa nova ainda não tem nenhum
   resultado, vale a última etapa encerrada — é logo depois de encerrar que a
   homenagem faz sentido. A arte é desenhada direto no canvas (sem depender de
   biblioteca de fora) no formato de post, 1080×1350. */
let HOM_LISTA=[],HOM_PARCIAL=false;
function homenageados(t){
  const semResultado=!(t.jogadores||[]).some(p=>(Number(p.v)||0)+(Number(p.d)||0)+(Number(p.wo)||0)>0);
  const fins=(t.etapasFin||[]).slice().sort((a,b)=>b.etapa-a.etapa);
  let base,etapa,parcial=false;
  if(!t.encerrada&&semResultado&&fins.length){base=fins[0].campeoes||[];etapa='Etapa '+fins[0].etapa;}
  else{base=campeoesDe(t);etapa=etapaLabel(t);parcial=!t.encerrada;}
  const out=[];
  base.forEach(c=>{
    [[1,c.campeao],[2,c.vice]].forEach(([pos,nome])=>{
      if(!nome||nome==='—')return;
      out.push({pos,nome:String(nome),grupo:c.grupo,cat:nomeGrupo(t,c.grupo),torneio:t.nome||'Torneio',etapa});
    });
  });
  return {lista:out,parcial};
}
/* Só usa o telefone de quem está VINCULADO ao cadastro no torneio (🔗).
   Adivinhar pelo primeiro nome podia mandar o parabéns para a pessoa errada. */
function homAluno(t,h){
  const js=(t.jogadores||[]).filter(p=>p.name===h.nome);
  const j=js.find(p=>p.group===h.grupo)||js[0];
  if(!j)return null;
  return DB.alunos.find(a=>a.id===j.alunoId)||(j.cod?DB.alunos.find(a=>String(a.codigo||'')===String(j.cod)):null)||null;
}
function homCatFrase(h){return /^Grupo /.test(h.cat)?('no *'+h.cat+'*'):('na categoria *'+h.cat+'*');}
function homMensagem(h){
  const nome=h.nome.split(' ')[0];
  const onde=homCatFrase(h)+' — '+h.torneio+', '+h.etapa;   // sem "da/do": o nome do torneio pode ser masculino ou feminino
  return h.pos===1
    ?'🏆 Parabéns, '+nome+'! Você conquistou o *1º lugar* '+onde+'.\n\n'
      +'Esse resultado é fruto de cada treino, de cada jogo e da sua dedicação em quadra. Tenho muito orgulho da sua evolução — siga firme! 🎾\n\n— João Victor · JV Tênis'
    :'🥈 Parabéns, '+nome+'! Você ficou com o *2º lugar* '+onde+'.\n\n'
      +'Campanha de muita garra e consistência — o topo está cada vez mais perto. Tenho muito orgulho da sua evolução. Bora para a próxima! 🎾\n\n— João Victor · JV Tênis';
}
/* letras espaçadas sem depender de ctx.letterSpacing (não existe em todo Safari) */
function homTextoEspacado(ctx,txt,x,y,esp){
  const chars=[...txt];
  const total=chars.reduce((w,c)=>w+ctx.measureText(c).width,0)+esp*(chars.length-1);
  let cx=x-total/2;
  const al=ctx.textAlign;ctx.textAlign='left';
  chars.forEach(c=>{ctx.fillText(c,cx,y);cx+=ctx.measureText(c).width+esp;});
  ctx.textAlign=al;
}
function homArte(h){
  const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;
  const ctx=c.getContext('2d');
  const ouro=h.pos===1;
  // Saibro com bolinha no tema Saibro (pedido do João, 28/10); Verde clássico como antes.
  const S=temaAtual()!=='classico';
  const SERIF="'Cormorant Garamond',Georgia,'Times New Roman',serif", SANS="'DM Sans',system-ui,-apple-system,sans-serif";
  /* fundo */
  const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,S?'#18271F':'#0B3A2A');bg.addColorStop(1,S?'#050C09':'#03170F');
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const glow=ctx.createRadialGradient(W/2,470,40,W/2,470,620);
  glow.addColorStop(0,ouro?'rgba(232,184,62,.30)':'rgba(220,226,232,.22)');glow.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
  /* quadra vista de cima, bem discreta */
  ctx.strokeStyle=S?'rgba(240,230,214,.10)':'rgba(224,185,79,.11)';ctx.lineWidth=4;
  const qx=150,qy=110,qw=W-300,qh=H-220;
  ctx.strokeRect(qx,qy,qw,qh);
  ctx.strokeRect(qx+qw*0.125,qy,qw*0.75,qh);
  ctx.beginPath();ctx.moveTo(qx,qy+qh/2);ctx.lineTo(qx+qw,qy+qh/2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(qx+qw*0.125,qy+qh*0.23);ctx.lineTo(qx+qw*0.875,qy+qh*0.23);
  ctx.moveTo(qx+qw*0.125,qy+qh*0.77);ctx.lineTo(qx+qw*0.875,qy+qh*0.77);
  ctx.moveTo(W/2,qy+qh*0.23);ctx.lineTo(W/2,qy+qh*0.77);ctx.stroke();
  /* moldura */
  ctx.strokeStyle=S?'rgba(224,130,79,.62)':'rgba(224,185,79,.55)';ctx.lineWidth=3;ctx.strokeRect(40,40,W-80,H-80);
  ctx.textAlign='center';ctx.textBaseline='alphabetic';
  /* topo */
  ctx.fillStyle=S?'#E0824F':'#E0B94F';ctx.font='800 28px '+SANS;homTextoEspacado(ctx,'ACADEMIA JOÃO VICTOR TÊNIS',W/2,130,6);
  ctx.fillStyle='rgba(246,242,234,.78)';ctx.font='600 30px '+SANS;
  ctx.fillText((h.torneio+' · '+h.etapa).toUpperCase().slice(0,48),W/2,180);
  /* fita da medalha */
  const cy=500,r=165;
  ctx.fillStyle=S?'#C2582E':ouro?'#1E6B45':'#2C4F77';
  ctx.beginPath();ctx.moveTo(W/2-120,cy-r-95);ctx.lineTo(W/2-35,cy-r-95);ctx.lineTo(W/2+20,cy-r+40);ctx.lineTo(W/2-60,cy-r+40);ctx.closePath();ctx.fill();
  ctx.fillStyle=S?'#9E4422':ouro?'#16533A':'#22405F';
  ctx.beginPath();ctx.moveTo(W/2+120,cy-r-95);ctx.lineTo(W/2+35,cy-r-95);ctx.lineTo(W/2-20,cy-r+40);ctx.lineTo(W/2+60,cy-r+40);ctx.closePath();ctx.fill();
  /* medalha */
  const mg=ctx.createLinearGradient(W/2-r,cy-r,W/2+r,cy+r);
  if(ouro){mg.addColorStop(0,'#FFE9A0');mg.addColorStop(.45,'#E8B83E');mg.addColorStop(1,'#946010');}
  else{mg.addColorStop(0,'#FFFFFF');mg.addColorStop(.45,'#C9D1D8');mg.addColorStop(1,'#7D8891');}
  ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=40;ctx.shadowOffsetY=14;
  ctx.fillStyle=mg;ctx.beginPath();ctx.arc(W/2,cy,r,0,Math.PI*2);ctx.fill();
  ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.strokeStyle=ouro?'rgba(120,80,10,.55)':'rgba(70,80,90,.5)';ctx.lineWidth=6;
  ctx.beginPath();ctx.arc(W/2,cy,r-22,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle=ouro?'#3B2A06':'#2A3138';ctx.font='600 190px '+SERIF;ctx.fillText(h.pos+'º',W/2+6,cy+66);
  /* colocação e categoria */
  ctx.fillStyle=ouro?'#F2D575':'#E3E8EC';ctx.font='800 44px '+SANS;homTextoEspacado(ctx,h.pos+'º LUGAR',W/2,cy+r+95,10);
  ctx.fillStyle='rgba(246,242,234,.9)';ctx.font='600 36px '+SANS;
  ctx.fillText(/^Grupo /.test(h.cat)?h.cat:('Categoria '+h.cat),W/2,cy+r+150);
  /* nome: cabe numa linha; se não couber, quebra em duas */
  const maxW=900;let tam=124,linhas=[h.nome];
  ctx.fillStyle='#FFFFFF';
  for(;tam>=78;tam-=4){ctx.font='600 '+tam+'px '+SERIF;if(ctx.measureText(h.nome).width<=maxW)break;}
  if(tam<78){
    const p=h.nome.split(' '),meio=Math.ceil(p.length/2);
    linhas=[p.slice(0,meio).join(' '),p.slice(meio).join(' ')].filter(Boolean);
    for(tam=110;tam>48;tam-=4){ctx.font='600 '+tam+'px '+SERIF;if(linhas.every(l=>ctx.measureText(l).width<=maxW))break;}
  }
  const yNome=cy+r+290-(linhas.length-1)*tam*0.2;
  linhas.forEach((l,i)=>ctx.fillText(l,W/2,yNome+i*tam*0.95));
  /* parabéns */
  ctx.fillStyle=S?'#EADFCB':'#F6DB86';ctx.font='italic 400 58px '+SERIF;ctx.fillText('Parabéns pela conquista!',W/2,Math.max(1110,yNome+(linhas.length-1)*tam*0.95+88));
  /* bolinha e assinatura */
  const by=1222;ctx.fillStyle='#D7E64A';ctx.beginPath();ctx.arc(W/2,by,20,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(W/2-26,by,20,-0.9,0.9);ctx.stroke();ctx.beginPath();ctx.arc(W/2+26,by,20,Math.PI-0.9,Math.PI+0.9);ctx.stroke();
  ctx.fillStyle='rgba(246,242,234,.7)';ctx.font='600 26px '+SANS;homTextoEspacado(ctx,'DA BASE AO TOPO',W/2,1285,5);
  return c;
}
async function homFontes(){
  try{await Promise.all(["600 120px 'Cormorant Garamond'","italic 400 58px 'Cormorant Garamond'","800 40px 'DM Sans'","600 30px 'DM Sans'"].map(f=>document.fonts.load(f)));}catch(e){}
}
async function abrirHomenagens(){
  const t=torAtual();
  const {lista,parcial}=homenageados(t);
  HOM_LISTA=lista;HOM_PARCIAL=parcial;
  const box=document.getElementById('hom-box');if(!box)return;
  if(!lista.length){toast('Ainda não há 1º e 2º lugar: registre os resultados primeiro');return;}
  document.getElementById('ov-tor-hom').classList.add('on');
  box.innerHTML='<p class="hint">Preparando as artes…</p>';
  await homFontes();
  const grupos=[];lista.forEach((h,i)=>{let g=grupos.find(x=>x.grupo===h.grupo);if(!g){g={grupo:h.grupo,cat:h.cat,itens:[]};grupos.push(g);}g.itens.push(i);});
  let html=(parcial?'<p class="hom-aviso">⚠️ A etapa ainda está em andamento: estes são o 1º e o 2º lugar <b>de agora</b>. Para a homenagem final, encerre a etapa antes.</p>':'')
    +'<button class="btn btn-clay hom-todas" onclick="homCompartilharTodas()">📤 Compartilhar todas as artes ('+lista.length+')</button>';
  grupos.forEach(g=>{
    html+='<div class="hom-cat">'+esc(/^Grupo /.test(g.cat)?g.cat:('Categoria '+g.cat))+'</div>';
    g.itens.forEach(i=>{
      const h=lista[i],al=homAluno(t,h);
      const img=homArte(h).toDataURL('image/jpeg',0.82);
      html+='<div class="hom-item"><img class="hom-thumb" src="'+img+'" alt="Arte de '+esc(h.nome)+'">'
        +'<div class="hom-info"><b>'+(h.pos===1?'🥇':'🥈')+' '+esc(h.nome)+'</b>'
        +'<span>'+(al&&al.tel?'📱 WhatsApp do cadastro':'sem telefone vinculado — a mensagem vai por compartilhar')+'</span>'
        +'<div class="hom-bts"><button class="btn btn-ghost" onclick="homCompartilharArte('+i+')">🖼️ Arte</button>'
        +'<button class="btn btn-ghost" onclick="homEnviarMensagem('+i+')">💬 Mensagem</button></div></div></div>';
    });
  });
  box.innerHTML=html;
}
function homBlob(h){return new Promise(ok=>homArte(h).toBlob(b=>ok(b),'image/png'));}
function homArquivo(h,blob){
  const nome='parabens-'+h.pos+'lugar-'+String(h.nome).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.png';
  return new File([blob],nome,{type:'image/png'});
}
function homBaixar(file){
  const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=file.name;
  document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(()=>URL.revokeObjectURL(url),4000);
}
async function homCompartilharArte(i){
  const h=HOM_LISTA[i];if(!h)return;
  await homFontes();
  const blob=await homBlob(h);if(!blob){toast('Não consegui gerar a arte');return;}
  const file=homArquivo(h,blob);
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],text:homMensagem(h)});return;}catch(e){if(e&&e.name==='AbortError')return;}
  }
  homBaixar(file);toast('🖼️ Arte salva');
}
async function homCompartilharTodas(){
  if(!HOM_LISTA.length)return;
  toast('Preparando '+HOM_LISTA.length+' artes…');
  await homFontes();
  const files=[];for(const h of HOM_LISTA){const b=await homBlob(h);if(b)files.push(homArquivo(h,b));}
  if(navigator.canShare&&navigator.canShare({files})){
    try{await navigator.share({files,title:'Homenagens · '+torAtual().nome});return;}catch(e){if(e&&e.name==='AbortError')return;}
  }
  files.forEach(homBaixar);toast('🖼️ '+files.length+' artes salvas');
}
async function homEnviarMensagem(i){
  const h=HOM_LISTA[i];if(!h)return;
  const txt=homMensagem(h), al=homAluno(torAtual(),h);
  if(al&&al.tel){window.open('https://wa.me/'+foneWhats(al.tel)+'?text='+encodeURIComponent(txt),'_blank');return;}
  if(navigator.share){try{await navigator.share({text:txt});return;}catch(e){if(e&&e.name==='AbortError')return;}}
  try{await navigator.clipboard.writeText(txt);toast('📋 Mensagem copiada — cole no WhatsApp de '+h.nome.split(' ')[0]);}
  catch(e){prompt('Copie a mensagem:',txt);}
}
/* Resultados enviados pelos alunos (fila no Firebase) */
let torFila=[];
async function syncTorneio(silent){
  if(!hasCloud()){renderTorLog();return;}
  try{
    await carregarVinculos(true);
    const snap=await window.fbDB.ref('jvtenis/fila_torneio').get();
    const val=snap.exists()?snap.val():{};
    torFila=Object.entries(val||{}).map(([key,m])=>({key,...m})).filter(p=>pedidoConfiavel(p)).sort((a,b)=>(a.ts||0)-(b.ts||0));
  }catch(e){torFila=[];}
  renderTorLog();
}
/* Torneio a que o resultado do aluno pertence: o que ele escolheu no app;
   sem isso (versão antiga, torneio apagado), o que está aberto na Gestão. */
function torDoPedido(m){ensureTorneios();return (m&&m.torneioId&&DB.torneios.lista[m.torneioId])||torAtual();}
/* Placar que o aluno mandou: sets conferidos quando vierem na ordem jogador 1 ×
   jogador 2 e baterem com o vencedor; senão o texto como chegou. */
function placarDoPedidoTor(m){
  if(m.tipo==='wo')return {sets:[],placar:''};
  const r=Array.isArray(m.sets)?avaliarSetsTor(m.sets):null;
  if(r&&!r.erro&&r.sets.length&&(r.lado===0?m.p1:m.p2)===m.vencedor)return {sets:r.sets,placar:placarTorTxt(r.sets,r.lado)};
  return {sets:[],placar:m.score?String(m.score).trim().slice(0,40):''};
}
function renderTorLog(){
  const wrap=document.getElementById('tor-log-wrap');if(!wrap)return;
  if(!torFila.length){wrap.innerHTML='';return;}
  const aberto=torAtual();
  wrap.innerHTML='<div class="tor-log"><h4>📥 Resultados enviados pelos alunos ('+torFila.length+')</h4>'+
    torFila.map(m=>{
      const t=torDoPedido(m),adv=m.vencedor===m.p1?m.p2:m.p1,pl=placarDoPedidoTor(m).placar;
      const desc=m.tipo==='wo'?(esc(m.vencedor)+' venceu '+esc(adv)+' por W.O.'):(esc(m.vencedor)+' venceu '+esc(adv));
      const det=[esc(nomeGrupo(t,m.group||'A')),pl?esc(pl):'','por '+esc(m.nome||'aluno'),t!==aberto?esc(t.nome):''].filter(Boolean).join(' · ');
      return '<div class="row"><div style="flex:1;min-width:0"><div><b style="color:var(--gold-light)">'+desc+'</b></div><div style="opacity:.72;font-size:11px;margin-top:2px">'+det+'</div></div><div style="display:flex;gap:6px"><button class="ap" onclick="aplicarFilaTor(\''+argJs(m.key)+'\')">Aplicar</button><button class="ds" aria-label="Descartar" onclick="descartarFilaTor(\''+argJs(m.key)+'\')">✕</button></div></div>';
    }).join('')+'</div>';
}
function aplicarFilaTor(key){
  const m=torFila.find(x=>x.key===key);if(!m)return;
  const t=torDoPedido(m);const g=m.group||'A';
  if(!m.p1||!m.p2||m.p1===m.p2||(m.vencedor!==m.p1&&m.vencedor!==m.p2)){toast('Resultado incompleto: descarte e lance pelo 🎾 Lançar resultado');return;}
  const rep=jogoRepetidoTor(t,g,m.p1,m.p2);
  if(rep&&!confirm(m.p1+' × '+m.p2+' já tem jogo lançado nesta etapa ('+rep.venc+' venceu'+(placarDoJogo(rep)?' · '+placarDoJogo(rep):'')+').\nAplicar este resultado também?'))return;
  [m.p1,m.p2].forEach(n=>{if(n&&!t.jogadores.some(p=>p.group===g&&p.name===n))t.jogadores.push({group:g,name:n,v:0,d:0,wo:0,order:t.jogadores.length});});
  aplicarResultadoTor(t,g,m.p1,m.p2,m.vencedor,m.tipo||'normal');
  const pl=placarDoPedidoTor(m);
  registrarJogoTor(t,{grupo:g,p1:m.p1,p2:m.p2,venc:m.vencedor,tipo:m.tipo==='wo'?'wo':'normal',sets:pl.sets,placar:pl.placar,origem:'aluno',por:m.nome});
  persist();
  if(hasCloud())window.fbDB.ref('jvtenis/fila_torneio/'+key).remove().catch(()=>{});
  torFila=torFila.filter(x=>x.key!==key);renderTorneio();
  toast('Resultado aplicado ✓'+(t!==torAtual()?' em '+t.nome:''));
}
function descartarFilaTor(key){
  if(hasCloud())window.fbDB.ref('jvtenis/fila_torneio/'+key).remove().catch(()=>{});
  torFila=torFila.filter(x=>x.key!==key);renderTorLog();
}
/* Verifica resultados de alunos a cada 45s quando a aba está aberta */
setInterval(()=>{const pg=document.getElementById('pg-torneio');if(pg&&pg.classList.contains('on'))syncTorneio(true);},45000);


function atividadesHoje(){
  const hoje=new Date();
  const out=[];
  HORAS.forEach(h=>{entriesFor(hoje,h).forEach(e=>{
    if(e.titulo==='☔ Chuva'||e.tipo==='bloqueio')return;
    const a=e.alunoId?DB.alunos.find(x=>x.id===e.alunoId):null;
    out.push({a:a,titulo:e.titulo,hora:h,tipo:e.tipo});
  });});
  return {date:hoje,list:out};
}
function confirmarInternoHoje(id,hora){
  const hoje=new Date(),dk=dKey(hoje);
  DB.confirmacoes=DB.confirmacoes||{};
  const k=id+'|'+dk+'|'+hora;DB.confirmacoes[k]=!DB.confirmacoes[k];
  persist();renderAtividadesHoje();
  toast(DB.confirmacoes[k]?'✅ Aula confirmada.':'Confirmação desfeita.');
}
function confirmarAulaWaHoje(id,hora){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(!a.tel){toast('Sem telefone cadastrado para '+a.nome);return;}
  const h=new Date();
  const msg=encodeURIComponent('Olá '+a.nome.split(' ')[0]+'! 🎾 Passando para confirmar seu horário de hoje ('+h.getDate()+'/'+(h.getMonth()+1)+') às '+hora+'. Qualquer coisa me avisa. 😊');
  window.open('https://wa.me/'+foneWhats(a.tel)+'?text='+msg,'_blank');
}
function renderAtividadesHoje(){
  const box=document.getElementById('atividades-hoje');if(!box)return;
  const r=atividadesHoje(),dk=dKey(r.date),CF=DB.confirmacoes||{};
  const n=document.getElementById('jh-atv-n');if(n)n.textContent='('+r.list.length+')';
  const mais=document.getElementById('jh-atv-mais'),maisTxt=document.getElementById('jh-atv-mais-txt');
  if(!r.list.length){
    box.innerHTML='<div class="jv-today-empty">Nenhuma atividade agendada para hoje.</div>';
    if(maisTxt)maisTxt.textContent='Abrir agenda do dia';
    return;
  }
  const LBL={aula:'Aula',grupo:'Grupo',personal:'Personal',locacao:'Locação',pessoal:'Compromisso',torneio:'Torneio'};
  /* Recolhido mostra as 4 próximas (a que está acontecendo entra). As que já
     passaram só aparecem em "ver todas" — somem da frente, não do dia. */
  const agora=new Date(),minAgora=agora.getHours()*60+agora.getMinutes();
  const minDe=h=>{const p=String(h).split(':');return (+p[0])*60+(+p[1]||0);};
  let ini=r.list.findIndex(it=>minDe(it.hora)+60>minAgora);
  if(ini<0)ini=Math.max(0,r.list.length-4);
  ini=Math.min(ini,Math.max(0,r.list.length-4));
  const lista=(atvInicioTodas||r.list.length<=4)?r.list:r.list.slice(ini,ini+4);
  const WA='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M12 2.4a9.1 9.1 0 0 0-7.8 13.8L3 21l4.9-1.3A9.1 9.1 0 1 0 12 2.4zm0 2.2a6.9 6.9 0 0 1 5.9 10.5l-.4.6.7 2.6-2.7-.7-.6.4A6.9 6.9 0 1 1 12 4.6z"/><path d="M8.6 7.4c.3-.3.8-.4 1.1 0l1.1 1.7c.2.3.1.6-.1.9l-.6.7c-.2.2-.2.5 0 .7.7 1 1.6 1.8 2.7 2.3.3.1.5.1.7-.1l.7-.8c.2-.3.6-.3.9-.1l1.7 1.1c.3.2.4.6.2.9-.5.9-1.4 1.4-2.5 1.4-3.7-.2-7.5-4-7.7-7.7 0-.4.2-.8.8-1z"/></svg>';
  box.innerHTML=lista.map(function(it){
    const lbl=LBL[it.tipo]||it.tipo||'Atividade';
    const nome=it.a?it.a.nome:(it.titulo||lbl);
    const passou=minDe(it.hora)+60<=minAgora;
    let acoes='';
    if(it.a){
      const jaJoao=!!CF[it.a.id+'|'+dk+'|'+it.hora];
      acoes='<button class="jh-conf'+(jaJoao?' ok':'')+'" onclick="confirmarInternoHoje(\''+it.a.id+'\',\''+it.hora+'\')"><i aria-hidden="true">✓</i>'+(jaJoao?'Horário confirmado':'Confirmar horário')+'</button>'
        +(it.a.tel?'<button class="jh-wa" onclick="confirmarAulaWaHoje(\''+it.a.id+'\',\''+it.hora+'\')" aria-label="Confirmar pelo WhatsApp com '+esc(nome)+'">'+WA+'</button>':'<span class="jh-wa vazio"></span>');
    }
    const jaAluno=it.a&&!!CONF_ALUNOS[(it.a.codigo||'')+'|'+dk+'|'+it.hora];
    return '<div class="jh-atv-item'+(passou?' passou':'')+'">'
      +'<span class="jh-atv-h">'+esc(it.hora)+'</span>'
      +'<span class="jh-atv-nome">'+esc(nome)+'<small class="jh-atv-t2">'+esc(lbl)+'</small>'+(jaAluno?'<small>✓ aluno confirmou</small>':'')+'</span>'
      +'<span class="jh-atv-tipo">'+esc(lbl)+'</span>'
      +'<span class="jh-atv-acoes">'+acoes+'</span></div>';
  }).join('');
  if(maisTxt)maisTxt.textContent=r.list.length<=4?'Abrir agenda do dia':(atvInicioTodas?'Mostrar só as próximas':'Ver todas as atividades do dia ('+r.list.length+')');
}

function aulasAmanha(){
  const am=new Date();am.setDate(am.getDate()+1);
  const out=[];
  HORAS.forEach(h=>{entriesFor(am,h).forEach(e=>{
    if(e.titulo==='☔ Chuva')return;
    const a=e.alunoId?DB.alunos.find(x=>x.id===e.alunoId):null;
    out.push({a:a,titulo:e.titulo,hora:h,tipo:e.tipo});
  });});
  return {date:am,list:out};
}
let CONF_ALUNOS={};   // confirmações feitas pelos alunos (codigo|data|hora)
async function carregarConfirmacoes(){
  if(!hasCloud())return;
  try{
    await carregarVinculos(true);
    const snap=await window.fbDB.ref('jvtenis/fila_confirmacoes').get();
    const v=snap.exists()?(snap.val()||{}):{};const m={};
    Object.keys(v).forEach(k=>{const c=v[k];if(c&&c.codigo&&c.data&&c.hora&&pedidoConfiavel(c))m[c.codigo+'|'+c.data+'|'+c.hora]=true;});
    CONF_ALUNOS=m;
    if(document.getElementById('atividades-hoje'))renderAtividadesHoje();
    const b=document.getElementById('confirm-amanha');if(b)renderConfirmAmanha();
  }catch(e){}
}
var CADASTROS={};
async function carregarCadastros(){
  if(!hasCloud())return;
  try{
    const snap=await window.fbDB.ref('jvtenis/fila_cadastros').get();
    CADASTROS=snap.exists()?(snap.val()||{}):{};
    renderCadastros();
    if(typeof updatePedBadge==='function')updatePedBadge();
    const ov=document.getElementById('ov-ped');if(ov&&ov.classList.contains('on')&&typeof renderPedList==='function')renderPedList();
  }catch(e){}
}
function cadastroContato(c){
  const partes=[];
  if(c&&c.tel)partes.push('📱 '+vincEsc(c.tel));
  if(c&&c.email)partes.push('✉ '+vincEsc(c.email));
  if(c&&c.interesse)partes.push(vincEsc(c.interesse));
  return partes.join(' · ')||'Sem contato informado';
}
function renderCadastros(){
  const wrap=document.getElementById('cadastros-wrap'),box=document.getElementById('cadastros-box');
  if(!wrap||!box)return;
  const keys=Object.keys(CADASTROS||{});
  wrap.style.display=keys.length?'block':'none';
  box.innerHTML=keys.map(k=>{
    const c=CADASTROS[k]||{},keyJs=argJs(k);
    return '<div class="mov"><div class="mov-l"><b>'+vincEsc(c.nome||'—')+'</b><span>'+cadastroContato(c)+'</span></div>'
      +'<div style="display:flex;gap:6px">'
      +'<button class="btn btn-clay" style="padding:6px 10px;font-size:11.5px" onclick="aprovarCadastro(\''+keyJs+'\')">✓ Aprovar acesso</button>'
      +'<button class="btn btn-ghost" style="padding:6px 10px;font-size:11.5px" onclick="descartarCadastro(\''+keyJs+'\')">✕</button>'
      +'</div></div>';
  }).join('');
  if(typeof updatePedBadge==='function')updatePedBadge();
}
async function uidCadastroLivre(uid){
  uid=String(uid||'');
  if(!/^[A-Za-z0-9]{20,128}$/.test(uid))return false;
  if(typeof UID_DONO!=='undefined'&&uid===UID_DONO)return false;
  try{await carregarVinculos(true);}catch(e){}
  if(!VINC_LIDO)return false;                       // sem ler a nuvem, não dá para saber: não liga
  const v=VINCULOS[uid];
  return !(v&&v.ativo===true);
}
async function aprovarCadastro(key){
  const c=CADASTROS[key];if(!c)return;
  if(!fiscalAdmin()){toast('Entre na conta da academia para aprovar o cadastro.');return;}
  let fiscalNovo=null;
  if(await fiscalDisponivel()){
    try{const p=await window.fbDB.ref(FISC_INTAKE+'/'+key).get();if(!fiscalPedidoValido(key,c,p.val())){toast('Cadastro fiscal protegido incompleto. Peça ao aluno os dados antes da aprovação.');return;}fiscalNovo=p.val();
      if(!await uidCadastroLivre(c.uid)){toast('Este aparelho já tem um vínculo ou não foi possível conferi-lo. Cadastro não criado.');return;}}
    catch(e){toast('Não foi possível verificar o cadastro fiscal privado.');return;}
  }
  let cod;do{cod=genCode();}while(DB.alunos.some(x=>x.codigo===cod));
  const id='a'+Date.now();
  const aluno={id:id,nome:String(c.nome||'Novo aluno').slice(0,120),tel:String(c.tel||'').replace(/\D/g,'').slice(0,13),email:String(c.email||'').slice(0,160),tipo:'Particular',plano:0,mensalidade:0,creditos:0,repos:0,locCred:0,status:'pendente',diaVenc:10,codigo:cod,valorAula:160,cardLink:'',mfitLink:''};
  let auto=false;
  if(fiscalNovo){
    const link={codigo:cod,alunoId:id,nome:aluno.nome,ativo:true,ts:Date.now()};
    try{await window.fbDB.ref('jvtenis').update(fiscalAprovacaoPayload(id,c.uid,link,fiscalNovo));VINCULOS[c.uid]=link;auto=true;}
    catch(e){toast('Não foi possível registrar o perfil privado e o acesso. Pedido original preservado.');return;}
  }
  DB.alunos.push(aluno);
  /* O uid vem escrito pelo próprio cadastro, e a regra de fila_cadastros não
     confere se é o aparelho de quem mandou. Antes de ligar, conferir: tem cara
     de uid do Firebase, não é o do dono e não está ligado a outro aluno.
     Fora disso o aluno é criado do mesmo jeito, só que sem acesso automático:
     o aparelho pede aprovação quando abrir o app. */
  const uidOk=!auto&&hasCloud()&&await uidCadastroLivre(c.uid);
  if(!auto&&hasCloud()&&c.uid&&!uidOk)console.warn('cadastro: uid recusado para vínculo automático');
  if(uidOk){
    try{
      const link={codigo:cod,alunoId:id,nome:aluno.nome,ativo:true,ts:Date.now()};
      await window.fbDB.ref('jvtenis/'+VINC_KEY+'/'+c.uid).set(link);
      VINCULOS[c.uid]=link;
      auto=true;
    }catch(e){console.warn('cadastro criado, vínculo automático pendente',e);}
  }
  if(hasCloud())try{await window.fbDB.ref('jvtenis/fila_cadastros/'+key).remove();}catch(e){}
  delete CADASTROS[key];
  logAct('Cadastro aprovado (app/site): '+aluno.nome);
  persist();renderAll();renderCadastros();
  if(typeof renderPedList==='function')renderPedList();
  if(auto){
    /* Pedido fiscal original é mantido para eventual recuperação do cadastro. */
    try{await doPublish();}catch(e){console.warn('publicação após cadastro pendente',e);}
    toast('✓ '+aluno.nome+' criado e acesso liberado automaticamente');
  }else{
    toast('✓ Aluno criado. Código de acesso: '+cod);
  }
}
async function descartarCadastro(key){
  if(!confirm('Descartar este pedido de cadastro?'))return;
  if(hasCloud())try{await window.fbDB.ref('jvtenis/fila_cadastros/'+key).remove();}catch(e){}
  delete CADASTROS[key];renderCadastros();
  if(typeof renderPedList==='function')renderPedList();
  toast('Pedido descartado.');
}
function confirmarInterno(id,hora){
  const r=aulasAmanha();const dk=dKey(r.date);
  DB.confirmacoes=DB.confirmacoes||{};
  const k=id+'|'+dk+'|'+hora;DB.confirmacoes[k]=!DB.confirmacoes[k];
  persist();renderConfirmAmanha();
  toast(DB.confirmacoes[k]?'✅ Aula confirmada (interno).':'Confirmação desfeita.');
}
function renderConfirmAmanha(){
  const box=document.getElementById('confirm-amanha');if(!box)return;
  const r=aulasAmanha();const dk=dKey(r.date);
  const dl=document.getElementById('confirm-amanha-data');
  if(dl)dl.textContent=DIAS[r.date.getDay()]+' '+r.date.getDate()+'/'+(r.date.getMonth()+1);
  if(!r.list.length){box.innerHTML='<div class="empty" style="padding:12px">Nada agendado para amanhã.</div>';return;}
  const LBL={aula:'Aula',grupo:'Grupo',personal:'Personal',locacao:'Locação',pessoal:'Compromisso',bloqueio:'Bloqueio'};
  const CF=DB.confirmacoes||{};
  box.innerHTML=r.list.map(function(it){
    var lbl=LBL[it.tipo]||it.tipo;
    var nome=it.a?it.a.nome:(it.titulo||lbl);
    var cliente=['aula','grupo','personal','locacao','torneio'].indexOf(it.tipo)>=0;
    var right='';
    if(it.a){
      var jaJoao=!!CF[it.a.id+'|'+dk+'|'+it.hora];
      var jaAluno=!!CONF_ALUNOS[(it.a.codigo||'')+'|'+dk+'|'+it.hora];
      var badge=jaAluno?'<span style="font-size:10.5px;color:#2E7D52;font-weight:800">✓ aluno confirmou</span>':'';
      right='<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end">'+badge
        +'<button class="btn '+(jaJoao?'btn-ghost':'btn-clay')+'" style="padding:6px 10px;font-size:11.5px" onclick="confirmarInterno(\''+it.a.id+'\',\''+it.hora+'\')">'+(jaJoao?'✓ Horário confirmado':'✅ Confirmar horário')+'</button>'
        +(it.a.tel?'<button class="btn btn-ghost" style="padding:6px 10px;font-size:11.5px" onclick="confirmarAulaWa(\''+it.a.id+'\',\''+it.hora+'\')">📲 WhatsApp</button>':'')
        +'</div>';
    } else if(cliente) right='<span class="ca-semvinc" style="font-size:11px">sem vínculo</span>';
    return '<div class="mov"><div class="mov-l"><b>'+esc(nome)+'</b><span>'+it.hora+' · '+lbl+'</span></div>'+right+'</div>';
  }).join('');
}
function confirmarAulaWa(id,hora){
  const a=DB.alunos.find(x=>x.id===id);if(!a)return;
  if(!a.tel){toast('Sem telefone cadastrado para '+a.nome);return;}
  const am=new Date();am.setDate(am.getDate()+1);
  const msg=encodeURIComponent('Olá '+a.nome.split(' ')[0]+'! 🎾 Passando para confirmar seu horário amanhã ('+am.getDate()+'/'+(am.getMonth()+1)+') às '+hora+'. Posso confirmar? Qualquer coisa me avisa. 😊');
  window.open('https://wa.me/'+foneWhats(a.tel)+'?text='+msg,'_blank');
}
/* Encolhe o cabeçalho depois de uns 40px de rolagem. Histerese (40 para
   encolher, 20 para voltar) evita o cabeçalho piscar quando a rolagem para
   bem no limite. */
(function cabecalhoCompacto(){
  let compacto=false;
  const aplica=()=>{
    const t=document.querySelector('.top');if(!t)return;
    const y=window.scrollY||document.documentElement.scrollTop||0;
    if(!compacto&&y>40){compacto=true;t.classList.add('compacto');}
    else if(compacto&&y<20){compacto=false;t.classList.remove('compacto');}
  };
  window.addEventListener('scroll',()=>{requestAnimationFrame(aplica);},{passive:true});
})();
/* Rede de proteção do iPhone (29/10): se, depois de uma rolagem, a tela ficar
   desencaixada (a parte visível deslocada da página: topo atrás do relógio e
   barra de baixo no meio), dá um empurrãozinho de 1 px para o iPhone encaixar
   de novo. Não mexe com teclado aberto nem com zoom de dois dedos; no máximo
   duas tentativas por vez. Em outros aparelhos o deslocamento é sempre 0 e
   nada acontece. */
(function encaixarTela(){
  const vv=window.visualViewport;if(!vv)return;
  let espera=0,tentativas=0;
  const confere=()=>{
    const a=document.activeElement;
    if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;
    if(Math.abs(vv.scale-1)>0.01||Math.abs(vv.offsetTop)<=1){tentativas=0;return;}
    if(tentativas>=2)return;
    tentativas++;
    const h=document.documentElement,antes=h.style.scrollBehavior;h.style.scrollBehavior='auto';
    window.scrollBy(0,1);window.scrollBy(0,-1);h.style.scrollBehavior=antes;
  };
  const agenda=()=>{clearTimeout(espera);espera=setTimeout(confere,200);};
  window.addEventListener('scroll',agenda,{passive:true});vv.addEventListener('resize',agenda);vv.addEventListener('scroll',agenda);
})();
/* ===== Textos longos encolhidos (20/10) =====
   Pedido do João: em vez de muito texto aberto, mostrar só o começo e uma
   setinha para abrir e fechar. Vale para as explicações (.hint/.sub e notas
   das janelas): com mais de 3 linhas, ficam só as 2 primeiras + "▾ ver mais".
   Só muda a aparência: o texto continua inteiro na página. Texto que não pode
   ser escondido (aviso de erro, confirmação) leva data-enc="nao".
   Mede só o que está à vista; telas e janelas fechadas são medidas quando
   abrem (o observador vê a classe "on" mudar). */
const ENC_SEL='.page p.hint,.page p.sub,.modal p.hint,.modal p.sub,.jhd .jhd-nota,#pg-graf p.hint';
function encurtarTextosLongos(){
  document.querySelectorAll(ENC_SEL).forEach(p=>{
    if(p.dataset.enc||!p.offsetParent)return;
    const cs=getComputedStyle(p);if(cs.display!=='block')return;
    const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.4;
    if(p.scrollHeight<=lh*3.3){return;}
    p.dataset.enc='1';p.classList.add('enc-curto');
    const b=document.createElement('button');b.type='button';b.className='enc-btn';
    b.setAttribute('aria-expanded','false');b.textContent='▾ ver mais';
    b.style.color=cs.color;   // mesma cor do texto que ela abre (já medida para aquele fundo)
    b.onclick=ev=>{ev.stopPropagation();const ab=p.classList.toggle('enc-aberto');b.setAttribute('aria-expanded',String(ab));b.textContent=ab?'▴ ver menos':'▾ ver mais';};
    p.insertAdjacentElement('afterend',b);
  });
}
(function observarTextosLongos(){
  /* Antes do próximo desenho da tela (requestAnimationFrame): o texto já
     aparece encolhido, sem "pulo". Com a aba em segundo plano o rAF dorme;
     o setTimeout garante que roda assim mesmo. */
  let t=null;const roda=()=>{if(!t)return;t=null;try{encurtarTextosLongos();}catch(e){}};
  const agenda=()=>{if(t)return;t=1;requestAnimationFrame(roda);setTimeout(roda,200);};
  try{new MutationObserver(agenda).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});}catch(e){}
  window.addEventListener('resize',agenda);agenda();
})();
/* Gráficos em 3 abas (12/11, pedido do João): Dinheiro, Alunos e aulas, Quadra.
   "Visão do negócio" fica sempre em cima. O app lembra a última aba. */
function abaGraficos(g,btn){
  if(!['dinheiro','alunos','quadra'].includes(g))g='dinheiro';
  document.querySelectorAll('#pg-graf .graf-grupo').forEach(el=>{el.hidden=el.dataset.grupo!==g;});
  document.querySelectorAll('#graf-abas button').forEach(b=>{const on=b.dataset.grupo===g;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));});
  try{localStorage.setItem('jv-graf-aba',g);}catch(e){}
  if(btn)try{encurtarTextosLongos();}catch(e){}
}
function renderAll(){
  carregarAvatarGestao();renderProtecaoDados();
  document.getElementById('month-label').textContent=MESES[curMonth]+' '+curYear;
  const safe=(fn,nome)=>{try{fn();}catch(e){console.warn('Render '+nome+' falhou:',e);}};
  if(document.getElementById('pg-fech')?.classList.contains('on'))safe(abrirFechamento,'fechamento');
  safe(updateEyeBtn,'olho');safe(renderAlunos,'alunos');safe(renderQuickLanc,'botoescaixa');safe(renderMovs,'caixa');safe(renderDash,'inicio');safe(renderAtividadesHoje,'atividadeshoje');safe(renderFin,'financeiro');safe(renderAgenda,'agenda');safe(renderTorneio,'torneio');safe(renderConfirmAmanha,'confirmamanha');safe(renderAvaliacoes,'avaliacoes');safe(checarBackup,'backup');safe(renderConta,'conta');safe(prepararAluguel,'aluguel');
}
// espera o Firebase ficar pronto (até ~6s) antes de carregar; nunca trava
(function esperarESubir(t){
  if(window.JV_DEMO||window.fbDB||t>=40){load();return;}
  setTimeout(()=>esperarESubir(t+1),150);
})(0);


// Dados fiscais ficam exclusivamente em nós RTDB separados protegidos pelo UID do dono.
// Não entram em DB, publicação legada, JSON de backup, logs ou voz.
const FISC_KEYS=['nome','cpf','endereco','cep','tel','email','nascimento','pagador'];
const FISC_ROOT='jvtenis/fiscal_v1';
const FISC_INTAKE='jvtenis/fiscal_pedidos_v1';
function fiscalCpf(c){c=String(c||'').replace(/\D/g,'');if(c.length!==11||/^(\d)\1{10}$/.test(c))return false;
  for(let n=9;n<=10;n++){let t=0;for(let i=0;i<n;i++)t+=Number(c[i])*(n+1-i);if((t*10%11)%10!==Number(c[n]))return false;}return true;}
function fiscalValido(x){
  return x&&FISC_KEYS.every(k=>typeof x[k]==='string')&&x.nome.length<=120&&x.nome.trim().split(/\s+/).length>=2&&x.pagador.length<=120&&x.pagador.trim().split(/\s+/).length>=2&&fiscalCpf(x.cpf)
    && x.endereco.length>=5&&x.endereco.length<=240&&/^\d{8}$/.test(x.cep)&&/^\d{10,13}$/.test(x.tel)
    &&x.email.length<=160&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email)&&/^\d{4}-\d{2}-\d{2}$/.test(x.nascimento)
    &&!isNaN(Date.parse(x.nascimento))&&new Date(x.nascimento+'T12:00:00').toISOString().slice(0,10)===x.nascimento&&x.nascimento<=dKey(new Date());
}
function fiscalAprovacaoPayload(id,uid,link,perfil){return {['fiscal_v1/'+id]:perfil,[VINC_KEY+'/'+uid]:link};}
function fiscalPedidoValido(key,c,pedido){return !!(c&&typeof key==='string'&&key===c.uid&&fiscalValido(pedido));}
function fiscalAdmin(){try{const f=window.firebase;if(!ehDono()||!hasCloud()||!f||typeof f.auth!=='function')return false;const u=f.auth().currentUser;return !!(u&&u.uid===UID_DONO);}catch(e){return false;}}
async function fiscalDisponivel(){try{return fiscalAdmin()&&(await window.fbDB.ref('jvtenis/fiscal_capacidade_v1').get()).val()===true;}catch(e){return false;}}
function fiscalCampos(prefix){const v={};FISC_KEYS.forEach(k=>v[k]=String(document.getElementById(prefix+k).value||'').trim());['cep','cpf','tel'].forEach(k=>v[k]=v[k].replace(/\D/g,''));v.ts=Date.now();return v;}
function fiscalPreencher(x){FISC_KEYS.forEach(k=>document.getElementById('fisc-'+k).value=(x&&x[k])||'');}
let FISC_ORIG=null,FISC_ED_ID=null,FISC_PED_UID=null,FISC_SEQ=0;
async function abrirFiscalFicha(){
 if(!fiscalAdmin()||!await fiscalDisponivel()){toast('Faça login na conta da academia para acessar dados privados.');return;}
 const sel=document.getElementById('fisc-id'),id=document.getElementById('a-id').value;
 sel.innerHTML='<option value="">Escolha o aluno</option>'+DB.alunos.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.nome)+'</option>').join('');
 sel.value=id||'';document.getElementById('ov-fiscal').classList.add('on');carregarFiscalFicha();
}
async function carregarFiscalFicha(){
 const seq=++FISC_SEQ,id=document.getElementById('fisc-id').value; FISC_ORIG=null;FISC_ED_ID=null;FISC_PED_UID=null;fiscalPreencher({});
 const a=DB.alunos.find(x=>x.id===id),msg=document.getElementById('fisc-nota');if(!fiscalAdmin()||!a){msg.textContent='Selecione um aluno.';return;}
 if(!await fiscalDisponivel()){msg.textContent='O canal fiscal ainda não está habilitado. Não preencha documentos até a liberação.';return;}
 try{const snap=await window.fbDB.ref(FISC_ROOT+'/'+id).get();if(seq!==FISC_SEQ||!fiscalAdmin())return;
 FISC_ORIG=snap.val();FISC_ED_ID=id;fiscalPreencher(FISC_ORIG||{nome:a.nome,tel:a.tel,email:a.email,pagador:(pagadorFamilia(a)||a).nome});msg.textContent=FISC_ORIG?'Dados cadastrados.':'Cadastro incompleto — preencha sem inventar informações.';
 }catch(e){msg.textContent='Proteção fiscal ainda não habilitada na nuvem. Nenhum dado foi carregado.';}
}
async function carregarFiscalPedido(){
 if(!fiscalAdmin()||!await fiscalDisponivel()||!FISC_ED_ID)return;
 const id=FISC_ED_ID,seq=FISC_SEQ,msg=document.getElementById('fisc-nota');
 try{const [v,p]=await Promise.all([window.fbDB.ref('jvtenis/'+VINC_KEY).get(),window.fbDB.ref(FISC_INTAKE).get()]);
 if(seq!==FISC_SEQ||!fiscalAdmin())return;
 const links=v.val()||{},ped=p.val()||{};const encontrados=Object.keys(ped).filter(uid=>links[uid]&&links[uid].ativo===true&&links[uid].alunoId===id);
 if(encontrados.length!==1){msg.textContent=encontrados.length?'Mais de um aparelho enviou dados; revise presencialmente.':'Nenhuma atualização vinculada ao cadastro.';return;}
 FISC_PED_UID=encontrados[0];fiscalPreencher(ped[FISC_PED_UID]);msg.textContent='Dados enviados pelo aluno; confira antes de salvar.';
 }catch(e){msg.textContent='Não consegui ler os pedidos privados.';}
}
async function salvarFiscalFicha(){
 if(!fiscalAdmin()||!await fiscalDisponivel()||!FISC_ED_ID||FISC_ED_ID!==document.getElementById('fisc-id').value)return;
 const id=FISC_ED_ID,orig=FISC_ORIG,ped=FISC_PED_UID,v=fiscalCampos('fisc-'),msg=document.getElementById('fisc-nota');if(!fiscalValido(v)){msg.textContent='Confira nome, CPF válido, endereço, CEP, telefone, e-mail e nascimento.';return;}
 try{const res=await window.fbDB.ref(FISC_ROOT+'/'+id).transaction(atual=>JSON.stringify(atual||null)===JSON.stringify(orig||null)?v:undefined);
 if(!res.committed){msg.textContent='Dados alterados em outro dispositivo. Reabra para conferir.';return;}
 FISC_ORIG=v;if(ped){/* mantém envio se mudou durante revisão */await window.fbDB.ref(FISC_INTAKE+'/'+ped).transaction(atual=>atual&&FISC_KEYS.every(k=>atual[k]===v[k])?null:undefined);}
 msg.textContent='Dados privados salvos.';FISC_PED_UID=null;
 }catch(e){msg.textContent='Não foi possível salvar. Nenhum dado deve ser enviado por outro canal.';}
}
function abrirContabil(){
 if(!fiscalAdmin()||cloudPending||_conflitoNuvem||_abriuSemConferir){toast('Confirme a nuvem e a conta da academia antes de exportar.');return;}
 const mes=monthKey()<'2027-01'?'2027-01':monthKey();document.getElementById('ct-de').value=mes;document.getElementById('ct-ate').value=mes;document.getElementById('ct-tipo').value='entradas';document.getElementById('ct-nota').textContent='';document.getElementById('ov-contabil').classList.add('on');
}
function periodoContabilTodos(){document.getElementById('ct-de').value='';document.getElementById('ct-ate').value='';document.getElementById('ct-nota').textContent='Todos os períodos, inclusive arquivos disponíveis na nuvem.';}
function linhaCsvFiscal(arr){return arr.map(v=>{let s=String(v??'');if(/^[\s\uFEFF]*[=+@-]/.test(s)&&!/^[-+]?\d+(,\d{2})?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(';');}
function cpfContabil(s){return /^\d{11}$/.test(s||'')?s.slice(0,3)+'.'+s.slice(3,6)+'.'+s.slice(6,9)+'-'+s.slice(9):'';}
function cepContabil(s){return /^\d{8}$/.test(s||'')?s.slice(0,5)+'-'+s.slice(5):'';}
function relatorioContabil(lanc,alunos,fisc,de,ate,comoLinhas,somenteEntradas=true,historico={}){
 const mapa=new Map(alunos.map(a=>[a.id,a])),vis=new Map(),rows=[],tot=new Map(),mesesCaixa=new Set();
 const money=c=>(c/100).toFixed(2).replace('.',',');
 for(const l of lanc){if(!l||!l.id)throw Error('Lançamento sem identificador; confira a base.');if(vis.has(l.id)){if(JSON.stringify(vis.get(l.id))!==JSON.stringify(l))throw Error('Versões diferentes do mesmo lançamento; confira a base.');continue;}vis.set(l.id,l);
  const dat=/^\d{4}-\d{2}-\d{2}$/.test(l.data||'')?l.data:'',mes=dat?dat.slice(0,7):l.mes||'';if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes))throw Error('Há lançamento sem mês.');if(de&&mes<de||ate&&mes>ate)continue;mesesCaixa.add(mes);
  const c=Math.round(Number(l.valor)*100);if(!Number.isFinite(c)||c===0||somenteEntradas&&c<0)continue;
  const a=mapa.get(l.alunoId),f=fisc[l.alunoId]||{},tipo=c<0?'SAÍDA':'ENTRADA',status=!dat?'SEM DATA EXATA':(!a&&c>0?'SEM VÍNCULO':a&&!fiscalValido(f)?'CADASTRO INCOMPLETO':a&&c>0?'DADOS CADASTRAIS ATUAIS':'');
  rows.push([mes,dat,l.competenciaMensalidade||'',tipo,l.cat||'',l.desc||'',f.nome||(a&&a.nome)||'',f.pagador||'',cpfContabil(f.cpf),f.endereco||'',cepContabil(f.cep),money(c),l.formaPagamento||'',status]);
  const t=tot.get(mes)||[0,0];t[c<0?1:0]+=Math.abs(c);tot.set(mes,t);
 }
 rows.sort((a,b)=>(a[0]+a[1]).localeCompare(b[0]+b[1]));
 const out=[['Mês Caixa','Data pagamento','Competência','Tipo','Categoria','Descrição','Aluno','Pagador cadastrado (não comprovado)','CPF cadastrado do pagador','Endereço','CEP','Valor R$','Forma','Observação']];
 let sum=[0,0];for(const [m,t] of [...tot].sort()){out.push(...rows.filter(r=>r[0]===m));out.push([m,'','','TOTAL MENSAL','','Entradas', '', '', '', '', '',money(t[0]),'','']);if(!somenteEntradas)out.push([m,'','','TOTAL MENSAL','','Saídas','','','','','',money(-t[1]),'','']);sum[0]+=t[0];sum[1]+=t[1];}
 out.push(['','','','TOTAL PERÍODO','','Entradas','','','','','',money(sum[0]),'','']);if(!somenteEntradas)out.push(['','','','TOTAL PERÍODO','','Saídas','','','','','',money(-sum[1]),'',''],['','','','TOTAL PERÍODO','','Saldo','','','','','',money(sum[0]-sum[1]),'','']);
 // O histórico anterior ao app contém apenas totais mensais. Não é comprovante
 // individual, nem entra no total detalhado. Caixa prevalece em caso de sobreposição.
 let histBruto=0,histDesp=0,temHist=false;
 for(const [mes,h] of Object.entries(historico||{}).sort()){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)||mesesCaixa.has(mes)||de&&mes<de||ate&&mes>ate)continue;
  const b=Math.round(Number(h&&h.bruto)*100),d=Math.round(Number(h&&h.desp)*100);if(!Number.isFinite(b)||b<0)continue;
  const obs='Resumo mensal anterior ao app; sem data, pagador ou comprovantes individuais. Não somado ao Caixa.';
  temHist=true;histBruto+=b;out.push([mes,'','','RESUMO HISTÓRICO','','Entradas informadas','','','','','',money(b),'',obs]);
  if(!somenteEntradas&&Number.isFinite(d)&&d>=0){histDesp+=d;out.push([mes,'','','RESUMO HISTÓRICO','','Saídas informadas','','','','','',money(-d),'',obs]);}
 }
 if(temHist){out.push(['','','','TOTAL HISTÓRICO','','Entradas informadas','','','','','',money(histBruto),'','Separado do Caixa detalhado']);if(!somenteEntradas)out.push(['','','','TOTAL HISTÓRICO','','Saídas informadas','','','','','',money(-histDesp),'','Separado do Caixa detalhado']);
 const nota='Caixa detalhado + resumo histórico não sobreposto. Há lacunas de comprovantes.';
 out.push(['','','','TOTAL REGISTRADO','','Entradas','','','','','',money(sum[0]+histBruto),'',nota]);
 if(!somenteEntradas)out.push(['','','','TOTAL REGISTRADO','','Saídas','','','','','',money(-sum[1]-histDesp),'',nota]);
 }
 return comoLinhas?out:'\uFEFF'+out.map(linhaCsvFiscal).join('\r\n');
}
function gerarPdfContabil(rows,de,ate,somenteEntradas=true){
 const {jsPDF}=window.jspdf,pdf=new jsPDF('p','mm','a4'),W=210,H=297,M=12;let y=0;
 const pagina=()=>{pdf.setFillColor(21,48,36);pdf.rect(0,0,W,23,'F');pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(13);pdf.text(somenteEntradas?'JV Tênis | Entradas recebidas':'JV Tênis | Extrato contábil privado',M,10);pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.text('Período: '+(de||'início dos registros')+' a '+(ate||'último registro'),M,17);pdf.setTextColor(30,30,30);y=30;};
 pagina();
 rows.slice(1).forEach(r=>{
  const total=r[3].startsWith('TOTAL')||r[3]==='RESUMO HISTÓRICO',linhas=total?[r[0]+' '+r[3]+' - '+r[5]+': R$ '+r[11],r[13]].filter(Boolean):[
  r[0]+' | '+(r[1]||'Data não informada')+' | '+r[3]+' | R$ '+r[11]+' | '+r[4]+' | Competência '+(r[2]||'—'),
  r[5],r[6]?'Aluno: '+r[6]+' | Pagador: '+(r[7]||'não informado')+' | CPF: '+(r[8]||'não informado'):'',
  r[9]?'Endereço: '+r[9]+' | CEP: '+r[10]:'',r[12]||r[13]?'Forma: '+(r[12]||'—')+' | '+r[13]:''].filter(Boolean);
  pdf.setFontSize(total?11:9);pdf.setFont('helvetica',total?'bold':'normal');
  const wrapped=linhas.flatMap(l=>pdf.splitTextToSize(pdfTxt(l),W-2*M));const altura=wrapped.length*4.3+3;
  if(y+altura>H-16){pdf.addPage();pagina();pdf.setFontSize(total?11:9);pdf.setFont('helvetica',total?'bold':'normal');}
  if(total){pdf.setFillColor(235,238,226);pdf.rect(M-1,y-3,W-2*M+2,altura,'F');}pdf.text(wrapped,M,y,{lineHeightFactor:1.22});y+=altura;pdf.setDrawColor(220);pdf.line(M,y-2,W-M,y-2);
 });
 for(let n=1;n<=pdf.getNumberOfPages();n++){pdf.setPage(n);pdf.setFont('helvetica','normal');pdf.setFontSize(7);pdf.setTextColor(90);pdf.text('Dados privados. Caixa registrado; dados cadastrais atuais devem ser conferidos.',M,H-8);pdf.text(String(n)+'/'+pdf.getNumberOfPages(),W-M,H-8,{align:'right'});}
 return pdf;
}
async function exportarContabil(formato){
 if(!fiscalAdmin()||cloudPending||_conflitoNuvem||_abriuSemConferir)return;
 const de=document.getElementById('ct-de').value,ate=document.getElementById('ct-ate').value,msg=document.getElementById('ct-nota'),somenteEntradas=document.getElementById('ct-tipo').value!=='completo',nomeArquivo='JV-contabilidade-'+(somenteEntradas?'entradas-':'extrato-')+(de||'todos')+'-'+(ate||'todos');if(de&&ate&&de>ate){msg.textContent='Período inválido.';return;}
 try{msg.textContent='Conferindo lançamentos e arquivos…';let fiscal={};let fiscalIndisponivel=false;try{fiscal=(await window.fbDB.ref(FISC_ROOT).get()).val()||{};}catch(e){if(!/permission|denied|permiss/i.test(String(e&&e.message||e)))throw e;fiscalIndisponivel=true;}const lanc=[...(DB.lancamentos||[])];
 for(const ano of DB.anosArquivados||[]){if(de&&ano<de.slice(0,4)||ate&&ano>ate.slice(0,4))continue;const s=await window.fbDB.ref(RAIZ+'/arquivo/'+ano+'/lancamentos').get();for(const x of Object.values(s.val()||{}))lanc.push(JSON.parse(x));}
 if(!fiscalAdmin()||cloudPending||_conflitoNuvem||_abriuSemConferir)throw Error('A sessão mudou.');
 if(formato==='pdf'){if(!window.jspdf)await libLocalOuCdn('lib/jspdf.umd.min.js','lib/jspdf.umd.min.js');if(!fiscalAdmin())throw Error('A sessão mudou.');const rows=relatorioContabil(lanc,DB.alunos,fiscal,de,ate,true,somenteEntradas,DB.histMes);gerarPdfContabil(rows,de,ate,somenteEntradas).save(nomeArquivo+'.pdf');msg.textContent=fiscalIndisponivel?'PDF baixado sem dados fiscais; proteção ainda indisponível.':'PDF baixado. Guarde e compartilhe de forma privada.';return;}
 const csv=relatorioContabil(lanc,DB.alunos,fiscal,de,ate,false,somenteEntradas,DB.histMes);const a=document.createElement('a'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=nomeArquivo+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);msg.textContent=fiscalIndisponivel?'CSV baixado sem dados fiscais; proteção ainda indisponível.':'CSV baixado. Confira pendências cadastrais e envie somente à contabilidade autorizada.';
 }catch(e){msg.textContent='Não foi possível gerar exportação completa e segura. '+(e.message&&/Lançamento|Versões|mês|sessão/.test(e.message)?e.message:'Confira a conexão e as regras fiscais.');}
}
