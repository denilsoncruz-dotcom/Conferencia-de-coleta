async function api(acao,dados={}){
 const chave=localStorage.getItem('chave_coleta')||prompt('Senha de acesso');
 const r=await fetch(API_URL,{method:'POST',body:JSON.stringify({acao,chave,...dados})});
 const j=await r.json();
 if(j.erro){if(j.erro==='Senha incorreta')localStorage.removeItem('chave_coleta');throw Error(j.erro);}
 localStorage.setItem('chave_coleta',chave);return j;
}
const falha=e=>alert('Não foi possível falar com a planilha: '+e.message);
const painel=document.createElement('section');painel.className='card';
let coletaId=null;

async function carregar(){
 const corpo=painel.querySelector('tbody');
 try{
  let {coletas}=await api('listar');
  if(PAGINA==='conferente')coletas=coletas.filter(c=>c.status!=='Finalizada');
  corpo.innerHTML=coletas.reverse().map(c=>{
   const fim=c.status==='Finalizada';
   const botao=PAGINA==='conferente'?`<button class="primary" data-abrir="${c.id}">Conferir</button>`:fim?`<button data-csv="${c.id}">Baixar CSV</button>`:'';
   return `<tr><td>${escapeHtml(c.enviada)}</td><td><b>${escapeHtml(c.fornecedor)}</b></td><td>${c.qtdPedidos} pedidos · ${c.qtdVolumes} vol.</td><td><span class="status ${fim?'ok':''}" style="${fim?'':'background:#ffedd5;color:#c2410c'}">${fim?'Coleta finalizada':'Em processo'}</span>${fim?`<div class="muted">${escapeHtml(c.conferente)} · ${escapeHtml(c.finalizada)}${c.divergencias>0?' · '+c.divergencias+' com divergência':''}</div>`:''}</td><td>${botao}</td></tr>`;
  }).join('')||'<tr><td colspan="5" class="muted">Nenhuma coleta.</td></tr>';
 }catch(e){corpo.innerHTML=`<tr><td colspan="5">Erro ao carregar: ${escapeHtml(e.message)}</td></tr>`;}
}
painel.innerHTML=`<h2>${PAGINA==='assistente'?'Histórico de coletas':'Coletas para conferir'}</h2><button id="atualizar">Atualizar</button><div class="table-wrap"><table><thead><tr><th>Enviada em</th><th>Fornecedor</th><th>Tamanho</th><th>Status</th><th></th></tr></thead><tbody></tbody></table></div>`;
document.querySelector('.app').appendChild(painel);
$('atualizar').onclick=carregar;

painel.onclick=async e=>{
 const {abrir,csv}=e.target.dataset;
 try{
  if(csv)baixarCsv((await api('relatorio',{id:csv})).relatorio);
  if(abrir){
   const c=await api('abrir',{id:abrir});
   coletaId=abrir;painel.classList.add('hidden');start(new Map(c.pedidos));
   $('supplierName').dataset.padrao=c.fornecedor;
  }
 }catch(err){falha(err);}
};

if(PAGINA==='assistente'){
 const nome=document.createElement('input');nome.placeholder='Fornecedor desta coleta';nome.style.cssText='width:100%;margin-top:8px';
 $('gridTotal').after(nome);
 $('sendBtn').onclick=async()=>{
  let pedidos;try{pedidos=[...getSetup()];}catch(e){alert(e.message);return;}
  if(!nome.value.trim()){alert('Informe o fornecedor.');return;}
  $('sendBtn').disabled=true;
  try{
   await api('criar',{fornecedor:nome.value.trim(),pedidos});
   resetGrid();nome.value='';$('sendMsg').textContent='Coleta enviada para conferência.';carregar();
  }catch(e){falha(e);}
  $('sendBtn').disabled=false;
 };
 setInterval(carregar,30000);
}else{
 document.title='Conferente · Volumes';
 ['setup','cancelBtn','newBtn'].forEach(id=>$(id).classList.add('hidden'));
 const voltar=document.createElement('button');voltar.textContent='Voltar à lista de coletas';
 voltar.onclick=()=>{if(confirm('Voltar? Leituras não registradas serão perdidas.'))location.reload();};
 $('newBtn').after(voltar);
 $('registerCollectionBtn').addEventListener('click',()=>{if(!$('supplierName').value)$('supplierName').value=$('supplierName').dataset.padrao||'';});
 $('saveCollectionBtn').onclick=async()=>{
  saveCollection();
  if(!$('collectionModal').classList.contains('hidden'))return;
  try{
   await api('finalizar',{id:coletaId,conferente:collectionData.collector,divergencias:Number($('rBad').textContent),relatorio:buildCsv()});
   alert('Coleta finalizada e enviada ao assistente.');
  }catch(e){falha(e);alert('Clique em "Registrar coleta" para tentar de novo.');}
 };
 window.onbeforeunload=()=>coletaId&&!finished?true:undefined;
}
carregar();
