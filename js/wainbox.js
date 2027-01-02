// HK Wood Doors ERP — WhatsApp orders land in the app by themselves
// With the owner's permission (phone settings → notification access), the APK
// reads incoming WhatsApp notifications. Only messages about orders or money
// are kept — door sizes, darwaze, payment, "liye", kharcha… — everything else
// is dropped at once, and nothing leaves the phone.
// Kept messages go to "📥 WhatsApp Orders" with who sent it (matched to a
// party by name or phone) and what it means; Home shows how many came. One tap
// puts a message on the Bolo page, every line in its box, to check and save.
// Also: "📋 Paste" on the Bolo page for a message copied from WhatsApp.
(function(){
  const KEY='hk_wa_inbox';
  function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return [];}}
  function store(l){try{localStorage.setItem(KEY,JSON.stringify(l.slice(-150)));}catch(e){}}
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  function plugin(){return window.hkNative&&window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.HkNotif;}
  function norm(t){return window.hkNormSpeech?hkNormSpeech(t):String(t||'');}

  // Who sent it: "Aziz", "+92 300 1112223", or in a group "Group: Aziz".
  function split(title,text){
    let who=String(title||'').trim(),msg=String(text||'').trim();
    let g=who.match(/^(.*?)(?:\s*\(\d+ messages?\))?:\s*(.+)$/);if(g)who=g[2]||who;
    let m=msg.match(/^([^:\n]{2,40}):\s+([\s\S]+)$/);
    if(m&&!/\d/.test(m[1])){who=m[1].trim();msg=m[2].trim();}
    return {who,msg};
  }
  function partyOf(who){
    let d=String(who).replace(/\D/g,'');
    if(d.length>=7){let tail=d.slice(-9);let p=parties.find(x=>String(x.phone||'').replace(/\D/g,'').slice(-9)===tail);if(p)return p;}
    if(window.hkSkel){let sk=hkSkel(who);let p=parties.find(x=>sk&&hkSkel(x.name)===sk);if(p)return p;}
    return window.hkFindByName?hkFindByName(parties,who):null;
  }
  // Is it about an order or money?
  function meaning(msg){
    let t=norm(msg),low=t.toLowerCase();
    let doors=window.hkDoorsFrom?hkDoorsFrom(low):[];
    if(doors.length)return {kind:'order',doors};
    if(window.hkIsDiary&&hkIsDiary(t))return {kind:'diary'};
    let v=window.hkUnderstand?hkUnderstand(t):{kind:'search'};
    if(['payment','expense','lagwayi','supplierPay','giveParty','karigarPay','newOrder','price'].includes(v.kind))return {kind:v.kind};
    if(/\b(order|darwaz|door|jori|advance|delivery|payment|bhej diye|transfer|jama|kitna baqi|baqaya|rate|qeemat)\b|آرڈر|دروازے|ادائیگی|پیمنٹ|قیمت/.test(low))return {kind:'maybe'};
    return null;
  }
  window.hkWaMeaning=meaning;
  function take(items){
    let l=load(),added=0;
    (items||[]).forEach(x=>{
      let {who,msg}=split(x.title,x.text),m=meaning(msg);
      if(!m)return;   // not about orders or money: not kept
      if(l.some(y=>y.who===who&&y.msg===msg))return;
      let p=partyOf(who);
      l.push({id:Date.now()+Math.random(),who,msg,time:x.time||Date.now(),kind:m.kind,partyId:p?p.id:null,done:false});added++;
    });
    if(added){store(l);if(window.renderHome)renderHome();}
    return added;
  }
  window.hkWaTake=take;
  async function pull(){
    let P=plugin();if(!P)return;
    try{let r=await P.takeAll();take((r&&r.items)||[]);}catch(e){}
  }

  // ── Inbox ──
  const KIND={order:'📋 Order',diary:'📒 Roznamcha',payment:'💵 Payment',expense:'🧾 Kharcha',lagwayi:'🔁 Lagwayi',supplierPay:'📤 Supplier',giveParty:'💸 Diye',karigarPay:'👷 Mazdoori',newOrder:'📋 Naya order',price:'💲 Qeemat',maybe:'💬 Shayad kaam ka'};
  window.openWaInbox=async function(){
    await pull();
    let l=load().filter(x=>!x.done).sort((a,b)=>b.time-a.time);
    let P=plugin(),on=false,has=!!P;
    if(P){try{let st=await P.isEnabled();on=st.enabled;has=st.available!==false;}catch(e){}}
    let m=document.getElementById('hkWaBox');
    if(!m){m=document.createElement('div');m.className='modal';m.id='hkWaBox';
      m.innerHTML=`<div class="modal-box" style="max-width:520px;"><div class="modal-head"><span>📥 WhatsApp Orders</span> <button class="modal-close" onclick="closeModal('hkWaBox')">✕</button></div><div class="modal-body" id="hkWaBoxB"></div></div>`;
      document.body.appendChild(m);}
    let setup=P&&!has?`<div class="hk-wa-setup"><b>📲 Is ke liye "WhatsApp wali" app chahiye</b>
          <p>Ye wahi app hai, bas WhatsApp ke order khud parhne ki sahulat ke saath — data aur hisaab sab wahi rahega. Kuch phone (Play Protect) notification parhne wali app ko rok dete hain; agar wo install na ho to yahi app chalti rahegi — tab WhatsApp mein message Copy karein → 🎤 Bolo → 📋 Paste.</p>
          <button class="btn btn-primary" style="width:100%;justify-content:center;" onclick="hkOpenWaApk()">⬇️ WhatsApp wali app</button></div>`
      :P?(on?`<div class="hk-wa-on">✅ WhatsApp se order khud aa rahe hain</div>`
        :`<div class="hk-wa-setup"><b>🔔 Order khud aane ke liye ek dafa ijazat dein</b>
          <p>Neeche button dabayein → <b>HK Doors</b> ko ON karein → wapas aa jayein. App sirf order aur paise wale messages rakhti hai, baqi foran chhor deti hai, aur sab isi phone par rehta hai.</p>
          <button class="btn btn-primary" style="width:100%;justify-content:center;" onclick="hkWaAllow()">🔔 Ijazat dein</button></div>`)
      :`<div class="hk-wa-setup"><b>📱 Ye sahulat phone wali app (APK) mein hai</b><p>Yahan: WhatsApp mein message <b>Copy</b> karein → 🎤 Bolo page → <b>📋 Paste</b>.</p></div>`;
    document.getElementById('hkWaBoxB').innerHTML=setup+(l.length?l.map(x=>{
      let p=x.partyId?getPartyById(x.partyId):null;
      return `<div class="hk-wa-msg"><div class="hk-wa-top"><b>${esc(p?p.name:x.who)}</b>${p?'':' <small class="hk-dz-new">nayi party?</small>'}<span>${new Date(x.time).toLocaleString('en-PK',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</span></div>
        <div class="hk-wa-text">${esc(x.msg)}</div>
        <div class="hk-wa-kind">${KIND[x.kind]||''}${window.hkCmdDescribe&&x.kind!=='maybe'?' · '+esc(hkCmdDescribe(norm(withName(x)))):''}</div>
        <div class="hk-k2-btns"><button class="btn btn-success btn-sm" onclick="hkWaUse(${x.id})">✅ Daalein</button><button class="btn btn-outline btn-sm" onclick="hkWaDrop(${x.id})">✕ Nahi</button></div></div>`;}).join('')
      :'<div class="hk-auto-help" style="margin-top:10px;">Abhi koi naya order nahi aaya</div>');
    if(!m.classList.contains('open'))openModal('hkWaBox');
  };
  // A customer's own message rarely says his name: add it so the order gets the right party.
  function withName(x){
    let p=x.partyId?getPartyById(x.partyId):null,t=x.msg;
    if(!p)return t;
    let named=window.hkFindByName&&hkFindByName(parties,norm(t));
    if(named&&named.id===p.id)return t;
    return x.kind==='order'?`${p.name} ka order ${t}`:x.kind==='payment'?`payment ${p.name} ${t}`:t;
  }
  window.hkWaUse=async function(id){
    let l=load(),x=l.find(y=>y.id===id);if(!x)return;
    x.done=true;store(l);closeModal('hkWaBox');
    if(window.hkSessionStart){
      hkSessionStart();await wait(120);
      let ta=document.getElementById('hkSsKb');
      if(ta){ta.value=withName(x).replace(/\r/g,'')+'\n';window.hkSessReadKb&&hkSessReadKb();}
      let f=document.getElementById('hkSsFlash');if(f)f.textContent='📥 WhatsApp se: '+(x.who||'');
    }
    if(window.renderHome)renderHome();
  };
  window.hkWaDrop=function(id){let l=load(),x=l.find(y=>y.id===id);if(x){x.done=true;store(l);}openWaInbox();if(window.renderHome)renderHome();};
  window.hkOpenWaApk=function(){
    let u='https://github.com/waqasali300300-hue/Waqas-DOOR/releases/download/apk-latest/HK-Doors-WhatsApp.apk';
    if(window.hkOpenOutside)return hkOpenOutside(u);
    window.open(u,'_blank');
  };
  window.hkWaAllow=async function(){let P=plugin();if(P){try{await P.openSettings();}catch(e){}}};

  // ── Paste on the Bolo page ──
  window.hkSessPaste=async function(){
    let ta=document.getElementById('hkSsKb');if(!ta)return;
    try{
      let t=await readClip();
      if(!t||!t.trim())throw 0;
      ta.value=(ta.value&&!/\n\s*$/.test(ta.value)?ta.value+'\n':ta.value)+t.trim()+'\n';
      window.hkSessReadKb&&hkSessReadKb();
    }catch(e){ta.focus();showToast('📋 Khane ko daba kar rakhein → Paste');}
  };
  let obs=new MutationObserver(()=>{
    let tools=document.querySelector('#hkSess .hk-ss-tools');
    if(tools&&!document.getElementById('hkSsPaste'))tools.insertAdjacentHTML('beforeend','<button id="hkSsPaste" onclick="hkSessPaste()">📋 Paste</button>');
  });

  // ── Copy in WhatsApp → open the app: it offers what was copied ──
  async function readClip(){
    let C=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Clipboard;
    if(window.hkNative&&C){let r=await C.read();return (r&&r.value)||'';}
    return await navigator.clipboard.readText();
  }
  // "[2/1/27, 9:23 PM] Aziz: 39 ke 5 darwaze" (several messages copied) → who + text.
  function fromCopy(raw){
    let who='',lines=[];
    String(raw).replace(/\r/g,'').split('\n').forEach(l=>{
      let m=l.match(/^\[[^\]]{4,30}\]\s*([^:]{1,40}):\s*(.*)$/);
      if(m){who=who||m[1].trim();if(m[2].trim())lines.push(m[2].trim());}
      else if(l.trim())lines.push(l.trim());
    });
    return {who,msg:lines.join('\n')};
  }
  function clipKey(t){let h=0;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return String(h);}
  let clipBusy=false;
  async function checkClip(){
    if(clipBusy||!window.hkNative||document.getElementById('hkSess')||document.getElementById('hkClipCard'))return;
    clipBusy=true;
    try{
      let raw=(await readClip()||'').trim();
      if(!raw||raw.length>1500)return;
      let k=clipKey(raw);if(localStorage.getItem('hk_clip_last')===k)return;
      localStorage.setItem('hk_clip_last',k);       // offered once, whatever is chosen
      let {who,msg}=fromCopy(raw),m=meaning(msg);
      if(!m)return;                                 // not about orders or money
      let p=who?partyOf(who):null;
      window._hkClip={who,msg,kind:m.kind,partyId:p?p.id:null};
      let c=document.createElement('div');c.id='hkClipCard';c.className='hk-clip-card';
      c.innerHTML=`<div class="hk-clip-h">📥 WhatsApp se copy kiya hua mila${p?' — <b>'+esc(p.name)+'</b>':''}</div>
        <div class="hk-wa-text">${esc(msg.length>160?msg.slice(0,160)+'…':msg)}</div>
        <div class="hk-k2-btns"><button class="btn btn-success btn-sm" onclick="hkClipUse()">✅ Daal do</button><button class="btn btn-outline btn-sm" onclick="hkClipClose()">✕ Nahi</button></div>`;
      document.body.appendChild(c);
    }catch(e){}finally{clipBusy=false;}
  }
  window.hkCheckClip=checkClip;
  window.hkClipClose=()=>{let c=document.getElementById('hkClipCard');if(c)c.remove();};
  window.hkClipUse=async function(){
    let x=window._hkClip;hkClipClose();if(!x||!window.hkSessionStart)return;
    hkSessionStart();await wait(120);
    let ta=document.getElementById('hkSsKb');
    if(ta){ta.value=withName(x).replace(/\r/g,'')+'\n';window.hkSessReadKb&&hkSessReadKb();}
    let f=document.getElementById('hkSsFlash');if(f)f.textContent='📥 WhatsApp se copy kiya hua — check kar ke Save';
  };

  // ── Home note, menu, start-up ──
  (window.hkAttentionSources=window.hkAttentionSources||[]).push(()=>{
    let n=load().filter(x=>!x.done).length;
    return n?[{icon:'📥',tone:'warn',text:`${n} naye order / paise WhatsApp se aaye`,go:'openWaInbox()'}]:[];
  });
  document.addEventListener('hk:ready',()=>{
    obs.observe(document.body,{childList:true,subtree:false});
    let a=document.querySelector('.drawer-item[data-tab="tabOrders"]');
    if(a&&!document.getElementById('hkWaBtn'))a.insertAdjacentHTML('afterend','<button class="drawer-item" id="hkWaBtn" onclick="openWaInbox();closeDrawer();"><span class="t-icon">📥</span>WhatsApp Orders</button>');
    if(window.hkNative){
      let A=window.Capacitor&&Capacitor.Plugins.App;
      if(A&&A.addListener){try{A.addListener('resume',()=>setTimeout(checkClip,700));}catch(e){}}
      setTimeout(checkClip,1500);
    }
    let P=plugin();
    if(P){
      try{P.addListener('waMessage',d=>take([d]));}catch(e){}
      let A=Capacitor.Plugins.App;if(A&&A.addListener){try{A.addListener('resume',()=>pull());}catch(e){}}
      setTimeout(pull,800);
    }
  });
})();
