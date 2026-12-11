// HK Wood Doors ERP — voice that finishes the job and says what it did
//   • 🤖 Khud save: when a spoken command has everything it needs (who + how
//     much), the form fills, a 3-second countdown shows ("Rok do" stops it),
//     then it saves by itself. An order saves when you say "bas".
//   • After saving it checks the result and shows it plainly:
//       "✅ Aziz ki payment Rs.20,000 likh di — ab baqi Rs.31,000"
//     or "⚠️ Save nahi hua — form dekhein".
//   • "↩️ Wapas lo" undoes the last thing it saved.
//   • 🧾 Awaaz ka Record: every command — what was heard, what was done, ✅/⚠️.
//   • 🔊 Where the phone can speak, it also says "ho gaya" out loud.
(function(){
  const LOG='hk_voice_log',AUTO='hk_voice_auto',SPEAK='hk_voice_speak';
  function num(v){return parseFloat(v)||0;}
  function low(t){return String(t||'').toLowerCase();}
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  function open(id){return document.getElementById(id)?.classList.contains('open');}
  function get(k,d){try{let v=localStorage.getItem(k);return v===null?d:JSON.parse(v);}catch(e){return d;}}
  function put(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
  let autoOn=get(AUTO,true),speakOn=get(SPEAK,true);
  window.hkVoiceAuto=v=>{if(v!==undefined){autoOn=!!v;put(AUTO,autoOn);}return autoOn;};
  window.hkVoiceSpeak=v=>{if(v!==undefined){speakOn=!!v;put(SPEAK,speakOn);}return speakOn;};
  let COUNT=3000;   // countdown before saving (tests shorten it)
  window.hkVoiceCountdown=ms=>{COUNT=ms;};

  // ── Record ──
  function log(e){
    let l=get(LOG,[]);e.id=Date.now()+Math.random();e.at=new Date().toISOString();l.unshift(e);put(LOG,l.slice(0,150));return e.id;
  }
  function patch(id,ch){let l=get(LOG,[]),e=l.find(x=>x.id===id);if(e){Object.assign(e,ch);put(LOG,l);}}
  window.hkVoiceLog=()=>get(LOG,[]);

  // ── Speaking back ──
  function speak(text){
    if(!speakOn||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
    try{
      let u=new SpeechSynthesisUtterance(text),vs=speechSynthesis.getVoices();
      let v=vs.find(x=>/^ur/i.test(x.lang))||vs.find(x=>/^hi/i.test(x.lang));
      if(v){u.voice=v;u.lang=v.lang;}else u.lang='ur-PK';
      speechSynthesis.cancel();speechSynthesis.speak(u);
    }catch(e){}
  }

  // ── Result banner ──
  function banner(html,cls,buttons){
    let b=document.getElementById('hkVRes');
    if(!b){b=document.createElement('div');b.id='hkVRes';document.body.appendChild(b);}
    b.className='hk-vres '+(cls||'');
    b.innerHTML=`<div class="hk-vres-t">${html}</div><div class="hk-vres-b">${(buttons||[]).map(([l,fn])=>`<button onclick="${fn}">${l}</button>`).join('')}<button onclick="document.getElementById('hkVRes').remove()">✕</button></div>`;
    clearTimeout(b._t);if(cls!=='wait')b._t=setTimeout(()=>b.remove(),cls==='bad'?14000:9000);
    return b;
  }

  let lastDone=null;
  // Shared with other voice features: report a finished job the same way.
  window.hkVoiceReport=function(heard,msg,ok,snapBefore,sayText){
    let entry=log({heard,understood:msg,did:msg,status:ok?'ok':'bad'});
    if(ok&&snapBefore){undoSnap=snapBefore;undoLog=entry;savesSince=1;lastDone={heard};}
    banner((ok?'✅ ':'⚠️ ')+esc(msg),ok?'ok':'bad',ok?[['↩️ Wapas lo','hkVoiceUndo()'],['🧾 Record','openVoiceLog()']]:[['🧾 Record','openVoiceLog()']]);
    speak(sayText||(ok?'ہو گیا':'نہیں ہوا'));
  };
  window.hkVoiceSnap=()=>snap();
  window.hkVoiceLast=()=>lastDone&&undoSnap?lastDone:null;
  window.hkVoiceBanner=(h,c,b)=>banner(h,c,b);
  window.hkVoiceLogAdd=e=>log(e);

  // ── Undo: put the data back as it was before the save ──
  const KEEP=['nextId','orderCounter','purchaseCounter','labourCounter','receiptCounter','challanCounter','quoteCounter'];
  let undoSnap=null,undoLog=null,savesSince=0;
  let origSaveAll=window.saveAll;
  window.saveAll=function(){savesSince++;return origSaveAll.apply(this,arguments);};
  function snap(){return JSON.stringify(getDataSnapshot());}
  window.hkVoiceUndo=function(){
    if(!undoSnap){showToast('⚠️ Wapas lene ko kuch nahi');return;}
    let go=()=>{
      let d=JSON.parse(undoSnap),cur=getDataSnapshot(),now=new Date().toISOString();
      KEEP.forEach(k=>delete d[k]);
      // Records that change back count as fresh edits, so other devices take them.
      Object.keys(d).forEach(k=>{if(Array.isArray(d[k])&&Array.isArray(cur[k])){
        let was=new Map(cur[k].map(x=>[x&&x.id,JSON.stringify(x)]));
        d[k].forEach(x=>{if(x&&x.id!=null&&was.has(x.id)&&was.get(x.id)!==JSON.stringify(x))x.updatedAt=now;});
      }});
      applyData(d);saveAll();renderAll();
      if(undoLog)patch(undoLog,{status:'undone'});
      undoSnap=null;
      document.querySelectorAll('.modal.open').forEach(m=>closeModal(m.id));
      banner('↩️ Wapas le liya — pehle jaisa ho gaya','ok',[['🧾 Record','openVoiceLog()']]);
      speak('واپس لے لیا');
    };
    if(savesSince>1)customConfirm('Is ke baad aur tabdeeliyan bhi hui hain — woh bhi wapas ho jayengi. Phir bhi wapas lein?',go,{title:'↩️ Wapas lo',okText:'Haan, wapas lo'});
    else go();
  };

  // ── What each kind needs, and how to check it worked ──
  function partyBal(p){return p?getPartyBalance(p):0;}
  function describeDone(v,b4){
    let A=v.amount?fmtRs(v.amount):'';
    switch(v.kind){
      case 'payment':{let p=getPartyById(v.party.id),a=partyBal(p);return {ok:a<b4.bal-0.5,msg:`${p.name} ki payment ${A} likh di — ab ${a>=1?'baqi '+fmtRs(a):a<=-1?'advance '+fmtRs(-a):'hisaab saaf'}`,say:'پیمنٹ لکھ دی، '+v.amount+' روپے'};}
      case 'expense':return {ok:expenses.length>b4.exp,msg:`Kharcha ${A}${v.words?' ('+v.words+')':''} likh diya`,say:'خرچہ لکھ دیا، '+v.amount+' روپے'};
      case 'supplierPay':{let s=suppliers.find(x=>x.id===v.supplier.id),a=hkSupplierBalance(s);return {ok:a<b4.sup-0.5,msg:`${s.name} ko ${A} payment likh di — ab dena ${fmtRs(Math.max(0,a))}`,say:'سپلائر کو پیمنٹ لکھ دی'};}
      case 'lagwayi':{let p=getPartyById(v.party.id),s=suppliers.find(x=>x.id===v.supplier.id);return {ok:hkSupplierBalance(s)<b4.sup-0.5,msg:`${p.name} ne ${s.name} ko ${A} diye — dono khaton se kat gaye`,say:'دونوں کھاتوں سے کٹ گئے'};}
      case 'giveParty':{let p=getPartyById(v.party.id),a=partyBal(p);return {ok:a>b4.bal+0.5,msg:`${p.name} ko ${A} diye — likh diya`,say:'لکھ دیا'};}
      case 'karigarPay':{let paid=labours.filter(l=>String(l.karigarId)===String(v.karigar.id)).reduce((s,l)=>s+num(l.paid),0);return {ok:paid>b4.kar+0.5,msg:`${v.karigar.name} ko ${A} mazdoori di`,say:'مزدوری دے دی'};}
    }
    return null;
  }
  function before(v){
    return {bal:v.party?partyBal(getPartyById(v.party.id)):0,exp:expenses.length,
      sup:v.supplier?hkSupplierBalance(suppliers.find(x=>x.id===v.supplier.id)):0,
      kar:v.karigar?labours.filter(l=>String(l.karigarId)===String(v.karigar.id)).reduce((s,l)=>s+num(l.paid),0):0,orders:orders.length};
  }
  const NEEDS={payment:v=>v.party&&v.amount,expense:v=>v.amount,supplierPay:v=>v.amount,lagwayi:v=>v.amount,giveParty:v=>v.amount,karigarPay:v=>v.amount};
  const MODAL={payment:'paymentModal',expense:'expenseModal',supplierPay:'hkSupPayModal',lagwayi:'hkLagModal',giveParty:'hkGiveModal',karigarPay:'hkKarPayModal'};

  // Countdown, then press Save (or the given action), then check.
  let pending=null;
  window.hkVoiceStop=function(){if(pending){pending.cancel=true;pending=null;}banner('✋ Ruk gaya — form khula hai, khud check kar ke Save karein','wait',[['💾 Ab save','hkVoiceSaveNow()']]);};
  window.hkVoiceSaveNow=function(){if(pending){pending.now=true;return;}let m=[...document.querySelectorAll('.modal.open')].pop();let b=m&&[...m.querySelectorAll('button')].find(x=>/💾|save|receive payment/i.test(x.textContent));if(b)b.click();document.getElementById('hkVRes')?.remove();};
  async function countdown(label){
    let p=pending={cancel:false,now:false};
    for(let s=Math.ceil(COUNT/1000);s>0;s--){
      if(p.cancel)return false;if(p.now)break;
      banner(`🤖 ${label}<br><small>${s} second mein khud save…</small>`,'wait',[['✋ Rok do','hkVoiceStop()'],['💾 Abhi','hkVoiceSaveNow()']]);
      for(let i=0;i<10&&!p.cancel&&!p.now;i++)await wait(Math.min(100,COUNT/Math.ceil(COUNT/1000)/10));
    }
    if(p.cancel)return false;
    pending=null;return true;
  }
  function saveBtn(id){
    let m=document.getElementById(id);if(!m)return null;
    let bs=[...m.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&!b.classList.contains('modal-close'));
    return bs.find(b=>/💾|\bsave\b|receive payment/i.test(b.textContent))||bs.find(b=>b.classList.contains('btn-primary')||b.classList.contains('btn-success'));
  }
  async function finish(entry,v,b4,label,doSave,check){
    if(pending){patch(entry,{did:'Form mein bhara (save pehle se chal raha hai)',status:'filled'});return;}
    if(!autoOn){patch(entry,{did:label+' — form bhar diya (khud save band hai)',status:'filled'});banner('✍️ '+label+' — check kar ke Save dabayein','ok',[['🧾 Record','openVoiceLog()']]);return;}
    if(!(await countdown(label))){patch(entry,{did:label+' — roka gaya',status:'stopped'});return;}
    let s=snap(),n0=savesSince;
    try{await doSave();}catch(e){}
    await wait(250);
    let r=check();
    if(r&&r.ok){
      undoSnap=s;undoLog=entry;savesSince=savesSince-n0>0?1:0;
      let le=get(LOG,[]).find(x=>x.id===entry);lastDone={heard:le?le.heard:''};
      patch(entry,{did:r.msg,status:'ok'});
      banner('✅ '+esc(r.msg),'ok',[['↩️ Wapas lo','hkVoiceUndo()'],['🧾 Record','openVoiceLog()']]);
      speak(r.say||'ہو گیا');
    }else{
      patch(entry,{did:label+' — save nahi hua',status:'bad'});
      banner('⚠️ Save nahi hua — form dekh kar khud Save karein','bad',[['🧾 Record','openVoiceLog()']]);
      speak('محفوظ نہیں ہوا');
    }
  }

  // ── Hook into every spoken / typed command ──
  let origApply=window.applyVoiceText;
  window.applyVoiceText=function(text,alts){
    let t=low(text).trim();
    // "bas" while an order is being spoken: save the order.
    if(open('orderModal')&&/^(bas|ho gaya|ho gya|save|بس|ہو گیا)\b/.test(t)&&currentOrderDoors.some(d=>String(d.size||'').trim())){
      let entry=log({heard:text,understood:'Order mukammal — save',status:'wait'});
      let b4=orders.length,label=`Order: ${currentOrderDoors.filter(d=>String(d.size||'').trim()).length} darwaze, ${getPartyName(parseInt(document.getElementById('orderPartyId')?.value))}`;
      window.hkDictation=false;
      finish(entry,{},{},label,()=>{let b=saveBtn('orderModal');b&&b.click();},()=>{
        let o=orders.length>b4?orders[orders.length-1]:null;
        return o&&!open('orderModal')?{ok:true,msg:`Order ${o.orderNo} ban gaya — ${getPartyName(o.partyId)}, ${(o.doors||[]).reduce((s,d)=>s+num(d.qty),0)} darwaze, kul ${fmtRs(o.orderTotal)}`,say:'آرڈر بن گیا'}:{ok:false};
      });
      return {kind:'order-save'};
    }
    let v=window.hkUnderstand?hkUnderstand(text):{kind:'search'};
    let what=window.hkCmdDescribe?hkCmdDescribe(text):v.kind;   // before any form opens
    let r=origApply.apply(this,arguments);
    let kind=r&&r.kind||v.kind;
    let entry=log({heard:text,understood:what,status:'done'});
    if(kind==='fill'){
      Promise.resolve(r.pending).then(()=>{
        let filled=[...document.querySelectorAll('.modal.open')].pop();
        patch(entry,{did:'Form mein bhara',status:'filled'});
        // Payment / kharcha forms filled by voice with an amount: finish them too.
        let id=filled&&filled.id,amt=num(document.getElementById(id==='paymentModal'?'payAmount':id==='expenseModal'?'expAmount':'')?.value);
        if(amt&&(id==='paymentModal'||(id==='expenseModal'&&document.getElementById('expDesc')?.value))){
          let pv=id==='paymentModal'?{kind:'payment',party:getPartyById(payingPartyId),amount:amt}:{kind:'expense',amount:amt,words:document.getElementById('expDesc').value};
          let b4=before(pv);
          let label=id==='paymentModal'?`${pv.party?pv.party.name+' ki ':''}payment ${fmtRs(amt)}`:`Kharcha ${fmtRs(amt)} (${pv.words})`;
          finish(entry,pv,b4,label,()=>{let b=saveBtn(id);b&&b.click();},()=>describeDone(pv,b4));
        }
      });
      return r;
    }
    if(NEEDS[kind]&&NEEDS[kind](v)){
      let b4=before(v);
      (async()=>{
        await wait(200);
        finish(entry,v,b4,what,async()=>{
          if(kind==='karigarPay'){payKarigar(v.karigar.id);return;}
          let b=saveBtn(MODAL[kind]);b&&b.click();
        },()=>describeDone(v,b4));
      })();
    }else if(NEEDS[kind]){
      patch(entry,{did:'Form khola — raqam boliye',status:'filled'});
      setTimeout(()=>banner('✍️ '+esc(what)+' — <b>raqam boliye</b> (maslan "20 hazar")','wait',[['🧾 Record','openVoiceLog()']]),250);
    }else{
      patch(entry,{did:what.replace(/kholun$/,'khola').replace(/talash karun$/,'talash ki'),status:kind==='search'?'search':'ok'});
    }
    return r;
  };

  // Commands the Hukm box runs itself (save, wapas, status, call…) go in the record too.
  let origRun=window.hkCmdRun;
  if(origRun)window.hkCmdRun=async function(raw,alts){
    let res=await origRun.apply(this,arguments);
    if(res==='extra')log({heard:raw,understood:window.hkCmdDescribe?hkCmdDescribe(raw):raw,did:'Kar diya',status:'ok'});
    return res;
  };

  // ── Record screen ──
  const ICON={ok:'✅',bad:'⚠️',undone:'↩️',stopped:'✋',filled:'✍️',wait:'⏳',search:'🔍',done:'✔️'};
  window.openVoiceLog=function(){
    document.getElementById('hkVRes')?.remove();
    let l=get(LOG,[]);
    let m=document.getElementById('hkVLog');
    if(!m){
      m=document.createElement('div');m.className='modal';m.id='hkVLog';
      m.innerHTML=`<div class="modal-box" style="max-width:520px;"><div class="modal-head"><span>🧾 Awaaz ka Record</span> <button class="modal-close" onclick="closeModal('hkVLog')">✕</button></div><div class="modal-body" id="hkVLogB"></div></div>`;
      document.body.appendChild(m);
    }
    let day=d=>new Date(d).toLocaleString('en-PK',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
    let okN=l.filter(e=>e.status==='ok').length,badN=l.filter(e=>e.status==='bad').length;
    document.getElementById('hkVLogB').innerHTML=`
      <div class="hk-vlog-top"><span>✅ ${okN} ho gaye</span><span>⚠️ ${badN} nahi hue</span><span>Kul ${l.length}</span></div>
      <label class="hk-cmd-lag"><input type="checkbox" ${autoOn?'checked':''} onchange="hkVoiceAuto(this.checked)"> 🤖 Khud save karein (3 second baad, "Rok do" se ruk jaye)</label>
      <label class="hk-cmd-lag"><input type="checkbox" ${speakOn?'checked':''} onchange="hkVoiceSpeak(this.checked)"> 🔊 Kaam hone par bol kar batayein</label>
      <div class="hk-ss-lang solid">🗣 Awaaz ki zubaan: ${(window.hkSpeechLangs||[]).map(([k,l])=>`<button class="${(window.hkSpeechLang&&hkSpeechLang())===k?'on':''}" onclick="hkSpeechLang('${k}');openVoiceLog()">${l}</button>`).join('')}</div>
      ${undoSnap?`<button class="btn btn-outline btn-sm" style="width:100%;justify-content:center;margin-bottom:8px;" onclick="closeModal('hkVLog');hkVoiceUndo()">↩️ Aakhri kaam wapas lo</button>`:''}
      ${l.length?l.map(e=>`<div class="hk-vlog-row ${e.status}"><span class="i">${ICON[e.status]||'•'}</span><div><b>“${esc(e.heard)}”</b>
        <small>${esc(e.did||e.understood||'')}</small><small class="t">${day(e.at)}</small></div></div>`).join('')
        :'<div class="hk-auto-help">Abhi tak koi hukm nahi — 🎤 daba kar boliye</div>'}
      ${l.length?`<button class="btn btn-outline btn-xs" style="margin-top:8px;" onclick="localStorage.removeItem('${LOG}');openVoiceLog()">🗑 Record saaf karein</button>`:''}`;
    if(!m.classList.contains('open'))openModal('hkVLog');
  };
  document.addEventListener('hk:ready',()=>{
    let a=document.querySelector('.drawer-item[onclick*="openActivityLog"]');
    if(a&&!document.getElementById('hkVLogBtn'))a.insertAdjacentHTML('beforebegin',`<button class="drawer-item" id="hkVLogBtn" onclick="openVoiceLog();closeDrawer();"><span class="t-icon">🧾</span>Awaaz ka Record</button>`);
    // A link to the record inside the Hukm box.
    let lag=document.querySelector('#hkCmd .hk-cmd-lag');
    if(lag&&!document.getElementById('hkCmdLogLink'))lag.insertAdjacentHTML('afterend','<button id="hkCmdLogLink" class="btn btn-outline btn-xs" onclick="closeCommand();openVoiceLog()">🧾 Kya kya kiya — record</button>');
  });
  let oc=window.openCommand;
  if(oc)window.openCommand=function(){let r=oc.apply(this,arguments);let lag=document.querySelector('#hkCmd .hk-cmd-lag');if(lag&&!document.getElementById('hkCmdLogLink'))lag.insertAdjacentHTML('afterend','<button id="hkCmdLogLink" class="btn btn-outline btn-xs" onclick="closeCommand();openVoiceLog()">🧾 Kya kya kiya — record</button>');return r;};
})();
