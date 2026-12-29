import {router,defaultModel} from './profiles.mjs'
import {inspectInput} from './guard.mjs'
export function compareWindows(target,days){
 if(!Array.isArray(days)||!days.length||![target,...days].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('Invalid day')
 const earliest=Math.max(...days)
 return {target,earliest,gap:Math.max(0,earliest-target)}
}
const https=p=>'https://'+p
export const presets={
 openrouter:[router,defaultModel],
 otari:[https('api.otari.ai/api/v1'),'alibaba/qwen3.8-flash'],
 otari_eu:[https('eu.api.otari.ai/api/v1'),'alibaba/qwen3.8-flash'],
 openai:[https('api.openai.com/v1'),'gpt-4o-mini'],
 anthropic:[https('api.anthropic.com/v1'),'claude-3-5-haiku-latest'],
 gemini:[https('generativelanguage.googleapis.com/v1beta/openai'),'gemini-2.5-flash'],
 groq:[https('api.groq.com/openai/v1'),'llama-3.3-70b-versatile'],
 custom:['','']
}
export function destination(provider,base,model){
 if(!Object.hasOwn(presets,provider)||!/^[\w][\w./:-]{0,119}$/.test(model))throw Error('Invalid model')
 const raw=provider==='custom'?base:presets[provider][0]
 const url=new URL(raw)
 if(raw.length>240||!/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[a-z0-9._~-]+)*\/?$/i.test(raw)||!/[.][a-z]{2,}$/.test(url.hostname)||/(^|\.)(onrender\.com|local|internal|localhost)$/i.test(url.hostname)||/\.\./.test(raw))throw Error('Invalid provider')
 return {base:url.href.replace(/\/$/,''),model}
}
export const SUGGESTIONS=[
 'Do Bank A and Fund C conflict with day 45?',
 'How does Array keep private schedules hidden?',
 'What is Mozilla Otari and how does BYOK work?'
]
export const scope="I can help with Array's public cases (DD-001 Log4Shell, DD-002 Library update, Custom cases), policy comparisons, the 8-step workflow, privacy/crypto architecture, and Open Agentic Web setup (including Otari, OpenRouter, and Gemini Nano)."
export const blocked='Please remove secrets, emails, invite links, or payment numbers before sending. This public assistant never needs private credentials.'
// Uses the 3-tier defense-in-depth guard (no brittle English-word regex blocks).
export function topic(text){
 const check=inspectInput(text)
 if(!check.allowed)throw Error(check.reason)
 return check.text
}
export function intent(q){
 if(/\b(?:steps?|workflow|walkthrough|walk me through|how (?:do i|can i|to) (?:run|perform|start|use|test))\b/i.test(q))return 'steps'
 if(/dd[ -]?002|library update|custom|fictional case/i.test(q))return 'cases'
 if(/\b(?:otari|openrouter|byok|nano|gemini|provider|api key|manifest|well-known|oawc|neuro san)\b/i.test(q))return 'runtime'
 if(/architect|privacy|security|zk|bfv|encrypt|anoncreds|mpc|zero[- ]knowledge/i.test(q))return 'architecture'
 if(/compar|conflict|meet|agree|fund c|bank a|polic|vendor|everyone|day ?60|day ?45/i.test(q))return 'compare'
 return 'general'
}
export function plain(answer){
 return String(answer||'').replace(/\bwebsite_[\w-]+(?:\(\))?/gi,'public check').replace(/\b(?:get_public_case|get_array_guide|get_public_policy|compare_schedule|get_runtime_facts)\b/gi,'public check').replace(/\*\*/g,'').replace(/^\s*[*#]+\s+/gm,'').trim()
}
