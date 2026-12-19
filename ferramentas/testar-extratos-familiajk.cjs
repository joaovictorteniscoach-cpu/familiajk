/* Família JK — leitor de extratos, categorias, parcelas, agenda, busca e
   comparação com o mês anterior. Só dados fictícios, no formato de cada banco;
   nenhuma conexão com a nuvem da família. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
  let f=path.join(root,new URL(req.url,'http://localhost').pathname);if(f.endsWith('/'))f+='index.html';
  if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}
});
let pass=0,fail=0;
const ok=(n,c,x)=>{if(c){pass++;console.log('✅ '+n);}else{fail++;console.log('❌ '+n+(x!==undefined?' → '+JSON.stringify(x).slice(0,600):''));}};
/* [descrição, valor, categoria esperada, tipo esperado (opcional)] */
const CASOS=[
// [descrição, valor, categoria esperada, tipo esperado (opcional)]
['IFOOD *IFOOD',-45.9,'Alimentação'],['IFD*RESTAURANTE EXEMPLO',-38,'Alimentação'],['UBER *TRIP',-22.5,'Transporte'],
['UBER *EATS',-41,'Alimentação'],['99APP *99POP',-18,'Transporte'],['99FOOD',-33,'Alimentação'],
['NETFLIX.COM',-55.9,'Assinaturas'],['SPOTIFY',-21.9,'Assinaturas'],['AMAZON PRIME CANAIS',-14.9,'Assinaturas'],
['AMAZONPRIMEBR',-19.9,'Assinaturas'],['AMAZON MKTPLACE',-120,'Compras'],['APPLE.COM/BILL',-9.9,'Assinaturas'],
['GOOGLE *YOUTUBEPREMIUM',-24.9,'Assinaturas'],['MERCADOLIVRE*VENDEDOR',-89,'Compras'],['MERCADO PAGO *LOJA',-50,'Compras'],['MERCADO PAGO',-50,'Serviços'],
['SUPERMERCADO CONDOR',-310,'Mercado'],['ATACADAO SA',-450,'Mercado'],['ASSAI ATACADISTA',-280,'Mercado'],
['FESTVAL TIN-001073',-150,'Mercado'],['ELECTRON FESTVAL TIN-001073',-150,'Mercado'],['MUFFATO',-200,'Mercado'],
['POSTO IPIRANGA',-200,'Combustível'],['AUTO POSTO EXEMPLO',-180,'Combustível'],['SHELL SELECT',-25,'Combustível'],
['PETROBRAS DISTRIBUIDORA',-220,'Combustível'],['DISTRIBUIDORA EXEMPLO',-95,'Bebidas'],['ZE DELIVERY',-80,'Bebidas'],
['ADEGA DO BAIRRO',-60,'Bebidas'],['CHOPP BRAHMA EXPRESS',-120,'Bebidas'],
['DROGASIL',-60,'Saúde'],['DROGARIA SAO PAULO',-45,'Saúde'],['RAIA DROGASIL',-70,'Saúde'],['FARMACIA EXEMPLO',-30,'Saúde'],
['UNIMED CURITIBA',-650,'Saúde'],['SMARTFIT',-119,'Saúde'],['CLINICA ODONTO',-300,'Saúde'],['LABORATORIO EXEMPLO',-90,'Saúde'],
['COPEL DISTRIBUICAO',-180,'Moradia'],['SANEPAR',-120,'Moradia'],['CONDOMINIO RESIDENCIAL',-600,'Moradia'],
['ALUGUEL APTO',-2000,'Moradia'],['VIVO FIBRA',-120,'Moradia'],['CLARO NET VIRTUA',-150,'Moradia'],['ULTRAGAZ',-130,'Moradia'],
['IPTU 2026 PARCELA 3',-150,'Moradia'],
['OFICINA MECANICA DO ZE',-450,'Manutenção do carro'],['BORRACHARIA',-40,'Manutenção do carro'],['LAVA JATO EXEMPLO',-50,'Manutenção do carro'],
['ESTACIONAMENTO SHOPPING',-15,'Transporte'],['SEM PARAR',-60,'Transporte'],['DETRAN PR LICENCIAMENTO',-180,'Transporte'],['IPVA 2026',-900,'Transporte'],
['PORTO SEGURO AUTO',-250,'Seguro'],['SEGURO DE VIDA',-80,'Seguro'],
['ESCOLA EXEMPLO MENSALIDADE',-900,'Educação'],['UDEMY',-30,'Educação'],['LIVRARIA CULTURA',-80,'Educação'],
['CINEMARK',-60,'Lazer'],['HOTEL PRAIA',-500,'Lazer'],['AIRBNB',-800,'Lazer'],['LATAM AIRLINES',-1200,'Lazer'],['STEAM PURCHASE',-50,'Lazer'],
['HAVAN',-200,'Compras'],['SHOPEE',-60,'Compras'],['RENNER',-180,'Compras'],['CENTAURO',-250,'Compras'],['CALCADOS BEIRA RIO',-150,'Compras','normal'],
['LOJAS AMERICANAS',-80,'Compras'],['MAGAZINE LUIZA',-300,'Compras'],['KABUM',-400,'Compras'],
['CONTABILIDADE EXEMPLO',-350,'Empresa'],['DAS SIMPLES NACIONAL',-180,'Empresa'],['ALUGUEL DE QUADRA',-400,'Empresa'],['MATERIAL ESPORTIVO',-200,'Empresa'],
['BARBEARIA DO JOAO',-50,'Serviços'],['SALAO DE BELEZA',-120,'Serviços'],['CORREIOS',-30,'Serviços'],['CARTORIO 2 OFICIO',-60,'Serviços'],
['TARIFA PACOTE SERVICOS',-35,'Tarifas/Impostos'],['IOF COMPRA EXTERIOR',-3.5,'Tarifas/Impostos'],['JUROS CHEQUE ESPECIAL',-20,'Tarifas/Impostos'],
['ANUIDADE CARTAO',-30,'Tarifas/Impostos'],['DARF IRPF',-500,'Tarifas/Impostos'],
['PETZ',-180,'Pets'],['COBASI',-150,'Pets'],['CLINICA VETERINARIA',-200,'Pets'],
['PADARIA DAS FLORES',-25,'Alimentação'],['CASA DAS CARNES',-120,'Mercado'],['LOJA DAS MEIAS',-40,'Compras'],
['PANIFICADORA CEARA',-20,'Alimentação'],['RESTAURANTE OCEANO',-90,'Alimentação'],['BARRACA DA PRAIA',-40,'Outros'],['C&A MODAS',-90,'Compras'],['CEA LOJA 123',-90,'Compras'],
['PIX ENVIADO DULCINEIA SILVA',-100,'Outros','normal'],['PIX ENVIADO MARIA EXEMPLO',-100,'Outros','normal'],
['PIX ENVIADO ALCANTARA SERVICOS',-100,'Outros','normal'],['BALCAO DO CHOPP',-50,'Bebidas'],
['CONCURSO PUBLICO INSCRICAO',-120,'Educação'],['CURSO DE INGLES',-300,'Educação'],
['PAG*JOSEDASILVA',-30,'Outros'],['PAGSEGURO *ACAI',-25,'Alimentação'],['SUMUP *SORVETERIA',-18,'Alimentação'],
['STONE*BAR DO ZE',-60,'Alimentação'],['CIELO*LANCHONETE',-30,'Alimentação'],
['PAGAMENTO FATURA CARTAO',-3000,'Cartão de crédito','cartao'],['PGTO FATURA NUBANK',-2500,'Cartão de crédito','cartao'],
['APLICACAO CDB',-1000,'Outros','invest'],['RESGATE TESOURO DIRETO',1000,'Entradas'],['PIX RECEBIDO ALUNO EXEMPLO',300,'Entradas'],
['SALARIO',5000,'Entradas'],['RENDIMENTO POUPANCA',12,'Entradas'],
['GAS NATURAL COMPAGAS',-90,'Moradia'],['GASOLINA',-200,'Combustível'],['NET SERVICOS',-130,'Moradia'],['NETSHOES',-200,'Compras'],
['MC DONALDS',-40,'Alimentação'],['BURGER KING',-45,'Alimentação'],['STARBUCKS',-25,'Alimentação'],['CAFE DO PONTO',-12,'Alimentação'],
['OTICA EXEMPLO',-400,'Saúde'],['ACADEMIA DE TENIS EXEMPLO',-200,'Saúde'],['NATACAO INFANTIL',-250,'Saúde'],
['LIGHT ENERGIA',-200,'Moradia'],['DELIGHT SOBREMESAS',-30,'Alimentação'],['METROPOLE MODAS',-150,'Compras'],
['PARQUE DAS AGUAS ESTACIONAMENTO',-20,'Transporte'],['AGUA MINERAL EXEMPLO',-15,'Mercado'],
['HORTIFRUTI EXEMPLO',-60,'Mercado'],['ACOUGUE BOI',-90,'Mercado'],
['RECARGA CELULAR TIM',-30,'Moradia'],['CLARO RECARGA',-20,'Moradia'],
['WELLHUB',-80,'Saúde'],['CHATGPT SUBSCRIPTION',-110,'Assinaturas'],['OPENAI *CHATGPT',-110,'Assinaturas'],
['PAGAMENTO DE BOLETO EXEMPLO LTDA',-300,'Outros'],['TRANSFERENCIA ENVIADA',-500,'Outros'],['SAQUE 24H',-200,'Outros'],
['BOLETO PAGO NU PAGAMENTOS SA',-2500,'Cartão de crédito','cartao'],['Transferência enviada pelo Pix - FULANO - NU PAGAMENTOS - IP',-100,'Outros','normal'],
['BOLETO PAGO PORTOSEG S A CFI',-1800,'Cartão de crédito','cartao'],['PORTO SEGURO CIA DE SEGUROS GERAIS',-250,'Seguro','normal'],
['PAGAMENTO FATURA CARTAO XP',-3000,'Cartão de crédito','cartao'],['ITAUCARD PAGAMENTO',-900,'Cartão de crédito','cartao'],
['RESGATE RDB',-1,'Outros','invest'],['APLIC AUTOMATICA',-500,'Outros','invest'],['LCI BANCO EXEMPLO',-1000,'Outros','invest'],
['DAS - SIMPLES NACIONAL',-180,'Empresa'],['PAGAMENTO DAS',-80,'Empresa'],['DAS MEI',-75,'Empresa'],
['DROGA RAIA',-50,'Saúde'],['METRO SP',-5,'Transporte'],['BILHETE METRO',-5,'Transporte'],
];
const ARQ={
nubank_conta:{csv:`Data,Valor,Identificador,Descrição
01/11/2026,-45.90,a1b2-0001,Compra no débito - IFOOD
02/11/2026,300.00,a1b2-0002,Transferência recebida pelo Pix - ALUNO EXEMPLO - •••.000.000-•• - BANCO EXEMPLO
03/11/2026,-1200.00,a1b2-0003,Pagamento de fatura
04/11/2026,-80.00,a1b2-0004,Transferência enviada pelo Pix - POSTO EXEMPLO LTDA - 00.000.000/0001-00`,
  esp:[[-45.9,'01/11/2026','Alimentação'],[300,'02/11/2026','Entradas'],["fora","03/11/2026","Cartão de crédito"],[-80,'04/11/2026','Combustível']]},
nubank_cartao:{csv:`date,title,amount
2026-11-01,Ifood *Restaurante,45.90
2026-11-03,Posto Ipiranga,200.00
2026-11-05,Pagamento recebido,-2500.00
2026-11-06,Netflix.Com,55.90`,
  esp:[[-45.9,'01/11/2026','Alimentação'],[-200,'03/11/2026','Combustível'],['fora','05/11/2026','Cartão de crédito'],[-55.9,'06/11/2026','Assinaturas']]},
inter:{csv:`Extrato Conta Corrente
Conta ;00000000
Período ;01/11/2026 a 30/11/2026
Saldo ;1.000,00

Data Lançamento;Histórico;Descrição;Valor;Saldo
01/11/2026;Pix enviado ;Mercado Exemplo;-150,00;850,00
02/11/2026;Pix recebido;Aluno Exemplo;300,00;1.150,00
03/11/2026;Compra no debito;Drogasil;-60,50;1.089,50`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'03/11/2026','Saúde']]},
c6:{csv:`Data Lançamento,Data Contábil,Título,Descrição,Entrada(R$),Saída(R$),Saldo do Dia(R$)
01/11/2026,01/11/2026,Pix enviado,Mercado Exemplo,0.00,150.00,850.00
02/11/2026,02/11/2026,Pix recebido,Aluno Exemplo,300.00,0.00,1150.00
03/11/2026,03/11/2026,Débito de Cartão,Drogasil,0.00,60.50,1089.50`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'03/11/2026','Saúde']]},
itau_csv:{csv:`01/11/2026;PIX ENVIADO MERCADO EXEMPLO;-150,00
02/11/2026;PIX RECEBIDO ALUNO EXEMPLO;300,00
03/11/2026;ELECTRON DROGASIL TIN-000111;-60,50`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'03/11/2026','Saúde']]},
bradesco:{csv:`Extrato de: Agência: 0000 | Conta: 00000-0
Data;Histórico;Docto.;Crédito (R$);Débito (R$);Saldo (R$)
01/11/2026;SALDO ANTERIOR;;;;1.000,00
01/11/2026;PIX ENVIADO MERCADO EXEMPLO;0001;;150,00;850,00
02/11/2026;PIX RECEBIDO ALUNO EXEMPLO;0002;300,00;;1.150,00
03/11/2026;COMPRA DEBITO DROGASIL;0003;;60,50;1.089,50`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'03/11/2026','Saúde']]},
bb:{csv:`"Data","Lançamento","Detalhes","N° documento","Valor","Tipo Lançamento"
"31/10/2026","Saldo Anterior","","","1000,00",""
"01/11/2026","Pix - Enviado","01/11 10:00 Mercado Exemplo","0001","-150,00","Saída"
"02/11/2026","Pix - Recebido","02/11 11:00 Aluno Exemplo","0002","300,00","Entrada"
"03/11/2026","Compra com Cartão","03/11 12:00 DROGASIL","0003","-60,50","Saída"`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'03/11/2026','Saúde']]},
xp_cartao:{csv:`Data;Estabelecimento;Portador;Valor;Parcela
01/11/2026;IFOOD *RESTAURANTE;JOAO EXEMPLO;R$ 45,90;-
03/11/2026;AMAZON MKTPLACE;JOAO EXEMPLO;R$ 120,00;2 de 5
05/11/2026;Pagamentos Validos Normais;JOAO EXEMPLO;-R$ 2.500,00;-`,
  esp:[[-45.9,'01/11/2026','Alimentação'],[-120,'03/11/2026','Compras'],['fora','05/11/2026','Cartão de crédito']]},
xp_conta_pdf:{txt:`Extrato XP
Data Descrição Valor Saldo
01/11/2026 PIX ENVIADO MERCADO EXEMPLO -R$ 150,00 R$ 850,00
02/11/2026 PIX RECEBIDO ALUNO EXEMPLO R$ 300,00 R$ 1.150,00
03/11/2026 PAGAMENTO FATURA CARTAO XP -R$ 1.000,00 R$ 150,00
04/11/2026 TED ENVIADA CONTABILIDADE EXEMPLO -R$ 350,00 R$ -200,00`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],['fora','03/11/2026','Cartão de crédito'],[-350,'04/11/2026','Empresa']]},
nubank_fatura_pdf:{txt:`Nubank
Resumo da fatura atual
Pagamento mínimo R$ 300,00
TRANSAÇÕES DE 01 NOV A 30 NOV
01 NOV Ifood *Restaurante R$ 45,90
05 NOV Pagamento em 05 NOV −R$ 2.500,00
07 NOV Amazon - Parcela 2/5 R$ 120,00
08 NOV Uber *Trip R$ 22,50`,
  esp:[[-45.9,'01/11/2026','Alimentação'],['fora','05/11/2026','Cartão de crédito'],[-120,'07/11/2026','Compras'],[-22.5,'08/11/2026','Transporte']]},
porto_fatura_pdf:{txt:`Porto Bank
Total da fatura R$ 1.000,00
Data Descrição Valor
01/11 IFOOD *RESTAURANTE 45,90
02/11 POSTO SHELL 200,00
05/11 PAGAMENTO -2.500,00
06/11 DROGASIL 3/6 60,00`,
  esp:[[-45.9,'01/11/2026','Alimentação'],[-200,'02/11/2026','Combustível'],['fora','05/11/2026','Cartão de crédito'],[-60,'06/11/2026','Saúde']]},
bradesco_pdf:{txt:`Bradesco Extrato
Data Histórico Docto. Crédito (R$) Débito (R$) Saldo (R$)
01/11/2026 TRANSFERENCIA PIX DES: MERCADO EXEMPLO 0001 150,00 850,00
02/11/2026 TRANSFERENCIA PIX REM: ALUNO EXEMPLO 0002 300,00 1.150,00
03/11/2026 VISA ELECTRON DROGASIL 0003 60,50 1.089,50`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'03/11/2026','Saúde']]},
ofx:{ofx:`OFXHEADER:100
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>0001<ACCTID>12345<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261101120000[-3:BRT]<TRNAMT>-150.00<FITID>1<MEMO>PIX ENVIADO MERCADO EXEMPLO</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261102<TRNAMT>300.00<FITID>2<MEMO>PIX RECEBIDO ALUNO EXEMPLO</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261103<TRNAMT>-60.50<FITID>3<MEMO>COMPRA DROGASIL</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'03/11/2026','Saúde']]},
pdf_itau:{txt:`Extrato conta corrente
Agência 0000 Conta 00000-0
data lançamentos valor (R$) saldo (R$)
31/10/2026 SALDO ANTERIOR 1.000,00
01/11/2026 PIX ENVIADO MERCADO EXEMPLO -150,00
01/11/2026 SALDO DO DIA 850,00
02/11/2026 PIX RECEBIDO ALUNO EXEMPLO 300,00
03/11/2026 ELECTRON DROGASIL TIN-000111 -60,50
04/11/2026 TAR PACOTE SERVICOS -35,00`,
  esp:[[-150,'01/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'03/11/2026','Saúde'],[-35,'04/11/2026','Tarifas/Impostos']]},
pdf_fatura:{txt:`Resumo da fatura
Total da fatura R$ 1.234,56
Lançamentos: compras e saques
01/11 IFOOD *RESTAURANTE 45,90 0,00
03/11 POSTO IPIRANGA 200,00 0,00
05/11 PAGAMENTO EFETUADO -2.500,00 0,00
06/11 NETFLIX.COM 55,90 0,00
07/11 AMAZON MKTPLACE 2/5 120,00 0,00`,
  esp:[[-45.9,'01/11/2026','Alimentação'],[-200,'03/11/2026','Combustível'],['fora','05/11/2026','Cartão de crédito'],[-55.9,'06/11/2026','Assinaturas'],[-120,'07/11/2026','Compras']]},
foto_app:{txt:`Hoje, 2 de novembro
Mercado Exemplo
Compra no débito R$ 150,00
Aluno Exemplo
Pix recebido R$ 300,00
1 de novembro
Drogasil
Compra no débito R$ 60,50`,
  esp:[[-150,'02/11/2026','Mercado'],[300,'02/11/2026','Entradas'],[-60.5,'01/11/2026','Saúde']]},
};
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.JV_BROWSER||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':chromium.executablePath()),args:['--no-sandbox']});
  const errors=[];
  try{
    const ctx=await browser.newContext({viewport:{width:393,height:852},serviceWorkers:'block'});
    await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());
    await p.clock.install({time:new Date('2026-12-04T10:00:00')});
    await p.goto(origin+'/app-familia/');await p.clock.runFor(800);
    await p.evaluate(()=>{D.contas.transacoes=[];D.contas.catMemory={};D.contas.meusNomes=[];D.contas.nomesInvest=[];});

    /* 1. categorias */
    const r=await p.evaluate(C=>C.map(([d,v,e,t])=>({d,v,e,t,c:categorize(d,v),tp:tipoTx(d,v)})),CASOS);
    const erradas=r.filter(x=>x.c!==x.e||(x.t&&x.t!==x.tp));
    ok('categorias: '+(r.length-erradas.length)+' de '+r.length+' certas',!erradas.length,erradas.map(x=>[x.d,x.e,x.t,x.c,x.tp]));
    ok('"CALÇADOS" e "DULCINÉIA" não saem da soma como se fossem LCA/LCI',
      r.filter(x=>/CALCADOS|DULCINEIA|ALCANTARA/.test(x.d)).every(x=>x.tp==='normal'));

    /* 2. cada banco */
    for(const [nome,a] of Object.entries(ARQ)){
      const res=await p.evaluate(a=>{
        const t=a.ofx?parseOFX(a.ofx):a.csv!=null?parseCSV(a.csv):parseTextExtrato(a.txt);
        showExtratoPreview(t,a.ofx||a.csv||a.txt);
        const out=extratoTxns.filter(x=>x.tipo!=='saldo').map(x=>({d:x.date,desc:x.desc,v:x.amount,c:x.cat,fora:txIgnorado(x)}));
        closeExtrato();return out;},a);
      const prob=[];
      a.esp.forEach((e,i)=>{const x=res[i];if(!x){prob.push('falta '+JSON.stringify(e));return;}
        const vOk=e[0]==='fora'?x.fora:(Math.abs(x.v-e[0])<0.01&&!x.fora);
        if(!(vOk&&x.d===e[1]&&x.c===e[2]))prob.push({veio:[x.desc,x.v,x.d,x.c,x.fora?'fora':''],esperado:e});});
      if(res.length>a.esp.length)prob.push({sobrou:res.slice(a.esp.length).map(x=>[x.desc,x.v])});
      ok('extrato '+nome+': '+a.esp.length+' linha(s) com valor, data e categoria certos',!prob.length,prob);
    }

    /* 3. conta do Nubank com "Pagamento de fatura" continua sendo conta */
    const conta=await p.evaluate(()=>{
      const csv='Data,Valor,Identificador,Descrição\n01/11/2026,250.00,x1,Crédito em conta\n03/11/2026,-1200.00,x3,Pagamento de fatura\n04/11/2026,180.00,x4,Pix - ALUNO EXEMPLO';
      showExtratoPreview(parseCSV(csv),csv);
      const o={fat:document.getElementById('ex-fatura').checked,v:extratoTxns.map(x=>x.amount),fonte:extratoTxns.map(x=>x.fonte)};closeExtrato();return o;});
    ok('conta do Nubank com "Pagamento de fatura": não vira fatura e entradas continuam entradas',
      !conta.fat&&conta.v[0]===250&&conta.v[2]===180&&conta.fonte.every(f=>f==='conta'),conta);

    /* 4. nada é gravado sem tocar em Salvar; salvar não duplica */
    const grav=await p.evaluate(()=>{
      const csv='date,title,amount\n2026-10-03,Loja Exemplo - Parcela 1/4,100.00\n2026-10-05,Ifood,40.00';
      showExtratoPreview(parseCSV(csv),csv);const antes=D.contas.transacoes.length;closeExtrato();
      const sem=D.contas.transacoes.length===antes;
      showExtratoPreview(parseCSV(csv),csv);exSaveTx();const n1=D.contas.transacoes.length;
      showExtratoPreview(parseCSV(csv),csv);exSaveTx();const n2=D.contas.transacoes.length;
      return {sem,n1,n2};});
    ok('prévia não grava nada; salvar grava uma vez e reimportar não duplica',grav.sem&&grav.n1===2&&grav.n2===2,grav);

    /* 5. parcelas que ainda vão cair */
    const parc=await p.evaluate(()=>{
      const csv='date,title,amount\n2026-11-03,Loja Exemplo - Parcela 2/4,100.00\n2026-11-08,Curso Exemplo 3/3,50.00';
      showExtratoPreview(parseCSV(csv),csv);exSaveTx();
      D.contas.transacoes.push({_k:'t-conta',date:'01/11/2026',mes:'nov/26',desc:'PIX DES: FULANO 01/11',amount:-80,cat:'Outros',pes:'ambos',nc:false,fonte:'conta'});
      const r=parcelasFuturas();renderParcelas();
      return {itens:r.itens.map(x=>[x.n,x.t,x.faltam,x.resto]),meses:r.meses,porMes:r.porMes,total:r.total,
        tela:document.getElementById('parc-box').textContent};});
    ok('parcelas: a 2/4 de outubro e novembro conta uma vez só e faltam 2 (dez e jan)',
      parc.itens.length===1&&parc.itens[0][0]===2&&parc.itens[0][2]===2&&parc.total===200&&parc.meses.join()==='dez/26,jan/27',parc);
    ok('parcelas: data no fim do nome no extrato da conta não vira parcela',!parc.itens.some(x=>x[1]===11),parc.itens);
    ok('parcelas aparecem na aba Cartões',/Ainda falta pagar/.test(parc.tela),parc.tela);
    ok('parcelaDe entende "2 de 5", "Parcela 2/5" e "2/5" no fim',await p.evaluate(()=>
      ['AMAZON 2 de 5'.replace(' 2 de',' parc 2 de'),'Amazon - Parcela 2/5','AMAZON MKTPLACE 2/5'].every(d=>{const x=parcelaDe(d);return x&&x.n===2&&x.t===5;})
      &&parcelaDe('RESTAURANTE 1 DE MAIO')===null&&parcelaDe('PADARIA 10/05 EXEMPLO')===null));

    /* 6. agenda dos vencimentos */
    const ics=await p.evaluate(()=>{
      const t=icsVencimentos([{id:'a1',nome:'Luz',grupo:'Casa',dia:10},{id:'a2',nome:'Aluguel, apto',grupo:'Casa',dia:31},{id:'a3',nome:'Escola',grupo:'João',dia:30}],new Date(2027,1,3));
      return {t,lista:agendaVencimentos().length};});
    ok('agenda: um evento por conta, todo mês, com aviso na véspera e no dia',
      (ics.t.match(/BEGIN:VEVENT/g)||[]).length===3&&/RRULE:FREQ=MONTHLY;BYMONTHDAY=10/.test(ics.t)&&(ics.t.match(/TRIGGER:-PT15H/g)||[]).length===3&&(ics.t.match(/TRIGGER:PT9H/g)||[]).length===3,ics.t);
    ok('agenda: dia 31 vira último dia do mês; dia 30 em fevereiro começa em março',
      /BYMONTHDAY=-1/.test(ics.t)&&/DTSTART;VALUE=DATE:20270228/.test(ics.t)&&/DTSTART;VALUE=DATE:20270330/.test(ics.t),ics.t);
    ok('agenda: nenhum valor em reais e vírgula escapada',!/R\$|\d+,\d{2}/.test(ics.t)&&/Aluguel\\, apto/.test(ics.t));
    ok('agenda: usa as contas com dia de vencimento',ics.lista>0,ics.lista);

    /* 7. busca e comparação com o mês anterior */
    const cat=await p.evaluate(()=>{
      D.contas.transacoes=[
        {_k:'a',date:'05/10/2026',mes:'out/26',desc:'FARMACIA EXEMPLO',amount:-100,cat:'Saúde',pes:'ambos',fonte:'conta'},
        {_k:'b',date:'06/10/2026',mes:'out/26',desc:'MERCADO EXEMPLO',amount:-200,cat:'Mercado',pes:'ambos',fonte:'conta'},
        {_k:'c',date:'05/11/2026',mes:'nov/26',desc:'FARMACIA EXEMPLO',amount:-150,cat:'Saúde',pes:'ambos',fonte:'conta'},
        {_k:'d',date:'07/11/2026',mes:'nov/26',desc:'POSTO EXEMPLO',amount:-45.9,cat:'Combustível',pes:'ambos',fonte:'conta'}];
      irPara('c-categorias');onCatMes('Todos');onCatBusca('farmácia');
      const linhas=document.querySelectorAll('#tbl-cat-lanc tr').length-1,nota1=document.getElementById('cat-busca-nota').textContent;
      onCatBusca('45,90');const l2=document.querySelectorAll('#tbl-cat-lanc tr').length-1;
      onCatBusca('');onCatMes('nov/26');
      return {linhas,nota1,l2,comp:document.getElementById('cat-comp-nota').textContent,resumo:document.getElementById('tbl-cat-resumo').textContent};});
    ok('busca por nome acha as 2 farmácias e soma o gasto',cat.linhas===2&&/Achei 2/.test(cat.nota1)&&/250,00/.test(cat.nota1),cat);
    ok('busca por valor ("45,90") acha o posto',cat.l2===1,cat);
    ok('comparação com out/26: total, a mais em Saúde e Mercado sem gasto',/Comparado com out\/26/.test(cat.comp)&&/gastou R\$\s?104,10 a menos/.test(cat.comp)&&/Mercado/.test(cat.comp)&&/▲/.test(cat.resumo),cat);
    /* 8. o que já estava salvo fora da soma por engano: só avisa, não mexe */
    const av=await p.evaluate(()=>{D.contas.transacoes=[
      {_k:'1',date:'03/11/2026',mes:'nov/26',desc:'CALCADOS EXEMPLO',amount:-150,cat:'Outros',pes:'ambos',nc:true,fonte:'conta'},
      {_k:'2',date:'03/11/2026',mes:'nov/26',desc:'APLICACAO CDB',amount:-500,cat:'Outros',pes:'ambos',nc:true,fonte:'conta'}];
      const antes=JSON.stringify(D.contas.transacoes);onCatMes('Todos');
      return {nota:document.getElementById('cat-fora').textContent,igual:antes===JSON.stringify(D.contas.transacoes)};});
    ok('lançamento antigo fora da soma por engano: aparece no aviso e nada é alterado sozinho',
      /1 deles parecem compra comum/.test(av.nota)&&/CALCADOS/.test(av.nota)&&!/APLICACAO/.test(av.nota.split('compra comum')[1]||'')&&av.igual,av);
    /* 9. repetido entre formatos (o mesmo extrato em PDF e depois em OFX) */
    const dup=await p.evaluate(()=>{D.contas.transacoes=[];
      const pdf='Extrato conta corrente\n01/11/2026 PIX ENVIADO MERCADO EXEMPLO -150,00\n02/11/2026 PIX RECEBIDO ALUNO EXEMPLO 300,00\n03/11/2026 ELECTRON DROGASIL TIN-000111 -60,50\n03/11/2026 UBER *TRIP -22,50\n05/11/2026 UBER *TRIP -22,50';
      showExtratoPreview(parseTextExtrato(pdf),pdf,'pdf');exSaveTx();const n1=D.contas.transacoes.length;
      const ofx='<OFX><STMTRS><BANKID>0341<ACCTID>12345<STMTTRN><DTPOSTED>20261101<TRNAMT>-150.00<FITID>1<MEMO>PIX TRANSF MERCADO EXEMPLO</STMTTRN><STMTTRN><DTPOSTED>20261102<TRNAMT>300.00<FITID>2<MEMO>PIX RECEB ALUNO EXEMPLO</STMTTRN><STMTTRN><DTPOSTED>20261103<TRNAMT>-60.50<FITID>3<MEMO>COMPRA CARTAO DEB DROGASIL</STMTTRN><STMTTRN><DTPOSTED>20261106<TRNAMT>-80.00<FITID>4<MEMO>POSTO EXEMPLO</STMTTRN></STMTRS></OFX>';
      showExtratoPreview(parseOFX(ofx),ofx,'ofx');
      const r={n1,linhas:extratoTxns.map(x=>[x.desc,x.duplicate,x.dupCom||'']),tela:document.getElementById('tbl-extrato').textContent};
      exSaveTx();r.n2=D.contas.transacoes.length;
      /* mesmo formato, dias diferentes: são outras corridas */
      const csv1='Data,Valor,Identificador,Descrição\n30/10/2026,-22.50,u1,Uber Trip';showExtratoPreview(parseCSV(csv1),csv1,'csv');exSaveTx();
      const csv2='Data,Valor,Identificador,Descrição\n01/11/2026,-22.50,u2,Uber Trip';showExtratoPreview(parseCSV(csv2),csv2,'csv');
      r.outraCorrida=extratoTxns[0].duplicate;closeExtrato();return r;});
    ok('mesmo arquivo: duas corridas de Uber iguais em dias diferentes entram as duas',dup.n1===5,dup.n1);
    ok('PDF e depois OFX do mesmo extrato: as 3 linhas viram "parece repetido" e só a nova entra',
      dup.linhas.slice(0,3).every(l=>l[1]==='possible'&&/já salvo/.test(l[2]))&&dup.linhas[3][1]===''&&dup.n2===6,dup);
    ok('a prévia diz com qual lançamento parece repetido',/parece repetido — já salvo: PIX ENVIADO MERCADO/.test(dup.tela),dup.tela.slice(0,300));
    ok('outro dia: não é repetido, mesmo com valor e nome iguais',dup.outraCorrida==='',dup.outraCorrida);

    /* 10. de quem é: quem passou o cartão */
    const dono=await p.evaluate(()=>{D.contas.transacoes=[];D.contas.pesMemory={};
      const xp='Data;Estabelecimento;Portador;Valor;Parcela\n01/11/2026;IFOOD;JOAO EXEMPLO;R$ 45,90;-\n02/11/2026;POSTO SHELL;KASSIANA EXEMPLO;R$ 200,00;-';
      showExtratoPreview(parseCSV(xp),xp,'csv');const a=extratoTxns.map(x=>x.pes);const sum=document.getElementById('ex-sum').textContent;closeExtrato();
      const pdf='Fatura do cartão\nTotal da fatura R$ 300,00\nJOAO V EXEMPLO - CARTAO FINAL 1111\n01/11 IFOOD *RESTAURANTE 45,90\nKASSIANA S EXEMPLO - CARTAO FINAL 2222 (ADICIONAL)\n02/11 DROGASIL 60,00\n03/11 POSTO IPIRANGA 100,00';
      showExtratoPreview(parseTextExtrato(pdf),pdf,'pdf');const b=extratoTxns.filter(x=>x.tipo!=='saldo').map(x=>x.pes);closeExtrato();
      const conta='Extrato conta corrente\n01/11/2026 PIX ENVIADO KASSIANA EXEMPLO -100,00\n02/11/2026 MERCADO EXEMPLO -50,00';
      D.contas.exPessoa='preto';try{localStorage.setItem('familiajk_eu','preto');}catch(e){}
      showExtratoPreview(parseTextExtrato(conta),conta,'pdf');const c=extratoTxns.map(x=>x.pes);closeExtrato();
      return {a,b,c,sum};});
    ok('fatura da XP: cada compra fica com quem passou o cartão (Portador)',dono.a.join()==='preto,preta',dono.a);
    ok('a prévia mostra quanto é de cada um',/de João.*R\$\s?45,90.*de Kassiana.*R\$\s?200,00/.test(dono.sum),dono.sum);
    ok('fatura em PDF com um bloco por cartão: cada bloco fica com o dono do cartão',dono.b.join()==='preto,preta,preta',dono.b);
    ok('extrato da conta: "PIX KASSIANA" no meio não troca o dono das outras linhas',dono.c.join()==='preto,preto',dono.c);

    /* 11. escolher categoria e dono na própria prévia */
    const esc=await p.evaluate(()=>{D.contas.transacoes=[];D.contas.catMemory={};D.contas.pesMemory={};
      const csv='Data,Valor,Identificador,Descrição\n01/11/2026,-1500.00,a1,Pix - IMOVEIS FULANO\n02/11/2026,-90.00,a2,Pix - FULANO CABELEIREIRO';
      showExtratoPreview(parseCSV(csv),csv,'csv');
      exSetLinha(1,'cat','Serviços');exSetLinha(1,'pes','preta');
      const prev=extratoTxns.map(x=>[x.cat,x.pes]);exSaveTx();
      const salvo=D.contas.transacoes.map(x=>[x.cat,x.pes]);
      const csv2='Data,Valor,Identificador,Descrição\n01/12/2026,-90.00,a3,Pix - FULANO CABELEIREIRO';
      showExtratoPreview(parseCSV(csv2),csv2,'csv');const prox=[extratoTxns[0].cat,extratoTxns[0].pes];closeExtrato();
      return {prev,salvo,prox,cat0:prev[0][0]};});
    ok('prévia: trocar categoria e dono de uma linha vale para ela e é salvo assim',esc.prev[1].join()==='Serviços,preta'&&esc.salvo[1].join()==='Serviços,preta',esc);
    ok('prévia: a próxima importação com o mesmo nome já vem com a escolha',esc.prox.join()==='Serviços,preta',esc.prox);
    ok('aluguel (imóveis) cai em Moradia sozinho',esc.cat0==='Moradia',esc);

    /* 12. conta fixa do mês: COPEL é a Luz da casa */
    const fixa=await p.evaluate(()=>{D.contas.transacoes=[];
      const luz=billsForMonth('casa').find(b=>norm(b.nome)==='luz');if(luz)pagoSet(luz.id,false);
      const txt='Extrato conta corrente\n10/11/2026 COPEL DISTRIBUICAO -180,00\n11/11/2026 POSTO GASOLINA EXEMPLO -200,00';
      showExtratoPreview(parseTextExtrato(txt),txt,'pdf');const tags=extratoTxns.map(x=>x.contaFixa||'');
      exApplyPago();return {tags,paga:luz?pagoGet(luz.id):null};});
    ok('"COPEL" no extrato é reconhecida como a conta de Luz; gasolina não vira a conta do gás',/^Luz/.test(fixa.tags[0])&&fixa.tags[1]==='',fixa);
    ok('"✓ Marcar contas pagas" marca a Luz pela COPEL',fixa.paga===true,fixa);
    /* 13. posição da B3: uma aba por produto, todas as corretoras de uma pessoa */
    const b3=await p.evaluate(()=>{
      const abas=[
        {nome:'Acoes',rows:[['Produto','Instituição','Conta','Código de Negociação','CNPJ da Empresa','Código ISIN / Distribuição','Tipo','Escriturador','Quantidade','Quantidade Disponível','Quantidade Indisponível','Motivo','Preço de Fechamento','Valor Atualizado'],
          ['PETR4 - PETROLEO BRASILEIRO S.A. PETROBRAS','XP INVESTIMENTOS CCTVM S/A','1','PETR4','00.000.000/0001-00','BRPETRACNPR6','PN','BANCO EXEMPLO','100','100','0','','38,50','3.850,00'],
          ['Total','','','','','','','','','','','','','3.850,00']]},
        {nome:'Fundo de Investimento',rows:[['Produto','Instituição','Conta','Código de Negociação','Quantidade','Preço de Fechamento','Valor Atualizado'],['HGLG11 - CSHG LOGISTICA FII','NU INVEST','2','HGLG11','10','160,00','1.600,00']]},
        {nome:'Tesouro Direto',rows:[['Produto','Instituição','Código ISIN','Indexador','Vencimento','Quantidade','Valor Aplicado','Valor bruto','Valor líquido','Valor Atualizado'],['Tesouro Selic 2029','NU INVEST','BRSTNCLF1RU6','SELIC','01/03/2029','1,5','20.000,00','21.500,00','21.300,00','21.500,00']]},
        {nome:'Renda Fixa',rows:[['Produto','Instituição','Emissor','Código','Indexador','Tipo de regime','Data de Emissão','Vencimento','Quantidade','Preço Atualizado MTM','Valor Atualizado MTM','Preço Atualizado CURVA','Valor Atualizado CURVA'],['CDB - BANCO EXEMPLO S.A.','XP INVESTIMENTOS CCTVM S/A','BANCO EXEMPLO','CDB123','DI','','01/01/2025','02/01/2028','10','1.050,00','10.500,00','1.060,00','10.600,00']]}];
      const pos=posicoesB3(abas);
      const antes=JSON.parse(JSON.stringify(D.invest.nacional));
      D.invest.nacional.push({id:'b3:preto:x',nome:'ITSA4 - ITAUSA',classe:'Outros',valor:500,dono:'preto',fonte:'b3'});
      abrirB3(pos);document.getElementById('b3-dono').value='preta';renderB3();
      const info=document.getElementById('b3-info').textContent;aplicarB3();
      const dela=D.invest.nacional.filter(a=>a.dono==='preta').map(a=>[a.nome,a.valor,a.classe,a.inst]);
      const exemplosIntactos=antes.every(a=>D.invest.nacional.some(b=>b.nome===a.nome&&b.valor===a.valor&&!b.dono));
      /* mês seguinte: arquivo parcial omite PETR4, CDB foi atualizado */
      abas[0].rows.splice(1,1);abas[3].rows[1][12]='10.700,00';
      abrirB3(posicoesB3(abas));document.getElementById('b3-dono').value='preta';renderB3();
      const sairTxt=document.getElementById('b3-sair-txt').textContent;aplicarB3();
      const dela2=D.invest.nacional.filter(a=>a.dono==='preta').map(a=>[a.nome,a.valor]);
      const dele=D.invest.nacional.filter(a=>a.dono==='preto').map(a=>a.nome);
      refreshInv();
      return {pos:pos.map(x=>[x.nome,x.valor,x.classe]),info,dela,exemplosIntactos,sairTxt,dela2,dele,donos:document.getElementById('h-pessoas').textContent};});
    ok('B3: lê as 4 abas, ignora o total, valor da curva no CDB e vencimento no nome',
      b3.pos.length===4&&b3.pos.some(x=>/PETR4/.test(x[0])&&x[1]===3850)&&b3.pos.some(x=>/CDB/.test(x[0])&&x[1]===10600&&/venc\. 02\/01\/2028/.test(x[0]))&&b3.pos.some(x=>/HGLG11/.test(x[0])&&x[2]==='Setoriais')&&b3.pos.some(x=>/Tesouro Selic 2029/.test(x[0])&&x[2]==='Renda Fixa / Caixa'),b3.pos);
    ok('B3: os 4 ativos ficam com a Kassiana, com a corretora, e os exemplos de antes não viram dela',b3.dela.length===4&&b3.dela.every(x=>x[3])&&b3.exemplosIntactos,b3);
    ok('B3: arquivo parcial mantém posições ausentes e atualiza apenas as presentes do titular',
      /serão mantidas/.test(b3.sairTxt)&&! /Tirar da carteira/.test(b3.sairTxt)&&b3.dela2.length===4&&b3.dela2.some(x=>/PETR4/.test(x[0])&&x[1]===3850)&&b3.dela2.some(x=>/CDB/.test(x[0])&&x[1]===10700)&&b3.dele.includes('ITSA4 - ITAUSA'),b3);
    ok('painel dos investimentos mostra quanto é de cada um',/Por pessoa.*João.*R\$\s?500,00.*Kassiana/.test(b3.donos),b3.donos);

    const logo=await p.evaluate(()=>{
      const dono='preta',nome='XYZT11 - FUNDO FICTICIO';
      D.invest.nacional=[
        {id:'b3:preta:old',nome,inst:'Corretora Alfa',valor:100,dono,fonte:'b3'},
        {id:'b3:preta:old',nome,inst:'Corretora Beta',valor:250,dono,fonte:'b3'},
        {id:'b3:preta:sem',nome:'QWER11 - OUTRO FICTICIO',valor:600,dono,fonte:'b3'}];
      const row=(inst,valor,n=nome)=>({nome:n,inst,valor,classe:'Outros'});
      const plano=rows=>{abrirB3(rows);document.getElementById('b3-dono').value=dono;renderB3();return planoB3(dono);};
      const p1=plano([row('Corretora Beta',270)]);aplicarB3();
      const estado1=D.invest.nacional.map(x=>[x.inst||'',x.valor,x.id]);
      const p2=plano([row('Corretora Alfa',110),row('Corretora Beta',280)]);aplicarB3();
      const estado2=D.invest.nacional.filter(x=>x.nome===nome).map(x=>[x.inst,x.valor,x.id]);
      const p3=plano([row('Corretora Alfa',20),row('Corretora Alfa',30),row('Corretora Zeta',900,'QWER11 - OUTRO FICTICIO'),row('',300)]);
      const pendentes=document.getElementById('b3-conferir-box').textContent;
      const antes=JSON.stringify(D.invest.nacional);aplicarB3();const preservou=antes===JSON.stringify(D.invest.nacional);
      fecharB3();return {parcial:p1.acoes.length,estado1,pares:p2.acoes.length,estado2,ambiguas:p3.pendentes.length,pendentes,preservou};
    });
    ok('B3: importação parcial atualiza Beta e não toca na posição Alfa',logo.parcial===1&&logo.estado1[0][1]===100&&logo.estado1[1][1]===270,logo);
    ok('B3: mesmo ativo em duas corretoras mantém atualizações e IDs separados',logo.pares===2&&logo.estado2[0][1]===110&&logo.estado2[1][1]===280&&logo.estado2[0][2]!==logo.estado2[1][2],logo);
    ok('B3: mesmo ativo repetido na corretora ou vínculo legado ambíguo param para revisão',logo.ambiguas===4&&/4 linha/.test(logo.pendentes)&&logo.preservou,logo);

    /* B3 pelo seletor real de arquivo: Excel de posição, aba de movimentação e CSV parcial. */
    const planilha=await p.evaluate(()=>{
      const w=XLSX.utils.book_new(),add=(nome,rows)=>XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet(rows),nome);
      add('Ações fictícias',[
        ['Produto','Instituição Financeira','Código de Negociação','Valor Atualizado (R$)','Valor Aplicado'],
        ['ABCD11','Corretora Alfa','ABCD11','1.234','900,00'],
        ['EFGH11','Corretora Alfa','EFGH11','R$ 12 inválido','900,00'],
        ['IJKL11','Corretora Alfa','IJKL11','','900,00'],
        ['MANU11','Corretora Alfa','MANU11','800,00','500,00']]);
      add('Movimentação',[
        ['Produto','Instituição','Entrada/Saída','Valor'],
        ['NÃO É POSIÇÃO','Corretora Alfa','Entrada','400,00']]);
      add('Renda fixa',[
        ['Produto','Instituição','Valor Atualizado CURVA','Valor Atualizado MTM'],
        ['CDB Fictício','Corretora Alfa','','1.050,80']]);
      D.invest.nacional=[
        {nome:'ABCD11',id:'b3:preto:anterior',inst:'Corretora Alfa',valor:900,dono:'preto',fonte:'b3'},
        {nome:'MANU11',id:'manual',inst:'Corretora Alfa',valor:600,dono:'preto'},
        {nome:'ZZZZ3',id:'b3:preta:outro',inst:'Corretora Alfa',valor:500,dono:'preta',fonte:'b3'}];
      return Array.from(new Uint8Array(XLSX.write(w,{type:'array',bookType:'xlsx'})));
    });
    const abrirArquivoB3=async arquivo=>{
      const es=p.waitForEvent('filechooser');
      await p.evaluate(()=>document.querySelector('button[onclick="pickB3()"]').click());
      await (await es).setFiles(arquivo);
      await p.locator('#b3Modal.on').waitFor({state:'visible'});
    };
    await abrirArquivoB3({name:'posicao-b3-ficticia.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(planilha)});
    ok('B3: não escolhe o titular automaticamente nem permite salvar sem escolha',await p.locator('#b3-aplicar').isDisabled()&&await p.locator('#b3-dono').inputValue()==='');
    await p.locator('#b3-dono').selectOption('preto');
    const prev=await p.locator('#b3Modal').innerText();
    const confere=await p.evaluate(()=>document.querySelector('#tbl-b3').textContent);
    ok('B3: arquivo Excel real mostra valor anterior, subtotal e sinaliza pendências sem tratar movimentação como posição',
      /Antes:/.test(confere)&&/1[.]234,00/.test(confere)&&/1[.]050,80/.test(confere)&&/2[.]284,80/.test(prev)
      &&/3 linha/.test(prev)&&!/NÃO É POSIÇÃO/.test(prev),prev);
    await p.evaluate(()=>{window.__guardarVersao=guardarVersao;guardarVersao=()=>false;});
    await p.locator('#b3-aplicar').click();
    const naoAlterou=await p.evaluate(()=>D.invest.nacional.length===3&&D.invest.nacional[0].valor===900);
    ok('B3: falha de backup barra a gravação e mantém a carteira',naoAlterou&&await p.locator('#b3Modal.on').count()===1);
    await p.evaluate(()=>{guardarVersao=window.__guardarVersao;delete window.__guardarVersao;});
    await p.locator('#b3-aplicar').click();
    const csvB3={name:'b3-parcial.csv',mimeType:'text/csv',buffer:Buffer.from('Produto;Instituição;Valor Atualizado\nABCD11;Corretora Alfa;1.250,00\n')};
    await abrirArquivoB3(csvB3);
    await p.locator('#b3-dono').selectOption('preto');
    const parcial=await p.locator('#b3-sair-txt').innerText();
    await p.locator('#b3-aplicar').click();
    const salvo=await p.evaluate(()=>JSON.parse(localStorage.getItem(KEY)).invest.nacional.map(a=>[a.nome,a.valor]));
    ok('B3: CSV parcial ou repetido não duplica ativo, não mexe no cadastro manual e mantém ativo omitido e outro titular',
      /serão mantidas/.test(parcial)&&JSON.stringify(salvo)===JSON.stringify([['ABCD11',1250],['MANU11',600],['ZZZZ3',500],['CDB Fictício',1050.8]]),salvo);

    /* 14. conferir lançamentos: só lista */
    const conf=await p.evaluate(()=>{
      D.contas.mesSel='2026-11';
      const luz=billsForMonth('casa').find(b=>norm(b.nome)==='luz');if(luz)pagoSet(luz.id,false);
      D.contas.transacoes=[
        {_k:'1',date:'03/11/2026',mes:'nov/26',desc:'PIX ENVIADO MERCADO EXEMPLO',amount:-150,cat:'Mercado',pes:'ambos',nc:false,fonte:'conta'},
        {_k:'2',date:'03/11/2026',mes:'nov/26',desc:'PIX TRANSF MERCADO EXEMPLO',amount:-150,cat:'Mercado',pes:'ambos',nc:false,fonte:'conta'},
        {_k:'3',date:'04/11/2026',mes:'nov/26',desc:'PIX ENVIADO FULANO DE TAL',amount:-80,cat:'Outros',pes:'ambos',nc:false,fonte:'conta'},
        {_k:'4',date:'05/11/2026',mes:'nov/26',desc:'PIX ENVIADO KASSIANA EXEMPLO',amount:-300,cat:'Outros',pes:'ambos',nc:false,fonte:'conta'},
        {_k:'5',date:'10/11/2026',mes:'nov/26',desc:'COPEL DISTRIBUICAO',amount:-180,cat:'Moradia',pes:'ambos',nc:false,fonte:'conta'},
        {_k:'6',date:'',mes:'—',desc:'COMPRA SEM DATA',amount:-20,cat:'Compras',pes:'ambos',nc:false,fonte:'conta'}];
      const antes=JSON.stringify(D.contas.transacoes);
      irPara('c-categorias');onCatMes('Todos');toggleConferir();
      const txt=document.getElementById('conf-box').textContent;
      return {txt,igual:antes===JSON.stringify(D.contas.transacoes)};});
    ok('conferir: acha o repetido entre formatos, o sem categoria, o Pix entre vocês, a Luz paga no extrato e o sem data',
      /Pode estar repetido \(1\)/.test(conf.txt)&&/Sem categoria/.test(conf.txt)&&/FULANO/.test(conf.txt)&&/Dinheiro entre vocês contado na soma \(1\)/.test(conf.txt)&&/Paga no extrato, aberta no app/.test(conf.txt)&&/Luz/.test(conf.txt)&&/Sem data \(1\)/.test(conf.txt),conf.txt);
    ok('conferir não muda nenhum lançamento',conf.igual);
    /* 15. cotação automática, com os serviços de preço simulados */
    {
      const c2=await browser.newContext({viewport:{width:393,height:852},serviceWorkers:'block'});
      const chamadas=[];let binanceFora=false;
      await c2.route('**/*',route=>{
        const u=new URL(route.request().url());
        if(u.origin===origin)return route.continue();
        const json=b=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(b)});
        chamadas.push(u.hostname+u.pathname);
        if(u.hostname==='economia.awesomeapi.com.br')return json({USDBRL:{code:'USD',codein:'BRL',bid:'5.4321'}});
        if(u.hostname==='api.binance.com'){if(binanceFora)return route.abort();return json([{symbol:'BTCBRL',price:'500000.00'},{symbol:'SOLUSDT',price:'150.00'},{symbol:'USDTBRL',price:'5.45'},{symbol:'ETHBTC',price:'0.05'}]);}
        if(u.hostname==='data-api.binance.vision')return json([{symbol:'BTCBRL',price:'510000.00'}]);
        if(u.hostname==='brapi.dev')return u.pathname.endsWith('/PETR4')?json({results:[{symbol:'PETR4',regularMarketPrice:40}]}):route.fulfill({status:401,headers:{'Access-Control-Allow-Origin':'*'},body:'{}'});
        if(u.hostname==='finnhub.io')return json({c:u.searchParams.get('symbol')==='VOO'?600:0});
        return route.abort();
      });
      const q=await c2.newPage();const errs=[];q.on('pageerror',e=>errs.push(e.message));q.on('dialog',d=>d.dismiss());
      await q.goto(origin+'/app-familia/');await q.waitForTimeout(600);
      const r1=await q.evaluate(async()=>{
        D.invest.binance=[{nome:'Bitcoin',classe:'Cripto',valor:1,apl:null,qtd:0.01},{nome:'SOL',classe:'Cripto',valor:1,apl:null,qtd:2},
          {nome:'Nova cripto',classe:'Cripto',valor:77,apl:null}];
        D.invest.binanceInformado=null;
        D.invest.nacional=[{nome:'PETR4 - PETROBRAS',classe:'Outros',valor:1,tk:'PETR4',qtd:100},{nome:'XPTO3',classe:'Outros',valor:300,tk:'XPTO3',qtd:10},{nome:'Tesouro Selic 2029',classe:'Renda Fixa / Caixa',valor:21500}];
        D.invest.global=[{tk:'VOO',nome:'Vanguard',classe:'Ações (EUA)',qtd:2,pm:0,pa:1,apl:0}];
        D.invest.cotacao={};setCotChave('finnhub','chave-teste');
        await atualizarCotacoes(true);
        return {cambio:D.invest.cambio,bin:D.invest.binance.map(a=>[a.valor,a.preco||null]),nac:D.invest.nacional.map(a=>a.valor),voo:D.invest.global[0].pa,
          status:document.getElementById('cot-status').textContent,quando:Object.keys(D.invest.cotacao).sort().join()};});
      ok('cotação: dólar da AwesomeAPI entra no câmbio',r1.cambio===5.4321,r1);
      ok('cotação: Bitcoin pelo par em reais, SOL pelo par em dólar × dólar, sem quantidade fica como está',
        r1.bin[0][0]===5000&&r1.bin[1][0]===Math.round(2*150*5.45*100)/100&&r1.bin[2][0]===77&&r1.bin[2][1]===null,r1.bin);
      ok('cotação: ação com preço vira quantidade × preço; sem preço e renda fixa ficam como estavam',r1.nac.join()==='4000,300,21500',r1.nac);
      ok('cotação: ETF dos EUA pela Finnhub com a chave do celular',r1.voo===600,r1.voo);
      ok('cotação: a tela diz o que foi cotado e o que ficou sem preço',/dólar R\$\s?5,43/.test(r1.status)&&/criptos hoje/.test(r1.status)&&/sem preço para XPTO3/.test(r1.status)&&/1 cripto\(s\) sem quantidade/.test(r1.status),r1.status);
      const n1=chamadas.length;
      await q.evaluate(()=>atualizarCotacoes(false));
      ok('cotação: dentro de 1 hora (inclusive feita pelo outro celular) não busca de novo',chamadas.length===n1,chamadas.slice(n1));
      const r2=await q.evaluate(async()=>{const C=D.invest.cotacao;Object.keys(C).forEach(k=>C[k]=Date.now()-2*3600*1000);return true;});
      binanceFora=true;
      const r3=await q.evaluate(async()=>{await atualizarCotacoes(false);return {bin:D.invest.binance[0].valor,st:document.getElementById('cot-status').textContent};});
      ok('cotação: Binance fora do ar usa o endereço reserva',r3.bin===5100,r3);
      const r4=await q.evaluate(async()=>{
        Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});
        const antes=JSON.stringify(D.invest);await atualizarCotacoes(true);
        return {igual:antes===JSON.stringify(D.invest),st:document.getElementById('cot-status').textContent};});
      ok('cotação: sem internet não mexe em nada e avisa',r4.igual&&/Sem internet/.test(r4.st),r4);
      const r5=await q.evaluate(()=>{const raw=localStorage.getItem('familiajk_v1')||'';return {chaveNaBase:raw.includes('chave-teste'),naNuvem:JSON.stringify(syncData()).includes('chave-teste')};});
      ok('cotação: a chave fica só no celular (fora da base e da nuvem)',!r5.chaveNaBase&&!r5.naNuvem,r5);
      const r6=await q.evaluate(()=>{
        const pos=posicoesB3([{nome:'Acoes',rows:[['Produto','Instituição','Código de Negociação','Quantidade','Valor Atualizado'],['ITSA4 - ITAUSA','XP','ITSA4','50','500,00']]}]);
        return pos[0];});
      ok('B3: ação traz código e quantidade, para a cotação seguir sozinha',r6.tk==='ITSA4'&&r6.qtd===50,r6);
      ok('cotação sem erros de JavaScript',!errs.length,errs);
      await c2.close();
    }
    /* 16. atualizar a carteira por arquivo: quantidade, aplicado, dono e o que é do outro */
    const arq=await p.evaluate(()=>{
      D.invest.nacional=[{nome:'Fundo de ouro (exemplo)',classe:'Ouro',valor:3000,apl:null},{nome:'Fundo Antigo Vendido',classe:'Outros',valor:100,apl:null},
        {id:'b3:preta:x:y',nome:'ITSA4 - ITAUSA',classe:'Outros',valor:500,dono:'preta',fonte:'b3'}];
      D.invest.global=[{tk:'AAA',nome:'AAA',classe:'Setoriais',qtd:1,pm:0,pa:10,apl:0}];
      D.invest.binance=[{nome:'BTC',classe:'Cripto',valor:1,apl:null}];D.invest.binanceInformado=999;
      const txt=['[ Carteira nacional ]','Trend Ouro Exemplo FIF = 1.234,56 | Ouro | aplicado 1.500,00','Dinheiro em casa (reserva) = 2.000,00 | Renda Fixa / Caixa','Banco Exemplo Caixinha Alfa = 10,00','Banco Exemplo Caixinha Beta = 20,00',
        '[ Carteira global ]','AAA = 2,5 x 20,00 | Setoriais | aplicado 40,00','BBB = 1,25 x 8,00 | Ações (EUA)',
        '[ Saldo da conta global ]','12,34',
        '[ Carteira Binance ]','BTC (Bitcoin) = 400,00 | Cripto | qtd 0,001 | símbolo BTC','Moeda Exemplo XYZ = 5,00 | qtd 12.345,6789 | símbolo XYZ'].join('\n');
      const perguntas=[];const conf=window.confirm;window.confirm=m=>{perguntas.push(m);return true;};
      const ok1=aplicaBlocoRegras(txt);window.confirm=conf;
      return {ok1,perguntas,nac:D.invest.nacional.map(a=>[a.nome,a.valor,a.apl||null,a.dono||'']),glob:D.invest.global.map(g=>[g.tk,g.qtd,g.pa,g.apl]),
        bin:D.invest.binance.map(a=>[a.nome,a.valor,a.qtd||null,a.sym||'']),caixa:D.invest.caixaGlobalUSD,inf:D.invest.binanceInformado};});
    ok('arquivo da carteira: o exemplo ganha o nome e o valor de verdade, com o aplicado; a reserva em dinheiro entra',
      arq.ok1&&arq.nac.some(x=>x[0]==='Trend Ouro Exemplo FIF'&&x[1]===1234.56&&x[2]===1500)&&arq.nac.some(x=>/Dinheiro em casa/.test(x[0])&&x[1]===2000),arq.nac);
    ok('arquivo da carteira: duas caixinhas com o começo do nome igual ficam cada uma com o seu valor',arq.nac.some(x=>/Alfa/.test(x[0])&&x[1]===10)&&arq.nac.some(x=>/Beta/.test(x[0])&&x[1]===20),arq.nac);
    ok('arquivo da carteira: o que é dela (B3) fica e nem entra na pergunta; o vendido sem dono é perguntado',
      arq.nac.some(x=>/ITSA4/.test(x[0])&&x[3]==='preta')&&/Fundo Antigo Vendido/.test(arq.perguntas[1]||'')&&!/ITSA4/.test(arq.perguntas[1]||'')&&!arq.nac.some(x=>/Antigo/.test(x[0])),arq);
    ok('arquivo da carteira: Global com quantidade × preço e aplicado; saldo da conta global',
      arq.glob.some(g=>g[0]==='AAA'&&g[1]===2.5&&g[2]===20&&g[3]===40)&&arq.glob.some(g=>g[0]==='BBB'&&g[1]===1.25)&&arq.caixa===12.34,arq);
    ok('arquivo da carteira: cripto com quantidade e símbolo (a cotação segue sozinha) e o total informado à mão sai',
      arq.bin.some(b=>b[2]===0.001&&b[3]==='BTC'&&b[1]===400)&&arq.bin.some(b=>b[3]==='XYZ'&&Math.abs(b[2]-12345.6789)<1e-9)&&arq.inf===null,arq.bin);
    const col=await p.evaluate(()=>{
      const conf=window.confirm;window.confirm=()=>true;
      abrirCarteiraColada();const aberto=document.getElementById('cartColarModal').classList.contains('on');
      document.getElementById('cartColarTexto').value='[ Carteira nacional ]\nReserva Exemplo Colada = 3.210,00 | Renda Fixa / Caixa';
      aplicarCarteiraColada();window.confirm=conf;
      return {aberto,fechou:!document.getElementById('cartColarModal').classList.contains('on'),ok:D.invest.nacional.some(a=>a.nome==='Reserva Exemplo Colada'&&a.valor===3210)};});
    ok('carteira: colar o texto (sem arquivo) também atualiza',col.aberto&&col.fechou&&col.ok,col);
    const comp=await p.evaluate(()=>{
      D.invest.caixaGlobalUSD=10;D.invest.nacional=[{nome:'Fundo Antigo Qualquer',classe:'Outros',valor:100},{id:'b3:preta:x:z',nome:'ABCD3 - COMPANHIA FICTICIA',classe:'Outros',valor:300,dono:'preta',fonte:'b3'}];
      D.invest.global=[{tk:'ZZZ',nome:'ZZZ',classe:'Setoriais',qtd:1,pm:0,pa:50,apl:0}];D.invest.binance=[{nome:'ETH',classe:'Cripto',valor:70}];
      D.invest.aportes=[{id:'ap1',data:'01/11/2026',mes:'nov/26',conta:'X',pessoa:'João',ativo:'',valor:400,naCarteira:false}];
      const perg=[];const conf=window.confirm;window.confirm=m=>{perg.push(m);return true;};
      aplicaBlocoRegras('[ Carteira completa ]\n[ Carteira nacional ]\nReserva Unica Colada = 1.000,00 | Renda Fixa / Caixa');window.confirm=conf;
      return {nac:D.invest.nacional.map(a=>a.nome),glob:D.invest.global.length,bin:D.invest.binance.length,pend:aportesPendentes(),total:invTotal(),perg:perg.join(' || ')};});
    ok('carteira completa: sai tudo que não está no texto (inclusive o da B3 e as outras contas) e o aporte fora dos saldos deixa de somar',
      comp.nac.join()==='Reserva Unica Colada'&&/Fundo Antigo Qualquer/.test(comp.perg)&&/parados na conta global/.test(comp.perg)&&comp.glob===0&&comp.bin===0&&comp.pend===0&&Math.round(comp.total)===1000&&/ABCD3/.test(comp.perg)&&/fora dos saldos/.test(comp.perg),comp);
    /* 17. por pessoa: hoje, aplicado e o botão para os sem dono */
    const pes=await p.evaluate(()=>{
      D.invest.cambio=5;D.invest.caixaGlobalUSD=10;D.invest.binanceInformado=null;
      D.invest.nacional=[{nome:'Fundo A Ficticio',classe:'Outros',valor:1000,apl:800,dono:'preto'},{nome:'Caixinha B Ficticia',classe:'Renda Fixa / Caixa',valor:500,dono:'preta'},{nome:'Reserva C Ficticia',classe:'Renda Fixa / Caixa',valor:300}];
      D.invest.global=[{tk:'AAA',nome:'AAA',classe:'Setoriais',qtd:2,pm:0,pa:10,apl:30,dono:'preto'}];
      D.invest.binance=[{nome:'BTC',classe:'Cripto',valor:50,qtd:0.001,sym:'BTC'}];
      D.invest.aportes=[{id:'a1',data:'01/12/2026',mes:'dez/26',conta:'X',pessoa:'Conjunto',ativo:'',valor:100,naCarteira:false}];
      setMode('invest');irPara('i-painel');refreshInv();
      const r=invPorPessoa(),txt=document.getElementById('h-pessoas').textContent;
      const conf=window.confirm;window.confirm=()=>true;marcarSemDono('preto');window.confirm=conf;
      const depois=invPorPessoa();
      return {r,txt,total:invTotal(),depois,donoBin:D.invest.binance[0].dono};});
    ok('por pessoa: João = fundo + ETF + dólar parado + metade do aporte conjunto; aplicado pelo informado',
      Math.round(pes.r.preto.hoje)===1000+100+50+50&&Math.round(pes.r.preto.apl)===800+150+50+50&&Math.round(pes.r.preta.hoje)===550,pes.r);
    ok('por pessoa: a soma dos dois e dos sem dono é o total investido',Math.round(pes.r.preto.hoje+pes.r.preta.hoje+pes.r.sem.hoje)===Math.round(pes.total),[pes.r,pes.total]);
    ok('por pessoa: o painel mostra os dois, o aplicado e os sem dono',/Por pessoa/.test(pes.txt)&&/João/.test(pes.txt)&&/Kassiana/.test(pes.txt)&&/aplicado/.test(pes.txt)&&/sem dono/.test(pes.txt),pes.txt);
    ok('por pessoa: "são de João" marca os sem dono (Nacional e Binance) depois de perguntar',pes.depois.sem.n===0&&pes.donoBin==='preto'&&Math.round(pes.depois.preto.hoje)===1200+300+50,pes.depois);
    ok('sem erros de JavaScript',!errors.length,errors);
  }finally{await browser.close();server.close();}
  console.log('\n'+pass+' verificações de extratos e categorias · '+fail+' falha(s)');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);server.close();process.exit(1);});
