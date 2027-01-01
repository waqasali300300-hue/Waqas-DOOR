// HK Wood Doors ERP — more from WhatsApp, with the owner's own WhatsApp (no cost)
//   1. WhatsApp → app: share a customer's message to HK Doors and it opens on
//      the Bolo page, every line in its box (order, payment, kharcha, karigar).
//   2. Share a photo (design / measurement) → choose the order it belongs to.
//   3. Morning reminders: a Home note with how many are due; "Agle ko bhejein".
//   4. Broadcast: Eid / new design / any message to chosen customers, one tap
//      each (WhatsApp opens with the text ready).
//   5. Thank-you the day after delivery (Home note, one tap).
//   6. Karigar group: today's work of every karigar as one picture.
//   7. Evening: the day's summary picture to the owner's own WhatsApp.
// Sharing in: the APK uses the send-intent plugin; the installed web app
// uses the manifest share target (text by link, photos through sw.js).
(function(){
  function num(v){return parseFloat(v)||0;}
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function today(){return iso(new Date());}
  function addDays(s,n){let d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return iso(d);}
  function digits(p){p=String(p||'').replace(/\D/g,'');if(p.startsWith('0'))p='92'+p.slice(1);return p;}
  function waOpen(phone,text){if(window.openWA)return openWA(phone,text);window.open(`https://wa.me/${digits(phone)}?text=${encodeURIComponent(text)}`,'_blank');}
  function doorsOf(o){return (o.doors||[]).reduce((s,d)=>s+(num(d.qty)||1),0);}
  function modal(id,title,html){
    let m=document.getElementById(id);
    if(!m){m=document.createElement('div');m.className='modal';m.id=id;
      m.innerHTML=`<div class="modal-box" style="max-width:520px;"><div class="modal-head"><span id="${id}T"></span> <button class="modal-close" onclick="closeModal('${id}')">✕</button></div><div class="modal-body" id="${id}B"></div></div>`;
      document.body.appendChild(m);}
    document.getElementById(id+'T').textContent=title;document.getElementById(id+'B').innerHTML=html;
    if(!m.classList.contains('open'))openModal(id);
  }
  const shop=()=>businessProfile.name||'HK Wood Doors';

  // ════════ 1 + 2. Something shared from WhatsApp ════════
  function shrink(src){
    return new Promise(res=>{let img=new Image();img.onload=()=>{let w=Math.min(900,img.width),h=Math.round(img.height*w/img.width),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);res(c.toDataURL('image/jpeg',0.72));};img.onerror=()=>res(null);img.src=src;});
  }
  window.hkReceiveShared=async function(data){
    data=data||{};
    let text=String([data.title,data.text].filter(x=>x&&String(x).trim()).join('\n')).trim();
    if(data.image){let small=await shrink(data.image);if(small)return choosePhotoOrder(small,text);}
    if(!text){showToast('⚠️ Kuch share nahi hua');return;}
    if(!window.hkSessionStart){showToast('📥 '+text.slice(0,60));return;}
    hkSessionStart();await wait(120);
    let ta=document.getElementById('hkSsKb');
    if(ta){ta.value=text.replace(/\r/g,'')+'\n';window.hkSessReadKb&&hkSessReadKb();}
    let f=document.getElementById('hkSsFlash');if(f)f.textContent='📥 WhatsApp se aaya — check kar ke Save';
  };
  function choosePhotoOrder(src,text){
    window._hkSharedPhoto=src;
    let open=orders.filter(o=>o.status!=='delivered').sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,20);
    modal('hkSharePhoto','📸 Tasveer kis order mein lagayein?',`
      <img src="${src}" style="width:100%;max-height:220px;object-fit:contain;border-radius:12px;background:var(--gray-50,#f4f6fa);">
      ${text?`<div class="hk-auto-help" style="margin-top:6px;">💬 ${esc(text.slice(0,200))}</div>`:''}
      <button class="btn btn-primary" style="width:100%;justify-content:center;margin:10px 0;" onclick="hkPhotoToOrder(null)">➕ Naya order is tasveer ke saath</button>
      ${open.map(o=>`<button class="hk-find-row" onclick="hkPhotoToOrder(${o.id})"><span>📋</span><b>${esc(o.orderNo)} · ${esc(getPartyName(o.partyId))}</b><small>${doorsOf(o)} darwaze</small></button>`).join('')}`);
  }
  window.hkPhotoToOrder=async function(id){
    let src=window._hkSharedPhoto;if(!src)return;
    closeModal('hkSharePhoto');
    if(id==null){
      openOrderModal();await wait(80);
      currentOrderPhoto=src;let a=document.getElementById('orderPhotoArea');if(a)a.innerHTML=renderOrderPhotoArea();
      showToast('📸 Tasveer lag gayi — party aur darwaze likhein (ya 🎤 bolein)');
    }else{
      let o=orders.find(x=>x.id===id);if(!o)return;
      o.designPhoto=src;o.updatedAt=new Date().toISOString();saveAll();renderAll();
      showToast(`📸 ${o.orderNo} mein tasveer lag gayi`);
    }
    window._hkSharedPhoto=null;
  };
  // Where shared things come from.
  async function fromApk(){
    let S=window.hkNative&&window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.SendIntent;if(!S)return;
    try{
      let r=await S.checkSendIntentReceived();if(!r||(!r.title&&!r.description&&!r.url))return;
      let data={title:r.title&&r.title!==r.description?r.title:'',text:r.description||''};
      let type=String(r.type||'');
      if(r.url&&/image/.test(type)){
        let F=Capacitor.Plugins.Filesystem;
        try{let f=await F.readFile({path:decodeURIComponent(r.url)});data.image=`data:${type};base64,${f.data}`;}catch(e){}
      }else if(r.url&&!data.text)data.text=decodeURIComponent(r.url);
      hkReceiveShared(data);
    }catch(e){}
  }
  async function fromWebShare(){
    let q=new URLSearchParams(location.search);
    if(!q.has('share'))return;
    let data={title:q.get('title')||'',text:[q.get('text'),q.get('url')].filter(Boolean).join(' ')};
    try{
      let c=await caches.open('hk-share-in'),r=await c.match('/hk-shared-image');
      if(r){let b=await r.blob();data.image=await new Promise(res=>{let fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(b);});await c.delete('/hk-shared-image');}
      let t=await c.match('/hk-shared-text');if(t){let j=await t.json();data.title=data.title||j.title||'';data.text=data.text||j.text||'';await c.delete('/hk-shared-text');}
    }catch(e){}
    history.replaceState(null,'',location.pathname);
    hkReceiveShared(data);
  }

  // ════════ 4. Broadcast ════════
  const TEMPLATES=[
    ['Eid Mubarak',`Assalam-o-Alaikum! {shop} ki taraf se aap aur aap ke ghar walon ko Eid Mubarak 🌙`],
    ['Naya design',`Assalam-o-Alaikum {naam}! {shop} mein naye darwazon ke design aa gaye hain. Dekhne ke liye tashreef layein ya jawab dein — tasveerein bhej denge.`],
    ['Shukriya',`Assalam-o-Alaikum {naam}! {shop} par bharosa karne ka shukriya. Koi bhi kaam ho to yaad farmaiye.`],
    ['Apna likhein','']
  ];
  let bc={list:[],i:0};
  window.openBroadcast=function(){
    let cutoff=addDays(today(),-180);
    let recent=new Set(orders.filter(o=>String(o.date)>=cutoff).map(o=>o.partyId));
    modal('hkBcModal','📢 Sab ko paigham',`
      <label class="form-label">Kis ko</label>
      <select class="form-select" id="hkBcWho">
        <option value="all">Sab gahak (phone wale) — ${parties.filter(p=>p.phone).length}</option>
        <option value="recent">Pichle 6 mahine ke gahak — ${parties.filter(p=>p.phone&&recent.has(p.id)).length}</option>
        <option value="due">Jin par baqaya hai — ${parties.filter(p=>p.phone&&getPartyBalance(p)>=1).length}</option>
      </select>
      <label class="form-label" style="margin-top:8px;">Paigham</label>
      <div class="hk-k3-chips" style="margin-bottom:6px;">${TEMPLATES.map(([l],k)=>`<button onclick="hkBcTpl(${k})">${l}</button>`).join('')}</div>
      <textarea class="form-input" id="hkBcText" rows="4" placeholder="{naam} likhein to har gahak ka naam khud aa jayega">${esc(TEMPLATES[0][1])}</textarea>
      <button class="btn btn-success" style="width:100%;justify-content:center;margin-top:8px;" onclick="hkBcStart()">▶️ Shuru karein</button>
      <p class="hk-auto-help">Har gahak ka WhatsApp paigham ke saath khulega — Send dabayein, wapas aa kar "Agla".</p>
      <div id="hkBcRun"></div>`);
  };
  window.hkBcTpl=k=>{document.getElementById('hkBcText').value=TEMPLATES[k][1];};
  window.hkBcStart=function(){
    let who=document.getElementById('hkBcWho').value,cutoff=addDays(today(),-180);
    let recent=new Set(orders.filter(o=>String(o.date)>=cutoff).map(o=>o.partyId));
    bc.list=parties.filter(p=>p.phone&&(who==='all'||(who==='recent'&&recent.has(p.id))||(who==='due'&&getPartyBalance(p)>=1)));
    bc.text=document.getElementById('hkBcText').value.trim();bc.i=0;
    if(!bc.text){showToast('⚠️ Paigham likhein');return;}
    if(!bc.list.length){showToast('⚠️ Koi gahak nahi mila');return;}
    hkBcNext();
  };
  window.hkBcNext=function(){
    let run=document.getElementById('hkBcRun');
    if(bc.i>=bc.list.length){if(run)run.innerHTML=`<div class="hk-k2-v hk-k2-zero">✅ ${bc.list.length} gahakon ko bhej diya</div>`;return;}
    let p=bc.list[bc.i++];
    waOpen(p.phone,bc.text.replace(/\{naam\}/g,p.name).replace(/\{shop\}/g,shop()));
    if(run)run.innerHTML=`<div class="hk-k2-v hk-k2-adv"><div>${bc.i} / ${bc.list.length} · ${esc(p.name)}</div></div>
      <button class="btn btn-primary" style="width:100%;justify-content:center;" onclick="hkBcNext()">${bc.i<bc.list.length?'Agla › '+esc(bc.list[bc.i].name):'✅ Khatam'}</button>`;
  };

  // ════════ 5. Thank you after delivery ════════
  function thanksDue(){
    let t=today(),from=addDays(t,-3);
    return orders.filter(o=>{
      if(o.status!=='delivered'||o.thanksAt)return false;
      let d=(o.statusAt&&o.statusAt.delivered)||(o.deliveredAt||'').slice(0,10);
      let p=getPartyById(o.partyId);return d&&d>=from&&d<t&&p&&p.phone;
    });
  }
  window.hkThanksDue=thanksDue;
  window.hkSendThanks=function(id){
    let o=orders.find(x=>x.id===id),p=o&&getPartyById(o.partyId);if(!o||!p)return;
    waOpen(p.phone,`Assalam-o-Alaikum ${p.name}! ${shop()} se darwaze lene ka shukriya 🙏\nAap ko kaam kaisa laga? Koi kami ho to zaroor batayein — aap ki raye hamare liye qeemti hai.`);
    o.thanksAt=new Date().toISOString();saveAll();if(window.renderHome)renderHome();
  };

  // ════════ 6. Today's work for the karigar group ════════
  window.hkKarigarDay=function(){
    let open=orders.filter(o=>!['ready','delivered'].includes(o.status||'pending'));
    let groups=karigars.map(k=>({k,os:open.filter(o=>String(o.karigarId)===String(k.id))})).filter(g=>g.os.length);
    let loose=open.filter(o=>!karigars.some(k=>String(k.id)===String(o.karigarId)));
    if(!groups.length&&!loose.length){showToast('✅ Koi kaam baqi nahi');return;}
    let block=(title,os)=>`<div style="margin-top:12px;"><div style="font-size:16px;font-weight:800;color:#1a3a6a;border-bottom:2px solid #c8963e;padding-bottom:4px;">${title}</div>
      ${os.map(o=>`<div style="display:flex;justify-content:space-between;gap:10px;font-size:13.5px;padding:7px 0;border-bottom:1px solid #eef1f6;"><span><b>${esc(o.orderNo)}</b> · ${(o.doors||[]).map(d=>esc(String(d.size||'').trim())+' ×'+(num(d.qty)||1)).join(', ')}</span><span style="white-space:nowrap;color:#64748b;">${o.deliveryDate?esc(o.deliveryDate.slice(5)):''}</span></div>`).join('')}</div>`;
    let html=`<div style="font-family:'Segoe UI',Inter,sans-serif;width:600px;background:#fff;color:#1a2a3a;">
      <div style="background:linear-gradient(135deg,#1c4482,#0f2347);color:#fff;padding:16px 22px;border-bottom:4px solid #c8963e;"><div style="font-size:20px;font-weight:800;">${esc(shop())}</div><div style="font-size:13px;opacity:.85;">👷 Aaj ka kaam — ${new Date().toLocaleDateString('en-PK',{weekday:'long',day:'numeric',month:'long'})}</div></div>
      <div style="padding:6px 22px 18px;">${groups.map(g=>block('👷 '+esc(g.k.name)+' — '+g.os.reduce((s,o)=>s+doorsOf(o),0)+' darwaze',g.os)).join('')}${loose.length?block('❓ Kaarigar nahi chuna',loose):''}</div></div>`;
    if(window.hkShareImage)hkShareImage(html,'Aaj-ka-kaam','',`Aaj ka kaam — ${shop()}`,600);
  };

  // ════════ 7. Evening summary to my own WhatsApp ════════
  window.hkDaySelf=function(){
    let t=today(),inD=d=>String(d||'').slice(0,10)===t;
    let got=0;orders.forEach(o=>(o.payments||[]).forEach(p=>{if(inD(p.date))got+=num(p.amount);}));parties.forEach(p=>(p.partyPayments||[]).forEach(x=>{if(inD(x.date))got+=num(x.amount);}));
    let out=bankTransactions.filter(x=>inD(x.date)&&x.type!=='deposit').reduce((s,x)=>s+num(x.amount),0);
    let newO=orders.filter(o=>inD(o.date)),sale=newO.reduce((s,o)=>s+num(o.orderTotal),0);
    let dlv=orders.filter(o=>o.status==='delivered'&&inD((o.statusAt&&o.statusAt.delivered)||o.deliveredAt)).length;
    let exp=expenses.filter(e=>inD(e.date)).reduce((s,e)=>s+num(e.amount),0);
    let html=window.hkBillCard?hkBillCard('🌙 Aaj ka hisaab — '+new Date().toLocaleDateString('en-PK',{day:'numeric',month:'short'}),
      [['Naye order',newO.length+' · '+fmtRs(sale),true],['Delivery',String(dlv)],['Paise aaye',fmtRs(got)],['Paise gaye',fmtRs(out)],['Kharcha',fmtRs(exp)]],['Aaj bacha',fmtRs(got-out)]):'';
    if(window.hkShareImage)hkShareImage(html,'Aaj-ka-hisaab-'+t,businessProfile.phone||'',`${shop()} — aaj ka hisaab`,600);
    try{localStorage.setItem('hk_day_self',t);}catch(e){}
    if(window.renderHome)renderHome();
  };

  // ════════ Home notes, menu, start-up ════════
  (window.hkAttentionSources=window.hkAttentionSources||[]).push(()=>{
    let out=[],staff=window.hkIsStaff&&hkIsStaff();
    thanksDue().slice(0,3).forEach(o=>out.push({icon:'⭐',tone:'info',text:`${getPartyName(o.partyId)} ko shukriya bhejein (${o.orderNo})`,go:`hkSendThanks(${o.id})`}));
    if(!staff){
      let h=new Date().getHours(),t=today();
      if(h<13){let n=parties.filter(p=>p.phone&&getPartyBalance(p)>=1&&p.lastReminder!==t).length;if(n)out.push({icon:'🔔',tone:'info',text:`${n} logon ko aaj yaad dahani — ek ek kar ke bhejein`,go:'openBulkReminders()'});}
      let sent='';try{sent=localStorage.getItem('hk_day_self')||'';}catch(e){}
      if(h>=18&&sent!==t)out.push({icon:'🌙',tone:'info',text:'Aaj ka hisaab apne WhatsApp par bhejein',go:'hkDaySelf()'});
    }
    return out;
  });
  document.addEventListener('hk:ready',()=>{
    const add=(id,icon,label,fn,after)=>{if(document.getElementById(id))return;let a=document.querySelector(after);if(a)a.insertAdjacentHTML('afterend',`<button class="drawer-item" id="${id}" onclick="${fn};closeDrawer();"><span class="t-icon">${icon}</span>${label}</button>`);};
    add('hkBcBtn','📢','Sab ko Paigham','openBroadcast()','.drawer-item[data-tab="tabKhata"]');
    add('hkKdBtn','👷','Kaarigar Group ko aaj ka kaam','hkKarigarDay()','.drawer-item[data-tab="tabLabour"]');
    add('hkSelfBtn','🌙','Aaj ka hisaab apne WhatsApp par','hkDaySelf()','.drawer-item[data-tab="tabReports"]');
    setTimeout(()=>{fromWebShare();fromApk();},600);
  });
  window.addEventListener('sendIntentReceived',()=>fromApk());
})();
