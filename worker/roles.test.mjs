import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const roles=['owner','admin','creator','viewer','unknown']
const id=i=>'00000000-0000-4000-a000-00000000000'+i
await db.exec(`create role authenticated;create role anon;create schema auth;create schema storage;
create table storage.objects(bucket_id text);alter table storage.objects enable row level security;
grant usage on schema storage,auth to authenticated; grant all on storage.objects to authenticated;
create policy legacy on storage.objects for all to authenticated using(true) with check(true);
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$select current_setting('mf.uid')::uuid$$;`)
await db.exec(readFileSync(new URL('../supabase/001_private.sql',import.meta.url),'utf8'))
for(const [i,r] of roles.entries()){
 await db.exec(`insert into auth.users values('${id(i)}','${r}@example.org',now())`)
 if(i<4)await db.exec(`insert into mf_members values('${id(i)}','${r}')`)
}
async function as(i){await db.exec(`set role authenticated;set "mf.uid"='${id(i)}';set "request.jwt.claims"='{"email":"${roles[i]}@example.org"}'`)}
const version="insert into mf_versions(file_sha,details) values(repeat('c',64),'{}') returning id"
await as(2)
const v=(await db.query(version)).rows[0].id
const decide=`insert into mf_decisions(version_id,decision,checked) values('${v}','approved',true)`
for(const [i,r] of roles.entries()){
 await as(i)
 const count=(await db.query('select * from mf_versions')).rows.length
 assert.equal(count>0,i!==4)
 if(i>0){const old=(await db.query("update mf_decisions set decision='rejected' returning *")).rows;assert.equal(old.length,0);await assert.rejects(db.exec(decide),e=>e.code==='42501')}
 else {
  await db.exec(decide)
  await db.exec(decide+" on conflict(version_id) do update set version_id=excluded.version_id,decision=excluded.decision,checked=excluded.checked,updated_at=now() returning *")
 }
 if(i>2)await assert.rejects(db.query(version))
 else await db.query(version)
 await assert.rejects(db.exec("update mf_versions set details='{}'"))
 await assert.rejects(db.exec("update mf_members set role='owner'"))
 await assert.rejects(db.exec("insert into storage.objects values('motion-forge-private')"))
 console.log(r,'passed')
}
await db.close()
