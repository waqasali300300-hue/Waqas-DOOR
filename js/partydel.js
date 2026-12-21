// HK Wood Doors ERP — deleting a party with its whole khata (and getting it back)
// Before, deleting a party removed only the name; its orders and payments
// stayed behind as "Unknown". Now one delete takes the party, its orders
// (with their payments), its direct payments and their cash-book lines to
// the Recycle Bin together, and Restore brings all of it back.
// Karigar labour records and money paid to a supplier on the party's behalf
// stay as they are (that work was done / that money was paid).
(function(){
  function num(v){return parseFloat(v)||0;}
  function parts(p){
    let os=orders.filter(o=>o.partyId===p.id);
    let txIds=new Set();
    os.forEach(o=>(o.payments||[]).forEach(x=>{if(x.bankTxId&&!x.linkId)txIds.add(x.bankTxId);}));
    (p.partyPayments||[]).forEach(x=>{if(x.bankTxId&&!x.linkId)txIds.add(x.bankTxId);});
    (p.paidOut||[]).forEach(x=>{if(x.bankTxId)txIds.add(x.bankTxId);});
    let txs=bankTransactions.filter(t=>txIds.has(t.id));
    let pays=os.reduce((s,o)=>s+(o.payments||[]).length,0)+(p.partyPayments||[]).length;
    return {os,txs,pays};
  }
  window.openPartyDelete=function(pid){
    let p=getPartyById(pid);if(!p)return;
    let x=parts(p),bal=getPartyBalance(p);
    customConfirm(`${p.name} aur us ka sara khata mitayein? (${x.os.length} order, ${x.pays} payment, baqaya: ${bal>=1?'lene hain '+fmtRs(bal):bal<=-1?'dene hain '+fmtRs(-bal):'saaf'}). Sab Recycle Bin mein jayega — ghalti ho to wahan se wapas la sakte hain.`,()=>hkPartyDeleteDo(pid),{title:'🗑 Party delete',okText:'Haan, mita do',danger:true});
  };
  window.hkPartyDeleteDo=function(pid){
    let p=getPartyById(pid);if(!p)return;
    let x=parts(p),ids=new Set(x.txs.map(t=>t.id)),oids=new Set(x.os.map(o=>o.id));
    deletedItems.push({type:'party',data:{party:p,orders:x.os,txs:x.txs},deletedAt:new Date().toISOString()});
    parties=parties.filter(y=>y.id!==pid);
    orders=orders.filter(o=>!oids.has(o.id));
    bankTransactions=bankTransactions.filter(t=>!ids.has(t.id));
    document.querySelectorAll('.modal.open').forEach(m=>{if(m.id!=='confirmModal')closeModal(m.id);});
    saveAll();renderAll();
    showToast(`🗑 ${p.name} aur us ka khata Recycle Bin mein (${x.os.length} order)`);
  };
  // The old delete buttons use the full delete too.
  window.deleteParty=function(id){openPartyDelete(id);};

  // Recycle Bin: show and restore a deleted party with everything.
  let origBin=window.renderRecycleBin;
  window.renderRecycleBin=function(){
    let r=origBin.apply(this,arguments);
    try{
      let list=document.getElementById('recycleList');if(!list)return r;
      [...list.children].forEach((card,i)=>{
        let item=deletedItems[i];if(!item||item.type!=='party')return;
        let span=card.querySelector('span');
        if(span)span.textContent=`👤 ${item.data.party.name} — khata ke saath (${item.data.orders.length} order)`;
      });
    }catch(e){}
    return r;
  };
  let origRestore=window.restoreItem;
  window.restoreItem=function(idx){
    let item=deletedItems[idx];
    if(item&&item.type==='party'){
      let d=item.data,now=new Date().toISOString();
      if(!parties.some(p=>p.id===d.party.id)){d.party.updatedAt=now;parties.push(d.party);}
      d.orders.forEach(o=>{if(!orders.some(y=>y.id===o.id)){o.updatedAt=now;orders.push(o);}});
      d.txs.forEach(t=>{if(!bankTransactions.some(y=>y.id===t.id))bankTransactions.push(t);});
      deletedItems.splice(idx,1);
      saveAll();renderRecycleBin();renderAll();
      showToast(`↩️ ${d.party.name} aur us ka khata wapas aa gaya`);
      return;
    }
    return origRestore.apply(this,arguments);
  };

  // A delete button on every khata card and inside the khata.
  let origKhata=window.renderKhata;
  window.renderKhata=function(){
    let r=origKhata.apply(this,arguments);
    try{
      document.querySelectorAll('#khataContent .hk-k3-card').forEach(card=>{
        let ed=card.querySelector('[onclick^="openPartyModal("]');if(!ed||card.querySelector('.hk-pdel'))return;
        let id=(ed.getAttribute('onclick').match(/\d+/)||[])[0];if(!id)return;
        ed.insertAdjacentHTML('afterend',` <button class="btn btn-outline btn-xs hk-pdel" title="Party delete" onclick="openPartyDelete(${id})">🗑</button>`);
      });
    }catch(e){}
    return r;
  };
  let origLedger=window.openPartyLedger;
  window.openPartyLedger=function(pid){
    let r=origLedger.apply(this,arguments);
    try{
      let t=document.querySelector('#hkK2 .hk-k2-title');
      if(t&&!t.querySelector('.hk-pdel'))t.insertAdjacentHTML('beforeend',` <button class="btn btn-outline btn-xs hk-pdel" onclick="openPartyDelete(${pid})">🗑 Delete</button>`);
    }catch(e){}
    return r;
  };
})();
