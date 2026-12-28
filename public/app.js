(()=>{

'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const escapeText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const star=Array.from({length:6},(_,i)=>`<path fill="currentColor" d="M44 0h12v100H44z" transform="rotate(${i*30} 50 50)"/>`).join('')
$('.burst').innerHTML=star
const band=['Founder Talks','Pitch Nights','Workshops','Startup Challenges','Networking','Ideathons'].map(t=>`<svg viewBox="0 0 100 100">${star}</svg>${t}`).join('')
$('#belt').innerHTML=`<div>${band.repeat(2)}</div>`.repeat(2)
let slide=0
function changeSlide(step){
 slide=(slide+step+3)%3
 $$('#backdrop img').forEach((img,i)=>img.classList.toggle('active',i===slide))
 $('.slide-indicator b').textContent=`0${slide+1}`
 $('.slide-indicator i').style.transform=`translateX(${slide*100}%)`
}
$('.controls .prev').onclick=()=>changeSlide(-1)
$('.controls .next').onclick=()=>changeSlide(1)
function menu(open){$('#nav').classList.toggle('open',open);$('.menu').setAttribute('aria-expanded',open)}
$('.menu').onclick=()=>menu(!$('#nav').classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('.menu')) menu(false)})
const modal=$('#modal')
function show(html,light=false){
 modal.classList.toggle('lightbox',light)
 $('#body').innerHTML=html
 if(!modal.open)modal.showModal()
 $('.close').focus({preventScroll:true})
 modal.scrollTop=0
}
function panel(kicker,title,content,img=''){
 show(`${img}<div class="inside"><div class="label">${escapeText(kicker)}</div><h2 id="title">${escapeText(title)}</h2>${content}</div>`)
}
$('.close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal&& !$('#body').contains(e.target)){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}}


const {doc,slug,preview,view}=JSON.parse($('#club-state').dataset.config)
const {settings:S}=doc, esc=escapeText, now=()=>Date.now()
const btn=(url,text,extra='')=>url?`<a class="btn dark small" href="${esc(url)}" ${url.startsWith('https:')?'target="_blank" rel="noopener noreferrer"':''} ${extra}>${esc(text)}</a>`:''
const head=(label,title)=>`<div class="label">${esc(label)}</div><h2>${esc(title)}<span>.</span></h2>`
const image=(src,alt='')=>src?`<img loading="lazy" src="${esc(src)}" alt="${esc(alt)}">`:''
const opts=(names,all='')=>[...(all?['']:[]),...new Set(names.filter(Boolean))].map(n=>`<option value="${esc(n)}">${esc(n||all)}</option>`).join('')
const metric=k=>{if(!preview)fetch('/api/count?key='+encodeURIComponent(k),{method:'POST',keepalive:true}).catch(()=>{})}
const matching=(row,q)=>Object.values(row).join(' ').toLowerCase().includes(q.trim().toLowerCase())
const start=e=>Date.parse(e.date+'T'+e.time+':00+05:30')
const past=e=>now()>=start(e)+Number(e.minutes)*60000
const dateText=d=>new Date(d+'T12:00:00+05:30').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})
const label=e=>e.sample?'Example':past(e)?'Completed':start(e)<=now()?'Ongoing':e.closed||(e.deadline&&Date.parse(e.deadline+':00+05:30')<=now())?'Registration closed':e.url?'Register now':'Coming soon'
const eventURL=e=>'/events/'+e.slug
const eventLink=e=>preview?'#preview-'+e.slug:eventURL(e)
const events=doc.events.sort((a,b)=>start(a)-start(b))
const next=events.filter(e=>!past(e))
const cover=e=>e.image||S.hero||'/assets/stage.webp'
const photos=[S.hero||'/assets/stage.webp',S.hero2||S.hero||'/assets/club3.webp',S.hero3||S.hero||'/assets/club2.webp']
$$('#backdrop img').forEach((el,i)=>el.src=photos[i])
if(S.logo)$$('.brand img').forEach(el=>el.src=S.logo)
$('h1').firstChild.nodeValue=S.headline
$('h1 em').firstChild.nodeValue=''
$('h1 em span').firstChild.nodeValue=S.accent
$('.hero p').textContent=S.intro
$('.eyebrow').textContent=S.campus.toUpperCase()
$('#about p').textContent=S.about
$('#about p+p').remove()
$('#about figure img').src=S.aboutPhoto||photos[1]
$('#location').textContent=S.campus+' · Entrepreneurs Club'
const contactLinks=[['Instagram',S.instagram],['LinkedIn',S.linkedin],['WhatsApp',S.whatsapp],['Email',S.email?'mailto:'+S.email:'']].filter(([,u])=>u)
$('#social').innerHTML=contactLinks.map(([t,u])=>`<a href="${esc(u)}" rel="noopener" target="_blank">${t}</a>`).join('<br>')
$('.contact-meta').innerHTML=`<strong>Find us on campus</strong>${esc(S.campus)}`
$('.contact-meta+.contact-meta').innerHTML=$('#social').innerHTML
const notices=doc.notices.map(n=>n.link?`<a href="${esc(n.link)}">${esc(n.title)}</a>`:esc(n.title))
if(preview)notices.unshift('Owner preview · Includes drafts and scheduled content')
$('#notice').hidden=!notices.length
$('#notice').innerHTML=notices.join(' · ')

const lineup=next.slice(0,3)
$('#home-list').innerHTML=lineup.map(e=>`<li><a class="preview-event" href="${eventLink(e)}">
 <time datetime="${e.date}T${e.time}:00+05:30"><span aria-hidden="true">${e.date.slice(-2)}<small>${dateText(e.date).split(' ')[1]}</small></span><span class="sr">${dateText(e.date)}</span></time>
 ${image(cover(e))}
 <span class="preview-copy"><strong>${esc(e.title)}</strong><span>${e.time} IST · ${esc(e.place)}${e.sample?' · Example':''}</span></span>
 <span class="preview-fee">${esc(e.fee||'Free')}</span><span class="preview-action">View details</span></a></li>`).join('')||'<li class="no-upcoming">No upcoming events yet. Check back soon.</li>'
const feature=next.find(e=>e.featured&&start(e)>now())
if(feature)$('#featured').innerHTML=`<a href="${eventLink(feature)}"><span>${feature.sample?'Featured example':'Featured event'} · ${esc(feature.title)}</span><span data-clock="${start(feature)}"></span></a>`
function clocks(){
 $$('[data-clock]').forEach(el=>{
 const remaining=Math.ceil((+el.dataset.clock-now())/1000)
 el.textContent=remaining>0?`Starts in ${Math.floor(remaining/86400)}d ${Math.floor(remaining%86400/3600)}h ${Math.floor(remaining%3600/60)}m ${remaining%60}s`:'Started'
 })
}
clocks();setInterval(clocks,1000)
let filter='up'
$('#category').innerHTML=opts(events.map(e=>e.category),'All categories')
function listing(){
 const previous=filter==='past'
 $$('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter))
 const filtered=events.filter(e=>past(e)===previous&&(!$('#category').value||e.category===$('#category').value)&&matching(e,$('#event-q').value))
 if(previous)filtered.reverse()
 $('#list').innerHTML=filtered.length?`<table><thead><tr><th>Event</th><th>Date &amp; time (IST)</th><th>Venue</th><th>Entry</th><th>Status</th></tr></thead><tbody>${filtered.map(e=>`<tr><td><a class="event-name" href="${eventLink(e)}">${image(cover(e))}<strong>${esc(e.title)}</strong></a></td><td data-field="When">${dateText(e.date)} · ${e.time}</td><td data-field="Where">${esc(e.place)}</td><td data-field="Entry">${esc(e.fee||'Free')}</td><td>${label(e)==='Register now'?registerButton(e):`<a class="btn dark small" href="${eventLink(e)}">${label(e)}</a>`}</td></tr>`).join('')}</tbody></table>`:'<p>No events match this selection.</p>'
 $$('#list tr').forEach(row=>row.onclick=ev=>{if(!ev.target.closest('a'))row.querySelector('a')?.click()})
}
$('#category').onchange=$('#event-q').oninput=listing
$$('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;listing()})
function registerButton(e){
 if(label(e)!=='Register now')return '<button class="btn small" type="button" disabled aria-describedby="reg-reason">Register</button>'
 return btn(e.url,'Register','data-track="register:'+e.slug+'"')
}
async function shareEvent(title,url){
 if(navigator.share){
  try{await navigator.share({title,url});return}
  catch(error){if(error.name==='AbortError')return}
 }
 try{
  await navigator.clipboard.writeText(url)
  const status=$('#share-status')
  status.textContent='Event link copied'
  setTimeout(()=>{status.textContent=''},3000)
 }catch{
  panel('Share event',title,'<p>Copy this link to share the event.</p><input id="share-url" aria-label="Event link" readonly value="'+esc(url)+'">')
  $('#share-url').select()
 }
}
function showEvent(e){
 const url=location.origin+eventURL(e),ended=past(e),status=label(e)
 const album=doc.gallery.filter(p=>p.event===e.slug)
 $('#event-detail').innerHTML=`<a class="return" href="#events">All events</a><div class="event-layout"><article>
 ${head(e.category+(status==='Register now'?'':' · '+status),e.title)}<p class="lines">${esc(e.description)}</p>
 ${[['Speakers',e.speakers],['Partners',e.sponsors],['Results',e.results],['Recap',e.recap]].map(([t,v])=>v?`<h3>${t}</h3><p class="lines">${esc(v)}</p>`:'').join('')}
 <div class="event-actions"><button type="button" class="btn small" id="share"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m-5 5 5-5 5 5M5 12H4v9h16v-9h-1"/></svg>Share</button>${registerButton(e)}</div>
 ${status==='Register now'?'':'<p id="reg-reason">'+(e.sample?'Example event. Registration is unavailable.':status==='Coming soon'?'Registration opens soon.':'Registration is closed.')+'</p>'}
 <span role="status" id="share-status"></span></article>
 <aside>${image(cover(e),e.title)}<div class="event-info"><strong>${dateText(e.date)} · ${e.time} IST</strong><p>${esc(e.place)} · ${esc(e.fee||'Free')}<br>${esc(e.eligibility)}</p>
 ${!ended&&start(e)>now()?`<p data-clock="${start(e)}"></p>`:''}
 ${!e.sample&&e.deadline&&!ended?`<p>Registration deadline · ${dateText(e.deadline.split('T')[0])}, ${e.deadline.slice(11)} IST</p>`:''}</div></aside></div>
 ${album.length?`<h3>Event photos</h3><div class="tiles">${album.map(p=>image(p.image,p.title)).join('')}</div>`:''}`
 clocks()
 $('#share').onclick=()=>shareEvent(e.title,url)
}
function entry(title,body,img='',link='',action='Learn more'){
 return `<article>${image(img)}<h3>${esc(title)}</h3><p class="lines">${esc(body)}</p>${btn(link,action)}</article>`
}
function highlights(type){
 const entries=doc.highlights.filter(r=>r.type===type)
 if(!entries.length)return ''
 const title=({Impact:'Our impact',Speakers:'Previous speakers',Partners:'Our partners',Testimonials:'Student voices'})[type]||type
 return `<section class="group"><h3>${title}</h3><div class="tiles ${type==='Impact'?'stats':''}">${entries.map(r=>entry(type==='Impact'?r.value:r.title,[type==='Impact'?r.title:r.value,r.text].filter(Boolean).join('\n'),r.image,r.link)).join('')}</div></section>`
}
const faq=doc.faqs.map(f=>`<details><summary>${esc(f.title)}</summary><p>${esc(f.text)}</p></details>`).join('')
$('#home-more').innerHTML=highlights('Impact')+`<section class="launch"><div><div class="label">For student founders</div><h2>Have an idea?</h2><p>Tell us what you’re working on and how the club can help.</p><div class="tools">${btn('#pitch','Pitch your idea')}</div></div>${image(S.aboutPhoto||photos[1])}</section>`+highlights('Speakers')+highlights('Partners')+highlights('Testimonials')+(doc.posts.length?`<section class="group"><h3>From Instagram</h3><div class="tiles">${doc.posts.map(r=>entry(r.title,'',r.image,r.link,'View post')).join('')}</div></section>`:'')+(faq?`<section class="group faq"><h3>Common questions</h3>${faq}</section>`:'')
$('#recognition').innerHTML=head('Club achievements','Wall of fame')+(highlights('Wall of fame')||'<p>Competition results and member achievements will appear here.</p>')+btn('#events','Browse events')
$('#startups').innerHTML=head('Student founders','Campus startups')+`<div class="tiles">${doc.startups.map(r=>entry(r.title,[r.category,r.founders,r.stage,r.text,r.jobs&&'Open positions · '+r.jobs].filter(Boolean).join('\n'),r.image,r.link,'Visit startup')).join('')||'<p>Want to feature your startup here? Send us a short introduction.</p>'}</div>`+btn('#pitch','Submit your idea')



const teams=doc.team.filter(t=>t.group)
const years=[...new Set(teams.map(r=>r.year))].sort().reverse()
const tenure=$('#tenure')
tenure.innerHTML=opts(years)
tenure.hidden=!years.length
function teamCard(t){
  const roster=doc.members.filter(m=>m.teamId===t.id)
  return `<article class="club-unit">
   ${t.image?`<img class="unit-photo" src="${esc(t.image)}" alt="${esc(t.title)} team" loading="lazy">`:''}
   <div class="unit-intro"><h4>${esc(t.title)}</h4><p class="lines">${esc(t.text)}</p></div>
   ${roster.length?`<ul class="roster" aria-label="${esc(t.title)} members">${roster.map(m=>{
    const initials=m.name.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('').toUpperCase()
    return `<li>${m.image?image(m.image):`<span class="monogram" aria-hidden="true">${esc(initials)}</span>`}
     <div><strong>${esc(m.name)}</strong>${m.role?`<small>${esc(m.role)}</small>`:''}
     ${m.text?`<p class="lines">${esc(m.text)}</p>`:''}
     ${m.link?`<a href="${esc(m.link)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(m.name)} on LinkedIn">LinkedIn ↗</a>`:''}</div></li>`
   }).join('')}</ul>`:''}
  </article>`
 }
function renderTeams(){
 const current=teams.filter(t=>t.year===tenure.value)
 for(const [group,target] of [['Frontend','#front-teams'],['Backend','#back-teams']]){
  const list=current.filter(t=>t.group===group)
  $(target).innerHTML=list.map(teamCard).join('')||'<p class="team-empty">Team introductions coming soon.</p>'
 }
}
tenure.onchange=renderTeams
renderTeams()
let teamRequest=0
async function refreshDirectory(){
 if(preview||$('#team').hidden)return
 const request=++teamRequest
 try{
  const result=await fetch('/api/teams',{cache:'no-store'})
  if(!result.ok)return
  const directory=await result.json()
  if(request!==teamRequest||!Array.isArray(directory.team)||!Array.isArray(directory.members))return
  if(JSON.stringify(directory.team)===JSON.stringify(doc.team)&&JSON.stringify(directory.members)===JSON.stringify(doc.members))return
  const prior=tenure.value,latest=prior===years[0]
  doc.team=directory.team
  doc.members=directory.members
  teams.splice(0,teams.length,...doc.team.filter(t=>t.group))
  years.splice(0,years.length,...[...new Set(teams.map(r=>r.year))].sort().reverse())
  tenure.innerHTML=opts(years)
  tenure.hidden=!years.length
  if(!latest&&years.includes(prior))tenure.value=prior
  renderTeams()
 }catch{ /* Keep the last successfully loaded public directory while offline. */ }
}
window.addEventListener('focus',refreshDirectory)
window.addEventListener('pageshow',e=>{if(e.persisted)refreshDirectory()})
window.addEventListener('storage',e=>{if(e.key==='club-saved')refreshDirectory()})
let current=0,album=[]
function gallery(index){
 current=(index+album.length)%album.length
 const p=album[current]
 show(`<img alt="${esc(p.title)}" src="${esc(p.image)}"><div class="footnote"><h2 id="title">${esc(p.title)}</h2><button class="circle prev" aria-label="Previous image"></button><button class="circle next" aria-label="Next image"></button></div>`,true)
 $('#modal .prev').onclick=()=>gallery(current-1);$('#modal .next').onclick=()=>gallery(current+1)
}
$('#albums').innerHTML=opts(doc.gallery.map(r=>r.album),'All albums')
function pictures(){
 album=doc.gallery.filter(p=>!$('#albums').value||p.album===$('#albums').value)
 $('#photos').innerHTML=album.map((r,i)=>`<button aria-label="View ${esc(r.title)}" data-photo="${i}">${image(r.image,r.title)}</button>`).join('')||'<p>New photos coming soon.</p>'
 $('#credit').textContent=album.some(p=>p.illustration)?'Includes illustrative photos.':''
 $$('[data-photo]').forEach(b=>b.onclick=()=>gallery(+b.dataset.photo))
}
$('#albums').onchange=pictures;pictures()
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')menu(false)
 if(modal.open&&modal.classList.contains('lightbox')){
 if(e.key==='ArrowLeft')gallery(current-1)
 if(e.key==='ArrowRight')gallery(current+1)
 }
})
const group=$('.programmes')
group.querySelector('div').innerHTML=doc.initiatives.map((r,i)=>`<details name="initiative" ${!i?'open':''}><summary>${esc(r.title)}</summary><p class="lines">${esc(r.text)}</p></details>`).join('')||'<p>Our next programme will be announced here.</p>'
group.querySelector('img').src=doc.initiatives[0]?.image||photos[2]
$$('.programmes details').forEach((el,i)=>el.ontoggle=()=>{if(el.open)group.querySelector('img').src=doc.initiatives[i].image||photos[2]})
const recruit=S.recruitment==='Open'&&S.form
$('#join-page').innerHTML=head('Recruitment · '+S.recruitment,'Join the club')+`<p class="lines">${esc(S.recruitText)}</p>`+(recruit?`<p>${S.closes?'Apply by '+dateText(S.closes.slice(0,10))+' · '+S.closes.slice(11)+' IST':''}</p>`+btn(S.form,'Open application form','data-track="recruitment"'):`<p>${S.recruitment==='Closed'?'This round has ended.':'Applications will open soon.'} Follow the club for updates.</p>`+btn(S.instagram,'Visit Instagram'))+`<div class="tiles">${teams.filter(r=>r.year===years[0]).map(r=>entry(r.title,r.text)).join('')}</div>`+btn('#contact','Ask a question')
$('#links').innerHTML=head(S.campus,'Club links')+`<div class="linkstack">${recruit?btn(S.form,'Apply to the club','data-track="recruitment"'):btn('#join','Recruitment updates')}${next.map(e=>btn(eventLink(e),(e.sample?'Example · ':'')+e.title)).join('')}${doc.links.map(r=>btn(r.link,r.title)).join('')}${btn('#pitch','Pitch your idea')}${contactLinks.map(([t,u])=>btn(u,t)).join('')}${btn('#contact','Contact us')}${btn('#home','Club homepage')}</div>`
$('#privacy').innerHTML=head('Website information','Privacy')+`<p>Contact forms and pitches store your name, email and submission in the club inbox for follow-up. Only the site administrator can open this inbox. Avoid sensitive information or confidential business details. Share a pitch deck only if you have permission.</p><p>The site counts page views and registration link clicks in aggregate. Those counters do not store visitor identifiers. The hosting provider may separately process technical logs.</p><p>Registration, recruitment, payments and social links may open other services with their own policies. For a correction or deletion request, contact the club.</p>`+btn('#contact','Contact the club')
$('#terms').innerHTML=head('Website information','Terms of use')+`<p>Check event dates, eligibility and fees with the organiser before registering. Example listings are for demonstration only. A form submission does not guarantee selection, funding or a seat at an event.</p><p>Only share material you have permission to submit. A private pitch is for review by the club and is not a request to publish it.</p><p>External registrations and payments are handled by the linked provider. Contact the organiser with questions about fees, refunds or schedule changes.</p>`+btn('#contact','Contact the club')
function navigate(){
 const key=location.hash.slice(1)||view||(slug?'preview-'+slug:'home')
 const selectedEvent=key.startsWith('preview-')?events.find(e=>e.slug===key.slice(8)):null
 const section=selectedEvent?'event-detail':key==='home'?'upcoming':key==='join'?'join-page':key
 const currentSection=$$('main>section').find(el=>el.id===section)||$('#upcoming')
 const home=currentSection.id==='upcoming'
 if(selectedEvent)showEvent(selectedEvent)
 $('header').classList.toggle('compact',!home)
 $('.ticker').hidden=!home
 $$('main>section').forEach(el=>el.hidden=el!==currentSection)
 for(const a of $$('nav a')){
  const on=a.hash==='#'+(home?'home':selectedEvent?'events':key)
  a.classList.toggle('current',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
 }
 if(modal.open)modal.close()
 menu(false)
 if(key==='events')listing()
 if(key==='team')refreshDirectory()
 const name=selectedEvent?.title||({join:'Join us',recognition:'Wall of fame',pitch:'Pitch your idea'})[key]||key[0]?.toUpperCase()+key.slice(1)
 document.title=(home?'':name+' | ')+'Entrepreneurs Club — '+S.campus
 metric(selectedEvent?'event:'+selectedEvent.slug:home?'home':key)
 window.scrollTo({top:0,behavior:'instant'})
}
function route(hash){
 if(hash==='#events'&&location.hash!=='#events'){
   filter='up';$('#event-q').value='';$('#category').value=''
 }
 if((slug||view)&&!preview){location.assign('/'+hash);return}
 if(location.hash!==hash)history.pushState(null,'',hash)
 navigate()
}
document.addEventListener('click',ev=>{
 const target=ev.target.closest('a,button')
 if(!target)return
 if(target.dataset.track)metric(target.dataset.track)
 if(target.hasAttribute('data-join')){route('#join');return}
 if(target.matches('a[href^="#"]')&&!ev.metaKey&&!ev.ctrlKey&&!ev.shiftKey&&!ev.altKey){ev.preventDefault();route(target.hash)}
})
window.addEventListener('popstate',navigate)
history.scrollRestoration='manual'
$('#top').onclick=()=>window.scrollTo({top:0,behavior:'smooth'})
$('#partner').onclick=()=>{if(view||slug){location.assign('/#contact');return}route('#contact');$('#enquiry').elements.topic.value='Partnerships';$('#another').click()}
$('#another').onclick=()=>{$('#thankyou').hidden=true;$('#enquiry').hidden=false;$('#enquiry').elements.name.focus({preventScroll:true})}
function setupForm(form,pitch=false){
 form.onsubmit=async ev=>{
  ev.preventDefault()
  const submit=form.querySelector('button'),fail=form.querySelector('[role=alert]'),done=form.nextElementSibling
  const old=submit.textContent
  let data=Object.fromEntries(new FormData(form))
  if(pitch)data={name:data.name,email:data.email,topic:'Startup pitch',content:['Department · '+data.department,'Startup · '+data.startup,'Stage · '+data.stage,'Problem\n'+data.problem,'Solution\n'+data.solution,'Support requested\n'+data.help,data.deck&&'Pitch deck · '+data.deck].filter(Boolean).join('\n\n')}
  fail.hidden=true
  if(preview){fail.hidden=false;fail.textContent='Submissions are disabled in preview.';return}
  submit.disabled=true;submit.textContent='Sending…'
  try{
   const res=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   const result=await res.json()
   if(!result.ok)throw Error(result.error||'Please try again.')
   form.reset();form.hidden=true;done.hidden=false;done.focus({preventScroll:true})
  }catch(error){fail.hidden=false;fail.textContent=error.message.startsWith('Check')?error.message:'Could not confirm delivery. Check your connection and try again.'}
  finally{submit.disabled=false;submit.textContent=old}
 }
}
setupForm($('#enquiry'));setupForm($('#pitchform'),true)
navigate()

})();
