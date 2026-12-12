-- Replace the insert contract while preserving existing documents and owners.
revoke insert on public.documents, public.document_pages, public.document_chunks from authenticated;

create or replace function public.ingest_document(p_name text, p_kind text, p_pages jsonb, p_chunks jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  doc uuid;
begin
  if caller is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;
  if jsonb_typeof(p_pages) is distinct from 'array' or jsonb_typeof(p_chunks) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid document payload';
  end if;
  if jsonb_array_length(p_pages) not between 1 and 30
     or jsonb_array_length(p_chunks) not between 1 and 400
     or pg_column_size(p_pages) > 600000
     or pg_column_size(p_chunks) > 4000000
     or (select sum(length(p.text)) from jsonb_to_recordset(p_pages) as p(text text)) > 120000 then
    raise exception using errcode = '22023', message = 'Document exceeds database limits';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  if (select count(*) from public.documents where owner = caller) >= 100 then
    raise exception using errcode = '54000', message = 'Document quota reached';
  end if;
  insert into public.documents(owner,name,kind) values(caller,p_name,p_kind) returning id into doc;
  insert into public.document_pages(document_id,page,text)
    select doc,p.page,p.text from jsonb_to_recordset(p_pages) as p(page int,text text);
  insert into public.document_chunks(document_id,page,text,embedding)
    select doc,c.page,c.text,c.embedding::extensions.vector
    from jsonb_to_recordset(p_chunks) as c(page int,text text,embedding text);
  return doc;
end $$;

alter table public.activity_logs drop constraint activity_logs_action_check;
alter table public.activity_logs add constraint activity_logs_action_check
  check (action in ('simplify','summarize','translate','chat','form','accessibility'));
alter table public.activity_logs add constraint activity_payload_size
  check (octet_length(result::text) <= 800000) not valid;
alter table public.profiles add constraint profile_prefs_shape
  check (jsonb_typeof(preferences) = 'object' and octet_length(preferences::text) <= 2048) not valid;
