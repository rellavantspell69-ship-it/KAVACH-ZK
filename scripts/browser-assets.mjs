import {build} from 'esbuild'
import {mkdir,copyFile} from 'node:fs/promises'
const dir='build/browser'
await mkdir(dir,{recursive:true})
await build({entryPoints:['packages/browser/worker.js'],bundle:true,platform:'browser',minify:true,
 inject:['packages/browser/globals.js'],alias:{circomlibjs:'./packages/browser/eddsa.js',stream:'stream-browserify','node:crypto':'./packages/browser/random.js'},
 outfile:dir+'/sandbox.js'})
for(const [file,dest] of [['build/payment_js/payment.wasm','payment.wasm'],['build/payment.zkey','payment.zkey'],['build/payment.json','payment.json'],['node_modules/snarkjs/build/snarkjs.min.js','snarkjs.min.js'],['node_modules/snarkjs/COPYING','snarkjs-license.txt']])await copyFile(file,dir+'/'+dest)
