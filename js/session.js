// HK Wood Doors ERP — 🎤 Bolo page: speak everything, see it all in its place, save once
// Tap the mic and keep talking. Every sentence drops into its own box while
// you speak — order (party, doors, advance, delivery), payment aayi, supplier
// ko, karigar ne liye / mazdoori, kharcha, nayi party, status — and anything
// not understood waits in "Samajh nahi aaya" so nothing is lost.
// "bas" (or ✅ Ho gaya) stops listening and the same page becomes the check
// page: every line can be changed or removed. One "Sab save karein" saves it
// all, then each line shows ✅ or ⚠️ and "Sab wapas" undoes the lot.
// Fixing by voice works here too: "5000 nahi 4000", "aakhri hata do".
(function(){
  function num(v){return parseFloat(v)||0;}
  function low(t){return String(t||'').toLowerCase();}
  function has(t,w){return w.some(x=>t.includes(x));}
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  function digits(t){return String(t||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));}
  function amt(t){let s=window.hkVoiceNums?hkVoiceNums(t,false):t;return window.hkAmountOf?hkAmountOf(s):num(s);}
  function find(list,t){return window.hkFindByName?hkFindByName(list,t):null;}
  function accounts(){return typeof BANK_ACCOUNTS!=='undefined'?BANK_ACCOUNTS:['Cash'];}
  function accountIn(t){
    let a=accounts().find(x=>x!=='Cash'&&t.includes(low(x)));if(a)return a;
    if(/\bbank\b|بینک/.test(t))return accounts().find(x=>x!=='Cash')||'Cash';
    if(/\bcash\b|naqad|نقد|کیش/.test(t))return 'Cash';
    return null;
  }
  function today(){let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  const ORDERW=['order','آرڈر','darwaz','darwaaz','door','jori','دروازہ','دروازے','جوڑی'];
  const STOP=/^(bas|ho gaya|ho gya|khatam|bas karo|بس|ہو گیا|ختم)\b/;
  const STATUS=[['delivered',['deliver','de diya','ڈلیور']],['ready',['ready','tayyar','tiyar','تیار']],['polishing',['polish','پالش']],['assembly',['assembly']],['cutting',['cutting','کٹنگ']]];

  let S={active:false,phase:'off',items:[],live:'',fresh:null,results:null};
  let nid=1;
  function add(it,heard){it.id=nid++;it.heard=window._hkHeard&&window._hkHeard!==heard?window._hkHeard:heard;S.items.push(it);S.fresh=it.id;return it;}
  function lastOf(t){for(let i=S.items.length-1;i>=0;i--)if(!t||S.items[i].t===t)return S.items[i];return null;}

  // ── One sentence → boxes ──
  function sizeLines(text){return window.hkDoorsFrom?hkDoorsFrom(text):[];}
  function orderExtras(it,t){
    // Each part runs only up to the next keyword (the keyboard adds no commas).
    const part=(keys)=>{let m=t.match(new RegExp('(?:'+keys+')\\s*((?:(?!advance|ایڈوانس|peshgi|پیشگی|delivery|dilivery|ڈیلیوری|karigar|کاریگر|note|نوٹ|status|payment|پیمنٹ)[^,،])*)'));return m;};
    let a=part('advance|ایڈوانس|peshgi|پیشگی');if(a){let v=amt(a[1]);if(v)it.advance=v;}
    let d=part('delivery|dilivery|ڈیلیوری');if(d&&window.hkVoiceDate){let v=hkVoiceDate(d[1]);if(v)it.delivery=v;}
    let k=part('karigar|کاریگر');if(k){let kk=find(karigars,k[1]);if(kk)it.karigar=kk.id;}
    let n=t.match(/(?:note|نوٹ)\s*(.*)$/);if(n)it.note=((it.note||'')+' '+n[1]).trim();
    return !!(a||d||k||n);
  }
  function correct(t){
    let drop=/(aakhri|akhri|last|pichla|ye|yeh)\s*(wala|wali)?\s*(darwaza\s*)?(hata|nikal|mita|delete|cancel)|آخری والا ہٹا|غلط ہے ہٹا/.test(t);
    let m=t.match(/^(.+?)\s+(?:nahi|nahin|ki jagah|ke bajaye|نہیں|کی جگہ)\s+(?:balke\s+)?(.+?)(?:\s+(?:karo|kar do|likho|hai|tha))?$/);
    if(!drop&&!m)return false;
    if(drop){
      let l=lastOf();if(!l)return true;
      if(l.t==='order'&&/darwaza/.test(t)&&l.doors.length>1)l.doors.pop();else S.items.pop();
      flash('🗑 Hata diya');return true;
    }
    let from=m[1].trim(),to=m[2].trim(),a=amt(from),b=amt(to);
    for(let i=S.items.length-1;i>=0;i--){
      let x=S.items[i];
      if(a&&b&&num(x.amount)===a){x.amount=b;S.fresh=x.id;flash(`✏️ ${fmtRs(a)} → ${fmtRs(b)}`);return true;}
      if(x.t==='order'){
        let fz=from.replace(/(\d{2})(\d{2})\b/,'$1 $2').match(/(\d{2})\D+(\d{2,3})/),tz=to.replace(/(\d{2})(\d{2})\b/,'$1 $2').match(/(\d{2})\D+(\d{2,3})/);
        if(fz&&tz){let d=x.doors.find(d=>d.w==fz[1]&&d.h==fz[2]);if(d){d.w=num(tz[1]);d.h=num(tz[2]);S.fresh=x.id;flash(`✏️ ${fz[1]}x${fz[2]} → ${tz[1]}x${tz[2]}`);return true;}}
        if(a&&b){let d=[...x.doors].reverse().find(d=>num(d.qty)===a);if(d){d.qty=b;S.fresh=x.id;flash(`✏️ Ginti ${a} → ${b}`);return true;}}
        if(a&&b&&num(x.advance)===a){x.advance=b;S.fresh=x.id;flash(`✏️ Advance → ${fmtRs(b)}`);return true;}
      }
      if(x.t==='liya'&&low(x.name)===low(from)){x.name=to.replace(/\b\w/g,c=>c.toUpperCase());x.karigarId=null;S.fresh=x.id;flash('✏️ Naam theek');return true;}
      if(x.t==='kharcha'&&low(x.desc).includes(low(from))){x.desc=x.desc.replace(new RegExp(from,'i'),to);S.fresh=x.id;flash('✏️ Theek');return true;}
    }
    flash(`⚠️ "${from}" nahi mila`);return true;
  }
  function take(raw){
    let t=low(digits(raw)).trim();if(!t)return;
    if(correct(t))return;
    // Karigar money and kharcha (one or many in a sentence).
    if(window.hkIsDiary&&hkIsDiary(raw)){hkDiaryParse(raw).forEach(x=>add(x.kind==='liya'?{t:'liya',name:x.name,karigarId:x.karigarId,amount:x.amount,account:x.account,date:x.date}:{t:'kharcha',desc:x.desc,amount:x.amount,account:x.account,date:x.date},raw));return;}
    // Doors → an order (same party or no party named = the last order).
    let lines=sizeLines(t),party=find(parties,t),lo=lastOf('order');
    if(lines.length&&(has(t,ORDERW)||(lo&&lastOf()===lo))&&!/qeemat|قیمت|price/.test(t)){
      let it=lo&&(!party||lo.party===party.id)&&!has(t,['naya order','نیا آرڈر'])?lo:add({t:'order',party:party?party.id:null,doors:[]},raw);
      if(party&&!it.party)it.party=party.id;
      lines.forEach(l=>it.doors.push({w:l.w,h:l.h,qty:l.qty,design:l.design||'',jori:!!l.jori,guessH:!!l.guessH}));
      let h=window._hkHeard||raw;orderExtras(it,t);if(it.heard!==h)it.heard+=' · '+h;S.fresh=it.id;return;
    }
    // Advance / delivery / karigar / note for the order being spoken.
    if(lo&&lastOf()===lo&&orderExtras(lo,t)){lo.heard+=' · '+(window._hkHeard||raw);S.fresh=lo.id;return;}
    // Bank or cash said on its own: the last money line.
    let acc=accountIn(t),lm=lastOf();
    if(acc&&lm&&'amount' in lm&&!amt(t)){lm.account=acc;S.fresh=lm.id;return;}
    // New party.
    let np=t.match(/^(?:nayi|naya|new|نئی|نیا)\s*(?:party|gahak|customer|پارٹی|گاہک)\s*(.*)$/);
    if(np){let phone=(np[1].match(/\d[\d\s-]{8,}\d/)||[''])[0].replace(/\D/g,'');let name=np[1].replace(/\d[\d\s-]{8,}\d/,'').trim().replace(/\b\w/g,c=>c.toUpperCase());add({t:'party',name,phone},raw);return;}
    // Order status.
    let on=t.match(/(?:order|ord|آرڈر)\s*(?:no|number|نمبر)?\s*[-#]?\s*(\d+)/),st=STATUS.find(([,w])=>has(t,w));
    if(on&&st){let o=orders.find(x=>String(x.orderNo||'').replace(/\D/g,'')===on[1]);if(o){add({t:'status',order:o.id,status:st[0]},raw);return;}}
    // Money lines the voice system already understands.
    let v=window.hkUnderstand?hkUnderstand(raw):{kind:'search'},a=v.amount||0;
    let ac=acc||'Cash';
    switch(v.kind){
      case 'payment':add({t:'in',party:v.party?v.party.id:null,amount:a,account:ac},raw);return;
      case 'supplierPay':add({t:'out',supplier:v.supplier.id,amount:a,account:ac},raw);return;
      case 'lagwayi':add({t:'lag',party:v.party.id,supplier:v.supplier.id,amount:a},raw);return;
      case 'giveParty':add({t:'give',party:v.party.id,amount:a,account:ac},raw);return;
      case 'karigarPay':add({t:'kpay',karigar:v.karigar.id,amount:a,account:ac},raw);return;
      case 'expense':{let d=window.hkDiaryParse?hkDiaryParse(raw)[0]:null;add({t:'kharcha',desc:d?d.desc:(v.words||'Kharcha'),amount:a,account:ac,date:d?d.date:today()},raw);return;}
    }
    if(party&&lo&&lastOf()===lo&&!lo.party){lo.party=party.id;S.fresh=lo.id;return;}
    add({t:'unknown',text:raw},raw);
  }

  // ── Page ──
  const SECTIONS=[['order','📋 Orders'],['in','💵 Payment aayi'],['out','📤 Supplier ko diye'],['lag','🔁 Gahak ne supplier ko diye'],['give','💸 Gahak ko diye'],
    ['kpay','👷 Karigar ko mazdoori'],['liya','👷 Karigar ne liye (advance)'],['kharcha','🧾 Kharcha'],['party','👤 Nayi party'],['status','🏭 Order status'],['unknown','❓ Samajh nahi aaya']];
  function opts(list,sel,empty){return (empty?`<option value="">${empty}</option>`:'')+list.map(x=>`<option value="${x.id}" ${String(x.id)===String(sel)?'selected':''}>${esc(x.name||x.orderNo)}</option>`).join('');}
  function accSel(it){return `<select class="form-select" onchange="hkSessSet(${it.id},'account',this.value)">${accounts().map(a=>`<option ${a===(it.account||'Cash')?'selected':''}>${a}</option>`).join('')}</select>`;}
  function amtIn(it,f){f=f||'amount';return `<input class="form-input hk-ss-amt ${!num(it[f])?'need':''}" type="number" inputmode="numeric" value="${num(it[f])||''}" placeholder="Raqam?" onchange="hkSessSet(${it.id},'${f}',this.value)">`;}
  function body(it){
    let res=S.results&&S.results[it.id];
    let status=res?`<div class="hk-ss-res ${res.ok?'ok':'bad'}">${res.ok?'✅':'⚠️'} ${esc(res.msg)}</div>`:'';
    let lock=S.phase==='done'?'disabled':'';
    let x=`<button class="hk-ss-x" onclick="hkSessDrop(${it.id})" ${lock} title="Hata dein">✕</button>`;
    let src=`<div class="hk-ss-src">🎤 ${esc(it.heard)}</div>`;
    let inner='';
    switch(it.t){
      case 'order':
        inner=`<div class="hk-ss-grid"><label>Party<select class="form-select ${it.party?'':'need'}" onchange="hkSessSet(${it.id},'party',this.value)">${opts(parties,it.party,'— party chunein —')}</select></label>
          <label>Advance${amtIn(it,'advance').replace('Raqam?','0').replace(' need','')}</label>
          <label>Delivery<input class="form-input" type="date" value="${it.delivery||''}" onchange="hkSessSet(${it.id},'delivery',this.value)"></label>
          <label>Karigar<select class="form-select" onchange="hkSessSet(${it.id},'karigar',this.value)">${opts(karigars,it.karigar,'— baad mein —')}</select></label></div>
          <table class="hk-ss-doors"><tr><th>Size</th><th>Ginti</th><th></th></tr>${it.doors.map((d,i)=>`<tr>
            <td><input class="form-input" value="${d.w}x${d.h}${d.jori?' Jori':''}${d.design?' '+esc(d.design):''}" onchange="hkSessDoor(${it.id},${i},'size',this.value)">${d.guessH?'<small>height andaze se — badal sakte hain</small>':''}</td>
            <td><input class="form-input" type="number" value="${d.qty}" onchange="hkSessDoor(${it.id},${i},'qty',this.value)"></td>
            <td><button class="hk-ss-x" onclick="hkSessDoor(${it.id},${i},'drop')">✕</button></td></tr>`).join('')}
            <tr class="tot"><td>Kul darwaze</td><td>${it.doors.reduce((s,d)=>s+num(d.qty),0)}</td><td></td></tr></table>
          ${it.note?`<div class="hk-ss-note">📝 ${esc(it.note)}</div>`:''}`;
        break;
      case 'in':case 'give':
        inner=`<div class="hk-ss-row"><select class="form-select ${it.party?'':'need'}" onchange="hkSessSet(${it.id},'party',this.value)">${opts(parties,it.party,'— gahak chunein —')}</select>${amtIn(it)}${accSel(it)}</div>`;break;
      case 'out':
        inner=`<div class="hk-ss-row"><select class="form-select" onchange="hkSessSet(${it.id},'supplier',this.value)">${opts(suppliers,it.supplier)}</select>${amtIn(it)}${accSel(it)}</div>`;break;
      case 'lag':
        inner=`<div class="hk-ss-row"><select class="form-select" onchange="hkSessSet(${it.id},'party',this.value)">${opts(parties,it.party)}</select><span class="hk-ss-arrow">→</span><select class="form-select" onchange="hkSessSet(${it.id},'supplier',this.value)">${opts(suppliers,it.supplier)}</select>${amtIn(it)}</div>`;break;
      case 'kpay':
        inner=`<div class="hk-ss-row"><select class="form-select" onchange="hkSessSet(${it.id},'karigar',this.value)">${opts(karigars,it.karigar)}</select>${amtIn(it)}${accSel(it)}</div>`;break;
      case 'liya':
        inner=`<div class="hk-ss-row"><input class="form-input" value="${esc(it.name)}" onchange="hkSessSet(${it.id},'name',this.value)">${amtIn(it)}${accSel(it)}</div>
          ${!karigars.some(k=>low(k.name)===low(it.name))?'<small class="hk-dz-new">naya karigar banega</small>':''}`;break;
      case 'kharcha':
        inner=`<div class="hk-ss-row"><input class="form-input" value="${esc(it.desc)}" onchange="hkSessSet(${it.id},'desc',this.value)">${amtIn(it)}${accSel(it)}</div>`;break;
      case 'party':
        inner=`<div class="hk-ss-row"><input class="form-input" value="${esc(it.name)}" placeholder="Naam" onchange="hkSessSet(${it.id},'name',this.value)"><input class="form-input" value="${esc(it.phone)}" placeholder="Phone" onchange="hkSessSet(${it.id},'phone',this.value)"></div>`;break;
      case 'status':{let o=orders.find(y=>y.id===it.order);
        inner=`<div class="hk-ss-row"><b>${esc(o?o.orderNo+' — '+getPartyName(o.partyId):'?')}</b><select class="form-select" onchange="hkSessSet(${it.id},'status',this.value)">${['pending','cutting','assembly','polishing','ready','delivered'].map(s=>`<option ${s===it.status?'selected':''}>${s}</option>`).join('')}</select></div>`;break;}
      case 'unknown':
        inner=`<div class="hk-ss-row"><input class="form-input" value="${esc(it.text)}" onchange="hkSessSet(${it.id},'text',this.value)"><button class="btn btn-outline btn-xs" onclick="hkSessRetry(${it.id})">↻ Dobara samjho</button></div>`;break;
    }
    return `<div class="hk-ss-card ${S.fresh===it.id?'fresh':''} ${res?(res.ok?'saved':'failed'):''}" id="hkSs_${it.id}">${x}${inner}${src}${status}</div>`;
  }
  function needs(it){
    if(it.t==='unknown')return 'Samajh nahi aaya';
    if(it.t==='order')return !it.party?'Party chunein':!it.doors.length?'Darwaze nahi':'';
    if(it.t==='party')return it.name?'':'Naam likhein';
    if(it.t==='status')return '';
    if(['in','give'].includes(it.t)&&!it.party)return 'Gahak chunein';
    return num(it.amount)>0?'':'Raqam likhein';
  }
  // The page is built once; only its parts change, so the writing box keeps
  // its text, the cursor and the open keyboard while boxes fill in below.
  function shell(){
    let m=document.getElementById('hkSess');
    if(m)return m;
    m=document.createElement('div');m.id='hkSess';m.className='hk-ss';
    m.innerHTML=`<div class="hk-ss-top">
        <div class="hk-ss-head"><b id="hkSsTitle"></b><button class="modal-close" onclick="hkSessClose()">✕</button></div>
        <div class="hk-ss-write" id="hkSsWrite">
          <textarea id="hkSsKb" class="form-input" rows="3" placeholder="Yahan tap karein, phir keyboard ka 🎤 dabayein aur bolte jayein — jaise WhatsApp par bolte hain"></textarea>
          <div class="hk-ss-hint" id="hkSsHint">⌨️ Keyboard ka <b>🎤</b> dabayein · rukte hi har baat apni jagah lag jayegi · "bas" = check page</div>
          <div class="hk-ss-tools">
            <span class="hk-ss-flash" id="hkSsFlash"></span>
            <button id="hkSsMicBtn" onclick="hkSessMicToggle()">🎤 App ka mic</button>
          </div>
          <div class="hk-ss-live" id="hkSsLiveBox" hidden><span class="hk-cmd-wave"><i></i><i></i><i></i><i></i></span><div><b id="hkSsLive"></b><small>App ka mic sun raha hai</small></div></div>
          <div class="hk-ss-lang" id="hkSsLang" hidden></div>
        </div>
      </div>
      <div class="hk-ss-body" id="hkSsBody"></div>
      <div class="hk-ss-foot" id="hkSsFoot"></div>`;
    document.body.appendChild(m);
    let ta=m.querySelector('#hkSsKb');
    ta.addEventListener('input',()=>{clearTimeout(kbTimer);kbTimer=setTimeout(readKb,1300);});
    ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();ta.value=ta.value.replace(/\s*$/,'')+'\n';readKb();}});
    return m;
  }
  function render(){
    let m=shell();
    m.classList.toggle('done',S.phase==='done');
    let listening=window.hkCmdIsListening&&hkCmdIsListening();
    let ready=S.items.filter(it=>!needs(it)).length,todo=S.items.length-ready;
    document.getElementById('hkSsTitle').textContent=S.phase==='done'?'✅ Ho gaya — yeh likha gaya':S.phase==='review'?'📝 Check karein — sab theek hai?':'🎤 Boliye — har cheez apni jagah';
    document.getElementById('hkSsWrite').hidden=S.phase==='done';
    document.getElementById('hkSsFlash').textContent=S.flash||'';
    let mb=document.getElementById('hkSsMicBtn');mb.textContent=listening?'⏸ Mic band':'🎤 App ka mic';mb.classList.toggle('on',!!listening);
    let lb=document.getElementById('hkSsLiveBox');lb.hidden=!listening;
    if(listening)document.getElementById('hkSsLive').textContent=S.live||'Boliye…';
    let lg=document.getElementById('hkSsLang');lg.hidden=!listening;
    lg.innerHTML='🗣 Mic ki zubaan: '+(window.hkSpeechLangs||[]).map(([k,l])=>`<button class="${(window.hkSpeechLang&&hkSpeechLang())===k?'on':''}" onclick="hkSessLang('${k}')">${l}</button>`).join('');
    let secs=SECTIONS.map(([t,l])=>{let its=S.items.filter(x=>x.t===t);return its.length?`<div class="hk-ss-sec"><div class="hk-ss-h">${l} <span>${its.length}</span></div>${its.map(body).join('')}</div>`:'';}).join('');
    document.getElementById('hkSsBody').innerHTML=secs||`<div class="hk-ss-empty"><div>🎤</div><p>Bolte jaiye, har cheez yahan apni jagah lagti jayegi:</p>
        ${['Aziz ka order 39 ke 5 darwaze aur 33 ke 10','advance 10 hazar, delivery 15 tareekh','payment Bilal 20 hazar HBL','Awais ne 5000 liye','800 chai pe kharcha, 3000 diesel pe','Imran ko 2 lakh diye','nayi party Saleem 03001234567','5000 nahi 4000 · aakhri hata do'].map(e=>`<span>“${e}”</span>`).join('')}</div>`;
    document.getElementById('hkSsFoot').innerHTML=S.phase==='done'
        ?`<button class="btn btn-outline" onclick="hkVoiceUndo&&hkVoiceUndo();hkSessClose()">↩️ Sab wapas</button><button class="btn btn-primary" onclick="hkSessClose()">👍 Theek hai</button>`
        :`<button class="btn btn-outline" onclick="hkSessClear()">🗑 Sab chhor dein</button>
          <button class="btn btn-success" ${ready?'':'disabled'} onclick="hkSessSave()">💾 Sab save karein (${ready})${todo?` <small>· ${todo} adhoore</small>`:''}</button>`;
    let f=m.querySelector('.hk-ss-card.fresh');if(f&&S.phase!=='done')f.scrollIntoView({block:'nearest',behavior:'smooth'});
  }

  // ── Keyboard voice typing (the phone's own mic on the keyboard) ──
  // Whenever the text stops growing for a moment, the new part is read and put
  // in its place. If something earlier is changed, the whole text is read again.
  let kbTimer=0,kbDone='';
  function readKb(){
    clearTimeout(kbTimer);
    let ta=document.getElementById('hkSsKb');if(!ta||!S.active)return;
    let v=ta.value;
    if(!v.startsWith(kbDone)){S.items=S.items.filter(x=>!x.kb);kbDone='';}
    let fresh=v.slice(kbDone.length);
    kbDone=v;
    let parts=fresh.split(/\n|।|\?|!/).map(x=>x.trim()).filter(Boolean);
    if(!parts.length)return;
    if(S.phase!=='live')S.phase='live';
    for(const part of parts){
      let n=window.hkNormSpeech?hkNormSpeech(part):part;
      if(STOP.test(low(n).trim())){S.phase='review';S.flash='';break;}
      let before=new Set(S.items.map(x=>x.id));
      window._hkHeard=part;take(n);window._hkHeard=null;
      S.items.forEach(x=>{if(!before.has(x.id))x.kb=true;});
    }
    // Each sentence on its own line: easy to read, and a re-read keeps them apart.
    if(!/\n\s*$/.test(ta.value)){
      let atEnd=ta.selectionStart>=ta.value.length-1;
      ta.value=ta.value.replace(/\s+$/,'')+'\n';kbDone=ta.value;
      if(atEnd&&document.activeElement===ta)ta.setSelectionRange(ta.value.length,ta.value.length);
    }
    render();
  }
  window.hkSessReadKb=readKb;
  window.hkSessMicToggle=function(){
    if(window.hkCmdIsListening&&hkCmdIsListening())hkSessPause();else hkSessListen();
  };
  function flash(msg){S.flash=msg;}

  // ── Controls ──
  window.hkSessionStart=function(){
    S={active:true,phase:'live',items:[],live:'',fresh:null,results:null,flash:''};
    try{document.querySelectorAll('.modal.open').forEach(m=>{if(m.id!=='confirmModal')closeModal(m.id);});closeDrawer&&closeDrawer();}catch(e){}
    document.body.classList.add('hk-ss-open');
    document.getElementById('hkSess')?.remove();kbDone='';
    render();
    setTimeout(()=>{let ta=document.getElementById('hkSsKb');if(ta)ta.focus();},80);
  };
  window.hkSessListen=function(){
    if(!window.hkCmdListenQuiet){showToast('⚠️ Awaaz nahi chal saki — likh kar daalein');return;}
    S.phase='live';S.active=true;hkCmdListenQuiet();setTimeout(render,60);
  };
  window.hkSessLang=function(k){
    window.hkSpeechLang&&hkSpeechLang(k);
    let was=window.hkCmdIsListening&&hkCmdIsListening();
    if(was){window.hkCmdStopQuiet&&hkCmdStopQuiet();setTimeout(()=>hkSessListen(),250);}
    S.flash='🗣 Ab '+((window.hkSpeechLangs||[]).find(x=>x[0]===k)||['',''])[1]+' mein sun raha hoon';render();
  };
  window.hkSessPause=function(){window.hkCmdStopQuiet&&hkCmdStopQuiet();S.live='';render();};
  window.hkSessClose=function(){clearTimeout(kbTimer);window.hkCmdStopQuiet&&hkCmdStopQuiet();S.active=false;S.phase='off';kbDone='';document.getElementById('hkSess')?.remove();document.body.classList.remove('hk-ss-open');};
  window.hkSessClear=function(){if(!S.items.length)return hkSessClose();customConfirm('Sab likha hua chhor dein? Kuch save nahi hoga.',()=>hkSessClose(),{title:'🗑 Chhor dein',okText:'Haan, chhor do'});};
  window.hkSessType=function(v){if(!String(v).trim())return;S.live=v;window._hkHeard=v;take(window.hkNormSpeech?hkNormSpeech(v):v);if(S.phase==='review'||S.phase==='done')S.phase='review';render();};
  window.hkSessDrop=function(id){S.items=S.items.filter(x=>x.id!==id);render();};
  window.hkSessRetry=function(id){let it=S.items.find(x=>x.id===id);if(!it)return;S.items=S.items.filter(x=>x.id!==id);take(it.text);render();};
  window.hkSessSet=function(id,f,v){
    let it=S.items.find(x=>x.id===id);if(!it)return;
    if(['party','supplier','karigar','order'].includes(f))v=v===''?null:(isNaN(v)?v:Number(v));
    else if(['amount','advance'].includes(f))v=num(v);
    it[f]=v;if(f==='name'&&it.t==='liya')it.karigarId=null;render();
  };
  window.hkSessDoor=function(id,i,f,v){
    let it=S.items.find(x=>x.id===id);if(!it||!it.doors[i])return;
    if(f==='drop')it.doors.splice(i,1);
    else if(f==='qty')it.doors[i].qty=num(v)||1;
    else{let m=String(v).match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(.*)$/i);if(m){let rest=m[3].trim(),j=/jori/i.test(rest);Object.assign(it.doors[i],{w:num(m[1]),h:num(m[2]),jori:j,design:rest.replace(/jori/i,'').trim(),guessH:false});}}
    render();
  };
  window.hkSessionTake=function(raw){
    if(!S.active||S.phase==='done')return false;
    if(/[\u0900-\u097F]/.test(raw))window._hkHeard=raw;
    if(window.hkNormSpeech)raw=hkNormSpeech(raw);
    let t=low(raw).trim();
    if(STOP.test(t)){window.hkCmdStopQuiet&&hkCmdStopQuiet();S.phase='review';S.live='';S.flash='';render();return true;}
    S.live=raw;S.flash='';take(raw);render();return true;
  };
  window.hkSessionLive=function(t,final){
    if(!S.active)return;S.live=t;
    let el=document.getElementById('hkSsLive');if(el)el.textContent=t;
  };
  window.hkSessItems=()=>S.items;

  // ── Save everything ──
  function closeAll(){document.querySelectorAll('.modal.open').forEach(m=>closeModal(m.id));}
  function setv(id,v){let e=document.getElementById(id);if(e){e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}return !!e;}
  async function saveOne(it){
    let P=id=>getPartyById(id),before;
    switch(it.t){
      case 'order':{
        before=orders.length;openOrderModal();await wait(60);
        setv('orderPartyId',it.party);
        if(it.doors.length&&window.hkDictateOrder)await hkDictateOrder('',it.doors.map(d=>({w:d.w,h:d.h,qty:d.qty,design:d.design,jori:d.jori})));
        if(it.advance)setv('orderAdvance',it.advance);
        if(it.delivery)setv('orderDeliveryDate',it.delivery);
        if(it.karigar)setv('orderKarigarId',it.karigar);
        if(it.note)setv('orderNote',it.note);
        window.hkDictation=false;
        window._hkNoLossAsk=true;try{saveOrder();}finally{window._hkNoLossAsk=false;}await wait(150);
        let o=orders.length>before?orders[orders.length-1]:null;closeAll();
        return o?{ok:true,msg:`${o.orderNo} ban gaya — ${getPartyName(o.partyId)}, ${(o.doors||[]).reduce((s,d)=>s+num(d.qty),0)} darwaze, kul ${fmtRs(o.orderTotal)}`}:{ok:false,msg:'Order save nahi hua'};
      }
      case 'in':{
        let p=P(it.party);before=getPartyBalance(p);
        openReceivePaymentModal(p.id);await wait(40);setv('payAmount',it.amount);setv('payMethod',it.account||'Cash');
        addPartyPayment();await wait(80);closeAll();
        let a=getPartyBalance(p);
        return a<before-0.5?{ok:true,msg:`${p.name}: ${fmtRs(it.amount)} aaye — ab ${a>=1?'baqi '+fmtRs(a):a<=-1?'advance '+fmtRs(-a):'hisaab saaf'}`}:{ok:false,msg:'Payment save nahi hui'};
      }
      case 'out':{
        let s=suppliers.find(x=>x.id===it.supplier);before=hkSupplierBalance(s);
        openSupplierPayment(s.id);await wait(40);setv('supPayAmt',it.amount);setv('supPayAcc',it.account||'Cash');saveSupplierPayment(s.id);await wait(60);closeAll();
        return hkSupplierBalance(s)<before-0.5?{ok:true,msg:`${s.name} ko ${fmtRs(it.amount)} — ab dena ${fmtRs(Math.max(0,hkSupplierBalance(s)))}`}:{ok:false,msg:'Save nahi hua'};
      }
      case 'lag':{
        let s=suppliers.find(x=>x.id===it.supplier);before=hkSupplierBalance(s);
        openLagwao(it.party,it.supplier);await wait(40);setv('hkLagAmt',it.amount);saveLagwao();await wait(60);closeAll();
        return hkSupplierBalance(s)<before-0.5?{ok:true,msg:`${getPartyName(it.party)} → ${s.name}: ${fmtRs(it.amount)}`}:{ok:false,msg:'Save nahi hua'};
      }
      case 'give':{
        let p=P(it.party);before=getPartyBalance(p);
        openGivePayment(p.id);await wait(40);setv('hkGiveAmt',it.amount);setv('hkGiveMethod',it.account||'Cash');saveGivePayment(p.id);await wait(60);closeAll();
        return getPartyBalance(p)>before+0.5?{ok:true,msg:`${p.name} ko ${fmtRs(it.amount)} diye`}:{ok:false,msg:'Save nahi hua'};
      }
      case 'kpay':{
        let k=karigars.find(x=>x.id===it.karigar),paid=()=>labours.filter(l=>String(l.karigarId)===String(k.id)).reduce((s,l)=>s+num(l.paid),0);
        openKarigarPay();await wait(60);
        if(document.getElementById('kpAmt_'+k.id)){
          before=paid();setv('kpAmt_'+k.id,it.amount);setv('kpAcc_'+k.id,it.account||'Cash');payKarigar(k.id);await wait(60);closeAll();
          return paid()>before+0.5?{ok:true,msg:`${k.name} ko ${fmtRs(it.amount)} mazdoori di`}:{ok:false,msg:'Save nahi hua'};
        }
        closeAll();
        hkDiarySaveItems([{kind:'liya',name:k.name,karigarId:k.id,amount:it.amount,account:it.account,date:today()}]);saveAll();
        return {ok:true,msg:`${k.name} ki mazdoori baqi nahi thi — ${fmtRs(it.amount)} advance mein likh diya`};
      }
      case 'liya':case 'kharcha':{
        let r=hkDiarySaveItems([it.t==='liya'?{kind:'liya',name:it.name,karigarId:it.karigarId,amount:it.amount,account:it.account,date:it.date||today()}:{kind:'kharcha',desc:it.desc,amount:it.amount,account:it.account,date:it.date||today()}]);
        saveAll();
        return {ok:true,msg:it.t==='liya'?`${it.name} ne ${fmtRs(it.amount)} liye${r.made.length?' (naya karigar bana)':''}`:`Kharcha: ${it.desc} ${fmtRs(it.amount)}`};
      }
      case 'party':{
        before=parties.length;openPartyModal();await wait(40);setv('partyName',it.name);setv('partyPhone',it.phone||'');saveParty();await wait(60);closeAll();
        return parties.length>before?{ok:true,msg:`Nayi party: ${it.name}`}:{ok:false,msg:'Party save nahi hui'};
      }
      case 'status':{let o=orders.find(x=>x.id===it.order);updateOrderStatus(it.order,it.status);return {ok:o&&o.status===it.status,msg:`${o?o.orderNo:''} → ${it.status}`};}
    }
    return {ok:false,msg:'?'};
  }
  window.hkSessSave=async function(){
    window.hkCmdStopQuiet&&hkCmdStopQuiet();
    let list=S.items.filter(it=>!needs(it));
    if(!list.length){showToast('⚠️ Pehle adhoori lines poori karein');return;}
    let snap=window.hkVoiceSnap?hkVoiceSnap():null;
    S.results={};S.phase='saving';
    let btn=document.querySelector('#hkSess .hk-ss-foot .btn-success');if(btn){btn.disabled=true;btn.textContent='⏳ Save ho raha hai…';}
    for(const it of list){
      try{S.results[it.id]=await saveOne(it);}catch(e){S.results[it.id]={ok:false,msg:'Ghalti: '+(e&&e.message||e)};}
    }
    // Lines left unfinished are dropped from the page but listed in the message.
    let left=S.items.filter(it=>needs(it));
    S.items=list;S.phase='done';S.fresh=null;
    renderAll();render();
    let ok=list.filter(it=>S.results[it.id].ok).length,bad=list.length-ok;
    let msg=`Bolo: ${ok} kaam ho gaye${bad?`, ${bad} nahi hue`:''}${left.length?` (${left.length} adhoori line chhor di)`:''}`;
    if(window.hkVoiceReport)hkVoiceReport(list.map(x=>x.heard).join(' | '),msg,ok>0,ok?snap:null,ok?'سب لکھ دیا':'نہیں ہوا');
  };

  // ── Ways in: the mic in the bottom bar and on Home open this page ──
  document.addEventListener('hk:ready',()=>{
    setTimeout(()=>{
      let nm=document.getElementById('hkNavMic');if(nm)nm.setAttribute('onclick','hkSessionStart()');
      let hm=document.querySelector('.hk-cmd-bar-m');if(hm)hm.setAttribute('onclick','hkSessionStart()');
      let hdr=document.getElementById('hkMicBtn');if(hdr)hdr.setAttribute('onclick','hkSessionStart()');
    },0);
  });
})();
