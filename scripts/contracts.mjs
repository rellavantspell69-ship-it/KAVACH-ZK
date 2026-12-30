import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const path = 'build/solc.exe'
const bytes = existsSync(path) ? readFileSync(path) : Buffer.from(await (await fetch(
  'https://binaries.soliditylang.org/windows-amd64/solc-windows-amd64-v0.8.28+commit.7893614a.exe'
)).arrayBuffer())
if(createHash('sha256').update(bytes).digest('hex')!=='76a71001309810aafd0462d9b2f2612bf19b89550c866140edca26e533de06bc')
  throw new Error('Solc checksum mismatch')
if(!existsSync(path)) writeFileSync(path,bytes)
const forge='node_modules/@foundry-rs/forge-win32-amd64/bin/forge.exe'
for(const action of ['build','test']) execFileSync(forge,[action,'--use','./'+path,'--offline'],{stdio:'inherit'})
