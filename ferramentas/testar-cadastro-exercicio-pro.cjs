/* JV Pro: cadastro real no navegador, com exercício fictício, sem serviços externos. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return;}
  try { res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(fs.readFileSync(file)); }
  catch { res.writeHead(404).end(); }
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch(process.env.JV_BROWSER?{executablePath:process.env.JV_BROWSER}:{});
  try {
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
    await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    const p=await ctx.newPage();
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'/app-exercicios/');
    const oficiais=await p.evaluate(()=>JSON.stringify(EX));
    await p.getByRole('button',{name:'Novo exercício'}).click();
    const ed=p.locator('#fundoEditor');
    await ed.locator('#edSalvar').click();
    assert.match(await ed.getByRole('alert').innerText(),/o nome/);
    const nome='Forehand cruzado com recuperação';
    await ed.getByLabel('Nome do exercício').fill(nome);
    await ed.locator('[data-marca="nivel"]').first().click();
    await ed.getByLabel('Objetivo',{exact:true}).fill('Aumentar a profundidade e recuperar a posição entre golpes.');
    await ed.getByLabel('Montagem',{exact:true}).fill('Marque uma zona funda com dois cones.');
    await ed.getByLabel('Como aplicar').fill('Envie uma bola cruzada.\nVolte à referência antes da próxima.');
    await ed.getByLabel('Direcionamentos para o professor').fill('Observe o primeiro passo da recuperação.');
    await ed.getByLabel('Aplicação em jogo').fill('Recuperar espaço depois de abrir o ângulo no rally.');
    await ed.getByLabel('Erro mais comum').fill('Admirar a bola e atrasar a volta.');
    await ed.getByLabel('Funcionou se').fill('6 de 10 bolas na zona.');
    await ed.locator('summary').filter({hasText:'O desenho'}).click();
    await ed.getByLabel('Cena',{exact:true}).selectOption('cones');
    await ed.getByLabel('O que está no desenho').fill('Cones no fundo; recuperar ao centro.');
    await p.evaluate(()=>{window.oldSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='jvex:meus')throw Error('sem espaço'); return window.oldSet.call(this,k,v);};});
    await ed.locator('#edSalvar').click();
    assert.match(await ed.getByRole('alert').innerText(),/Não foi possível salvar/);
    assert.equal(await ed.getByLabel('Nome do exercício').inputValue(),nome);
    await p.evaluate(()=>{Storage.prototype.setItem=window.oldSet;delete window.oldSet;});
    await ed.locator('#edSalvar').click();
    const ficha=p.locator('#fundoFicha');
    assert.equal(await ficha.locator('#fichaNome').textContent(),nome);
    const txt=await ficha.innerText();
    for(const trecho of ['Observe o primeiro passo','Recuperar espaço','6 de 10 bolas','Volte à referência'])assert.ok(txt.includes(trecho),trecho);
    const dado=await p.evaluate(()=>JSON.parse(localStorage.getItem('jvex:meus'))[0]);
    assert.equal(dado.fig.base,'fundo');
    assert.equal(await p.evaluate(()=>JSON.stringify(EX)),oficiais);
    await ficha.getByRole('button',{name:/pôr no plano/}).click();
    assert.equal(await p.evaluate(()=>PLANO.itens[0].id),dado.id);
    await p.reload();
    await p.locator('#btnMeusExercicios').click();
    await p.locator('#fundoMeus').getByRole('button',{name:'Editar '+nome}).click();
    await ed.getByLabel('Nome do exercício').fill(nome+' II');
    await ed.locator('#edSalvar').click();
    assert.equal(await ficha.locator('#fichaNome').textContent(),nome+' II');
    assert.equal(await p.evaluate(()=>JSON.stringify(MEUS[0].fig)),JSON.stringify(dado.fig));
    await p.goto(base+'/site-pro/amostra-banco.html');
    assert.equal(await p.getByRole('button',{name:'Novo exercício'}).count(),0);
    assert.equal(await p.getByText(nome).count(),0);
    assert.deepEqual(errors,[]);
    console.log('✅ Cadastro móvel, validação, falha de gravação, ficha, plano, edição, persistência e amostra intacta.');
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
