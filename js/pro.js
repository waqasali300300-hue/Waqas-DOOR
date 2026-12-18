// HK Wood Doors ERP — profit, warnings, installments, ready messages, photos,
// spoken summary and shortcuts
//   1. 💰 Har order ka munafa: bill − lakri − mazdoori (asli, warna andaza) −
//      hardware, in the order screen and in one list (losses on top).
//   2. ⚠️ Kam rate: the order form marks a line that sells below its cost and
//      asks before saving an order that loses money.
//   3. 📅 Supplier ki qist: a plan (har mahine / har hafte), next date, how many
//      are left and when it ends; a note on Home when one is due.
//   4. 📦 Tayyar ka paigham: when an order turns "ready", one tap sends the
//      customer a picture with what is still due.
//   5. 📸 Kaam ki tasveer: take a photo from the order and send it to the
//      customer with the order details (the photo is not stored).
//   6. 🔊 Hisaab sunao: the day's summary, shown and spoken.
//   7. Shortcuts: long-press the app icon → Bolo / Naya order / Payment / Kul
//      hisaab (APK and installed web app).
// Karigar dues in Kul Hisaab live in khata2.js.
(function(){
  function num(v){return parseFloat(v)||0;}
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  function today(){let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function banner(html,cls,btns){if(window.hkVoiceBanner)return hkVoiceBanner(html,cls||'ok',btns||[]);showToast(html.replace(/<[^>]+>/g,''));}

  // ════════ 1. Profit of each order ════════
  function cost(o,labBy){
    let wood=num(o.totalWoodCost)||(o.doors||[]).reduce((s,d)=>s+(typeof getDoorWoodCost==='function'?getDoorWoodCost(d):0),0);
    let real=labBy?(labBy.get(o.id)||0):labours.filter(l=>l.orderId===o.id).reduce((s,l)=>s+num(l.totalCost),0);
    let plan=(o.doors||[]).reduce((s,d)=>s+num(d.labourPerDoor),0)||num(o.totalLabour);
    let lab=real||plan;
    let hw=num(o.materialCost);
    let bill=num(o.orderTotal);
    let profit=bill-wood-lab-hw;
    return {bill,wood,lab,labReal:!!real,hw,profit,margin:bill?Math.round(profit/bill*100):0,noWood:!wood&&(o.doors||[]).length>0};
  }
  window.hkOrderProfit=o=>cost(o);
  let origView=window.viewOrderDetail;
  window.viewOrderDetail=function(id){
    let r=origView.apply(this,arguments);
    try{
      let o=orders.find(x=>x.id===id),body=document.getElementById('orderDetailContent');
      document.getElementById('hkProfitCard')?.remove();
      if(o&&body){
        let staff=window.hkIsStaff&&hkIsStaff();
        let c=cost(o);
        let row=(l,v,sign,cls)=>`<div class="hk-k2-row ${cls||''}"><span>${l}</span><b>${sign}${fmtRs(v)}</b></div>`;
        let card=`<div class="hk-k2" id="hkProfitCard"><div class="hk-k2-title">${staff?'📦 Gahak ko batayein':'💰 Is order ka munafa'}</div>
          ${staff?'':`${row('🧾 Bill',c.bill,'')}${row('🪵 Lakri',c.wood,'− ')}${row('👷 Mazdoori'+(c.labReal?'':' (andaza)'),c.lab,'− ')}${c.hw?row('🔩 Hardware',c.hw,'− '):''}
          <div class="hk-k2-v ${c.profit>=0?'hk-k2-zero':'hk-k2-due'}"><div>${c.profit>=0?'Munafa':'⚠️ Nuksan'} · ${c.margin}%</div><div class="hk-k2-amt">${fmtRs(Math.abs(c.profit))}</div></div>
          ${c.noWood?'<div class="hk-k2-note">Lakri ka rate nahi laga — Wood Stock mein rate likhein to munafa sahi aayega</div>':''}`}
          <div class="hk-k2-btns">${(getPartyById(o.partyId)||{}).phone?`<button class="btn btn-gold btn-sm" onclick="hkSendReady(${o.id})">📦 Tayyar ka paigham</button>`:''}
            <button class="btn btn-outline btn-sm" onclick="hkWorkPhoto(${o.id})">📸 Kaam ki tasveer bhejein</button></div></div>`;
        // The small "Net profit" box at the top shows the same figure (hidden for staff).
        body.querySelectorAll('.stat-card').forEach(sc=>{
          if(/net profit/i.test(sc.querySelector('.lbl')?.textContent||'')){
            if(staff)sc.style.display='none';
            else{let n=sc.querySelector('.num');if(n){n.textContent=fmtRs(c.profit);n.style.color=c.profit>=0?'#15803d':'#b91c1c';}}
          }
        });
        let anchor=[...body.children].find(e=>/Payment History/.test(e.textContent||''));
        if(anchor)anchor.insertAdjacentHTML('beforebegin',card);else body.insertAdjacentHTML('beforeend',card);
      }
    }catch(e){console.warn('profit card',e);}
    return r;
  };
  window.openOrderProfit=function(range){
    range=range||'month';
    let t=today(),from=range==='month'?t.slice(0,7)+'-01':range==='year'?t.slice(0,4)+'-01-01':'0000';
    let labBy=new Map();labours.forEach(l=>labBy.set(l.orderId,(labBy.get(l.orderId)||0)+num(l.totalCost)));
    let list=orders.filter(o=>String(o.date||'')>=from).map(o=>({o,c:cost(o,labBy)})).sort((a,b)=>a.c.profit-b.c.profit);
    let T=k=>list.reduce((s,x)=>s+x.c[k],0);
    let m=document.getElementById('hkOpModal');
    if(!m){m=document.createElement('div');m.className='modal';m.id='hkOpModal';
      m.innerHTML=`<div class="modal-box" style="max-width:620px;"><div class="modal-head"><span>💰 Har order ka munafa</span> <button class="modal-close" onclick="closeModal('hkOpModal')">✕</button></div><div class="modal-body" id="hkOpB"></div></div>`;
      document.body.appendChild(m);}
    let loss=list.filter(x=>x.c.profit<0);
    document.getElementById('hkOpB').innerHTML=`
      <div class="hk-k3-chips" style="margin-bottom:8px;">${[['month','Is mahina'],['year','Is saal'],['all','Sab']].map(([k,l])=>`<button class="${k===range?'on':''}" onclick="openOrderProfit('${k}')">${l}</button>`).join('')}</div>
      <div class="hk-k3-sum">
        <div class="hk-k3-tile aaye"><small>🧾 Bill (${list.length})</small><b>${fmtRs(T('bill'))}</b></div>
        <div class="hk-k3-tile dene"><small>🪵+👷 Kharcha</small><b>${fmtRs(T('wood')+T('lab')+T('hw'))}</b></div>
        <div class="hk-k3-tile ${T('profit')>=0?'aaye':'lene'}"><small>💰 Munafa</small><b>${fmtRs(T('profit'))}</b></div>
      </div>
      ${loss.length?`<div class="hk-k2-v hk-k2-due" style="margin-top:0;">⚠️ ${loss.length} order nuksan mein — kul ${fmtRs(-loss.reduce((s,x)=>s+x.c.profit,0))}</div>`:''}
      <table class="hk-dz-tbl" style="margin-top:10px;"><tr><th>Order</th><th>Bill</th><th>Munafa</th></tr>
      ${list.map(({o,c})=>`<tr onclick="closeModal('hkOpModal');viewOrderDetail(${o.id})" style="cursor:pointer;"><td><b>${esc(o.orderNo)}</b><small>${esc(getPartyName(o.partyId))} · ${esc(o.date||'')}${c.noWood?' · lakri rate nahi':''}</small></td>
        <td>${fmtRs(c.bill)}</td><td><b style="color:${c.profit>=0?'#15803d':'#b91c1c'};">${fmtRs(c.profit)}</b><small>${c.margin}%</small></td></tr>`).join('')||'<tr><td colspan="3" class="hk-dz-none">Is waqt koi order nahi</td></tr>'}</table>`;
    if(!m.classList.contains('open'))openModal('hkOpModal');
  };

  // ════════ 2. Selling below cost ════════
  function formLoss(){
    let a=window.hkAutoCfg?hkAutoCfg():{materials:[]};
    let doors=currentOrderDoors.reduce((s,d)=>s+(num(d.qty)||1),0)||1;
    let mat=(a.materials||[]).reduce((s,m)=>{let i=inventory.find(x=>String(x.id)===String(m.invId));return s+(i?num(m.perDoor)*doors*num(i.cost):0);},0);
    let lines=currentOrderDoors.map((d,i)=>{
      let amt=num(d.doorAmount),c=getDoorWoodCost(d)+num(d.labourPerDoor)+mat*(num(d.qty)||1)/doors;
      return {i,size:String(d.size||'').trim(),amt,cost:c,loss:amt>0&&amt<c-0.5?c-amt:0};
    });
    let amt=lines.reduce((s,x)=>s+x.amt,0),total=lines.reduce((s,x)=>s+x.cost,0);
    return {lines,amt,profit:amt-total};
  }
  window.hkOrderLoss=formLoss;
  let origTotals=window.updateOrderTotals;
  window.updateOrderTotals=function(){
    let r=origTotals.apply(this,arguments);
    try{
      let f=formLoss(),box=document.getElementById('hkOrderTotalsExtra');
      document.querySelectorAll('.hk-loss-line').forEach(e=>e.classList.remove('hk-loss-line'));
      f.lines.filter(x=>x.loss).forEach(x=>{let inp=document.getElementById('doorSize_'+x.i);let card=inp&&(inp.closest('.door-row'));if(card)card.classList.add('hk-loss-line');});
      let w=document.getElementById('hkLossWarn');
      let bad=f.lines.filter(x=>x.loss);
      let html=bad.length?`⚠️ <b>Kam rate:</b> ${bad.map(x=>`${esc(x.size||'Darwaza #'+(x.i+1))} par ${fmtRs(x.loss)} nuksan`).join(' · ')}`:(f.amt>0&&f.profit<0?`⚠️ Is order par <b>${fmtRs(-f.profit)}</b> nuksan`:'');
      if(box){if(!w){box.insertAdjacentHTML('afterend','<div id="hkLossWarn" class="hk-loss-warn"></div>');w=document.getElementById('hkLossWarn');}w.innerHTML=html;w.hidden=!html;}
    }catch(e){}
    return r;
  };
  let origSave=window.saveOrder;
  window.saveOrder=function(){
    let f;try{f=formLoss();}catch(e){f={amt:0,profit:0};}
    if(f.amt>0&&f.profit<-0.5&&!window._hkNoLossAsk){
      let args=arguments,self=this;
      customConfirm(`Is order par ${fmtRs(-f.profit)} ka nuksan ho raha hai (rate lagat se kam hai). Phir bhi save karein?`,()=>{window._hkNoLossAsk=true;try{origSave.apply(self,args);}finally{window._hkNoLossAsk=false;}},{title:'⚠️ Kam rate',okText:'Haan, save karo'});
      return;
    }
    return origSave.apply(this,arguments);
  };

  // ════════ 3. Supplier installments ════════
  function nextDue(p,from){
    let d=new Date((from||today())+'T00:00:00');
    if(p.freq==='week'){let want=num(p.day)%7;while(d.getDay()!==want)d.setDate(d.getDate()+1);return iso(d);}
    let day=Math.min(28,Math.max(1,num(p.day)||1));
    let x=new Date(d.getFullYear(),d.getMonth(),day);if(x<d)x=new Date(d.getFullYear(),d.getMonth()+1,day);
    return iso(x);
  }
  function periodStart(p){
    let d=new Date(today()+'T00:00:00');
    if(p.freq==='week'){d.setDate(d.getDate()-6);return iso(d);}
    return today().slice(0,7)+'-01';
  }
  function planInfo(s){
    let p=s.plan;if(!p||!num(p.amount))return null;
    let bal=Math.max(0,hkSupplierBalance(s)),left=Math.ceil(bal/num(p.amount));
    let paid=(s.payments||[]).filter(x=>String(x.date)>=periodStart(p)).reduce((t,x)=>t+num(x.amount),0);
    let done=paid>=num(p.amount)-0.5;
    let next=nextDue(p);
    if(done){let d=new Date(next+'T00:00:00');if(p.freq==='week')d.setDate(d.getDate()+7);else d.setMonth(d.getMonth()+1);next=nextDue(p,iso(d));}
    let end=new Date(next+'T00:00:00');
    if(left>1){if(p.freq==='week')end.setDate(end.getDate()+7*(left-1));else end.setMonth(end.getMonth()+left-1);}
    let days=Math.round((new Date(next+'T00:00:00')-new Date(today()+'T00:00:00'))/864e5);
    return {p,bal,left,paid,done,next,days,end:iso(end)};
  }
  window.hkPlanInfo=planInfo;
  const WD=['Itwar','Peer','Mangal','Budh','Jumeraat','Juma','Hafta'];
  function when(i){return i.days<=0?'aaj':i.days===1?'kal':i.days+' din mein';}
  let origSup=window.openSupplierLedger;
  window.openSupplierLedger=function(id){
    let r=origSup.apply(this,arguments);
    try{
      let s=suppliers.find(x=>x.id===id),k2=document.getElementById('hkSupK2');if(!s||!k2)return r;
      document.getElementById('hkPlanCard')?.remove();
      let i=planInfo(s);
      k2.insertAdjacentHTML('afterend',`<div class="hk-k2" id="hkPlanCard"><div class="hk-k2-title">📅 Qist ka plan</div>
        ${i?`<div class="hk-k2-row"><span>Qist</span><b>${fmtRs(i.p.amount)} · ${i.p.freq==='week'?'har '+WD[num(i.p.day)%7]:'har mahine '+i.p.day+' tareekh'}</b></div>
          <div class="hk-k2-row"><span>${i.done?'✅ Is '+(i.p.freq==='week'?'hafte':'mahine')+' ki qist di':'Agli qist'}</span><b>${esc(i.next)} (${when(i)})</b></div>
          <div class="hk-k2-row"><span>Baqi qistein</span><b>${i.left} · aakhri ${esc(i.end)}</b></div>
          <div class="hk-k2-btns"><button class="btn btn-success btn-sm" onclick="openSupplierPayment(${s.id});setTimeout(()=>{let a=document.getElementById('supPayAmt');if(a)a.value=${Math.round(Math.min(i.p.amount,i.bal))};},60)">💵 Qist di</button>
            <button class="btn btn-outline btn-sm" onclick="hkPlanForm(${s.id})">✏️ Badlein</button></div>`
          :`<p class="hk-auto-help">Har mahine ya har hafte kitna dena hai — likh dein, tareekh par Home par yaad dahani aayegi aur pata chalega kab tak khatam hoga.</p>
          <button class="btn btn-primary btn-sm" onclick="hkPlanForm(${s.id})">📅 Qist plan banayein</button>`}
        <div id="hkPlanForm"></div></div>`);
    }catch(e){console.warn('plan',e);}
    return r;
  };
  window.hkPlanForm=function(id){
    let s=suppliers.find(x=>x.id===id),p=s.plan||{amount:'',freq:'month',day:1};
    document.getElementById('hkPlanForm').innerHTML=`<div class="hk-ss-grid" style="margin-top:8px;">
      <label>Qist ki raqam<input class="form-input" type="number" id="hkPlAmt" value="${p.amount||''}" placeholder="maslan 500000"></label>
      <label>Kab<select class="form-select" id="hkPlFreq" onchange="hkPlanForm2()"><option value="month" ${p.freq!=='week'?'selected':''}>Har mahine</option><option value="week" ${p.freq==='week'?'selected':''}>Har hafte</option></select></label>
      <label id="hkPlDayL">Tareekh / din<select class="form-select" id="hkPlDay"></select></label></div>
      <div class="hk-k2-btns"><button class="btn btn-primary btn-sm" onclick="hkPlanSave(${id})">💾 Save</button>${s.plan?`<button class="btn btn-outline btn-sm" onclick="hkPlanSave(${id},true)">🗑 Plan hatayein</button>`:''}</div>`;
    window.hkPlanForm2=()=>{let f=document.getElementById('hkPlFreq').value,sel=document.getElementById('hkPlDay');
      sel.innerHTML=f==='week'?WD.map((w,k)=>`<option value="${k}" ${String(k)===String(p.day)?'selected':''}>${w}</option>`).join(''):Array.from({length:28},(_,k)=>`<option ${k+1==p.day?'selected':''}>${k+1}</option>`).join('');};
    hkPlanForm2();
  };
  window.hkPlanSave=function(id,remove){
    let s=suppliers.find(x=>x.id===id);if(!s)return;
    if(remove)delete s.plan;
    else{
      let amount=num(document.getElementById('hkPlAmt').value);if(amount<=0){showToast('⚠️ Qist ki raqam likhein');return;}
      s.plan={amount,freq:document.getElementById('hkPlFreq').value,day:num(document.getElementById('hkPlDay').value)};
    }
    s.updatedAt=new Date().toISOString();saveAll();renderAll();openSupplierLedger(id);
    showToast(remove?'🗑 Plan hata diya':'✅ Qist plan save');
  };
  (window.hkAttentionSources=window.hkAttentionSources||[]).push(()=>{
    let out=[];
    suppliers.forEach(s=>{let i=planInfo(s);if(i&&!i.done&&i.bal>=1&&i.days<=2)out.push({icon:'📅',tone:i.days<=0?'bad':'warn',text:`${s.name} ki qist ${when(i)}`,amt:Math.min(i.p.amount,i.bal),go:`openSupplierLedger(${s.id})`});});
    return out;
  });

  // ════════ 4. "Order is ready" message ════════
  function readyCard(o){
    let p=getPartyById(o.partyId)||{},paid=getOrderTotalPaid(o),due=Math.max(0,num(o.orderTotal)-paid);
    let n=(o.doors||[]).reduce((s,d)=>s+num(d.qty),0);
    return window.hkBillCard?hkBillCard('✅ Aap ka order tayyar hai',[['Order',esc(o.orderNo),true],['Gahak',esc(p.name||'')],['Darwaze',String(n)],['Kul bill',fmtRs(o.orderTotal)],['Wasool',fmtRs(paid)]],due>=1?['Baqi raqam',fmtRs(due)]:['Hisaab','Saaf ✅'],'Dukaan se le jayein ya delivery ka waqt batayein. Shukriya!'):`<div>${esc(o.orderNo)}</div>`;
  }
  window.hkSendReady=function(id){
    let o=orders.find(x=>x.id===id),p=o&&getPartyById(o.partyId);if(!o)return;
    let due=Math.max(0,num(o.orderTotal)-getOrderTotalPaid(o));
    let cap=`Assalam-o-Alaikum ${p?p.name:''},\nAap ka order ${o.orderNo} tayyar hai ✅${due>=1?`\nBaqi raqam: ${fmtRs(due)}`:''}\n${businessProfile.name||''}`;
    if(window.hkShareImage)hkShareImage(readyCard(o),o.orderNo+'-tayyar',p&&p.phone,cap,600);
    o.readyMsgAt=new Date().toISOString();saveAll();
  };
  function offerReady(o){
    let p=getPartyById(o.partyId);
    if(!o||!p||!p.phone||o.readyMsgAt)return;
    setTimeout(()=>banner(`📦 ${esc(o.orderNo)} tayyar — ${esc(p.name)} ko batayein?`,'ok',[['💬 Tasveer bhejein',`hkSendReady(${o.id})`]]),300);
  }
  let origStatus=window.updateOrderStatus;
  window.updateOrderStatus=function(id,status){
    let o=orders.find(x=>x.id===id),was=o&&o.status;
    let r=origStatus.apply(this,arguments);
    if(o&&status==='ready'&&was!=='ready')offerReady(o);
    return r;
  };
  let origSave2=window.saveOrder;
  window.saveOrder=function(){
    let edit=typeof editingOrderId!=='undefined'?editingOrderId:null,o=edit&&orders.find(x=>x.id===edit),was=o&&o.status;
    let r=origSave2.apply(this,arguments);
    try{let now=edit?orders.find(x=>x.id===edit):null;if(now&&now.status==='ready'&&was!=='ready')offerReady(now);}catch(e){}
    return r;
  };

  // ════════ 5. Photo of the work to the customer ════════
  window.hkWorkPhoto=function(id){
    let o=orders.find(x=>x.id===id);if(!o)return;
    let inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.capture='environment';
    inp.onchange=()=>{
      let f=inp.files&&inp.files[0];if(!f)return;
      let rd=new FileReader();
      rd.onload=()=>{
        let img=new Image();
        img.onload=()=>{
          // Shrink big phone photos so the picture is quick to make and send.
          let w=Math.min(1000,img.width),h=Math.round(img.height*w/img.width),c=document.createElement('canvas');c.width=w;c.height=h;
          c.getContext('2d').drawImage(img,0,0,w,h);
          let src=c.toDataURL('image/jpeg',0.82),p=getPartyById(o.partyId)||{};
          const ST={pending:'Shuru',cutting:'Cutting',assembly:'Jor ho raha hai',polishing:'Polish ho raha hai',ready:'Tayyar ✅',delivered:'Diya ja chuka'};
          let html=(window.hkBillCard?hkBillCard('📸 Aap ke order ka kaam',[['Order',esc(o.orderNo),true],['Gahak',esc(p.name||'')],['Kaam',ST[o.status||'pending']||esc(o.status||'')]],null,'Koi tabdeeli chahiye ho to batayein. Shukriya!'):'<div></div>')
            .replace('<div style="padding:18px 22px 20px;">',`<img src="${src}" style="width:600px;display:block;"><div style="padding:18px 22px 20px;">`);
          if(window.hkShareImage)hkShareImage(html,o.orderNo+'-kaam',p.phone,`${o.orderNo} — aap ke darwazon ka kaam (${ST[o.status||'pending']||''})`,600);
        };
        img.src=rd.result;
      };
      rd.readAsDataURL(f);
    };
    inp.click();
  };

  // ════════ 6. The day's summary, spoken ════════
  function summary(){
    let t=today(),open=orders.filter(o=>(o.status||'pending')!=='delivered');
    let due=open.filter(o=>o.deliveryDate&&o.deliveryDate<=t);
    let inn=0,out=0;bankTransactions.forEach(x=>{if(x.date===t){if(x.type==='deposit')inn+=num(x.amount);else out+=num(x.amount);}});
    let top=parties.map(p=>({p,b:getPartyBalance(p)})).filter(x=>x.b>=1).sort((a,b)=>b.b-a.b).slice(0,2);
    let plans=suppliers.map(s=>({s,i:planInfo(s)})).filter(x=>x.i&&!x.i.done&&x.i.days<=2);
    let lines=[],say=[];
    lines.push(due.length?`🚚 ${due.length} order ki delivery aaj ya late`:'🚚 Aaj koi delivery nahi');
    say.push(due.length?`आज ${due.length} ऑर्डर की डिलीवरी है।`:'आज कोई डिलीवरी नहीं है।');
    lines.push(`💵 Aaj aaye ${fmtRs(inn)} · gaye ${fmtRs(out)}`);
    say.push(`आज ${Math.round(inn)} रुपये आए और ${Math.round(out)} रुपये गए।`);
    top.forEach(x=>{lines.push(`📥 ${x.p.name} se lene hain ${fmtRs(x.b)}`);say.push(`${x.p.name} से ${Math.round(x.b)} रुपये लेने हैं।`);});
    plans.forEach(x=>{lines.push(`📅 ${x.s.name} ki qist ${when(x.i)}: ${fmtRs(Math.min(x.i.p.amount,x.i.bal))}`);say.push(`${x.s.name} की किस्त ${x.i.days<=0?'आज':x.i.days===1?'कल':x.i.days+' दिन में'} है।`);});
    if(window.hkPosition){let p=hkPosition();lines.push(`💼 Mojood ${fmtRs(p.cash)} · dena ${fmtRs(p.dene)} · lena ${fmtRs(p.lene)}`);}
    return {lines,say:say.join(' ')};
  }
  window.hkDaySummary=summary;
  async function speakOut(text){
    let T=window.hkNative&&window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.TextToSpeech;
    try{if(T){await T.speak({text,lang:'hi-IN',rate:0.95});return true;}}catch(e){}
    if(window.speechSynthesis&&window.SpeechSynthesisUtterance){
      let u=new SpeechSynthesisUtterance(text),v=speechSynthesis.getVoices().find(x=>/^hi/i.test(x.lang))||speechSynthesis.getVoices().find(x=>/^ur/i.test(x.lang));
      if(v){u.voice=v;u.lang=v.lang;}else u.lang='hi-IN';
      speechSynthesis.cancel();speechSynthesis.speak(u);return true;
    }
    return false;
  }
  window.hkSpeak=speakOut;
  window.hkSayDay=async function(){
    let s=summary();
    banner('🔊 '+s.lines.map(esc).join('<br>'),'wait',[['🔊 Phir sunao','hkSayDay()'],['💼 Kul hisaab','openMyPosition()']]);
    if(!(await speakOut(s.say)))showToast('🔇 Is phone par bolne ki awaaz nahi mili — likha hua dekh lein');
  };
  let origApply=window.applyVoiceText;
  window.applyVoiceText=function(text,alts){
    if(/(hisaab|hisab|halat|khabar).*(suna|bata)|\bsunao\b|sunaao|سناؤ|بتاؤ/.test(String(text).toLowerCase())){hkSayDay();return {kind:'speak'};}
    return origApply.apply(this,arguments);
  };

  // ════════ 7. Shortcuts (app icon long-press, installed web app) ════════
  const GO={bolo:()=>window.hkSessionStart&&hkSessionStart(),order:()=>openOrderModal(),payment:()=>window.openPaisaEntry?openPaisaEntry():quickAddPayment(),hisaab:()=>window.openMyPosition&&openMyPosition(),sunao:()=>hkSayDay()};
  function go(where){let f=GO[String(where||'').replace(/[^a-z]/g,'')];if(f)setTimeout(()=>{try{f();}catch(e){}},400);return !!f;}
  window.hkGo=go;
  document.addEventListener('hk:ready',()=>{
    try{let q=new URLSearchParams(location.search).get('go');if(q&&go(q))history.replaceState(null,'',location.pathname);}catch(e){}
    let A=window.hkNative&&window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.App;
    if(A){
      const fromUrl=u=>{let m=String(u||'').match(/hkdoors:\/\/go\/([a-z]+)/);if(m)go(m[1]);};
      try{A.addListener('appUrlOpen',d=>fromUrl(d&&d.url));}catch(e){}
      try{A.getLaunchUrl&&A.getLaunchUrl().then(d=>fromUrl(d&&d.url)).catch(()=>{});}catch(e){}
    }
    // Home: a speaker button next to the "Boliye ya likhiye" bar.
    let bar=document.getElementById('hkCmdBar');
    if(bar&&!document.getElementById('hkSayBtn'))bar.insertAdjacentHTML('beforeend','<button class="hk-cmd-bar-m" id="hkSayBtn" title="Aaj ka hisaab suno" onclick="hkSayDay()">🔊</button>');
    let rep=document.querySelector('.drawer-item[onclick*="openProfitReport"]');
    if(rep&&!document.getElementById('hkOpBtn'))rep.insertAdjacentHTML('afterend','<button class="drawer-item" id="hkOpBtn" onclick="openOrderProfit();closeDrawer();"><span class="t-icon">💰</span>Har Order ka Munafa</button>');
  });
})();
