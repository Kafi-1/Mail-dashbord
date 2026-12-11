(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const KEY = {domains:'kafi_mail_domains_v3', drafts:'kafi_mail_drafts_v3', sent:'kafi_mail_sent_v3', endpoint:'kafi_mail_endpoint_v3'};
  const defaultDomains = [{domain:'kafi.dev.bd', addresses:['reply@kafi.dev.bd','send@kafi.dev.bd'], verified:false}];
  const state = {
    view:'inbox',
    domains: read(KEY.domains, defaultDomains),
    drafts: read(KEY.drafts, []),
    sent: read(KEY.sent, []),
    endpoint: localStorage.getItem(KEY.endpoint) || '',
    search:'',
    toastTimer:null
  };
  function read(key, fallback){try{const v=JSON.parse(localStorage.getItem(key));return v ?? structuredClone(fallback)}catch{return structuredClone(fallback)}}
  function persist(){localStorage.setItem(KEY.domains,JSON.stringify(state.domains));localStorage.setItem(KEY.drafts,JSON.stringify(state.drafts));localStorage.setItem(KEY.sent,JSON.stringify(state.sent));window.dispatchEvent(new CustomEvent('kafi:workspace-change'))}
  function esc(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function senders(){return state.domains.flatMap(d=>d.addresses)}
  function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.remove('show'),2800)}
  function setView(view){
    state.view=view;$$('.nav-item[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
    $('#messagePanel').classList.toggle('hidden',!['inbox','sent','drafts','scheduled'].includes(view));
    $('#domainsPanel').classList.toggle('hidden',view!=='domains');$('#sendersPanel').classList.toggle('hidden',view!=='senders');$('#settingsPanel').classList.toggle('hidden',view!=='settings');
    const titles={inbox:['Good day, Kafi.','A clear view of your outbound email activity.','Recent activity','Your outbound messages will appear here.'],sent:['Sent messages','A record of emails sent from this workspace.','Sent','Messages sent from your configured identities.'],drafts:['Your drafts','Pick up where you left off.','Drafts','Unfinished messages saved in this browser.'],scheduled:['Scheduled messages','Messages queued for a future send.','Scheduled','No scheduled messages yet.'],domains:['Your domains','Manage the domains used by your sender identities.'],senders:['Sender addresses','Manage the From addresses available to your workspace.'],settings:['Workspace settings','Configure the secure delivery connection.']};
    const t=titles[view]||titles.inbox;$('#pageTitle').textContent=t[0];$('#pageSubtitle').textContent=t[1];
    if(t[2]){$('#listTitle').textContent=t[2];$('#listSubtitle').textContent=t[3]}
    $('#overviewStats').classList.toggle('hidden',!['inbox','sent'].includes(view));
    $('#sidebar').classList.remove('open');
    render();
  }
  function render(){renderStats();if(['inbox','sent','drafts','scheduled'].includes(state.view))renderMessages();if(state.view==='domains')renderDomains();if(state.view==='senders')renderSenders()}
  function renderStats(){
    $('#statSent').textContent=state.sent.length;$('#statSenders').textContent=senders().length;$('#statDomains').textContent=state.domains.length;
    $('#overviewCount').textContent=state.sent.length;$('#draftCount').textContent=state.drafts.length;
    $('#connectionLabel').textContent=state.endpoint?'Endpoint saved':'Not connected';$('#connectionHint').textContent=state.endpoint?'Connection has not been tested':'Add your Worker API endpoint in Settings';$('#connectionDot').style.background=state.endpoint?'#83a77a':'#c3a66e';
  }
  function renderMessages(){
    const list=$('#messageList');let items=state.view==='drafts'?state.drafts:state.view==='scheduled'?[]:state.sent;
    if(state.view==='inbox')items=state.sent;
    items=items.filter(m=>(m.to+' '+m.from+' '+m.subject).toLowerCase().includes(state.search.toLowerCase()));
    if(!items.length){const label=state.view==='drafts'?'No drafts saved':state.view==='scheduled'?'Nothing scheduled':'Your workspace is ready';const desc=state.view==='drafts'?'Save a message as a draft and it will be available here.':state.view==='scheduled'?'Scheduled delivery will appear here when enabled.':'When you send an email, its activity will show up here.';list.innerHTML='<div class="empty-state"><div class="empty-illustration">✉</div><h3>'+label+'</h3><p>'+desc+'</p><button class="button button-soft" id="emptyCompose">Compose a message</button></div>';$('#emptyCompose').addEventListener('click',openCompose);return}
    list.innerHTML=items.slice().reverse().map((m,i)=>'<article class="message-row" data-id="'+esc(m.id)+'"><div class="recipient-cell"><span class="recipient-avatar">'+esc((m.to||'D').charAt(0).toUpperCase())+'</span><div class="recipient-meta"><strong>'+esc(m.to||'Unspecified recipient')+'</strong><small>'+esc(m.from||'')+'</small></div></div><div class="subject-cell">'+esc(m.subject||'(No subject)')+'</div><div class="date-cell">'+esc(m.date||'')+'</div><span class="status-pill '+(m.status==='Failed'?'failed':state.view==='drafts'?'draft':'')+'">'+esc(m.status||(state.view==='drafts'?'Draft':'Sent'))+'</span></article>').join('');
    $$('.message-row',list).forEach(row=>row.addEventListener('click',()=>showDetail(items.find(m=>m.id===row.dataset.id))));
  }
  function renderDomains(){
    $('#domainList').innerHTML=state.domains.length?state.domains.map((d,i)=>'<article class="domain-card"><div class="domain-card-head"><span class="domain-symbol">◇</span><span class="domain-status">● '+(d.verified?'Verified':'Verification pending')+'</span></div><h3>'+esc(d.domain)+'</h3><div class="domain-addresses">'+d.addresses.map(a=>'<div>'+esc(a)+'</div>').join('')+'</div><div class="domain-actions"><button class="mini-button" data-add-address="'+i+'">＋ Add address</button><button class="mini-button" data-remove-domain="'+i+'">Remove</button></div></article>').join(''):'<div class="empty-state"><h3>No domains yet</h3><p>Add a domain to organize sender addresses.</p></div>';
    $$('[data-add-address]').forEach(b=>b.addEventListener('click',()=>addAddress(Number(b.dataset.addAddress))));$$('[data-remove-domain]').forEach(b=>b.addEventListener('click',()=>removeDomain(Number(b.dataset.removeDomain))));
  }
  function renderSenders(){
    $('#senderList').innerHTML=senders().map(a=>'<div class="sender-row"><span class="recipient-avatar">＠</span><div><div class="sender-address">'+esc(a)+'</div><div class="sender-domain">Available as a From identity · provider verification not checked</div></div><span class="sender-tag">Local record</span></div>').join('')||'<div class="empty-state"><h3>No sender addresses</h3><p>Add a domain first.</p></div>';
  }
  function addDomain(){
    const raw=prompt('Domain name (example.com)');if(!raw)return;const domain=raw.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/\/$/,'');
    if(!/^(?=.{3,253}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(domain)){toast('Please enter a valid domain');return}
    if(state.domains.some(d=>d.domain===domain)){toast('This domain is already listed');return}
    state.domains.push({domain,addresses:['reply@'+domain,'send@'+domain],verified:false});persist();renderDomains();renderStats();toast('Domain added to this browser');
  }
  function addAddress(index){const d=state.domains[index];if(!d)return;let name=prompt('Email name (example: support)');if(!name)return;name=name.trim().toLowerCase().replace(/^@/,'').replace(/@.*$/,'');if(!/^[a-z0-9._+-]+$/.test(name)){toast('Invalid sender name');return}const address=name+'@'+d.domain;if(d.addresses.includes(address)){toast('Address already exists');return}d.addresses.push(address);persist();renderDomains();renderStats();toast('Sender address added locally')}
  function removeDomain(index){const d=state.domains[index];if(!d||!confirm('Remove '+d.domain+' and its local sender records?'))return;state.domains.splice(index,1);persist();renderDomains();renderStats();toast('Domain removed')}
  function openCompose(draft=null){
    const choices=senders();if(!choices.length){toast('Add a domain and sender address first');setView('domains');return}
    $('#fromAddress').innerHTML=choices.map(a=>'<option value="'+esc(a)+'">'+esc(a)+'</option>').join('');
    $('#composeForm').dataset.draftId=draft?.id||'';$('#composeTitle').textContent=draft?'Edit draft':'New message';
    $('#fromAddress').value=draft?.from||choices[0];$('#toAddress').value=draft?.to||'';$('#mailSubject').value=draft?.subject||'';$('#mailBody').value=draft?.body||'';$('#sendFeedback').textContent='';
    const modal=$('#composeModal');modal.style.display='flex';requestAnimationFrame(()=>modal.classList.add('open'));modal.setAttribute('aria-hidden','false');setTimeout(()=>$('#toAddress').focus(),100);
  }
  function closeCompose(){const modal=$('#composeModal');modal.classList.remove('open');modal.setAttribute('aria-hidden','true');setTimeout(()=>{if(!modal.classList.contains('open'))modal.style.display='none'},220)}
  function formMessage(){return {id:$('#composeForm').dataset.draftId||crypto.randomUUID?.()||String(Date.now()),from:$('#fromAddress').value,to:$('#toAddress').value.trim(),subject:$('#mailSubject').value.trim(),body:$('#mailBody').value,date:new Date().toLocaleString(),status:'Sent'}}
  function saveDraft(){
    const m=formMessage();m.status='Draft';const index=state.drafts.findIndex(d=>d.id===$('#composeForm').dataset.draftId);if(index>=0)state.drafts[index]=m;else state.drafts.push(m);persist();closeCompose();renderStats();toast('Draft saved in this browser');
  }
  async function submitMessage(event){
    event.preventDefault();const m=formMessage();if(!state.endpoint){$('#sendFeedback').textContent='Configure your Worker endpoint in Settings first.';toast('Sending endpoint is not configured');return}
    const button=$('.send-button');button.disabled=true;button.textContent='Sending…';$('#sendFeedback').textContent='';
    try{
      const response=await fetch(state.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({from:m.from,to:m.to,subject:m.subject,body:m.body})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||result.success===false)throw new Error(result.message||result.error||'The delivery service rejected the request');
      state.sent.push(m);state.drafts=state.drafts.filter(d=>d.id!==m.id);persist();closeCompose();setView('sent');toast('Email accepted by the delivery service');
    }catch(error){$('#sendFeedback').textContent=error.message||'Could not send. Check the endpoint and try again.';toast('Email was not sent')}
    finally{button.disabled=false;button.innerHTML='Send message <span>↗</span>'}
  }
  async function testEndpoint(){
    if(!state.endpoint){toast('Save a Worker endpoint first');return}
    $('#endpointFeedback').textContent='Checking endpoint…';
    try{const r=await fetch(state.endpoint.replace(/\/api\/send\/?$/,'/'));if(!r.ok)throw new Error('HTTP '+r.status);$('#endpointFeedback').textContent='Endpoint responded. This does not verify sender authentication.';toast('Endpoint is reachable')}
    catch(e){$('#endpointFeedback').textContent='Could not reach endpoint: '+e.message;toast('Connection test failed')}
  }
  function showDetail(m){if(!m)return;$('#detailContent').innerHTML='<div class="detail-meta">From: '+esc(m.from)+'<br>To: '+esc(m.to)+'<br>Date: '+esc(m.date)+'</div><h3>'+esc(m.subject)+'</h3><p>'+esc(m.body)+'</p>';const modal=$('#detailModal');modal.style.display='flex';requestAnimationFrame(()=>modal.classList.add('open'))}
  function closeDetail(){const modal=$('#detailModal');modal.classList.remove('open');setTimeout(()=>modal.style.display='none',220)}
  function saveEndpoint(){state.endpoint=$('#apiEndpoint').value.trim();localStorage.setItem(KEY.endpoint,state.endpoint);window.dispatchEvent(new CustomEvent('kafi:workspace-change'));$('#endpointFeedback').textContent=state.endpoint?'Endpoint saved to your account. Connection has not been tested.':'No endpoint configured.';renderStats();toast('Endpoint setting saved')}
  function clearData(){if(!confirm('Clear local domains, drafts, sent history and endpoint settings from this browser?'))return;Object.values(KEY).forEach(k=>localStorage.removeItem(k));state.domains=structuredClone(defaultDomains);state.drafts=[];state.sent=[];state.endpoint='';$('#apiEndpoint').value='';$('#endpointFeedback').textContent='No endpoint configured.';persist();render();toast('Local workspace data cleared')}
  window.addEventListener('kafi:workspace-loaded',()=>{state.domains=read(KEY.domains,defaultDomains);state.drafts=read(KEY.drafts,[]);state.sent=read(KEY.sent,[]);state.endpoint=localStorage.getItem(KEY.endpoint)||'';$('#apiEndpoint').value=state.endpoint;render();});
  function init(){
    $('#apiEndpoint').value=state.endpoint;$('#endpointFeedback').textContent=state.endpoint?'Endpoint saved in this browser.':'No endpoint configured.';
    $$('.nav-item[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
    ['#composeButton','#newMessageTop'].forEach(s=>$(s).addEventListener('click',()=>openCompose()));
    $('#addDomainButton').addEventListener('click',addDomain);$('#addSenderButton').addEventListener('click',()=>{if(!state.domains.length){toast('Add a domain first');return}addAddress(0)});
    $$('[data-close-compose]').forEach(b=>b.addEventListener('click',closeCompose));$$('[data-close-detail]').forEach(b=>b.addEventListener('click',closeDetail));
    $('#composeModal').addEventListener('click',e=>{if(e.target===$('#composeModal'))closeCompose()});$('#detailModal').addEventListener('click',e=>{if(e.target===$('#detailModal'))closeDetail()});
    $('#composeForm').addEventListener('submit',submitMessage);$('#saveDraft').addEventListener('click',saveDraft);$('#saveEndpoint').addEventListener('click',saveEndpoint);$('#testEndpoint').addEventListener('click',testEndpoint);$('#clearLocalData').addEventListener('click',clearData);
    $('#globalSearch').addEventListener('input',e=>{state.search=e.target.value;if(!['inbox','sent','drafts','scheduled'].includes(state.view))setView('sent');else renderMessages()});
    $('#refreshButton').addEventListener('click',()=>{render();toast('Workspace refreshed')});$('#menuToggle').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
    $('#themeButton').addEventListener('click',()=>toast('The light workspace theme is active'));$('#helpButton').addEventListener('click',()=>toast('Need help? Check the README setup guide.'));
    $('#filterButton').addEventListener('click',()=>toast('Showing all activity'));$('#globalSearch').addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();e.target.focus()}});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeCompose();closeDetail()}});
    setView('inbox');
  }
  document.addEventListener('DOMContentLoaded',init);
})();