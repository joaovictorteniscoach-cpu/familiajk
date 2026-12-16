/* Fala natural do assistente (16/12, pedido do João): o bloco "Fala natural"
   é igual nos dois apps; horas, datas, dinheiro e símbolos viram fala de gente;
   texto comprido vai em frases curtas; a voz é a melhor do aparelho (sem as
   robóticas do iPhone e sem vozes da internet) ou a escolhida no aparelho.
   Só Node, sem navegador. Rode: node ferramentas/testar-fala-natural.cjs */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const INI='/* ===== Fala natural',FIM='/* ===== fim da Fala natural ===== */';
function bloco(arq){
 const s=fs.readFileSync(path.join(root,arq),'utf8'),a=s.indexOf(INI),b=s.indexOf(FIM);
 assert.ok(a>=0&&b>a,'bloco Fala natural em '+arq);
 return s.slice(a,b+FIM.length);
}
let count=0;const check=(n,fn)=>{fn();count++;console.log('✅ '+n);};
const G=bloco('app-gestao/lib/acoes-voz.js'),A=bloco('app-aluno/lib/voz-aluno.js');

check('o bloco é igual, letra por letra, na Gestão e no app do aluno',()=>{assert.equal(A,G);});

// carrega o bloco com janela, armazenamento e tela de mentira
function carregar(vozes){
 const guardado={};
 const w={speechSynthesis:{getVoices:()=>vozes,cancel(){},speak(u){w.__falas.push(u);}},SpeechSynthesisUtterance:function(t){this.text=t;},__falas:[]};
 const localStorage={getItem:k=>k in guardado?guardado[k]:null,setItem:(k,v)=>{guardado[k]=String(v);},removeItem:k=>{delete guardado[k];}};
 const document={createElement:()=>({value:'',textContent:''})};
 const api=new Function('w','localStorage','document',G+';return {textoFalado,pedacosDaFala,escolherVoz,ajustarVoz,rotuloVoz,preencherVozes,guardarVoz,falarAmostra};')(w,localStorage,document);
 return Object.assign(api,{w,guardado});
}
const F=carregar([]);
const fala=t=>F.textoFalado(t);

check('dinheiro: "R$ 170." não engole o ponto; milhar, centavos e valor oculto',()=>{
 assert.equal(fala('A aula particular avulsa custa R$ 170. Quer saber o plano mensal?'),'A aula particular avulsa custa 170 reais. Quer saber o plano mensal?');
 assert.equal(fala('Plano particular com 8 aulas por mês: R$ 1.260 por mês.'),'Plano particular com 8 aulas por mês: 1260 reais por mês.');
 assert.equal(fala('Total: R$ 1.260,50'),'Total: 1260 reais e 50 centavos');
 assert.equal(fala('Falta R$ 1,00 e R$ 0,5'),'Falta 1 real e 50 centavos');
 assert.equal(fala('Recebido: R$ ••••.'),'Recebido: valor oculto.');
});
check('horas: "às 20:00" → "às 20 horas", "08:30" → "8 e meia", lista vira "7, 8 e 9 horas"',()=>{
 assert.equal(fala('A próxima aula de Caio Teste é hoje às 20:00 (personal).'),'A próxima aula de Caio Teste é hoje às 20 horas, personal.');
 assert.equal(fala('Sua aula é às 08:30 e a outra às 19:15.'),'Sua aula é às 8 e meia e a outra às 19 e 15.');
 assert.equal(fala('Horários livres para aula amanhã: 07:00, 08:00, 09:00, 16:00. Livres só para locação: 12:00, 13:00.'),
  'Horários livres para aula amanhã: 7, 8, 9 e 16 horas. Livres só para locação: 12 e 13 horas.');
 assert.equal(fala('Locação: 1 h. Tarde (12h às 18h), aula às 16h30.'),'Locação: 1 hora. Tarde, 12 horas às 18 horas, aula às 16 e meia.');
 assert.equal(fala('Às 00:00'),'Às meia-noite');
});
check('datas: "qua 21/10" → "quarta, 21 de outubro"; "25 OUT 2026"; contador "2/4" fica igual',()=>{
 assert.equal(fala('Horários livres amanhã, qua 21/10: 07:00, 09:00.'),'Horários livres amanhã, quarta, 21 de outubro: 7 e 9 horas.');
 assert.equal(fala('Vencimento: 25 OUT 2026.'),'Vencimento: 25 de outubro de 2026.');
 assert.equal(fala('avaliação de 05/10'),'avaliação de 5 de outubro');
 assert.equal(fala('Desde 3/2/2026, sáb 07/11.'),'Desde 3 de fevereiro de 2026, sábado, 7 de novembro.');
 assert.equal(fala('Usou 2/4 aulas.'),'Usou 2/4 aulas.');
 assert.equal(fala('Dia 45/13 não existe.'),'Dia 45/13 não existe.');
});
check('símbolos: seta, ponto do meio, travessão, parênteses, ponto e vírgula, aspas e emojis',()=>{
 assert.equal(fala('Créditos 3 → 2 · Ana Teste'),'Créditos 3 para 2, Ana Teste');
 assert.equal(fala('✓ Presença marcada ☔ chuva ❌ 📱 No app'),'Presença marcada chuva No app');
 assert.equal(fala('Preços: aula R$ 170; locação (por hora) R$ 70.'),'Preços: aula 170 reais. locação, por hora, 70 reais.');
 assert.equal(fala('toque em “Marcar reposição”'),'toque em Marcar reposição');
 assert.equal(fala('3 aulas/mês, 2x por semana, nº 4'),'3 aulas por mês, 2 vezes por semana, número 4');
 assert.equal(fala('Barragem — etapa 2: 10–12 pontos'),'Barragem, etapa 2: 10 a 12 pontos');
});
check('texto que já é fala de gente não muda',()=>{
 for(const t of ['Olá, Coach João! Em que posso te ajudar?','Você tem 3 créditos e 1 reposição.','Bom dia, Aluno! Como posso te ajudar? Caso tenha alguma dúvida, é só me perguntar.','Claro, João. Só um minuto.'])
  assert.equal(fala(t),t);
});
check('frases curtas: até 200 letras numa fala só; comprido vai por frase, sem perder nada',()=>{
 assert.deepEqual(F.pedacosDaFala('Oi. Tudo bem?'),['Oi. Tudo bem?']);
 assert.deepEqual(F.pedacosDaFala(''),[]);
 const longo='Posso responder sobre aulas, horários livres, extrato e próximas aulas de cada aluno, créditos, reposições, mensalidade e faltas. E, com sua confirmação, agendar, cancelar, renovar pacote, marcar presença, cobrar pelo WhatsApp, abrir ou fechar horários e marcar chuva. Diga o que precisa.';
 const p=F.pedacosDaFala(longo);
 assert.ok(p.length>1&&p.every(x=>x.length<=200),JSON.stringify(p.map(x=>x.length)));
 assert.equal(p.join(' '),longo);
 const frase=Array.from({length:50},(_,i)=>'item '+(i+1)).join(', ')+'.';   // uma frase só, muito longa (mais de 260 letras)
 const q=F.pedacosDaFala(frase);
 assert.ok(q.length>1&&q.every(x=>x.length<=200));assert.equal(q.join(' '),frase);
});
const V=(name,lang,extra)=>Object.assign({name,lang,localService:true},extra||{});
check('voz: iPhone prefere Luciana à robótica (Reed/Eddy), aprimorada à comum, premium à aprimorada',()=>{
 let v=carregar([V('Reed (Português (Brasil))','pt-BR',{voiceURI:'com.apple.eloquence.pt-BR.Reed'}),V('Eddy (Português (Brasil))','pt-BR',{voiceURI:'com.apple.eloquence.pt-BR.Eddy'}),V('Luciana','pt-BR',{voiceURI:'com.apple.voice.compact.pt-BR.Luciana'})]);
 assert.equal(v.escolherVoz().voz.name,'Luciana');
 v=carregar([V('Luciana','pt-BR',{voiceURI:'com.apple.voice.compact.pt-BR.Luciana'}),V('Luciana (Aprimorada)','pt-BR',{voiceURI:'com.apple.voice.enhanced.pt-BR.Luciana'})]);
 assert.equal(v.escolherVoz().voz.name,'Luciana (Aprimorada)');
 v=carregar([V('Felipe (Aprimorada)','pt-BR',{voiceURI:'com.apple.voice.enhanced.pt-BR.Felipe'}),V('Luciana (Premium)','pt-BR',{voiceURI:'com.apple.voice.premium.pt-BR.Luciana'})]);
 assert.equal(v.escolherVoz().voz.name,'Luciana (Premium)');
 v=carregar([V('Luciana','pt-BR'),V('Felipe','pt-BR'),V('Daniel','en-GB')]);
 assert.equal(v.escolherVoz().voz.name,'Felipe','mesma qualidade: a masculina, como antes');
 v=carregar([V('Reed (Português (Brasil))','pt-BR',{voiceURI:'com.apple.eloquence.pt-BR.Reed'}),V('Joana','pt-PT')]);
 assert.equal(v.escolherVoz().voz.name,'Reed (Português (Brasil))','pt-BR robótica ainda vence a de Portugal');
});
check('voz: nada da internet (Microsoft Online, Google remota, Android "network")',()=>{
 const v=carregar([V('Microsoft Antonio Online (Natural) - Portuguese (Brazil)','pt-BR',{localService:false}),V('Google português do Brasil','pt-BR',{localService:false}),V('pt-br-x-ptd-network','pt-BR'),V('Daniel','en-GB')]);
 assert.equal(v.escolherVoz().voz,null);
 const u=v.ajustarVoz(new v.w.SpeechSynthesisUtterance('oi'));assert.equal(u.lang,'pt-BR');assert.equal(u.voice,undefined);assert.equal(u.rate,0.94);assert.equal(u.pitch,1);
});
check('voz escolhida no aparelho vale nos dois apps; some da lista → volta à automática',()=>{
 const lista=[V('Luciana','pt-BR',{voiceURI:'com.apple.voice.compact.pt-BR.Luciana'}),V('Reed (Português (Brasil))','pt-BR',{voiceURI:'com.apple.eloquence.pt-BR.Reed'})];
 const v=carregar(lista);
 v.guardarVoz('com.apple.eloquence.pt-BR.Reed');
 assert.equal(v.guardado['jv-fala-voz'],'com.apple.eloquence.pt-BR.Reed');
 assert.equal(v.escolherVoz().voz.name,'Reed (Português (Brasil))');
 lista.splice(1,1);assert.equal(v.escolherVoz().voz.name,'Luciana');
 v.guardarVoz('');assert.equal('jv-fala-voz' in v.guardado,false);
});
check('seletor: automática primeiro, nomes que a pessoa entende, sem repetir e marcando a guardada',()=>{
 const v=carregar([V('Reed (Português (Brasil))','pt-BR',{voiceURI:'com.apple.eloquence.pt-BR.Reed'}),V('Luciana','pt-BR',{voiceURI:'com.apple.voice.compact.pt-BR.Luciana'}),
  V('Luciana (Aprimorada)','pt-BR',{voiceURI:'com.apple.voice.enhanced.pt-BR.Luciana'}),V('Joana','pt-PT',{voiceURI:'com.apple.voice.compact.pt-PT.Joana'}),V('Luciana','pt-BR',{voiceURI:'com.apple.voice.compact.pt-BR.Luciana'}),V('Samantha','en-US')]);
 const sel={opcoes:[],value:'',replaceChildren(){this.opcoes=[];},append(o){this.opcoes.push(o);}};
 v.guardarVoz('com.apple.voice.compact.pt-BR.Luciana');v.preencherVozes(sel);
 assert.deepEqual(sel.opcoes.map(o=>o.textContent),['Automática','Luciana · aprimorada','Luciana · padrão','Reed · robótica','Joana · padrão · de Portugal']);
 assert.equal(sel.value,'com.apple.voice.compact.pt-BR.Luciana');
 const vazio=carregar([V('Samantha','en-US')]),s2={opcoes:[],value:'x',replaceChildren(){this.opcoes=[];},append(o){this.opcoes.push(o);}};
 vazio.preencherVozes(s2);assert.deepEqual(s2.opcoes.map(o=>o.textContent),['Voz padrão do celular']);assert.equal(s2.value,'');
});
check('ouvir a voz: fala a amostra já em fala de gente, com a voz escolhida',()=>{
 const v=carregar([V('Luciana','pt-BR',{voiceURI:'com.apple.voice.compact.pt-BR.Luciana'})]);
 assert.equal(v.falarAmostra('Por exemplo: a aula de amanhã é às 08:30 e custa R$ 170.'),true);
 assert.deepEqual(v.w.__falas.map(u=>[u.text,u.voice&&u.voice.name]),[['Por exemplo: a aula de amanhã é às 8 e meia e custa 170 reais.','Luciana']]);
});
console.log('\n✅ '+count+' verificações · fala natural');
