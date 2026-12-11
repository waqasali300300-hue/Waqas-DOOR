// HK Wood Doors ERP — listening language + turning Hindi script into the app's words
// The owner's phone hears him best in Hindi (हिंदी), which Google writes in
// Devanagari. Every voice feature understands Roman / Urdu words, so spoken
// Hindi is turned into those words before anything reads it:
//   "अवैस ने 5000 लिए, 800 चाय पे खर्चा" → "awais ne 5000 liye, 800 chai pe kharcha"
// Common words come from a word list (दरवाजे → darwaze, पेमेंट → payment …);
// anything else (names) is spelled out letter by letter (अवैस → awais).
// The listening language can be chosen: हिंदी (default) / اردو / English.
(function(){
  const LANGS=[['hi-IN','हिंदी'],['ur-PK','اردو'],['en-IN','English']];
  let lang='hi-IN';
  try{lang=localStorage.getItem('hk_speech_lang')||'hi-IN';}catch(e){}
  window.hkSpeechLang=v=>{if(v){lang=v;try{localStorage.setItem('hk_speech_lang',v);}catch(e){}}return lang;};
  window.hkSpeechLangs=LANGS;

  // Words said every day → the app's words.
  const WORDS={
    'दरवाजे':'darwaze','दरवाज़े':'darwaze','दरवाजा':'darwaza','दरवाज़ा':'darwaza','दरवाजों':'darwaze','डोर':'door','पीस':'piece','जोड़ी':'jori','जोडी':'jori',
    'ऑर्डर':'order','आर्डर':'order','ओर्डर':'order','नया':'naya','नई':'nayi','नयी':'nayi',
    'पेमेंट':'payment','पेमेंट्स':'payment','पैमेंट':'payment','भुगतान':'payment','वसूल':'wasool','जमा':'jama','आए':'aaye','आये':'aaye','मिले':'mile',
    'एडवांस':'advance','एडवान्स':'advance','पेशगी':'peshgi','डिलीवरी':'delivery','डिलिवरी':'delivery','तारीख':'tareekh','तारीख़':'tareekh','दिन':'din',
    'आज':'aaj','कल':'kal','परसों':'parson','नोट':'note','कारीगर':'karigar','कारिगर':'karigar','मजदूरी':'mazdoori','मज़दूरी':'mazdoori',
    'खर्चा':'kharcha','खर्च':'kharch','ख़र्चा':'kharcha','ख़र्च':'kharch','खर्चे':'kharche','ख़र्चे':'kharche',
    'लिए':'liye','लिये':'liye','लिया':'liya','ले':'le','गया':'gaya','गए':'gaye','गये':'gaye','उठाए':'uthaye',
    'दिए':'diye','दिये':'diye','दिया':'diya','दो':'do','दे':'de','देना':'dena','दीजिए':'dijiye',
    'ने':'ne','को':'ko','का':'ka','के':'ke','की':'ki','से':'se','में':'mein','मे':'mein','पे':'pe','पर':'par','और':'aur','फिर':'phir','भी':'bhi','वाले':'wale','वाला':'wala','वाली':'wali',
    'हजार':'hazar','हज़ार':'hazar','लाख':'lakh','करोड़':'crore','करोड':'crore','सौ':'sau','रुपये':'rupay','रुपए':'rupay','रूपये':'rupay','रुपया':'rupay',
    'बस':'bas','हो':'ho','हुआ':'hua','हुए':'hue','किया':'kiya','करो':'karo','कर':'kar','करें':'karein','नहीं':'nahi','नही':'nahi','जगह':'jagah','बल्कि':'balke',
    'आखिरी':'aakhri','आख़िरी':'aakhri','अखिरी':'aakhri','हटा':'hata','हटाओ':'hata do','मिटा':'mita','गलत':'ghalat','ग़लत':'ghalat',
    'पार्टी':'party','ग्राहक':'gahak','गाहक':'gahak','खाता':'khata','हिसाब':'hisaab','कुल':'kul','मेरा':'mera','मेरी':'meri','मेरे':'mere',
    'सेव':'save','सेव्ह':'save','वापस':'wapas','बंद':'band','कैश':'cash','नकद':'naqad','नक़द':'naqad','बैंक':'bank',
    'चाय':'chai','डीजल':'diesel','डीज़ल':'diesel','पेट्रोल':'petrol','बिजली':'bijli','बिल':'bill','किराया':'karaya','खाना':'khana','गोंद':'gond',
    'फोन':'phone','फ़ोन':'phone','कॉल':'call','व्हाट्सएप':'whatsapp','वॉट्सऐप':'whatsapp','नाम':'naam','एरिया':'area','पुराना':'purana','बकाया':'baqaya',
    'रेडी':'ready','तैयार':'tayyar','कटिंग':'cutting','पॉलिश':'polish','पालिश':'polish','डिलीवर':'deliver','स्टेटस':'status',
    'कीमत':'qeemat','क़ीमत':'qeemat','रेट':'rate','स्टॉक':'stock','लकड़ी':'lakri','रोजनामचा':'roznamcha','रोज़नामचा':'roznamcha','मदद':'madad',
    'एक':'ek','तीन':'teen','चार':'char','पांच':'paanch','पाँच':'paanch','छह':'chhe','छः':'chhe','सात':'saat','आठ':'aath','नौ':'nau','दस':'das','बीस':'bees','पचास':'pachas','डेढ़':'dedh','ढाई':'dhai'
  };
  const V={'अ':'a','आ':'aa','इ':'i','ई':'ee','उ':'u','ऊ':'oo','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ऋ':'ri','ऑ':'o','ऍ':'e'};
  const C={'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'n','च':'ch','छ':'chh','ज':'j','झ':'jh','ञ':'n','ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n','त':'t','थ':'th','द':'d','ध':'dh','न':'n',
    'प':'p','फ':'ph','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','व':'w','श':'sh','ष':'sh','स':'s','ह':'h','क़':'q','ख़':'kh','ग़':'gh','ज़':'z','ड़':'r','ढ़':'rh','फ़':'f','य़':'y'};
  const NUKTA={'क':'q','ख':'kh','ग':'gh','ज':'z','ड':'r','ढ':'rh','फ':'f','य':'y'};
  const M={'ा':'aa','ि':'i','ी':'ee','ु':'u','ू':'oo','ृ':'ri','े':'e','ै':'ai','ो':'o','ौ':'au','ॅ':'e','ॉ':'o'};
  // Letter by letter, dropping the silent "a" the way Hindi is spoken (दरवाजा → darwaaja).
  function spell(w){
    let t=[],chars=[...w];
    for(let i=0;i<chars.length;i++){
      let ch=chars[i];
      if(V[ch]){t.push({c:'',v:V[ch],own:true});continue;}
      if(C[ch]!==undefined){
        let c=C[ch];if(chars[i+1]==='़'){c=NUKTA[ch]||c;i++;}
        let n=chars[i+1];
        if(n&&M[n]){t.push({c,v:M[n]});i++;}
        else if(n==='्'){t.push({c,v:''});i++;}
        else t.push({c,v:'a',schwa:true});
        continue;
      }
      if(ch==='ं'||ch==='ँ'){if(t.length)t[t.length-1].v+='n';continue;}
      if(ch==='ः'){if(t.length)t[t.length-1].v+='h';continue;}
      if(ch==='़'||ch==='्')continue;
      t.push({c:ch,v:''});
    }
    if(t.length>1&&t[t.length-1].schwa)t[t.length-1].v='';
    for(let i=1;i<t.length-1;i++)if(t[i].schwa&&t[i-1].v&&t[i+1].c&&(t[i+1].v)){t[i].v='';}
    return t.map(x=>x.c+x.v).join('');
  }
  function norm(text){
    let s=String(text||'');
    if(!/[ऀ-ॿ]/.test(s))return s;
    s=s.replace(/[०-९]/g,d=>'०१२३४५६७८९'.indexOf(d)).replace(/।/g,',');
    return s.replace(/[ऀ-ॿ]+/g,w=>WORDS[w]!==undefined?WORDS[w]:spell(w));
  }
  window.hkNormSpeech=norm;
  window.hkSpellHindi=spell;

  // Every spoken / typed line reaches the app in its own words.
  document.addEventListener('hk:ready',()=>{
    let a=window.applyVoiceText;
    if(a)window.applyVoiceText=function(text,alts){return a.call(this,norm(text),(alts||[]).map(norm));};
    let d=window.hkCmdDescribe;
    if(d)window.hkCmdDescribe=function(raw){return d.call(this,norm(raw));};
  });
})();
