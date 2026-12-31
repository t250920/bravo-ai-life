(()=>{'use strict';
const D=window.BRAVO_DECK,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const all=[...D.slides,...D.extras],byId=new Map(all.map(s=>[s.id,s]));
// Old links to the Space example now enter the regular lesson.
for(const s of D.slides)if(s.formerId)byId.set(s.formerId,s);
// A topic edition (another subject, same lessons) carries its own cover text and remembers its own place.
const E=D.edition||null,KEY='bravo-slide'+(E?'-'+E.key:''),EDITIONS=window.BRAVO_EDITIONS||[];
let current=null,optionalReturn=null,tocDay=1;
// Who may open which course (access.js). Without a roster, or opened from a folder, everything is open and nothing is asked.
const A=window.BRAVO_ACCESS||{state:{status:'off'},allows:()=>true,subscribe(){},start(){},refresh(){}};
const allowed=day=>A.allows(day),gated=()=>A.state.status==='checking'||A.state.status==='out';
// 'day': the course is the student's, but the teacher has not opened this lesson for the class yet (lessons open on the day they are taught)
const notYet=day=>!!A.why&&A.why(day)==='day';
// An extra example (examples.py: `ex`) shows when the teacher has opened it for the class (2026-11-29). Reference slides have no `ex`.
const exOpen=e=>!e.ex||(A.exampleOpen?A.exampleOpen(e.ex,e.day):allowed(e.day));
const firstOpen=()=>D.lessons.find(l=>allowed(l.day))||null;
// Today's lesson: the one the teacher opened last for the class (2026-12-08). Without one, the first open lesson.
const leadDay=()=>A.state.status==='in'&&A.lead?A.lead():0,todayOpen=()=>D.lessons.find(l=>l.day===leadDay())||firstOpen();

// A section is a run of consecutive slides that share a name inside one lesson.
const runs=[],runOf=new Map();
for(const s of D.slides){
 let r=runs[runs.length-1];
 if(!r||r.day!==s.day||r.name!==s.section){r={day:s.day,name:s.section,slides:[]};runs.push(r);}
 r.slides.push(s);runOf.set(s.id,r);
}
// An optional series is a former exercise kept whole: its slides follow each other
// with Next, and the last one returns to the lesson.
const seriesMap=new Map();
for(const e of D.extras){
 if(!e.series)continue;
 const key=e.day+'|'+e.series;
 if(!seriesMap.has(key))seriesMap.set(key,[]);
 seriesMap.get(key).push(e);
}
const matesOf=s=>s&&s.series?seriesMap.get(s.day+'|'+s.series):null;
const lessonOf=day=>D.lessons.find(l=>l.day===day);
const sectionsOf=day=>runs.filter(r=>r.day===day&&r.name!=='시작');
const courseNames=['','AI로 똑똑하게 일하기','AI 영상 놀이터','나에게 딱 맞는 AI 만들기'];
const copyIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>';
const doneIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function go(id){if(location.hash.slice(1)===id)render();else location.hash=id;}
let toastTimer;
function toast(t,ms){$('#toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',ms||2600);}
function saved(){try{return byId.get(localStorage.getItem(KEY));}catch(e){return null;}}

function copyBox(text,i,label,kind){
 return '<section class="prompt '+kind+'"><div class="prompt-head"><span>'+esc(label)+'</span><button class="copy" data-copy="'+i+'" aria-label="복사" title="복사">'+copyIcon+'</button></div><pre>'+esc(text)+'</pre></section>';
}
function checklist(items){
 return '<ul class="checks">'+items.map(c=>'<li><label><input type="checkbox"><span>'+esc(c)+'</span></label></li>').join('')+'</ul>';
}
// ‘Look here’ boxes over a result picture, numbered with the bullets under the title (looks.py · 2026-12-02).
// Shown in the teacher's view only until the user approves them for students (s.looksFor 'all').
const showLooks=s=>!!(s&&s.looks&&s.looks.length&&(s.looksFor==='all'||A.state.teacher));
const lookNos=s=>showLooks(s)?new Set(s.looks.map(b=>b[4])):new Set();
function placeLooks(img,layer,s){
 if(!img||!layer)return;
 if(!showLooks(s)||!img.naturalWidth){layer.innerHTML='';layer.hidden=true;return;}
 layer.hidden=false;layer.style.cssText='left:'+img.offsetLeft+'px;top:'+img.offsetTop+'px;width:'+img.offsetWidth+'px;height:'+img.offsetHeight+'px';
 layer.innerHTML=s.looks.map(([x0,y0,x1,y1,n])=>{return '<span class="look" style="left:'+x0*100+'%;top:'+y0*100+'%;width:'+(x1-x0)*100+'%;height:'+(y1-y0)*100+'%">'+'<b>'+n+'</b>'+'</span>';}).join('');
}
// The two thumbnail bounds below refer to the annotated 587 × 498 YouTube crop.
function practiceDrag(img){
 const field=document.createElement('div'),box=document.createElement('span'),status=document.createElement('p');
 field.className='drag-field';box.className='drag-box';box.hidden=true;
 status.className='drag-status';status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
 const frame=img.parentElement;
 frame.before(status);img.before(field);field.append(img,box);
 frame.querySelector('.image-open').classList.add('tr');
 img.draggable=false;
 let start=null;
 function say(count,hint){
  const text='연습 · '+count+'개 선택　'+hint;
  if(status.textContent!==text)status.textContent=text;
 }
 const point=e=>{
  const r=img.getBoundingClientRect(),limit=n=>Math.max(0,Math.min(1,n));
  return {x:limit((e.clientX-r.left)/r.width)*587,y:limit((e.clientY-r.top)/r.height)*498};
 };
 function retry(hint){start=null;box.hidden=true;say(0,hint);}
 retry('①에서 ②까지 끌어 보세요.');
 field.oncontextmenu=e=>e.preventDefault();
 img.onpointerdown=e=>{
  if(!e.isPrimary||start)return;
  const touch=e.pointerType==='touch';
  if(!touch&&(e.button!==2||!e.ctrlKey))return retry('Ctrl을 누르고 마우스 오른쪽 버튼을 눌러요.');
  const p=point(e);
  if(p.x>106||p.y>136)return retry('① 옆의 흰 여백에서 다시 시작해요.');
  img.setPointerCapture(e.pointerId);
  start={...p,id:e.pointerId,touch};box.hidden=true;
  say(0,'누른 채 두 번째 사진까지 끌어 보세요.');
 };
 img.onpointermove=img.onpointerup=e=>{
  if(!start||e.pointerId!==start.id)return;
  const {x,y,touch}=start,p=point(e),done=e.type==='pointerup';
  if(!touch&&!e.ctrlKey)return retry('마우스를 먼저 놓아야 해요. ①부터 다시 해 보세요.');
  const w=Math.max(0,p.x-x),h=Math.max(0,p.y-y);
  box.hidden=!w||!h;
  box.style.cssText='left:'+x/587*100+'%;top:'+y/498*100+'%;width:'+w/587*100+'%;height:'+h/498*100+'%';
  const n=w&&h&&p.x>79&&p.y>17?(p.y>314?2:1):0;
  if(done)start=null;
  if(n<2)say(n,done?'①부터 다시 두 번째 사진까지 끌어 보세요.':'누른 채 ②까지 더 끌어 보세요.');
  else if(done)say(2,touch?'성공! 다음 장으로 넘어가세요.':'성공! 이제 Ctrl을 놓으세요.');
  else say(2,touch?'이제 손가락을 떼세요.':'마우스 버튼을 먼저 놓으세요.');
 };
 img.onlostpointercapture=e=>{if(start?.id===e.pointerId)retry('①부터 다시 시작해요.');};
}
function fullStudio8(s){
 return s.day===8&&s.mediaType==='img'&&Array.isArray(s.focus8);
}
function figure(s){
 if(!s.media)return '';
 let inner,style='';
 if(s.mediaType==='video'||s.mediaType==='audio')inner='<'+s.mediaType+(s.videoPoster?' poster="'+esc(s.videoPoster)+'"':'')+' controls playsinline preload="metadata" src="'+esc(s.media)+'"></'+s.mediaType+'>';
 else{
  if(s.mediaW){
   const w=s.mediaW,cap=Math.min(w>1300?1240:1040,Math.round(w*(w<400?2.2:w<800?1.5:1.3)));
   style=' style="--mw:'+cap+'px;'+(s.media.startsWith('campaign/day05/')?'--photo-ratio:'+(w/s.mediaH)+';':'')+'aspect-ratio:'+w+'/'+s.mediaH+'"';
  }
  inner='<img id="slideImage" src="'+esc(s.media)+'" alt="'+esc(s.alt||s.title)+'"'+style+'><button class="image-open'+(s.zoomAt?' '+esc(s.zoomAt):'')+'" id="zoomButton">⛶ 크게 보기</button>'+(showLooks(s)?'<div class="looks" id="looks" aria-hidden="true" hidden></div>':'');
 }
 let html='<figure class="visual'+(s.refImage?' reference':'')+(s.fit?' fit':'')+(s.media.startsWith('campaign/day05/')?' day05-shot':'')+' '+esc(s.mediaType||'img')+'">';
 if(s.refImage)html+='<p class="ribbon">참고 화면 · 이 단계를 직접 찍은 화면이 아닙니다</p>';
 html+='<div class="frame">'+inner+'</div>';
 if(s.gif)html+='<button class="gif-toggle" id="gifToggle" aria-pressed="false">▶ 순서대로 재생</button>';
 if(s.note)html+='<figcaption>'+esc(s.note)+(s.source?' · <a target="_blank" rel="noopener" href="'+esc(s.source)+'">공식 도움말</a>':'')+'</figcaption>';
 return html+'</figure>';
}

function cover(){
 const first=todayOpen(),kept=saved(),last=kept&&allowed(kept.day)?kept:null,who=A.state.status==='in'?A.state:null;
 let html='<article class="slide cover"><span class="label">BRAVO AI LIFE</span><h1>한 장씩 보고,<br>그대로 따라 하세요.</h1><p class="cover-story">'+(E?esc(E.cover):'12번의 수업이 하나의 사업으로 이어집니다. 가상 러닝화 브랜드 <b>PACE 01</b>의 사업계획부터 광고, 고객 응대, 웹페이지까지 직접 만듭니다.')+'</p><div class="cover-actions">'+(first?'<button class="primary start" id="startButton">'+first.day+'차시 시작 →</button>':(who&&who.subjects.length?'<p class="cover-none">아직 열린 수업이 없습니다. 수업하는 날 선생님이 엽니다.</p><button class="resume" id="coverRetry">다시 확인하기</button>':'<p class="cover-none">아직 열린 수업이 없습니다. 선생님께 말씀해 주세요.</p>'));
 if(last&&last.number>1)html+='<button class="resume" id="resumeButton">이어서 보기 · '+last.day+'차시 '+last.number+'번째 장</button>';
 html+='</div>';
 if(who)html+='<p class="cover-who"><span><b>'+esc(who.name)+'</b> 님'+(who.subjects.length?' · 열린 과목 Bravo AI Life '+who.subjects.join(' · '):'')+'</span></p>';   // signing out is the top bar’s ‘로그아웃’ (2026-12-01 user: drop the button here)
 // 2026-11-29 (user: the first page has too much text): only the title, the one-line story, the start button and who is signed in.
 // The same lessons on another subject: one line of links, the current edition marked.
 if(EDITIONS.length>1)html+='<nav class="cover-editions" aria-label="주제 고르기"><b>주제 고르기</b>'+EDITIONS.map(x=>(x.key===(E?E.key:'pace')?'<span class="here">':'<a href="'+esc(x.href)+'">')+esc(x.name)+'<small>'+esc(x.scope)+'</small>'+(x.key===(E?E.key:'pace')?'</span>':'</a>')).join('')+'</nav>';
 html+='</article>';
 $('#stage').innerHTML=html;
 $('#location').textContent='한 장씩 따라 하는 AI 수업';$('#counter').textContent='여기서 시작하세요';$('#nextHint').textContent=first?first.day+'차시 · '+first.title:'';
 $('#prev').disabled=true;$('#next').disabled=!first;$('#next').textContent='수업 시작 →';$('#progress').style.width='0%';document.title='Bravo AI Life · 한 장씩 따라 하기'+(E?' · '+E.name:'');
 if(first)$('#startButton').onclick=()=>go(first.id);
 if($('#coverRetry'))$('#coverRetry').onclick=async()=>{
  const b=$('#coverRetry');b.disabled=true;b.textContent='확인하고 있습니다';
  await A.refresh();
  if(document.body.contains(b)){b.disabled=false;b.textContent='다시 확인하기';toast('아직 열리지 않았습니다.');}   // otherwise the cover was drawn again with the lesson
 };
 if($('#resumeButton'))$('#resumeButton').onclick=()=>go(last.id);
}

function chapter(s){
 const m=s.meta||{},secs=sectionsOf(s.day);
 let html='<article class="slide chapter'+(s.day===8?' pace8':'')+(s.media?' has-art':'')+'"><div class="ch-main"><p class="ch-kicker"><b>'+s.day+'차시</b><span>Bravo AI Life '+(m.course||'')+' · '+esc(courseNames[m.course]||'')+'</span>'+(m.date?'<span>'+esc(m.date)+'</span>':'')+'</p><h1>'+(s.day===8?esc(s.title).replace(' 비공개로 올리기',' <br><span>비공개로 올리기</span>'):esc(s.title))+'</h1>';
 if(s.text?.length)html+='<p class="ch-lead">'+esc(s.text[0])+'</p>';
 // Kept short on purpose: the story is on the map slide, the results on the closing slide, the order in the table of contents.
 if(m.goals?.length)html+='<section class="ch-goals"><h2>오늘 할 일</h2><ol class="goals">'+m.goals.map(g=>'<li>'+esc(g)+'</li>').join('')+'</ol></section>';
 if(s.day!==8) html+='<p class="ch-start"><button data-open-toc>오늘의 순서 보기<small>'+secs.length+'부분 · '+s.total+'장</small></button><span>아래 ‘다음’을 누르면 시작합니다</span></p>';
 html+='</div>';
 if(s.media)html+='<figure class="ch-art"><img src="'+esc(s.media)+'" alt=""></figure>';
 return html+'</article>';
}

// The map of the whole course: three courses, twelve lessons, one business.
// The map of the twelve lessons is only to look at: its rows do not open a lesson (2026-12-01 user: “여기 클릭 안되게해줘”).
function journeyMap(j){
 let html='<div class="journey'+(j.courses.length===1?' one':'')+'">';
 j.courses.forEach((name,c)=>{
  html+='<section class="j-course'+(c+1===j.course?' now':'')+'"><h2><small>Bravo AI Life '+(c+1)+'</small>'+esc(name)+'</h2><ol>';
  html+=j.stages.filter(st=>Math.ceil(st.day/4)===c+1).map(st=>'<li'+(st.day===j.day?' class="here"':allowed(st.day)?'':' class="locked"')+'><div class="j-item"><b>'+st.day+'</b><span>'+esc(st.name)+'<small>'+esc(st.tool)+'</small></span>'+(st.day===j.day?'<em>오늘</em>':'')+'</div></li>').join('');
  html+='</ol></section>';
 });
 return html+'</div>';
}

// Keep original links on the web. Offline, save exact local bytes even for
// file types Chrome normally previews (PNG and PDF).
function saveLocalAsset(event){
 const a=event.currentTarget;
 event.preventDefault();
 if(a.getAttribute('aria-busy')==='true')return;
 a.setAttribute('aria-busy','true');
 const loader=document.createElement('script');
 const finish=()=>{a.removeAttribute('aria-busy');loader.remove();};
 const fallback=()=>{
  finish();
  a.removeEventListener('click',saveLocalAsset);
  toast('한 번 더 눌러 파일을 열고 Ctrl + S로 저장하세요.',5500);
 };
 loader.onerror=fallback;
 loader.deliver=encoded=>{
  try{
   const binary=atob(encoded),bytes=new Uint8Array(binary.length);
   for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
   const name=decodeURIComponent(a.getAttribute('href').split('/').pop());
   const mime={png:'image/png',pdf:'application/pdf',zip:'application/zip',mp4:'video/mp4',jpg:'image/jpeg'}[name.split('.').pop().toLowerCase()];
   const url=URL.createObjectURL(new Blob([bytes],{type:mime}));
   const file=document.createElement('a');
   file.download=name;file.href=url;document.body.append(file);file.click();file.remove();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
   finish();
  }catch(e){fallback();}
 };
 loader.src=a.dataset.offline;
 document.head.append(loader);
}
// The poster activity uses a sample title and time. Edits stay in this tab.
let posterDraft=null;
function posterEditor(fields){
 const values=posterDraft||fields;
 return '<div class="poster-fields">'+['title','time'].map(k=>
  '<label>'+(k==='title'?'포스터 제목':'모임 시간')+
  '<input maxlength="26" type="text" autocomplete="off" data-poster="'+k+'" placeholder="'+esc(fields[k])+'" value="'+esc(values[k])+'"></label>'
 ).join('')+'<button type="button" id="posterReset">예시로 되돌리기</button></div>';
}
function bindPoster(fields,copies){
 const original=copies[0],pre=$('#stage .prompt pre');
 const inputs=$$('#stage input[data-poster]');
 function update(){
  const values={};
  for(const input of inputs)values[input.dataset.poster]=input.value.trim()||fields[input.dataset.poster];
  posterDraft={...values,series:current.series};
  copies[0]=original.replace(/“([^”]+)”/g,(match,value)=>{
   const key=Object.keys(fields).find(k=>fields[k]===value);
   return key?'“'+values[key]+'”':match;
  });
  pre.textContent=copies[0];
  more();
 }
 for(const input of inputs)input.addEventListener('input',update);
 $('#posterReset').onclick=()=>{
  for(const input of inputs)input.value=fields[input.dataset.poster];
  update();
 };
 update();
}
// Day 8. The practice stays on this page. Nothing is sent, stored or posted.
function labEight(lab){
 if(lab.mode==='edit')return '<section class="ytlab"><strong>제목 고치기 연습</strong><label>제목<input id="edit8" type="text" maxlength="100" value="'+esc(lab.value)+'"></label><p role="status"></p></section>';
 const rows=(lab.rows||[]).map(([key,value])=>'<div class="ytrow"><b>'+esc(key)+'</b><span>'+esc(value)+'</span></div>').join('');
 return '<section class="ytlab"><strong>'+esc(lab.label)+'</strong>'+rows+'</section>';
}
function bindEight(lab){
 const root=$('#stage .ytlab'), status=root.querySelector('[role=status]');
 const say=(text,ok)=>{status.textContent=text;status.className=ok?'ytgood':'ytnote';more();};
 if(lab.mode==='edit'){
  const field=$('#edit8');
  field.oninput=()=>{
   const t=field.value.trim(),ok=t.includes('러닝화')&&t.includes('PACE 01')&&!/1위|최고|무조건|보장/.test(t);
   say(ok?'러닝화와 제품 이름이 함께 보여요. 소리 내어 읽어 보세요.':!t.includes('러닝화')?'처음 보는 사람도 알도록 ‘러닝화’를 넣어 보세요.':!t.includes('PACE 01')?'제품 이름 PACE 01을 넣어 보세요.':'순위나 효과를 약속하는 말을 빼 보세요.',ok);
  };field.oninput();
 }
}

function slide(s,extra){
 const run=runOf.get(s.id),ps=s.prompts||[],tp=s.template||[],split=s.layout==='split'&&s.media,mates=matesOf(s);
 const copies=[...ps,...tp,...(s.examples||[])];   // the order of the copy buttons below: requests, template, examples (2026-12-02 fix: examples copied ‘undefined’)
 let cls='slide role-'+(s.role||'action')+(s.kind?' kind-'+s.kind:'')+(s.media?'':' no-media')+(split?' split':'');
 if(s.day===5)cls+=' lesson5';
 if(s.day===8&&!extra){
   cls+=' lesson8'; if(fullStudio8(s))cls+=' studio-screen';
   if([2,4,14,37,50,51,55,56].includes(s.number))cls+=' pace-photo';
   if([2,19,47].includes(s.number))cls+=' pace-start';
   if([11,15,16,18,22,47,53].includes(s.number))cls+=' pace-chart';
  }
 let head='<header class="slide-head"><p class="crumb"><span class="badge">'+esc(s.phase)+'</span>';
 if(s.tool)head+='<span class="section">'+esc(s.tool)+' 기본 사용법</span>';
 else if(!extra&&s.section)head+='<span class="section">'+esc(s.section)+'</span>';
 if(!extra&&run&&run.slides.length>1)head+='<span class="step">'+(run.slides.indexOf(s)+1)+' / '+run.slides.length+'</span>';
 if(mates)head+='<span class="series">선택 실습 · '+esc(s.series)+'</span><span class="step">'+(mates.indexOf(s)+1)+' / '+mates.length+'</span>';
 head+='</p><h1>'+esc(s.title)+'</h1></header>';
 let lead='';
 if(s.text?.length)lead+=s.brief?'<ul class="instructions brief">'+s.text.map((p,i)=>'<li'+(lookNos(s).has(i+1)?' class="has-look"><b class="look-no">'+(i+1)+'</b>':'>')+esc(p)+'</li>').join('')+'</ul>':'<div class="instructions">'+s.text.map(p=>'<p>'+esc(p)+'</p>').join('')+'</div>';   // brief: short bullets (brief.py)
 if(s.steps?.length)lead+='<ol class="steps">'+s.steps.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol>';
 if(s.points?.length)lead+='<ul class="points">'+s.points.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ul>';
 if(s.journey)lead+=journeyMap(s.journey);
 if(s.openLink)lead+='<p><a class="open-platform"'+(s.openLink.tab===true?' data-tab':'')+' href="'+esc(s.openLink.url)+'" target="_blank" rel="noopener">'+esc(s.openLink.name)+'</a></p>';
 // the class's hand-in folder from the admin page (2026-12-01 · ‘AI로 하고 싶은 것 적어 내기’)
 if(s.submit)lead+=A.state.submit?'<p><a class="open-platform" href="'+esc(A.state.submit)+'" target="_blank" rel="noopener">📂 제출 폴더 열기 ↗</a></p>':'<p class="submit-wait">선생님이 제출 폴더를 열면 여기에 ‘제출 폴더 열기’ 단추가 생깁니다.</p>';
 if(s.downloads?.length)lead+='<div class="downloads">'+s.downloads.map(a=>{
  const local=location.protocol==='file:';
  if(local && a.offlinePng){
   const name=a.url.split('/').pop();
   return '<a download="'+esc(name)+'" href="data:image/png;base64,'+esc(a.offlinePng)+'">'+esc(a.name)+'</a>';
  }
  const tab=local && s.day===5?' target="_blank" rel="noopener"':'';
  const data=local&&a.offlineSource?' data-offline="'+esc(a.offlineSource)+'"':'';
  return '<a download'+tab+data+' href="'+esc(a.url)+'">'+esc(a.name)+'</a>';
 }).join('')+'</div>';
 if(s.shortcuts?.length){
  lead+='<div class="lesson-paths">'+s.shortcuts.map(a=>{
   const to=D.slides.find(t=>t.day===s.day&&t.media===a.media);
   return to?'<button type="button" data-jump="'+esc(to.id)+'">'+esc(a.label)+' · '+to.number+'쪽 →</button>':'';
  }).join('')+'</div>';
 }
 let after='';
 if(s.lab8)lead+=labEight(s.lab8);
 if(s.poster)lead+=posterEditor(s.poster);
 if(s.routes&&mates){
  lead+='<div class="lesson-paths poster-routes">'+s.routes.map(([to,label],i)=>
   '<button type="button" '+(s.poster&&i===0?'data-copy-first ':'')+'data-jump="'+esc(mates[to-1].id)+'">'+esc(label)+' →</button>'
  ).join('')+'</div>';
 }
 const promptLabel=s.copyLabel||'복사해서 AI에 입력하세요';
 after+=ps.map((p,i)=>copyBox(p,i,promptLabel,(s.copyLabel?'answer':'request')+(s.foldPrompt?' fold':''))).join('');
 after+=tp.map((p,i)=>copyBox(p,ps.length+i,promptLabel,'request')).join('');
 // ready-made requests in the shape of the template above (2026-12-01)
 if(s.examples?.length)after+='<h2 class="ex-head">이 틀로 쓴 예시 · 그대로 복사해 써 보세요</h2>'+s.examples.map((p,i)=>copyBox(p,ps.length+tp.length+i,'예시 '+(i+1),'request')).join('');
 if(s.promptReflowed&&ps.length)after+='<p class="reflow-note">원문 내용은 그대로이며, 읽기 쉽게 줄바꿈만 정리했습니다.</p>';
 // 2026-12-03 user: “확인하세요 체크 전부 없애줘.. 없어도 될것같어 모든차시에서” — the ‘확인하세요’ boxes are no longer drawn (the
 // checks stay in the data); only the end-of-lesson recap keeps its list.
 if(s.checks?.length&&s.kind==='recap')after+='<section class="checkbox"><h2>오늘 직접 해 본 일</h2>'+checklist(s.checks)+'</section>';
 if(s.next)after+='<p class="next-lesson">'+esc(s.next)+'</p>';
 // A portrait picture stands beside the whole slide, so its caption joins the text column.
 if((!s.media||split)&&s.note)after+='<p class="plain-note">'+esc(s.note)+(s.source?' · <a target="_blank" rel="noopener" href="'+esc(s.source)+'">공식 도움말</a>':'')+'</p>';
 const fig=figure(split?{...s,note:''}:s);
 const body=split?'<div class="col">'+head+'<div class="lead">'+lead+'</div><div class="after">'+after+'</div></div>'+fig:head+lead+fig+after;
 $('#stage').innerHTML='<article class="'+cls+'">'+body+'</article>';
 if(s.lab8)bindEight(s.lab8);
 if(s.poster)bindPoster(s.poster,copies);
 $$('#stage .downloads a[data-offline]').forEach(a=>a.addEventListener('click',saveLocalAsset));
 $$('.copy').forEach(b=>b.onclick=async()=>{
  const text=copies[Number(b.dataset.copy)];let ok=true;
  try{await navigator.clipboard.writeText(text);}
  catch(e){const t=document.createElement('textarea');t.value=text;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();ok=document.execCommand('copy');t.remove();}
  if(ok){b.innerHTML=doneIcon;b.classList.add('done');setTimeout(()=>{b.innerHTML=copyIcon;b.classList.remove('done');},2000);}
  toast(ok?'복사했어요. 입력창을 누르고 Ctrl+V로 붙여 넣으세요.':'글을 직접 선택한 뒤 Ctrl+C로 복사해 주세요.');
  return ok;
 });
 const img=$('#slideImage');
 if(img){
  const zoom=()=>{const d=$('#zoom'),z=d.querySelector('img'),zl=$('#zoomLooks');z.src=img.src;z.alt=s.alt||s.title;
   const studio=fullStudio8(s),body=d.querySelector('.zoom-body'),head=d.querySelector('.dialog-head p');
   d.classList.toggle('studio-screen',studio);d.classList.remove('detail8');
   head.textContent=studio?s.number+'쪽 · '+s.title:'화면 확대';
   let detail=d.querySelector('#detail8');
   if(!detail&&studio){
     detail=document.createElement('button');detail.id='detail8';detail.type='button';head.after(detail);
   }
   if(detail){detail.hidden=!studio;detail.textContent='더 확대';detail.setAttribute('aria-pressed','false');}
   z.onclick=null;
   if(studio){
    const toggle=(x,y)=>{
      const large=d.classList.toggle('detail8');
      detail.textContent=large?'전체 보기':'더 확대';detail.setAttribute('aria-pressed',String(large));
      body.scrollLeft=large?z.clientWidth*x-body.clientWidth/2:0;
      body.scrollTop=large?z.clientHeight*y-body.clientHeight/2:0;
    };
    detail.onclick=()=>toggle(...s.focus8);
    z.onclick=e=>{
      const r=z.getBoundingClientRect(),scale=Math.min(r.width/z.naturalWidth,r.height/z.naturalHeight);
      const x=.5+(e.clientX-r.left-r.width/2)/(z.naturalWidth*scale);
      const y=.5+(e.clientY-r.top-r.height/2)/(z.naturalHeight*scale);
      if(x<0||x>1||y<0||y>1)return;
      toggle(x,y);
    };
   }
   d.showModal();body.scrollTop=body.scrollLeft=0;
   if(zl){const go=()=>placeLooks(z,zl,showLooks(s)&&z.src===img.src?s:null);if(z.complete)requestAnimationFrame(go);z.onload=go;}};
  $('#zoomButton').onclick=zoom;
  if(s.dragPractice===true)practiceDrag(img);else img.onclick=zoom;
  const fit=()=>placeLooks(img,$('#looks'),s);img.onload=()=>{more();fit();};
  if($('#looks')&&window.ResizeObserver){if(window.__lookRO)window.__lookRO.disconnect();window.__lookRO=new ResizeObserver(fit);window.__lookRO.observe(img);}
  window.onresize=()=>{fit();const z=$('#zoom');if(z&&z.open)placeLooks(z.querySelector('img'),$('#zoomLooks'),s);};
 }
 if($('#gifToggle'))$('#gifToggle').onclick=()=>{
  const b=$('#gifToggle'),play=b.getAttribute('aria-pressed')!=='true';
  img.style.aspectRatio=play?'auto':'';img.src=play?s.gif:s.media;
  b.setAttribute('aria-pressed',String(play));b.textContent=play?'■ 멈추기':'▶ 순서대로 재생';
 };
}

// Nobody is signed in yet: ask for the name and the four digits before anything of the lessons is shown.
// The notice about the name and digits (access-config.js: BRAVO_PRIVACY). It is asked when a student presses ‘들어가기’, not when
// the page opens (2026-12-01, user: “들어갈때 나와야지 처음부터 나오면안되지? 누군줄알고.. 동의 이미 한사람일수도 있잖아”), and it is
// kept per student on this browser: the hashed key of the name and digits (never the name), so a student who agreed is not asked
// again and the next student on a shared computer is (once agreed it does not come back · 2026-11-26 “처음만 뜨고 그다음은 안뜨게”).
// The link under the form only shows the notice.
const P=window.BRAVO_PRIVACY||{who:'수업 강사',keep:'과정이 끝난 뒤 삭제'},AGREED='bravo-privacy-agreed-keys';
let agreedTry=false;   // agreed in this tab for the name being tried; a typo and a second try do not ask again (cleared once someone is in)
const agreedKeys=()=>{try{const v=JSON.parse(localStorage.getItem(AGREED)||'[]');return Array.isArray(v)?v:[];}catch(e){return [];}};
const agreedFor=key=>agreedKeys().includes(key);
const keepAgreed=key=>{try{const v=agreedKeys().filter(k=>k!==key);v.push(key);localStorage.setItem(AGREED,JSON.stringify(v.slice(-50)));}catch(e){}};
// ask: true asks for consent (resolves true when given); false only shows the notice.
function consentDialog(ask){
 let d=$('#consent');
 if(!d){d=document.createElement('dialog');d.id='consent';d.setAttribute('aria-labelledby','consentTitle');document.body.append(d);}
 if(d.open)return Promise.resolve(false);
 d.innerHTML='<div class="dialog-head"><div><small>'+(ask?'처음 들어갈 때 한 번만 묻습니다':'개인정보 수집·이용 안내')+'</small><h2 id="consentTitle">개인정보 수집·이용 동의</h2></div></div>'
  +(ask?'<p class="consent-lead">수업 자료를 열려면 아래 내용에 동의해 주세요.</p>':'')
  +'<dl class="privacy">'
  +'<dt>수집하는 곳</dt><dd>'+esc(P.who)+'</dd>'
  +'<dt>수집 항목</dt><dd>이름, 휴대폰 번호 뒷자리 4자리</dd>'
  +'<dt>이용 목적</dt><dd>수강생 확인과 과목별 수업 자료 열람</dd>'
  +'<dt>보관 기간</dt><dd>'+esc(P.keep)+'</dd>'
  +'</dl><p class="privacy-note">동의하지 않을 수 있습니다. 다만 동의하지 않으면 수업 자료에 들어갈 수 없습니다.</p>'
  +'<div class="consent-actions">'+(ask?'<button class="primary start" id="consentYes">동의합니다</button><button class="resume" id="consentNo">동의하지 않습니다</button>':'<button class="resume" id="consentNo">닫기</button>')+'</div>';
 return new Promise(done=>{
  const finish=ok=>{
   d.oncancel=null;if(d.open)d.close();
   if(ask&&ok)agreedTry=true;
   done(ask&&ok);
  };
  if(ask)$('#consentYes').onclick=()=>finish(true);
  $('#consentNo').onclick=()=>finish(false);
  d.oncancel=e=>{e.preventDefault();finish(false);};   // Escape: the same as declining
  d.showModal();
 });
}
// A QR code for a link, drawn as SVG by qrcode-generator (MIT · loaded from cdnjs only when a QR is shown · 2026-12-01).
// Resolves '' when the library cannot be loaded (no network): the page then shows the link alone.
let qrLib=null;
function qrSvg(text){
 qrLib=qrLib||new Promise(done=>{if(window.qrcode)return done(true);const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';s.integrity='sha384-mZT2gIty7ZDdOGkxfP6joZcYdMW1Jvj9dRlfpTmaJAKKXTqzygtB22k7FLe+KZC1';s.crossOrigin='anonymous';s.onload=()=>done(!!window.qrcode);s.onerror=()=>{qrLib=null;done(false);};document.head.append(s);});
 return qrLib.then(ok=>{if(!ok)return '';const q=window.qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:8,margin:2,scalable:true});});
}
// The class's open chat as its own page (#chat · 2026-12-01 user: “오픈채팅방 QR로 보여줘.. 별도 페이지”): a large QR for a phone camera,
// and the link itself for the device in hand. Only for a signed-in student whose class has a link.
// 2026-12-01 (user: “2페이지로해줘 버튼 없애주고” → lesson 1, page 2): it sits between the cover of lesson 1 and its first slide
// for a student whose class has a link; it is not a slide of the deck, so no slide number moves.
let onChat=false;
const hasChat=()=>A.state.status==='in'&&!!A.state.chat&&allowed(1);
const afterChat=()=>{const i=D.slides.findIndex(x=>x.id===lessonOf(1)?.id);return i<0?null:D.slides[i+1];};
const isLesson1=s=>!!s&&s.id===lessonOf(1)?.id;
function chatScreen(){
 const link=A.state.chat,l=lessonOf(1);current=null;onChat=true;
 $('#stage').innerHTML='<article class="slide cover chat-page"><span class="label">BRAVO AI LIFE</span><h1>우리 반 오픈채팅방</h1>'
  +'<p class="cover-story">휴대폰 카메라로 아래 QR을 비추면 카카오톡 오픈채팅방이 열립니다.</p>'
  +'<div class="chat-qr" id="chatQr" aria-label="오픈채팅방 QR 코드" role="img"><span class="small">QR을 만들고 있습니다…</span></div>'
  +'<div class="cover-actions"><a class="primary start" href="'+esc(link)+'" target="_blank" rel="noopener">이 기기에서 바로 열기 ↗</a></div>'
  +'<p class="small chat-link">'+esc(link)+'</p></article>';
 const n=afterChat();
 $('#location').textContent='1차시 · '+l.title;$('#counter').textContent='1차시 · 우리 반 오픈채팅방';$('#nextHint').textContent=n?'다음: '+n.title:'';
 $('#prev').disabled=false;$('#next').disabled=false;$('#next').textContent='다음 →';$('#progress').style.width='1%';document.title='1차시 · 우리 반 오픈채팅방';
 qrSvg(link).then(svg=>{const box=$('#chatQr');if(!box||A.state.chat!==link)return;box.innerHTML=svg||'<span class="small">QR을 불러오지 못했습니다. 위의 ‘이 기기에서 바로 열기’를 눌러 주세요.</span>';});
}
// The same open chat from the top bar at any slide (2026-12-15 user: “우리 오픈채팅방 QR 메뉴에서 버튼누르면 볼수있게 해줘 링크랑”):
// a small window over the slide, so the student stays where they are. Shown only when hasChat().
function chatBox(){
 const link=A.state.chat,d=$('#chatBox');if(!link||!d)return;
 $('#chatBoxOpen').href=link;$('#chatBoxLink').textContent=link;$('#chatBoxQr').innerHTML='<span class="small">QR을 만들고 있습니다…</span>';
 d.showModal();
 qrSvg(link).then(svg=>{const box=$('#chatBoxQr');if(!box||A.state.chat!==link)return;box.innerHTML=svg||'<span class="small">QR을 불러오지 못했습니다. ‘이 기기에서 바로 열기’를 눌러 주세요.</span>';});
}
function gateScreen(){
 document.body.classList.add('gated');current=null;
 let html='<article class="slide cover gate"><span class="label">BRAVO AI LIFE</span><h1>수강생 확인</h1>';
 if(A.state.status==='checking')html+='<p>잠시만 기다려 주세요.</p>';
 else html+='<p>이름과 휴대폰 번호 뒷자리 네 개를 입력하면 수업 자료가 열립니다.</p>'
  +'<form class="gate-form" id="gateForm" autocomplete="off" novalidate>'
  +'<label for="gateName">이름</label><input id="gateName" type="text" maxlength="30" placeholder="예: 홍길동" autocomplete="off" autocapitalize="off" spellcheck="false">'
  +'<label for="gateDigits">휴대폰 번호 뒷자리 네 개</label><input id="gateDigits" type="text" inputmode="numeric" maxlength="4" placeholder="예: 1234" autocomplete="off">'
  +'<button class="primary start" id="gateButton">들어가기\ →</button>'
  +'<p class="gate-msg" id="gateMsg" role="alert">'+(A.state.note==='gone'?'다시 확인이 필요합니다. 이름과 번호를 입력해 주세요.':'')+'</p></form>'
  +'<p class="small">수강 신청 때 알려 주신 이름과 번호입니다. 열리지 않으면 선생님께 말씀해 주세요.</p>'
  +'<p class="small"><button type="button" class="gate-privacy" id="privacyLink">개인정보 수집·이용 안내</button></p>';
 $('#stage').innerHTML=html+'</article>';
 $('#location').textContent='한 장씩 따라 하는 AI 수업';document.title='Bravo AI Life · 수강생 확인';$('#stage').scrollTop=0;more();
 const form=$('#gateForm');if(!form)return;
 const say=t=>{$('#gateMsg').textContent=t;},digits=$('#gateDigits');
 const refused='개인정보 수집·이용에 동의해야 수업 자료에 들어갈 수 있습니다. 다시 ‘들어가기’를 누르면 동의할 수 있습니다.';
 const name1=()=>{if(matchMedia('(pointer:fine)').matches)$('#gateName').focus({preventScroll:true});};
 $('#privacyLink').onclick=()=>consentDialog(false);
 digits.addEventListener('input',()=>{digits.value=digits.value.replace(/\D/g,'').slice(0,4);});
 digits.addEventListener('paste',e=>{e.preventDefault();digits.value=A.normDigits(e.clipboardData.getData('text'));});   // a whole phone number: keep its last four
 form.onsubmit=async e=>{
  e.preventDefault();
  const name=$('#gateName').value,b=$('#gateButton');
  if(!A.normName(name)){say('이름을 입력해 주세요.');$('#gateName').focus();return;}
  if(A.normDigits(digits.value).length!==4){say('휴대폰 번호 뒷자리 네 개를 모두 입력해 주세요.');digits.focus();return;}
  b.disabled=true;say('확인하고 있습니다.');
  // The roster is asked first; the notice comes only for a student on it who has not agreed yet (kept on the record · 2026-12-01).
  // Agreed earlier on this browser (before the record kept it): not asked again, and the record is filled in.
  const ask=async key=>{if(agreedFor(key)||agreedTry)return true;say('');const ok=await consentDialog(true);if(ok)say('확인하고 있습니다.');return ok;};
  const result=await A.signIn(name,digits.value,ask);
  if(result==='in'){A.keyOf(name,digits.value).then(keepAgreed);agreedTry=false;return;}   // the reader has already drawn itself again
  if(result==='declined'){b.disabled=false;say(refused);return;}
  b.disabled=false;
  say(result==='unknown'?'명단에서 찾지 못했습니다. 이름과 번호 네 자리를 다시 확인해 주세요.':'지금은 확인할 수 없습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.');
 };
 name1();
}
// A lesson of a course this student has not been given, or a lesson the teacher has not opened for the class yet.
function lockedScreen(s){
 const c=Math.ceil(s.day/4),lesson=lessonOf(s.day),to=todayOpen(),later=D.lessons.find(l=>l.day>s.day&&allowed(l.day)),soon=notYet(s.day),what=soon?'아직 열리지 않은 수업':'열리지 않은 과목';
 let html='<article class="slide cover gate"><span class="label">BRAVO AI LIFE '+c+'</span><h1>'+what+'입니다</h1><p>'+s.day+'차시 ‘'+esc(lesson.title)+'’는 '
  +(soon?'수업하는 날 선생님이 엽니다. 수업이 시작되었으면 아래 ‘다시 확인하기’를 눌러 주세요.':'<b>Bravo AI Life '+c+' · '+esc(courseNames[c])+'</b> 과목의 수업입니다. 수강 중인 과목의 수업만 볼 수 있습니다.')+'</p><div class="cover-actions">';
 if(to)html+='<button class="'+(soon?'resume':'primary start')+'" id="lockedGo">'+to.day+'차시로 가기\ →</button>';
 html+='<button class="'+(soon?'primary start':'resume')+'" id="lockedRetry">다시 확인하기</button></div><p class="small">'+(soon?'계속 열리지 않으면 선생님께 말씀해 주세요.':'수강 중인데 열리지 않으면 선생님께 말씀해 주세요.')+'</p></article>';
 $('#stage').innerHTML=html;
 $('#location').textContent=s.day+'차시 · '+lesson.title;$('#counter').textContent=what;$('#nextHint').textContent='';
 $('#prev').disabled=false;$('#next').disabled=false;$('#next').textContent=later?later.day+'차시로 →':'처음으로 →';$('#progress').style.width='0%';document.title='Bravo AI Life · '+what;
 if(to)$('#lockedGo').onclick=()=>go(to.id);
 $('#lockedRetry').onclick=async()=>{
  const b=$('#lockedRetry');b.disabled=true;b.textContent='확인하고 있습니다';
  await A.refresh();
  // still closed: say so (the screen may have been drawn again meanwhile, e.g. when another lesson was opened)
  if(!allowed(s.day)&&current===s){const r=$('#lockedRetry');if(r){r.disabled=false;r.textContent='다시 확인하기';}toast('아직 열리지 않았습니다.');}
 };
}

// An extra example the teacher has not opened for the class.
function exampleClosed(s){
 const lesson=lessonOf(s.day);
 $('#stage').innerHTML='<article class="slide cover gate"><span class="label">BRAVO AI LIFE</span><h1>아직 열리지 않은 예제입니다</h1><p>'+s.day+'차시의 추가 예제는 선생님이 열면 보입니다.</p><div class="cover-actions"><button class="primary start" id="exBack">'+s.day+'차시로 돌아가기 →</button><button class="resume" id="exRetry">다시 확인하기</button></div></article>';
 $('#location').textContent=s.day+'차시 · '+lesson.title;$('#counter').textContent='추가 예제';$('#nextHint').textContent='';
 $('#prev').disabled=false;$('#next').disabled=false;$('#next').textContent=s.day+'차시로 →';$('#progress').style.width='0%';document.title='Bravo AI Life · 추가 예제';
 $('#exBack').onclick=()=>go(lesson.id);
 $('#exRetry').onclick=async()=>{const b=$('#exRetry');b.disabled=true;b.textContent='확인하고 있습니다';await A.refresh();if(!exOpen(s)){const r=$('#exRetry');if(r){r.disabled=false;r.textContent='다시 확인하기';}toast('아직 열리지 않았습니다.');}};
}

function render(){
 document.body.classList.toggle('signed-in',A.state.status==='in');
 document.body.classList.toggle('teacher-view',!!A.state.teacher);   // the admin page's ‘학생 화면으로 전체 보기’ (2026-12-02)
 document.body.classList.toggle('has-chat',hasChat());   // the top-bar ‘오픈채팅’ (2026-12-15)
 if($('#signOutTop'))$('#signOutTop').innerHTML=A.state.teacher?'↩ <span>관리자 보기 끝내기</span>':'↩ <span>로그아웃</span>';   // the top-bar ‘로그아웃’ shows only for a signed-in student (2026-12-01 user)
 if(gated()){gateScreen();return;}
 document.body.classList.remove('gated');
 let id=decodeURIComponent(location.hash.slice(1)||'start');
 if(/^day-\d+$/.test(id))id=lessonOf(Number(id.slice(4)))?.id||'start';
 onChat=false;
 if(id==='chat'&&hasChat()){$$('video,audio').forEach(v=>v.pause());chatScreen();$('#stage').scrollTop=0;more();return;}
 current=byId.get(id)||null;
 if(!current?.series||current.series!==posterDraft?.series)posterDraft=null;
 $$('video,audio').forEach(v=>v.pause());
 if(!current){cover();$('#stage').scrollTop=0;more();return;}
 if(!allowed(current.day)){lockedScreen(current);$('#stage').scrollTop=0;more();return;}
 if(!D.slides.includes(current)&&!exOpen(current)){exampleClosed(current);$('#stage').scrollTop=0;more();return;}
 const s=current,ix=D.slides.indexOf(s),extra=ix<0,lesson=lessonOf(s.day);
 tocDay=s.day;
 if(s.kind==='chapter')$('#stage').innerHTML=chapter(s);else slide(s,extra);
 $$('#stage [data-jump]').forEach(b=>b.onclick=async()=>{
  if(b.hasAttribute('data-copy-first')){
   const copy=$('#stage .prompt button.copy');
   if(!copy||!await copy.onclick()||!b.isConnected)return;
  }
  if(b.dataset.extra&&!extra)optionalReturn=s.id;
  go(b.dataset.jump);
 });
 $$('#stage [data-open-toc]').forEach(b=>b.onclick=()=>$('#tocButton').click());
 $('#prev').disabled=false;$('#next').disabled=false;
 const mates=extra?matesOf(s):null,mi=mates?mates.indexOf(s):-1,mateNext=mates?mates[mi+1]:null;
 $('#next').textContent=extra?(mateNext?'다음 →':'수업으로 돌아가기 →'):ix===D.slides.length-1?'처음으로 →':'다음 →';
 $('#location').textContent=s.day+'차시 · '+lesson.title;
 $('#counter').textContent=mates?'선택 실습　'+(mi+1)+' / '+mates.length:extra?'선택 예제':s.day+'차시　'+s.number+' / '+s.total;
 // Type a page number to jump within the lesson (2026-12-17 user: “하단에 페이지 숫자입력해서 이동할수있게”).
 if(!extra)pageJump(s);
 const next=D.slides[ix+1];
 $('#nextHint').textContent=extra?(mateNext?'다음: '+mateNext.title:'원래 보던 수업으로 돌아갑니다'):next?(next.day!==s.day?(allowed(next.day)?'다음: '+next.day+'차시 시작':notYet(next.day)?'다음 차시는 수업하는 날 열립니다':'다음 차시는 열리지 않은 과목입니다'):'다음: '+next.title):(E?E.last:'전체 수업의 마지막 장입니다');
 if(isLesson1(s)&&hasChat())$('#nextHint').textContent='다음: 우리 반 오픈채팅방';
 $('#progress').style.width=mates?((mi+1)/mates.length*100)+'%':extra?'100%':(s.number/s.total*100)+'%';
 document.title=(mates?'선택 실습 '+(mi+1)+'/'+mates.length:extra?'선택 예제':s.day+'차시 '+s.number+'/'+s.total)+' · '+s.title;
 $('#stage').scrollTop=0;$('#stage').focus({preventScroll:true});more();
 if(!extra){try{localStorage.setItem(KEY,s.id);}catch(e){}}
}

function pageJump(s){
 const c=$('#counter');
 c.innerHTML=s.day+'차시　<input id="pageJump" type="number" inputmode="numeric" min="1" max="'+s.total+'" value="'+s.number+'" aria-label="이동할 장 번호" title="장 번호를 넣고 Enter"> / '+s.total;
 const box=$('#pageJump');
 const jump=()=>{if(!box.isConnected)return;const n=Math.round(+box.value);const to=D.slides.find(x=>x.day===s.day&&x.number===n);
  if(to&&to!==s)go(to.id);else box.value=s.number;};
 box.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jump();}if(e.key==='Escape'){box.value=s.number;box.blur();}};
 box.onchange=jump;box.onfocus=()=>box.select();
}
// Tell the reader when the rest of a slide is below the visible area.
function more(){const st=$('#stage');$('#more').hidden=st.scrollHeight-st.scrollTop-st.clientHeight<40;}
$('#more').onclick=()=>$('#stage').scrollBy({top:$('#stage').clientHeight*.75,behavior:'smooth'});
$('#stage').addEventListener('scroll',more,{passive:true});window.addEventListener('resize',more);

function leaveExtra(step){
 const mates=matesOf(current),to=mates?mates[mates.indexOf(current)+step]:null;
 go(to?to.id:optionalReturn||lessonOf(current.day).id);
}
function next(){
 if(gated())return;
 if(onChat){const n=afterChat();return go(n?n.id:'start');}
 if(!current){const first=todayOpen();if(first)go(first.id);return;}
 if(!allowed(current.day)){const later=D.lessons.find(l=>l.day>current.day&&allowed(l.day));return go(later?later.id:'start');}
 if(isLesson1(current)&&hasChat())return go('chat');
 const i=D.slides.indexOf(current);if(i<0&&!exOpen(current))return go(lessonOf(current.day).id);if(i<0)return leaveExtra(1);go(D.slides[i+1]?.id||'start');
}
function prev(){
 if(onChat)return go(lessonOf(1)?.id);
 if(gated()||!current)return;
 if(current===afterChat()&&hasChat())return go('chat');
 if(!allowed(current.day)){const before=D.slides.filter(x=>x.day<current.day&&allowed(x.day)).pop();return go(before?before.id:'start');}
 const i=D.slides.indexOf(current);if(i<0&&!exOpen(current))return go(lessonOf(current.day).id);if(i<0)return leaveExtra(-1);go(D.slides[i-1]?.id||'start');
}

function toc(){
 let lessons='';
 for(let c=1;c<=3;c++){
  if(!D.lessons.some(l=>Math.ceil(l.day/4)===c))continue;   // a topic edition may hold one course only
  const mine=D.lessons.filter(l=>Math.ceil(l.day/4)===c),given=mine.some(l=>allowed(l.day)||notYet(l.day));   // the course is the student's, whether or not a lesson is open yet
  lessons+='<h3>Bravo AI Life '+c+'<small>'+esc(courseNames[c])+(given?'':' · 열리지 않은 과목')+'</small></h3>';
  lessons+=mine.map(l=>'<button data-day="'+l.day+'"'+(allowed(l.day)?'':' disabled')+(l.day===tocDay?' class="active" aria-current="true"':'')+'><b>'+l.day+'</b><span>'+esc(l.title)+(notYet(l.day)?'<small>수업하는 날 열립니다</small>':'')+'</span></button>').join('');
 }
 $('#tocLessons').innerHTML=lessons;
 if(!allowed(tocDay)){   // nothing is open to this student (or not in this edition)
  $('#tocSections').innerHTML='<h3>열린 수업이 없습니다</h3><p class="toc-none">'+(D.lessons.some(l=>notYet(l.day))?'수업하는 날 선생님이 그날의 수업을 엽니다.':'수강 중인 과목의 수업만 열 수 있습니다. 선생님께 말씀해 주세요.')+'</p>';
  $$('#tocLessons button').forEach(b=>b.onclick=()=>{tocDay=Number(b.dataset.day);toc();});
  return;
 }
 const lesson=lessonOf(tocDay),first=byId.get(lesson.id),dayExtras=D.extras.filter(e=>e.day===tocDay);
 const series=[...seriesMap.entries()].filter(([k])=>k.startsWith(tocDay+'|')).map(([,v])=>v).filter(v=>exOpen(v[0])),extras=dayExtras.filter(e=>!e.series&&exOpen(e));
 let html='<h3>'+tocDay+'차시 · '+esc(lesson.title)+(first.meta?.date?'<small>'+esc(first.meta.date)+'</small>':'')+'</h3>';
 html+='<div class="toc-list"><button class="from-start" data-jump="'+lesson.id+'"><b>▶</b><span>처음부터 보기</span><small>'+first.total+'장</small></button>';
 html+=sectionsOf(tocDay).map((r,i)=>'<button data-jump="'+r.slides[0].id+'"'+(current&&runOf.get(current.id)===r?' class="here"':'')+'><b>'+(i+1)+'</b><span>'+esc(r.name)+'</span><small>'+r.slides.length+'장</small></button>').join('')+'</div>';
 if(series.length)html+='<h4>선택 실습 '+series.length+'개 <small>다른 소재로 한 번 더 연습합니다</small></h4><div class="toc-list extra">'+series.map(v=>'<button data-jump="'+v[0].id+'" data-extra="1"'+(current&&matesOf(current)===v?' class="here"':'')+'><span>'+esc(v[0].series)+'</span><small>'+v.length+'장</small></button>').join('')+'</div>';
 if(extras.length)html+='<h4>선택 예제·참고 '+extras.length+'개 <small>본 수업 순서와 별개입니다</small></h4><div class="toc-list extra">'+extras.map(e=>'<button data-jump="'+e.id+'" data-extra="1"><span>'+esc(e.title)+'</span></button>').join('')+'</div>';
 $('#tocSections').innerHTML=html;
 $$('#tocLessons button').forEach(b=>b.onclick=()=>{tocDay=Number(b.dataset.day);toc();$('#tocSections').scrollTop=0;});
 $$('#tocSections [data-jump]').forEach(b=>b.onclick=()=>{
  if(b.dataset.extra&&current&&D.slides.includes(current))optionalReturn=current.id;
  $('#toc').close();go(b.dataset.jump);
 });
}
// Opening the table of contents also asks again (at most every 10 s), so an example the teacher has just opened is listed.
let tocAsked=0;
$('#tocButton').onclick=()=>{tocDay=current&&allowed(current.day)?current.day:(todayOpen()||{day:1}).day;toc();$('#toc').showModal();if(Date.now()-tocAsked>10e3){tocAsked=Date.now();A.refresh();}};
$$('[data-close]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.close).close());
$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close();}));
if($('#chatTop'))$('#chatTop').onclick=chatBox;
$('#prev').onclick=prev;$('#next').onclick=next;
if($('#signOutTop'))$('#signOutTop').onclick=()=>{if(A.state.teacher&&A.endTeacher){A.endTeacher();return;}if(A.signOut)A.signOut();};   // academy.html·walk.html (hidden editions) keep their old shell
// ChatGPT (and every '… 열기 ↗' tool button) on the right half of the screen (2026-12-03 사용자: 링크 누르면 화면분할로 GPT ·
// “이화면 버튼도 마찬가지로”). chatgpt.com refuses to be shown inside another page, so the tool opens as its own window on the
// right half, one window per site (so Gemini does not replace the ChatGPT chat); the textbook stays where it is and the student
// puts it on the left with Win + ←. Tried the same day and dropped at the user's word (“그냥 가장처음으로 … gpt만 오른쪽”):
// opening the textbook too in a left window (pop-up windows have no tabs, and Chrome lets one click open one window).
// Our own pages (the campaign page) and phones open as before. In a click, window.open must come before any other window call.
function splitOpen(url,e){
 if(matchMedia('(max-width:800px)').matches||!window.screen)return;
 let u;try{u=new URL(url,location.href);}catch(x){return;}
 if(u.origin===location.origin)return;
 const host=u.hostname.replace(/^www\./,''),p=host.split('.');
 const site=p[0]==='chatgpt'?'ChatGPT':p[p.length-2]==='google'&&p.length>2?p[0].replace(/^\w/,c=>c.toUpperCase()):host;
 const W=screen.availWidth,H=screen.availHeight,L=screen.availLeft||0,T=screen.availTop||0,w=Math.round(W/2);
 const win=window.open('',host==='chatgpt.com'?'bravo-gpt':'bravo-'+host.replace(/\W/g,'-'),'popup,width='+(W-w)+',height='+H+',left='+(L+w)+',top='+T);
 if(!win)return;   // blocked: the link opens a normal tab
 e.preventDefault();
 let fresh=false;try{fresh=win.location.href==='about:blank';}catch(x){}   // an open site throws here: keep its page unless a particular page is asked for
 if(fresh||u.pathname.length>1)win.location.href=u.href;
 try{win.focus();}catch(x){}
 toast(site+' 창을 오른쪽에 열었습니다 · 교재 창은 Win + ← 로 왼쪽 절반에 두세요',5000);
}
$('#gptTop').onclick=e=>splitOpen('https://chatgpt.com/',e);
if($('#geminiTop'))$('#geminiTop').onclick=e=>splitOpen('https://gemini.google.com/',e);   // 2026-12-03 사용자: “gpt처럼 제미나이 버튼도 상단에”
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a.open-platform:not([data-tab])');if(a)splitOpen(a.getAttribute('href'),e);});
$('#fullButton').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(e){toast('키보드의 F11 키로 전체 화면을 열어 주세요');}};
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||/INPUT|TEXTAREA|VIDEO|AUDIO/.test(e.target.tagName))return;
 if(['ArrowRight','PageDown'].includes(e.key)){e.preventDefault();next();}
 if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();prev();}
});
// The roster answered, or somebody signed in or out: draw again with what is open now.
// An open table of contents stays open and is drawn again; a newly opened example is announced.
let seenEx=null;
// Straight to today's lesson, only when a student signs in (2026-12-08 user: “이름 휴대폰번호 입력하고 들어오면 · 제일 처음만”).
// After that nothing moves the student, not even the teacher opening another lesson.
// A student who was already taken to that lesson in this browser goes on where they left off; anyone else starts at its cover.
const LED='bravo-led'+(E?'-'+E.key:'');let seenKey='';
function toToday(){
 const l=D.lessons.find(x=>x.day===leadDay());if(!l)return false;
 const mark=A.state.key+':'+l.day,kept=saved();let was='';
 try{was=localStorage.getItem(LED);localStorage.setItem(LED,mark);}catch(e){}
 const id=was===mark&&kept&&kept.day===l.day?kept.id:l.id;
 if(location.hash.slice(1)!==id)location.hash=id;   // the caller draws
 return true;
}
A.subscribe(()=>{
 const key=A.state.key||'',signedIn=!!key&&key!==seenKey;seenKey=key;
 if(signedIn)toToday();
 const ex=A.state.extras,fresh=Array.isArray(ex)&&Array.isArray(seenEx)&&ex.some(x=>!seenEx.includes(x));seenEx=Array.isArray(ex)?[...ex]:null;
 const keep=$('#toc').open;
 $$('dialog[open]').forEach(d=>{if(!(keep&&d.id==='toc'))d.close();});
 render();if(keep)toc();
 if(fresh)toast('선생님이 예제를 열었습니다 · ☰ 목차 아래에서 볼 수 있습니다');
});
window.addEventListener('hashchange',render);A.start();seenKey=A.state.key||'';seenEx=Array.isArray(A.state.extras)?[...A.state.extras]:null;render();
})();
