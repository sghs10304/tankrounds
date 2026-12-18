-- Tank Rounds: 신규 클랜 전용 스키마. 기존 계정 테이블에 직접 접근하지 않는다.
begin;
create schema tr_clan;
revoke all on schema tr_clan from public, anon, authenticated;
create function tr_clan.fold(t text) returns text language sql immutable strict as $$
 select translate(regexp_replace(lower(normalize(t,NFKC)), '[^가-힣a-z0-9ᄀ-ᇿ]', '', 'g'),'01345','oieas')
$$;
create function tr_clan.bad(t text) returns boolean language sql immutable strict as $$
 select tr_clan.fold(t) ~ '(시[이]*[발팔벌빨]|씨[이]*[발팔벌빨]|ㅅㅂ|ㅆㅂ|병[신씬]|ㅂㅅ|개[새세][끼키]|[좆죶좃]|지랄|존나|느금|니[엄애]미|니엄마|애미|보지|자지|섹스|야동|강간|딸딸|한남충|김치녀|짱깨|장애인새끼|운영[자진팀]|관리[자팀]|공식|어드민|admin|moderator|official|fuck|fuk|shit|bitch|nigg[ae]|porn|sex|tlqkf|qudtls)'
 or tr_clan.fold(t) ~ normalize('ㅅㅂ|ㅆㅂ|ㅂㅅ',NFKC)
 or regexp_replace(lower(t),'[^가-힣a-z]','','g') ~ '(시발|씨발|병신|개새끼|지랄|운영자|관리자|fuck|shit|admin|sex)'
$$;
create table tr_clan.guild(
 id uuid primary key default gen_random_uuid(), name text not null, tag text unique not null,
 bio text not null default '', notice text not null default '', mode text not null check(mode in ('open','ask','invite')),
 badge text not null check(badge ~ '^[0-3][0-7][0-7][0-5][0-3]$'), xp bigint default 0 not null,
 check(char_length(name) between 2 and 12 and name ~ '^[가-힣A-Za-z0-9 ]+$' and not tr_clan.bad(name)),
 check(tag ~ '^[A-Z0-9]{2,5}$' and not tr_clan.bad(tag)),
 check(length(bio)<=80 and length(notice)<=140 and not tr_clan.bad(bio) and not tr_clan.bad(notice))
);
create unique index unique_guild on tr_clan.guild(tr_clan.fold(name));
create table tr_clan.member(
 keyhash bytea primary key, code text unique not null default upper(left(replace(gen_random_uuid()::text,'-',''),10)),
 nick text not null, gid uuid references tr_clan.guild on delete set null, rank int default 0 not null check(rank between 0 and 3),
 since timestamptz default now(), seen timestamptz default now(), cooldown timestamptz,
 lastpost timestamptz, credits bigint default 0 not null, revision int default 0 not null
);
create index by_guild on tr_clan.member(gid);
create table tr_clan.request(gid uuid references tr_clan.guild on delete cascade, code text references tr_clan.member(code), invite boolean, primary key(gid,code));
create table tr_clan.chat(id bigint generated always as identity primary key,gid uuid references tr_clan.guild on delete cascade, code text, nick text, body text, sent timestamptz default now());
create index chat_recent on tr_clan.chat(gid,id);
create table tr_clan.report(id bigint generated always as identity primary key, reporter text, gid uuid, reason text, evidence text, sent timestamptz default now());
create table tr_clan.activity(code text, day date, event text, gid uuid, points int, primary key(code,day,event));
create index activity_guild on tr_clan.activity(gid,day);
create function tr_clan.level(x bigint) returns int language sql immutable as $$ select least(20,1+x/1000)::int $$;
create function tr_clan.cap(x bigint) returns int language sql immutable as $$ select case when x>=6000 then 30 when x>=2000 then 25 else 20 end $$;

create function public.clan_v1(p_secret text,p_nick text,act text,arg jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog,tr_clan,pg_temp as $$
declare
 me member; other member; g guild; target uuid; dest text:=arg->>'code';
 today date:=(now() at time zone 'Asia/Seoul')::date;
 monday date:=today-(extract(isodow from today)::int-1);
 msg text:=trim(arg->>'text'); ev text; pts int; total int; weekxp int; prize int; slot int;
 k bytea; result jsonb; evidence text; officer boolean:=false;
begin
 if p_secret is null or p_secret !~ '^[0-9a-f]{48}$' or arg is null or length(arg::text)>2048 then raise exception 'invalid'; end if;
 k:=sha256(convert_to('tankrounds.clan.v1:'||p_secret,'UTF8'));
 if tr_clan.bad(p_nick) or coalesce(length(trim(p_nick)),0)=0 then p_nick:='포수';end if;
 insert into member(keyhash,nick) values(k,left(p_nick,12))
 on conflict(keyhash) do update set nick=excluded.nick,seen=now() returning * into me;
 if act in ('reports','rename','remove','resolve') then
   officer:=public.is_admin() is true;
   if not officer then raise exception 'denied';end if;
   if act='reports' then return jsonb_build_object('reports',(select jsonb_agg(z) from (select id,gid,reason,evidence from report order by id desc limit 50) z));end if;
   if act='resolve' then delete from report where id=(arg->>'id')::bigint;return '{}'::jsonb;end if;
 end if;
 target:=case when act in ('join','report','rename','remove','cancel') then (arg->>'id')::uuid else me.gid end;
 if target is not null then
   select * into g from guild where id=target for update;
   if not found then raise exception 'missing'; end if;
 end if;
 if act='create' then
   if me.gid is not null or me.cooldown>now() then raise exception 'membership';end if;
   if coalesce((arg->>'level')::int,0)<30 or coalesce((arg->>'money')::int,0)<2500 or coalesce((arg->>'rev')::int,-1)<>me.revision then raise exception 'cost'; end if;
   insert into guild(name,tag,bio,mode,badge) values(trim(arg->>'name'),upper(trim(arg->>'tag')),coalesce(trim(arg->>'bio'),''),arg->>'mode',arg->>'badge') returning * into g;
   update member set gid=g.id,rank=3,since=now(),credits=credits-2500,revision=revision+1 where keyhash=k;
   delete from request where code=me.code;
 elsif act='join' or act='approve' then
   if g.id is null then raise exception 'missing';end if;
   if act='approve' then
     if me.rank<1 or not exists(select 1 from request where gid=g.id and code=dest and not invite) then raise exception 'denied';end if;
   else dest:=me.code; end if;
   select * into other from member where code=dest for update;
   if not found or other.gid is not null or other.cooldown>now() then raise exception 'membership';end if;
   if (select count(*) from member where gid=g.id)>=cap(g.xp) then raise exception 'full';end if;
   if act='join' and g.mode<>'open' and not exists(select 1 from request where gid=g.id and code=dest and invite) then
     if g.mode='invite' then raise exception 'private';end if;
     insert into request values(g.id,dest,false) on conflict do nothing;
   else
     update member set gid=g.id,rank=0,since=now() where code=dest;
     delete from request where code=dest;
   end if;
 elsif act='cancel' then delete from request where gid=g.id and code=me.code;
 elsif act='report' then
   if g.id is null or coalesce(length(msg),0) not between 2 and 100 or (select count(*) from report where reporter=me.code and sent>now()-interval '1 hour')>=5 then raise exception 'invalid';end if;
   evidence:=g.name||' ['||g.tag||'] '||g.bio;
   if arg ? 'chat' then
     if me.gid is distinct from g.id then raise exception 'denied';end if;
     select code||' '||nick||' · '||body into strict evidence from chat where gid=g.id and id=(arg->>'chat')::bigint;
   elsif me.gid=g.id then evidence:=evidence||' '||g.notice;end if;
   insert into report(reporter,gid,reason,evidence) values(me.code,g.id,msg,evidence);
 elsif act='rename' then update guild set name=trim(arg->>'name'),tag=upper(trim(arg->>'tag')),bio='',notice='' where id=g.id;return '{}'::jsonb;
 elsif act in ('disband','remove') then
   if g.id is null or (not officer and me.rank<>3) then raise exception 'denied';end if;
   update member set gid=null,rank=0,cooldown=now()+interval '12 hours' where gid=g.id;
   delete from guild where id=g.id;
   if officer then return '{}'::jsonb;end if;
 elsif act not in ('view','search') then
   if me.gid is null then raise exception 'denied';end if;
   if act='invite' then
     if not exists(select 1 from member where code=dest and gid is null) then raise exception 'missing';end if;
     insert into request values(g.id,dest,true) on conflict(gid,code) do update set invite=true;
   elsif act='reject' and me.rank>=1 then delete from request where gid=g.id and code=dest;
   elsif act='leave' and me.rank<3 then update member set gid=null,rank=0,cooldown=now()+interval '12 hours' where keyhash=k;
   elsif act in ('kick','rank','transfer') and me.rank>=2 then
     select * into other from member where gid=g.id and code=dest for update;
     if not found or other.rank>=me.rank then raise exception 'denied';end if;
     if act='kick' then update member set gid=null,rank=0,cooldown=now()+interval '12 hours' where code=dest;
     elsif act='transfer' and me.rank=3 then
       update member set rank=case when code=dest then 3 else 2 end where code in (dest,me.code);
     elsif act='rank' and (arg->>'rank')::int between 0 and me.rank-1 then update member set rank=(arg->>'rank')::int where code=dest;
     else raise exception 'denied';end if;
   elsif act='edit' and me.rank=3 then update guild set bio=arg->>'bio',mode=arg->>'mode',badge=arg->>'badge' where id=g.id;
   elsif act='notice' and me.rank>=2 then update guild set notice=msg where id=g.id;
   elsif act='chat' then
     if coalesce(length(msg),0) not between 1 and 150 or tr_clan.bad(msg) then raise exception 'invalid';end if;
     if me.lastpost>now()-interval '3 seconds' then raise exception 'rate';end if;
     update member set lastpost=now() where keyhash=k;
     insert into chat(gid,code,nick,body) values(g.id,me.code,me.nick,msg);
     delete from chat where gid=g.id and id in(select id from chat where gid=g.id order by id desc offset 100);
   elsif act='earn' then
     ev:=arg->>'kind';
     pts:=case ev when 'daily' then 20 when 'win' then 25 when 'play' then 15 when 'boss' then 40 when 'mission' then 30 end;
     if pts is null then raise exception 'invalid';end if;
     if ev in ('win','play') then ev:='match';end if;
     select count(*) into slot from activity where code=me.code and day=today and split_part(event,':',1)=ev;
     if slot<(case ev when 'daily' then 1 when 'mission' then 3 when 'boss' then 3 else 10 end) then
       insert into activity values(me.code,today,ev||':'||slot,g.id,pts);
       update guild set xp=xp+pts where id=g.id;
     end if;
   elsif act='claim' then
     prize:=(arg->>'goal')::int;
     if prize is null or prize not in (1000,3000) or me.since::date>today or
      (select coalesce(sum(points),0) from activity where gid=g.id and day>=monday)<prize or
      not exists(select 1 from activity where gid=g.id and code=me.code and day>=monday and points>0) then raise exception 'goal';end if;
     insert into activity values(me.code,monday,'reward:'||prize,g.id,0);
     update member set credits=credits+case when prize=1000 then 500 else 1000 end,revision=revision+1 where keyhash=k;
   else raise exception 'denied';end if;
 end if;
 select * into me from member where keyhash=k;
 result:=jsonb_build_object('code',me.code,'rank',me.rank,'credits',me.credits,'rev',me.revision,'cooldown',me.cooldown);
 if me.gid is null then
   return result||jsonb_build_object('list',coalesce((select jsonb_agg(z) from (
     select c.id,c.name,c.tag,c.bio,c.badge,c.mode,level(c.xp) as lv,cap(c.xp) as capacity,
      (select count(*) from member where gid=c.id) as size,r.invite
     from guild c left join request r on r.gid=c.id and r.code=me.code
     where r.code is not null or position(lower(coalesce(arg->>'q','')) in lower(c.name||' '||c.tag))>0
     order by r.invite desc nulls last,c.xp desc,c.name limit 50) z),'[]'::jsonb));
 end if;
 select * into g from guild where id=me.gid;
 select coalesce(sum(points),0) into weekxp from activity where gid=g.id and day>=monday;
 return result||jsonb_build_object('guild',to_jsonb(g)||jsonb_build_object('lv',level(g.xp),'capacity',cap(g.xp)),
 'week',weekxp,'claimed',(select coalesce(jsonb_agg(split_part(event,':',2)::int),'[]') from activity where code=me.code and day=monday and event like 'reward:%'),
 'members',(select jsonb_agg(z) from (select m.code,m.nick,m.rank,m.seen,
 (select coalesce(sum(points),0) from activity where code=m.code and gid=g.id and day>=monday) as score
 from member m where m.gid=g.id order by m.rank desc,score desc) z),
 'requests',(select coalesce(jsonb_agg(z),'[]') from (select m.nick,r.code,r.invite from request r join member m using(code) where r.gid=g.id and me.rank>=1) z),
 'chat',(select coalesce(jsonb_agg(z),'[]') from (select id,nick,code,body,sent from chat where gid=g.id order by id desc limit 50) z));
end $$;
revoke all on function public.clan_v1(text,text,text,jsonb) from public;
grant execute on function public.clan_v1(text,text,text,jsonb) to anon, authenticated;
revoke all on all tables in schema tr_clan from anon,authenticated,public;
alter table tr_clan.member enable row level security;
alter table tr_clan.guild enable row level security;
alter table tr_clan.request enable row level security;
alter table tr_clan.activity enable row level security;
alter table tr_clan.report enable row level security;
alter table tr_clan.chat enable row level security;
commit;
