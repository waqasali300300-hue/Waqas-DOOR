// HK Wood Doors ERP — feed for the phone's Home Screen widget ("Door Orders", made in Claude).
// The widget can't sign in, so when this is turned on the app writes a short list of the
// open orders to public/w_<random code>, which can be read like the customer tracking
// pages. It holds only: order no, party name, doors, stage, karigar, order date and
// delivery date. No amounts, payments or phone numbers. The list follows every change.
// Menu → "Home Screen Widget": turn on, copy the link into the widget, new link, turn off.
(function(){
  const MAX=90;
  const STAGES={pending:'Pending',cutting:'Cutting',assembly:'Assembly',polishing:'Polishing',ready:'Ready',delivered:'Delivered'};
  function ready(){return typeof cloudEnabled!=='undefined'&&cloudEnabled&&db;}
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));}
  function newToken(){
    let a=new Uint8Array(16);crypto.getRandomValues(a);
    return [...a].map(b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');
  }
  function token(){return (businessProfile&&businessProfile.widgetToken)||'';}
  function projectId(){let c=typeof getFirebaseCfg==='function'&&getFirebaseCfg();return (c&&c.projectId)||'';}
  function code(){return token()&&projectId()?projectId()+'/'+token():'';}
  function karigarOf(o){
    let id=o.karigarId;
    if(id==null||id===''){let l=labours.filter(x=>x.orderId===o.id).slice(-1)[0];id=l?l.karigarId:null;}
    if(id==null||id==='')return '';
    let k=karigars.find(x=>String(x.id)===String(id));
    return k?k.name||'':'';
  }
  function doorsText(o){
    let n=(o.doors||[]).reduce((s,d)=>s+(parseFloat(d.qty)||1),0);
    return n?n+(n===1?' door':' doors'):'';
  }
  function feed(){
    let open=orders.filter(o=>(o.status||'pending')!=='delivered');
    open.sort((a,b)=>String(a.deliveryDate||'9999').localeCompare(String(b.deliveryDate||'9999'))||String(a.date||'').localeCompare(String(b.date||'')));
    return {v:1,shop:(businessProfile&&businessProfile.name)||'',more:Math.max(0,open.length-MAX),
      orders:open.slice(0,MAX).map(o=>({id:o.id,no:o.orderNo||'',party:getPartyName(o.partyId),doors:doorsText(o),
        stage:STAGES[o.status]?o.status:'pending',karigar:karigarOf(o),date:o.date||'',due:o.deliveryDate||''}))};
  }
  let lastSig='',timer=null;
  async function publish(force){
    let t=token();
    if(!t||!ready())return false;
    let data=feed(),sig=t+JSON.stringify(data);
    if(!force&&sig===lastSig)return true;
    await db.collection('public').doc('w_'+t).set({...data,updatedAt:new Date().toISOString()});
    lastSig=sig;
    return true;
  }
  function later(){clearTimeout(timer);timer=setTimeout(()=>publish().catch(()=>{}),3000);}
  let origSaveAll=window.saveAll;
  window.saveAll=function(){
    let r=origSaveAll.apply(this,arguments);
    if(token())later();
    return r;
  };
  // Changes that arrive from another phone, and the first sign-in, also reach the widget.
  setInterval(()=>{if(token())publish().catch(()=>{});},60000);

  async function drop(t){if(t&&ready()){try{await db.collection('public').doc('w_'+t).delete();}catch(e){}}}
  window.hkWidgetOn=async function(){
    if(!ready()){showToast('⚠️ Pehle Cloud Backup Setup karein');return;}
    businessProfile.widgetToken=newToken();saveAll();
    try{await publish(true);showToast('✅ Widget chalu ho gaya');}catch(e){showToast('⚠️ '+(e.message||e));}
    openWidgetSetup();
  };
  window.hkWidgetNewCode=async function(){
    if(!await hkAsk('Purana link band ho jayega. Widget mein naya link dalna hoga. Theek hai?'))return;
    let old=token();await drop(old);lastSig='';
    businessProfile.widgetToken=newToken();saveAll();
    try{await publish(true);}catch(e){}
    openWidgetSetup();
  };
  window.hkWidgetOff=async function(){
    if(!await hkAsk('Widget ko orders milna band ho jayenge. Band karein?'))return;
    let old=token();await drop(old);lastSig='';
    delete businessProfile.widgetToken;saveAll();
    showToast('Widget band');openWidgetSetup();
  };
  window.hkWidgetCopy=async function(){
    try{await navigator.clipboard.writeText(code());showToast('📋 Link copy ho gaya');}
    catch(e){let i=document.getElementById('hkWidgetCode');if(i){i.select();showToast('Link select hai — copy karein');}}
  };
  // customConfirm calls back only on OK; on cancel nothing happens.
  function hkAsk(msg){return new Promise(res=>customConfirm(msg,()=>res(true),{okText:'Haan'}));}

  window.openWidgetSetup=function(){
    let m=document.getElementById('hkWidgetModal');
    if(!m){
      m=document.createElement('div');m.className='modal';m.id='hkWidgetModal';
      m.innerHTML=`<div class="modal-box" style="max-width:480px;"><div class="modal-head">📱 Home Screen Widget <button class="modal-close" onclick="closeModal('hkWidgetModal')">✕</button></div><div class="modal-body" id="hkWidgetBody"></div></div>`;
      document.body.appendChild(m);
    }
    let body;
    if(!ready())body=`<p style="font-size:13px;">Widget ko orders cloud se milte hain. Pehle <b>Cloud Backup Setup</b> karein, phir yahan wapas aayein.</p>
      <button class="btn btn-gold" style="width:100%;justify-content:center;margin-top:10px;" onclick="closeModal('hkWidgetModal');openFbSetup();">🔥 Cloud Backup Setup</button>`;
    else if(!token())body=`<p style="font-size:13px;line-height:1.6;">Phone ke Home Screen par <b>Door Orders</b> widget mein khula order, party, darwaze, stage, karigar, order ki tareekh aur delivery ki tareekh khud update hoti rahegi.</p>
      <p style="font-size:12px;color:var(--gray-500);margin-top:6px;">Raqam, payment aur phone number widget ko nahi jaate. Jis ke paas yeh link ho woh yeh order list parh sakta hai, is liye link sirf apne widget mein dalein.</p>
      <button class="btn btn-gold" style="width:100%;justify-content:center;margin-top:12px;" onclick="hkWidgetOn()">✅ Widget chalu karein</button>`;
    else body=`<p style="font-size:13px;">Widget par <b>🔗 link</b> wala button dabayein aur yeh link paste karein:</p>
      <input class="form-input" id="hkWidgetCode" readonly value="${esc(code())}" style="margin-top:8px;font-family:monospace;font-size:12px;" onclick="this.select()">
      <button class="btn btn-gold" style="width:100%;justify-content:center;margin-top:8px;" onclick="hkWidgetCopy()">📋 Link copy karein</button>
      <p style="font-size:12px;color:var(--gray-500);margin-top:10px;">Abhi ${feed().orders.length} khule order widget ko ja rahe hain. Har tabdeeli ke baad widget 30 minute ke andar update hota hai (refresh button se foran).</p>
      <div style="display:flex;gap:8px;margin-top:10px;"><button class="btn btn-sm" style="flex:1;justify-content:center;" onclick="hkWidgetNewCode()">🔄 Naya link</button>
      <button class="btn btn-sm" style="flex:1;justify-content:center;" onclick="hkWidgetOff()">⛔ Band karein</button></div>`;
    document.getElementById('hkWidgetBody').innerHTML=body;
    if(!m.classList.contains('open'))openModal('hkWidgetModal');
  };

  document.addEventListener('hk:ready',()=>{
    if(document.getElementById('hkWidgetBtn'))return;
    let anchor=document.querySelector('.drawer-item[data-tab="tabProduction"]');
    if(anchor)anchor.insertAdjacentHTML('afterend',`<button class="drawer-item" id="hkWidgetBtn" onclick="openWidgetSetup();closeDrawer();"><span class="t-icon">📱</span>Home Screen Widget</button>`);
  });
  window.hkWidgetFeed=feed;
})();
