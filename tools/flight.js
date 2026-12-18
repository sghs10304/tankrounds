// 두 브라우저에서 패킷 지연을 섞어 포탄 위치 정지와 최종 상태 불일치를 검사한다.
const {open}=require('./_common');
const assert=require('node:assert/strict');
(async()=>{
const {page:host,browser,errs}=await open({seed:true});
const {page:guest,browser:b2,errs:e2}=await open({seed:true});
try {
for(const [page,id] of [[host,0],[guest,1]])await page.evaluate(id=>{
 Profile.coresOn=false;Profile.core='none';Profile.nick=id?'P2':'P1';
 Profile.upg=Object.fromEntries(Object.keys(UPGRADES).map(k=>[k,id?5:1]));
 Object.assign(Net,{isHost:!id,joining:!!id,myId:id,clientId:id?'guest':'host',mode:'1v1'});
 window.out=[];Net.send=msg=>out.push(JSON.parse(JSON.stringify({...msg,sender:Net.clientId})));
},id);
async function deliver(from,to){
 const queue=await from.evaluate(()=>out.splice(0));
 await to.evaluate(q=>q.forEach(msg=>Net.onData(msg)),queue);return queue
}
await guest.evaluate(()=>Net.send({type:'_hello',build:GameUpdate.build,version:APP_VERSION,profile:publicProfile()}));
await deliver(guest,host);await deliver(host,guest);await deliver(guest,host);
await host.evaluate(()=>{startOpeningDraft();G.cardQueue=[1];openCards()});await deliver(host,guest);
const draft=await guest.evaluate(()=>players[1].rerolls);
await guest.evaluate(()=>{G.stateT=2;rerollCard(0);rerollCard(0)});await deliver(guest,host);
assert.equal(draft,3);
const read=page=>page.evaluate(()=>[players[1].rerolls,G.choices]);
assert.deepEqual(await read(host),await read(guest));
assert.equal((await read(guest))[0],1);
await host.evaluate(()=>startRound());const packets=await deliver(host,guest);
const report=page=>page.evaluate(()=>players.map(p=>[p.roundMaxHp,p.stats.maxFuel,p.stats.moveMul||1,p.stats.guideTime,p.stats.repair,p.rerolls]));

assert.deepEqual(await report(host),await report(guest));


const state=page=>page.evaluate(()=>[G.state,G.turn,BattleSync.step, BattleSync.terrainHash(),players.map(p=>[p.x,p.y,p.hp,p.alive])]);

const events=await host.evaluate(()=>{
 const p=players[G.turn];p.charge=53;p.angle=45;fire(p);let list=[];
 for(let t=0;t<400&&G.state==='resolving';t++){G.time+=1/60;update(1/60);for(const m of out.splice(0))list.push({m,t})}
 return list
});
console.log('messages',events.length,Buffer.byteLength(JSON.stringify(events.map(e=>e.m))));
const motion=await guest.evaluate(events=>{
 let delays=[6,6,17,6,9,7,20,6],last=0,prev=null,frozen=0,moving=0,first=-1;
 events.forEach((e,i)=>e.at=last=Math.max(last,e.t+delays[i%delays.length]));
 for(let t=0;t<=last;t++){
 while(events.length&&events[0].at===t)Net.onData(events.shift().m);
 G.time+=1/60;update(1/60);
 const x=G.shells[0]?.x;
 if(x!=null){if(first<0)first=t;if(prev!=null){if(prev===x)frozen++;else moving++}}
 prev=x;
 if(t%5===0)draw()
 }
 return {frozen,moving,first,state:G.state}
},events);
console.log(motion);
assert.equal(motion.frozen,0);
assert.ok(motion.moving>30);
assert.deepEqual(await state(host),await state(guest));
assert.deepEqual([...errs,...e2],[]);

}finally{await browser.close();await b2.close()}
})()
