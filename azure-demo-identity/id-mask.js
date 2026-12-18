(() => {
  "use strict";
  const core=globalThis.ADIIds;
  // Extend only inside the supported admin portals. Auxiliary origins are
  // permitted for their embedded blades, not for unrelated top-level sites.
  const allowedTop=new Set(["portal.azure.com","preview.portal.azure.com","portal.azure.us","portal.azure.cn","intune.microsoft.com","intune.microsoft.us","endpoint.microsoft.com","entra.microsoft.com","entra.microsoft.us","entra.microsoftonline.cn"]);
  if(typeof location.hostname==="string"){
    const topFrame=window.top===window;
    let host=location.hostname.toLowerCase();
    if(!topFrame){
      try{const ancestors=location.ancestorOrigins;if(!ancestors?.length)return;host=new URL(ancestors[ancestors.length-1]).hostname.toLowerCase();}
      catch{return;}
    }
    if(!allowedTop.has(host))return;
  }
  const DEFAULTS={enabled:true,maskSubscription:true,maskTenant:true,manualSubscription:"",manualTenant:"",idMode:"total",maskAllGuids:false};
  const KEY="adiKnownId:";
  const known=new Map();
  const partialKnown=new Map();
  const textRecords=new Map();
  const controlRecords=new Map();
  const blurRecords=new Map();
  const blurStyles=new WeakSet();
  const HIGHLIGHT_NAME="adi-guid-blur";
  let blurWanted=new Set(),highlightRanges=[];
  const shadowObserved=new WeakSet();
  const attrRecords=new Map();
  const ATTRS=["title","aria-label","alt","aria-description","aria-valuetext"];
  const READ_ONLY=["data-clipboard-text","data-copy-text","data-tenant-id","data-directory-id","data-subscription-id"];
  const EXCLUDE="script,style,noscript,template,textarea,input,select,option,[contenteditable]:not([contenteditable=false]),[role=textbox]";
  const AVATAR='[class*="fxs-avatarmenu"]';
  const CELL='td,th,[role=gridcell],[role=cell],[role=columnheader],.fxs-grid-cell,.fxc-grid-cell,.fxs-grid-headercell,.fxc-grid-headercell,[class*="grid-header-cell"],[class*="grid-headercell"],[class*="grid-cell"]';
  const ROW='tr,[role=row],.fxs-grid-row,.fxc-grid-row,[class*="grid-row"],[class*="grid-header-row"]';
  const HEAD='th,[role=columnheader],.fxs-grid-headercell,.fxc-grid-headercell,[class*="grid-header-cell"],[class*="grid-headercell"]';
  let settings=DEFAULTS, ready=false, queued=false, pending={};
  let prefixes=new Map();
  function add(id,kind,persist=true){
    if(!["subscription","tenant"].includes(kind))return;
    id=id.toLowerCase();
    if(!core.valid(id)){
      if(!core.partials(id+"…").includes(id))return;
      let types=partialKnown.get(id);
      if(!types)partialKnown.set(id,types=new Set());
      if(types.has(kind))return;
      types.add(kind);
      if(persist)pending[KEY+kind+":"+id]=true;
      return;
    }
    let types=known.get(id);
    if(!types){
      known.set(id,types=new Set());
      const prefix=id.slice(0,8);
      if(!prefixes.has(prefix))prefixes.set(prefix,[]);
      prefixes.get(prefix).push(id);
    }
    if(types.has(kind))return;
    types.add(kind);
    if(persist)pending[KEY+kind+":"+id]=true;
  }
  function absorb(values){
    for(const [key,value] of Object.entries(values)){
      if(!value||!key.startsWith(KEY))continue;
      const [kind,id]=key.slice(KEY.length).split(":");
      add(id,kind,false);
    }
  }
  function learn(text){for(const [id,kind] of core.contextualTokens(text))add(id,kind);}
  // Learn the directory ID from the account tooltip before content.js masks it.
  globalThis.ADIIdHint=value=>{learn(value);if(ready)schedule();};
  function flush(){
    if(!Object.keys(pending).length)return;
    const values=pending;pending={};
    chrome.storage.local.set(values,()=>{void chrome.runtime.lastError;});
  }
  function recordValue(current,record){return record&&current===record.applied?record.original:current;}
  function rawText(node){return recordValue(node.data,textRecords.get(node));}
  function rawAttr(el,key){return recordValue(el.getAttribute(key),attrRecords.get(el)?.get(key));}
  function included(el){return !!el&&!el.closest(EXCLUDE);}
  function kindFromAttributes(el){
    for(const key of ["aria-label","data-field","data-column-key","data-column-id","data-property","data-name","name","data-testid","id","title"]){
      const kind=core.labelKind(el.getAttribute(key));
      if(kind)return kind;
    }
    for(const key of ["aria-labelledby","headers"]){
      const refs=(el.getAttribute(key)||"").split(/\s+/);
      for(const ref of refs){
        if(!ref)continue;
        const id=el.ownerDocument.getElementById(ref);
        const kind=core.labelKind(id?.textContent);
        if(kind)return kind;
      }
    }
    return null;
  }
  function cellIndex(cell,row){
    const indexed=Number(cell.getAttribute("aria-colindex"));
    if(indexed>0)return indexed-1;
    if(typeof cell.cellIndex==="number"&&cell.cellIndex>=0)return cell.cellIndex;
    const cells=[...row.querySelectorAll(CELL)].filter(c=>c.closest(ROW)===row&&!c.parentElement.closest(CELL));
    if(cells.includes(cell))return cells.indexOf(cell);
    return [...row.children].indexOf(cell);
  }
  function tableKind(el){
    const cell=el.closest(CELL);
    const row=cell?.closest(ROW);
    if(!cell||!row)return null;
    const idx=cellIndex(cell,row);
    if(idx<0)return null;
    const table=row.closest('table,[role=grid],[role=table],[role=treegrid],.fxs-grid,.fxc-grid');
    let container=table||row.parentElement;
    for(let depth=0;container&&depth<5;depth++,container=table?null:container.parentElement){
      const heads=[...container.querySelectorAll(HEAD)].filter(h=>!table||h.closest('table,[role=grid],[role=table],[role=treegrid],.fxs-grid,.fxc-grid')===table);
      for(const head of heads){
        const hr=head.closest(ROW);
        const index=hr?cellIndex(head,hr):heads.indexOf(head);
        if(index!==idx)continue;
        const kind=core.labelKind(head.textContent)||kindFromAttributes(head);
        if(kind)return kind;
      }
      if(heads.length)return null;
    }
    return null;
  }
  function surroundingKind(el){
    const table=tableKind(el);
    if(table)return table;
    let cur=el;
    for(let depth=0;cur&&depth<6;depth++,cur=cur.parentElement){
      const attr=kindFromAttributes(cur);
      if(attr)return attr;
      if(cur.matches("body,html,table,[role=grid],"+ROW))break;
      // Azure property labels often appear next to a nested value container.
      let prev=cur.previousElementSibling;
      for(let skip=0;prev&&skip<3;skip++,prev=prev.previousElementSibling){
        const label=prev.textContent.trim();
        if(!label||label===":")continue;
        const kind=core.labelKind(label)||kindFromAttributes(prev);
        if(kind)return kind;
        break;
      }
      if(cur.matches(CELL))break;
    }
    return null;
  }
  function combinedText(el){
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const parts=[];let size=0;
    while(walker.nextNode()){
      const n=walker.currentNode,v=rawText(n).trim();
      if(!v)continue;
      size+=v.length;
      if(size>350)return "";
      parts.push(v);
    }
    return parts.join(" ");
  }
  function contextFor(el,value){
    const tokens=[...core.ids(value),...core.partials(value)];
    if(tokens.length!==1)return null;
    const token=tokens[0];
    const direct=core.contextualTokens(value).find(([id])=>id===token);
    if(direct)return direct[1];
    let cur=el;
    // Handles an inline text value following a nested <strong>Tenant ID</strong>
    // as on the Entra home card, even when there is no sibling value element.
    for(let depth=0;cur&&depth<5;depth++,cur=cur.parentElement){
      if(cur.matches("html,body,table,[role=grid]"))break;
      const nearby=combinedText(cur);
      const match=core.contextualTokens(nearby).find(([id])=>id===token||id.startsWith(token)||token.startsWith(id));
      if(match)return match[1];
      if(!nearby)break;
    }
    return surroundingKind(el);
  }
  function learnText(node){
    const value=rawText(node);
    if(!value||!value.includes("-"))return;
    learn(value);
    const tokens=[...core.ids(value),...core.partials(value)];
    if(tokens.length===1){
      const kind=contextFor(node.parentElement,value);
      if(kind)add(tokens[0],kind);
      const link=node.parentElement.closest("a[href]");
      if(link)for(const [id,k] of core.contextualTokens(link.getAttribute("href")))if(id===tokens[0]||id.startsWith(tokens[0]))add(id,k);
    }
  }
  function learnAttr(el,key,value){
    learn(value);
    const tokens=[...core.ids(value),...core.partials(value)];
    if(tokens.length!==1)return;
    const kind=key==="data-tenant-id"||key==="data-directory-id"?"tenant":key==="data-subscription-id"?"subscription":contextFor(el,value);
    if(kind)add(tokens[0],kind);
  }
  let activeKnown=known, activePrefixes=prefixes;
  function updateActive(){
    activeKnown=new Map(known);activePrefixes=new Map(prefixes);
    for(const [list,kind] of [[settings.manualSubscription,"subscription"],[settings.manualTenant,"tenant"]])for(const id of core.ids(list)){
      const types=new Set(activeKnown.get(id)||[]);types.add(kind);
      if(!activeKnown.has(id)){const key=id.slice(0,8);activePrefixes.set(key,[...(activePrefixes.get(key)||[]),id]);}
      activeKnown.set(id,types);
    }
  }
  function highlightStyle(root){
    if(blurStyles.has(root))return true;
    try{
      const sheet=new CSSStyleSheet();
      sheet.replaceSync("::highlight("+HIGHLIGHT_NAME+") { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: 0 0 3px rgba(100,110,125,.95), 0 0 3px rgba(100,110,125,.8) !important; }");
      root.adoptedStyleSheets=[...root.adoptedStyleSheets,sheet];
      blurStyles.add(root);return true;
    }catch{return false;}
  }
  function markBlur(node,ranges){
    if(settings.idMode!=="blur"||!ranges.length||!node.parentElement)return;
    const el=node.parentElement;
    // A standalone identifier can be blurred directly, with no DOM wrapping.
    const all=node.data.trim();
    const covered=ranges.some(([a,b])=>node.data.slice(a,a+b).trim()===all);
    if(covered&&el.textContent.trim()===all&&el.style&&el.children.length===0&&(typeof getComputedStyle!=="function"||getComputedStyle(el).display!=="contents")){
      blurWanted.add(el);return;
    }
    // Mixed labels and identifiers: blur only the exact text range, leaving
    // adjacent content legible and without replacing portal-owned elements.
    const root=node.getRootNode?.()||document;
    if(globalThis.CSS?.highlights&&typeof Highlight==="function"&&highlightStyle(root)){
      try{
        for(const [a,b] of ranges){
          const range=document.createRange();range.setStart(node,a);range.setEnd(node,a+b);
          highlightRanges.push(range);
        }
        return;
      }catch{}
    }
    // Older browser fallback: use the nearest small text-containing element.
    if(el.style&&el.textContent.length<=180&&!el.matches("html,body,table,[role=grid]"))blurWanted.add(el);
  }
  function restoreBlur(el){
    const previous=blurRecords.get(el);
    if(!previous)return;
    if(el.style.getPropertyValue("filter")===previous.applied){
      if(previous.value)el.style.setProperty("filter",previous.value,previous.priority);
      else el.style.removeProperty("filter");
    }
    blurRecords.delete(el);
  }
  function updateBlur(){
    for(const el of [...blurRecords.keys()])if(!blurWanted.has(el)||!el.isConnected)restoreBlur(el);
    for(const el of blurWanted){
      if(!el.style||!el.isConnected)continue;
      let rec=blurRecords.get(el);
      const current=el.style.getPropertyValue("filter"),priority=el.style.getPropertyPriority("filter");
      if(!rec||current!==rec.applied){
        const computed=typeof getComputedStyle==="function"?getComputedStyle(el).filter:current;
        const base=computed&&computed!=="none"?computed:"";
        el.style.setProperty("filter",(base?base+" ":"")+"blur(3px)","important");
        rec={value:current,priority,applied:el.style.getPropertyValue("filter")};
        // Priority must be captured before the extension writes its filter.
        blurRecords.set(el,rec);
      }
    }
    if(globalThis.CSS?.highlights){
      if(highlightRanges.length&&typeof Highlight==="function") {
        try{const highlight=new Highlight();for(const range of highlightRanges)highlight.add(range);CSS.highlights.set(HIGHLIGHT_NAME,highlight);}catch{}
      }else CSS.highlights.delete(HIGHLIGHT_NAME);
    }
  }
  function modifyText(node,override){
    const original=rawText(node);
    const ranges=[];
    const next=override===undefined?core.replace(original,activeKnown,settings,activePrefixes,partialKnown,null,(a,b)=>ranges.push([a,b])):override.text;
    if(next===original)textRecords.delete(node);
    else textRecords.set(node,{original,applied:next});
    if(node.data!==next)node.data=next;
    markBlur(node,override===undefined?ranges:override.ranges);
  }
  function modifyAttr(el,key){
    const original=rawAttr(el,key);
    if(original===null)return;
    let records=attrRecords.get(el);
    const next=core.replace(original,activeKnown,settings.idMode==="blur"?{...settings,idMode:"total"}:settings,activePrefixes,partialKnown);
    if(next===original){
      if(records){records.delete(key);if(!records.size)attrRecords.delete(el);}
    }else{
      if(!records)attrRecords.set(el,records=new Map());
      records.set(key,{original,applied:next});
    }
    if(el.getAttribute(key)!==next)el.setAttribute(key,next);
  }
  function restoreControl(el){
    const previous=controlRecords.get(el);
    if(!previous)return;
    if(el.style.getPropertyValue("-webkit-text-security")==="disc"){
      if(previous.value)el.style.setProperty("-webkit-text-security",previous.value,previous.priority);
      else el.style.removeProperty("-webkit-text-security");
    }
    controlRecords.delete(el);
  }
  function maskControl(el){
    const value=String(el.value||"");
    // Only visually mask readonly/disabled controls with a GUID value.
    // The true input value and its event handlers are never modified.
    if(!el.readOnly&&!el.disabled||!el.style||!value.includes("-")){restoreControl(el);return;}
    const tokens=[...core.ids(value),...core.partials(value)];
    if(tokens.length!==1){restoreControl(el);return;}
    const next=core.replace(value,activeKnown,settings,activePrefixes,partialKnown);
    if(next===value){restoreControl(el);return;}
    if(!controlRecords.has(el))controlRecords.set(el,{value:el.style.getPropertyValue("-webkit-text-security"),priority:el.style.getPropertyPriority("-webkit-text-security")});
    if(el.style.getPropertyValue("-webkit-text-security")!=="disc"||el.style.getPropertyPriority("-webkit-text-security")!=="important")el.style.setProperty("-webkit-text-security","disc","important");
    if(settings.idMode==="blur")blurWanted.add(el);
  }
  function roots(){
    const result=[document.documentElement];
    const seen=new Set(result);
    for(let i=0;i<result.length;i++)for(const el of result[i].querySelectorAll("*")){
      let shadow=el.shadowRoot;
      if(!shadow&&typeof chrome.dom?.openOrClosedShadowRoot==="function"){
        try{shadow=chrome.dom.openOrClosedShadowRoot(el);}catch{}
      }
      if(!shadow||seen.has(shadow))continue;
      seen.add(shadow);result.push(shadow);
      if(!shadowObserved.has(shadow)){
        shadowObserved.add(shadow);
        observer.observe(shadow,observerOptions);
      }
    }
    return result;
  }
  function gatherSplitCandidates(nodes){
    const found=[],visited=new Set();
    for(const node of nodes){
      const value=rawText(node).trim();
      if(!/^[a-f0-9-]{2,36}$/i.test(value)||core.valid(value))continue;
      let el=node.parentElement;
      for(let d=0;el&&d<4;d++,el=el.parentElement){
        if(visited.has(el))continue;visited.add(el);
        if(!included(el)||el.closest(AVATAR)||el.matches("body,html,table,[role=grid]")||el.textContent.length>180)break;
        const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),parts=[];
        while(walker.nextNode()){
          const n=walker.currentNode;
          if(included(n.parentElement)&&!n.parentElement.closest(AVATAR))parts.push(n);
        }
        if(parts.length<2)continue;
        const original=parts.map(rawText).join("");
        const tokens=[...core.ids(original),...core.partials(original)];
        if(tokens.length!==1||parts.some(n=>[...core.ids(rawText(n)),...core.partials(rawText(n))].includes(tokens[0])))continue;
        learn(original);
        const kind=contextFor(el,original);
        if(kind)add(tokens[0],kind);
        found.push({parts,original});
        break;
      }
    }
    return found;
  }
  function restore(){
    for(const [node,rec] of textRecords)if(node.data===rec.applied)node.data=rec.original;
    for(const [el,records] of attrRecords)for(const [key,rec] of records)if(el.getAttribute(key)===rec.applied)el.setAttribute(key,rec.original);
    for(const el of [...controlRecords.keys()])restoreControl(el);
    blurWanted=new Set();highlightRanges=[];updateBlur();
    textRecords.clear();attrRecords.clear();
  }
  function scan(){
    queued=false;
    if(!ready||!document.documentElement)return;
    if(settings.enabled===false||settings.maskSubscription===false&&settings.maskTenant===false&&!settings.maskAllGuids){restore();return;}
    blurWanted=new Set();highlightRanges=[];
    learn(location.href);
    const nodes=[],els=[],controls=[];
    for(const root of roots()){
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      while(walker.nextNode()){
        const n=walker.currentNode;
        if(included(n.parentElement)&&!n.parentElement.closest(AVATAR)&&(n.data.includes("-")||textRecords.has(n)||/^[a-f0-9-]{2,36}$/i.test(n.data.trim()))){
          nodes.push(n);learnText(n);
        }
      }
      els.push(...root.querySelectorAll(["href",...ATTRS,...READ_ONLY].map(a=>"["+a+"]").join(",")));
      controls.push(...root.querySelectorAll('input[readonly],input[disabled],textarea[readonly],textarea[disabled]'));
    }
    for(const el of els){
      if(!included(el))continue;
      if(el.hasAttribute("href"))learn(el.getAttribute("href"));
      for(const key of ATTRS)if(el.hasAttribute(key))learnAttr(el,key,rawAttr(el,key));
      for(const key of READ_ONLY)if(el.hasAttribute(key))learnAttr(el,key,el.getAttribute(key));
    }
    for(const el of controls){
      const v=String(el.value||"");
      if(v.includes("-"))learnAttr(el,"value",v);
    }
    const split=gatherSplitCandidates(nodes);
    updateActive();
    const overrides=new Map();
    for(const {parts,original} of split){
      const ranges=[];
      const changed=core.replace(original,activeKnown,settings,activePrefixes,partialKnown,null,(a,b)=>ranges.push([a,b]));
      if(changed===original)continue;
      let offset=0;
      for(const n of parts){
        const len=rawText(n).length,next=changed.slice(offset,offset+len);
        const localRanges=ranges.flatMap(([a,b])=>{const left=Math.max(a,offset),right=Math.min(a+b,offset+len);return right>left?[[left-offset,right-left]]:[];});
        if(next!==rawText(n)||localRanges.length)overrides.set(n,{text:next,ranges:localRanges});
        offset+=len;
      }
    }
    for(const n of new Set([...nodes,...overrides.keys()]))modifyText(n,overrides.get(n));
    for(const el of els)if(included(el)&&!el.closest(AVATAR)){
      for(const key of ATTRS)if(el.hasAttribute(key))modifyAttr(el,key);
    }
    for(const el of controls)maskControl(el);
    for(const el of [...controlRecords.keys()])if(!el.isConnected||!controls.includes(el))restoreControl(el);
    for(const [node,rec] of textRecords)if(!node.isConnected||!included(node.parentElement)||node.parentElement.closest(AVATAR)){
      if(node.data===rec.applied)node.data=rec.original;
      textRecords.delete(node);
    }
    for(const [el,records] of attrRecords)if(!el.isConnected||!included(el)||el.closest(AVATAR)){
      for(const [k,r] of records)if(el.getAttribute(k)===r.applied)el.setAttribute(k,r.original);
      attrRecords.delete(el);
    }else for(const key of records.keys())if(!el.hasAttribute(key))records.delete(key);
    updateBlur();
    flush();
  }
  function schedule(){
    if(!ready||queued)return;
    queued=true;
    // Run before the next paint, coalescing mutations from dynamic portal blades.
    if(document.visibilityState==="hidden")queueMicrotask(scan);
    else requestAnimationFrame(scan);
  }
  const observer=new MutationObserver(records=>{
    if(!ready||settings.enabled===false||settings.maskSubscription===false&&settings.maskTenant===false&&!settings.maskAllGuids)return;
    for(const r of records){
      if(r.type==="characterData"&&textRecords.get(r.target)?.applied===r.target.data)continue;
      if(r.type==="attributes"&&attrRecords.get(r.target)?.get(r.attributeName)?.applied===r.target.getAttribute(r.attributeName))continue;
      schedule();break;
    }
  });
  const observerOptions={subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:[...ATTRS,...READ_ONLY,"href","class","aria-colindex","aria-labelledby","headers","data-column-key","data-column-id","data-field","value","readonly","disabled"]};
  observer.observe(document,observerOptions);
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=="local")return;
    for(const [key,change] of Object.entries(changes)){
      if(key in DEFAULTS)settings[key]=change.newValue===undefined?DEFAULTS[key]:change.newValue;
      else if(key.startsWith(KEY)&&change.newValue)absorb({[key]:true});
    }
    if(ready)scan();
  });
  chrome.storage.local.get(null,values=>{
    settings={...DEFAULTS,...Object.fromEntries(Object.keys(DEFAULTS).filter(k=>k in (values||{})).map(k=>[k,values[k]]))};
    absorb(values||{});ready=true;scan();
  });
  window.addEventListener("hashchange",schedule);
  window.addEventListener("popstate",schedule);
  document.addEventListener("visibilitychange",schedule);
  document.addEventListener("input",schedule,true);
  document.addEventListener("change",schedule,true);
  if(typeof setInterval==="function")setInterval(()=>{if(document.visibilityState!=="hidden"&&ready&&settings.enabled!==false)schedule();},2500);
})();
