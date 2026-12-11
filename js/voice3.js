// HK Wood Doors ERP — voice that fills the right place
//   • Plain door talk: "39 ke 5 darwaze", "paanch darwaze 39 ke", "36 ki jori 2",
//     "39 80 5" — only a width? the height this shop uses most for it (else 80).
//   • Number words (paanch, untalees, پانچ, انتالیس …) are understood with doors and money.
//   • When a form is open, what you say goes into its fields:
//       order: doors, "advance 10 hazar", "delivery 15 tareekh / 10 din / kal",
//              "karigar Rafiq", "note …", party name, status
//       payment / Paisa Entry: amount, Cash / bank, note
//       kharcha: amount + what it was for, Cash / bank
//       party: naam, phone, area, purana baqaya
//   • A round 🎤 on every screen: tap and keep talking; it listens without a gap
//     until "bas" (tap again to stop).
(function(){
  function num(v){return parseFloat(v)||0;}
  function low(t){return String(t||'').toLowerCase();}
  function has(t,w){return w.some(x=>t.includes(x));}
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  function digits(t){return String(t||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));}
  function open(id){return document.getElementById(id)?.classList.contains('open');}
  function setv(id,v){let e=document.getElementById(id);if(!e)return false;e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return true;}

  // ── Number words ──
  const ROMAN='ek do teen char panch chhe saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnees bees ikkees baees teyees chaubees pachchees chhabbees sattaees atthaees untees tees ikattees battees taintees chauntees paintees chhattees saintees artees untalees chalees iktalees bayalees taintalees chawalees paintalees chhiyalees saintalees artalees unchas pachas ikyavan bavan tirpan chauvan pachpan chhappan sattavan athavan unsath saath iksath basath tirsath chausath painsath chhiyasath sarsath arsath unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar satattar athattar unasi assi ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi athasi nawasi nabbe'.split(' ');
  const URDU='ایک دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس اکاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر اکہتر بہتر تہتر چوہتر پچھتر چھہتر ستتر اٹھہتر اناسی اسی اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے'.split(' ');
  const EXTRA={paanch:5,chay:6,che:6,chheh:6,char:4,chaar:4,teen:3,ek:1,aik:1,das:10,bis:20,chalis:40,pachis:25,sau:100,'سو':100,'ڈیڑھ':1.5,'ڈھائی':2.5,dedh:1.5,dhai:2.5,adha:0.5};
  const MAP=new Map();ROMAN.forEach((w,i)=>MAP.set(w,i+1));URDU.forEach((w,i)=>MAP.set(w,i+1));Object.entries(EXTRA).forEach(([k,v])=>MAP.set(k,v));
  // all: every number word (door talk); else only before hazar / lakh / crore (money).
  function nums(text,all){
    let words=digits(text).split(/(\s+|,|،)/);
    return words.map((w,i)=>{
      let k=low(w).trim();if(!MAP.has(k))return w;
      if(all&&(k==='do'||k==='دو')){let next=(words.slice(i+1).find(x=>x.trim())||'').toLowerCase();if(/^(do|دو)$/.test(next)||!next)return w;}
      if(all)return String(MAP.get(k));
      let next=(words.slice(i+1).find(x=>x.trim())||'').toLowerCase();
      return /^(hazar|hazaar|lakh|lac|crore|karor|ہزار|لاکھ|کروڑ)/.test(next)?String(MAP.get(k)):w;
    }).join('');
  }
  window.hkVoiceNums=nums;
  function amount(t){return window.hkAmountOf?hkAmountOf(nums(t,false)):num(t);}

  // ── Doors from plain talk ──
  const DOOR=['darwaz','darwaaz','door','piece','pc','adad','jori','دروازہ','دروازے','دروازا','عدد','پیس','جوڑی'];
  function usualHeight(w){
    let c={},all={};
    orders.forEach(o=>(o.doors||[]).forEach(d=>{let m=String(d.size||'').match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/);if(!m)return;
      all[m[2]]=(all[m[2]]||0)+1;if(num(m[1])===num(w))c[m[2]]=(c[m[2]]||0)+1;}));
    let best=o=>Object.entries(o).sort((a,b)=>b[1]-a[1])[0];
    return num((best(c)||best(all)||[80])[0])||80;
  }
  window.hkUsualHeight=usualHeight;
  function singleDoors(raw){
    let t=low(nums(raw,true));
    let out=[];
    t.split(/,|،|\baur\b|\bphir\b|اور|پھر|\n/).forEach(seg=>{
      let n=(seg.match(/\d+(?:\.\d+)?/g)||[]).map(Number);
      if(!n.length||/hazar|lakh|ہزار|لاکھ|advance|ایڈوانس|delivery|ڈیلیوری|tareekh|تاریخ|din\b|دن/.test(seg))return;
      let jori=/jori|جوڑی|pair/.test(seg),door=has(seg,DOOR)||jori;
      let w=null,q=1;
      let ke=seg.match(/(\d{2})\s*(?:ke|ka|ki|wale|wala|wali|والے|والا|کے|کا|کی)\s*(\d{1,3})?/);
      if(ke&&num(ke[1])>=12&&num(ke[1])<=60){w=num(ke[1]);if(ke[2])q=num(ke[2]);else{let o=n.find(x=>x!==w);if(o&&o<=200)q=o;}}
      else if(door){
        let wq=n.filter(x=>x>=12&&x<=60);
        if(n.length===1&&wq.length===1&&/darwaza\b|دروازہ|ek |ایک/.test(seg+' '))w=wq[0];
        else if(n.length>=2){w=wq[0]??null;let o=n.find(x=>x!==w);if(o&&o<=200)q=o;}
      }
      if(w)out.push({w,h:usualHeight(w),qty:Math.round(q)||1,design:'',jori,guessH:true});
    });
    return out;
  }
  window.hkSingleDoors=singleDoors;
  function doorsFrom(t){
    let out=[];
    nums(String(t),true).replace(/\b([1-5]\d)([6-9]\d)\b/g,'$1 $2').split(/,|،|\baur\b|\bphir\b|اور|پھر|\n/).forEach(seg=>{
      let p=window.hkParseDoors?hkParseDoors(seg):[];
      if(p.length&&/jori|جوڑی|pair/.test(seg))p.forEach(l=>l.jori=true);
      out.push(...(p.length?p:singleDoors(seg)));
    });
    return out;
  }
  window.hkDoorsFrom=doorsFrom;

  // ── Dates ──
  function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function dateFrom(t){
    let d=new Date();d.setHours(0,0,0,0);
    if(/\bkal\b|کل/.test(t)){d.setDate(d.getDate()+1);return iso(d);}
    if(/parson|پرسوں/.test(t)){d.setDate(d.getDate()+2);return iso(d);}
    if(/agle hafte|next week|اگلے ہفتے/.test(t)){d.setDate(d.getDate()+7);return iso(d);}
    let m=t.match(/(\d{1,3})\s*(din|days?|دن)/);if(m){d.setDate(d.getDate()+num(m[1]));return iso(d);}
    m=t.match(/(\d{1,2})\s*(tareekh|tarikh|date|تاریخ)/)||t.match(/(?:tareekh|تاریخ)\s*(\d{1,2})/);
    if(m){let day=num(m[1]);if(day<1||day>31)return null;let x=new Date(d.getFullYear(),d.getMonth(),day);if(x<d)x=new Date(d.getFullYear(),d.getMonth()+1,day);return iso(x);}
    return null;
  }
  window.hkVoiceDate=dateFrom;
  function after(t,keys){
    for(const k of keys){let i=t.indexOf(k);if(i>=0)return t.slice(i+k.length).replace(/^[\s:،,-]+/,'').trim();}
    return '';
  }
  function accounts(){return typeof BANK_ACCOUNTS!=='undefined'?BANK_ACCOUNTS:[];}
  function account(t){
    let acc=accounts().find(a=>a!=='Cash'&&t.includes(low(a)));
    if(acc)return acc;
    if(/\bcash\b|naqad|نقد|کیش/.test(t))return 'Cash';
    if(/\bbank\b|بینک/.test(t))return accounts().find(a=>a!=='Cash')||null;
    return null;
  }

  // ── Fill the open form; returns a list of what was filled (empty = nothing) ──
  async function fill(raw){
    let t=low(digits(raw)),done=[];
    if(open('orderModal')){
      let note=after(t,['note','نوٹ']);
      let tt=note?t.slice(0,t.indexOf(note)):t;
      const upto=keys=>tt.match(new RegExp('(?:'+keys+')\\s*((?:(?!advance|ایڈوانس|peshgi|پیشگی|delivery|dilivery|ڈیلیوری|karigar|کاریگر|note|نوٹ|status|payment|پیمنٹ)[^,،])*)'));
      let adv=upto('advance|ایڈوانس|peshgi|پیشگی');
      if(adv){let a=amount(adv[1]);if(a&&setv('orderAdvance',a))done.push('Advance '+fmtRs(a));tt=tt.replace(adv[0],' ');}
      let dl=upto('delivery|dilivery|ڈیلیوری');
      if(dl){let d=dateFrom(dl[1]);if(d&&setv('orderDeliveryDate',d))done.push('Delivery '+d);tt=tt.replace(dl[0],' ');}
      let kr=upto('karigar|کاریگر');
      if(kr&&window.hkFindByName){let k=hkFindByName(karigars,kr[1]);if(k&&setv('orderKarigarId',k.id))done.push('Karigar '+k.name);tt=tt.replace(kr[0],' ');}
      let st=[['delivered',['delivered','ڈلیور']],['ready',['ready','tayyar','تیار']],['polishing',['polish','پالش']],['assembly',['assembly']],['cutting',['cutting','کٹنگ']]].find(([,w])=>has(tt,w));
      if(st&&/status|اسٹیٹس/.test(tt)&&setv('orderStatus',st[0]))done.push('Status '+st[0]);
      if(note&&setv('orderNote',(document.getElementById('orderNote').value+' '+raw.slice(raw.toLowerCase().indexOf(note))).trim()))done.push('Note');
      let lines=doorsFrom(tt);
      if(lines.length){await hkDictateOrder(tt,lines);done.push(lines.length+' darwaze');}
      else if(!document.getElementById('orderPartyId')?.value||/party|gahak|پارٹی|گاہک/.test(tt)){
        let p=window.hkFindByName&&hkFindByName(parties,tt);if(p&&setv('orderPartyId',p.id))done.push('Party '+p.name);
      }
      return done;
    }
    if(open('paymentModal')&&document.getElementById('payAmount')){
      let a=amount(t);if(a&&setv('payAmount',a))done.push('Raqam '+fmtRs(a));
      let acc=account(t);if(acc&&setv('payMethod',acc))done.push(acc);
      let n=after(t,['note','نوٹ']);if(n&&setv('payNote',n))done.push('Note');
      return done;
    }
    if(open('hkPeModal')){
      let a=amount(t);if(a&&setv('hkPeAmt',a)){window.hkPeShow&&hkPeShow();done.push('Raqam '+fmtRs(a));}
      let acc=account(t);if(acc&&setv('hkPeAcc',acc))done.push(acc);
      let p=window.hkFindByName&&hkFindByName(parties,t);if(p&&setv('hkPeParty',p.id)){window.hkPeShow&&hkPeShow();done.push(p.name);}
      return done;
    }
    if(open('expenseModal')||document.getElementById('expAmount')?.offsetParent){
      let a=amount(t);if(a&&setv('expAmount',a))done.push('Raqam '+fmtRs(a));
      let acc=account(t);if(acc&&setv('expAccount',acc))done.push(acc);
      let d=raw.replace(/[\d۰-۹,]+/g,' ').replace(/\b(hazar|hazaar|lakh|rupay|rupees|rs|kharcha|kharch|cash|bank)\b|ہزار|لاکھ|روپے|خرچہ|خرچ/gi,' ').replace(/\s+/g,' ').trim();
      if(d&&setv('expDesc',d))done.push('"'+d+'"');
      return done;
    }
    if(open('partyModal')){
      let ph=(t.match(/\d[\d\s-]{8,}\d/)||[''])[0].replace(/\D/g,'');
      if(ph&&setv('partyPhone',ph))done.push('Phone '+ph);
      let nm=t.match(/(?:naam|name|نام)\s*([^\d,،]+)/);if(nm){let v=nm[1].replace(/\b(phone|fone|area|فون)\b.*$/,'').trim().replace(/\b\w/g,c=>c.toUpperCase());if(v&&setv('partyName',v))done.push('Naam '+v);}
      let ar=after(t,['area','علاقہ','ilaqa']);if(ar&&setv('partyArea',ar.replace(/\d.*$/,'').trim()))done.push('Area');
      let ob=t.match(/(?:purana|opening|pichla|baqaya|پرانا|پچھلا|بقایا)\s*([^,،]*)/);if(ob){let a=amount(ob[1]);if(a&&setv('partyOpeningBalance',a))done.push('Purana '+fmtRs(a));}
      if(!done.length&&!document.getElementById('partyName').value){let v=raw.trim();setv('partyName',v);done.push('Naam '+v);}
      return done;
    }
    return done;
  }
  window.hkVoiceFill=fill;

  // A clear command for something else goes there, not into the open form.
  const NAV=['price','screen','order','newOrder','newEstimate','reminder','lagwayi','supplierPay','giveParty','karigarPay'];
  function elsewhere(text){
    let t=low(text);
    if(open('orderModal')&&(doorsFrom(t).length||/advance|ایڈوانس|peshgi|delivery|ڈیلیوری|karigar|کاریگر|\bnote\b|نوٹ|status/.test(t)))return false;
    if(open('partyModal')&&/naam|name|نام|phone|fone|فون|area|علاقہ|purana|opening|پرانا/.test(t))return false;
    if((open('paymentModal')||open('hkPeModal')||open('expenseModal'))&&/\bnote\b|نوٹ|cash|bank|نقد|بینک/.test(t)&&!/khata|کھاتہ|qeemat|قیمت/.test(t))return false;
    if(/khata|کھاتہ|qeemat|قیمت|\bkholo\b|کھولو|naya order|نیا آرڈر|yaad dahani|یاد دہانی|reminder/.test(t))return true;
    let v=window.hkUnderstand?hkUnderstand(text):{kind:'search'};
    if(open('expenseModal')&&v.kind==='expense')return false;
    if((open('paymentModal')||open('hkPeModal'))&&v.kind==='payment')return false;
    return NAV.includes(v.kind);
  }
  window.hkVoiceElsewhere=elsewhere;

  // Every spoken / typed command checks the open form first.
  let origApply=window.applyVoiceText;
  window.applyVoiceText=function(text,alts){
    let t=low(text);
    // "bas" while dictating an order goes to the old handler.
    if(open('orderModal')&&/^(bas|ho gaya|ho gya|stop|بس|ہو گیا)\b/.test(t.trim()))return origApply.apply(this,arguments);
    if(['orderModal','paymentModal','hkPeModal','expenseModal','partyModal'].some(open)&&!elsewhere(text)){
      let r=fill(text).then(done=>{
        if(done.length)showToast('✍️ '+done.join(' · '));
        else origApply.call(this,text,alts);
      });
      return {kind:'fill',pending:r};
    }
    // No form open: plain door talk with "order" or doors starts an order.
    let lines=doorsFrom(text);
    if(lines.length&&has(t,['order','آرڈر',...DOOR])&&!/qeemat|قیمت|price|rate/.test(t)){
      try{document.querySelectorAll('.modal.open').forEach(m=>{if(m.id!=='confirmModal')closeModal(m.id);});}catch(e){}
      hkDictateOrder(text,lines);
      return {kind:'order-doors',lines};
    }
    return origApply.apply(this,arguments);
  };

  // The Hukm box describes these too.
  let origDescribe=window.hkCmdDescribe;
  if(origDescribe)window.hkCmdDescribe=function(raw){
    let t=low(raw);
    if(open('orderModal')&&!/^(save|wapas|band|bas)/.test(t.trim())){
      let s=doorsFrom(t);
      if(s.length)return '📋 Darwaze: '+s.map(l=>`${l.w}x${l.h}×${l.qty}`).join(', ');
      if(/advance|delivery|karigar|note|ایڈوانس|ڈیلیوری|کاریگر/.test(t))return '✍️ Order form mein bharun';
    }
    if(['paymentModal','hkPeModal','expenseModal','partyModal'].some(open)&&!/^(save|wapas|band|bas)/.test(t.trim()))return '✍️ Khule form mein bharun';
    let s=doorsFrom(raw);
    if(s.length&&has(t,['order','آرڈر',...DOOR])&&!/qeemat|قیمت|price|rate/.test(t))return '📋 Naya order: '+s.map(l=>`${l.w}x${l.h}×${l.qty}`).join(', ');
    return origDescribe.apply(this,arguments);
  };

  // ── Round 🎤 on every screen: keeps listening until "bas" ──
  document.addEventListener('hk:ready',()=>{
    let nav=document.querySelector('.bottom-nav');
    if(nav&&!document.getElementById('hkNavMic')){
      let k=nav.querySelector('[data-tab="tabKhata"]');
      let html='<button class="nav-btn hk-nav-mic" id="hkNavMic" onclick="hkFabTap()" aria-label="Bol kar kaam karein"><span class="hk-nav-mic-i">🎤</span>Bolein</button>';
      if(k)k.insertAdjacentHTML('beforebegin',html);else nav.insertAdjacentHTML('beforeend',html);
    }
    // Every form gets a small mic in its header, so voice works with the form open.
    let om2=window.openModal;
    window.openModal=function(id){
      let r=om2.apply(this,arguments);
      try{
        if(!['confirmModal','hkVLog'].includes(id)){
          let head=document.querySelector('#'+id+' .modal-head');
          if(head&&!head.querySelector('.hk-mh-mic')){
            let x=head.querySelector('.modal-close');
            let b=document.createElement('button');b.className='hk-mh-mic';b.type='button';b.title='Bol kar bharein';b.textContent='🎤';
            b.onclick=e=>{e.stopPropagation();hkFabTap(true);};
            if(x)x.before(b);else head.appendChild(b);
          }
        }
      }catch(e){}
      return r;
    };
    // The order form's mic now uses the same non-stop listening.
    let om=window.openOrderModal;
    window.openOrderModal=function(){let r=om.apply(this,arguments);let b=document.getElementById('hkOrderMic');if(b){b.setAttribute('onclick','hkFabTap(true)');b.textContent='🎤 Bol kar likhwayein — "39 ke 5 darwaze", "advance 10 hazar", "delivery 15 tareekh" ("bas" par ruke)';}return r;};
  });
  window.hkFabTap=function(force){
    let c=document.getElementById('hkCmd');
    if(!force&&c&&/pill/.test(c.className)){window.hkCmdStop&&hkCmdStop();return;}
    if(!window.openCommand)return window.startVoice&&startVoice();
    window.hkCmdLagatar&&hkCmdLagatar(true);
    openCommand({voice:true,pill:true});
  };
})();
