// 로컬 전용. 별도 테스트 환경에서 @electric-sql/pglite와 Playwright로 실행한다.
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const { open, OUT } = require('./_common');
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const db = new PGlite();
  const {browser, page, errs} = await open({seed:true});
  try {
    await db.exec("create role anon;create role authenticated;create function public.is_admin() returns boolean language sql as 'select false';");
    await db.exec(fs.readFileSync(path.join(__dirname,'../db/clans.sql'),'utf8'));
    const call = async (secret,nick,act,arg={}) => (await db.query('select public.clan_v1($1,$2,$3,$4) as response',[secret,nick,act,JSON.stringify(arg)])).rows[0].response;
    const user = (n,act,arg) => call(n.toString(16).padStart(48,'0'),'대원'+n,act,arg);
    const data={level:30,money:2500,rev:0,name:'은하 기사단',tag:'STAR',bio:'반가워요',badge:'04322',mode:'ask'};
    for(const invalid of [{name:'시1발'},{name:'씨 발'},{name:'운영자'},{tag:'FUCK'},{bio:'ㅅㅂ'},{level:29},{money:2499},{name:'한'}])
      await assert.rejects(user(1,'create',{...data,...invalid}));
    const clan=await user(1,'create',data), id=clan.guild.id;
    assert.equal(clan.credits,-2500);assert.equal(clan.guild.capacity,20);
    await assert.rejects(user(1,'create',data));
    await assert.rejects(user(2,'create',{...data,tag:'SAME',name:'은하기사단'}));
    const applicant=await user(2,'join',{id}),code=applicant.code;
    assert.equal(applicant.list[0].invite,false);
    await user(1,'approve',{code});
    for(const act of ['notice','edit','kick','disband','reports','rank','remove','rename','transfer'])
      await assert.rejects(user(2,act,{id,code:clan.code,rank:3}));
    await user(1,'rank',{code,rank:2});await user(2,'notice',{text:'공지'});
    await user(1,'edit',{...data,mode:'invite'});
    const guest=await user(3,'view');
    await assert.rejects(user(3,'join',{id}));
    await user(2,'invite',{code:guest.code});await user(3,'join',{id});
    await assert.rejects(user(3,'chat',{text:'ㅅㅂ'}));
    const post=await user(2,'chat',{text:'연습 경기 하자'});
    await assert.rejects(user(2,'chat',{text:'도배'}));
    await user(3,'report',{id,chat:post.chat[0].id,text:'테스트'});
    await user(2,'kick',{code:guest.code});await assert.rejects(user(3,'chat',{text:'외부'}));
    await user(1,'edit',{...data,mode:'open'});await assert.rejects(user(3,'join',{id}));
    for(let i=4;i<22;i++)await user(i,'join',{id});
    await assert.rejects(user(22,'join',{id}));
    for(let i=1;i<=2;i++)for(const [kind,count] of Object.entries({daily:2,mission:4,boss:4,win:11}))
      for(let j=0;j<count;j++)await user(i,'earn',{kind});
    assert.equal((await user(1,'view')).week,960);
    await user(4,'earn',{kind:'boss'});
    assert.equal((await user(1,'claim',{goal:1000})).credits,-2000);
    await assert.rejects(user(1,'claim',{goal:1000}));await assert.rejects(user(5,'claim',{goal:1000}));
    await user(1,'transfer',{code});await user(1,'leave');await user(2,'disband');
    console.log('클랜 DB 검사 통과');
    page.setDefaultTimeout(6000);
    page.on('dialog',d=>d.accept());
    await page.exposeFunction('testClanRPC',async args=>{
      try{return await call(args.p_secret,args.p_nick,args.act,args.arg)}catch(e){return {err:e.message}}
    });
    await page.evaluate(()=>{
      winterIntroPending=false;Profile.nick='은빛포수';Profile.money=5000;Profile.xp=xpForLevel(30);G.stateT=3;draw();
      const original=rpc;
      rpc=async(n,a,t)=>{
        if(n!=='clan_v1')return original(n,a,t);
        const d=await testClanRPC(a);if(d.err)throw Error(d.err);return d;
      };
    });
    const shot=n=>page.screenshot({path:path.join(OUT,'Clan-'+n+'.png')});
    const click=name=>page.getByRole('button',{name,exact:true}).first().click();
    await shot('title');await page.mouse.click(130,211);
    await page.waitForFunction(()=>document.querySelector('#clan-id').textContent.length>1,null,{polling:80});
    await click('클랜 창설');
    for(const [i,value] of ['새벽 기사단','DAWN','매주 함께 도전하는 포수들'].entries())
      await page.locator('#clan input').nth(i).fill(value);
    await page.locator('#clan input').nth(0).fill('운영자');
    assert.equal(await page.getByText('창설 · $2,500',{exact:true}).isDisabled(),true);
    await page.locator('#clan input').nth(0).fill('새벽 기사단');
    await click('문양 날개');await click('색상 #994cfa');await click('패턴 갈매기');
    await page.setViewportSize({width:1366,height:768});await shot('editor');
    await page.setViewportSize({width:844,height:390});await shot('phone');
    await page.setViewportSize({width:1366,height:768});await click('창설 · $2,500');
    await page.getByText('클랜 공지',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>Profile.money),2500);
    const gid=await page.evaluate(async()=> (await rpc('clan_v1',{p_secret:Profile.psecret,p_nick:Profile.nick,act:'view',arg:{}})).guild.id);
    for(const [i,nick] of ['달빛포수','기갑대장','청룡'].entries()){
      const secret=(''+(i+1)).repeat(48);
      await call(secret,nick,'join',{id:gid});await call(secret,nick,'earn',{kind:'win'});
      await call(secret,nick,'chat',{text:['오늘 같이 2대2 하자!','방 만들게','나도 참가할래'][i]});
    }
    await click('출석 +20 XP');await page.getByText('클랜 경험치 · 95 XP').waitFor();await shot('home');
    await click('멤버');await page.getByText('청룡',{exact:true}).waitFor();await shot('members');
    await click('채팅');await shot('chat');
    await click('공동 미션');await page.getByText('기여 방법').waitFor();await shot('missions');
    assert.equal(await page.evaluate(()=>Profile.money),2500);
    assert.deepEqual(errs,[]);console.log('클랜 UI 검사 통과');
  } finally {await browser.close();await db.close();}
})().catch(e=>{console.error(e.message,e.where,e.stack?.slice(0,450));process.exitCode=1});
