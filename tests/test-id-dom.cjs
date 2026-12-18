const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const core=require('../azure-demo-identity/id-core.js');
const sub='a1234567-1234-4567-8abc-123456789abc',ten='b1234567-1234-4567-8abc-123456789abc',obj='c1234567-1234-4567-8abc-123456789abc';
class El{
 constructor(tag,attrs={},children=[]){this.tag=tag;this.attrs=new Map(Object.entries(attrs));this.children=[];this.nodes=[];this.isConnected=true;for(const c of children)this.append(c);}
 append(c){if(typeof c==='string')c={nodeType:3,data:c,isConnected:true};c.parentElement=this;this.nodes.push(c);if(c instanceof El)this.children.push(c);return c}
 get textContent(){return this.nodes.map(n=>n instanceof El?n.textContent:n.data).join('')}
 get previousElementSibling(){const a=this.parentElement?.children||[];return a[a.indexOf(this)-1]||null}
 get ownerDocument(){return document}
 getAttribute(k){return this.attrs.get(k)??null}
 hasAttribute(k){return this.attrs.has(k)}
 setAttribute(k,v){this.attrs.set(k,v)}
 matches(selector){return selector.split(',').some(s=>{s=s.trim();if(s.startsWith('.'))return(this.getAttribute('class')||'').split(' ').includes(s.slice(1));const m=s.match(/^\[([a-z-]+)(?:(\*=|=)"?([^"\]]+)"?)?\]$/);if(m){const v=this.getAttribute(m[1]);return v!==null&&(!m[2]||(m[2]==='='?v===m[3]:v.includes(m[3])))}return this.tag===s})}
 closest(s){return this.matches(s)?this:this.parentElement?.closest(s)||null}
 querySelectorAll(s){return this.children.flatMap(n=>[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)])}
}
const e=(tag,attrs,...children)=>new El(tag,attrs,children);
const c1=e('td',{},sub),c2=e('td',{},obj),r=e('tr',{},c1,c2);
const table=e('table',{},e('tr',{},e('th',{},'Subscription ID'),e('th',{},'Object ID')),r);
const tenantValue=e('span',{},ten),details=e('div',{},e('span',{},'Tenant ID'),e('div',{},tenantValue));
const elsewhere=e('div',{title:'Original '+sub},sub+' / '+ten+' / '+obj);
const root=e('html',{},e('body',{},table,details,elsewhere));
const getNodes=el=>el.nodes.flatMap(n=>n instanceof El?getNodes(n):[n]);
const document={documentElement:root,visibilityState:'visible',querySelectorAll:s=>root.querySelectorAll(s),getElementById:()=>null,addEventListener(){},createTreeWalker(el){const ns=getNodes(el);return{nextNode(){this.currentNode=ns.shift();return this.currentNode;}}}};
let change,observer;const saved={};let scheduled;
const context={ADIIds:core,document,NodeFilter:{SHOW_TEXT:4},location:{href:'https://portal.azure.com/'},window:{addEventListener(){}},requestAnimationFrame:f=>{scheduled=f},queueMicrotask:f=>f(),MutationObserver:class{constructor(f){observer=f}observe(){}},chrome:{runtime:{},storage:{local:{get(_,cb){cb({idMode:"fake"})},set(values,cb){Object.assign(saved,values);cb()}},onChanged:{addListener(f){change=f}}}}};
vm.runInNewContext(fs.readFileSync('azure-demo-identity/id-mask.js','utf8'),context);
assert.equal(c1.textContent,core.fakeGuid(sub));assert.equal(c2.textContent,obj);assert.equal(tenantValue.textContent,core.fakeGuid(ten));assert.equal(elsewhere.textContent,core.fakeGuid(sub)+' / '+core.fakeGuid(ten)+' / '+obj);assert.equal(elsewhere.getAttribute('title'),'Original '+core.fakeGuid(sub));assert(Object.keys(saved).length===2);
change({maskTenant:{newValue:false}},'local');assert.equal(tenantValue.textContent,ten);assert.equal(c1.textContent,core.fakeGuid(sub));
change({enabled:{newValue:false}},'local');assert.equal(c1.textContent,sub);assert.equal(elsewhere.getAttribute('title'),'Original '+sub);
change({enabled:{newValue:true},maskTenant:{newValue:true}},'local');assert.equal(tenantValue.textContent,core.fakeGuid(ten));
const more=root.children[0].append(e('div',{},sub));observer([{type:'childList'}]);scheduled();assert.equal(more.textContent,core.fakeGuid(sub));
const short='d1234567-1234-4567-9abc-...';
const card=e('div',{},e('strong',{},'Tenant ID'),short);
const repeat=e('div',{},short);
root.children[0].append(card);root.children[0].append(repeat);
change({idMode:{newValue:"total"}},'local');
assert.equal(card.textContent,'Tenant IDxxxxxxxx-xxxx-xxxx-xxxx-...');
assert.equal(repeat.textContent,'xxxxxxxx-xxxx-xxxx-xxxx-...');
assert.equal(c1.textContent,'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx');
assert.equal(c2.textContent,obj);
change({maskAllGuids:{newValue:true}},'local');
assert.equal(c2.textContent,'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx');
change({maskAllGuids:{newValue:false},maskTenant:{newValue:false}},'local');
assert.equal(card.textContent,'Tenant ID'+short);assert.equal(c2.textContent,obj);
change({maskTenant:{newValue:true}},'local');
assert.equal(card.textContent,'Tenant IDxxxxxxxx-xxxx-xxxx-xxxx-...');
console.log('PASS simulated DOM: table, nested label, repeated occurrences, tooltip, storage, toggle and new content');
