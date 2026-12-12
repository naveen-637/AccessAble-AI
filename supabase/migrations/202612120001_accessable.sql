create extension if not exists vector with schema extensions;
create extension if not exists pg_cron;
create table public.profiles (
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default '' check (length(name) <= 100),
  preferences jsonb not null default '{}'
);
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 160),
  kind text not null check (kind in ('pdf','docx','image')),
  created_at timestamptz not null default now()
);
create index documents_owner_date on public.documents(owner, created_at desc);
create index documents_expiry on public.documents(created_at);
create table public.document_pages (
  document_id uuid references public.documents on delete cascade,
  page int check (page > 0),
  text text not null,
  primary key (document_id, page)
);
create table public.document_chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null,
  page int not null,
  text text not null,
  embedding extensions.vector(384) not null,
  foreign key (document_id, page) references public.document_pages on delete cascade
);
create index chunks_document on public.document_chunks(document_id);
create table public.activity_logs (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents on delete cascade,
  action text not null check (action in ('simplify','translate','chat','form','accessibility')),
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index activity_document_date on public.activity_logs(document_id,created_at desc);

do $$
declare t text;
begin
  foreach t in array array['profiles','documents','document_pages','document_chunks','activity_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert on public.%I to authenticated', t);
  end loop;
end $$;
grant update(owner,name,preferences) on public.profiles to authenticated;
grant update(name), delete on public.documents to authenticated;
create policy own_profile on public.profiles for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own_document on public.documents for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own_pages on public.document_pages for all to authenticated using (exists (select 1 from public.documents d where d.id = document_id and d.owner = (select auth.uid())));
create policy own_chunks on public.document_chunks for all to authenticated using (exists (select 1 from public.documents d where d.id = document_id and d.owner = (select auth.uid())));
create policy own_activity on public.activity_logs for all to authenticated using (exists (select 1 from public.documents d where d.id = document_id and d.owner = (select auth.uid())));

create function public.ingest_document(p_name text, p_kind text, p_pages jsonb, p_chunks jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare doc uuid;
begin
  insert into public.documents(name,kind) values(p_name,p_kind) returning id into doc;
  insert into public.document_pages(document_id,page,text)
    select doc, p.page, p.text from jsonb_to_recordset(p_pages) as p(page int,text text);
  insert into public.document_chunks(document_id,page,text,embedding)
    select doc, c.page, c.text,c.embedding::extensions.vector
    from jsonb_to_recordset(p_chunks) as c(page int,text text,embedding text);
  return doc;
end $$;

create function public.match_document(p_document uuid, p_embedding extensions.vector(384))
returns table(id bigint, page int, text text, similarity double precision)
language sql stable security invoker set search_path = '' as $$
  select c.id,c.page,c.text,1 - (c.embedding operator(extensions.<=>) p_embedding)
  from public.document_chunks c
  where c.document_id = p_document
  order by c.embedding operator(extensions.<=>) p_embedding
  limit 8
$$;
revoke all on function public.ingest_document(text,text,jsonb,jsonb), public.match_document(uuid,extensions.vector) from public, anon;
grant execute on function public.ingest_document(text,text,jsonb,jsonb), public.match_document(uuid,extensions.vector) to authenticated;
select cron.schedule('accessable-expiry','23 2 * * *',$job$delete from public.documents where created_at < now() - interval '30 days'$job$);
