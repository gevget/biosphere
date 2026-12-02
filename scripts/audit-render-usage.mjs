import { access, readFile, readdir } from "node:fs/promises";
import { resolve, relative } from "node:path";

const root=resolve(import.meta.dirname,"..");
const walk=async dir=>{
 const entries=await readdir(dir,{withFileTypes:true}),files=[];
 for(const entry of entries){
  if(entry.name==="dist"||entry.name==="node_modules"||entry.name===".git")continue;
  const path=resolve(dir,entry.name);
  if(entry.isDirectory())files.push(...await walk(path));
  else if(entry.name.toLowerCase().endsWith(".html"))files.push(path);
 }
 return files;
};
const pages=await walk(root),missing=[],empty=[],duplicates=[],assetCount=new Map();
for(const file of pages){
 const html=await readFile(file,"utf8"),page=relative(root,file).replaceAll("\\","/");
 const refs=[...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/giu)].map(m=>m[1]);
 for(const src of refs){
  if(src.startsWith("/public/images/")){
   const disk=resolve(root,src.slice(1));
   try{await access(disk);}catch{missing.push({page,src});continue;}
   assetCount.set(src,(assetCount.get(src)||0)+1);
  }
 }
 const counts=new Map();for(const src of refs.filter(src=>src.startsWith("/public/images/")))counts.set(src,(counts.get(src)||0)+1);
 for(const [src,count] of counts)if(count>1){
  // A clinical case repeats its service visual in the linked related-service card by design.
  if(page.startsWith("works/case-")&&src.includes("/bd-svc-"))continue;
  duplicates.push({page,src,count});
 }
 for(const m of html.matchAll(/<figure\b[^>]*class="[^"]*ip-image-slot[^"]*"[^>]*>([\s\S]*?)<\/figure>/giu)){
  if(!m[1].includes("<img")){
   const label=m[0].match(/aria-label="([^"]+)"/u)?.[1]||"";
   if(!/портрет.*врач|портрет специалиста|врачебный портрет/iu.test(label))empty.push({page,label});
  }
 }
}
console.log(JSON.stringify({pages:pages.length,uniqueAssets:assetCount.size,missing,unfilledNonDoctorSlots:empty,duplicates},null,2));
