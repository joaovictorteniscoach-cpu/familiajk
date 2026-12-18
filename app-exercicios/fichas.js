/* Fichas JV: a cena em metros continua sendo a fonte da montagem. */
function niveisDaFicha(e){
  var nomes = e.niveis.map(function(n){ return nivel(n).nome; });
  return nomes.length > 2 ? nomes[0] + ' a ' + nomes[nomes.length - 1] : nomes.join(' · ');
}
function cabecalhoDaFicha(e){
  var b = bloco(e.bloco), t = tema(e.tema[0]), c = camada(e.camada);
  return '<div class="ficha-toolbar"><span>FICHA DE TREINO <b>' + esc(e.id) + '</b></span>' +
    '<button class="fechar" data-fecha="fundoFicha" aria-label="Fechar ficha">✕</button></div>' +
    '<header class="ficha-capa"><div class="ficha-capa-texto"><span class="ficha-kicker">' + esc(b.nome) + ' · ' + esc(t ? t.nome : 'Treino transversal') + '</span>' +
    '<h2 id="fichaNome">' + esc(e.nome) + '</h2><p>' + esc(c.n) + '. ' + esc(c.nome) + '</p></div>' + marcaJV(false) + '</header>';
}
function dadosDaFicha(e){
  var materiais = e.mat.map(function(m){ var x=material(m);return x ? x.nome : m; }).join(' · ');
  var intensidade={baixa:'Baixa',media:'Média',alta:'Alta'}[e.int];
  return '<div class="sinais-ficha ficha-dados">' + [
    ['nivel','Nível',niveisDaFicha(e)],['relogio','Duração',(e.minFaixa||e.min)+' min'],
    ['gente','Jogadores',quantosJogadores(e)],['sobe','Intensidade',intensidade],['cone','Materiais',materiais]
  ].map(function(x){return '<div class="ficha-dado">'+icone(x[0])+'<div><small>'+x[1]+'</small><span>'+esc(x[2])+'</span></div></div>';}).join('')+'</div>';
}
function quadraDaFicha(e){
  var tiros=e.fig.el.filter(function(p){return p[0]==='bola'&&['cruzada','paralela','lob'].includes(p[6]);});
  var op={inteira:true,escalaFig:1.75};
  return '<div class="qd-cx" id="fichaQuadra" data-exercicio="'+esc(e.id)+'">' +
    '<div class="ficha-quadro-titulo"><b>Montagem em quadra</b><span>Toque para ampliar</span></div>' +
    svgQuadra(e.fig,op) +
    (tiros.length>1 ? '<div class="trajetorias" role="group" aria-label="Trajetórias da bola"><button type="button" data-trajetoria="todas" aria-pressed="true">Todas</button>'+tiros.map(function(p){return '<button type="button" data-trajetoria="'+p[6]+'" aria-pressed="false">'+p[6]+'</button>';}).join('')+'</div>' : '') +
    '<div class="qd-desc">'+esc(e.fig.nota||'')+'</div>'+ '<div class="qd-nota"><b>Montagem:</b> '+esc(e.montagem)+'</div>'+legendaQuadra()+'</div>';
}
/* Somente golpes com imagem conferida. Nunca inferir a foto de e.imagem
   ou copiar uma pose para outro golpe: um exercício sem referência fica
   com o desenho de montagem, sem fingir que é uma foto do impacto. */
var VISUAL_FH_JV={
  guia:'forehand',
  src:'forehand-jv-realista.png',
  alt:'Ilustração de um destro fazendo forehand com uma mão, no lado direito, em quadra de saibro.',
  legenda:'Forehand de destro: mão direita no cabo e mão livre separada. A imagem ilustra a batida, não o instante exato do contato com as cordas.',
  cue:'Gire ombros e quadril na preparação; solte a mão livre antes do golpe. Procure o contato à frente e à direita, com a face da raquete orientada para o alvo no contato.',
  sequencia:'forehand-jv-sequencia.png',
  fases:['Espera','Deslocamento','Preparação','Aproximação ao contato','Finalização']
};
var VISUAIS_DA_FICHA_JV={
  'D2-FH-03':VISUAL_FH_JV, FH1:VISUAL_FH_JV, FH16:VISUAL_FH_JV,
  /* BH1 tem guia de base; a referência fotográfica de preparação foi retirada
     porque pode ser lida como slice. Não publicar foto sem validar o topspin. */
  BH1:{guia:'backhand'}
};
function visualDaFicha(e){
  return Object.prototype.hasOwnProperty.call(VISUAIS_DA_FICHA_JV,e.id)?VISUAIS_DA_FICHA_JV[e.id]:null;
}
function fotoDaFicha(e,classe){
 var v=visualDaFicha(e);if(!v||!v.src)return '';
 return '<figure class="ficha-foto '+esc(classe||'')+'"><img src="'+esc(v.src)+'" alt="'+esc(v.alt)+'" decoding="async">'+
 '<figcaption><span>Referência do golpe</span><p>'+esc(v.legenda)+'</p><p>'+esc(v.cue)+'</p></figcaption></figure>';
}
document.addEventListener('click',function(ev){
  var botao=ev.target.closest('[data-trajetoria]'); if(!botao)return;
  var caixa=botao.closest('[data-exercicio]'),e=acharEx(caixa.dataset.exercicio),alvo=botao.dataset.trajetoria;
  var fig={base:e.fig.base,nota:e.fig.nota,el:e.fig.el.filter(function(p){return p[0]!=='bola'||alvo==='todas'||p[6]===alvo;})};
  caixa.querySelector('svg.qd').outerHTML=svgQuadra(fig,{inteira:true,escalaFig:1.75});
  caixa.querySelectorAll('[data-trajetoria]').forEach(function(b){b.setAttribute('aria-pressed',String(b===botao));});
});

/* Ficha completa: todos os campos pedagógicos permanecem visíveis. */
function listaEditorial(itens){return '<ul>'+itens.filter(Boolean).map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>';}
function painelEditorial(titulo,conteudo,classe){return '<section class="jv-painel '+(classe||'')+'"><h3>'+esc(titulo)+'</h3><div class="jv-painel-conteudo">'+conteudo+'</div></section>';}
function sequenciaDaFicha(e){
 var v=visualDaFicha(e);if(!v||!v.sequencia)return '';
 return '<section class="jv-sequencia"><h3>Sequência ilustrada · Forehand de destro</h3><img src="'+esc(v.sequencia)+'" alt="'+esc(v.fases.join(', '))+'"><ol>'+v.fases.map(function(n){return '<li>'+esc(n)+'</li>';}).join('')+'</ol><p>As imagens ilustram as fases. Para conferir o ângulo da raquete no contato, use uma demonstração ao vivo ou vídeo em câmera lenta.</p></section>';
}
/* Exercício didático com destro, visto de cima e por trás. A seta mostra
   a direção da bola. A escolha de base aqui é a proposta do professor
   para estes exemplos, não uma regra absoluta de jogo. */
/* O ângulo aqui mede quanto o peito girou no plano da quadra.
   Os três renders usam a mesma câmera; de frente é 0°. */
function orientacoesDeBaseJV(){
 var itens=[
  {grau:0,t:'De frente',p:'Peito voltado para a rede. Pés afastados, quase na mesma linha.',x:50,y:19},
  {grau:45,t:'Em diagonal',p:'Peito gira para a diagonal. Um pé começa a entrar à frente do outro.',x:76,y:26},
  {grau:90,t:'De lado',p:'Peito aponta para a lateral. O atleta fica de perfil em relação à rede, com um pé mais à frente.',x:87,y:52}
 ];
 return '<section class="jv-pose-guia" aria-label="Posição do atleta em relação à rede"><h3>Como o atleta fica em cada posição</h3><p>Olhe o peito e os pés. O ponto de vista é de trás da linha de fundo, com a rede como referência. Os ângulos indicam giro, não inclinação do tronco.</p><div class="jv-pose-grid">'+
 itens.map(function(x){
  var dx=x.x-50,dy=x.y-52,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
  var bx=x.x-7*ux,by=x.y-7*uy;
  var ponta=[(bx-4*uy)+','+(by+4*ux),x.x+','+x.y,(bx+4*uy)+','+(by-4*ux)].join(' ');
  return '<article class="jv-pose-card"><h4><b>'+x.grau+'°</b> '+x.t+'</h4><figure><img src="base-jv-'+x.grau+'.webp" width="1000" height="1000" alt="Atleta parado antes do golpe, visto de trás. Peito girado '+x.grau+' graus em relação à posição de frente para a rede." loading="lazy" decoding="async"></figure><div class="jv-pose-nota">'+
  '<svg viewBox="0 0 100 72" aria-hidden="true"><path d="M12 15h76" stroke="#d9bea2" stroke-width="2"/><path d="M50 52V18" stroke="#b7bda8" stroke-width="1.6" stroke-dasharray="3 4"/><path d="M50 52L'+x.x+' '+x.y+'" stroke="#e7f373" stroke-width="3"/><polyline points="'+ponta+'" fill="none" stroke="#e7f373" stroke-width="3"/><circle cx="50" cy="52" r="4" fill="#e7f373"/></svg><p>'+x.p+'</p></div></article>';
 }).join('')+'</div><p class="jv-base-legenda">Seta: direção do peito. Linha horizontal: rede. O exemplo gira para a direita; para o outro lado, inverta o sentido do giro, não a mão dominante.</p></section>';
}
function guiaDeBasesJV(e){
 var v=visualDaFicha(e);if(!v||!v.guia)return '';
 var fh=v.guia==='forehand', golpe=fh?'Forehand de uma mão':'Backhand de duas mãos';
 var instrucoes=fh?'Mão direita no cabo; mão esquerda solta antes da batida.':'Mão direita no fim do cabo e esquerda acima. Trajetória da raquete de baixo para cima, sem cortar como no slice.';
 var nomes=fh?{frente:'E',atras:'D'}:{frente:'D',atras:'E'};
 var op=[{dir:'Paralela',base:'Base fechada',fechada:true},{dir:'Cruzada',base:'Base aberta',fechada:false}];
 function card(o){
  var hit=fh?214:106, alvo=o.fechada?hit:320-hit;
  var frente=fh?(o.fechada?[200,156]:[161,168]):(o.fechada?[120,156]:[159,168]);
  var atras=fh?(o.fechada?[185,180]:[204,180]):(o.fechada?[135,180]:[116,180]);
  function pe(pos,label,angle){
   return '<g transform="translate('+pos.join(' ')+')"><rect x="-8" y="-13" width="16" height="26" rx="6" fill="#f9edde" transform="rotate('+angle+')"/><text text-anchor="middle" y="4" fill="#242015" font-size="11" font-weight="800">'+label+'</text></g>';
  }
  var dir=alvo>hit?1:alvo<hit?-1:0;
  var ponta='M'+(alvo-4*dir-5)+' 37 L'+alvo+' 26 L'+(alvo+5-4*dir)+' 37';
  return '<article class="jv-base-card"><h4>'+o.dir+' <span>'+o.base+'</span></h4><svg viewBox="0 0 320 207" role="img" aria-label="'+o.dir+', '+o.base+'. '+(fh?'Pé esquerdo mais à frente, direito mais atrás':'Pé direito mais à frente, esquerdo mais atrás')+'.">'+
    '<rect x="62" y="17" width="196" height="127" rx="6" fill="#974a32" stroke="#f3ceb3" stroke-width="2"/>'+
    '<path d="M62 79h196 M160 17v127 M84 17v127 M236 17v127 M84 48h152 M84 111h152" fill="none" stroke="#f3ceb3" stroke-width="1.4" opacity=".72"/>'+
    '<path d="M'+hit+' 150 L'+alvo+' 27 '+ponta+'" fill="none" stroke="#ebf986" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+
    '<circle cx="'+hit+'" cy="150" r="5" fill="#ebf986"/>'+pe(frente,nomes.frente,fh?14:-14)+pe(atras,nomes.atras,fh?28:-28)+'</svg>'+
    '<p>'+(fh?'Esquerdo à frente; direito atrás.':'Direito à frente; esquerdo atrás.')+(o.fechada?' Passo entrando na bola.':' Pés mais separados na lateral.')+'</p></article>';
 }
 return orientacoesDeBaseJV()+'<section class="jv-guia-bases"><h3>'+golpe+' · Paralela e cruzada</h3><p>'+instrucoes+'</p><div class="jv-base-grid">'+op.map(card).join('')+'</div><p class="jv-base-legenda">Vista de cima, por trás do destro. D = pé direito; E = pé esquerdo. A seta indica a direção da bola.</p></section>';
}
function adaptacoesDaFicha(e){
 var ns=NIVEIS.filter(function(n){return e.prog&&e.prog[n.id];});
 return {facilitar:e.facilitar?listaEditorial(e.facilitar):(ns.length?'<p><b>'+esc(ns[0].nome)+':</b> '+esc(e.prog[ns[0].id])+'</p>':'<p>'+esc(e.objetivo)+'</p>'),variacoes:(e.variacoes?listaEditorial(e.variacoes):'')+(e.facilitar?ns:ns.slice(1)).map(function(n){return '<p><b>'+esc(n.nome)+':</b> '+esc(e.prog[n.id])+'</p>';}).join('')+(e.kids?'<p><b>Kids:</b> '+esc(e.kids)+'</p>':'')};
}
function fichaEditorial(e,focos){
 var t=tema(e.tema[0]),c=camada(e.camada),ad=adaptacoesDaFicha(e),v=visualDaFicha(e),foto=!!(v&&v.src);
 var identidade='<header class="jv-identidade"><div class="jv-codigo"><b>Treino '+esc(e.numero||e.id)+'</b><span>'+esc(e.numero?'Código: '+e.id:bloco(e.bloco).nome)+'</span></div><h2 id="fichaNome">'+esc(e.nome)+'</h2><p>'+esc(e.objetivo)+'</p>'+marcaJV(false)+'</header>';
 var principal=foto?'<div class="jv-imagem-principal">'+identidade+fotoDaFicha(e)+'</div>':identidade+quadraDaFicha(e);
 var passos='<ol class="jv-passos">'+e.passos.map(function(p,i){return '<li><b>'+(i+1)+'</b><span>'+esc(p)+'</span></li>';}).join('')+'</ol>';
 var tags=e.tags||e.tema.map(function(id){var v=tema(id);return v?v.nome:id;}).concat(e.nec.map(function(id){var v=necessidade(id);return v?v.nome:id;}));
 return '<article class="jv-editorial"><div class="jv-ficha-grid"><div class="jv-principal">'+principal+sequenciaDaFicha(e)+guiaDeBasesJV(e)+'</div><div class="jv-instrucoes">'+
 '<div class="jv-classificacao">'+painelEditorial('Camada da pirâmide','<p>'+esc(c.n)+'. '+esc(c.nome)+'</p>')+painelEditorial('Níveis recomendados','<p>'+esc(e.nivelRecomendado?nivel(e.nivelRecomendado).nome:niveisDaFicha(e))+'</p>'+(e.nivelRecomendado?'<small>Adaptável para Impulso e Ascensão</small>':''))+'</div>'+
 painelEditorial('Objetivo','<p>'+esc(e.objetivo)+'</p>','jv-objetivo')+dadosDaFicha(e)+
 (focos||[]).filter(function(n){return e.prog&&e.prog[n];}).map(function(n){return painelEditorial('No nível '+nivel(n).nome,'<p>'+esc(e.prog[n])+'</p>','jv-nivel-selecionado');}).join('')+
 '<div class="jv-diagrama-passos">'+(foto?quadraDaFicha(e):painelEditorial('Montagem da atividade','<p>'+esc(e.montagem)+'</p>'))+painelEditorial('Passo a passo',passos)+'</div>'+
 '<div class="jv-coach">'+painelEditorial('Foco do treinador',listaEditorial(e.foco))+painelEditorial('Erros mais comuns',listaEditorial([e.erro].concat(e.erros)))+'</div>'+
 '<div class="jv-adaptacoes">'+painelEditorial('Como facilitar',ad.facilitar)+painelEditorial('Como dificultar',listaEditorial(e.dificultar))+painelEditorial('Variações por nível',ad.variacoes)+'</div></div></div>'+
 '<div class="jv-rodape-informacoes">'+painelEditorial('Aplicação em jogo real','<p>'+esc(e.aplicacaoJogo||e.execucao)+'</p>')+painelEditorial('Dica JV','<p>'+esc(e.dica)+'</p>','jv-dica')+painelEditorial('Frase pedagógica','<p>“'+esc(e.frasePedagogica||(t?t.frase:bloco(e.bloco).desc))+'”</p>')+painelEditorial('Tags','<div class="jv-tags">'+tags.map(function(x){return '<span>'+esc(x)+'</span>';}).join('')+'</div>')+'</div>'+
 painelEditorial('Funcionou se','<p>'+esc(e.sucesso)+'</p>','jv-sucesso')+
 '<div class="jv-formatos"><b>Formatos:</b> '+esc(e.form.map(function(id){var v=formato(id);return v?v.nome:id;}).join(' · '))+' <b>Intensidade:</b> '+esc({baixa:'Baixa',media:'Média',alta:'Alta'}[e.int])+'</div></article>';
}
function folhaComplemento(e,minutos){
 if(e.id === "D2-FH-03") return folhaInstrucoes22(e,minutos);
 var ad=adaptacoesDaFicha(e),v=visualDaFicha(e),comFoto=!!(v&&v.src);
 var objetivo=painelEditorial('Objetivo completo','<p>'+esc(e.objetivo)+'</p>')+painelEditorial('Montagem','<p>'+esc(e.montagem)+'</p>');
 /* Com foto de referência, a foto fica ao lado do texto e os quadros curtos
    (materiais, tags e frase) passam para a folha de orientações. */
 var abertura=comFoto?'<div class="jv-foto-lado"><img src="'+esc(v.src)+'" alt="'+esc(v.alt)+'" decoding="async"><div class="jv-foto-lado-txt">'+
   painelEditorial('Referência do golpe','<p>'+esc(v.legenda)+'</p><p>'+esc(v.cue)+'</p>')+objetivo+'</div></div>':objetivo;
 return '<section class="ft ft-complemento"><header><span>JV TÊNIS · FICHA COMPLETA</span><h1>'+esc(e.id)+' · '+esc(e.nome)+'</h1><p>Instruções e adaptações · '+esc(minutos||e.min)+' min · '+esc(niveisDaFicha(e))+' · '+esc(camada(e.camada).nome)+' · Intensidade '+esc({baixa:'Baixa',media:'Média',alta:'Alta'}[e.int])+'</p></header>'+sequenciaDaFicha(e)+
 '<div class="jv-papel-dados">'+abertura+painelEditorial('Execução e aplicação em jogo','<p>'+esc(e.execucao)+'</p>'+(e.aplicacaoJogo?'<p>'+esc(e.aplicacaoJogo)+'</p>':''))+
 '<div class="jv-coach">'+painelEditorial('Como facilitar',ad.facilitar)+painelEditorial('Variações por nível',ad.variacoes)+'</div>'+
 (comFoto?'':quadrosCurtos(e))+painelEditorial('Funcionou se','<p>'+esc(e.sucesso)+'</p>','jv-sucesso')+'</div></section>';
}
function quadrosCurtos(e){
 var t=tema(e.tema[0]);
 return painelEditorial('Materiais e formatos','<p>'+esc(e.mat.map(function(id){var v=material(id);return v?v.nome:id;}).join(' · '))+'</p><p>'+esc(e.form.map(function(id){var v=formato(id);return v?v.nome:id;}).join(' · '))+'</p>')+
 painelEditorial('Tags','<p>'+esc(e.tema.concat(e.nec).join(' · '))+'</p>')+painelEditorial('Frase pedagógica','<p>“'+esc(e.frasePedagogica||(t?t.frase:bloco(e.bloco).desc))+'”</p>');
}
function temFotoNaFicha(e){var v=visualDaFicha(e);return !!(v&&v.src)&&e.id!=='D2-FH-03';}

function folhaOrientacoes(e){
 return '<section class="ft ft-complemento"><header><span>JV TÊNIS · ORIENTAÇÕES COMPLETAS</span><h1>'+esc(e.id)+' · '+esc(e.nome)+'</h1><p>Foco, observações técnicas e progressões</p></header><div class="jv-papel-dados">'+
 painelEditorial('Foco do treinador',listaEditorial(e.foco))+
 painelEditorial('Erro principal a observar','<p>'+esc(e.erro)+'</p>')+
 painelEditorial('Erros mais comuns',listaEditorial(e.erros))+
 painelEditorial('Como dificultar',listaEditorial(e.dificultar))+
 painelEditorial('Dica JV','<p>'+esc(e.dica)+'</p>','jv-dica')+(temFotoNaFicha(e)?quadrosCurtos(e):'')+'</div></section>';
}
// Se a síntese da primeira folha encurta uma orientação, acrescente o texto
// integral. O conteúdo pedagógico não é perdido para caber na página.
function paginasTreino(e,minutos,nivelSel,pagina){
 var paginas=[folhaTreino(e,minutos,nivelSel,pagina),folhaComplemento(e,minutos)];
 var html=paginas.join(''),orientacoes=[e.erro,e.dica].concat(e.foco,e.erros,e.dificultar);
 if(temFotoNaFicha(e)||orientacoes.some(s=>!html.includes(esc(s))))paginas.push(folhaOrientacoes(e));
 return paginas;
}

/* A ficha de referência tem uma folha visual e outra com a aplicação completa. */
function cabecalhoPapel22(e){return '<header><span>TREINO '+esc(e.numero)+' · CÓDIGO '+esc(e.id)+' · ACADEMIA JV TÊNIS</span><h1>'+esc(e.nome)+'</h1><p>'+esc(camada(e.camada).n)+'. '+esc(camada(e.camada).nome)+' · '+esc(nivel(e.nivelRecomendado).nome)+'</p></header>';}
function folhaIlustrada22(e,minutos){
 return '<section class="ft ft-complemento ft-ilustrada22">'+cabecalhoPapel22(e)+
 painelEditorial('Objetivo','<p>'+esc(e.objetivo)+'</p>')+
 painelEditorial('Duração · Jogadores · Materiais','<p>'+(minutos&&minutos!==e.min?esc(minutos):esc(e.minFaixa))+' min · '+esc(e.jogadores)+' jogadores</p><p>'+esc(e.mat.map(function(id){var m=material(id);return m?m.nome:id;}).join(' · '))+'</p>')+
 fotoDaFicha(e,'jv-papel-foto')+sequenciaDaFicha(e)+
 painelEditorial('Dica JV','<p>'+esc(e.dica)+'</p>','jv-dica')+'</section>';
}
function folhaInstrucoes22(e,minutos){
 var ad=adaptacoesDaFicha(e);
 return '<section class="ft ft-complemento ft-instrucoes22">'+cabecalhoPapel22(e)+
 '<div class="jv-coach">'+painelEditorial('Diagrama da quadra',svgQuadra(e.fig,{inteira:true,escalaFig:1.75})+'<p>'+esc(e.montagem)+'</p>')+painelEditorial('Passo a passo','<ol class="jv-passos">'+e.passos.map(function(p,i){return '<li><b>'+(i+1)+'</b><span>'+esc(p)+'</span></li>';}).join('')+'</ol>')+'</div>'+
 '<div class="jv-coach">'+painelEditorial('Foco do treinador',listaEditorial(e.foco))+painelEditorial('Erros mais comuns',listaEditorial([e.erro].concat(e.erros)))+'</div>'+
 '<div class="jv-adaptacoes">'+painelEditorial('Como facilitar',ad.facilitar)+painelEditorial('Como dificultar',listaEditorial(e.dificultar))+painelEditorial('Variações',ad.variacoes)+'</div>'+
 '<div class="jv-coach">'+painelEditorial('Aplicação em jogo real','<p>'+esc(e.aplicacaoJogo||e.execucao)+'</p>')+painelEditorial('Frase pedagógica','<p>“'+esc(e.frasePedagogica)+'”</p><p><b>Tags:</b> '+esc(e.tags.join(' · '))+'</p>')+'</div>'+
 painelEditorial('Funcionou se','<p>'+esc(e.sucesso)+'</p>','jv-sucesso')+'</section>';
}
