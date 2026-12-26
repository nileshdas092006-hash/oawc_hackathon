import {catalog,origins} from './web/catalog.js'
import {cpSync,writeFileSync} from 'node:fs'
import './check.mjs'
const i=Number(process.argv[2])
if(!Number.isInteger(i)||i<0||i>=5)throw Error()
const {manifest,network}=catalog(origins[0],i)
cpSync('web','site',{recursive:true})
cpSync('assets','site',{recursive:true})
for(const [file,value] of [['agent-manifest.json',manifest],[manifest.networks[0].name+'.network.json',network],['links.json',{}]])writeFileSync('site/'+file,JSON.stringify(value))
