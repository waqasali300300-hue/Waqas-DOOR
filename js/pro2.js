// HK Wood Doors ERP — work load, karigar speed, job cards, zakat, wood rates,
// measurement bookings, delivery signature, weekly backup, monthly report,
// slow payers and the delivery route.
(function(){
  function num(v){return parseFloat(v)||0;}
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function today(){return iso(new Date());}
  function addDays(s,n){let d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return iso(d);}
  function daysBetween(a,b){return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);}
  function nice(d){if(!d)return '';let t=today();return d===t?'Aaj':d===addDays(t,1)?'Kal':new Date(d+'T00:00:00').toLocaleDateString('en-PK',{weekday:'short',day:'numeric',month:'short'});}
  function doorsOf(o){return (o.doors||[]).reduce((s,d)=>s+(num(d.qty)||1),0);}
  function modal(id,title,html,wide){
    let m=document.getElementById(id);
    if(!m){m=document.createElement('div');m.className='modal';m.id=id;
      m.innerHTML=`<div class="modal-box" style="max-width:${wide?640:520}px;"><div class="modal-head"><span id="${id}T"></span> <button class="modal-close" onclick="closeModal('${id}')">✕</button></div><div class="modal-body" id="${id}B"></div></div>`;
      document.body.appendChild(m);}
    document.getElementById(id+'T').textContent=title;document.getElementById(id+'B').innerHTML=html;
    if(!m.classList.contains('open'))openModal(id);
  }
  function share(html,name,phone,cap){if(window.hkShareImage)return hkShareImage(html,name,phone,cap,600);showToast('⚠️ Tasveer nahi ban saki');}
  const DONE=['ready','delivered'];

  // When an order changes stage, the date is kept (for speed and work load).
  function stamp(o,st){if(!o||!st)return;o.statusAt=o.statusAt||{};if(!o.statusAt[st])o.statusAt[st]=today();}
  // Done inside the save itself, so it is part of that same change.
  let seen=null;
  let sa=window.saveAll;
  window.saveAll=function(){
    try{
      if(!seen){seen=new Map();orders.forEach(o=>seen.set(o.id,o.status||'pending'));}
      orders.forEach(o=>{let st=o.status||'pending';if(seen.get(o.id)!==st){stamp(o,st);seen.set(o.id,st);}});
    }catch(e){}
    return sa.apply(this,arguments);
  };

  // ════════ 1 + 2. Work load and karigar speed ════════
  function capacity(){
    let set=num(businessProfile.capacity);if(set>0)return {per:set,set:true};
    let from=addDays(today(),-30),made=0;
    orders.forEach(o=>{let d=(o.statusAt&&(o.statusAt.ready||o.statusAt.delivered))||(DONE.includes(o.status)?o.date:null);if(d&&d>=from)made+=doorsOf(o);});
    return {per:Math.max(1,Math.round(made/26*10)/10),set:false};
  }
  function plan(){
    let cap=capacity().per,open=orders.filter(o=>!DONE.includes(o.status||'pending'));
    open.sort((a,b)=>String(a.deliveryDate||'9999').localeCompare(String(b.deliveryDate||'9999'))||String(a.date).localeCompare(String(b.date)));
    let cum=0,need=0,t=today();
    let rows=open.map(o=>{
      cum+=doorsOf(o);let days=Math.ceil(cum/cap),fin=addDays(t,days);
      let late=o.deliveryDate&&fin>o.deliveryDate;
      if(o.deliveryDate){let left=Math.max(1,daysBetween(t,o.deliveryDate));need=Math.max(need,cum/left);}
      return {o,doors:doorsOf(o),fin,late};
    });
    return {cap,rows,total:cum,days:Math.ceil(cum/cap),end:addDays(t,Math.ceil(cum/cap)),need:Math.ceil(need*10)/10};
  }
  window.hkWorkPlan=plan;
  function karigarSpeed(){
    let from=addDays(today(),-30);
    return karigars.map(k=>{
      let mine=orders.filter(o=>String(o.karigarId)===String(k.id)||labours.some(l=>l.orderId===o.id&&String(l.karigarId)===String(k.id)));
      let busy=mine.filter(o=>!DONE.includes(o.status||'pending')).reduce((s,o)=>s+doorsOf(o),0);
      let made=mine.filter(o=>{let d=(o.statusAt&&(o.statusAt.ready||o.statusAt.delivered))||(DONE.includes(o.status)?o.date:null);return d&&d>=from;}).reduce((s,o)=>s+doorsOf(o),0);
      let pay=labours.filter(l=>String(l.karigarId)===String(k.id)&&String(l.date)>=from).reduce((s,l)=>s+num(l.totalCost),0);
      return {k,busy,made,perDay:Math.round(made/26*10)/10,pay};
    }).sort((a,b)=>b.made-a.made);
  }
  window.hkKarigarSpeed=karigarSpeed;
  const STAGE=[['pending','Shuru nahi'],['cutting','Cutting'],['assembly','Jor'],['polishing','Polish'],['ready','Tayyar']];
  window.openWorkload=function(){
    let p=plan(),c=capacity(),sp=karigarSpeed();
    let stage=STAGE.map(([s,l])=>[l,orders.filter(o=>(o.status||'pending')===s).reduce((t,o)=>t+doorsOf(o),0)]);
    let late=p.rows.filter(r=>r.late);
    modal('hkWorkModal','🏭 Kaam ka Bojh',`
      <div class="hk-wl-stages">${stage.map(([l,n])=>`<div><b>${n}</b><small>${l}</small></div>`).join('')}</div>
      <div class="hk-k2-v ${late.length?'hk-k2-due':'hk-k2-zero'}" style="text-align:center;">
        <div>Baqi kaam: <b>${p.total} darwaze</b> · roz ~${p.cap} darwaze ${c.set?'':'(pichle mahine se andaza)'}</div>
        <div class="hk-k2-amt">${p.days} din</div><div class="hk-k2-w">Sab kaam lagbhag ${nice(p.end)} tak</div></div>
      ${late.length?`<div class="hk-k2-note" style="background:#fee2e2;color:#991b1b;">⚠️ ${late.length} order waqt par nahi ho payenge. Waqt par dene ke liye roz <b>${p.need}</b> darwaze chahiye (abhi ${p.cap}) — ya kaarigar badhayein, ya gahak ko nayi tareekh dein.</div>`:''}
      <div class="hk-ss-grid" style="margin-top:10px;"><label>Roz kitne darwaze bante hain (khud likhein)<input class="form-input" type="number" value="${c.set?c.per:''}" placeholder="${c.per}" onchange="businessProfile.capacity=parseFloat(this.value)||0;saveAll();openWorkload()"></label></div>
      <div class="hk-dz-h">📋 Kaun sa order kab tak</div>
      <table class="hk-dz-tbl"><tr><th>Order</th><th>Darwaze</th><th>Ban jayega</th></tr>
      ${p.rows.map(r=>`<tr onclick="closeModal('hkWorkModal');viewOrderDetail(${r.o.id})" style="cursor:pointer;"><td><b>${esc(r.o.orderNo)}</b><small>${esc(getPartyName(r.o.partyId))}${r.o.deliveryDate?' · dena '+nice(r.o.deliveryDate):''}</small></td><td>${r.doors}</td><td><b style="color:${r.late?'#b91c1c':'#15803d'};">${nice(r.fin)}</b>${r.late?'<small>late</small>':''}</td></tr>`).join('')||'<tr><td colspan="3" class="hk-dz-none">Koi kaam baqi nahi</td></tr>'}</table>
      <div class="hk-dz-h">👷 Kaarigar kitna kaam kar rahe hain (30 din)</div>
      <table class="hk-dz-tbl"><tr><th>Kaarigar</th><th>Haath mein</th><th>Banaye</th></tr>
      ${sp.map(x=>`<tr><td><b>${esc(x.k.name)}</b><small>roz ~${x.perDay} · mazdoori ${fmtRs(x.pay)}</small></td><td>${x.busy}</td><td><b>${x.made}</b></td></tr>`).join('')||'<tr><td colspan="3" class="hk-dz-none">Koi kaarigar nahi</td></tr>'}</table>
      <p class="hk-auto-help">"Banaye" = jin orders ka kaam 30 din mein Tayyar/Delivered hua. Order ka status badalte rahein to ye aur sahi hota jayega.</p>`,true);
  };
  // New order: when can it realistically be ready?
  let oo=window.openOrderModal;
  window.openOrderModal=function(id){
    let r=oo.apply(this,arguments);
    try{
      if(!id){let dd=document.getElementById('orderDeliveryDate'),p=plan();
        if(dd&&!document.getElementById('hkWlHint'))dd.insertAdjacentHTML('afterend',`<small id="hkWlHint" class="hk-wl-hint">🏭 Pehle ka kaam ${p.total} darwaze (~${p.days} din). Naya order lagbhag <b>${nice(addDays(p.end,1))}</b> ke baad.</small>`);}
    }catch(e){}
    return r;
  };

  // ════════ 3. Job card for the karigar ════════
  window.hkJobCard=function(id){
    let o=orders.find(x=>x.id===id);if(!o)return;
    let k=karigars.find(x=>String(x.id)===String(o.karigarId)),w=d=>((woodTypes||[]).find(x=>String(x.id)===String(d.woodId))||{}).name||'';
    let rows=(o.doors||[]).map((d,i)=>[`${i+1}. <b>${esc(String(d.size||'').trim())}</b>${w(d)?' · '+esc(w(d)):''}`,'× '+(num(d.qty)||1),true]);
    rows.unshift(['Order',esc(o.orderNo),true],['Gahak',esc(getPartyName(o.partyId))]);
    if(o.deliveryDate)rows.push(['Tayyar karni hai','<b>'+esc(nice(o.deliveryDate))+'</b>']);
    if(k)rows.push(['Kaarigar',esc(k.name)]);
    let html=window.hkBillCard?hkBillCard('🧾 Job Card',rows,['Kul darwaze',String(doorsOf(o))],o.note?'Note: '+esc(o.note):'Naap check kar ke kaam shuru karein'):'';
    share(html,o.orderNo+'-job-card',k&&k.phone,`Job card ${o.orderNo} — ${doorsOf(o)} darwaze${o.deliveryDate?', '+nice(o.deliveryDate)+' tak':''}`);
  };

  // ════════ 5. Zakat ════════
  window.openZakat=function(){
    let p=window.hkPosition?hkPosition():{cash:0,lene:0,dene:0};
    let stock=inventory.reduce((s,i)=>s+num(i.qty)*num(i.cost),0)+(woodTypes||[]).reduce((s,w)=>s+(typeof getWoodStockRemaining==='function'?Math.max(0,getWoodStockRemaining(w)):0)*num(w.rate),0);
    let z=businessProfile.zakat||{};
    let incLene=z.lene!==false;
    let assets=Math.max(0,p.cash)+(incLene?p.lene:0)+stock,net=assets-p.dene,nisab=num(z.nisab);
    let due=net>0&&(!nisab||net>=nisab)?net*0.025:0;
    modal('hkZakatModal','🌙 Zakat ka Hisaab',`
      <div class="hk-k2-row"><span>💰 Cash + bank</span><b>${fmtRs(Math.max(0,p.cash))}</b></div>
      <div class="hk-k2-row"><span>📥 Bahar se lene hain <label style="font-weight:400;"><input type="checkbox" ${incLene?'checked':''} onchange="(businessProfile.zakat=businessProfile.zakat||{}).lene=this.checked;saveAll();openZakat()"> shamil</label></span><b>${fmtRs(incLene?p.lene:0)}</b></div>
      <div class="hk-k2-row"><span>📦 Stock (lakri + saman)</span><b>${fmtRs(stock)}</b></div>
      <div class="hk-k2-row"><span>📤 Dene hain</span><b>− ${fmtRs(p.dene)}</b></div>
      <div class="hk-k2-row"><span><b>Zakat wala maal</b></span><b>${fmtRs(Math.max(0,net))}</b></div>
      <div class="hk-k2-v ${due?'hk-k2-adv':'hk-k2-zero'}" style="text-align:center;"><div>Zakat (2.5%)</div><div class="hk-k2-amt">${fmtRs(due)}</div>${nisab&&net<nisab?'<div class="hk-k2-w">Nisab se kam — zakat farz nahi</div>':''}</div>
      <div class="hk-ss-grid" style="margin-top:10px;">
        <label>Nisab (aaj ki chandi/sone ki qeemat)<input class="form-input" type="number" value="${nisab||''}" placeholder="maslan 150000" onchange="(businessProfile.zakat=businessProfile.zakat||{}).nisab=parseFloat(this.value)||0;saveAll();openZakat()"></label>
        <label>Har saal zakat ki tareekh<input class="form-input" type="date" value="${z.date||''}" onchange="(businessProfile.zakat=businessProfile.zakat||{}).date=this.value;saveAll();showToast('✅ Is tareekh se 7 din pehle yaad dahani aayegi')"></label></div>
      <p class="hk-auto-help">Ye andaza hai. Kaun si cheez shamil ho, apne aalim se tasdeeq kar lein.</p>`);
  };

  // ════════ 6. Wood / material rates over time ════════
  function rateHistory(){
    let g=new Map();
    purchases.forEach(p=>{let name=String(p.item||'').trim();if(!name||!num(p.rate))return;let k=name.toLowerCase();let e=g.get(k)||{name,list:[]};e.list.push({date:p.date||'',rate:num(p.rate),sup:p.supplierId});g.set(k,e);});
    return [...g.values()].map(e=>{
      e.list.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
      let last=e.list[e.list.length-1],prev=e.list.length>1?e.list[e.list.length-2]:null,first=e.list[0];
      e.last=last;e.prev=prev;e.chg=prev?Math.round((last.rate-prev.rate)/prev.rate*100):0;
      e.yr=first&&first!==last?Math.round((last.rate-first.rate)/first.rate*100):0;
      return e;
    }).sort((a,b)=>b.chg-a.chg);
  }
  window.hkRateHistory=rateHistory;
  window.openRateHistory=function(){
    let h=rateHistory(),up=h.filter(e=>e.chg>=5);
    modal('hkRateHModal','📈 Lakri aur saman ke rate',`
      ${up.length?`<div class="hk-k2-note" style="background:#fee2e2;color:#991b1b;">⚠️ ${up.map(e=>esc(e.name)+' +'+e.chg+'%').join(', ')} — apne darwazon ke rate badhane ka socha jaye (☰ → Rate Badlein)</div>`:''}
      <table class="hk-dz-tbl" style="margin-top:8px;"><tr><th>Cheez</th><th>Pichla</th><th>Ab</th></tr>
      ${h.map(e=>`<tr><td><b>${esc(e.name)}</b><small>${e.list.slice(-6).map(x=>esc(nice(x.date))+' '+fmtRs(x.rate)).join(' → ')}</small></td><td>${e.prev?fmtRs(e.prev.rate):'—'}</td>
        <td><b style="color:${e.chg>0?'#b91c1c':e.chg<0?'#15803d':'inherit'};">${fmtRs(e.last.rate)}</b>${e.chg?`<small>${e.chg>0?'+':''}${e.chg}%</small>`:''}</td></tr>`).join('')||'<tr><td colspan="3" class="hk-dz-none">Khareed mein rate ke saath cheezein likhein — yahan dikhengi</td></tr>'}</table>`);
  };

  // ════════ 7. Measurement bookings (naap) ════════
  function naap(){return businessProfile.naap||(businessProfile.naap=[]);}
  window.openNaap=function(){
    let list=naap().slice().sort((a,b)=>String(a.date+a.time).localeCompare(String(b.date+b.time)));
    let open=list.filter(x=>!x.done),done=list.filter(x=>x.done).slice(-10).reverse();
    let pOpts=`<option value="">— nayi party / naam likhein —</option>`+parties.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('');
    let row=x=>{let p=x.partyId?getPartyById(x.partyId):null,name=p?p.name:x.name,addr=x.address||(p&&[p.address,p.area].filter(Boolean).join(', '))||'';
      return `<div class="hk-naap ${x.date===today()?'today':''}"><div><b>${esc(name||'')}</b> <small>${esc(nice(x.date))} ${esc(x.time||'')}</small>
        <small>${esc(addr)}${x.phone?' · '+esc(x.phone):''}${x.note?' · '+esc(x.note):''}</small></div>
        <div class="hk-k2-btns" style="margin-top:6px;">${addr?`<button class="btn btn-outline btn-xs" onclick="window.open('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(${JSON.stringify(addr).replace(/"/g,'&quot;')}),'_blank')">📍 Naqsha</button>`:''}
          ${x.done?'':`<button class="btn btn-success btn-xs" onclick="hkNaapDone(${x.id})">✅ Naap le liya → Order</button>`}
          <button class="btn btn-outline btn-xs" onclick="hkNaapDel(${x.id})">🗑</button></div></div>`;};
    modal('hkNaapModal','📏 Naap ki Booking',`
      ${open.map(row).join('')||'<div class="hk-auto-help">Koi booking nahi</div>'}
      <div class="hk-mz-form"><div class="hk-pos-h" style="margin-top:0;">➕ Nayi booking</div>
        <select class="form-select" id="hkNpParty">${pOpts}</select>
        <div class="hk-pe-row" style="margin-top:6px;"><input class="form-input" id="hkNpName" placeholder="Naam (nayi party)"><input class="form-input" id="hkNpPhone" placeholder="Phone"></div>
        <input class="form-input" id="hkNpAddr" placeholder="Pata (ghar / site)" style="margin-top:6px;">
        <div class="hk-pe-row" style="margin-top:6px;"><input class="form-input" type="date" id="hkNpDate" value="${addDays(today(),1)}"><input class="form-input" type="time" id="hkNpTime" value="10:00"></div>
        <input class="form-input" id="hkNpNote" placeholder="Note (maslan: 6 darwaze, upar wali manzil)" style="margin-top:6px;">
        <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:8px;" onclick="hkNaapSave()">💾 Booking save</button></div>
      ${done.length?`<div class="hk-pos-h">✅ Pichle naap</div>${done.map(row).join('')}`:''}`);
  };
  window.hkNaapSave=function(){
    let g=id=>document.getElementById(id)?.value||'';
    let pid=num(g('hkNpParty'))||null,name=g('hkNpName').trim();
    if(!pid&&!name){showToast('⚠️ Party chunein ya naam likhein');return;}
    naap().push({id:newId(),partyId:pid,name,phone:g('hkNpPhone').trim(),address:g('hkNpAddr').trim(),date:g('hkNpDate')||today(),time:g('hkNpTime'),note:g('hkNpNote').trim(),done:false});
    saveAll();openNaap();showToast('✅ Booking ho gayi — us din Home par yaad dahani aayegi');
  };
  window.hkNaapDel=function(id){customConfirm('Yeh booking mita dein?',()=>{businessProfile.naap=naap().filter(x=>x.id!==id);saveAll();openNaap();},{title:'📏 Naap'});};
  window.hkNaapDone=function(id){
    let x=naap().find(y=>y.id===id);if(!x)return;
    let pid=x.partyId;
    if(!pid&&x.name){let p={id:newId(),name:x.name,phone:x.phone||'',area:'',address:x.address||'',openingBalance:0,createdAt:new Date().toISOString()};parties.push(p);pid=p.id;}
    x.done=true;x.partyId=pid;saveAll();renderAll();closeModal('hkNaapModal');
    openOrderModal();setTimeout(()=>{let s=document.getElementById('orderPartyId');if(s){s.value=pid;s.dispatchEvent(new Event('change'));}
      showToast('📏 Ab naap likhein ya 🎤 bolein: "39 ke 5 darwaze"');},80);
  };

  // ════════ 8. Delivery with signature ════════
  window.hkDeliverSign=function(id){
    let o=orders.find(x=>x.id===id);if(!o)return;
    modal('hkSignModal','✍️ Delivery — gahak ke dastakhat',`
      <div class="hk-k2-row"><span>${esc(o.orderNo)} · ${esc(getPartyName(o.partyId))}</span><b>${doorsOf(o)} darwaze</b></div>
      <input class="form-input" id="hkSgName" placeholder="Lene wale ka naam" value="${esc(getPartyName(o.partyId))}" style="margin:8px 0;">
      <canvas id="hkSgPad" class="hk-sign-pad" width="600" height="220"></canvas>
      <div class="hk-k2-btns"><button class="btn btn-outline btn-sm" onclick="hkSignClear()">↺ Saaf</button>
        <button class="btn btn-success btn-sm" onclick="hkSignSave(${o.id})">✅ Mal de diya — rasid bhejein</button></div>
      <p class="hk-auto-help">Dastakhat sirf rasid ki tasveer mein jate hain; app mein naam aur waqt likha rehta hai.</p>`);
    let c=document.getElementById('hkSgPad'),g=c.getContext('2d'),draw=false,last=null;
    g.lineWidth=3.2;g.lineCap='round';g.strokeStyle='#0f2347';c._ink=false;
    let pos=e=>{let r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];};
    c.onpointerdown=e=>{draw=true;last=pos(e);c.setPointerCapture&&c.setPointerCapture(e.pointerId);};
    c.onpointermove=e=>{if(!draw)return;let p=pos(e);g.beginPath();g.moveTo(last[0],last[1]);g.lineTo(p[0],p[1]);g.stroke();last=p;c._ink=true;};
    c.onpointerup=c.onpointercancel=()=>{draw=false;};
  };
  window.hkSignClear=()=>{let c=document.getElementById('hkSgPad');c.getContext('2d').clearRect(0,0,c.width,c.height);c._ink=false;};
  window.hkSignSave=function(id){
    let o=orders.find(x=>x.id===id),c=document.getElementById('hkSgPad');if(!o||!c)return;
    if(!c._ink){showToast('⚠️ Pehle dastakhat karwayein');return;}
    let name=document.getElementById('hkSgName').value.trim(),sig=c.toDataURL('image/png');
    o.status='delivered';stamp(o,'delivered');o.deliveredTo=name;o.deliveredAt=new Date().toISOString();o.updatedAt=o.deliveredAt;
    saveAll();renderAll();closeModal('hkSignModal');
    let p=getPartyById(o.partyId)||{},due=Math.max(0,num(o.orderTotal)-getOrderTotalPaid(o));
    let html=(window.hkBillCard?hkBillCard('🚚 Delivery Rasid',[['Order',esc(o.orderNo),true],['Gahak',esc(p.name||'')],['Darwaze',String(doorsOf(o))],['Liya',esc(name)],['Waqt',new Date().toLocaleString('en-PK',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})]],due>=1?['Baqi raqam',fmtRs(due)]:['Hisaab','Saaf ✅'],'Mal sahi halat mein mil gaya'):'')
      .replace(/(<div style="font-size:11px;color:#b0b9c6;)/,`<div style="text-align:center;margin-top:10px;"><img src="${sig}" style="width:260px;border-bottom:1px solid #cbd5e1;"><div style="font-size:11px;color:#64748b;">Dastakhat</div></div>$1`);
    share(html,o.orderNo+'-delivery',p.phone,`${o.orderNo} — mal de diya ✅${due>=1?'\nBaqi: '+fmtRs(due):''}`);
    showToast('✅ Delivered — rasid ban rahi hai');
  };

  // ════════ 9. Weekly backup to Drive / email ════════
  const BK='hk_weekly_backup';
  window.hkSendBackup=async function(){
    let data=JSON.stringify({app:'HK Wood Doors ERP',exportedAt:new Date().toISOString(),version:1,data:getDataSnapshot()});
    let name=`HK-Doors-Backup-${today()}.json`;
    try{
      let P=window.hkNative&&window.Capacitor&&Capacitor.Plugins;
      if(P&&P.Filesystem&&P.Share){
        let f=await P.Filesystem.writeFile({path:name,data:btoa(unescape(encodeURIComponent(data))),directory:'CACHE'});
        await P.Share.share({title:name,text:'HK Doors ka hafta-war backup',files:[f.uri],dialogTitle:'Google Drive ya Email chunein'});
      }else{
        let file=new File([data],name,{type:'application/json'});
        if(navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({files:[file],title:name});
        else{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=name;a.click();showToast('⬇️ Backup file download ho gayi — Drive par upload kar dein');}
      }
      try{localStorage.setItem(BK,today());}catch(e){}
      if(window.renderHome)renderHome();
      return true;
    }catch(e){if(e&&e.name!=='AbortError')showToast('⚠️ Backup nahi bhej saka');return false;}
  };
  function backupDue(){let l='';try{l=localStorage.getItem(BK)||'';}catch(e){}return !l||daysBetween(l,today())>=7;}

  // ════════ 11. Monthly report picture ════════
  function monthStats(key){
    let inM=d=>String(d||'').startsWith(key);
    let os=orders.filter(o=>inM(o.date));
    let sale=os.reduce((s,o)=>s+num(o.orderTotal),0);
    let got=0;orders.forEach(o=>(o.payments||[]).forEach(p=>{if(inM(p.date))got+=num(p.amount);}));parties.forEach(p=>(p.partyPayments||[]).forEach(x=>{if(inM(x.date))got+=num(x.amount);}));
    let exp=expenses.filter(e=>inM(e.date)).reduce((s,e)=>s+num(e.amount),0);
    let lab=labours.filter(l=>inM(l.date)).reduce((s,l)=>s+num(l.totalCost),0);
    let profit=os.reduce((s,o)=>s+(window.hkOrderProfit?hkOrderProfit(o).profit:0),0)-exp;
    let top=new Map();os.forEach(o=>top.set(o.partyId,(top.get(o.partyId)||0)+num(o.orderTotal)));
    top=[...top.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([pid,v])=>getPartyName(pid)+' '+fmtRs(v));
    return {key,orders:os.length,doors:os.reduce((s,o)=>s+doorsOf(o),0),sale,got,exp,lab,profit,top};
  }
  window.hkMonthStats=monthStats;
  window.openMonthReport=function(key){
    let d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);
    key=key||iso(d).slice(0,7);
    let s=monthStats(key),name=new Date(key+'-01T00:00:00').toLocaleDateString('en-PK',{month:'long',year:'numeric'});
    let html=window.hkBillCard?hkBillCard('📊 Mahana report — '+name,[['Orders',s.orders+' ('+s.doors+' darwaze)',true],['Sale',fmtRs(s.sale)],['Wasooli',fmtRs(s.got)],['Kharcha',fmtRs(s.exp)],['Mazdoori',fmtRs(s.lab)],['Sab se bare gahak',esc(s.top.join(', ')||'—')]],['Munafa (andaza)',fmtRs(s.profit)]):'';
    modal('hkMonthModal','📊 Mahana Report',`<div class="hk-k3-chips" style="margin-bottom:8px;">${[1,2,3].map(k=>{let x=new Date();x.setDate(1);x.setMonth(x.getMonth()-k+1);let kk=iso(x).slice(0,7);return `<button class="${kk===key?'on':''}" onclick="openMonthReport('${kk}')">${x.toLocaleDateString('en-PK',{month:'short'})}</button>`;}).join('')}</div>
      <div class="hk-month-prev">${html}</div>
      <button class="btn btn-gold" style="width:100%;justify-content:center;margin-top:8px;" onclick="hkShareMonth('${key}')">💬 WhatsApp / Save</button>`);
    window._hkMonthHtml=html;
  };
  window.hkShareMonth=key=>share(window._hkMonthHtml,'Report-'+key,'',`${businessProfile.name||''} — ${key} ki report`);

  // ════════ 13. Slow payers ════════
  function habit(p){
    let bal=getPartyBalance(p),last='';
    getPartyOrders(p.id).forEach(o=>(o.payments||[]).forEach(x=>{if(String(x.date)>last)last=String(x.date);}));
    (p.partyPayments||[]).forEach(x=>{if(String(x.date)>last)last=String(x.date);});
    let oldest='';getPartyOrders(p.id).forEach(o=>{if(num(o.orderTotal)-getOrderTotalPaid(o)>=1&&(!oldest||String(o.date)<oldest))oldest=String(o.date);});
    let since=last?daysBetween(last,today()):null,age=oldest?daysBetween(oldest,today()):null;
    let slow=bal>=1&&((since!==null&&since>60)||(since===null&&age!==null&&age>60)||(age!==null&&age>90));
    return {bal,last,since,age,slow};
  }
  window.hkPayHabit=habit;
  window.openSlowPayers=function(){
    let l=parties.map(p=>({p,h:habit(p)})).filter(x=>x.h.slow).sort((a,b)=>b.h.bal-a.h.bal);
    modal('hkSlowModal','⏰ Der se dene wale',`
      <p class="hk-auto-help">Jin par baqaya hai aur 2 mahine se payment nahi aayi (ya 3 mahine purana bill baqi hai).</p>
      ${l.map(({p,h})=>`<div class="hk-naap"><div><b>${esc(p.name)}</b> <b style="color:#b91c1c;float:right;">${fmtRs(h.bal)}</b>
        <small>${h.last?'Aakhri payment '+h.since+' din pehle':'Kabhi payment nahi aayi'}${h.age?' · purana bill '+h.age+' din':''}</small></div>
        <div class="hk-k2-btns" style="margin-top:6px;"><button class="btn btn-outline btn-xs" onclick="closeModal('hkSlowModal');openPartyLedger(${p.id})">📖 Khata</button>${p.phone?`<button class="btn btn-gold btn-xs" onclick="sendWhatsAppReminder(${p.id})">💬 Yaad dahani</button>`:''}</div></div>`).join('')||'<div class="hk-k2-v hk-k2-zero">✅ Koi bhi der se nahi</div>'}`);
  };
  // Warning on a new order for such a customer.
  document.addEventListener('change',e=>{
    if(e.target&&e.target.id==='orderPartyId'){
      let p=getPartyById(parseInt(e.target.value)),w=document.getElementById('hkSlowWarn');
      if(!w){e.target.insertAdjacentHTML('afterend','<small id="hkSlowWarn" class="hk-slow-warn"></small>');w=document.getElementById('hkSlowWarn');}
      let h=p&&habit(p);
      w.innerHTML=h&&h.slow?`⚠️ ${esc(p.name)} ka ${fmtRs(h.bal)} baqi hai — ${h.last?'aakhri payment '+h.since+' din pehle':'kabhi payment nahi aayi'}. Advance zaroor lein.`:'';
    }
  },true);

  // ════════ 15. Delivery route ════════
  window.openRoute=function(){
    let t=today();
    let list=orders.filter(o=>o.status!=='delivered'&&(o.status==='ready'||(o.deliveryDate&&o.deliveryDate<=t)));
    let stops=list.map(o=>{let p=getPartyById(o.partyId)||{};return {o,p,addr:[p.address,p.area].filter(Boolean).join(', '),due:Math.max(0,num(o.orderTotal)-getOrderTotalPaid(o))};});
    let withAddr=stops.filter(s=>s.addr);
    let map=withAddr.length?'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(withAddr[withAddr.length-1].addr)+(withAddr.length>1?'&waypoints='+encodeURIComponent(withAddr.slice(0,-1).map(s=>s.addr).join('|')):''):'';
    window._hkRouteText=`*${businessProfile.name||'HK Doors'} — aaj ki delivery*\n`+stops.map((s,i)=>`${i+1}. ${s.p.name||''} (${s.o.orderNo}, ${doorsOf(s.o)} darwaze)${s.p.phone?' · '+s.p.phone:''}\n   ${s.addr||'pata nahi'}${s.due>=1?'\n   Wasool karne: '+fmtRs(s.due):''}`).join('\n')+(map?`\n\nNaqsha: ${map}`:'');
    window._hkRouteMap=map;
    modal('hkRouteModal','🚚 Aaj ki Delivery ka Rasta',`
      ${stops.map((s,i)=>`<div class="hk-naap"><div><b>${i+1}. ${esc(s.p.name||'')}</b> <small>${esc(s.o.orderNo)} · ${doorsOf(s.o)} darwaze${s.due>=1?' · wasool '+fmtRs(s.due):''}</small><small>${s.addr?esc(s.addr):'<span style="color:#b91c1c;">Pata nahi likha — party mein pata daalein</span>'}</small></div></div>`).join('')||'<div class="hk-auto-help">Aaj koi delivery nahi (Tayyar ya aaj ke orders yahan aate hain)</div>'}
      ${stops.length?`<div class="hk-k2-btns">${map?'<button class="btn btn-primary btn-sm" onclick="window.open(window._hkRouteMap,\'_blank\')">🗺 Naqsha kholein</button>':''}
        <button class="btn btn-gold btn-sm" onclick="window.open('https://wa.me/?text='+encodeURIComponent(window._hkRouteText),'_blank')">💬 Driver ko bhejein</button></div>`:''}`);
  };

  // ════════ Order screen buttons; Home notes; menu ════════
  let vo=window.viewOrderDetail;
  window.viewOrderDetail=function(id){
    let r=vo.apply(this,arguments);
    try{
      let body=document.getElementById('orderDetailContent'),o=orders.find(x=>x.id===id);
      document.getElementById('hkOrderTools')?.remove();
      if(body&&o)(document.getElementById('hkProfitCard')||body.lastElementChild)?.insertAdjacentHTML('afterend',`<div class="hk-k2-btns" id="hkOrderTools">
        <button class="btn btn-outline btn-sm" onclick="hkJobCard(${o.id})">🧾 Kaarigar ko job card</button>
        ${o.status!=='delivered'?`<button class="btn btn-success btn-sm" onclick="closeModal('orderDetailModal');hkDeliverSign(${o.id})">✍️ Delivery + dastakhat</button>`:`<small class="hk-auto-help">✅ Diya${o.deliveredTo?' — '+esc(o.deliveredTo):''}${o.deliveredAt?' · '+esc(new Date(o.deliveredAt).toLocaleString('en-PK',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})):''}</small>`}</div>`);
    }catch(e){}
    return r;
  };
  (window.hkAttentionSources=window.hkAttentionSources||[]).push(()=>{
    let out=[],t=today(),owner=!(window.hkIsStaff&&hkIsStaff());
    naap().filter(x=>!x.done&&x.date<=addDays(t,1)).forEach(x=>out.push({icon:'📏',tone:x.date<=t?'warn':'info',text:`Naap: ${x.partyId?getPartyName(x.partyId):x.name} — ${nice(x.date)} ${x.time||''}`,go:'openNaap()'}));
    let p=plan();if(p.rows.some(r=>r.late))out.push({icon:'🏭',tone:'bad',text:`${p.rows.filter(r=>r.late).length} order waqt par nahi ho payenge — kaam ka bojh dekhein`,go:'openWorkload()'});
    if(owner){
      if(backupDue())out.push({icon:'🔐',tone:'info',text:'Is hafte ka backup Drive / Email par bhejein',go:'hkSendBackup()'});
      if(new Date().getDate()<=3)out.push({icon:'📊',tone:'info',text:'Pichle mahine ki report tayyar hai',go:'openMonthReport()'});
      let z=businessProfile.zakat&&businessProfile.zakat.date;
      if(z){let next=t.slice(0,4)+z.slice(4);if(next<t)next=(+t.slice(0,4)+1)+z.slice(4);let dd=daysBetween(t,next);if(dd<=7)out.push({icon:'🌙',tone:'info',text:`Zakat ki tareekh ${dd<=0?'aaj':dd+' din mein'}`,go:'openZakat()'});}
      cheques.filter(c=>c.status==='bounced'&&c.bouncedDate&&daysBetween(c.bouncedDate,t)<=30).forEach(c=>out.push({icon:'❌',tone:'bad',text:`Bounce cheque: ${getPartyName(c.partyId)} — raqam phir baqi`,amt:num(c.amount),go:`openPartyLedger(${c.partyId})`}));
    }
    return out;
  });
  document.addEventListener('hk:ready',()=>{
    const add=(id,icon,label,fn,after)=>{if(document.getElementById(id))return;let a=document.querySelector(after);if(a)a.insertAdjacentHTML('afterend',`<button class="drawer-item" id="${id}" onclick="${fn};closeDrawer();"><span class="t-icon">${icon}</span>${label}</button>`);};
    add('hkWlBtn','🏭','Kaam ka Bojh','openWorkload()','.drawer-item[data-tab="tabProduction"]');
    add('hkNaapBtn','📏','Naap ki Booking','openNaap()','.drawer-item[data-tab="tabOrders"]');
    add('hkRouteBtn','🚚','Delivery ka Rasta','openRoute()','.drawer-item[data-tab="tabOrders"]');
    add('hkSlowBtn','⏰','Der se dene wale','openSlowPayers()','.drawer-item[data-tab="tabKhata"]');
    add('hkZakatBtn','🌙','Zakat','openZakat()','.drawer-item[data-tab="tabBankBook"]');
    add('hkMonthBtn','📊','Mahana Report','openMonthReport()','.drawer-item[data-tab="tabReports"]');
    add('hkRateHBtn','📈','Rate ka Record','openRateHistory()','.drawer-item[data-tab="tabPurchases"]');
    add('hkBkBtn','🔐','Backup Drive par','hkSendBackup()','.drawer-item[onclick*="openDataSafety"]');
  });
})();
