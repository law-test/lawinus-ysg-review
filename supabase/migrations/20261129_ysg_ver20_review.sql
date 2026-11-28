create table ysg_reader_private.ver20_page_notes (owner_hash text not null, edition text not null check (edition='ysg-ver20-20261129'), page_no integer not null check(page_no between 1 and 203), body text not null check(char_length(body)<=12000), updated_at timestamptz not null default now(), primary key(owner_hash,edition,page_no));
alter table ysg_reader_private.ver20_page_notes enable row level security;
revoke all on ysg_reader_private.ver20_page_notes from public, anon, authenticated;
grant select,insert,update on ysg_reader_private.ver20_page_notes to service_role;
CREATE OR REPLACE FUNCTION public.ysg_ver20_reader_notes(session_digest text, edition_input text, page_input integer DEFAULT NULL::integer, body_input text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare owner_key text; result jsonb;
begin
 if edition_input is distinct from 'ysg-ver20-20261129' then raise exception 'invalid edition'; end if;
 select owner_hash into owner_key from ysg_reader_private.sessions where session_hash=session_digest and expires_at>now();
 if owner_key is null then raise exception 'invalid session'; end if;
 if page_input is not null then
  if page_input<1 or page_input>203 or body_input is null or length(body_input)>12000 then raise exception 'invalid note'; end if;
  insert into ysg_reader_private.ver20_page_notes(owner_hash,edition,page_no,body) values(owner_key,edition_input,page_input,body_input)
  on conflict(owner_hash,edition,page_no) do update set body=excluded.body,updated_at=now();
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('page',page_no,'body',body) order by page_no),'[]'::jsonb) into result
 from ysg_reader_private.ver20_page_notes where owner_hash=owner_key and edition=edition_input;
 return jsonb_build_object('notes',result);
end;$function$;
revoke all on function public.ysg_ver20_reader_notes(text,text,integer,text) from public,anon,authenticated;
grant execute on function public.ysg_ver20_reader_notes(text,text,integer,text) to service_role;
create or replace function public.ysg_ver20_shared_list(p_dataset_id text) returns jsonb language plpgsql stable security invoker set search_path='' as $fn$
begin
 if p_dataset_id is distinct from 'ysg-ver20-20261129' then raise sqlstate 'PT404' using message='등록되지 않은 여성곤 논문 판본입니다.'; end if;
 if auth.uid() is null then raise sqlstate 'PT401' using message='편집 이용 정보를 다시 연결해 주세요.'; end if;
 return paper_review_private.shared_list(p_dataset_id);
end; $fn$;
revoke all on function public.ysg_ver20_shared_list(text) from public,anon;
grant execute on function public.ysg_ver20_shared_list(text) to authenticated,service_role;

create or replace function public.ysg_ver20_shared_history(p_dataset_id text,p_kind text,p_target_id text,p_before_revision integer default null,p_limit integer default 50) returns jsonb language plpgsql stable security invoker set search_path='' as $fn$
begin
 if p_dataset_id is distinct from 'ysg-ver20-20261129' then raise sqlstate 'PT404' using message='등록되지 않은 여성곤 논문 판본입니다.'; end if;
 if auth.uid() is null then raise sqlstate 'PT401' using message='편집 이용 정보를 다시 연결해 주세요.'; end if;
 return paper_review_private.shared_history(p_dataset_id,p_kind,p_target_id,p_before_revision,p_limit);
end; $fn$;
revoke all on function public.ysg_ver20_shared_history(text,text,text,integer,integer) from public,anon;
grant execute on function public.ysg_ver20_shared_history(text,text,text,integer,integer) to authenticated,service_role;

create or replace function public.ysg_ver20_shared_catalog(p_dataset_id text,p_offset integer default 0,p_limit integer default 200) returns jsonb language plpgsql stable security invoker set search_path='' as $fn$
begin
 if p_dataset_id is distinct from 'ysg-ver20-20261129' then raise sqlstate 'PT404' using message='등록되지 않은 여성곤 논문 판본입니다.'; end if;
 if auth.uid() is null then raise sqlstate 'PT401' using message='편집 이용 정보를 다시 연결해 주세요.'; end if;
 return paper_review_private.shared_catalog(p_dataset_id,p_offset,p_limit);
end; $fn$;
revoke all on function public.ysg_ver20_shared_catalog(text,integer,integer) from public,anon;
grant execute on function public.ysg_ver20_shared_catalog(text,integer,integer) to authenticated,service_role;

create or replace function public.ysg_ver20_shared_export(p_dataset_id text,p_after_id bigint default 0,p_through_id bigint default null,p_limit integer default 100) returns jsonb language plpgsql stable security invoker set search_path='' as $fn$
begin
 if p_dataset_id is distinct from 'ysg-ver20-20261129' then raise sqlstate 'PT404' using message='등록되지 않은 여성곤 논문 판본입니다.'; end if;
 if auth.uid() is null then raise sqlstate 'PT401' using message='편집 이용 정보를 다시 연결해 주세요.'; end if;
 return paper_review_private.shared_export(p_dataset_id,p_after_id,p_through_id,p_limit);
end; $fn$;
revoke all on function public.ysg_ver20_shared_export(text,bigint,bigint,integer) from public,anon;
grant execute on function public.ysg_ver20_shared_export(text,bigint,bigint,integer) to authenticated,service_role;

create or replace function public.ysg_ver20_shared_save(p_dataset_id text,p_kind text,p_target_id text,p_expected_revision integer,p_text text,p_reason text default '',p_restore_revision integer default null) returns jsonb language plpgsql  security invoker set search_path='' as $fn$
begin
 if p_dataset_id is distinct from 'ysg-ver20-20261129' then raise sqlstate 'PT404' using message='등록되지 않은 여성곤 논문 판본입니다.'; end if;
 if auth.uid() is null then raise sqlstate 'PT401' using message='편집 이용 정보를 다시 연결해 주세요.'; end if;
 return paper_review_private.shared_save(p_dataset_id,p_kind,p_target_id,p_expected_revision,p_text,p_reason,p_restore_revision);
end; $fn$;
revoke all on function public.ysg_ver20_shared_save(text,text,text,integer,text,text,integer) from public,anon;
grant execute on function public.ysg_ver20_shared_save(text,text,text,integer,text,text,integer) to authenticated,service_role;
