(function(){
const url=window.AXIS_SUPABASE_URL;
const key=window.AXIS_SUPABASE_ANON_KEY;
const message=document.getElementById("account-message");
const loginForm=document.getElementById("login-panel");
const signupForm=document.getElementById("signup-panel");
const recoveryForm=document.getElementById("recovery-panel");
const sessionPanel=document.getElementById("account-session");
const tabs=document.querySelector(".account-tabs");
const loginTab=document.getElementById("login-tab");
const signupTab=document.getElementById("signup-tab");
let recoveryMode=false;
const configReady=Boolean(url&&key&&!url.includes("YOUR_")&&!key.includes("YOUR_")&&window.supabase);
const client=configReady?window.supabase.createClient(url,key):null;
const configMessage="إعدادات الحساب غير مكتملة بعد، لذلك لا يمكن تنفيذ هذه الخطوة الآن.";
const validEmail=(value)=>value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
const validNewPassword=(value)=>value.length>=12&&value.length<=128;
const setMessage=(text)=>{message.textContent=text;};
const setTab=(mode)=>{
const login=mode==="login";
loginForm.hidden=!login;
signupForm.hidden=login;
recoveryForm.hidden=true;
sessionPanel.hidden=true;
tabs.hidden=false;
loginTab.classList.toggle("is-active",login);
signupTab.classList.toggle("is-active",!login);
loginTab.setAttribute("aria-selected",String(login));
signupTab.setAttribute("aria-selected",String(!login));
setMessage(configReady?"":configMessage);
};
const showRecovery=()=>{
recoveryMode=true;
loginForm.hidden=true;
signupForm.hidden=true;
sessionPanel.hidden=true;
tabs.hidden=true;
recoveryForm.hidden=false;
setMessage("أدخل كلمة مرور جديدة لحسابك.");
};
const showSession=(user)=>{
recoveryForm.hidden=true;
loginForm.hidden=true;
signupForm.hidden=true;
tabs.hidden=true;
sessionPanel.hidden=false;
setMessage("");
document.getElementById("account-user").textContent=user.email||"تم تسجيل الدخول";
};
loginTab.disabled=false;
signupTab.disabled=false;
loginTab.addEventListener("click",()=>setTab("login"));
signupTab.addEventListener("click",()=>setTab("signup"));
loginForm.addEventListener("submit",async(event)=>{
event.preventDefault();
if(!client){setMessage(configMessage);return;}
const button=loginForm.querySelector('button[type="submit"]');
button.disabled=true;
setMessage("جاري تسجيل الدخول...");
try{
const email=document.getElementById("login-email").value.trim();
const password=document.getElementById("login-password").value;
if(!validEmail(email)||!password){setMessage("تحقق من البريد الإلكتروني وكلمة المرور.");return;}
const {data,error}=await client.auth.signInWithPassword({email,password});
if(error){
setMessage("تعذر تسجيل الدخول. تحقق من البيانات أو تأكيد البريد الإلكتروني.");
return;
}
showSession(data.user);
setMessage("تم تسجيل الدخول بنجاح.");
}catch{
setMessage("حدث خطأ أثناء تسجيل الدخول. حاول مرة أخرى.");
}finally{
button.disabled=false;
}
});
signupForm.addEventListener("submit",async(event)=>{
event.preventDefault();
if(!client){setMessage(configMessage);return;}
const button=signupForm.querySelector('button[type="submit"]');
button.disabled=true;
setMessage("جاري إنشاء الحساب...");
try{
const fullName=document.getElementById("signup-name").value.trim();
const email=document.getElementById("signup-email").value.trim();
const password=document.getElementById("signup-password").value;
if(fullName.length<2||fullName.length>80||!validEmail(email)){setMessage("تحقق من الاسم والبريد الإلكتروني.");return;}
if(!validNewPassword(password)){setMessage("كلمة المرور يجب أن تكون بين 12 و128 حرفًا.");return;}
const {data,error}=await client.auth.signUp({
email,
password,
options:{data:{full_name:fullName},emailRedirectTo:window.location.origin+"/account.html"}
});
if(error){
setMessage("تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.");
return;
}
if(data.session&&data.user){
showSession(data.user);
setMessage("تم إنشاء الحساب وتسجيل الدخول.");
}else{
setTab("login");
setMessage("تم إنشاء الحساب. افتح رسالة التأكيد التي أرسلناها إلى بريدك الإلكتروني ثم سجل الدخول.");
}
}catch{
setMessage("حدث خطأ أثناء إنشاء الحساب. حاول مرة أخرى.");
}finally{
button.disabled=false;
}
});
document.getElementById("reset-password").addEventListener("click",async()=>{
const email=document.getElementById("login-email").value.trim();
if(!validEmail(email)){
setMessage("اكتب بريدك الإلكتروني أولًا لاستعادة كلمة المرور.");
document.getElementById("login-email").focus();
return;
}
if(!client){setMessage("إعدادات الحساب غير مكتملة بعد، لذلك لا يمكن إرسال رابط الاستعادة الآن.");return;}
const button=document.getElementById("reset-password");
button.disabled=true;
setMessage("جاري إرسال رابط الاستعادة...");
try{
const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/account.html"});
if(error){
setMessage("تعذر إرسال رابط الاستعادة. تحقق من إعدادات البريد وحاول مرة أخرى.");
return;
}
setMessage("إذا كان البريد مسجلًا، سيصلك رابط استعادة كلمة المرور.");
}catch{
setMessage("تعذر الاتصال. حاول مرة أخرى.");
}finally{
button.disabled=false;
}
});
recoveryForm.addEventListener("submit",async(event)=>{
event.preventDefault();
if(!client){setMessage(configMessage);return;}
const button=recoveryForm.querySelector('button[type="submit"]');
button.disabled=true;
setMessage("جاري تحديث كلمة المرور...");
try{
const password=document.getElementById("recovery-password").value;
if(!validNewPassword(password)){setMessage("كلمة المرور يجب أن تكون بين 12 و128 حرفًا.");return;}
const {data,error}=await client.auth.updateUser({password});
if(error){
setMessage("تعذر تحديث كلمة المرور. اطلب رابط استعادة جديدًا وحاول مرة أخرى.");
return;
}
recoveryMode=false;
window.history.replaceState(null,"",window.location.pathname);
showSession(data.user);
setMessage("تم تحديث كلمة المرور بنجاح.");
}catch{
setMessage("تعذر الاتصال. حاول مرة أخرى.");
}finally{
button.disabled=false;
}
});
document.getElementById("cancel-recovery").addEventListener("click",async()=>{
recoveryMode=false;
try{
if(client)await client.auth.signOut();
}catch{}
setTab("login");
});
document.getElementById("account-logout").addEventListener("click",async()=>{
try{
if(client)await client.auth.signOut();
recoveryMode=false;
setTab("login");
setMessage("تم تسجيل الخروج.");
}catch{
setMessage("تعذر تسجيل الخروج. حاول مرة أخرى.");
}
});
if(!client)setMessage(configMessage);
if(client)client.auth.onAuthStateChange((event)=>{
if(event==="PASSWORD_RECOVERY")showRecovery();
});
const hashParams=new URLSearchParams(window.location.hash.slice(1));
if(hashParams.has("error_description")){
window.history.replaceState(null,"",window.location.pathname);
recoveryMode=false;
setTab("login");
setMessage("رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.");
}
if(client)client.auth.getSession().then(({data})=>{
if(recoveryMode)return;
if(data.session?.user)showSession(data.session.user);
}).catch(()=>{
setMessage("تعذر استعادة الجلسة. حاول تحديث الصفحة.");
});
})();