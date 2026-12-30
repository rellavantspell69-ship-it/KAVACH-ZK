import {mkdirSync,mkdtempSync,copyFileSync,cpSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'

mkdirSync('build',{recursive:true})
const stage=mkdtempSync('build/setup-')
mkdirSync(stage+'/lib')
for(const f of ['transaction.circom','lib/credential.circom'])
  copyFileSync('circuits/'+f,stage+'/'+f)
cpSync('node_modules/circomlib/circuits',stage+'/lib',{recursive:true})
process.chdir(stage)
writeFileSync('lib/credential.circom',readFileSync('lib/credential.circom','utf8').replaceAll('../../node_modules/circomlib/circuits/',''))
const run=(pkg,...args)=>execFileSync(process.execPath,['../../node_modules/'+pkg+'/cli.js',...args],{stdio:'inherit',timeout:600000})
const snark=(...args)=>run('snarkjs',...args)
const entropy=()=>'-e='+randomBytes(64).toString('hex')
run('circom2','transaction.circom','--r1cs','--wasm','--O2')
snark('powersoftau','new','bn128','13','initial.ptau')
snark('powersoftau','contribute','initial.ptau','random.ptau','--name=local',entropy())
snark('powersoftau','prepare','phase2','random.ptau','final.ptau')
snark('groth16','setup','transaction.r1cs','final.ptau','initial.zkey')
snark('zkey','contribute','initial.zkey','transaction.zkey','--name=local',entropy())
snark('zkey','verify','transaction.r1cs','final.ptau','transaction.zkey')
snark('zkey','export','verificationkey','transaction.zkey','vk.json')
snark('zkey','export','solidityverifier','transaction.zkey','Groth16Verifier.sol')
for(const file of ['transaction.r1cs','transaction_js','transaction.zkey','vk.json'])
  cpSync(file,'../'+file,{recursive:true})
copyFileSync('Groth16Verifier.sol','../../contracts/src/Groth16Verifier.sol')

