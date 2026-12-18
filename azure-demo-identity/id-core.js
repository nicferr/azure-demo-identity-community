(() => {
  "use strict";
  const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  const guidRE = () => new RegExp("(?<![0-9a-f])" + UUID + "(?![0-9a-f])", "gi");
  const valid = value => new RegExp("^" + UUID + "$", "i").test(value);
  function ids(text) { return [...String(text || "").matchAll(guidRE())].map(m => m[0].toLowerCase()); }
  const PARTIAL = "[0-9a-f]{8}(?:-[0-9a-f]{0,4}){0,3}(?:-[0-9a-f]{0,12})?";
  const partialRE = () => new RegExp("(?<![0-9a-f])("+PARTIAL+")(?=\\s*(?:…|\\.{2,}))","gi");
  function partials(text){return [...String(text||"").matchAll(partialRE())].map(m=>m[1].toLowerCase()).filter(m=>!valid(m)&&m.includes("-"));}
  function labelKind(text) {
    const s = String(text || "").trim().toLowerCase().replace(/[:：*]+$/g, "").replace(/[\s_-]+/g, "");
    if (["copysubscriptionid","subscriptionidvalue","subscriptionidlabel","subscriptionidtext","subscriptionid","subscriptionidentifier"].includes(s)) return "subscription";
    if (["copytenantid","copydirectoryid","tenantidvalue","directoryidvalue","tenantidlabel","directoryidlabel","tenantidtext","directoryidtext","tenantid(directoryid)","directoryid(tenantid)","directory(tenant)id","tenant(directory)id","tenantid/directoryid","tenantid","directoryid","tenantidentifier","directoryidentifier","idtenant","iddirectory"].includes(s)) return "tenant";
    return null;
  }
  function contextualTokens(text) {
    let source = String(text || "");
    try { source = decodeURIComponent(source); } catch {}
    const result = [];
    // ARM paths, URL query keys, JSON keys, text labels and directory tooltips.
    const fields = [
      ["subscription", /(?:\/subscriptions\/|\b(?:subscription[\s_-]*id)["']?\s*[:=：]?\s*["'{]?\s*)/gi],
      ["tenant", /(?:\/tenants\/|\b(?:tenant[\s_-]*id|directory[\s_-]*id)["']?\s*[:=：]?\s*["'{]?\s*|(?:#|\/)@(?=[0-9a-f]{8}-)|\b(?:directory|tenant)\s*:\s*[^\r\n()]{0,100}\(\s*)/gi]
    ];
    for (const [kind,re] of fields) {
      for (const match of source.matchAll(re)) {
        const following = source.slice(match.index+match[0].length);
        const id = following.match(new RegExp("^"+UUID+"(?![0-9a-f])","i"));
        if (id) result.push([id[0].toLowerCase(),kind]);
        else {
          const short=following.match(new RegExp("^("+PARTIAL+")(?=\\s*(?:…|\\.{2,}))","i"));
          if(short&&short[1].includes("-"))result.push([short[1].toLowerCase(),kind]);
        }
      }
    }
    return result;
  }

  function contextual(text){return contextualTokens(text).filter(([id])=>valid(id));}
  const totalMask = value => value.replace(/[0-9a-f]/gi,"x");

  // Deterministic 128-bit visual pseudonym: not a cryptographic anonymization.
  // Same real UUID maps to the same fake UUID in all supported pages.
  function fakeGuid(value) {
    const s = "AzureDemoIdentity/uuid/v1/" + value.toLowerCase();
    let a=1779033703,b=3144134277,c=1013904242,d=2773480762;
    for(let i=0;i<s.length;i++){
      const k=s.charCodeAt(i);
      a=b^Math.imul(a^k,597399067); b=c^Math.imul(b^k,2869860233);
      c=d^Math.imul(c^k,951274213); d=a^Math.imul(d^k,2716044179);
    }
    a=Math.imul(c^(a>>>18),597399067);
    b=Math.imul(d^(b>>>22),2869860233);
    c=Math.imul(a^(c>>>17),951274213);
    d=Math.imul(b^(d>>>19),2716044179);
    let hex=[a^b^c^d,b^a,c^a,d^a].map(x=>(x>>>0).toString(16).padStart(8,"0")).join("");
    hex=hex.slice(0,12)+"4"+hex.slice(13,16)+"8"+hex.slice(17);
    return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
  }
  const enabled = (kinds,settings) => settings.enabled !== false && ((kinds.has("subscription") && settings.maskSubscription !== false)||(kinds.has("tenant") && settings.maskTenant !== false));
  function replace(text, known, settings, prefixes, hints=new Map(), fieldKind=null,onMask=null) {
    const value=String(text);
    if(settings.enabled===false)return value;
    const maskAll=settings.maskAllGuids===true;
    const isTotal=settings.idMode==="total";
    function typesFor(id){
      const types=new Set(known.get(id)||[]);
      for(const [prefix,kinds] of hints)if(id.startsWith(prefix)||prefix.startsWith(id))for(const kind of kinds)types.add(kind);
      if(fieldKind)types.add(fieldKind);
      return types;
    }
    function render(id,real){
      if(isTotal||!real)return totalMask(id);
      const fake=fakeGuid(real).slice(0,id.length);
      return id===id.toUpperCase()?fake.toUpperCase():fake;
    }
    const full=value.replace(guidRE(), (m,offset) => {
      const key=m.toLowerCase(),types=typesFor(key);
      if(!maskAll&&!enabled(types,settings))return m;
      if(onMask)onMask(offset,m.length);
      return render(m,key);
    });
    return full.replace(partialRE(),(m,_capture,offset)=>{
      if(valid(m)||!m.includes("-"))return m;
      const key=m.toLowerCase(),types=typesFor(key);
      const candidates=(prefixes?.get(key.slice(0,8))||[]).filter(id=>id.startsWith(key));
      for(const id of candidates)for(const kind of known.get(id)||[])types.add(kind);
      if(!maskAll&&!enabled(types,settings))return m;
      if(onMask)onMask(offset,m.length);
      return render(m,candidates.length===1?candidates[0]:null);
    });
  }
  const api={valid,ids,partials,labelKind,contextual,contextualTokens,fakeGuid,replace};
  if(typeof module!=="undefined" && module.exports) module.exports=api;
  else globalThis.ADIIds=api;
})();
