import {Buffer} from 'buffer'
export function randomBytes(n){return Buffer.from(crypto.getRandomValues(new Uint8Array(n)))}
