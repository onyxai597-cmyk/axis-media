(function(){
const url=window.AXIS_SUPABASE_URL;
const key=window.AXIS_SUPABASE_ANON_KEY;
const authPanel=document.getElementById("auth-panel");
const dashboard=document.getElementById("dashboard");
const loginForm=document.getElementById("admin-login-form");
const loginButton=document.getElementById("admin-login");
const authMessage=document.getElementById("auth-message");
const configWarning=document.getElementById("config-warning");
const form=document.getElementById("content-form");
if(!url||!key||url.includes("YOUR_")||key.includes("YOUR_")||!window.supabase){
configWarning.hidden=false;
loginButton.disabled=true;
return;
}
const client=window.supabase.createClient(url,key);
let activeTable="services";
let records=[];
let loadVersion=0;
let saving=false;
let deleting=false;
const field=(id)=>document.getElementById(id);
const message=(element,text)=>{element.textContent=text;};
const isAdmin=async()=>{
const {data,error}=await client.rpc("is_axis_admin");
return !error&&data===true;
};
const setTabsDisabled=(disabled)=>{
document.querySelectorAll(".admin-tab").forEach((tab)=>{tab.disabled=disabled;});
};
const showDashboard=async()=>{
authPanel.hidden=true;
dashboard.hidden=false;
await loadRecords();
};
const rejectNonAdmin=()=>{
dashboard.hidden=true;
authPanel.hidden=false;
message(authMessage,"هذا الحساب غير مصرح له بلوحة الإدارة. سجّل الدخول بحساب المالك.");
};
const resetForm=()=>{
field("record-id").value="";
field("item-title").value="";
field("item-category").value="";
field("item-description").value="";
field("item-image").value="";
field("item-link").value="";
field("item-published").checked=true;
field("form-title").textContent=activeTable==="services"?"إضافة خدمة":"إضافة عمل";
message(field("form-message"),"");
};
const setRecordActionsDisabled=(disabled)=>{
document.querySelectorAll(".record-actions button").forEach((button)=>{button.disabled=disabled;});
};
const renderRecords=()=>{
const list=field("records-list");
list.replaceChildren();
if(!records.length){
const empty=document.createElement("div");
empty.className="admin-empty";
empty.textContent="لا يوجد محتوى مسجل حتى الآن.";
list.append(empty);
return;
}
records.forEach((record)=>{
const card=document.createElement("article");
card.className="record-card";
const title=document.createElement("h3");
title.textContent=record.title;
const description=document.createElement("p");
description.textContent=record.description;
const meta=document.createElement("div");
meta.className="record-meta";
meta.textContent=(record.category||"بدون تصنيف")+" · "+(record.is_published?"منشور":"مسودة");
const actions=document.createElement("div");
actions.className="record-actions";
const edit=document.createElement("button");
edit.type="button";
edit.disabled=saving||deleting;
edit.textContent="تعديل";
edit.addEventListener("click",()=>editRecord(record));
const remove=document.createElement("button");
remove.type="button";
remove.disabled=saving||deleting;
remove.textContent="حذف";
remove.addEventListener("click",()=>deleteRecord(record.id));
actions.append(edit,remove);
card.append(title,description,meta,actions);
list.append(card);
});
};
const loadRecords=async()=>{
const currentTable=activeTable;
const requestId=++loadVersion;
message(field("form-message"),"جاري تحميل المحتوى...");
try{
const {data,error}=await client.from(currentTable).select("*").order("sort_order",{ascending:true}).order("created_at",{ascending:false});
if(requestId!==loadVersion||currentTable!==activeTable)return;
if(error){
message(field("form-message"),"تعذر تحميل المحتوى. راجع صلاحيات قاعدة البيانات أو سجل الدخول.");
return;
}
records=data||[];
renderRecords();
message(field("form-message"),"");
}catch{
if(requestId===loadVersion)message(field("form-message"),"تعذر الاتصال. تحقق من الإنترنت وحاول مجددًا.");
}
};
const editRecord=(record)=>{
if(saving||deleting)return;
field("record-id").value=record.id;
field("item-title").value=record.title||"";
field("item-category").value=record.category||"";
field("item-description").value=record.description||"";
field("item-image").value=record.image_url||"";
field("item-link").value=record.link_url||"";
field("item-published").checked=Boolean(record.is_published);
field("form-title").textContent="تعديل المحتوى";
window.scrollTo({top:0,behavior:"smooth"});
};
const validHttps=(value)=>{
if(!value)return true;
try{const parsed=new URL(value);return parsed.protocol==="https:"&&!parsed.username&&!parsed.password&&parsed.hostname.includes(".");}catch{return false;}
};
const deleteRecord=async(id)=>{
if(saving||deleting)return;
if(!window.confirm("هل تريد حذف هذا العنصر؟"))return;
const table=activeTable;
deleting=true;
field("save-content").disabled=true;
field("sign-out").disabled=true;
setTabsDisabled(true);
setRecordActionsDisabled(true);
try{
const {data,error}=await client.from(table).delete().eq("id",id).select("id").maybeSingle();
if(error||!data){
message(field("form-message"),"لم يتم الحذف. قد تكون الجلسة انتهت أو لا توجد صلاحية.");
return;
}
await loadRecords();
resetForm();
message(field("form-message"),"تم حذف العنصر.");
}catch{
message(field("form-message"),"تعذر الاتصال. لم يتم تأكيد الحذف.");
}finally{
deleting=false;
field("save-content").disabled=false;
field("sign-out").disabled=false;
setTabsDisabled(false);
setRecordActionsDisabled(saving);
}
};
loginForm.addEventListener("submit",async(event)=>{
event.preventDefault();
loginButton.disabled=true;
message(authMessage,"جاري التحقق من الحساب...");
try{
const email=field("admin-email").value.trim();
const password=field("admin-password").value;
if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||!password){message(authMessage,"تحقق من البريد الإلكتروني وكلمة المرور.");return;}
const {data,error}=await client.auth.signInWithPassword({email,password});
if(error||!data.user){
message(authMessage,"تعذر تسجيل الدخول. راجع البريد الإلكتروني وكلمة المرور.");
return;
}
if(!(await isAdmin())){
rejectNonAdmin();
return;
}
await showDashboard();
}catch{
message(authMessage,"حدث خطأ أثناء تسجيل الدخول. حاول مرة أخرى.");
}finally{
loginButton.disabled=false;
}
});
form.addEventListener("submit",async(event)=>{
event.preventDefault();
if(saving||deleting)return;
const title=field("item-title").value.trim();
const description=field("item-description").value.trim();
const imageUrl=field("item-image").value.trim();
const linkUrl=field("item-link").value.trim();
if(title.length<2||title.length>120||description.length<2||description.length>700||field("item-category").value.trim().length>80||imageUrl.length>2048||linkUrl.length>2048){
message(field("form-message"),"تحقق من أطوال الحقول قبل الحفظ.");
return;
}
if(!validHttps(imageUrl)||!validHttps(linkUrl)){
message(field("form-message"),"روابط الصور والتفاصيل يجب أن تبدأ بـ HTTPS.");
return;
}
saving=true;
field("save-content").disabled=true;
field("sign-out").disabled=true;
setTabsDisabled(true);
setRecordActionsDisabled(true);
try{
const id=field("record-id").value;
const existing=records.find((item)=>item.id===id);
const payload={
title,
category:field("item-category").value.trim()||null,
description,
image_url:imageUrl||null,
link_url:linkUrl||null,
is_published:field("item-published").checked,
sort_order:existing?.sort_order??(records.length?Math.max(...records.map((item)=>item.sort_order||0))+1:0)
};
const table=activeTable;
const query=id?client.from(table).update(payload).eq("id",id):client.from(table).insert(payload);
const {data,error}=await query.select("id").maybeSingle();
if(error||!data){
message(field("form-message"),"لم يتم الحفظ. راجع الصلاحيات وصحة البيانات.");
return;
}
resetForm();
await loadRecords();
message(field("form-message"),"تم حفظ المحتوى.");
}catch{
message(field("form-message"),"تعذر الاتصال. لم يتم تأكيد الحفظ.");
}finally{
saving=false;
field("save-content").disabled=false;
field("sign-out").disabled=false;
setTabsDisabled(false);
setRecordActionsDisabled(deleting);
}
});
field("reset-form").addEventListener("click",()=>{
if(!saving&&!deleting)resetForm();
});
document.querySelectorAll(".admin-tab").forEach((tab)=>{
tab.addEventListener("click",async()=>{
if(saving||deleting)return;
activeTable=tab.dataset.table;
document.querySelectorAll(".admin-tab").forEach((item)=>item.classList.toggle("is-active",item===tab));
resetForm();
await loadRecords();
});
});
field("sign-out").addEventListener("click",async()=>{
if(saving||deleting)return;
try{
await client.auth.signOut();
dashboard.hidden=true;
authPanel.hidden=false;
loginButton.disabled=false;
loginForm.reset();
message(authMessage,"تم تسجيل الخروج.");
}catch{
message(field("form-message"),"تعذر تسجيل الخروج. حاول مرة أخرى.");
}
});
client.auth.getSession().then(async({data,error})=>{
if(error||!data.session)return;
try{
if(await isAdmin()){
await showDashboard();
}else{
rejectNonAdmin();
}
}catch{
rejectNonAdmin();
}
});
})();