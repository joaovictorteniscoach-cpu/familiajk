const assert=require('node:assert/strict'),R=require('../app-familia/fiscal-report');
const c={transacoes:[{_k:'a',date:'10/01/2027',amount:1000,cat:'Entradas',desc:'Receita'},{_k:'b',date:'11/01/2027',amount:-100,cat:'Mercado',desc:'=HYPERLINK("url")'},{_k:'b',date:'11/01/2027',amount:-100,cat:'Mercado',desc:'=HYPERLINK("url")'},{_k:'c',date:'11/01/2027',amount:-200,cat:'Cartão de crédito'},{date:'12/02/2027',amount:-50,cat:'Combustível'},{date:'13/02/2027',amount:-80,cat:'Empresa'},{date:'31/02/2027',amount:-25},{date:'12/02/2027',amount:40,cat:'Entradas',nc:true}],recebidos:[{_k:'a',data:'10/01/2027',valor:1000,desc:'Receita'},{data:'10/01/2027',valor:1000,desc:'Receita'},{data:'20/02/2027',valor:100,desc:'Recebimento manual'}],casa:[{id:'h',nome:'Luz',valor:80,_inicio:'2027-01'}],joao:[{id:'j',casaId:'h',valor:80,_inicio:'2027-01'}],empresa:[{id:'e',nome:'Aluguel empresa',valor:200,_inicio:'2027-02'}],pagos:{'2027-01':{h:true}}};
c.anual={'2027':[{previsto:80,pago:80,recebido:1000}], '2026':[{recebido:3000}]};
const before=JSON.stringify(c),r=R.build(c,{today:'2027-02',mode:'range',start:'2027-01',end:'2027-02'});
assert.deepEqual(r.summary,[
['2027-01',1000,100,900,200,0,0,80,0,0,0,0],
['2027-02',0,50,-50,40,0,80,0,80,0,200,100],
['TOTAL DO PERÍODO',1000,150,850,240,0,80,80,80,0,200,100]
]);
assert.equal(r.rows.length,6);assert.equal(r.fixed.length,3);assert.equal(r.review.length,3);
assert(R.csv(r).includes("'=HYPERLINK"));assert(R.html(r).includes('&quot;url&quot;'));assert(!R.html(r).includes('<script>'));
assert.equal(R.dateOf('07/01'),'');assert.equal(R.dateOf('31/02/2027'),'');
assert.equal(JSON.stringify(c),before);
assert.deepEqual(R.build(c,{today:'2027-02',mode:'month',start:'2027-02'}).months,['2027-02']);
assert.equal(R.build(c,{today:'2027-02',mode:'all'}).months[0],'2026-01');
assert.equal(r.annual.length,1);assert.equal(r.annual[0][3],1000);assert.equal(r.summary[2][1],1000);
assert.throws(()=>R.build(c,{today:'2027-02',mode:'range',start:'2027-03',end:'2027-01'}));
console.log('Fiscal report unit: passed');
