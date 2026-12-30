import {mkdirSync,mkdtempSync,cpSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'

mkdirSync('build',{recursive:true})
const stage=mkdtempSync('build/payment-')
cpSync('node_modules/circomlib/circuits',stage+'/lib',{recursive:true})
cpSync('circuits/payment.circom',stage+'/payment.circom')
writeFileSync(stage+'/lib/credential.circom',readFileSync('circuits/lib/credential.circom','utf8').replaceAll('../../node_modules/circomlib/circuits/',''))
process.chdir(stage)
const run=(pkg,...args)=>execFileSync(process.execPath,['../../node_modules/'+pkg+'/cli.js',...args],{stdio:'inherit',timeout:900000})
const snark=(...args)=>run('snarkjs',...args)
const entropy=()=>'-e='+randomBytes(64).toString('hex')
run('circom2','payment.circom','--r1cs','--wasm','--O2')
const tau='../final.ptau'
if(!existsSync(tau)){
 snark('powersoftau','new','bn128','13','initial.ptau')
 snark('powersoftau','contribute','initial.ptau','random.ptau','--name=local',entropy())
 snark('powersoftau','prepare','phase2','random.ptau','final.ptau')
 cpSync('final.ptau',tau)
}
snark('groth16','setup','payment.r1cs',tau,'initial.zkey')
snark('zkey','contribute','initial.zkey','payment.zkey','--name=local',entropy())
snark('zkey','verify','payment.r1cs',tau,'payment.zkey')
snark('zkey','export','verificationkey','payment.zkey','payment.json')
snark('zkey','export','solidityverifier','payment.zkey','PaymentVerifier.sol')
for(const f of ['payment.r1cs','payment_js','payment.zkey','payment.json'])cpSync(f,'../'+f,{recursive:true})
writeFileSync('../../contracts/src/PaymentVerifier.sol',readFileSync('PaymentVerifier.sol','utf8').replace('contract Groth16Verifier','contract PaymentVerifier'))
