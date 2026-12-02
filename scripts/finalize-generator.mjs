import {readFile,writeFile} from 'node:fs/promises';
const file=new URL('./generate-catalog.mjs',import.meta.url);
let src=await readFile(file,'utf8');
const cut=src.indexOf('const flat=base.flatMap');
if(cut<0) throw new Error('tail anchor not found');
src=src.slice(0,cut)+'\nimport { buildCatalog } from "./catalog-builder.mjs";\nawait buildCatalog({base,root,markdownSources});\n';
src=src.replace('import { serviceMarkdown as serviceMd, directionMarkdown as directionMd, serviceMarkup as serviceHTML } from "../content/expansion-renderers.mjs";\n','');
await writeFile(file,src,'utf8');
