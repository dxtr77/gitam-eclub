(()=>{
'use strict'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const el=$('#workbench'),editor=$('#editor')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const when=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})
const route=(key,label)=>`<button data-go="${key}">${esc(label)}</button>`
const pages={overview:'Overview',inbox:'Inbox',media:'Media library',metrics:'Analytics',backup:'Backup & restore'}
let data,doc,dirty=false,saving=false,section='overview',status='All',pageBefore='',requests=0
const display=k=>pages[k]||data.fields[k]?.[0]
const msg=s=>$('#saved').textContent=s
async function api(url,method='GET',body,upload=false){
 const headers={'X-Club-Action':'edit'}
 if(body&&!upload)headers['Content-Type']='application/json'
 const res=await fetch(url,{method,headers,cache:'no-store',body:upload?body:JSON.stringify(body)})
 const json=await res.json().catch(()=>({error:'The server did not return a response.'}))
 if(!res.ok||json.error)throw Error(json.error||'Request failed. Please try again.')
 return json
}
function changed(){dirty=true;msg('Unsaved changes');$('#publish').disabled=false}
function dialog(content){
 $('#editbody').innerHTML=content
 if(!editor.open)editor.showModal()
 editor.scrollTop=0
}
function errorBox(error){dialog(`<div class="inside"><h3>Could not finish</h3><p>${esc(error.message)}</p><button class="btn dark" data-close>Close</button></div>`)}
function ask(title,text,action,ok){
 dialog(`<div class="inside"><h3>${esc(title)}</h3><p>${esc(text)}</p><button class="btn dark" id="accept">${esc(action)}</button><button class="btn outline" data-close>Cancel</button></div>`)
 $('#accept').onclick=()=>{editor.close();ok()}
}
function activate(k){
 section=k;$('#office').classList.remove('nav-open')
 $$('aside [data-go]').forEach(b=>b.classList.toggle('selected',b.dataset.go===section))
 draw();window.scrollTo(0,0)
}
function nav(){
 $('#sections').innerHTML=route('overview','Overview')+route('inbox','Inbox')+route('metrics','Analytics')+'<small>Website</small>'+Object.keys(data.fields).filter(k=>k!=='members').map(k=>route(k,display(k))).join('')+'<small>Tools</small>'+route('media','Media library')+route('backup','Backup & restore')
}
const groupTitle=group=>group==='Frontend'?'Front End':group||'Unassigned'
const fieldDefs=k=>data.fields[k].slice(1).map(spec=>{
 const [raw,label,type='text']=spec.split('|');return {name:raw.replace('*',''),required:raw.endsWith('*'),label,type}
})
const input=(f,val='')=>{
 const {name,type,label,required}=f
 const attrs=`name="${name}" ${required?'required':''}`
 const title=esc(label)+(required?' *':'')
 if(type==='check')return `<label class="check"><input type="checkbox" name="${name}" ${val===true?'checked':''}>${title}</label>`
 let control
 if(type==='teamRef')control=`<select ${attrs}>${doc.team.map(t=>`<option value="${esc(t.id)}" ${val===t.id?'selected':''}>${esc([groupTitle(t.group),t.title,t.year].join(' · '))}</option>`).join('')}</select>`
 else if(type.includes(','))control=`<select ${attrs}>${type.split(',').map(s=>`<option value="${esc(s)}" ${s===val?'selected':''}>${esc(name==='group'?(s?groupTitle(s):'Choose a group'):s)}</option>`).join('')}</select>`
 else if(type==='area')control=`<textarea ${attrs} rows="4" maxlength="8000">${esc(val)}</textarea>`
 else if(type==='image'){
  const files=data.media.filter(m=>m.type.startsWith('image/')).map(m=>['/media/'+m.id,m.name])
  files.push(...['stage','club0','club1','club2','club3'].map((s,i)=>['/assets/'+s+'.webp',['Stage','Speaker','Group','Workshop','Panel'][i]+' · Example']))
  if(val&&!files.some(([url])=>url===val))files.unshift([val,'Current image'])
  return `<div class="field"><label for="f-${name}">${title}</label>
   <div class="image-picker">
    <div class="image-thumb"><img alt="${esc(label)} preview" hidden><span>No image</span></div>
    <div class="image-options">
     <div class="image-actions">
      <button type="button" class="pick-image" aria-label="Upload image for ${esc(label)}"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/></svg>Upload image</button>
      <input type="file" hidden accept="image/jpeg,image/png,image/webp">
      <button type="button" class="clear-image" aria-label="Clear ${esc(label)}">Clear</button>
     </div>
     <select id="f-${name}" ${attrs} aria-label="${esc(label)} from media library"><option value="">Choose from library</option>${files.map(([url,text])=>`<option value="${esc(url)}" ${val===url?'selected':''}>${esc(text)}</option>`).join('')}</select>
     <small role="status"></small>
    </div>
   </div>
  </div>`
 }else control=`<input ${attrs} type="${['link','slug'].includes(type)?'text':type}" ${type==='number'?'min="1" max="10080"':''} ${type==='slug'?'pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="75" placeholder="founder-talk"':''} ${type==='url'?'placeholder="https://" pattern="https://.+"':''} value="${esc(val)}">`
 return `<div class="field"><label for="f-${name}">${title}</label>${control.replace(/^(<\\w+)/,'$1').replace('name="','id="f-'+name+'" name="')}</div>`
}
const scheduled=when=>!!when&&Date.parse(when+':00+05:30')>Date.now()
function directoryDrafts(){
 const groups=[]
 let count=0
 for(const team of doc.team){
  if(!team.group)continue
  const people=doc.members.filter(m=>m.teamId===team.id)
  const drafts=people.filter(m=>m.draft)
  if(!team.draft&&!drafts.length)continue
  groups.push({team,people:team.draft?people:drafts})
  count+=Number(team.draft)+drafts.length
 }
 return {groups,count}
}
function reviewDrafts(){
 if(dirty||saving||doc.settings.maintenance)return
 const {groups,count}=directoryDrafts()
 if(!count)return
 const timing=(team,member)=> {
  const date=[team.publish,member?.publish].filter(scheduled).sort().pop()
  return date?'Scheduled for '+date.replace('T',' ')+' IST':'Visible immediately'
 }
 const rows=groups.map(({team,people})=>`<section class="draft-group">
  <strong>${esc(team.title)}</strong>
  <small>${esc(groupTitle(team.group))} · ${esc(team.year)}${team.draft?' · '+timing(team):''}</small>
  ${people.map(m=>`<div>${esc(m.name)}<small>${timing(team,m)}</small></div>`).join('')}
 </section>`).join('')
 dialog(`<div class="pad"><h3>Review drafts</h3><p>Confirm to publish all ${count} team and member ${count===1?'draft':'drafts'} listed below. Future dates stay in effect.</p>${rows}</div>
  <div class="dialog-actions"><button class="btn small dark" id="accept">Confirm</button><button type="button" data-close>Cancel</button></div>`)
 $('#accept').onclick=()=>{
  if(saving||dirty||!editor.open)return
  const ids=new Set(groups.map(({team})=>team.id))
  const update=structuredClone(doc)
  for(const t of update.team)if(ids.has(t.id))t.draft=false
  for(const m of update.members)if(ids.has(m.teamId))m.draft=false
  editor.close()
  return saveContent(update)
 }
}
function edit(k,i=-1,duplicate=false,defaults={}){
 const one=k==='settings',row=one?doc.settings:i<0?{minutes:'120',draft:true,year:doc.team[0]?.year||'2026–27',...defaults}:{...doc[k][i]}
 if(duplicate){row.title+=' copy';row.slug='';row.date='';row.deadline='';row.results='';row.recap='';row.publish='';row.featured=false;row.closed=false;row.draft=true;row.url='';row.pay=''}
 const directory=k==='team'||k==='members'
 const defs=fieldDefs(k).filter(f=>f.name!=='id'&&!(directory&&row.draft&&f.name==='draft')&&(k!=='events'||!['pay','map'].includes(f.name)))
 const heading=k==='team'?(i<0?'Add team':'Edit team'):k==='members'?(i<0?'Add member':'Edit member'):display(k)
 if(k==='team'){
  const group=defs.find(f=>f.name==='group')
  group.required=true
  if(!row.group)group.type=',Backend,Frontend'
 }
 dialog(`<form id="change"><div class="pad"><h3>${esc(heading)}</h3><p>Fields marked * are required. All dates and times use IST.${defs.some(f=>f.type==='image')?' Upload a JPG, PNG or WebP here to add it to the public media library.':''}</p>${defs.map(f=>input(f,row[f.name])).join('')}<p class="warning" role="alert"></p></div><div class="dialog-actions"><button class="btn dark small">${directory?(row.draft?'Save draft':'Save changes'):'Apply changes'}</button><button type="button" data-close>Cancel</button></div></form>`)
 const form=$('#change')
 bindImageFields(form)
 if(k==='events'&&i===-1)form.elements.namedItem('title').onblur=()=>{
  const slug=form.elements.namedItem('slug')
  if(!slug.value)slug.value=form.elements.namedItem('title').value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75)
 }
 form.onsubmit=async ev=>{
  ev.preventDefault()
  if(saving||form.querySelector('.image-picker[aria-busy="true"]'))return
  const next=k==='events'?{pay:row.pay||'',map:row.map||''}:{}
  for(const f of defs){
   const field=form.elements.namedItem(f.name)
   next[f.name]=f.type==='check'?field.checked:field.value.trim()
   if(f.required&&!next[f.name]){$('.warning').textContent='Please fill in '+f.label;field.focus();return}
  }
  if(k==='events'&&doc.events.some((e,j)=>(duplicate||i!==j)&&e.slug===next.slug)){$('.warning').textContent='That event URL is in use.';return}
  if(k==='team'){
   if(doc.team.some((t,j)=>i!==j&&t.group===next.group&&t.year===next.year&&t.title.toLowerCase()===next.title.toLowerCase())){
    form.querySelector('p.warning').textContent='This team already exists in this group and year.'
    return
   }
   next.id=row.id||crypto.randomUUID()
  }
  if(directory){
   if(row.draft)next.draft=true
   if(dirty&&!window.confirm('This also saves your other pending dashboard changes. Continue?'))return
   const update=structuredClone(doc)
   if(i<0)update[k].unshift(next)
   else update[k][i]=next
   const controls=[...form.querySelectorAll('input,select,textarea,button')].filter(c=>!c.disabled)
   controls.forEach(c=>c.disabled=true)
   editor.oncancel=e=>e.preventDefault()
   try{
    await saveContent(update,form)
   }finally{
    editor.oncancel=null
    controls.forEach(c=>c.disabled=false)
   }
   return
  }
  if(one)doc.settings=next
  else if(i<0||duplicate)doc[k].unshift(next)
  else doc[k][i]=next
  editor.close();changed();draw()
 }
}
function manageTeams(){
 const state=(row,parent)=>{
  if(row.draft)return 'Draft · hidden'
  if(row.publish&&Date.parse(row.publish+':00+05:30')>Date.now())return 'Scheduled · '+row.publish.replace('T',' ')+' IST'
  if(parent&&(parent.draft||!parent.group||(parent.publish&&Date.parse(parent.publish+':00+05:30')>Date.now())))return 'Hidden until team is published'
  if(!parent&&!row.group)return 'Hidden · choose a group'
  if(doc.settings.maintenance)return 'Hidden during maintenance'
  return dirty?'Public after saving':'Published'
 }
 const sections=['Frontend','Backend']
 if(doc.team.some(t=>!t.group))sections.push('')
 const {count}=directoryDrafts()
 const blocked=doc.settings.maintenance?'Turn off maintenance mode to publish.':dirty?'Save pending changes before publishing.':''
 el.innerHTML+=`<div class="draft-bar"><div><strong>${count} ${count===1?'draft':'drafts'}</strong>
  <small>${blocked||'New teams and members stay private until you publish them together.'}</small></div>
  <button class="btn dark small" id="publish-drafts" ${blocked||!count?'disabled':''}>Publish drafts</button></div>`+
 sections.map(group=>{
  const units=doc.team.map((t,i)=>({t,i})).filter(({t})=>t.group===group)
  return `<section class="office-group"><div class="manage-bar"><h2>${groupTitle(group)}</h2>${group?`<button class="btn small dark" data-new-team="${group}" aria-label="Add team to ${groupTitle(group)}">Add team</button>`:''}</div>
  ${!group?'<p>Edit each team to choose a group. These records are hidden from the public page.</p>':''}
  ${units.map(({t,i},pos)=>{
   const roster=doc.members.map((m,j)=>({m,j})).filter(({m})=>m.teamId===t.id)
   return `<article class="paper office-unit"><small>${esc(t.year)} · ${state(t)}</small><h3>${esc(t.title)}</h3>
    ${t.image?`<img width="124" src="${esc(t.image)}" alt="">`:''}<p class="preserve">${esc(t.text)}</p>
    <div class="unit-buttons"><button data-edit="${i}">Edit team</button>${pos?`<button data-reorder="team" data-index="${i}" data-above="${units[pos-1].i}">Move up</button>`:''}
    ${!roster.length?`<button data-remove="${i}">Remove team</button>`:''}</div>
    <div class="unit-members"><strong>Members (${roster.length})</strong><button class="btn dark small" data-new-person="${i}">Add member</button></div>
    ${roster.map(({m,j},n)=>`<div class="record">
     <div class="office-person">${m.image?`<img src="${esc(m.image)}" alt="">`:''}<div><strong>${esc(m.name)}</strong><small>${esc([m.role,state(m,t)].filter(Boolean).join(' · '))}</small></div></div>
     <div><button data-person-edit="${j}">Edit</button>${n?`<button data-reorder="members" data-index="${j}" data-above="${roster[n-1].j}">Move up</button>`:''}<button data-person-remove="${j}">Remove</button></div>
    </div>`).join('')}</article>`
  }).join('')||'<p>No teams added yet.</p>'}</section>`
 }).join('')
}
function manage(){
 if(section==='settings'){
  el.innerHTML+=`<section class="paper"><h2>${esc(doc.settings.headline+' '+doc.settings.accent)}</h2><p>${esc(doc.settings.intro)}</p><p>Applications · ${esc(doc.settings.recruitment)}<br>Maintenance mode · ${doc.settings.maintenance?'On':'Off'}</p><button class="btn dark small" data-edit="-1">Edit site settings</button></section>`
  return
 }
 el.innerHTML+=`<div class="manage-bar"><input id="match" type="search" placeholder="Filter records" aria-label="Filter records"><button data-edit="-1" class="btn dark small">Add new</button></div><div id="records"></div>`
 const drawRows=()=>{
  const list=doc[section]
  $('#records').innerHTML=list.map((r,i)=>{
   if(!Object.values(r).join(' ').toLowerCase().includes($('#match').value.toLowerCase()))return ''
   const status=r.draft?'Draft':r.publish&&Date.parse(r.publish+':00+05:30')>Date.now()?'Scheduled':r.until&&Date.parse(r.until+':00+05:30')<=Date.now()?'Expired':'Published on save'
   return `<article class="record"><div><strong>${esc(r.title)}</strong><small>${esc([r.year,r.name,r.date,r.category,r.type,r.album,r.sample&&'Example',status].filter(Boolean).join(' · '))}</small></div><div><button data-edit="${i}">Edit</button>${section==='events'?`<button data-duplicate="${i}">Duplicate</button>`:''}${i?`<button data-up="${i}">Move up</button>`:''}<button data-remove="${i}">Remove</button></div></article>`
  }).join('')||'<p>No records here yet.</p>'
 }
 $('#match').oninput=drawRows;drawRows()
}
async function uploadImage(file,preview){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP image.')
 let source
 try{source=await createImageBitmap(file)}catch{throw Error('Cannot read this image. Try a different file.')}
 const canvas=document.createElement('canvas')
 try{
  const scale=Math.min(2000/Math.max(source.width,source.height),1)
  canvas.width=Math.max(1,Math.round(source.width*scale))
  canvas.height=Math.max(1,Math.round(source.height*scale))
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height)
 }finally{source.close()}
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.87))
 if(!blob||blob.size>8388608)throw Error('Choose a smaller image. The processed file must be under 8 MB.')
 if(preview)preview(blob)
 const item=await api('/api/upload?name='+encodeURIComponent(file.name),'POST',blob,true)
 data.media.unshift(item)
 return item
}
function bindImageFields(form){
 const apply=form.querySelector('.dialog-actions .btn')
 let pending=0
 for(const picker of form.querySelectorAll('.image-picker')){
  const find=s=>picker.querySelector(s)
  const select=find('select'),file=find('input'),pick=find('.pick-image'),clear=find('.clear-image')
  const img=find('img'),empty=find('.image-thumb span'),tip=find('small')
  function preview(url){
   img.hidden=!url
   empty.hidden=!!url
   empty.textContent='No image'
   if(url)img.src=url
   else img.removeAttribute('src')
  }
  img.onerror=()=>{img.hidden=true;empty.hidden=false;empty.textContent='No preview'}
  function refresh(message='',failed=false){
   preview(select.value)
   clear.hidden=!select.value
   tip.classList.toggle('warning',failed)
   tip.textContent=message
  }
  refresh()
  select.onchange=()=>refresh()
  clear.onclick=()=>{select.value='';refresh();pick.focus()}
  pick.onclick=()=>file.click()
  file.onchange=async()=>{
   const chosen=file.files[0]
   if(!chosen)return
   let localURL=''
   pending++
   pick.disabled=select.disabled=clear.disabled=file.disabled=apply.disabled=true
   picker.setAttribute('aria-busy','true')
   tip.classList.remove('warning')
   tip.textContent='Uploading…'
   try{
    const item=await uploadImage(chosen,blob=>{
     localURL=URL.createObjectURL(blob)
     preview(localURL)
    })
    const url='/media/'+item.id
    for(const library of form.querySelectorAll('.image-picker select')){
     library.add(new Option(item.name,url),1)
    }
    select.value=url
    refresh('Uploaded and selected')
   }catch(err){
    refresh(err.message||'Upload failed. Try again.',true)
   }finally{
    if(localURL)URL.revokeObjectURL(localURL)
    file.value=''
    picker.removeAttribute('aria-busy')
    pick.disabled=select.disabled=clear.disabled=file.disabled=false
    apply.disabled=--pending>0
    }
  }
 }
}
function media(){
 el.innerHTML+=`<div class="paper"><h3>Upload public images</h3><p>Select JPG, PNG or WebP images. Images are resized to 2000 pixels and converted to WebP. Only upload material intended for the public website.</p><input id="upload" type="file" accept="image/png,image/jpeg,image/webp" multiple><p role="status" id="upload-status"></p></div><div id="files"></div>`
 function list(){
  $('#files').innerHTML=data.media.map(m=>`<article class="record">${m.type.startsWith('image/')?`<img src="/media/${m.id}" alt="">`:''}<div><a href="/media/${m.id}" target="_blank" rel="noopener">${esc(m.name)}</a><small>${Math.ceil(m.size/1024)} KB · ${when(m.created)}</small></div><button data-copy="${m.id}">Copy URL</button></article>`).join('')
 }
 list()
 $('#upload').onchange=async ev=>{
  const field=ev.target,tip=$('#upload-status')
  field.disabled=true
  try{
   for(const f of field.files){
    tip.textContent='Uploading '+f.name
    await uploadImage(f)
    if(section==='media')list()
   }
   tip.textContent='Saved. You can now select these files in the editor.'
  }catch(e){tip.textContent=e.message}finally{field.disabled=false;field.value=''}
 }
}
async function inbox(){
 const id=++requests
 el.innerHTML+=`<div class="manage-bar"><select id="inboxFilter" aria-label="Filter inbox">${['All','Pitches','Unread','Read','Replied','Archived'].map(t=>`<option ${t===status?'selected':''}>${t}</option>`).join('')}</select><button data-go="inbox">Refresh</button></div><div id="messages">Loading messages…</div>`
 try{
  const res=await api('/api/contact?before='+pageBefore+'&status='+encodeURIComponent(status))
  if(section!=='inbox'||requests!==id)return
  $('#inboxFilter').onchange=e=>{status=e.target.value;pageBefore='';draw()}
  $('#messages').innerHTML=res.items.map(m=>`<article class="paper"><small>${esc(m.topic)} · ${when(m.createdAt)} IST</small><h3>${esc(m.name)}</h3><a href="mailto:${encodeURIComponent(m.email)}">${esc(m.email)}</a><p class="preserve">${esc(m.content)}</p><select data-message="${esc(m.id)}" aria-label="Message status">${['Unread','Read','Replied','Archived'].map(t=>`<option ${m.status===t?'selected':''}>${t}</option>`).join('')}</select></article>`).join('')||'<p>No messages in this view.</p>'
  if(res.next){$('#messages').insertAdjacentHTML('beforeend','<button id="older" class="btn dark small">Older messages</button>');$('#older').onclick=()=>{pageBefore=res.next;draw()}}
  $$('[data-message]').forEach(b=>b.onchange=async()=>{
   b.disabled=true
   try{await api('/api/admin','PATCH',{id:b.dataset.message,status:b.value});data.counts=(await api('/api/admin')).counts;draw()}catch(e){errorBox(e);b.disabled=false}
  })
 }catch(e){if(section==='inbox')$('#messages').textContent=e.message}
}
function backup(){
 el.innerHTML+=`<section class="paper"><h3>Website content</h3><p>Download settings and all current lists, including drafts and unsaved edits. This JSON file refers to existing media in this site. It excludes media files, analytics and private inbox messages.</p><button class="btn dark small" id="export">Download backup</button></section><section class="paper"><h3>Restore content</h3><p>Choose a JSON backup from this site. Review the restored lists before clicking Save changes.</p><input type="file" accept=".json" id="restore"></section>`
 $('#export').onclick=()=>{
  const a=document.createElement('a');a.download='club-content-'+new Date().toISOString().slice(0,10)+'.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 $('#restore').onchange=async e=>{
  try{
   const file=e.target.files[0]
   if(!file)return
   if(file.size>1500000)throw Error('Backup exceeds 1.5 MB.')
   const value=JSON.parse(await file.text())
   const validated=await api('/api/admin?validate=1','PUT',{doc:value,revision:data.revision})
   ask('Load backup?','This will replace unsaved edits. Nothing changes online until you save.','Load backup',()=>{doc=validated.doc;changed();activate('overview')})
  }catch(err){errorBox(err)}
 }
}
function draw(){
 el.innerHTML=`<small class="eyeline">GITAM · Club office</small><h1>${esc(display(section))}</h1>`
 if(section==='overview'){
  const stats=[['events','Events',doc.events.length],['inbox','Unread',data.counts.find(i=>i.status==='Unread')?.total||0],['media','Media files',data.media.length],['metrics','Home views',data.metrics.find(r=>r.key==='home')?.visits||0]]
  el.innerHTML+=`<div class="overview">${stats.map(([k,label,n])=>`<button data-go="${k}"><b>${n}</b>${label}</button>`).join('')}</div><section class="paper"><h3>Publish a club update</h3><p>For teams and members, save each draft and use Publish drafts in Teams &amp; members. For other sections, clear the draft checkbox, apply your edits and save changes in the upper bar.</p><div class="office-calls">${route('events','Manage events')}${route('settings','Recruitment & homepage')}${route('notices','Announcements')}</div></section>`
  if(doc.events.some(r=>r.sample))el.innerHTML+=`<section class="paper"><h3>Example events</h3><p>These listings are labelled and cannot accept registrations. Remove them when your calendar is ready.</p><button id="samples">Remove all examples</button></section>`
 }else if(section==='media')media()
 else if(section==='metrics'){
  const total=prefix=>data.metrics.filter(m=>m.key.startsWith(prefix)).reduce((a,b)=>a+b.visits,0)
  el.innerHTML+=`<p>All-time page opens and outbound clicks. Counts include repeat visits and do not confirm completed registrations.</p><h3>${total('event:')} event views · ${total('register:')} registration clicks</h3>`+data.metrics.map(m=>`<div class="record"><strong>${esc(m.key.replace('register:','Registration · ').replace('event:','Event · '))}</strong><b>${m.visits}</b></div>`).join('')
 }else if(section==='inbox')inbox()
 else if(section==='backup')backup()
 else if(section==='team')manageTeams()
 else manage()
}
$('#nav-toggle').onclick=()=>$('#office').classList.toggle('nav-open')
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('button')
 if(!b||saving)return
 const d=b.dataset
 if('close'in d)editor.close()
 if('go'in d){pageBefore='';activate(d.go)}
 if('edit'in d)edit(section,+d.edit)
 if(b.id==='publish-drafts')reviewDrafts()
 if('newTeam'in d)edit('team',-1,false,{group:d.newTeam})
 if('newPerson'in d)edit('members',-1,false,{teamId:doc.team[+d.newPerson].id})
 if('personEdit'in d)edit('members',+d.personEdit)
 if('personRemove'in d)ask('Remove member?',doc.members[+d.personRemove].name,'Remove',()=>{doc.members.splice(+d.personRemove,1);changed();draw()})
 if('reorder'in d){
  const rows=doc[d.reorder],i=+d.index,j=+d.above
  ;[rows[i],rows[j]]=[rows[j],rows[i]]
  changed();draw()
 }
 if('duplicate'in d)edit(section,+d.duplicate,true)
 if('up'in d){const list=doc[section],i=+d.up;[list[i-1],list[i]]=[list[i],list[i-1]];changed();draw()}
 if('remove'in d)ask('Remove this entry?',doc[section][+d.remove].title,'Remove',()=>{doc[section].splice(+d.remove,1);changed();draw()})
 if(b.id==='samples')ask('Remove all examples?','Real events will stay in the calendar.','Remove examples',()=>{doc.events=doc.events.filter(e=>!e.sample);changed();draw()})
 if('copy'in d){try{await navigator.clipboard.writeText(location.origin+'/media/'+d.copy);b.textContent='Copied'}catch{b.textContent='/media/'+d.copy}}
})
async function saveContent(update,editForm){
 if(saving)return
 saving=true;$('#publish').disabled=true;msg('Saving…')
 try{
  const res=await api('/api/admin','PUT',{revision:data.revision,doc:update})
  if(editForm)editor.close()
  doc=res.doc;data.revision=res.revision;dirty=false;msg('Saved');draw()
  try{localStorage.setItem('club-saved',String(res.revision))}catch{}
 }catch(e){
  if(dirty)changed()
  else msg('Could not save')
  if(editForm)editForm.querySelector('p.warning').textContent=e.message
  else errorBox(e)
 }finally{saving=false}
}
$('#publish').onclick=()=>{if(dirty)saveContent(doc)}
window.addEventListener('beforeunload',ev=>{if(dirty){ev.preventDefault();ev.returnValue=true}})
api('/api/admin').then(res=>{data=res;doc=data.doc;msg('Saved');nav();activate(location.hash==='#team'?'team':'overview')}).catch(e=>{msg('Unavailable');el.textContent=e.message})
})();
