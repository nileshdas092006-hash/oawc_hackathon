import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
for(const [name,hash] of Object.entries(JSON.parse(readFileSync('pins.json')))){
 if(createHash('sha256').update(readFileSync(name)).digest('hex')!==hash)throw Error('Unexpected asset '+name)
}
