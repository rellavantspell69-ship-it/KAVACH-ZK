import './browser-assets.mjs'
import {cp,mkdir,mkdtemp,writeFile,symlink} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {spawnSync} from 'node:child_process'
// Only a static export leaves the machine. Local APIs and the SQLite switch are absent.
const root=await mkdtemp(resolve('build/site-'))
const web=join(root,'apps/web')
await mkdir(web,{recursive:true})
await cp('apps/web/app',join(web,'app'),{recursive:true,filter:p=>!p.endsWith('api')})
await cp('packages/kinetics',join(root,'packages/kinetics'),{recursive:true})
await cp('apps/web/package.json',join(web,'package.json'))
await symlink(resolve('apps/web/node_modules'),join(web,'node_modules'),'junction')
await writeFile(join(web,'next.config.mjs'),"export default {output:'export',trailingSlash:true,devIndicators:false}")
const build=spawnSync(process.execPath,[resolve('apps/web/node_modules/next/dist/bin/next'),'build','--webpack'],{cwd:web,stdio:'inherit',env:{...process.env,NEXT_PUBLIC_KAVACH_BROWSER:'1',NEXT_TELEMETRY_DISABLED:'1'}})
if(build.status!==0)process.exit(1)
await cp('build/browser',join(web,'out/zk'),{recursive:true})
await writeFile('build/public-path.txt',join(web,'out'))
console.log('Static export',join(web,'out'))
