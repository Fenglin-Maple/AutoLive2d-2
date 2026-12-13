// Optional positive inference test. Uses local copies of two public MediaPipe test fixtures.
import { readFile, writeFile } from 'node:fs/promises'
const samples = await Promise.all(
  ['portrait', 'victory'].map(async (name) => {
    const source = await readFile(new URL('../tmp/' + name + '.jpg', import.meta.url))
    return 'data:image/jpeg;base64,' + source.toString('base64')
  }),
)
const page = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>MediaPipe · 运行测试</title>
<h2>本地样本推理</h2><main></main>
<script type="module">
import {mapFace,mapHand} from './tracking.js'
const input=${JSON.stringify(samples)}
const out=text=>{let p=document.createElement('p');p.textContent=text;document.querySelector('main').append(p)}
const w=new Worker('/vision-worker.js')
let count=0,face=false,hand=false
w.onmessage=async({data})=>{
 if(data.type==='error'){out(data.message);return}
 if(data.info&&!face){
  const b=data.info.b
  const src=mapFace(data.info,{yaw:0,pitch:0,roll:0})
  face=Object.keys(b).length===52&&Object.values(src).every(Number.isFinite)
  out('面部系数 '+Object.keys(b).length+' 项，头部参数有效 '+face)
 }
 if(data.hand&&!hand){
  const h=mapHand(data.hand,true)
  hand=data.hand.length===21&&h.hand===2
  out('手部关键点 '+data.hand.length+' 个，手势 '+h.hand)
 }
 if(count===6){
  out(face&&hand?'PASS':'FAIL');w.terminate();return
 }
 const img=new Image()
 img.src=input[count<3?0:1]
 await img.decode()
 const image=await createImageBitmap(img)
 w.postMessage({image,t:100*++count,withHand:true},[image])
}
w.onerror=e=>out(e.message)
w.postMessage({type:'init'})
</script></html>`
await writeFile(new URL('../public/fixture-check.html', import.meta.url), page)
