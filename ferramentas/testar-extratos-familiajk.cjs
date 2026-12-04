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
['APLICACAO CDB',-1000,'Outros','invest'],['RESGATE TESOURO DIRETO',1000,'Entradas','resgate'],['PIX RECEBIDO ALUNO EXEMPLO',300,'Entradas'],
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

    const mixed=await p.evaluate(()=>{
      const raw='<STMTRS><BANKID>001<ACCTID>1111<STMTTRN><DTPOSTED>20261129<TRNAMT>999<FITID>a<NAME>Crédito em conta</STMTTRN>'+
        '<STMTTRN><DTPOSTED>20261130<TRNAMT>500<FITID>b<NAME>RESGATE CDB</STMTTRN></STMTRS>'+
        '<CCSTMTRS><BANKID>001<ACCTID>2222<STMTTRN><DTPOSTED>20261130<TRNAMT>-123<FITID>c<NAME>SUPERMERCADO CONDOR</STMTTRN>'+
        '<STMTTRN><DTPOSTED>20261130<TRNAMT>23<FITID>d<NAME>ESTORNO SUPERMERCADO</STMTTRN></CCSTMTRS>';
      showExtratoPreview(parseOFX(raw),raw);
      const out=extratoTxns.map(x=>[x.amount,x.fonte,x.tipo,txIgnorado(x)]);
      document.getElementById('ex-fatura').checked=false;applyExtrato();
      const after=extratoTxns.map(x=>[x.amount,x.fonte,x.tipo,txIgnorado(x)]);
      closeExtrato();return {out,after};
    });
    const expected=[[999,'conta','normal',false],[500,'conta','resgate',true],[-123,'cartao','normal',false],[23,'cartao','estorno',true]];
    ok('OFX misto preserva sinal e origem por linha; estorno e resgate não entram em receita',
      JSON.stringify(mixed.out)===JSON.stringify(expected)&&JSON.stringify(mixed.out)===JSON.stringify(mixed.after),mixed);
    const aporte=await p.evaluate(()=>{
      D.contas.nomesInvest=['CORRETORA EXEMPLO'];D.contas.limiteAporte=2500;
      const csv='Data;Descrição;Valor\n30/11/2026;PIX APLICAÇÃO CORRETORA EXEMPLO;-3000,00\n30/11/2026;PIX CORRETORA EXEMPLO;-3500,00';
      showExtratoPreview(parseCSV(csv),csv);
      const before=extratoTxns.map(x=>[x.tipo,x.aporte]);
      exAporteEscolha(1,'cartao');const fatura=extratoTxns[1].tipo;
      exAporteEscolha(1,'invest');const confirmado=extratoTxns[1].aporte;
      D.contas.nomesInvest=[];closeExtrato();return {before,fatura,confirmado};
    });
    ok('Aporte explícito acima do corte é aporte; transferência sem descrição pede escolha',
      JSON.stringify(aporte.before)==='[["invest",true],["revisao",false]]'&&aporte.fatura==='cartao'&&aporte.confirmado,aporte);

    const conciliacao=await p.evaluate(()=>{
      const before=structuredClone(D.contas.transacoes);
      D.contas.transacoes=[
        {_k:'compra-teste',date:'01/11/2026',mes:'nov/26',amount:-100,cat:'Mercado',pes:'ambos',desc:'Mercado Exemplo',fonte:'cartao',bankScope:'teste-1'},
        {_k:'estorno-teste',date:'01/12/2026',mes:'dez/26',amount:30,cat:'Mercado',nc:true,desc:'Estorno Mercado',tipoMovimento:'estorno',bankScope:'teste-1'},
        {_k:'estorno-demais',date:'02/12/2026',mes:'dez/26',amount:80,cat:'Mercado',nc:true,desc:'Estorno Mercado',tipoMovimento:'estorno',bankScope:'teste-1'},
        {_k:'outra-conta',date:'02/12/2026',mes:'dez/26',amount:10,cat:'Mercado',nc:true,desc:'Estorno Mercado',tipoMovimento:'estorno',bankScope:'teste-2'}
      ];
      abrirVinculoEstorno(1);document.getElementById('estorno-compra').value='0';vincularEstorno();
      const all=D.contas.transacoes,liquido=txSoma(all),dividido=gastoPessoa(all,'preto');
      abrirVinculoEstorno(2);const excede=document.getElementById('estorno-compra').options.length===1;
      document.getElementById('estorno-dialog').close();
      abrirVinculoEstorno(3);const separado=document.getElementById('estorno-compra').options.length===1;
      document.getElementById('estorno-dialog').close();
      abrirVinculoEstorno(1);desvincularEstorno();
      const original=txSoma(all)[0].amount;
      const out={liquido:liquido[0].amount,entradas:liquido.filter(t=>t.amount>0).length,dividido,excede,separado,original,compra:all[0].amount};
      D.contas.transacoes=before;renderCategorias();return out;
    });
    ok('Estorno parcial abate no mês da compra, respeita divisão e não vira receita; excesso e outra conta bloqueados',
      conciliacao.liquido===-70&&conciliacao.dividido===35&&conciliacao.entradas===0&&conciliacao.excede&&conciliacao.separado&&conciliacao.original===-100&&conciliacao.compra===-100,conciliacao);
    const faturas=await p.evaluate(()=>{
      const saved={cards:D.contas.cartoes,pagos:D.contas.pagos,mes:D.contas.mesSel,lista:D.patrimonio.faturasPendentes,hist:D.patrimonio.hist};
      D.contas.cartoes=[{id:'cartao-teste',nome:'Cartão teste',valor:600,_inicio:'2026-11',_mudancas:{'2026-12':{valor:400}}}];
      D.contas.pagos={};D.contas.mesSel='2026-12';D.patrimonio.faturasPendentes=[];
      D.patrimonio.hist=[{mes:'nov/26',invest:1000,bens:1000,dividas:600,liquido:1400}];
      renderFaturasAnteriores();const antes=cartaoAberto();
      const setField=(k,val)=>document.getElementById(k).value=val;
      setField('pat-fatura-cartao','cartao-teste');setField('pat-fatura-mes','2026-11');setField('pat-fatura-valor','250');registrarFaturaAnterior();
      const adicionado=cartaoAberto();
      setField('pat-fatura-valor','200');registrarFaturaAnterior();const atualizado=cartaoAberto();
      const n=D.patrimonio.faturasPendentes.length;
      D.contas.mesSel='2026-11';const semDuplicar=cartaoAberto();D.contas.mesSel='2026-12';
      const confirmAntes=window.confirm;window.confirm=()=>true;try{encerrarFaturaAnterior(0);}finally{window.confirm=confirmAntes;}
      const encerrada=cartaoAberto(),hist=D.patrimonio.hist[0].liquido;
      D.contas.cartoes=saved.cards;D.contas.pagos=saved.pagos;D.contas.mesSel=saved.mes;D.patrimonio.faturasPendentes=saved.lista;D.patrimonio.hist=saved.hist;
      return {antes,adicionado,atualizado,n,semDuplicar,encerrada,hist};
    });
    ok('Fatura anterior confirmada entra no patrimônio uma vez, não altera foto antiga e sai ao encerrar',
      faturas.antes===400&&faturas.adicionado===650&&faturas.atualizado===600&&faturas.n===1&&faturas.semDuplicar===600&&faturas.encerrada===400&&faturas.hist===1400,faturas);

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
    const combinado=await p.evaluate(()=>{
      D.contas.transacoes=[];D.contas.catMemory={};D.contas.pesMemory={};
      const csv='Data;Estabelecimento;Portador;Valor;Parcela\n30/11/2026;SUPERMERCADO CONDOR;KASSIANA EXEMPLO;R$ 123,00;-';
      showExtratoPreview(parseCSV(csv),csv,'csv');
      const reconhecido=extratoTxns[0].pes;
      exSetLinha(0,'cat','Serviços');exSetLinha(0,'pes','preto');exSaveTx();
      const raw='<STMTRS><BANKID>001<ACCTID>1111<STMTTRN><DTPOSTED>20261130<TRNAMT>-123<FITID>c<NAME>SUPERMERCADO CONDOR</STMTTRN></STMTRS>'+
        '<CCSTMTRS><BANKID>001<ACCTID>2222<STMTTRN><DTPOSTED>20261130<TRNAMT>-123<FITID>c<NAME>SUPERMERCADO CONDOR</STMTTRN>'+
        '<STMTTRN><DTPOSTED>20261130<TRNAMT>-123<FITID>c2<NAME>SUPERMERCADO CONDOR</STMTTRN>'+
        '<STMTTRN><DTPOSTED>20261201<TRNAMT>23<FITID>d<NAME>ESTORNO SUPERMERCADO</STMTTRN></CCSTMTRS>';
      showExtratoPreview(parseOFX(raw),raw,'ofx');
      exAllowDuplicate(2,true);exSetLinha(3,'cat','Serviços');exSetLinha(3,'pes','preta');
      const prev=extratoTxns.map(x=>[x.tipo,x.fonte,x.duplicate,!!x.jaTem,x.amount]);
      exSaveTx();const salvos=D.contas.transacoes.map(t=>[t.formato,t.portador,t.pes,t.cat,t.tipoMovimento]);
      abrirVinculoEstorno(3);
      const alvo=Array.from(document.getElementById('estorno-compra').options).find(o=>o.value==='2');
      if(alvo){document.getElementById('estorno-compra').value=alvo.value;vincularEstorno();}
      const liquidos=txSoma(D.contas.transacoes).map(t=>[t.mes,t.amount]);
      return {reconhecido,prev,salvos,liquidos};
    });
    ok('Integração: portador e edição sobrevivem, OFX misto não confunde débito com compra de cartão, duplicata é revisável e estorno abate no mês original',
      combinado.reconhecido==='preta'&&combinado.prev[0][2]===''&&combinado.prev[1][2]==='possible'&&combinado.prev[1][3]&&
      !combinado.prev[2][3]&&combinado.prev[3][0]==='estorno'&&combinado.salvos[0].join()==='csv,preta,preto,Serviços,normal'&&
      combinado.salvos[3][0]==='ofx'&&combinado.salvos[3][2]==='preta'&&combinado.liquidos.length===3&&combinado.liquidos.some(r=>r[0]==='nov/26'&&r[1]===-100),combinado);
    const homonimos=await p.evaluate(()=>{
      D.contas.transacoes=[];D.contas.catMemory={};D.contas.pesMemory={};
      const csv='Data;Estabelecimento;Portador;Valor;Parcela\n30/11/2026;SUPERMERCADO CONDOR;KASSIANA EXEMPLO;R$ 123,00;-\n30/11/2026;SUPERMERCADO CONDOR;JOAO EXEMPLO;R$ 123,00;-';
      showExtratoPreview(parseCSV(csv),csv,'csv');
      const prev=extratoTxns.map(x=>x.jaTem);
      exSaveTx();return {prev,gravados:D.contas.transacoes.map(x=>x.portador)};
    });
    ok('Cartões de titulares diferentes: mesmo nome, dia e valor não escondem nenhuma compra',
      !homonimos.prev.some(Boolean)&&homonimos.gravados.join()==='preta,preto',homonimos);
    await p.evaluate(()=>{
      D.contas.transacoes=[];D.contas.nomesInvest=['CORRETORA EXEMPLO'];
      showExtratoPreview([
        {date:'01/12/2026',desc:'DESCRIÇÃO EXTENSA COM NOMEDEESTABELECIMENTOEXCEPCIONALMENTELONGO',amount:-999999999.99},
        {date:'02/12/2026',desc:'PIX CORRETORA EXEMPLO',amount:-3500}
      ],'Extrato da conta','csv');
    });
    for(const width of [320,375,390,430]){
      await p.setViewportSize({width,height:844});
      const layout=await p.evaluate(()=>{
        const table=document.getElementById('tbl-extrato'),clip=table.parentElement;
        const elems=[...table.querySelectorAll('.ex-sel select,.ex-transfer select,.ex-desc,td:last-child')];
        const cells=elems.filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&
          (b.left<-1||b.right>innerWidth+1||e.scrollWidth>e.clientWidth+2||
          (e.tagName==='SELECT'&&parseFloat(getComputedStyle(e).fontSize)<16));})
          .map(e=>[e.tagName,e.className,e.textContent.slice(0,55),e.clientWidth,e.scrollWidth]);
        return {cells,overflow:clip.scrollWidth>clip.clientWidth+2,controlCount:table.querySelectorAll('select').length};
      });
      ok('Prévia de importação a '+width+' px: rótulos, valor longo e campos sem corte',!layout.cells.length&&!layout.overflow&&layout.controlCount>=5,layout);
    }
    await p.evaluate(()=>closeExtrato());
    ok('sem erros de JavaScript',!errors.length,errors);
  }finally{await browser.close();server.close();}
  console.log('\n'+pass+' verificações de extratos e categorias · '+fail+' falha(s)');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);server.close();process.exit(1);});
