import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../',import.meta.url))
test('Self-hosted club', {timeout:30000}, async t => {
  const tmp = mkdtempSync(join(tmpdir(),'club-test-'))
  const probe = createServer().listen(0,'127.0.0.1')
  await once(probe,'listening')
  const port = probe.address().port
  await new Promise(resolve=>probe.close(resolve))
  const url = 'http://127.0.0.1:' + port
  const env = {...process.env, PORT:String(port), SITE_URL:url, HOST:'127.0.0.1', DATA_DIR:join(tmp,'data')}
  const options = {cwd:root,env,encoding:'utf8'}
  const cli = (...args) => spawnSync(process.execPath,args,options)
  let child
  async function stop() {
    if (child && child.exitCode === null && !child.signalCode) {
      const done = once(child,'exit')
      child.kill()
      await done
    }
  }
  t.after(async()=>{await stop();rmSync(tmp,{recursive:true,force:true})})
  async function start() {
    child = spawn(process.execPath,['server.mjs'],{...options,stdio:['ignore','pipe','inherit']})
    await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server failed to start')})])
  }
  const setup = cli('setup.mjs')
  assert.equal(setup.status,0,setup.stderr)
  const password = setup.stdout.match(/Password\s+(\S+)/)[1]
  assert.equal(cli('setup.mjs').status,1)
  await start()
  let cookie = ''
  async function call(path, status = 200, method = 'GET', body, headers = {}) {
    const res = await fetch(url+path,{method,body,redirect:'manual',
      headers:{origin:url,...(cookie ? {cookie} : {}),'x-club-action':'edit',...headers}})
    assert.equal(res.status,status,path + ' returned ' + res.status + ' instead of ' + status)
    return res
  }
  const get = async path => (await call(path)).json()
  const post = (path,status,method,body) => call(path,status,method,JSON.stringify(body),{'content-type':'application/json'})
  const login = async () => {
    const res = await call('/login',303,'POST',new URLSearchParams({password}))
    const value = res.headers.get('set-cookie')
    assert.match(value,/HttpOnly/)
    cookie = value.split(';')[0]
  }
  await t.test('Public pages, static assets and private routes',async()=>{
    for (const path of ['/','/links','/events/pitch-night','/app.js','/assets/stage.webp','/style.css']) await call(path)
    for (const path of ['/admin/preview','/data/admin.json','/lib/seed.json','/server.mjs','/events/unknown']) await call(path,404)
    await call('/api/admin',403)
    await call('/api/contact',403)
    await call('/api/upload',403,'POST','file')
    assert.match(await (await call('/admin')).text(),/Admin password/)
    await call('/login',401,'POST','password=wrong')
    await login()
    assert.match(await (await call('/admin')).text(),/id="workbench"/)
    await call('/admin/preview')
    await call('/api/admin',403,'PUT','{}',{origin:'https://elsewhere.example'})
    await call('/api/admin',403,'PUT','{}',{'x-club-action':''})
  })
  const picture = readFileSync(join(root,'public/assets/club1.webp'))
  let id, doc
  await t.test('Uploads, private drafts, published groups, scheduled members and concurrent edits',async()=>{
    await call('/api/upload',400,'POST','not an image')
    const upload = await (await call('/api/upload?name=photo.webp',201,'POST',picture)).json()
    id = upload.id
    doc = (await get('/api/admin')).doc
    doc.team = [{id:'design',title:'Design',year:'2026–27',group:'Front End',text:'Design team',draft:true}]
    doc.members = [{name:'Private test person',teamId:'design',image:'/media/'+id},{name:'Later',teamId:'design',publish:'2099-01-01T00:00'}]
    await post('/api/admin?validate=1',200,'PUT',{doc,revision:0})
    assert.equal((await get('/api/admin')).revision,0)
    await post('/api/admin',200,'PUT',{doc,revision:0})
    assert.deepEqual(await get('/api/teams'),{team:[],members:[]})
    assert.doesNotMatch(await (await call('/')).text(),/Private test person/)
    assert.match(await (await call('/admin/preview')).text(),/Private test person/)
    doc.team[0].draft = false
    await post('/api/admin',409,'PUT',{doc,revision:0})
    await post('/api/admin',200,'PUT',{doc,revision:1})
    const published = await get('/api/teams')
    assert.equal(published.team[0].group,'Frontend')
    assert.equal(published.members.length,1)
    assert.equal(published.members[0].name,doc.members[0].name)
  })
  await t.test('Contact, analytics, inbox and logout',async()=>{
    await call('/logout',303,'POST')
    await call('/api/admin',403)
    await post('/api/contact',400,'POST',{})
    await post('/api/contact',201,'POST',{name:'Test',email:'test@example.org',topic:'Startup pitch',content:'Test message'})
    await call('/api/count?key=team',204,'POST')
    await login()
    const msg = (await get('/api/contact?status=Pitches')).items[0]
    assert.equal(msg.content,'Test message')
    await post('/api/admin',200,'PATCH',{id:msg.id,status:'Read'})
    assert.equal((await get('/api/contact?status=Read')).items.length,1)
    assert.equal((await get('/api/admin')).metrics[0].visits,1)
  })
  await t.test('Content and images survive restart. Login sessions expire.',async()=>{
    await stop()
    await start()
    await call('/api/admin',403)
    assert.equal((await get('/api/teams')).team[0].title,'Design')
    assert.deepEqual(Buffer.from(await (await call('/media/'+id)).arrayBuffer()),picture)
    await stop()
  })
  await t.test('Offline import rolls back on missing images and protects existing edits',async()=>{
    env.DATA_DIR = join(tmp,'migrated')
    const backup = join(tmp,'backup.json')
    writeFileSync(backup,JSON.stringify(doc))
    const run = ()=>cli('import.mjs',backup,'--media-dir='+tmp)
    assert.equal(run().status,1)
    writeFileSync(join(tmp,id),picture)
    const result = run()
    assert.equal(result.status,0,result.stderr)
    assert.equal(run().status,1)
    assert.equal(cli('setup.mjs').status,0)
    await start()
    assert.equal((await get('/api/teams')).members[0].image,'/media/'+id)
    assert.deepEqual(Buffer.from(await (await call('/media/'+id)).arrayBuffer()),picture)
  })
})
