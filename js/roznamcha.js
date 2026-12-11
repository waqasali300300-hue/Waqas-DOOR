// HK Wood Doors ERP — Roznamcha: the daily money diary, by voice
// Say it the way you'd tell a munshi:
//   "Awais ne 5000 liye, aaj Awais ne 2000 liye, Afzal ne 1000 liya,
//    aaj 800 chai pe kharcha hua, 3000 diesel pe"
// → one line each: a karigar who took money (saved as his advance — cuts from
//   his next mazdoori; a new name becomes a new karigar), and each kharcha.
//   A check screen shows the lines first; it saves itself after 3 seconds
//   (or "Rok do"), then reports what it wrote.
// The Roznamcha screen: Aaj / Kal / Is hafta / Pichla hafta / Is mahina —
// who took how much, where money was spent, and day by day; PDF / WhatsApp.
// Fixing by voice: "5000 nahi 4000", "Awais nahi Owais", "aakhri wala hata do".
(function(){
  function num(v){return parseFloat(v)||0;}
  function low(t){return String(t||'').toLowerCase();}
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function day(off){let d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+off);return iso(d);}
  function digits(t){return String(t||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));}
  function amt(t){let s=window.hkVoiceNums?hkVoiceNums(t,false):t;return window.hkAmountOf?hkAmountOf(s):num(s);}
  function cap(s){return String(s||'').trim().replace(/\s+/g,' ').replace(/(^|\s)(\S)/g,(m,a,b)=>a+b.toUpperCase());}
  function accounts(){return typeof BANK_ACCOUNTS!=='undefined'?BANK_ACCOUNTS:['Cash'];}

  // ── Understanding a diary sentence ──
  const TOOK=/\b(liye|liya|lia|lie|liyay|le gaya|le gya|le gaye|le gye|le liye|le liya|uthaye|uthaya|udhar liya|advance liya)\b|لیے|لئے|لیا|لے گیا|لے گئے|لے لیے/;
  const SPENT=/\b(kharcha|kharch|kharchа|kharche|khurcha|kharchay|expense)\b|خرچہ|خرچ|خرچے/;
  const FILL=/\b(mera|meri|mere|aaj|aj|kal|parson|hua|huwa|hoa|kiya|kia|kar diya|ka|ki|ke|pe|par|per|mein|main|me|ne|rupay|rupaye|rupees|rs|hazar|hazaar|lakh|aur|or|bhi|ko|wala|wali|se|tha|thi|the|hai|hain|diye|diya|lagaya|lagaye|lage|cash|naqad)\b|میرا|میری|آج|کل|ہوا|کیا|کا|کی|کے|پے|پر|میں|نے|روپے|ہزار|لاکھ|اور|بھی|کو|سے|تھا|ہے|دیے|لگے|لگایا/g;
  function dateOf(t){
    if(/\bparson\b|پرسوں/.test(t))return day(-2);
    if(/\bkal\b|\bkl\b|کل/.test(t))return day(-1);
    return day(0);
  }
  function accountOf(t){
    let a=accounts().find(x=>x!=='Cash'&&t.includes(low(x)));
    if(a)return a;
    if(/\bbank\b|بینک/.test(t))return accounts().find(x=>x!=='Cash')||'Cash';
    return 'Cash';
  }
  function parse(raw){
    let text=digits(raw),items=[],lastKind=null,lastDate=null;
    let segs=text.split(/,|،|\.|\n|\baur\b|\bphir\b|اور|پھر/i).map(s=>s.trim()).filter(Boolean);
    segs.forEach(seg=>{
      let t=low(seg),a=amt(t);
      if(!a)return;
      let date=/\b(aaj|aj|kal|kl|parson)\b|آج|کل|پرسوں/.test(t)?dateOf(t):(lastDate||day(0));
      lastDate=date;
      if(TOOK.test(t)){
        // The name is what comes before "ne" (or the first known karigar named).
        let k=window.hkFindByName?hkFindByName(karigars,t):null;
        let m=seg.match(/^(.*?)\s+(?:ne|nay|نے)\s/i);
        let name=k?k.name:cap((m?m[1]:seg.split(/\d/)[0]).replace(FILL,' ').replace(/\s+/g,' '));
        if(!name)return;
        // The exact name said ("اویس" = "Awais"), even when it is too short to search for.
        if(!k&&window.hkSkel){
          let loose=s=>hkSkel(s).replace(/j/g,'z').replace(/p(?=[^aeiou]|$)/g,'f');
          let sk=hkSkel(name),lk=loose(name);
          k=karigars.find(x=>sk&&hkSkel(x.name)===sk)||karigars.find(x=>lk&&loose(x.name)===lk)||null;if(k)name=k.name;
        }
        items.push({kind:'liya',name,karigarId:k?k.id:null,amount:a,date,account:accountOf(t),note:''});
        lastKind='liya';
      }else if(SPENT.test(t)||lastKind==='kharcha'||/\b(pe|par|per)\b|پر|پے/.test(t)){
        let desc=cap(seg.replace(/[\d,.]+/g,' ').replace(SPENT,' ').replace(FILL,' ').replace(/\s+/g,' '));
        items.push({kind:'kharcha',desc:desc||'Kharcha',amount:a,date,account:accountOf(t)});
        lastKind='kharcha';
      }
    });
    return items;
  }
  window.hkDiaryParse=parse;
  function isDiary(raw){
    let t=low(digits(raw)),it=parse(raw);
    if(!it.length)return false;
    // One plain "kharcha bijli 5000" stays the normal kharcha command; a karigar
    // taking money, or several lines, is the diary.
    return it.some(x=>x.kind==='liya')||it.length>1;
  }
  window.hkIsDiary=isDiary;

  // ── Check screen, then save ──
  let draft=null,draftHeard='';
  function line(x,i){
    let who=x.kind==='liya'?`👷 <b>${esc(x.name)}</b> ne liye${x.karigarId?'':' <small class="hk-dz-new">naya karigar</small>'}`:`🧾 <b>${esc(x.desc)}</b> pe kharcha`;
    return `<div class="hk-dz-row"><span>${who}<small>${esc(x.date)}${x.account&&x.account!=='Cash'?' · '+esc(x.account):''}</small></span>
      <input type="number" class="form-input" value="${x.amount}" onchange="hkDiarySet(${i},this.value)">
      <button class="btn btn-outline btn-xs" onclick="hkDiaryDrop(${i})">✕</button></div>`;
  }
  function showDraft(msg){
    let m=document.getElementById('hkDiaryOk');
    if(!m){
      m=document.createElement('div');m.className='modal';m.id='hkDiaryOk';
      m.innerHTML=`<div class="modal-box" style="max-width:480px;"><div class="modal-head"><span>📝 Roznamcha mein likhun?</span> <button class="modal-close" onclick="hkDiaryCancel()">✕</button></div><div class="modal-body" id="hkDiaryOkB"></div></div>`;
      document.body.appendChild(m);
    }
    let total=draft.reduce((s,x)=>s+num(x.amount),0);
    document.getElementById('hkDiaryOkB').innerHTML=`
      <div class="hk-dz-heard">🎤 “${esc(draftHeard)}”</div>
      ${draft.map(line).join('')||'<div class="hk-auto-help">Kuch nahi bacha</div>'}
      <div class="hk-dz-total"><span>Kul</span><b>${fmtRs(total)}</b></div>
      <div class="hk-dz-msg" id="hkDiaryMsg">${msg||''}</div>
      <p class="hk-auto-help">Ghalat ho to bolein: "5000 nahi 4000", "Awais nahi Owais", "aakhri wala hata do"</p>
      <div class="hk-k2-btns"><button class="btn btn-success" onclick="hkDiarySave()">✅ Theek hai, likho</button><button class="btn btn-outline" onclick="hkDiaryHold()">✋ Rok do</button></div>`;
    if(!m.classList.contains('open'))openModal('hkDiaryOk');
  }
  window.hkDiarySet=(i,v)=>{if(draft&&draft[i]){draft[i].amount=num(v);hold=true;showDraft('✋ Badla — "Theek hai, likho" dabayein');}};
  window.hkDiaryDrop=i=>{if(draft){draft.splice(i,1);hold=true;showDraft('✋ Hata diya — "Theek hai, likho" dabayein');}};
  let hold=false,timer=0;
  window.hkDiaryHold=()=>{hold=true;let m=document.getElementById('hkDiaryMsg');if(m)m.textContent='✋ Ruk gaya — check kar ke "Theek hai, likho" dabayein';};
  window.hkDiaryCancel=()=>{hold=true;draft=null;closeModal('hkDiaryOk');};
  let COUNT=3000;window.hkDiaryCountdown=ms=>{COUNT=ms;};
  async function countdown(){
    hold=false;let my=++timer;
    let auto=window.hkVoiceAuto?hkVoiceAuto():true;
    if(!auto){showDraft('✍️ Check kar ke "Theek hai, likho" dabayein');return;}
    for(let s=Math.ceil(COUNT/1000);s>0;s--){
      if(hold||my!==timer||!draft)return;
      showDraft(`🤖 ${s} second mein khud likh dunga…`);
      await wait(COUNT/Math.ceil(COUNT/1000));
    }
    if(!hold&&my===timer&&draft)hkDiarySave();
  }
  function startDraft(items,heard){
    draft=items;draftHeard=heard;
    document.querySelectorAll('.modal.open').forEach(m=>{if(m.id!=='hkDiaryOk'&&m.id!=='confirmModal')closeModal(m.id);});
    countdown();
  }
  window.hkDiaryStart=(raw)=>{let it=parse(raw);if(!it.length)return false;startDraft(it,raw);return true;};
  window.hkDiarySave=function(){
    if(!draft||!draft.length){closeModal('hkDiaryOk');return;}
    timer++;
    let before=window.hkVoiceSnap?hkVoiceSnap():null;
    let {made,took,spent}=saveItems(draft);
    let n=draft.length,heard=draftHeard;
    draft=null;closeModal('hkDiaryOk');saveAll();renderAll();
    let msg=`Roznamcha: ${n} line likh di${took?` — logon ne liye ${fmtRs(took)}`:''}${spent?` — kharcha ${fmtRs(spent)}`:''}${made.length?` (naye karigar: ${made.join(', ')})`:''}`;
    if(window.hkVoiceReport)hkVoiceReport(heard,msg,true,before,'روزنامچے میں لکھ دیا');else showToast('✅ '+msg);
    if(document.getElementById('hkRozModal')?.classList.contains('open'))openRoznamcha();
  };
  // Writes diary lines (a karigar took money → his advance; kharcha → expense).
  function saveItems(items){
    let now=new Date().toISOString(),made=[],took=0,spent=0;
    items.filter(x=>num(x.amount)>0).forEach(x=>{
      if(x.kind==='liya'){
        let k=x.karigarId!=null?karigars.find(y=>y.id===x.karigarId):karigars.find(y=>low(y.name)===low(x.name));
        if(!k){k={id:newId(),name:x.name,phone:'',workType:'General',createdAt:now};karigars.push(k);made.push(k.name);}
        let txId=newId();
        bankTransactions.push({id:txId,type:'withdrawal',account:x.account||'Cash',amount:num(x.amount),date:x.date,description:`Advance to ${k.name} (roznamcha)`,createdAt:now});
        (k.advances=k.advances||[]).push({id:newId(),date:x.date,amount:num(x.amount),account:x.account||'Cash',note:'Roznamcha',used:0,bankTxId:txId});
        k.updatedAt=now;took+=num(x.amount);
      }else{
        expenses.push({id:newId(),description:x.desc,amount:num(x.amount),date:x.date,category:'Roznamcha',account:x.account||'Cash',createdAt:now,updatedAt:now});
        spent+=num(x.amount);
      }
    });
    return {made,took,spent};
  }
  window.hkDiarySaveItems=saveItems;

  // ── Fixing by voice ──
  function fixWords(t){
    let m=t.match(/^(?:nahi|nahin|ghalat|galat)?\s*(.+?)\s+(?:nahi|nahin|ki jagah|ke bajaye|nahi balke|نہیں|کی جگہ)\s+(?:balke\s+)?(.+?)(?:\s+(?:karo|kar do|likho|hai|tha))?$/i);
    return m?{from:m[1].trim(),to:m[2].trim()}:null;
  }
  function correct(raw){
    let t=low(digits(raw)).trim();
    let drop=/(aakhri|akhri|last|pichla|ye|yeh)\s*(wala|wali)?\s*(hata|nikal|mita|delete|cancel)|ghalat hai hata|غلط ہے ہٹا|آخری والا ہٹا/.test(t);
    let fw=fixWords(t);
    if(!drop&&!fw)return null;
    // 1. The check screen.
    if(draft&&document.getElementById('hkDiaryOk')?.classList.contains('open')){
      if(drop){draft.pop();hold=true;showDraft('🗑 Aakhri line hata di — "Theek hai, likho" dabayein');return true;}
      let a=amt(fw.from),b=amt(fw.to),hit=false;
      draft.forEach(x=>{
        if(a&&b&&num(x.amount)===a){x.amount=b;hit=true;}
        else if(x.kind==='liya'&&low(x.name)===low(fw.from)){x.name=cap(fw.to);x.karigarId=(window.hkFindByName&&hkFindByName(karigars,fw.to)||{}).id??null;hit=true;}
        else if(x.kind==='kharcha'&&low(x.desc).includes(low(fw.from))){x.desc=cap(low(x.desc).replace(low(fw.from),fw.to));hit=true;}
      });
      hold=true;showDraft(hit?'✏️ Theek kar diya — "Theek hai, likho" dabayein':'⚠️ "'+esc(fw.from)+'" is list mein nahi mila');
      return true;
    }
    // 2. The order form: door size or count.
    if(document.getElementById('orderModal')?.classList.contains('open')&&typeof currentOrderDoors!=='undefined'){
      if(drop&&currentOrderDoors.length){removeDoor(currentOrderDoors.length-1);showToast('🗑 Aakhri darwaza hata diya');return true;}
      if(fw){
        let size=s=>{let d=String(s).replace(/(\d{2})(\d{2})\b/,'$1 $2').match(/(\d{2})\D+(\d{2,3})/);return d?d[1]+'x'+d[2]:null;};
        let fa=size(fw.from),fb=size(fw.to);
        let i=fa?currentOrderDoors.findIndex(d=>String(d.size||'').startsWith(fa)):-1;
        if(i>=0&&fb){let e=document.getElementById('doorSize_'+i);let rest=String(currentOrderDoors[i].size).slice(fa.length);if(e){e.value=fb+rest;updateDoor(i);}renderOrderDoors();updateOrderTotals();showToast(`✏️ ${fa} → ${fb}`);return true;}
        let qa=num(fw.from),qb=num(fw.to),j=currentOrderDoors.length-1;
        if(qa&&qb&&j>=0&&num(currentOrderDoors[j].qty)===qa){let e=document.getElementById('doorQty_'+j);if(e){e.value=qb;updateDoor(j);}renderOrderDoors();updateOrderTotals();showToast(`✏️ Ginti ${qa} → ${qb}`);return true;}
      }
      return null;
    }
    // 3. The last thing voice saved: undo it and do it again, corrected.
    let last=window.hkVoiceLast&&hkVoiceLast();
    if(last){
      if(drop){hkVoiceUndo();return true;}
      let from=fw.from,to=fw.to,h=last.heard;
      let fixed=h.includes(from)?h.replace(from,to):(()=>{let a=amt(from),b=amt(to);return a&&b&&h.match(/[\d,]+(\s*(hazar|lakh|ہزار|لاکھ))?/)?h.replace(String(digits(h).match(new RegExp('\\b'+a+'\\b'))?a:from),String(b)):null;})();
      if(!fixed||fixed===h){showToast('⚠️ "'+from+'" pichle hukm mein nahi mila');return true;}
      hkVoiceUndo();
      setTimeout(()=>applyVoiceText(fixed),250);
      showToast('✏️ Theek kar raha hoon: “'+fixed+'”');
      return true;
    }
    return null;
  }
  window.hkVoiceCorrect=correct;

  // ── Hook into voice / typing ──
  let origApply=window.applyVoiceText;
  window.applyVoiceText=function(text,alts){
    let c=correct(text);
    if(c)return {kind:'correct'};
    let busyForm=['orderModal','paymentModal','hkPeModal','expenseModal','partyModal'].some(id=>document.getElementById(id)?.classList.contains('open'));
    if(!busyForm&&isDiary(text)){
      if(window.hkVoiceLogAdd)hkVoiceLogAdd({heard:text,understood:'Roznamcha',did:'Check ke liye dikhaya',status:'filled'});
      startDraft(parse(text),text);return {kind:'diary'};
    }
    return origApply.apply(this,arguments);
  };
  let origDescribe=window.hkCmdDescribe;
  if(origDescribe)window.hkCmdDescribe=function(raw){
    let t=low(raw);
    if(fixWords(t)||/aakhri wala hata|akhri wala hata|last wala hata/.test(t))return '✏️ Pichla kaam theek karun';
    if(isDiary(raw)){let it=parse(raw);return '📒 Roznamcha: '+it.map(x=>x.kind==='liya'?`${x.name} ne ${fmtRs(x.amount)} liye`:`${x.desc} ${fmtRs(x.amount)}`).join(', ');}
    return origDescribe.apply(this,arguments);
  };

  // ── Roznamcha screen ──
  let range='week';
  const RANGES=[['today','Aaj'],['yday','Kal'],['week','Is hafta'],['lastweek','Pichla hafta'],['month','Is mahina']];
  function bounds(r){
    let d=new Date();d.setHours(0,0,0,0);
    let dow=(d.getDay()+6)%7;   // Monday = 0
    if(r==='today')return [day(0),day(0)];
    if(r==='yday')return [day(-1),day(-1)];
    if(r==='week')return [day(-dow),day(0)];
    if(r==='lastweek')return [day(-dow-7),day(-dow-1)];
    return [iso(new Date(d.getFullYear(),d.getMonth(),1)),day(0)];
  }
  function rows(from,to){
    let out=[],inR=x=>x&&x>=from&&x<=to;
    karigars.forEach(k=>(k.advances||[]).forEach(a=>{if(inR(a.date))out.push({kind:'liya',who:k.name,kid:k.id,date:a.date,amount:num(a.amount),note:a.note&&a.note!=='Roznamcha'?a.note:'Advance',ref:{k:k.id,a:a.id},used:num(a.used)});}));
    labours.forEach(l=>{let cash=num(l.paid)-num(l.advPaid);if(cash>0&&inR(l.paidDate||l.date))out.push({kind:'liya',who:getKarigarName(l.karigarId),kid:l.karigarId,date:l.paidDate||l.date,amount:cash,note:'Mazdoori'});});
    expenses.forEach(e=>{if(inR(e.date))out.push({kind:'kharcha',who:e.description||'Kharcha',date:e.date,amount:num(e.amount),note:e.category&&e.category!=='Roznamcha'?e.category:'',ref:{e:e.id}});});
    return out.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  }
  window.hkRozRows=rows;
  function group(list,key){
    let m=new Map();list.forEach(x=>{let k=key(x);let g=m.get(k)||{name:k,total:0,n:0,items:[]};g.total+=x.amount;g.n++;g.items.push(x);m.set(k,g);});
    return [...m.values()].sort((a,b)=>b.total-a.total);
  }
  function label(d){
    let t=day(0),y=day(-1);
    return d===t?'Aaj':d===y?'Kal':new Date(d+'T00:00:00').toLocaleDateString('en-PK',{weekday:'short',day:'numeric',month:'short'});
  }
  window.openRoznamcha=function(r){
    if(r)range=r;
    let [from,to]=bounds(range),list=rows(from,to);
    let took=list.filter(x=>x.kind==='liya'),spent=list.filter(x=>x.kind==='kharcha');
    let T=a=>a.reduce((s,x)=>s+x.amount,0);
    let people=group(took,x=>x.who),items=group(spent,x=>x.who);
    let days=group(list,x=>x.date).sort((a,b)=>String(b.name).localeCompare(String(a.name)));
    let m=document.getElementById('hkRozModal');
    if(!m){
      m=document.createElement('div');m.className='modal';m.id='hkRozModal';
      m.innerHTML=`<div class="modal-box" style="max-width:620px;"><div class="modal-head"><span>📒 Roznamcha</span> <button class="modal-close" onclick="closeModal('hkRozModal')">✕</button></div><div class="modal-body" id="hkRozB"></div></div>`;
      document.body.appendChild(m);
    }
    let del=x=>x.ref?`<button class="btn btn-outline btn-xs" onclick="hkRozDelete(${JSON.stringify(x.ref).replace(/"/g,'&quot;')})">🗑</button>`:'';
    document.getElementById('hkRozB').innerHTML=`
      <div class="hk-k3-chips" style="margin-bottom:8px;">${RANGES.map(([k,l])=>`<button class="${k===range?'on':''}" onclick="openRoznamcha('${k}')">${l}</button>`).join('')}</div>
      <div class="hk-dz-range">${label(from)}${from!==to?' — '+label(to):''}</div>
      <div class="hk-k3-sum" style="margin-bottom:10px;">
        <div class="hk-k3-tile dene"><small>👷 Logon ne liye (${took.length})</small><b>${fmtRs(T(took))}</b></div>
        <div class="hk-k3-tile lene"><small>🧾 Kharcha (${spent.length})</small><b>${fmtRs(T(spent))}</b></div>
        <div class="hk-k3-tile aaye"><small>💸 Kul gaya</small><b>${fmtRs(T(list))}</b></div>
      </div>
      <div class="hk-k2-btns" style="margin:0 0 10px;">
        <button class="btn btn-primary btn-sm" onclick="closeModal('hkRozModal');window.hkSessionStart?hkSessionStart():hkFabTap(true)">🎤 Bol kar likhein</button>
        <button class="btn btn-outline btn-sm" onclick="closeModal('hkRozModal');openCommand&&openCommand();setTimeout(()=>{let i=document.getElementById('hkCmdIn');if(i){i.placeholder='Awais ne 5000 liye, chai 500 kharcha';}},60)">⌨️ Likh kar</button>
        <button class="btn btn-gold btn-sm" onclick="hkRozShare()">💬 WhatsApp</button>
        <button class="btn btn-outline btn-sm" onclick="hkRozPdf()">📄 PDF</button>
      </div>
      ${list.length?`
      <div class="hk-dz-h">👷 Kis ne kitne liye</div>
      <table class="hk-dz-tbl"><tr><th>Naam</th><th>Kitni dafa</th><th>Kul</th></tr>
        ${people.map(g=>`<tr><td><b>${esc(g.name)}</b><small>${g.items.map(x=>label(x.date)+' '+fmtRs(x.amount)).join(' · ')}</small></td><td>${g.n}</td><td><b>${fmtRs(g.total)}</b></td></tr>`).join('')||'<tr><td colspan="3" class="hk-dz-none">Kisi ne nahi liye</td></tr>'}
        <tr class="tot"><td>Kul</td><td>${took.length}</td><td>${fmtRs(T(took))}</td></tr></table>
      <div class="hk-dz-h">🧾 Kharcha kahan hua</div>
      <table class="hk-dz-tbl"><tr><th>Kis cheez pe</th><th>Kitni dafa</th><th>Kul</th></tr>
        ${items.map(g=>`<tr><td><b>${esc(g.name)}</b><small>${g.items.map(x=>label(x.date)+' '+fmtRs(x.amount)).join(' · ')}</small></td><td>${g.n}</td><td><b>${fmtRs(g.total)}</b></td></tr>`).join('')||'<tr><td colspan="3" class="hk-dz-none">Koi kharcha nahi</td></tr>'}
        <tr class="tot"><td>Kul</td><td>${spent.length}</td><td>${fmtRs(T(spent))}</td></tr></table>
      <div class="hk-dz-h">📅 Din ba din</div>
      ${days.map(g=>`<div class="hk-dz-day"><div class="hk-dz-dayh"><b>${label(g.name)}</b><span>${fmtRs(g.total)}</span></div>
        ${g.items.map(x=>`<div class="hk-dz-line"><span>${x.kind==='liya'?'👷 <b>'+esc(x.who)+'</b> ne liye':'🧾 '+esc(x.who)}<small>${esc(x.note||'')}</small></span><b class="${x.kind}">${fmtRs(x.amount)}</b>${del(x)}</div>`).join('')}</div>`).join('')}`
      :'<div class="empty-state"><div class="e-icon">📒</div><p>Is waqt mein kuch nahi likha — 🎤 daba kar bolein: "Awais ne 5000 liye, chai 500 kharcha"</p></div>'}`;
    if(!m.classList.contains('open'))openModal('hkRozModal');
  };
  window.hkRozDelete=function(ref){
    if(ref.e!=null){
      let e=expenses.find(x=>x.id===ref.e);if(!e)return;
      customConfirm(`${e.description} ${fmtRs(e.amount)} wala kharcha mita dein?`,()=>{expenses=expenses.filter(x=>x.id!==ref.e);saveAll();renderAll();openRoznamcha();},{title:'🧾 Kharcha',okText:'Mitayein'});
      return;
    }
    let k=karigars.find(x=>x.id===ref.k),a=k&&(k.advances||[]).find(x=>x.id===ref.a);if(!a)return;
    if(num(a.used)>0){showToast('⚠️ Ye advance mazdoori mein kat chuka — Karigar Payment se theek karein');return;}
    customConfirm(`${k.name} ke ${fmtRs(a.amount)} (${a.date}) mita dein?`,()=>{
      k.advances=k.advances.filter(x=>x.id!==ref.a);
      if(a.bankTxId)bankTransactions=bankTransactions.filter(t=>t.id!==a.bankTxId);
      k.updatedAt=new Date().toISOString();saveAll();renderAll();openRoznamcha();
    },{title:'👷 Advance',okText:'Mitayein'});
  };
  function reportHtml(){
    let [from,to]=bounds(range),list=rows(from,to),T=a=>a.reduce((s,x)=>s+x.amount,0);
    let took=list.filter(x=>x.kind==='liya'),spent=list.filter(x=>x.kind==='kharcha');
    let td='padding:7px 9px;border:1px solid #e2e8f0;';
    let tbl=(title,gs,tot)=>`<h3 style="margin:14px 0 6px;font-size:15px;color:#1a3a6a;">${title}</h3><table style="width:100%;border-collapse:collapse;font-size:12.5px;">
      <tr style="background:#1a3a6a;color:#fff;"><th style="${td}text-align:left;">Naam / cheez</th><th style="${td}">Dafa</th><th style="${td}text-align:right;">Kul</th></tr>
      ${gs.map((g,i)=>`<tr style="background:${i%2?'#f4f7fb':'#fff'};"><td style="${td}"><b>${esc(g.name)}</b><br><span style="color:#64748b;font-size:11px;">${g.items.map(x=>label(x.date)+' '+fmtRs(x.amount)).join(' · ')}</span></td><td style="${td}text-align:center;">${g.n}</td><td style="${td}text-align:right;font-weight:700;">${fmtRs(g.total)}</td></tr>`).join('')}
      <tr style="background:#fff7e6;font-weight:800;"><td style="${td}">Kul</td><td style="${td}"></td><td style="${td}text-align:right;">${fmtRs(tot)}</td></tr></table>`;
    return `<div id="hkRozPdf" style="font-family:sans-serif;padding:22px;background:#fff;color:#111;width:720px;">
      <div style="text-align:center;border-bottom:3px solid #c8963e;padding-bottom:8px;"><h1 style="margin:0;font-size:22px;">${esc(businessProfile.name||'HK Wood Doors')}</h1>
      <div style="font-size:14px;margin-top:4px;">Roznamcha — ${label(from)}${from!==to?' se '+label(to):''}</div></div>
      <div style="display:flex;gap:8px;margin:12px 0;">${[['Logon ne liye',T(took),'#dbeafe'],['Kharcha',T(spent),'#fee2e2'],['Kul gaya',T(list),'#d1fae5']].map(([l,v,c])=>`<div style="flex:1;background:${c};border-radius:10px;padding:10px;"><div style="font-size:11px;">${l}</div><div style="font-size:18px;font-weight:800;">${fmtRs(v)}</div></div>`).join('')}</div>
      ${tbl('👷 Kis ne kitne liye',group(took,x=>x.who),T(took))}${tbl('🧾 Kharcha kahan hua',group(spent,x=>x.who),T(spent))}</div>`;
  }
  window.hkRozShare=function(){
    if(window.hkShareImage)return hkShareImage(reportHtml(),'Roznamcha.png','', 'Roznamcha',760);
    showToast('⚠️ Tasveer nahi ban saki');
  };
  window.hkRozPdf=function(){
    let tmp=document.createElement('div');tmp.innerHTML=reportHtml();
    tmp.style.cssText='position:fixed;left:0;top:0;z-index:150;pointer-events:none;';
    document.body.appendChild(tmp);
    downloadPDF('hkRozPdf','Roznamcha_'+day(0)+'.pdf').finally(()=>tmp.remove());
  };

  // Menu, voice word, home link.
  document.addEventListener('hk:ready',()=>{
    let a=document.querySelector('.drawer-item[data-tab="tabExpenses"]');
    if(a&&!document.getElementById('hkRozBtn'))a.insertAdjacentHTML('beforebegin',`<button class="drawer-item" id="hkRozBtn" onclick="openRoznamcha();closeDrawer();"><span class="t-icon">📒</span>Roznamcha</button>`);
  });
  let origApply2=window.applyVoiceText;
  window.applyVoiceText=function(text,alts){
    if(/^(roznamcha|roz namcha|rozanamcha|daily diary|روزنامچہ)\b/.test(low(text).trim())){openRoznamcha();return {kind:'screen'};}
    return origApply2.apply(this,arguments);
  };
})();
