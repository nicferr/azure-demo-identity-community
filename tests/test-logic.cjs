const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const selectors=s=>s.split(',').map(x=>x.trim());
class El{
 constructor(cls='',tag='div'){this.nodeType=1;this.cls=cls;this.tag=tag;this.children=[];this.attrs=new Map();this.isConnected=true;}
 appendChild(n){this.children.push(n);n.parentElement=this;return n}
 matches(s){return selectors(s).some(x=>x==='.'+this.cls||x===this.tag||x==='[class*="fxs-avatarmenu"]'&&this.cls.includes('fxs-avatarmenu')||x.startsWith('[')&&this.attrs.has(x.slice(1,-1)))}
 closest(s){return this.matches(s)?this:this.parentElement?.closest(s)||null}
 querySelectorAll(s){return this.children.flatMap(n=>n.nodeType===1?[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)]:[])}
 querySelector(s){return this.querySelectorAll(s)[0]||null}
 hasAttribute(k){return this.attrs.has(k)}
 setAttribute(k,v){this.attrs.set(k,v)}
 removeAttribute(k){this.attrs.delete(k)}
 getAttribute(k){return this.attrs.get(k)??null}
}
const text=data=>({nodeType:3,data});
const root=new El('','html'),body=root.appendChild(new El('','body')),button=body.appendChild(new El('fxs-avatarmenu','button')),user=button.appendChild(new El('fxs-avatarmenu-username')),tenant=button.appendChild(new El('fxs-avatarmenu-tenant'));
const u=user.appendChild(text('Real username')), t=tenant.appendChild(text('Real tenant'));button.setAttribute('title','Private tooltip');
let config={},changed,observe;
const document={documentElement:root,querySelectorAll:s=>root.querySelectorAll(s),createTextNode:text,createTreeWalker(el){const ns=el.children.filter(n=>n.nodeType===3);return {nextNode(){this.currentNode=ns.shift();return this.currentNode}}}};
const context={document,NodeFilter:{SHOW_TEXT:4},Node:{ELEMENT_NODE:1},MutationObserver:class{constructor(f){observe=f}observe(){}},chrome:{runtime:{},storage:{local:{get(defaults,cb){cb({...defaults,...config})}},onChanged:{addListener(f){changed=f}}}}};
vm.runInNewContext(fs.readFileSync('azure-demo-identity/content.js','utf8'),context);
assert.equal(u.data,'Demo User');assert.equal(t.data,'Demo Tenant');assert.equal(button.getAttribute('title'),'Demo User — Demo Tenant');
u.data='New real username';button.setAttribute('title','New tooltip');observe([{target:u,type:'characterData'}]);assert.equal(u.data,'Demo User');assert.equal(button.getAttribute('title'),'Demo User — Demo Tenant');
config={enabled:true,username:'Demo',tenant:'Example'};changed({username:{}},'local');assert.equal(u.data,'Demo');assert.equal(t.data,'Example');
config={enabled:false};changed({enabled:{}},'local');assert.equal(u.data,'New real username');assert.equal(t.data,'Real tenant');assert.equal(button.getAttribute('title'),'New tooltip');assert.ok(root.hasAttribute('data-adi-disabled'));
config={};changed({enabled:{}},'local');assert.equal(u.data,'Demo User');assert.equal(t.data,'Demo Tenant');assert.ok(!root.hasAttribute('data-adi-disabled'));
console.log('PASS: defaults, dynamic changes, tooltip, customization, disabling and reenabling (simulated DOM).');
