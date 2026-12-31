/* Regressão do reconhecimento direto no iOS instalado. DOM e serviço de voz
   simulados, nenhuma conta real, nenhuma requisição de rede. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),main=fs.readFileSync(path.join(root,'app-familia/index.html'),'utf8'),source=fs.readFileSync(path.join(root,'app-familia/assistente-voz.js'),'utf8');
function fn(s,n){const a=s.indexOf('function '+n+'(');assert(a>=0,n);const l=s.indexOf('\n',a),first=s.slice(a,l);return first.endsWith('}')?first:s.slice(a,s.indexOf('\n}',a)+2)}
let listens=0,requests=[],timerN=0,timers=new Map(),instances=[];
const elements=Object.fromEntries(['jk-voz-texto','jk-voz-status','jk-voz-falar','jk-voz-circulo','jk-voz-painel','jk-voz-botao'].map(k=>[k,{value:'',dataset:{},setAttribute(){}}]));
const w={navigator:{standalone:true,userAgent:'Mozilla iPhone'},matchMedia:()=>({matches:true})};
class FakeRec{constructor(){instances.push(this)}start(){listens++;this.onstart?.()}stop(){this.onend?.()}abort(){}}
w.webkitSpeechRecognition=FakeRec;
const ctx=vm.createContext({window:w,w,navigator:w.navigator,$:id=>elements[id],st:{aberto:true,rec:null,finishMic:null,epoca:1},status:t=>elements['jk-voz-status'].textContent=t,calar:()=>{},sinal:()=>{},enviar:()=>{requests.push(elements['jk-voz-texto'].value);elements['jk-voz-texto'].value=''},setTimeout:(f)=>{const id=++timerN;timers.set(id,f);return id},clearTimeout:id=>timers.delete(id)});
vm.runInContext([fn(main,'temVoz'),fn(main,'vozUsavel'),...['microfoneOk','clearMicTimers','ouvir','parar'].map(n=>fn(source,n))].join('\n'),ctx);
assert(vm.runInContext('vozUsavel()',ctx),'iOS instalado não deve ser bloqueado por UA');
const R=(t,f)=>Object.assign([{transcript:t}],{isFinal:f});
ctx.ouvir();assert.equal(listens,1);const first=instances.at(-1);
first.onresult({resultIndex:0,results:[R('gastei quarenta',false)]});
first.onresult({resultIndex:0,results:[R('gastei quarenta no mercado',true)]});
first.onresult({resultIndex:0,results:[R('gastei quarenta no mercado',true)]});
first.onend();assert.deepEqual(requests,['gastei quarenta no mercado']);assert.equal(ctx.st.rec,null);
ctx.ouvir();const denied=instances.at(-1),stale=denied.onend;denied.onerror({error:'not-allowed'});stale();assert.match(elements['jk-voz-status'].textContent,/permissão no Safari/);assert.equal(requests.length,1);
ctx.ouvir();const cancel=instances.at(-1);cancel.onresult({resultIndex:0,results:[R('quero consultar',false)]});const staleResult=cancel.onresult;ctx.parar();staleResult({resultIndex:0,results:[R('não enviar',true)]});assert.equal(requests.length,1);
ctx.ouvir();const finish=instances.at(-1);finish.onresult({resultIndex:0,results:[R('quanto falta pagar',true)]});ctx.ouvir();assert.deepEqual(requests,['gastei quarenta no mercado','quanto falta pagar']);
delete w.webkitSpeechRecognition;ctx.ouvir();assert.match(elements['jk-voz-status'].textContent,/não oferece reconhecimento direto/);
assert(!source.includes('Neste aparelho, toque no campo abaixo e use o microfone do teclado.'));
console.log('✅ iOS standalone, toque direto, evento duplicado, permissão negada, cancelamento, conclusão e fallback');
