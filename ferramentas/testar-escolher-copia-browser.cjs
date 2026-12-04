/* Conflict flow through the actual UI, with synthetic records and an in-memory
   Firebase stand-in. No credentials, production requests or external writes. */
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
  const f=path.join(root,req.url.split('?')[0],req.url.split('?')[0].endsWith('/')?'index.html':'');
  if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}
  catch(e){res.writeHead(404).end();}
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  try{
    for(const [nome,motor] of Object.entries({chromium,webkit})){
      if(process.env.JV_MOTOR&&nome!==process.env.JV_MOTOR)continue;
      const browser=await motor.launch({headless:true,...(nome==='chromium'&&process.env.JV_CHROMIUM?{executablePath:process.env.JV_CHROMIUM}:{} )});
      try{
        const c=await browser.newContext({viewport:{width:320,height:750},timezoneId:'America/Sao_Paulo',acceptDownloads:true,serviceWorkers:'block'});
        await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==base)return r.abort();
          if(u.pathname.includes('/lib/firebase-'))return r.fulfill({body:'',contentType:'text/javascript'});return r.continue();});
        await c.addInitScript(()=>sessionStorage.setItem('jv-bk-adiar','1'));
        const p=await c.newPage(),erros=[];let aceite=true;
        p.on('pageerror',e=>erros.push(e.message));
        p.on('dialog',d=>d.type()==='confirm'&&aceite?d.accept():d.dismiss());
        await p.goto(base+'/app-gestao/',{waitUntil:'load'});
        await p.waitForFunction(()=>typeof CARREGADO!=='undefined'&&CARREGADO,null,{timeout:40000});
        await p.addStyleTag({content:'#ov-entrar,#ov-semnuvem,#splash-gestao,#barra-versao,#barra-endereco,#toast{display:none!important}'});
        const reset=(caso='ok')=>p.evaluate(caso=>{
          clearTimeout(saveTimer);clearTimeout(pubTimer);
          MODO=caso==='prof'?'prof':'dono';KEY='teste-copia';RAIZ='teste-copia';
          window._espacoAberto=true;window._espacoTrocou=false;
          const copia=v=>JSON.parse(JSON.stringify(v));
          const banco=(nome,n)=>({
            alunos:[{id:'a-'+n,nome,codigo:'cod-'+n,creditos:n,mensalidade:n*100,status:'pago'}],
            agenda:{fixos:[],eventos:[{id:'ev-'+n,tipo:'aula',alunoId:'a-'+n,data:'2026-12-08',hora:'15:00'}],excecoes:[]},
            presencas:[{k:'p-'+n,alunoId:'a-'+n,data:'2026-12-08',hora:'15:00'}],
            movs:[{ts:n,alunoId:'a-'+n,campo:'creditos',delta:n}],
            lancamentos:[{id:'l-'+n,valor:n*100,data:'2026-12-08'}],savedAt:n
          });
          DB=banco('Pessoa do aparelho',1);
          if(caso==='duplicado')DB.movs.push(copia(DB.movs[0]));
          const remoto=planoDeEnvio(banco('Pessoa da nuvem',2),{base:{outraParte:'manter'},copiaExata:true}).no;
          const snap=v=>({exists:()=>v!=null,val:()=>copia(v)});
          window.__testeCopia={remoto,n:0,projecoes:0,copiaLida:false};
          const st=window.__testeCopia;
          const originalIdbGet=window.__idbGetOriginal||(window.__idbGetOriginal=idbGet);
          const originalIdbSet=window.__idbSetOriginal||(window.__idbSetOriginal=idbSet);
          idbGet=async k=>{const v=await originalIdbGet(k);if(k===chaveCopiaConflito(KEY))st.copiaLida=!!v;return v;};
          idbSet=caso==='backup'?async()=>{throw Error('sem espaço');}:originalIdbSet;
          window.fbDB={ref:()=>({
            get:async()=>snap(st.remoto),
            on:(ev,cb)=>cb(snap(st.remoto)),off:()=>{},
            transaction:async cb=>{
              if(caso==='corrida')st.remoto={...st.remoto,carimbos:{savedAt:17}};
              if(caso==='local-mudou')DB.alunos[0].creditos=9;
              if(caso==='negado')throw Error('permission_denied');
              const v=cb(copia(st.remoto));
              if(v===undefined)return {committed:false,snapshot:snap(st.remoto)};
              if(!st.copiaLida)throw Error('escrita sem backup anterior');
              st.n++;st.remoto=v;return {committed:true,snapshot:snap(v)};
            }
          })};
          subirBlobDeReserva=()=>{};doPublish=()=>{st.projecoes++;};publicarMapaQuadra=()=>{};publicarAgendaProf=()=>{};
          renderAll=()=>{};
          _carregandoNuvemConferida=false;_enviandoAparelhoConferido=false;_salvamentoEmCurso=null;
          _conflitoNuvem={no:copia(remoto),banco:bancoDasPartes(remoto)};
          if(caso==='nuvem-mudou')st.remoto={...remoto,carimbos:{savedAt:18}};
          if(caso==='desconectado')window.fbDB=null;
          cloudPending=true;_abriuSemConferir=true;CARREGADO=true;abrirConflitoNuvem();
        },caso);
        const enviar=p.getByRole('button',{name:'Usar aparelho e substituir a nuvem'});
        const carregar=p.getByRole('button',{name:'Usar nuvem e substituir neste aparelho'});
        const modal=p.locator('#ov-conflito-nuvem');
        const fim=()=>p.waitForFunction(()=>!_enviandoAparelhoConferido&&!_carregandoNuvemConferida);
        const estado=()=>p.evaluate(()=>({n:__testeCopia.n,remoto:bancoDasPartes(__testeCopia.remoto),local:DB,
          conflito:!!_conflitoNuvem,projecoes:__testeCopia.projecoes,extra:__testeCopia.remoto.outraParte}));
        await reset();
        assert.equal(await enviar.isVisible(),true);assert.equal(await carregar.isVisible(),true);
        for(const origem of ['aparelho','nuvem']){
          const evento=p.waitForEvent('download');await p.getByRole('button',{name:'Baixar cópia '+(origem==='nuvem'?'da':'do')+' '+origem}).click();
          const download=await evento;
          assert.match(download.suggestedFilename(),new RegExp('conferencia-'+origem+'-'));
          assert.match(fs.readFileSync(await download.path(),'utf8'),new RegExp('Pessoa d[ao] '+origem));
        }
        assert.equal((await estado()).n,0);
        await enviar.click();await fim();assert.equal(await modal.isVisible(),false);
        let r=await estado();
        assert.deepEqual(r.remoto,r.local);assert.equal(r.n,1);assert.equal(r.projecoes,1);assert.equal(r.extra,'manter');
        const backups=await p.evaluate(async()=>JSON.parse(await idbGet(chaveCopiaConflito(KEY))));
        assert.equal(JSON.parse(backups.aparelho).alunos[0].nome,'Pessoa do aparelho');
        assert.equal(JSON.parse(backups.nuvem).alunos[0].nome,'Pessoa da nuvem');

        for(const caso of ['backup','duplicado','nuvem-mudou','corrida','local-mudou','negado','cancelar']){
          await reset(caso);aceite=caso!=='cancelar';await enviar.click();await fim();
          r=await estado();assert.equal(r.n,0,caso);assert.equal(r.projecoes,0,caso);assert.equal(r.conflito,true,caso);
          assert.equal(r.remoto.alunos[0].nome,'Pessoa da nuvem',caso);
          assert.equal(r.local.alunos[0].creditos,caso==='local-mudou'?9:1,caso);
        }
        aceite=true;
        for(const caso of ['prof','desconectado']){await reset(caso);assert.equal(await enviar.isVisible(),false,caso);}
        await reset();await carregar.click();await fim();
        r=await estado();assert.equal(r.n,0);assert.equal(r.local.alunos[0].nome,'Pessoa da nuvem');assert.equal(r.conflito,false);
        assert.deepEqual(erros,[]);
        console.log('✅ '+nome+': duas direções, dois backups, 320 px, cancelamento, corridas e falhas sem gravação');
      }finally{await browser.close();}
    }
  }finally{await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
