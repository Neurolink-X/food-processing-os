import {readdir,readFile} from "node:fs/promises";
import {join,relative} from "node:path";
const root=join(process.cwd(),"apps/web/src/app");
async function walk(dir){const entries=await readdir(dir,{withFileTypes:true});const files=await Promise.all(entries.map(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]));return files.flat();}
const paths=(await walk(root)).filter(p=>/(?:^|[\\/])(?:page|route)\.(tsx?|jsx?)$/.test(p)).sort();
const rows=await Promise.all(paths.map(async path=>{const text=await readFile(path,"utf8");const route="/"+relative(root,path).replaceAll("\\","/").replace(/\/(?:page|route)\.[^.]+$/,"").replace(/^(?:page|route)\.[^.]+$/,"").split("/").filter(s=>!/^\(.*\)$/.test(s)).join("/");return {route,file:relative(process.cwd(),path),kind:path.includes("/route.")?"api":"page",authHint:/getUser\(|identityClient\(/.test(text),rpcs:[...new Set([...text.matchAll(/\.rpc\("([^"]+)"/g)].map(m=>m[1]))],tables:[...new Set([...text.matchAll(/\.from\("([^"]+)"/g)].map(m=>m[1]))],audit:"manual workflow, role, visual and performance verification required"};}));
console.log(JSON.stringify({count:rows.length,warning:"Static hints only, not proof of authorization or completeness.",routes:rows},null,2));
