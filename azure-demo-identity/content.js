(() => {
  "use strict";
  const DEFAULTS = { enabled: true, username: "Demo User", tenant: "Demo Tenant" };
  const USER = ".fxs-avatarmenu-username";
  const TENANT = ".fxs-avatarmenu-tenant";
  const TARGETS = USER + "," + TENANT;
  const MARK = "data-adi-masked";
  const OFF = "data-adi-disabled";
  const originals = new WeakMap();
  const attrOriginals = new Map();
  let config = DEFAULTS;
  let initialized = false;
  const isEntra = typeof location!=="undefined" && /^(entra\.microsoft\.(com|us)|entra\.microsoftonline\.cn)$/.test(location.hostname);
  let fallbackTargets=new Map();
  function findTargets(){
    const targets=new Map([...document.querySelectorAll(TARGETS)].map(el=>[el,el.matches(USER)?"username":"tenant"]));
    if(!isEntra)return targets;
    if(targets.size) {fallbackTargets.clear();return targets;}
    for(const [el,kind] of fallbackTargets)if(el.isConnected)targets.set(el,kind);
    if(targets.size===2)return targets;
    fallbackTargets.clear();targets.clear();
    // Alternative for Entra shell variants: limit to the right-hand account
    // button in the very top bar, with a visible email and a second text line.
    const topRight=el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=-1&&r.top<75&&r.right>innerWidth*.65;};
    const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    for(const button of document.querySelectorAll('button,[role="button"]')){
      if(!topRight(button))continue;
      const leaves=[...button.querySelectorAll("span,div,p")].filter(el=>el.children.length===0&&topRight(el)&&el.textContent.trim());
      const user=leaves.find(el=>email.test(el.textContent.trim()));
      if(!user)continue;
      const ur=user.getBoundingClientRect();
      const directory=leaves.filter(el=>el!==user&&!email.test(el.textContent.trim())&&el.textContent.trim().length<=160)
        .filter(el=>{const r=el.getBoundingClientRect();return r.top>=ur.bottom-3&&r.top<=ur.bottom+18&&Math.abs(r.right-ur.right)<100;})
        .sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)[0];
      if(!directory)continue;
      fallbackTargets=new Map([[user,"username"],[directory,"tenant"]]);
      return new Map(fallbackTargets);
    }
    return targets;
  }

  function normalize(value, fallback) {
    return typeof value === "string" && value.trim() ? value.trim().slice(0, 100) : fallback;
  }

  function textNodes(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      if (walker.currentNode.data.trim() || originals.has(walker.currentNode)) nodes.push(walker.currentNode);
    }
    return nodes;
  }

  function mask(el, alias) {
    // Preserve Azure framework text nodes and binding comments.
    let nodes = textNodes(el);
    if (!nodes.length) {
      const n = document.createTextNode("");
      el.appendChild(n);
      originals.set(n, { original: "", applied: "" });
      nodes = [n];
    }
    nodes.forEach((node, i) => {
      const next = i === 0 ? alias : "";
      let record = originals.get(node);
      if (!record || node.data !== record.applied) {
        record = { original: node.data, applied: next };
        originals.set(node, record);
      }
      record.applied = next;
      if (node.data !== next) node.data = next;
    });
    if (!el.hasAttribute(MARK)) el.setAttribute(MARK, "");
  }

  function restore(el) {
    textNodes(el).forEach(node => {
      const record = originals.get(node);
      if (!record) return;
      if (node.data === record.applied && node.data !== record.original) node.data = record.original;
      originals.delete(node);
    });
    el.removeAttribute(MARK);
  }

  function maskAttribute(el, key, alias) {
    if (!el.hasAttribute(key)) return;
    let records = attrOriginals.get(el);
    if (!records) attrOriginals.set(el, records = new Map());
    const current = el.getAttribute(key);
    if (typeof globalThis.ADIIdHint === "function") globalThis.ADIIdHint(current);
    let record = records.get(key);
    if (!record || current !== record.applied) record = { original: current, applied: alias };
    record.applied = alias;
    records.set(key, record);
    if (current !== alias) el.setAttribute(key, alias);
  }

  function restoreAttributes() {
    for (const [el, records] of attrOriginals) {
      for (const [key, record] of records) {
        if (el.getAttribute(key) === record.applied) el.setAttribute(key, record.original);
      }
    }
    attrOriginals.clear();
  }

  function apply() {
    if (!initialized || !document.documentElement) return;
    const enabled = config.enabled !== false;
    const root = document.documentElement;
    if (enabled && root.hasAttribute(OFF)) root.removeAttribute(OFF);
    if (!enabled && !root.hasAttribute(OFF)) root.setAttribute(OFF, "");
    if (!enabled) {
      document.querySelectorAll("[" + MARK + "]").forEach(restore);
      restoreAttributes();
      return;
    }
    const targets=findTargets();
    document.querySelectorAll("[" + MARK + "]").forEach(el => {
      if (!targets.has(el)) restore(el);
    });
    const username = normalize(config.username, DEFAULTS.username);
    const tenant = normalize(config.tenant, DEFAULTS.tenant);
    const combined = username + " — " + tenant;
    for (const el of attrOriginals.keys()) if (!el.isConnected) attrOriginals.delete(el);
    targets.forEach((kind,el) => {
      const alias = kind === "username" ? username : tenant;
      mask(el, alias);
      for (const key of ["title", "aria-label"]) maskAttribute(el, key, alias);
      // The account control tooltip may contain an email address and domain.
      // Limit replacement to the immediate ancestors of the account menu.
      let ancestor = el.parentElement;
      for (let i = 0; ancestor && i < 6; i++, ancestor = ancestor.parentElement) {
        if (ancestor.matches("html,body,header,[role=banner],nav")) break;
        if (ancestor.matches('[class*="fxs-avatarmenu"],button,[role="button"]')) {
          for (const key of ["title", "aria-label"]) maskAttribute(ancestor, key, combined);
        }
        if (ancestor.matches('button,[role="button"]')) break;
      }
    });
  }

  // Observe DOM changes in the single-page application. Writes are idempotent.
  const observer = new MutationObserver(records => {
    if (!initialized) return;
    if(isEntra){
      // Account shell variants may not use the Azure-specific CSS classes.
      if(records.some(r=>{
        const el=r.target.nodeType===Node.ELEMENT_NODE?r.target:r.target.parentElement;
        if(!el)return false;
        if(fallbackTargets.has(el)||attrOriginals.has(el))return true;
        if(!fallbackTargets.size&&!document.querySelectorAll(TARGETS).length)return true;
        return [...fallbackTargets.keys()].some(target=>el.contains?.(target)||target.contains?.(el));
      })) {apply();return;}
    }
    // Avoid rescanning on every unrelated resource change.
    if (records.some(r => {
      const el = r.target.nodeType === Node.ELEMENT_NODE ? r.target : r.target.parentElement;
      if (el && (el.closest(TARGETS) || attrOriginals.has(el) || el === document.documentElement)) return true;
      if (r.type === "attributes") return !!el && (el.matches(TARGETS + ",[" + MARK + "]") ||
        (el.matches('[class*="fxs-avatarmenu"],button,[role="button"]') && !!el.querySelector(TARGETS)));
      return [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === Node.ELEMENT_NODE &&
        (n.matches(TARGETS) || n.querySelector(TARGETS)));
    })) apply();
  });
  observer.observe(document, { subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ["class", "title", "aria-label", MARK, OFF] });
  let settingsEpoch = 0;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !Object.keys(DEFAULTS).some(key => key in changes)) return;
    load();
  });
  function load() {
    const epoch = ++settingsEpoch;
    chrome.storage.local.get(DEFAULTS, values => {
      if (epoch !== settingsEpoch) return;
      config = chrome.runtime.lastError ? DEFAULTS : values;
      initialized = true;
      apply();
    });
  }
  if(isEntra){document.addEventListener("DOMContentLoaded",apply,{once:true});window.addEventListener("resize",apply);}
  load();
})();
