import { access, readFile, readdir } from "node:fs/promises";
import { resolve, relative } from "node:path";

const root=resolve(import.meta.dirname,"..");
let pageRoot=root;
try{await access(resolve(root,"dist"));pageRoot=resolve(root,"dist");}catch{}
const walk=async dir=>{
 const entries=await readdir(dir,{withFileTypes:true}),files=[];
 for(const entry of entries){
  if(pageRoot===root&&["dist","node_modules",".git",".playwright-mcp"].includes(entry.name))continue;
  const path=resolve(dir,entry.name);
  if(entry.isDirectory())files.push(...await walk(path));
  else if(entry.name.toLowerCase().endsWith(".html"))files.push(path);
 }
 return files;
};
const pages=await walk(pageRoot),missing=[],empty=[],doctorSlots=[],duplicates=[],assetCount=new Map();
for(const file of pages){
 const html=await readFile(file,"utf8"),page=relative(pageRoot,file).replaceAll("\\","/");
 const refs=[...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/giu)].map(m=>m[1]);
 for(const src of refs){
  const normalizedSrc=src.replace(/^\/biosphere(?=\/)/u,"");
  if(normalizedSrc.startsWith("/public/images/")){
   const disk=resolve(root,normalizedSrc.slice(1));
   try{await access(disk);}catch{missing.push({page,src});continue;}
   assetCount.set(normalizedSrc,(assetCount.get(normalizedSrc)||0)+1);
  }
 }
 const counts=new Map();for(const src of refs.map(src=>src.replace(/^\/biosphere(?=\/)/u,"")).filter(src=>src.startsWith("/public/images/")))counts.set(src,(counts.get(src)||0)+1);
 for(const [src,count] of counts)if(count>1){
  // A clinical case repeats its service visual in the linked related-service card by design.
  if(page.startsWith("works/case-")&&src.includes("/bd-svc-"))continue;
  duplicates.push({page,src,count});
 }
 for(const m of html.matchAll(/<figure\b[^>]*class="[^"]*ip-image-slot[^"]*"[^>]*>([\s\S]*?)<\/figure>/giu)){
  if(!m[1].includes("<img")){
   const classes=m[0].match(/class="([^"]+)"/u)?.[1]||"";
   if(page.startsWith("doctors/")||classes.includes("ip-doctor-callout__visual"))doctorSlots.push({page,classes});
   else empty.push({page,classes});
  }
 }
}
console.log(JSON.stringify({pages:pages.length,uniqueAssets:assetCount.size,missing,unfilledNonDoctorSlots:empty,expectedDoctorImageSlots:doctorSlots.length,duplicates},null,2));
