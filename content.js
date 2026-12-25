(function(){
const url=window.AXIS_SUPABASE_URL;
const key=window.AXIS_SUPABASE_ANON_KEY;
if(!url||!key||url.includes("YOUR_")||key.includes("YOUR_")||!window.supabase)return;
const client=window.supabase.createClient(url,key);
const safeUrl=(value)=>{
if(!value)return "";
try{
const parsed=new URL(value);
return parsed.protocol==="https:"&&!parsed.username&&!parsed.password&&parsed.hostname.includes(".")?parsed.href:"";
}catch{
return "";
}
};
const makeCard=(item,type)=>{
const card=document.createElement("article");
card.className=type==="services"?"services__card":"work__project";
const imageUrl=safeUrl(item.image_url);
if(imageUrl){
const image=document.createElement("img");
image.src=imageUrl;
image.alt=item.title||"";
image.loading="lazy";
image.referrerPolicy="no-referrer";
card.append(image);
}
const heading=document.createElement("h2");
heading.className=type==="services"?"services__card-title":"work__project-title";
heading.textContent=item.title||"";
const description=document.createElement("p");
description.className=type==="services"?"services__card-text":"work__project-text";
description.textContent=item.description||"";
card.append(heading,description);
const linkUrl=safeUrl(item.link_url);
if(linkUrl){
const link=document.createElement("a");
link.href=linkUrl;
link.target="_blank";
link.rel="noopener noreferrer";
link.textContent="عرض التفاصيل";
card.append(link);
}
return card;
};
const load=async(table,containerId,type)=>{
const container=document.getElementById(containerId);
if(!container)return;
try{
const {data,error}=await client.from(table).select("id,title,description,image_url,link_url,sort_order,created_at").eq("is_published",true).order("sort_order",{ascending:true}).order("created_at",{ascending:false});
if(error)return;
if(data&&data.length){
container.replaceChildren(...data.map((item)=>makeCard(item,type)));
return;
}
if(type==="services"){
const empty=document.createElement("p");
empty.className="services__empty";
empty.textContent="لا توجد خدمات منشورة حاليًا.";
container.replaceChildren(empty);
}
}catch{
return;
}
};
load("services","services-grid","services");
load("projects","work-grid","projects");
})();