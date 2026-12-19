'use strict';

// 클랜 공개 코드와 계정 비밀값은 별개다. 비밀값은 기존 RPC 경로로만 전송한다.
Clan = (() => {
  const dialog = el('clan'), body = el('clan-body'), nav = el('clan-nav'), status = el('clan-status');
  const ranks = ['클랜원','장로','부클랜장','클랜장'];
  const modes = {open:'자유 가입',ask:'승인제',invite:'초대 전용'};
  const colors = ['#ef455e','#ff9438','#ffd449','#33d79e','#19bcdf','#4564f5','#994cfa','#eb50c3'];
  const rims = ['#ffce63','#cee9ff','#75ffed','#ff8cab'];
  const outlines = ['M10 15L50 4L90 15V49Q90 78 50 97Q10 78 10 49Z','M50 3L94 31L83 78L50 97L17 78L6 31Z','M8 6L50 19L92 6V93L50 79L8 93Z','M50 3L96 50L50 97L4 50Z'];
  const icons = ['M20 37L36 48L50 26L64 48L80 37L72 65H28ZM29 69H71V74H29Z','M53 17L25 55H45L39 82L76 40H54L65 17Z','M50 19L59 39L81 42L65 57L69 79L50 68L31 79L35 57L19 42L41 39Z','M18 33L47 43L50 60L53 43L82 33L74 50L59 54L69 55L50 74L31 55L41 54L26 50Z','M22 55H78L73 68H27ZM31 51L38 36H58L63 41H80V47H59V51Z','M48 19L61 39L69 29Q91 67 50 80Q17 72 29 39L38 49Z','M23 44L34 29H66L77 44V59L64 62V72H36V62L23 59ZM32 43V55H44V47ZM68 43L56 47V55H68Z','M15 41L50 23L85 41L50 78ZM31 43L50 64L69 43L50 34Z'];
  const patterns = ['','M0 0H50V100H0Z','M0 60L60 0H100L0 100Z','M0 18L50 49L100 18V44L50 75L0 44Z','M0 0H50V50H100V100H50V50H0Z','M0 38H100V62H0ZM40 0H60V100H40Z'];
  let account='', uid=0, state=null, page='find', query='', reports=[], busy=false, queue=Promise.resolve();
  const chip={x:22,y:187,w:330,h:58};
  const valid = b => /^[0-3][0-7][0-7][0-5][0-3]$/.test(b);
  const btn = (text,action,cls='') => {
    const b=make('button',cls,text); b.type='button'; b.onclick=action; return b;
  };
  const box = (cls,...children) => make('div',cls,null,...children);
  const note = text => make('p','cl-note',text);
  const title = text => make('h3','',text);
  const row = (...children) => box('cl-row',...children);
  const field = (hint,max,value='') => {
    const input=make('input');input.placeholder=hint;input.maxLength=max;input.value=value;
    input.setAttribute('aria-label',hint);return input;
  };
  function badge(code,lv=1) {
    const [shape,tint,icon,pattern,rim]=(valid(code)?code:'05030').split('').map(Number);
    const id='crest'+(++uid), d=outlines[shape];
    const iconBox=box('cl-badge'+(lv>=10?' cl-shine':'')+(lv>=20?' cl-legend':''));
    // 템플릿에는 검증한 숫자 인덱스와 고정 도형만 사용한다.
    iconBox.innerHTML=`<svg viewBox="0 0 100 104" aria-hidden="true"><defs>
      <clipPath id="${id}"><path d="${d}"/></clipPath>
      <linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".19"/><stop offset="1" stop-opacity=".55"/></linearGradient></defs>
      <path d="${d}" fill="#091428" stroke="#050a15" stroke-width="6" transform="translate(0 3)"/>
      <g clip-path="url(#${id})"><path fill="${colors[tint]}" d="${d}"/>
      <path fill="#091335" opacity=".46" d="${patterns[pattern]}"/>
      <path fill="url(#${id}g)" d="${d}"/><path fill="#fff" opacity=".12" d="M0 0H100L0 60Z"/></g>
      <path d="${d}" stroke="${rims[rim]}" stroke-width="4" fill="none"/>
      <path d="${d}" transform="translate(5 5)scale(.9)" stroke="#fff" opacity=".4" fill="none"/>
      <path d="${icons[icon]}" fill-rule="evenodd" fill="#fffce5" stroke="#131837" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
    return iconBox;
  }
  const errors={denied:'권한이 없거나 이미 처리됐어요.',missing:'클랜이나 초대 코드를 확인해 주세요.',membership:'이미 소속이 있거나 탈퇴 후 12시간이 지나지 않았어요.',full:'정원이 찼어요.',private:'초대가 필요한 클랜이에요.',cost:'레벨 30과 2,500달러가 필요해요. 잔액을 다시 확인해 주세요.',invalid:'문구나 길이를 확인해 주세요. 욕설과 운영진 사칭은 금지예요.',rate:'채팅은 3초에 한 번 보낼 수 있어요.',goal:'이번 주 목표 달성과 개인 기여가 필요해요.'};
  function errorText(e) {
    if (/duplicate key/.test(e.message)) return '이미 사용 중이거나 처리된 항목이에요.';
    if (/check constraint/.test(e.message)) return errors.invalid;
    if (/could not find the function|PGRST202/i.test(e.message)) return '클랜 서버 준비 중 · 엠블럼 디자인은 지금 보관할 수 있어요.';
    return errors[e.message]||'클랜 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.';
  }
  function request(act,arg={}) {
    const profile=Profile;
    if(account!==profile.psecret){state=null;reports=[];account=profile.psecret;}
    const run=async()=>{
      if (profile!==Profile || !storageOk) throw Error('storage');
      if (act==='create') Object.assign(arg,{level:myLevel(),money:Profile.money,rev:Profile.clanRev});
      const data=await rpc('clan_v1',{p_secret:profile.psecret,p_nick:profile.nick||'포수',act,arg});
      if (profile!==Profile || account!==profile.psecret) throw Error('changed');
      if (data.reports) reports=data.reports;
      if (data.code) {
        const revised=data.rev>profile.clanRev;
        state=data;
        // 누적 거래액의 차이만 저장해 응답 유실 후 재조회해도 두 번 차감하지 않는다.
        if (revised) {
          profile.money=Math.max(0,profile.money+data.credits-profile.clanCredits);
          profile.clanRev=data.rev;profile.clanCredits=data.credits;
        }
        const member=!!data.guild;
        const changed=profile.inClan!==member;
        profile.inClan=member;
        if (changed||revised) saveProfile();
      }
      return data;
    };
    const job=queue.then(run);
    queue=job.catch(()=>{});
    return job;
  }
  async function send(act,arg={},go='',message='완료했어요.') {
    if (busy) return;
    busy=true;status.textContent='처리 중…';
    try {
      await request(act,arg);
      if (go) page=go;
      if (['remove','rename','resolve'].includes(act)) {await request('view');await request('reports');}
      if (!state?.guild && !['find','create','admin'].includes(page)) page='find';
      if (state?.guild && ['find','create'].includes(page)) page='home';
      render();status.textContent=message;
    } catch(e){status.textContent=errorText(e);}
    finally {busy=false;}
  }
  function go(id) {
    if (busy) return;
    if(id==='find'||id==='members'||id==='missions'||id==='home')return send('view',{},id,'');
    page=id;status.textContent='';
    if(id==='admin') return send('reports',{},id,'');
    render();
  }
  function editor(g) {
    const editing=!!g, saved=localStorage.getItem('tr.crest');
    const parts=(g?.badge||(valid(saved)?saved:'05030')).split('');
    const hero=box('cl-hero'), options=box('cl-options');
    const name=field('클랜 이름 2~12자',12,g?.name), tag=field('태그 2~5자',5,g?.tag), bio=field('클랜 소개 80자 이내',80,g?.bio);
    const mode=make('select');mode.setAttribute('aria-label','가입 방식');
    for (const [id,label] of Object.entries(modes)) mode.add(new Option(label,id));
    mode.value=g?.mode||'open';
    // 입력 중 안내용. 실제 등록 시 서버에서 한 번 더 검사한다.
    const warning=note('욕설과 운영진 사칭은 사용할 수 없어요.');
    function unsuitable(text) {
      const simple=text.normalize('NFKC').toLowerCase().replace(/[^가-힣a-zᄀ-ᇿ]/g,'');
      return /시발|씨발|시팔|병신|개새끼|지랄|좆|섹스|야동|운영자|운영진|관리자|공식|admin|official|fuck|shit|bitch|sex/.test(simple)
        || ['ㅅㅂ','ㅆㅂ','ㅂㅅ'].some(t=>simple.includes(t.normalize('NFKC')));
    }
    function preview(){
      const blocked=[name,tag,bio].find(input=>unsuitable(input.value));
      warning.hidden=!blocked;
      warning.style.color='#ffb5ab';
      warning.textContent=blocked?'이름, 태그 또는 소개에 사용할 수 없는 표현이 있어요.':'';
      submit.disabled=!!blocked||!state||(!editing&&(myLevel()<30||Profile.money<2500));
      const code=parts.join('');
      if (hero.dataset.badge!==code) {
        hero.dataset.badge=code;
        hero.replaceChildren(make('small','','CLAN  /  EMBLEM'),badge(code,g?.lv),title(''));
      }
      hero.lastElementChild.textContent='['+(tag.value.toUpperCase()||'TAG')+'] '+(name.value||'나의 클랜');
    }
    bio.oninput=tag.oninput=name.oninput=preview;
    function redraw() {
      preview();options.replaceChildren();
      const groups=[['방패',['방패','육각','깃발','마름모']],['색상',colors],['문양',['왕관','번개','별','날개','탱크','불꽃','해골','보석']],['패턴',['단색','반쪽','사선','갈매기','체크','십자']],['테두리',rims]];
      groups.forEach(([label,items],i)=>{
        const line=box('cl-choices',make('b','',label));
        items.forEach((text,j)=>{
          const sample=parts.slice();sample[i]=String(j);
          const b=btn('',()=>{parts[i]=String(j);redraw();},+parts[i]===j?'selected':'');
          b.title=text;b.setAttribute('aria-label',label+' '+text);b.setAttribute('aria-pressed',+parts[i]===j);
          if(text.startsWith('#')) b.style.background=text;
          else b.append(badge(sample.join('')));
          line.append(b);
        });
        options.append(line);
      });
    }
    const submit=btn(editing?'변경 저장':'창설 · $2,500',()=>{
      const arg={name:name.value.trim(),tag:tag.value.trim().toUpperCase(),bio:bio.value.trim(),mode:mode.value,badge:parts.join('')};
      if (!/^[가-힣a-zA-Z0-9 ]{2,12}$/.test(arg.name)||!/^[A-Z0-9]{2,5}$/.test(arg.tag)) return status.textContent='이름은 한글·영문·숫자 2~12자, 태그는 영문·숫자 2~5자예요.';
      if(!editing&&!confirm('['+arg.tag+'] '+arg.name+' 클랜을 2,500달러로 창설할까요?'))return;
      send(editing?'edit':'create',arg,'home');
    },'gold');
    redraw();
    const controls=box('cl-stack',options);
    if(!editing)controls.append(row(name,tag));
    controls.append(row(bio,mode),warning,note(editing?'기존 이름과 태그는 유지돼요.':'창설 조건  Lv.30 · $2,500　|　현재 Lv.'+myLevel()+' · $'+Profile.money+'　|　정원 20명'),
      box('cl-row cl-save',btn('엠블럼 보관',()=>{localStorage.setItem('tr.crest',parts.join(''));status.textContent='이 기기에 디자인을 보관했어요.'}),submit));
    body.append(box('cl-grid',hero,controls));
  }
  function report(g,chat) {
    const text=prompt('신고 사유를 적어 주세요. 개인정보는 적지 마세요.');
    if(text)send('report',{id:g.id,chat,text},'','신고를 접수했어요.');
  }
  function find() {
    body.append(box('cl-welcome',badge('05030'),box('cl-flex',title('함께할 클랜 찾기'),note('클랜원과 공동 미션을 완료하고 엠블럼을 성장시켜 보세요.'))));
    const search=field('이름 또는 태그로 검색',20,query);
    const submit=()=>{query=search.value.trim();send('search',{q:query},'find','')};
    search.onkeydown=e=>{if(e.key==='Enter')submit()};
    body.append(row(search,btn('검색',submit),btn('클랜 만들기',()=>go('create'),'gold')));
    if(!state) return body.append(note('서버 연결 전에도 엠블럼을 미리 만들고 보관할 수 있어요.'),btn('다시 연결',()=>send('view',{},'find','')));
    if(state.cooldown && Date.parse(state.cooldown)>Date.now()) body.append(note('다시 가입 가능 · '+new Date(state.cooldown).toLocaleString('ko-KR')));
    if(!state.list.length)body.append(note('표시할 클랜이 없어요. 첫 클랜을 만들어 보세요.'));
    for(const g of state.list){
      const pending=g.invite===false;
      const join=btn(g.invite?'초대 수락':pending?'신청 취소':g.mode==='ask'?'가입 신청':'가입',()=>send(pending?'cancel':'join',{id:g.id}),'gold');
      join.disabled=g.mode==='invite'&&g.invite==null;
      body.append(row(badge(g.badge,g.lv),box('cl-flex',title('['+g.tag+'] '+g.name),note('Lv.'+g.lv+' · '+modes[g.mode]+' · '+g.size+'/'+g.capacity+'  '+g.bio)),join,btn('신고',()=>report(g))));
    }
  }
  function home(g) {
    const hero=box('cl-hero',make('small','','LV. '+g.lv+'   /   '+state.members.length+' OF '+g.capacity),badge(g.badge,g.lv),title('['+g.tag+'] '+g.name),note(g.bio||modes[g.mode]));
    const bar=make('progress');bar.max=1000;bar.value=g.lv===20?1000:g.xp%1000;
    const right=box('cl-stack',title('클랜 공지'),note(g.notice||'등록된 공지가 없어요.'),title('클랜 경험치 · '+g.xp+' XP'),bar,note('Lv.3 정원 25명  ·  Lv.5 깃발  ·  Lv.7 정원 30명  ·  Lv.10 빛나는 문장  ·  Lv.15 궤적  ·  Lv.20 전설 테두리'));
    if(state.rank>=2){
      const text=field('공지 140자 이내',140,g.notice);
      right.append(row(text,btn('공지 저장',()=>send('notice',{text:text.value}))));
    }
    right.append(row(btn('출석 +20 XP',()=>send('earn',{kind:'daily'},'home','하루 한 번 출석이 반영돼요.')),btn('클랜 신고',()=>report(g))));
    if(state.rank===3)right.append(row(btn('엠블럼과 설정',()=>go('edit')),btn('해산',()=>{if(prompt('해산하면 복구할 수 없어요. 클랜 이름을 입력하세요.')===g.name)send('disband',{},'find')},'danger')));
    else right.append(btn('클랜 탈퇴',()=>{if(confirm('탈퇴 후 12시간 동안 가입할 수 없어요. 탈퇴할까요?'))send('leave',{},'find')},'danger'));
    body.append(box('cl-grid',hero,right));
  }
  function members(g){
    const code=field('상대의 클랜 초대 코드',10);
    body.append(row(code,btn('초대',()=>send('invite',{code:code.value.trim().toUpperCase()}),'gold')),note('클랜 화면 상단의 개인 코드를 사용하세요. · 최근 2분 내 접속 시 초록색 표시'));
    for(const r of state.requests){
      const line=row(make('b','cl-flex',r.nick+(r.invite?' · 초대 중':' · 가입 요청')));
      if(!r.invite)line.append(btn('승인',()=>send('approve',{code:r.code})));
      line.append(btn(r.invite?'취소':'거절',()=>send('reject',{code:r.code})));body.append(line);
    }
    for(const m of state.members){
      const line=row(make('b',Date.now()-Date.parse(m.seen)<120000?'online':'','●'),make('b','cl-flex',m.nick+(m.code===state.code?' (나)':'')),note(ranks[m.rank]+' · '+m.score+' XP'));
      if(state.rank>=2&&state.rank>m.rank){
        const select=make('select');select.setAttribute('aria-label','직급 변경');
        ranks.slice(0,state.rank).forEach((label,i)=>select.add(new Option(label,i)));
        select.value=m.rank;select.onchange=()=>send('rank',{code:m.code,rank:+select.value});
        line.append(select,btn('추방',()=>{if(confirm(m.nick+'님을 추방할까요?'))send('kick',{code:m.code})},'danger'));
        if(state.rank===3)line.append(btn('위임',()=>{if(confirm(m.nick+'님에게 클랜장을 넘길까요?'))send('transfer',{code:m.code})}));
      }
      body.append(line);
    }
  }
  function chatLog(g,log) {
    const blocked=muted();
    log.replaceChildren();
    for(const m of state.chat){
      if(blocked.includes(m.code))continue;
      const line=row(box('cl-flex',make('b','',m.nick+' · '+new Date(m.sent).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})),make('p','',m.body)));
      if(m.code!==state.code)line.append(btn('차단',()=>{localStorage.setItem('tr.muted',JSON.stringify([...blocked,m.code]));chatLog(g,log)}),btn('신고',()=>report(g,m.id)));
      log.append(line);
    }
    if(!log.children.length)log.append(note('첫 메시지를 남겨 보세요.'));
  }
  function muted(){try{const a=JSON.parse(localStorage.getItem('tr.muted'));return Array.isArray(a)?a:[]}catch{return []}}
  function chat(g) {
    const text=field('개인정보 없이 대화하세요.',150), log=box('cl-stack');
    const submit=()=>{if(text.value.trim()) send('chat',{text:text.value},'chat','')};
    text.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)submit()};
    body.append(row(text,btn('전송',submit,'gold'),btn('차단 해제',()=>{if(confirm('이 기기의 모든 채팅 차단을 해제할까요?')){localStorage.removeItem('tr.muted');chatLog(g,log)}})),log);
    chatLog(g,log);
  }
  function missions(){
    body.append(title('이번 주 공동 미션 · '+state.week+' XP'),note('월요일 0시 초기화 · 한국 시간 기준 · 이번 주에 기여한 멤버만 수령 가능'));
    for(const goal of [1000,3000]){
      const bar=make('progress');bar.max=goal;bar.value=state.week;
      const done=state.claimed.includes(goal);
      const claim=btn(done?'수령 완료':'받기',()=>send('claim',{goal}),'gold');
      claim.disabled=done||state.week<goal;
      body.append(row(make('b','',goal+' XP'),bar,note(goal===1000?'$500':'$1,000'),claim));
    }
    body.append(title('기여 방법'),note('출석 +20 · 온라인 완주 +15, 승리 시 +10 (하루 10판) · 일일 미션 +30 (3회) · 원정 보스 +40 (3회)'));
    for(const m of [...state.members].sort((a,b)=>b.score-a.score))body.append(row(make('b','cl-flex',m.nick),note(m.score+' XP')));
  }
  function moderation(){
    body.append(title('신고 검토'));
    for(const r of reports)body.append(row(box('cl-flex',note(r.reason),make('p','',r.evidence)),
      btn('이름 변경',()=>{const name=prompt('새 이름'),tag=prompt('새 태그');if(name&&tag)send('rename',{id:r.gid,name,tag})}),
      btn('해산',()=>{if(confirm('이 클랜을 강제로 해산할까요?'))send('remove',{id:r.gid})},'danger'),
      btn('처리 완료',()=>send('resolve',{id:r.id}))));
  }
  function render(){
    const g=state?.guild;
    if(!g&&page!=='admin'&&page!=='create')page='find';
    const tabs=g?{home:'클랜 홈',members:'멤버',chat:'채팅',missions:'공동 미션'}:{find:'클랜 찾기',create:'클랜 창설'};
    if(adminOn())tabs.admin='신고 검토';
    nav.replaceChildren(...Object.entries(tabs).map(([id,label])=>btn(label,()=>go(id),page===id||(page==='edit'&&id==='home')?'selected':'')));
    el('clan-id').textContent=state?'내 코드  '+state.code:'';
    body.replaceChildren();body.scrollTop=0;
    if(page==='admin')moderation();
    else if(page==='create'||page==='edit')editor(g);
    else if(page==='find')find();
    else if(page==='members')members(g);
    else if(page==='missions')missions();
    else if(page==='chat')chat(g);
    else home(g);
  }
  function open(){
    Sfx.cardPick();
    if(account!==Profile.psecret){state=null;reports=[];}
    releaseTouch();dialog.showModal();page=state?.guild?'home':'find';render();
    send('view',{},'','');
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  el('clan-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>canvas.focus());
  function earn(kind) {if(Profile.inClan)request('earn',{kind}).catch(()=>{});}
  async function refresh(){
    if(busy||document.hidden||!Profile.inClan||G.state!=='title')return;
    try {
      const old=state?.guild?.id;
      await request('view');
      if(dialog.open&&!busy){
        if(old!==state.guild?.id)render();
        else if(page==='chat')chatLog(state.guild,body.lastElementChild);
      }
    }catch{}
  }
  setInterval(()=>{if(dialog.open&&page==='chat')refresh()},6000);
  setInterval(refresh,60000);
  refresh();
  return {open,chip,earn,info:()=>account===Profile.psecret&&state?.guild?{tag:state.guild.tag,lv:state.guild.lv,badge:state.guild.badge}:null};
})();
