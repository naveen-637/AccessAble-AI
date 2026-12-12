import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {vector} from '@electric-sql/pglite-pgvector'
import {expect,test} from 'vitest'

test('migration allows owner access, isolates other users and cascades deletion',async()=>{
  const owner='11111111-1111-4111-8111-111111111111'
  const other='33333333-3333-4333-8333-333333333333'
  const embedding=JSON.stringify(Array(384).fill(0.1))
  const db=await PGlite.create({extensions:{vector}})
  try {
    await db.exec(`
      create role authenticated;
      create role anon;
      create schema extensions;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth,extensions to authenticated;
      insert into auth.users values ('${owner}'),('${other}');
    `)
    const migration=readFileSync(new URL('../../supabase/migrations/202612120001_accessable.sql',import.meta.url),'utf8')
    // PGlite has no background worker scheduler. All schema and policy SQL runs unchanged.
    await db.exec(migration.replace(/^.*(?:pg_cron|cron\.schedule).*$/gm,''))
    await db.exec(readFileSync(new URL('../../supabase/migrations/202612120002_phase2.sql',import.meta.url),'utf8'))
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${owner}'`)
    await expect(db.query("insert into public.documents(name,kind) values ('Bypass','pdf')")).rejects.toThrow(/permission denied/)
    await expect(db.query('select public.ingest_document($1,$2,$3,$4)', ['Invalid','pdf','[]','[]'])).rejects.toThrow(/database limits/)
    const record=await db.query<{id:string}>('select public.ingest_document($1,$2,$3,$4) as id',[
      'Application','pdf',JSON.stringify([{page:1,text:'Deadline 12 January'}]),
      JSON.stringify([{page:1,text:'Deadline 12 January',embedding}]),
    ])
    const id=record.rows[0].id
    await db.exec("insert into public.profiles(name) values('Reader') on conflict(owner) do update set owner=excluded.owner,name=excluded.name")
    await db.query('insert into public.activity_logs(document_id,action,result) values ($1,$2,$3)',[id,'chat','{}'])
    const score=await db.query<{page:number,similarity:number}>('select page,similarity from public.match_document($1,$2)',[id,embedding])
    expect(score.rows[0].page).toBe(1)
    expect(score.rows[0].similarity).toBeCloseTo(1)
    await db.exec(`set request.jwt.claim.sub = '${other}'`)
    for(const table of ['documents','document_pages','document_chunks','activity_logs','profiles']){
      expect((await db.query(`select * from public.${table}`)).rows).toHaveLength(0)
    }
    expect((await db.query('select * from public.match_document($1,$2)',[id,embedding])).rows).toHaveLength(0)
    await expect(db.query('insert into public.activity_logs(document_id,action,result) values ($1,$2,$3)',[id,'chat','{}'])).rejects.toThrow(/row-level security/)
    await db.query('delete from public.documents where id=$1',[id])
    await db.exec(`set request.jwt.claim.sub = '${owner}'`)
    expect((await db.query('select * from public.documents')).rows).toHaveLength(1)
    await db.query('delete from public.documents where id=$1',[id])
    await db.exec('reset role')
    for(const table of ['documents','document_pages','document_chunks','activity_logs']){
      expect((await db.query(`select * from public.${table}`)).rows).toHaveLength(0)
    }
  } finally {await db.close()}
},30_000)

test('optional asset bucket keeps file paths and object ownership private',async()=>{
  const owner='11111111-1111-4111-8111-111111111111'
  const other='33333333-3333-4333-8333-333333333333'
  const db=await PGlite.create()
  try {
    await db.exec(`
      create role authenticated;
      create schema auth;
      create schema storage;
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function storage.foldername(name text) returns text[] language sql immutable
        as $$ select string_to_array(name, '/') $$;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(bucket_id text, name text, owner_id text default auth.uid()::text);
      alter table storage.objects enable row level security;
      grant usage on schema auth,storage to authenticated;
      grant select,insert,delete on storage.objects to authenticated;
    `)
    const bucketSetup=readFileSync(new URL('../../supabase/optional_private_storage.sql',import.meta.url),'utf8')
    await db.exec(bucketSetup)
    await db.exec(bucketSetup)
    expect((await db.query('select public from storage.buckets')).rows).toEqual([{public:false}])
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${owner}'`)
    await db.query("insert into storage.objects(bucket_id,name) values ('accessable-private',$1)",[`${owner}/file.pdf`])
    await expect(db.query("insert into storage.objects(bucket_id,name) values ('accessable-private',$1)",[`${other}/file.pdf`])).rejects.toThrow(/row-level security/)
    await db.exec(`set request.jwt.claim.sub = '${other}'`)
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(0)
    await db.exec('delete from storage.objects')
    await db.exec(`set request.jwt.claim.sub = '${owner}'`)
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(1)
    await db.exec('delete from storage.objects')
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(0)
  } finally { await db.close() }
},30_000)
