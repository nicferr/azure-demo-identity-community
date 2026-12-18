"use strict";
const DEFAULTS = { enabled: true, username: "Demo User", tenant: "Demo Tenant", maskSubscription: true, maskTenant: true, manualSubscription: "", manualTenant: "", idMode:"total", maskAllGuids:false };
const $ = id => document.getElementById(id);
const form = $("settings");
const enabled = $("enabled"), username = $("username"), tenant = $("tenant");
const status = $("status");
const maskSubscription=$("maskSubscription"), maskTenant=$("maskTenant");
const idMode=$("idMode"),maskAllGuids=$("maskAllGuids");
const manualSubscription=$("manualSubscription"), manualTenant=$("manualTenant");
let saving = false;
let saved = { ...DEFAULTS };
function announce(message, error = false) {
  status.textContent = message;
  status.classList.toggle("error", error);
}
function preview() {
  $("preview-user").textContent = username.value.trim() || DEFAULTS.username;
  $("preview-tenant").textContent = tenant.value.trim() || DEFAULTS.tenant;
  $("idExample").textContent=idMode.value==="total"?"xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx":"11111111-2222-4333-8444-555555555555";
  $("idExample").classList.toggle("blur-preview",idMode.value==="blur");
  document.querySelector(".preview").style.opacity = enabled.checked ? "1" : ".55";
}
function fill(values) {
  enabled.checked = values.enabled !== false;
  username.value = values.username;
  tenant.value = values.tenant;
  maskSubscription.checked = values.maskSubscription !== false;
  maskTenant.checked = values.maskTenant !== false;
  maskAllGuids.checked=values.maskAllGuids===true;
  idMode.value=["fake","blur"].includes(values.idMode)?values.idMode:"total";
  manualSubscription.value=values.manualSubscription||"";
  manualTenant.value=values.manualTenant||"";
  preview();
}
function lock(value) {
  saving = value;
  for (const el of form.elements) el.disabled = value;
}
function save(values, message, updateFields = true) {
  if (saving) return;
  lock(true);
  chrome.storage.local.set(values, () => {
    lock(false);
    if (chrome.runtime.lastError) {
      enabled.checked = saved.enabled !== false;
      maskSubscription.checked=saved.maskSubscription!==false;
      maskTenant.checked=saved.maskTenant!==false;
      maskAllGuids.checked=saved.maskAllGuids===true;
      idMode.value=["fake","blur"].includes(saved.idMode)?saved.idMode:"total";
      preview();
      announce("Could not save settings. Please try again.", true);
      return;
    }
    saved = { ...saved, ...values };
    if (updateFields) fill(saved);
    announce(message);
  });
}
form.addEventListener("submit", e => {
  e.preventDefault();
  const user = username.value.trim(), directory = tenant.value.trim();
  if (!user || !directory) return announce("Enter both display names.", true);
  const parse = str => str.trim().split(/[\s,;]+/).filter(Boolean);
  const a=parse(manualSubscription.value),b=parse(manualTenant.value);
  const guid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  if([...a,...b].some(id=>!guid.test(id)))return announce("Check the format of the GUIDs you entered.",true);
  save({ enabled: enabled.checked, username: user, tenant: directory, maskSubscription:maskSubscription.checked, maskTenant:maskTenant.checked, idMode:idMode.value, maskAllGuids:maskAllGuids.checked, manualSubscription:a.join("\n"), manualTenant:b.join("\n") }, "Settings saved.");
});
enabled.addEventListener("change", () => {
  preview();
  save({ enabled: enabled.checked }, enabled.checked ? "Demo mode enabled." : "Demo mode disabled.", false);
});
for(const control of [maskSubscription,maskTenant,maskAllGuids])control.addEventListener("change",()=>save({[control.id]:control.checked},"ID settings saved.",false));
idMode.addEventListener("change",()=>{preview();save({idMode:idMode.value},"Masking mode saved.",false);});
username.addEventListener("input", preview);
tenant.addEventListener("input", preview);
$("reset").addEventListener("click", () => save({ ...DEFAULTS }, "Default settings restored."));
lock(true);
chrome.storage.local.get(DEFAULTS, values => {
  lock(false);
  if (chrome.runtime.lastError) {
    fill(DEFAULTS);
    announce("Could not read settings.", true);
    return;
  }
  saved = values;
  fill(values);
});
