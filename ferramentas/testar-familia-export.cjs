const assert=require('node:assert/strict'),R=require('../app-familia/fiscal-report');
const c={transacoes:[{_k:'a',date:'10/01/2027',amount:1000,cat:'Entradas',desc:'Receita'},{_k:'b',date:'11/01/2027',amount:-100,cat:'Mercado',desc:'=HYPERLINK("url")'},{_k:'b',date:'11/01/2027',amount:-100,cat:'Mercado',desc:'=HYPERLINK("url")'},{_k:'c',date:'11/01/2027',amount:-200,cat:'Cartão de crédito'},{date:'12/02/2027',amount:-50,cat:'Combustível'},{date:'13/02/2027',amount:-80,cat:'Empresa'},{date:'31/02/2027',amount:-25},{date:'12/02/2027',amount:40,cat:'Entradas',nc:true}],recebidos:[{_k:'a',data:'10/01/2027',valor:1000,desc:'Receita'},{data:'10/01/2027',valor:1000,desc:'Receita'},{data:'20/02/2027',valor:100,desc:'Recebimento manual'}],casa:[{id:'h',nome:'Luz',valor:80,_inicio:'2027-01'}],joao:[{id:'j',casaId:'h',valor:80,_inicio:'2027-01'}],empresa:[{id:'e',nome:'Aluguel empresa',valor:200,_inicio:'2027-02'}],pagos:{'2027-01':{h:true}}};
c.anual={'2027':[{previsto:80,pago:80,recebido:1000}], '2026':[{recebido:3000}]};
const before=JSON.stringify(c),r=R.build(c,{today:'2027-02',mode:'range',start:'2027-01',end:'2027-02'});
assert.deepEqual(r.summary,[
['2027-01',1000,100,900,200,0,0,80,0,0,0,0],
['2027-02',0,50,-50,40,0,80,0,80,0,200,100],
['TOTAL DO PERÍODO',1000,150,850,240,0,80,80,80,0,200,100]
]);
assert.equal(r.rows.length,6);assert.equal(r.fixed.length,3);assert.equal(r.review.length,5);
assert(R.csv(r).includes("'=HYPERLINK"));assert(R.html(r).includes('&quot;url&quot;'));assert(!R.html(r).includes('<script>'));
assert.equal(R.dateOf('07/01'),'');assert.equal(R.dateOf('31/02/2027'),'');
assert.equal(JSON.stringify(c),before);
assert.deepEqual(R.build(c,{today:'2027-02',mode:'month',start:'2027-02'}).months,['2027-02']);
assert.equal(R.build(c,{today:'2027-02',mode:'all'}).months[0],'2026-01');
assert.equal(r.annual.length,1);assert.equal(r.annual[0][3],1000);assert.equal(r.summary[2][1],1000);
assert.throws(()=>R.build(c,{today:'2027-02',mode:'range',start:'2027-03',end:'2027-01'}));
console.log('Fiscal report unit: passed');
// Ano completo, mês e histórico: mesmas fontes, centavos e somas por categoria.
const fixture={...c,transacoes:[...c.transacoes,
 {date:'2026-12-31',amount:-21.35,cat:'Mercado'},
 {date:'2027-02-15',amount:-37.21,cat:'Mercado'},
 {date:'2027-12-31',amount:-50.01,cat:'Mercado'},
 {date:'2028-01-01',amount:-800,cat:'Mercado'},
 {date:'2027-02-12',amount:-30,cat:'Alimentação'},
 {date:'2027-02-12',amount:-10,cat:'Alimentação',nc:true}
]};
const raw=JSON.stringify(fixture);
const y=R.build(fixture,{today:'2027-02',mode:'year',year:'2027'}),m=R.build(fixture,{today:'2027-02',mode:'month',start:'2027-02'}),all=R.build(fixture,{today:'2027-02',mode:'all'});
assert.equal(y.months.length,12);assert.equal(y.months[0],'2027-01');assert.equal(y.months.at(-1),'2027-12');
const category=(report,cat,scope='Família')=>report.categoryTotals.find(a=>a[1]===scope&&a[2]===cat);
assert.equal(category(y,'Mercado')[4],187.22);assert.equal(category(m,'Mercado')[4],37.21);
assert.equal(category(y,'Alimentação')[4],30);assert.equal(category(y,'Alimentação','Fora da soma')[4],10);
assert.equal(category(y,'Empresa','Empresa')[4],80);
assert.equal(all.yearCategories.find(a=>a[0]==='2026'&&a[2]==='Mercado')[4],21.35);
assert.equal(all.yearCategories.find(a=>a[0]==='2028'&&a[2]==='Mercado')[4],800);
for(const r of [y,m,all]){
 const total=r.summary.at(-1);
 const sum=(group,col)=>r.categoryTotals.filter(a=>a[1]===group).reduce((n,a)=>n+Math.round(a[col]*100),0);
 assert.equal(sum('Família',3),Math.round(total[1]*100));assert.equal(sum('Família',4),Math.round(total[2]*100));
 assert.equal(sum('Empresa',3),Math.round(total[5]*100));assert.equal(sum('Empresa',4),Math.round(total[6]*100));
 assert.equal(sum('Fora da soma',3)+sum('Fora da soma',4),Math.round(total[4]*100));
 assert.equal(r.fixedTotals.reduce((n,a)=>n+Math.round(a[3]*100),0),Math.round((total[7]+total[9])*100));
 const g=R.table(r)[0][2].at(-1);assert.equal(g[0],'TOTAL GERAL CLASSIFICADO');
 assert.equal(Math.round(g[1]*100),sum('Família',3)+sum('Empresa',3));
 assert.equal(Math.round(g[2]*100),sum('Família',4)+sum('Empresa',4));
 assert(R.csv(r).includes('Totais por categoria'));assert(R.html(r).includes('Totais por categoria'));
}
assert.equal(JSON.stringify(fixture),raw);
assert.throws(()=>R.build(c,{today:'2027-02',mode:'year',year:'2027-01'}));
console.log('Category totals: month, full year, multiyear, company, exclusions and fixed accounts reconciled');

const owners={transacoes:[{date:'2026-01-15',amount:-150,cat:'Mercado',pes:'ambos'},{date:'2026-02-01',amount:-51.35,cat:'Moradia',pes:'ambos'},{date:'2026-02-02',amount:-50,cat:'Mercado',pes:'preto'},{date:'2026-02-03',amount:-70,cat:'Mercado',pes:'preta'},{date:'2026-02-04',amount:-10,cat:'Mercado'},{date:'2026-02-05',amount:-100,cat:'Empresa',pes:'preta'},{date:'2026-02-06',amount:-999,cat:'Cartão de crédito',pes:'ambos'}]};
const grouped=R.build(owners,{today:'2026-12',mode:'year',year:'2026'});
assert.deepEqual(R.table(grouped)[0][2].map(a=>[a[0],a[2]]),[['Casa / compartilhados',201.35],['Pessoal — João',50],['Pessoal — Kassiana',70],['Sem titular identificado',10],['Subtotal família',331.35],['Empresa',100],['TOTAL GERAL CLASSIFICADO',431.35]]);
assert.equal(grouped.responsibilityMonths.find(a=>a[0]==='2026-02'&&a[1]==='Pessoal — João')[4],50);
assert.equal(grouped.responsibilityTotals.filter(a=>a[1]==='Fora da soma')[0][4],999);
console.log('Casa, pessoais, empresa e exclusões separados; total sem duplicação.');

const expenses={transacoes:[{_k:'1',date:'2026-01-04',amount:-1500,cat:'Moradia',desc:'Aluguel'},{_k:'2',date:'2026-01-04',amount:-100,cat:'Moradia',desc:'Sanepar'},{_k:'3',date:'2026-02-04',amount:-150,cat:'Moradia',desc:'Copel'},{_k:'3',date:'2026-02-04',amount:-150,cat:'Moradia',desc:'Copel'},{_k:'4',date:'2026-02-04',amount:-150,cat:'Moradia',desc:'Copel'}]};
const er=R.build(expenses,{today:'2026-12',mode:'year',year:'2026'});assert.equal(er.summary.at(-1)[2],1900);assert.equal(er.categoryTotals.find(a=>a[2]==='Moradia · Aluguel')[4],1500);assert.equal(er.categoryTotals.find(a=>a[2]==='Moradia · Água e esgoto')[4],100);assert.equal(er.categoryTotals.find(a=>a[2]==='Moradia · Luz e energia')[4],300);assert(er.review.some(a=>a[4].startsWith('Duplicata por identificador')));assert(er.review.some(a=>a[4].startsWith('Possível duplicata')));const sections=R.table(er).map(a=>a[0]);assert(sections.indexOf('Lançamentos')<sections.indexOf('Totais por categoria'));assert.equal(R.build(expenses,{today:'2026-12',mode:'month',start:'2026-01'}).summary.at(-1)[2],1600);console.log('Moradia detalhada, duplicatas verificadas, lançamentos antes dos resumos.');

const orphans=R.build({transacoes:[{date:'2026-01-03',cat:'Mercado',amount:-100}],cartoes:[{id:'card',nome:'Cartão teste',_inicio:'2026-01',valor:100}],pagos:{'2026-01':{card:true,unknown:true}}},{today:'2026-02',mode:'month',start:'2026-01'});assert.equal(orphans.cards.length,1);assert.equal(orphans.cardTotals[0][3],100);assert.equal(orphans.summary.at(-1)[2],100);assert(orphans.review.some(a=>String(a[2]).includes('sem cadastro atual')));console.log('Cartões à parte e marcações órfãs sinalizadas.');
const XLSX=require('../app-familia/vendor/xlsx.full.min.js');
for(const rr of [r,y,m,all,grouped,er,orphans]){
 const book=XLSX.utils.book_new();
 for(const [title,heads,rows] of R.table(rr)){assert(title.length<=31);XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([heads,...rows]),title);}
 assert(XLSX.write(book,{type:'buffer',bookType:'xlsx'}).length>100);
}
console.log('Nomes e geração Excel válidos em todos os modos.');

const sparse=R.build({transacoes:[{date:'2026-09-01',cat:'Moradia',amount:-70}]},{today:'2026-12',mode:'year',year:'2026'});assert.equal(sparse.summary.length,2);assert.equal(sparse.summary[0][0],'2026-09');assert.equal(sparse.omittedMonths.length,11);assert(R.csv(sparse).includes('Meses sem registros'));assert(R.html(sparse).includes('2026-01'));console.log('Relatório não cria meses sem registros.');
