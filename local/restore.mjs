import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
const pins=JSON.parse(fs.readFileSync('stage55/assets.sha256.json'))
function copy(src,dst){
 const data=fs.readFileSync(src)
 if(createHash('sha256').update(data).digest('hex')!==(pins[dst]??JSON.parse(fs.readFileSync('../pins.json'))['web/alma.jpg']))throw Error(dst)
 fs.mkdirSync(path.dirname(dst),{recursive:true})
 fs.writeFileSync(dst,data)
}
for(const name of Object.keys(pins)){

 if(/^(private\/public|work\/stage55)\//.test(name)&&!name.endsWith('.json'))copy('../assets/'+path.basename(name),name)
}
copy('../web/alma.jpg','stage55/alma.jpg')
