// HK Wood Doors ERP — Hukm: run the whole app by speaking or typing
// One box, opened from Home, the 🎤 in the header and the menu:
//   • Type or speak. Speech is written into the box as you talk.
//   • Before acting it shows what it understood ("Ye karunga: …").
//   • 🔁 Lagatar: after each command it listens again, as a small bar at the
//     bottom, until you say "bas". The screen it opened stays in view.
//   • Besides every voice command the app knows, it can also:
//       save karo · wapas / band karo · order 21 ready (any status) ·
//       nayi party Aziz 03001234567 · Aziz ko call · Aziz ko whatsapp ·
//       home · madad
(function(){
  function low(t){return String(t||'').toLowerCase().trim();}
  function has(t,words){return words.some(w=>t.includes(w));}
  function digits(t){return String(t||'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));}
  const HIST='hk_cmd_hist';
  const STOP=['bas','ruk jao','sunna band','listening band','بس','رک جاؤ'];
  const STATUS=[['delivered',['deliver','de diya','de dia','ڈلیور','دے دیا']],['ready',['ready','tayyar','tiyar','تیار']],['polishing',['polish','پالش']],
    ['assembly',['assembly','jor','جوڑ']],['cutting',['cutting','kat','کٹنگ']],['pending',['pending','baqi','شروع نہیں']]];
  const HELP=['Aziz ka khata','Aziz ka order 45 80 5, 39 80 5','payment Aziz 20 hazar','Imran ko 2 lakh diye','kharcha bijli 5000','order 21 ready',
    'nayi party Saleem 03001234567','Aziz ko call','mera kul hisaab','save karo','wapas'];

  // ── Top open window and its main button ──
  function topModal(){
    let open=[...document.querySelectorAll('.modal.open')].filter(m=>m.id!=='confirmModal');
    return open.sort((a,b)=>(parseInt(b.style.zIndex)||500)-(parseInt(a.style.zIndex)||500))[0]||null;
  }
  function saveButton(m){
    if(!m)return null;
    let btns=[...m.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&!b.disabled&&!b.classList.contains('modal-close'));
    return btns.find(b=>/💾|\bsave\b|receive payment/i.test(b.textContent))||btns.find(b=>b.classList.contains('btn-primary')||b.classList.contains('btn-success'))||null;
  }
  function partyIn(t){return window.hkFindByName?hkFindByName(parties,t):null;}

  // ── Commands this box adds; each returns {text, run} or null ──
  function extra(raw){
    let t=low(digits(raw));
    if(!t)return null;
    if(has(t,['madad','help','kya bol','کیا بول','مدد']))return {text:'❓ Kya bol sakte hain — misalein dikhaun',run:()=>{openCommand();showHelp();return 'keep';}};
    if(/^(save|sev|سیو|محفوظ)\b|\b(save|sev)\s*(karo|kar do|kardo|karein|kr do)|محفوظ کرو|سیو کرو/.test(t)){
      let b=saveButton(topModal());
      return {text:b?'💾 Save dabaun — '+b.textContent.trim().slice(0,30):'💾 Save — koi khula form nahi',run:()=>{if(!b){showToast('⚠️ Koi khula form nahi');return;}b.click();showToast('💾 Save kar diya');}};
    }
    if(/^(wapas|wapis|peeche|piche|back|close|band karo|band kar do|واپس|پیچھے|بند کرو)$/.test(t)){
      return {text:'↩️ Wapas jaun',run:()=>{
        let m=topModal();
        if(m)closeModal(m.id);
        else if(document.getElementById('drawerNav')?.classList.contains('open'))closeDrawer();
        else switchTab('tabHome');
      }};
    }
    if(/^(home|ghar|ہوم|گھر)( par| pe| jao| chalo)?$/.test(t))return {text:'🏠 Home',run:()=>switchTab('tabHome')};
    let on=t.match(/(?:order|ord|آرڈر)\s*(?:no|number|نمبر)?\s*[-#]?\s*(\d+)/);
    if(on){
      let st=STATUS.find(([,w])=>has(t,w));
      let o=orders.find(x=>String(x.orderNo||'').replace(/\D/g,'')===on[1]);
      if(st&&o)return {text:`🏭 ${o.orderNo} (${getPartyName(o.partyId)}) → ${st[0]}`,run:()=>{updateOrderStatus(o.id,st[0]);renderAll();showToast(`✅ ${o.orderNo}: ${st[0]}`);}};
    }
    let np=t.match(/^(?:nayi|naya|new|نئی|نیا)\s*(?:party|gahak|customer|grahak|پارٹی|گاہک)\s*(.*)$/);
    if(np){
      let phone=(np[1].match(/\d[\d\s-]{8,}\d/)||[''])[0].replace(/\D/g,'');
      let name=np[1].replace(/\d[\d\s-]{8,}\d/,'').replace(/\s+/g,' ').trim();
      name=name.replace(/\b\w/g,c=>c.toUpperCase());
      return {text:`👤 Nayi party: ${name||'(naam likhein)'}${phone?' · '+phone:''}`,run:async()=>{
        openPartyModal();await wait(60);
        let n=document.getElementById('partyName'),p=document.getElementById('partyPhone');
        if(n&&name)n.value=name;if(p&&phone)p.value=phone;
        showToast('👤 Check kar ke Save dabayein (ya bolein "save karo")');
      }};
    }
    let p=partyIn(t);
    if(p&&has(t,['call','kaal','fone kar','phone kar','phone milao','کال','فون کر','فون ملاؤ'])){
      return {text:`📞 ${p.name} ko call${p.phone?' — '+p.phone:' (phone nahi)'}`,run:()=>{if(!p.phone)return showToast('⚠️ Is party ka phone nahi');location.href='tel:'+String(p.phone).replace(/[^\d+]/g,'');}};
    }
    if(p&&has(t,['whatsapp','watsapp','whats app','واٹس','وٹس'])&&!has(t,['yaad','reminder','یاد'])){
      return {text:`💬 ${p.name} ko WhatsApp`,run:()=>{if(!p.phone)return showToast('⚠️ Is party ka phone nahi');openWA(p.phone,'Assalam-o-Alaikum '+p.name+',\n');}};
    }
    return null;
  }

  // ── What the app will do, in words, before doing it ──
  function describe(raw){
    let x=extra(raw);if(x)return x.text;
    if(window.hkParseDoors){
      let lines=hkParseDoors(raw),t=low(raw);
      if(lines.length&&(has(t,['order','آرڈر','darwaz','دروازے','door'])||document.getElementById('orderModal')?.classList.contains('open')))
        return '📋 Order mein darwaze: '+lines.map(l=>`${l.w}x${l.h}×${l.qty}`).join(', ');
    }
    let v=window.hkUnderstand?hkUnderstand(raw):{kind:'search',text:raw};
    let n=x=>x&&x.name||'',amt=v.amount?' '+fmtRs(v.amount):'';
    switch(v.kind){
      case 'ledger':return `📒 ${n(v.party)} ka khata kholun`;
      case 'payment':return `💵 ${v.party?n(v.party)+' ki ':''}payment${amt} likhun`;
      case 'expense':return `🧾 Kharcha${amt}${v.words?' — '+v.words:''}`;
      case 'lagwayi':return `🔁 ${n(v.party)} ne ${n(v.supplier)} ko${amt} diye`;
      case 'supplierPay':return `📤 ${n(v.supplier)} ko payment${amt}`;
      case 'giveParty':return `💸 ${n(v.party)} ko${amt} diye`;
      case 'karigarPay':return `👷 ${n(v.karigar)} ko mazdoori${amt}`;
      case 'newOrder':return `📋 Naya order${v.party?' — '+n(v.party):''}`;
      case 'newEstimate':return `📝 Naya estimate${v.party?' — '+n(v.party):''}`;
      case 'price':return `💲 Qeemat: ${v.size}${v.design?' '+v.design.name:''}${v.qty?' × '+v.qty:''}`;
      case 'reminder':return v.party?`🔔 ${n(v.party)} ko yaad dahani`:'🔔 Sab ko yaad dahani';
      case 'order':return `📋 ${v.order.orderNo} kholun`;
      case 'screen':return `📂 ${v.word} kholun`;
      case 'karigar':return `👷 ${n(v.karigar)}`;
      default:return `🔍 "${raw}" talash karun`;
    }
  }
  window.hkCmdDescribe=describe;

  // ── Run one command ──
  function remember(t){
    try{let h=JSON.parse(localStorage.getItem(HIST)||'[]').filter(x=>x!==t);h.unshift(t);localStorage.setItem(HIST,JSON.stringify(h.slice(0,8)));}catch(e){}
  }
  function wait(ms){return new Promise(r=>setTimeout(r,ms));}
  const STOP_RE=/^(bas|ruk jao|sunna band|listening band|ho gaya|ho gya|بس|رک جاؤ|ہو گیا)\b/;
  async function run(raw,alts){
    raw=String(raw||'').trim();if(!raw)return;
    window._hkHeard=raw;
    if(window.hkNormSpeech){raw=hkNormSpeech(raw);alts=(alts||[]).map(hkNormSpeech);}
    if(window.hkSessionTake&&hkSessionTake(raw,alts))return 'session';
    if(STOP_RE.test(low(raw))){
      stopListening();hide();
      if(document.getElementById('orderModal')?.classList.contains('open'))window.applyVoiceText(raw,alts);
      else showToast('🎤 Theek hai — band');
      return 'stop';
    }
    remember(raw);
    let x=extra(raw);
    if(x){
      let keep=await x.run();
      if(keep!=='keep')afterRun();
      return 'extra';
    }
    afterRun();
    window.applyVoiceText(raw,alts);
    return 'voice';
  }
  window.hkCmdRun=run;
  function afterRun(){if(lagatar&&listening!=='off')pill('Sun raha hoon…');else hide();}

  // ── The box ──
  function box(){
    let b=document.getElementById('hkCmd');
    if(!b){
      b=document.createElement('div');b.id='hkCmd';b.className='hk-cmd';
      b.innerHTML=`<div class="hk-cmd-back" onclick="closeCommand()"></div>
        <div class="hk-cmd-sheet">
          <div class="hk-cmd-head"><b>🎤 Hukm — boliye ya likhiye</b><button class="modal-close" onclick="closeCommand()">✕</button></div>
          <div class="hk-cmd-row">
            <input id="hkCmdIn" class="form-input" placeholder="maslan: Aziz ka khata" autocomplete="off" enterkeyhint="go">
            <button class="hk-cmd-mic" id="hkCmdMic" onclick="hkCmdListen()">🎤</button>
          </div>
          <div class="hk-cmd-will" id="hkCmdWill"></div>
          <button class="btn btn-primary hk-cmd-go" id="hkCmdGo" onclick="hkCmdRun(document.getElementById('hkCmdIn').value)">✅ Karo</button>
          <label class="hk-cmd-lag"><input type="checkbox" id="hkCmdLag" onchange="hkCmdLagatar(this.checked)"> 🔁 Lagatar sunein — har hukm ke baad phir sune ("bas" bolne tak)</label>
          <div class="hk-cmd-list" id="hkCmdList"></div>
        </div>
        <div class="hk-cmd-pill"><span class="hk-cmd-wave"><i></i><i></i><i></i><i></i></span>
          <div class="hk-cmd-live"><b id="hkCmdPillT">Boliye…</b><small id="hkCmdPillW">"bas" bolein ya ✋ dabayein to ruk jayega</small></div>
          <button onclick="hkCmdOpenFull()" title="Likh kar">⌨️</button><button class="stop" onclick="hkCmdStop()">✋ Bas</button></div>`;
      document.body.appendChild(b);
      let inp=b.querySelector('#hkCmdIn');
      inp.addEventListener('input',()=>{preview();});
      inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run(inp.value);}else if(e.key==='Escape')closeCommand();});
    }
    return b;
  }
  function preview(){
    let v=document.getElementById('hkCmdIn')?.value||'',el=document.getElementById('hkCmdWill');
    if(el)el.innerHTML=v.trim()?'Ye karunga: <b>'+esc(describe(v))+'</b>':'';
    let go=document.getElementById('hkCmdGo');if(go)go.disabled=!v.trim();
    list(v);
  }
  function list(v){
    let el=document.getElementById('hkCmdList');if(!el)return;
    let q=low(v),items=[];
    if(q.length>=2){
      parties.filter(p=>low(p.name).includes(q)).slice(0,4).forEach(p=>items.push([`📒 ${p.name} ka khata`,`${p.name} ka khata`]));
      suppliers.filter(s=>low(s.name).includes(q)).slice(0,2).forEach(s=>items.push([`🪵 ${s.name}`,`${s.name} ko payment`]));
    }
    let hist=[];try{hist=JSON.parse(localStorage.getItem(HIST)||'[]');}catch(e){}
    let head=items.length?'Mile':hist.length?'🕘 Pichle hukm':'Misalein';
    if(!items.length)items=(hist.length?hist:HELP).slice(0,8).map(h=>[h,h]);
    el.innerHTML=`<div class="hk-cmd-h">${head}</div>`+items.map(([label,cmd])=>`<button data-cmd="${esc(cmd)}" onclick="hkCmdPick(this.dataset.cmd)">${esc(label)}</button>`).join('');
  }
  function showHelp(){
    let el=document.getElementById('hkCmdList');if(!el)return;
    el.innerHTML='<div class="hk-cmd-h">Ye sab bol ya likh sakte hain</div>'+HELP.map(h=>`<button data-cmd="${esc(h)}" onclick="hkCmdPick(this.dataset.cmd)">“${esc(h)}”</button>`).join('');
  }
  window.hkCmdPick=function(c){let i=document.getElementById('hkCmdIn');if(i){i.value=c;preview();i.focus();}};
  window.openCommand=function(opts){
    let b=box();b.className='hk-cmd full';
    let i=document.getElementById('hkCmdIn');i.value='';preview();
    document.getElementById('hkCmdLag').checked=lagatar;
    try{closeDrawer&&closeDrawer();}catch(e){}
    if(opts&&opts.pill){pill('Boliye… ("bas" par ruke)');hkCmdListen();}
    else if(opts&&opts.voice)hkCmdListen();else setTimeout(()=>i.focus(),50);
  };
  window.hkCmdOpenFull=function(){stopListening();openCommand();};
  function hide(){let b=document.getElementById('hkCmd');if(b)b.className='hk-cmd';}
  window.closeCommand=function(){stopListening();hide();};
  function pill(msg){let b=box();b.className='hk-cmd pill';document.getElementById('hkCmdPillT').textContent=msg;let w=document.getElementById('hkCmdPillW');if(w)w.textContent='"bas" bolein ya ✋ dabayein to ruk jayega';}

  // ── Listening ──
  let lagatar=false,listening='off',rec=null;
  try{lagatar=localStorage.getItem('hk_cmd_lag')==='1';}catch(e){}
  window.hkCmdLagatar=function(on){lagatar=!!on;try{localStorage.setItem('hk_cmd_lag',on?'1':'0');}catch(e){}};
  function stopListening(){listening='off';if(rec){try{rec.abort();}catch(e){}rec=null;}let m=document.getElementById('hkCmdMic');if(m)m.classList.remove('on');}
  window.hkCmdStop=function(){stopListening();hide();showToast('🎤 Band');};
  // For the Bolo page: listen non-stop without showing the small bar.
  window.hkCmdListenQuiet=function(){box();lagatar=true;hide();hkCmdListen();};
  window.hkCmdStopQuiet=function(){stopListening();hide();};
  window.hkCmdIsListening=()=>listening==='on';
  function write(t,final){
    if(window.hkSessionLive)hkSessionLive(t,final);
    let i=document.getElementById('hkCmdIn');if(i){i.value=t;preview();}
    let pt=document.getElementById('hkCmdPillT');if(pt)pt.textContent=t;
    let pw=document.getElementById('hkCmdPillW');if(pw)pw.textContent=final?'→ '+describe(t):'…sun raha hoon';
  }
  window.hkCmdListen=async function(){
    let nsr=window.hkNative&&window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.SpeechRecognition;
    let SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!nsr&&!SR){showToast('⚠️ Is browser mein awaaz nahi chalti — likh kar hukm dein (ya Google Chrome)');document.getElementById('hkCmdIn')?.focus();return;}
    listening='on';
    let m=document.getElementById('hkCmdMic');if(m)m.classList.add('on');
    let w=document.getElementById('hkCmdWill');if(w&&!document.getElementById('hkCmdIn').value)w.innerHTML='🎤 Boliye…';
    if(nsr)return nativeOnce(nsr);
    rec=new SR();rec.lang=(window.hkSpeechLang?hkSpeechLang():'ur-PK');rec.interimResults=true;rec.maxAlternatives=5;rec.continuous=!!lagatar;
    let done=false;
    rec.onresult=e=>{
      for(let k=e.resultIndex;k<e.results.length;k++){
        let r=e.results[k],t=r[0].transcript;
        write(t,r.isFinal);
        if(r.isFinal&&t.trim()){done=true;let alts=[...r].slice(1).map(a=>a.transcript);setTimeout(()=>run(t,alts),120);}
      }
    };
    rec.onerror=e=>{
      if(e.error==='not-allowed'||e.error==='service-not-allowed'){stopListening();hide();showToast('⚠️ Mic ki ijazat dein (browser ki settings mein)');}
      else if(e.error==='network'){stopListening();hide();showToast('⚠️ Awaaz ke liye internet chahiye — ya likh kar hukm dein');}
      else if(e.error==='audio-capture'){stopListening();hide();showToast('⚠️ Mic nahi mila');}
    };
    rec.onend=()=>{
      rec=null;
      if(listening==='on'&&lagatar){setTimeout(()=>{if(listening==='on'&&lagatar)hkCmdListen();},150);return;}
      stopListening();
    };
    try{rec.start();}catch(e){}
  };
  let nativePopup=false,nativeFails=0,silent=0;
  try{nativePopup=localStorage.getItem('hk_voice_popup')==='1';}catch(e){}
  async function nativeOnce(sr){
    try{
      if(!(await sr.available()).available){stopListening();showToast('⚠️ Is phone par awaaz nahi mili — likh kar hukm dein');return;}
      let p=await sr.requestPermissions();
      if(p&&p.speechRecognition&&p.speechRecognition!=='granted'){stopListening();showToast('⚠️ Mic ki ijazat dein (phone settings → Apps → HK Doors → Permissions)');return;}
      if(nativePopup||typeof sr.addListener!=='function')return nativeWithPopup(sr);
      // Live: words appear while you speak; the phone ends the sentence when you pause.
      try{await sr.removeAllListeners();}catch(e){}
      let last='',alts=[],finished=false,guard=null;
      const finish=async()=>{
        if(finished)return;finished=true;clearTimeout(guard);
        try{await sr.removeAllListeners();}catch(e){}
        if(listening!=='on')return;
        if(last.trim()){
          silent=0;nativeFails=0;write(last,true);
          let res=await run(last,alts);
          if(res!=='stop'&&lagatar&&listening==='on'){setTimeout(()=>{if(listening==='on')hkCmdListen();},150);return;}
        }else if(lagatar&&listening==='on'&&++silent<8){setTimeout(()=>{if(listening==='on')hkCmdListen();},150);return;}
        stopListening();if(!last.trim())hide();
      };
      const arm=ms=>{clearTimeout(guard);guard=setTimeout(async()=>{try{await sr.stop();}catch(e){}finish();},ms);};
      await sr.addListener('partialResults',d=>{let m=(d&&d.matches)||[];if(m[0]&&m[0].trim()){last=m[0];alts=m.slice(1);write(last,false);arm(2600);}});
      await sr.addListener('listeningState',d=>{if(d&&d.status==='stopped')setTimeout(finish,120);});
      arm(9000);
      let r=await sr.start({language:(window.hkSpeechLang?hkSpeechLang():'ur-PK'),maxResults:5,partialResults:true,popup:false});
      if(r&&r.matches&&r.matches.length){last=r.matches[0];alts=r.matches.slice(1);finish();}
    }catch(e){
      // Two failures in a row: this phone needs the Google popup instead.
      if(++nativeFails>=2){nativePopup=true;try{localStorage.setItem('hk_voice_popup','1');}catch(x){}}
      stopListening();showToast('⚠️ Awaaz nahi suni — mic dobara dabayein');
    }
  }
  async function nativeWithPopup(sr){
    try{
      let r=await sr.start({language:(window.hkSpeechLang?hkSpeechLang():'ur-PK'),maxResults:5,prompt:'Boliye… (ruknay ke liye "bas")',partialResults:false,popup:true});
      let mm=(r&&r.matches)||[];
      if(!mm.length){stopListening();hide();return;}
      write(mm[0],true);
      let res=await run(mm[0],mm.slice(1));
      if(res!=='stop'&&lagatar&&listening==='on')setTimeout(()=>{if(listening==='on')hkCmdListen();},300);
      else stopListening();
    }catch(e){stopListening();hide();}
  }
  window.hkVoiceUsePopup=v=>{nativePopup=!!v;try{localStorage.setItem('hk_voice_popup',v?'1':'0');}catch(e){}};

  // ── Ways in ──
  document.addEventListener('hk:ready',()=>{
    let mic=document.getElementById('hkMicBtn');if(mic)mic.setAttribute('onclick','openCommand({voice:true})');
    let kp=document.getElementById('hmKpis');
    if(kp&&!document.getElementById('hkCmdBar'))kp.insertAdjacentHTML('beforebegin',`<div class="hk-cmd-bar" id="hkCmdBar">
      <button class="hk-cmd-bar-t" onclick="openCommand()">⌨️ Boliye ya likhiye — jo karna hai…</button>
      <button class="hk-cmd-bar-m" onclick="openCommand({voice:true})">🎤</button></div>`);
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='/'||e.ctrlKey||e.metaKey)return;
    let a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;
    e.preventDefault();openCommand();
  });
})();
