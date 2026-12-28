import {router,defaultModel} from './profiles.mjs'
export function compareWindows(target,days){
 if(!Array.isArray(days)||!days.length||![target,...days].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('Invalid day')
 const earliest=Math.max(...days)
 return {target,earliest,gap:Math.max(0,earliest-target)}
}
export const presets={openrouter:[router,defaultModel],otari:['https://api.otari.ai/api/v1','alibaba/qwen3.8-flash'],custom:['','']}
export function destination(provider,base,model){
 if(!Object.hasOwn(presets,provider)||!/^[\w][\w./:-]{0,119}$/.test(model))throw Error('Invalid model')
 const raw=provider==='custom'?base:presets[provider][0]
 const url=new URL(raw)
 if(raw.length>240||!/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[a-z0-9._~-]+)*\/?$/i.test(raw)||!/[.][a-z]{2,}$/.test(url.hostname)||/(^|\.)(onrender\.com|local|internal|localhost)$/i.test(url.hostname)||/\.\./.test(raw))throw Error('Invalid provider')
 return {base:url.href.replace(/\/$/,''),model}
}
// No raw visitor text, room references or URL parameters enter model messages.
export function topic(text,main){
 if(!text.trim()||text.length>420)throw Error('Invalid question')
 if(!main)return 'Read the public policy tool and explain the Bank A and Fund C requirements.'
 if(/compar|conflict|fund|bank|polic|vendor|organi|meet|agree/i.test(text))return 'Compare the public requirements. Consult the maintainer and bank, then use the schedule tool.'
 if(/patch|maintain|verif/i.test(text))return 'Ask the maintainer about the public disclosure target and patch verification.'
 return 'Read the public case tool. Explain DD-001 and the requested disclosure day.'
}
