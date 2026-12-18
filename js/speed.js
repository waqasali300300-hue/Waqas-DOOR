// HK Wood Doors ERP — staying quick as the data grows
// With years of data (thousands of orders, hundreds of parties) every save
// used to redraw every screen. Now:
//   • A save redraws only the screen that is open; the others are drawn when
//     they are opened.
//   • Long lists (orders, labour, bank) show the newest 100 / 200 first, with
//     "Aur dikhayein"; search still looks through everything.
//   • A party's orders come from one lookup table instead of searching all
//     orders for every party.
(function(){
  // ── Long lists ──
  const BASE={orders:100,labour:100,bank:200},LIM={};
  window.hkListLimit=k=>LIM[k]||BASE[k]||100;
  const LISTS=[['renderOrders','ordersList','orders','.order-card'],['renderLabourList','labourList','labour',':scope > div'],['renderBankBook','bankBookList','bank','.khata-card']];
  window.hkListMore=function(k,fn){LIM[k]=hkListLimit(k)+(BASE[k]||100)*2;window[fn]();};

  // ── Only the open screen is drawn ──
  const TAB={renderDashboard:'tabHome',renderOrders:'tabOrders',renderLabourList:'tabLabour',renderParties:'tabParties',renderKhata:'tabKhata',
    renderInventory:'tabInventory',renderExpenses:'tabExpenses',renderPurchases:'tabPurchases',renderSuppliers:'tabSuppliers',
    renderBankBook:'tabBankBook',renderProduction:'tabProduction',renderRecycleBin:'tabRecycle',renderReports:'tabReports'};
  const dirty=new Set();
  function open(tab){let t=document.getElementById(tab);return !t||t.classList.contains('active')||document.body.classList.contains('hk-render-all');}
  function wrapAll(){
    Object.entries(TAB).forEach(([fn,tab])=>{
      let orig=window[fn];if(typeof orig!=='function'||orig._hkLazy)return;
      let w=function(){
        if(!open(tab)){dirty.add(fn);return;}
        dirty.delete(fn);
        let r=orig.apply(this,arguments);
        let L=LISTS.find(x=>x[0]===fn);
        if(L){
          let list=document.getElementById(L[1]);
          let shown=list?list.querySelectorAll(L[3]).length:0;
          if(list&&shown>=hkListLimit(L[2]))list.insertAdjacentHTML('beforeend',`<button class="btn btn-outline hk-more" onclick="hkListMore('${L[2]}','${fn}')">⬇️ Aur dikhayein</button>`);
        }
        return r;
      };
      w._hkLazy=true;window[fn]=w;
    });
  }
  // A screen not yet drawn since the last change is drawn when opened.
  let origSwitch=window.switchTab;
  window.switchTab=function(tabId){
    let r=origSwitch.apply(this,arguments);
    Object.entries(TAB).forEach(([fn,tab])=>{if(tab===tabId&&dirty.has(fn)){try{window[fn]();}catch(e){console.warn(fn,e);}}});
    return r;
  };
  window.hkRenderEverything=function(){document.body.classList.add('hk-render-all');try{renderAll();}finally{document.body.classList.remove('hk-render-all');}};

  // ── A party's orders from one lookup table ──
  let map=null,mapArr=null,mapLen=-1;
  function build(){
    map=new Map();
    orders.forEach(o=>{let a=map.get(o.partyId);if(!a)map.set(o.partyId,a=[]);a.push(o);});
    mapArr=orders;mapLen=orders.length;
    setTimeout(()=>{map=null;},0);   // valid for this moment only, rebuilt on the next one
  }
  window.getPartyOrders=function(partyId){
    if(!map||mapArr!==orders||mapLen!==orders.length)build();
    return (map.get(partyId)||[]).slice();
  };
  let origSave=window.saveAll;
  window.saveAll=function(){map=null;return origSave.apply(this,arguments);};

  document.addEventListener('hk:ready',()=>setTimeout(wrapAll,0));
  wrapAll();
})();
