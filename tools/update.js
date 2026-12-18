// 외부 통신 없이 구버전 접속, 업데이트, 매칭 차단, 경기 종료 후 알림 검사.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch();
 try{
 const page=await browser.newPage({viewport:{width:1366,height:768}});
 page.setDefaultTimeout(12000);
 const errs=[];page.on('pageerror',e=>{errs.push(e.message);console.error(e.message)});
 const latest=JSON.parse(fs.readFileSync(path.join(__dirname,'../latest.json')));
 let old=true, manifest=latest;
 const previous=latest.notes[1].v;
 const next='999.0';
 await page.route('**/*',r=>{
 const url=new URL(r.request().url());
 if(url.hostname!=='localhost')return r.abort();
 if(url.pathname.endsWith('/latest.json'))return r.fulfill({json:manifest});
 if(url.pathname.endsWith('/index.html')){
 if(url.searchParams.has('update'))old=false;
 let body=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 return r.fulfill({contentType:'text/html',body:old?body.replaceAll('?v='+latest.build,'?v='+(latest.build-1)):body});
 }
 if(url.pathname.endsWith('/patchnotes.js')&&old)return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(__dirname,'../js/patchnotes.js'),'utf8').replace("APP_VERSION = '"+latest.version+"'","APP_VERSION = '"+previous+"'")});
 return r.fulfill({path:path.join(__dirname,'..',url.pathname)});
 });
 await page.addInitScript(()=>{localStorage.setItem('tankrounds.christmas2026.seen','1');window.requestAnimationFrame=()=>0;const original=setInterval;window.setInterval=(fn,ms,...a)=>{if(ms===60000&&fn.toString().includes('check()'))window.minute=fn;return original(fn,ms,...a)}});
 await page.goto('http://localhost/index.html?room=abcd');
 const popup=page.locator('#update-dialog');
 await popup.waitFor({state:'visible'});await page.evaluate(()=>draw());

 await page.setViewportSize({width:844,height:390});assert.ok((await page.locator('#update-now').boundingBox()).y < 390);
 assert.equal(await page.evaluate(async()=>{let connects=0;Net.ensureBroker=()=>connects++;await Net.createRoom();await Net.joinRoom('ABCD');return connects}),0);
 await page.keyboard.press('Escape');assert.equal(await popup.isVisible(),true);
 console.log('blocked old host/join OK');
 await page.setViewportSize({width:1366,height:768});
 await page.locator('#update-now').click();
 await page.locator('#update-toast').waitFor({state:'visible'});
 await page.evaluate(()=>draw());

 assert.equal(await page.evaluate(()=>APP_VERSION),latest.version);assert.ok(page.url().includes('room=abcd'));
 assert.equal(await popup.isVisible(),false);
 console.log('reload + verified OK');
 await page.evaluate(()=>{window.packets=[];Net.send=m=>packets.push(m);Net.onData({type:'_hello',sender:'old',build:GameUpdate.build-1,version:'0.0'})});
 assert.deepEqual(await page.evaluate(()=>[packets.at(-1).type,Net.active,Object.keys(Net.peers).length]),['_versionMismatch',false,0]);
 await page.evaluate(()=>GameUpdate.check()); // 버전 불일치로 시작된 재확인을 마친 뒤 새 배포를 모의한다.
 console.log('mismatch OK');
 await page.evaluate(()=>{startMatch('1v1');setState('aiming');startRound();G.banner=null;draw()});
 manifest={...latest,version:next,build:latest.build+1,notes:[{v:next,title:'test',items:['test']},...latest.notes]};
 await page.evaluate(async()=>{minute();await GameUpdate.check()});
 assert.equal(await page.evaluate(()=>GameUpdate.blocked),true);
 assert.equal(await popup.isVisible(),false);
 await page.evaluate(()=>setState('roundEnd'));assert.equal(await popup.isVisible(),false);
 await page.evaluate(()=>setState('matchOver'));await popup.waitFor({state:'visible'});
 assert.equal(await page.locator('#update-to').textContent(),'v'+next);
 console.log('poll + defer to matchOver OK');
 assert.deepEqual(errs,[]);
 }finally{await browser.close()}
})()
