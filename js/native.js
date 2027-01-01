// HK Wood Doors ERP — Android app (APK) support
// The APK carries all app files inside it (no website needed to open). Inside the
// APK a few browser features work differently, so they are handled here:
//   • PDF / Excel / backup files: saved to the phone and the share sheet opens
//   • WhatsApp, phone and other links: open in their own app
//   • Links sent to customers point to the online copy, not to the phone
//   • A daily backup file in Documents/HK Doors/Backup (kept 15 days), so the data
//     is safe on the phone even without internet or if the app is removed
//   • A note when a newer APK is available
// In a normal browser this file only adds the "Android App (APK)" menu item.
(function(){
  const PUBLIC_BASE='https://waqasali300300-hue.github.io/Waqas-DOOR/';
  const APK_URL='https://github.com/waqasali300300-hue/Waqas-DOOR/releases/download/apk-latest/'+(window.HK_WA_APK?'HK-Doors-WhatsApp.apk':'HK-Doors.apk');
  const RELEASE_API='https://api.github.com/repos/waqasali300300-hue/Waqas-DOOR/releases/tags/apk-latest';
  let cap=window.Capacitor;
  let native=!!(cap&&typeof cap.isNativePlatform==='function'&&cap.isNativePlatform());
  window.hkNative=native;
  window.hkApkUrl=APK_URL;
  // Base address for links that other people open (catalog, order status, join code).
  window.hkPublicBase=function(){
    return native?PUBLIC_BASE:location.origin+location.pathname.replace(/[^/]*$/,'');
  };

  function addMenu(){
    if(native||document.getElementById('hkApkBtn'))return;
    let anchor=[...document.querySelectorAll('.drawer-item')].find(b=>(b.getAttribute('onclick')||'').includes('openFbSetup'));
    if(!anchor)return;
    anchor.insertAdjacentHTML('beforebegin',`<button class="drawer-item" id="hkApkBtn" onclick="openApkInfo();closeDrawer();"><span class="t-icon">📱</span>Android App (APK)</button>`);
  }
  window.openApkInfo=function(){
    let m=document.getElementById('hkApkModal');
    if(!m){
      m=document.createElement('div');m.className='modal';m.id='hkApkModal';
      m.innerHTML=`<div class="modal-box" style="max-width:460px;"><div class="modal-head">📱 Android App (APK) <button class="modal-close" onclick="closeModal('hkApkModal')">✕</button></div><div class="modal-body" id="hkApkBody"></div></div>`;
      document.body.appendChild(m);
    }
    document.getElementById('hkApkBody').innerHTML=`
      <p style="font-size:11px;line-height:1.7;">Yeh app ki APK file hai — phone mein install ho kar alag app ki tarah chalti hai, website ke baghair khulti hai.</p>
      <ol style="font-size:11px;line-height:1.8;padding-left:18px;margin:8px 0;">
        <li>Neeche wala button dabayein — <b>HK-Doors.apk</b> download hogi.</li>
        <li>Download khol kar <b>Install</b> dabayein. Phone poochhe to "Is source se install ki ijazat" de dein.</li>
        <li>Nayi app khol kar ☰ → <b>Cloud Backup Setup</b> → yahan wala <b>link code</b> paste karein aur password likhein — sara data aa jayega.</li>
      </ol>
      <a class="btn btn-primary" style="width:100%;justify-content:center;text-decoration:none;" href="${APK_URL}">⬇️ APK Download Karein</a>
      <p style="font-size:9px;color:var(--gray-500);margin-top:8px;">APK file ko WhatsApp par khud ko bhej kar ya Google Drive mein rakh kar mehfooz kar sakte hain.</p>`;
    openModal('hkApkModal');
  };

  if(!native){
    document.addEventListener('hk:ready',addMenu);
    return;
  }

  // ════════ Inside the APK ════════
  document.documentElement.classList.add('hk-native');
  let P=()=>cap.Plugins||{};

  function blobToBase64(blob){
    return new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]||'');r.onerror=rej;r.readAsDataURL(blob);});
  }
  async function saveAndShare(href,name){
    try{
      let blob=await (await fetch(href)).blob();
      let data=await blobToBase64(blob);
      let fs=P().Filesystem;
      if(!fs)throw new Error('Filesystem nahi mila');
      // A copy stays in Documents/HK Doors so the file is safe on the phone.
      let saved=false;
      try{await fs.writeFile({path:'HK Doors/'+name,data,directory:'DOCUMENTS',recursive:true});saved=true;}catch(e){}
      let tmp=await fs.writeFile({path:name,data,directory:'CACHE'});
      showToast(saved?'✅ Save ho gaya: Documents → HK Doors':'✅ File tayyar');
      if(P().Share)await P().Share.share({title:name,files:[tmp.uri]}).catch(()=>{});
    }catch(e){
      console.warn('APK save:',e);
      showToast('⚠️ File save nahi hui: '+(e&&e.message||e));
    }
  }
  // Every download in the app goes through a link with a "download" name.
  let origClick=HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click=function(){
    if(this.download&&/^(blob:|data:)/.test(this.href)){saveAndShare(this.href,this.download);return;}
    return origClick.call(this);
  };
  document.addEventListener('click',e=>{
    let a=e.target.closest&&e.target.closest('a[download]');
    if(a&&/^(blob:|data:)/.test(a.href)){e.preventDefault();saveAndShare(a.href,a.download);}
  },true);

  // WhatsApp, phone, maps and other outside links open in their own app.
  function external(url){
    try{let u=new URL(url,location.href);return u.origin!==location.origin;}catch(e){return false;}
  }
  window.hkOpenOutside=url=>openOutside(url);
  function openOutside(url){
    let l=P().AppLauncher;
    if(l)l.openUrl({url}).catch(()=>{location.href=url;});
    else location.href=url;
  }
  let origOpen=window.open;
  window.open=function(url){
    if(url&&external(url)){openOutside(String(url));return null;}
    return origOpen.apply(window,arguments);
  };
  document.addEventListener('click',e=>{
    let a=e.target.closest&&e.target.closest('a[href]');
    if(!a||a.hasAttribute('download'))return;
    let href=a.getAttribute('href');
    if(href&&!href.startsWith('#')&&external(a.href)){e.preventDefault();openOutside(a.href);}
  },true);

  // Photo viewer used a new browser window; show it inside the app instead.
  function photoViewer(src){
    let ov=document.createElement('div');
    ov.style.cssText='position:fixed;inset:0;z-index:20000;background:#111;display:flex;align-items:center;justify-content:center;';
    ov.innerHTML=`<img style="max-width:100%;max-height:100%;"><button style="position:absolute;top:14px;right:14px;width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.2);color:#fff;font-size:18px;">✕</button>`;
    ov.querySelector('img').src=src;
    ov.onclick=()=>ov.remove();
    document.body.appendChild(ov);
  }

  // Photo fields: the APK's file picker only shows the gallery, so ask
  // "Camera or Gallery?" first (in Chrome the phone asked this itself).
  function photoSource(done){
    let ov=document.createElement('div');
    ov.className='hk-src-sheet';
    ov.innerHTML=`<div class="hk-src-box"><div class="hk-src-title">📷 Tasveer kahan se?</div>
      <button data-s="camera">📷 Camera se kheenchein</button>
      <button data-s="gallery">🖼️ Gallery se chunein</button>
      <button data-s="" class="hk-src-cancel">Cancel</button></div>`;
    ov.addEventListener('click',e=>{
      let b=e.target.closest('button');
      if(!b&&e.target!==ov)return;
      ov.remove();
      if(b&&b.dataset.s)done(b.dataset.s);
    });
    document.body.appendChild(ov);
  }
  document.addEventListener('click',e=>{
    let inp=e.target;
    if(!(inp instanceof HTMLInputElement)||inp.type!=='file')return;
    if(inp._hkPicked){inp._hkPicked=false;return;}
    if(inp._hkCap){inp.removeAttribute('capture');inp._hkCap=false;}
    // Fields that always use the camera (bill photo) keep their own setting.
    if(!/image/.test(inp.accept||'')||inp.hasAttribute('capture'))return;
    e.preventDefault();
    photoSource(src=>{
      if(src==='camera'){inp.setAttribute('capture','environment');inp._hkCap=true;}
      inp._hkPicked=true;
      inp.click();
    });
  },true);

  // ── Daily backup file ──
  const BK_DIR='HK Doors/Backup',BK_KEEP=15,BK_SEEN='hk_file_backup_day';
  function day(){return new Date().toISOString().slice(0,10);}
  async function fileBackup(force){
    let fs=P().Filesystem;if(!fs||typeof getDataSnapshot!=='function')return false;
    let d=day();
    try{if(!force&&localStorage.getItem(BK_SEEN)===d)return false;}catch(e){}
    try{
      let json=JSON.stringify({savedAt:new Date().toISOString(),app:'HK Doors',data:getDataSnapshot()});
      await fs.writeFile({path:`${BK_DIR}/HK_Doors_Backup_${d}.json`,data:json,directory:'DOCUMENTS',encoding:'utf8',recursive:true});
      try{localStorage.setItem(BK_SEEN,d);localStorage.setItem('hk_file_backup_at',new Date().toISOString());}catch(e){}
      // Keep the latest BK_KEEP days only.
      try{
        let files=((await fs.readdir({path:BK_DIR,directory:'DOCUMENTS'})).files||[]).map(f=>typeof f==='string'?f:f.name)
          .filter(n=>/^HK_Doors_Backup_\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
        for(const n of files.slice(0,Math.max(0,files.length-BK_KEEP)))await fs.deleteFile({path:`${BK_DIR}/${n}`,directory:'DOCUMENTS'}).catch(()=>{});
      }catch(e){}
      return true;
    }catch(e){console.warn('File backup:',e);return false;}
  }
  window.hkFileBackupNow=async function(){
    showToast(await fileBackup(true)?'✅ Backup file ban gayi: Documents → HK Doors → Backup':'⚠️ Backup file nahi bani');
    if(document.getElementById('settingsModal')?.classList.contains('open'))openSettingsModal();
  };
  function addBackupInfo(){
    let orig=window.openSettingsModal;if(!orig||orig._hkFile)return;
    let wrapped=function(){
      let r=orig.apply(this,arguments);
      let info=document.getElementById('hkStorageInfo');
      if(info&&!document.getElementById('hkFileBackupRow')){
        let at='';try{at=localStorage.getItem('hk_file_backup_at')||'';}catch(e){}
        info.insertAdjacentHTML('afterend',`<div id="hkFileBackupRow" style="margin-top:8px;font-size:9px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <span>📁 Roz ki backup file: Documents → HK Doors → Backup${at?` (aakhri: ${esc(new Date(at).toLocaleString('en-PK'))})`:''}</span>
          <button class="btn btn-outline btn-xs" onclick="hkFileBackupNow()">Abhi backup</button></div>`);
      }
      return r;
    };
    wrapped._hkFile=true;
    window.openSettingsModal=wrapped;
  }

  // Tell the owner when a newer APK is out.
  async function checkUpdate(){
    let mine=Number(window.HK_APK_BUILD)||0;if(!mine||window.HK_STORE==='play')return; // Play updates its own copy
    try{
      let r=await fetch(RELEASE_API,{cache:'no-store'});if(!r.ok)return;
      let m=/build:(\d+)/.exec((await r.json()).body||'');
      if(m&&Number(m[1])>mine){
        let b=document.createElement('button');
        b.className='hk-apk-update';
        b.textContent='⬆️ App ka naya version aa gaya — dabayein';
        b.onclick=()=>{openOutside(APK_URL);b.remove();};
        document.body.appendChild(b);
        setTimeout(()=>b.remove(),20000);
      }
    }catch(e){}
  }

  document.addEventListener('hk:ready',()=>{
    window.viewOrderPhotoFull=photoViewer;
    addBackupInfo();
    setTimeout(checkUpdate,4000);
    setTimeout(()=>fileBackup(false),6000);
  });
})();
