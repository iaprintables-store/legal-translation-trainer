(function(){
'use strict';
var KEY='legal-tr.v1';
var app=document.getElementById('app');
var index=null, dayCache={};
function load(){try{var s=JSON.parse(localStorage.getItem(KEY));if(s&&s.done)return s;}catch(e){}return {done:{},dates:[],mistakes:[]};}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
var st=load();
function ymd(d){var z=new Date(d.getTime()-d.getTimezoneOffset()*60000);return z.toISOString().slice(0,10);}
function today(){return ymd(new Date());}
function streak(){
  var set={};st.dates.forEach(function(d){set[d]=1;});
  var d=new Date();if(!set[ymd(d)])d.setDate(d.getDate()-1);
  var n=0;while(set[ymd(d)]){n++;d.setDate(d.getDate()-1);}return n;
}
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function md(t){return esc(t).replace(/\*\*(.+?)\*\*/g,function(_,x){return '<strong class="'+(/[A-Za-z]/.test(x)?'ltr':'')+'">'+x+'</strong>';});}
function fetchJSON(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(u);return r.json();});}
function getDay(f){if(dayCache[f])return Promise.resolve(dayCache[f]);return fetchJSON(f).then(function(d){dayCache[f]=d;return d;});}
function streakLabel(n){
  if(n<=0)return 'ابدأ سلسلتك اليوم';
  if(n===1)return 'يوم واحد متتالي';
  if(n===2)return 'يومان متتاليان';
  if(n<=10)return n+' أيام متتالية';
  return n+' يومًا متتاليًا';
}
function header(){return '<header class="top"><h1>ترجمة قانونية</h1><span class="streak'+(streak()>0?' on':'')+'">'+streakLabel(streak())+'</span></header>';}

function home(){
  var doneN=Object.keys(st.done).length;
  var next=null;index.days.forEach(function(d){if(!next&&!st.done[d.day])next=d;});
  var dots='';for(var i=1;i<=index.totalDays;i++){var av=index.days.some(function(d){return d.day===i;});
    var cls=st.done[i]?'dot done':(next&&next.day===i?'dot cur':'dot');
    dots+='<div class="'+cls+'" title="يوم '+i+'">'+(st.done[i]?'✓':i)+'</div>';}
  var h=header();
  h+='<div class="card"><div class="muted">رحلة الـ'+index.totalDays+' يوم</div><div class="bar"><i style="width:'+Math.round(doneN/index.totalDays*100)+'%"></i></div><div class="muted">خلصت '+doneN+' من '+index.totalDays+'</div><div class="days">'+dots+'</div></div>';
  if(next){h+='<div class="card"><span class="tag">درس النهاردة · يوم '+next.day+'</span><h2>'+esc(next.title)+'</h2><div class="muted">خطوات قصيرة، سؤال واحد في المرة، وتصحيح فوري.</div><button class="btn" id="go">ابدأ درس اليوم</button></div>';}
  else{h+='<div class="card center"><div class="big"><span class="badge">&#10003;</span></div><h2>خلصت كل الدروس المتاحة</h2><div class="muted">الأيام الجاية بتتضاف قريب. تقدر تعيد أي يوم.</div></div>';}
  if(st.mistakes.length){h+='<div class="card"><h2>مراجعة الأخطاء</h2><div class="muted">عندك '+st.mistakes.length+' سؤال غلطت فيه قبل كده.</div><button class="btn alt" id="rev">راجع أخطائي</button></div>';}
  var done=index.days.filter(function(d){return st.done[d.day];});
  if(done.length){h+='<div class="card"><div class="muted">إعادة يوم سابق</div>'+done.map(function(d){return '<button class="btn alt" data-redo="'+d.day+'">يوم '+d.day+': '+esc(d.title)+'</button>';}).join('')+'</div>';}
  h+='<button class="btn ghost" id="reset">مسح تقدمي من الجهاز</button>';
  app.innerHTML=h;
  var go=document.getElementById('go');if(go)go.onclick=function(){startDay(next);};
  var rv=document.getElementById('rev');if(rv)rv.onclick=startReview;
  Array.prototype.forEach.call(app.querySelectorAll('[data-redo]'),function(b){b.onclick=function(){var n=+b.getAttribute('data-redo');startDay(index.days.filter(function(d){return d.day===n;})[0]);};});
  document.getElementById('reset').onclick=function(){if(this.dataset.s){st={done:{},dates:[],mistakes:[]};save(st);home();}else{this.dataset.s=1;this.textContent='اضغط تاني للتأكيد: هيتمسح كل التقدم';}};
}

var S=null; // session
function startDay(meta){
  getDay(meta.file).then(function(d){S={mode:'day',meta:meta,steps:d.steps,i:0,wrong:[],total:d.steps.filter(function(x){return x.type==='mcq';}).length,right:0,phase:'main'};render();})
  .catch(function(){app.innerHTML=header()+'<div class="card">تعذر تحميل الدرس. افتح التطبيق مرة وانت متصل بالإنترنت.</div><button class="btn" onclick="location.reload()">إعادة المحاولة</button>';});
}
function startReview(){
  var files={};st.mistakes.forEach(function(m){files[m.day]=1;});
  var ds=Object.keys(files).map(function(n){return index.days.filter(function(d){return d.day===+n;})[0];}).filter(Boolean);
  Promise.all(ds.map(function(m){return getDay(m.file);})).then(function(all){
    var steps=[];st.mistakes.forEach(function(m){var d=all.filter(function(x){return x.day===m.day;})[0];if(d&&d.steps[m.idx])steps.push({step:d.steps[m.idx],day:m.day,idx:m.idx});});
    if(!steps.length){home();return;}
    S={mode:'review',queue:steps,i:0,wrong:[],right:0,total:steps.length};render();
  });
}
function bar(pct){return '<div class="prog"><button class="x" id="quit" aria-label="خروج">✕</button><div class="bar"><i style="width:'+pct+'%"></i></div></div>';}
function render(){
  if(S.mode==='review'){ if(S.i>=S.queue.length)return finishReview(); return renderStep(S.queue[S.i].step,Math.round(S.i/S.queue.length*100),'مراجعة');}
  var list=S.phase==='main'?S.steps:S.retry;
  if(S.i>=list.length){ if(S.phase==='main'&&S.wrong.length){S.phase='retry';S.retry=S.wrong.map(function(w){return S.steps[w];});S.wrong=[];S.i=0;S.retryIntro=true;return renderRetryIntro();} return finishDay(); }
  var pct=S.phase==='main'?Math.round(S.i/S.steps.length*100):100;
  renderStep(list[S.i],pct,S.phase==='retry'?'تصحيح الأخطاء':'');
}
function renderRetryIntro(){
  app.innerHTML=header()+bar(100)+'<div class="card center"><div class="big"><span class="badge">&#8635;</span></div><h2>مراجعة الأخطاء</h2><div class="muted">هنعيد الأسئلة اللي غلطت فيها قبل ما نقفل اليوم.</div><button class="btn" id="n">يلا</button></div>';
  document.getElementById('n').onclick=function(){S.retryIntro=false;render();};document.getElementById('quit').onclick=home;
}
function renderStep(step,pct,tagTxt){
  var h=header()+bar(pct);
  if(step.type==='lesson'){
    h+='<div class="card lesson"><span class="tag">شرح</span><h2>'+md(step.title)+'</h2>'+step.body.map(function(p){return '<p>'+md(p)+'</p>';}).join('')+'</div><button class="btn" id="n">فهمت، كمّل</button>';
    app.innerHTML=h;document.getElementById('n').onclick=next;
  }else if(step.type==='mcq'){
    h+='<div class="card"><span class="tag'+(tagTxt?' rev':'')+'">'+(tagTxt||'سؤال')+'</span><div class="q">'+md(step.q)+'</div><div id="opts">'+shuffle(step.options.map(function(o,i){return [o,i];})).map(function(p){var o=p[0],i=p[1];return '<button class="opt" data-i="'+i+'"><span class="'+(/^[\x00-\x7F]+$/.test(o)?'en':'')+'">'+esc(o)+'</span></button>';}).join('')+'</div><div id="fb"></div></div><div id="nx"></div>';
    app.innerHTML=h;
    Array.prototype.forEach.call(app.querySelectorAll('.opt'),function(b){b.onclick=function(){answer(step,+b.getAttribute('data-i'));};});
  }else{
    h+='<div class="card"><span class="tag">مهمة ترجمة</span><div class="q">'+(step.direction==='en-ar'?'ترجم للعربي:':'ترجم للإنجليزي:')+'</div><p class="q'+(step.direction==='en-ar'?' ltr':'')+'" style="font-weight:600">'+esc(step.prompt)+'</p><div class="muted">'+esc(step.hint||'')+'</div><textarea id="ta" '+(step.direction==='en-ar'?'dir="rtl" class="rtl" placeholder="اكتب ترجمتك هنا"':'placeholder="Write your translation here" autocapitalize="sentences"')+' spellcheck="false"></textarea><div id="fb"></div></div><div id="nx"><button class="btn" id="chk">صحّح</button></div>';
    app.innerHTML=h;document.getElementById('chk').onclick=function(){correct(step);};
  }
  document.getElementById('quit').onclick=home;window.scrollTo(0,0);
}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function lockAnswered(){Array.prototype.forEach.call(app.querySelectorAll('.opt'),function(b){b.disabled=true;});}
function answer(step,i){
  var ok=i===step.answer;lockAnswered();
  Array.prototype.forEach.call(app.querySelectorAll('.opt'),function(b){var k=+b.getAttribute('data-i');if(k===step.answer)b.classList.add('ok');else if(k===i)b.classList.add('no');});
  document.getElementById('fb').innerHTML='<div class="fb '+(ok?'ok':'no')+'"><b>'+(ok?'✓ صح':'✗ غلط')+'</b>'+md(step.why)+'</div>';
  record(step,ok);
  document.getElementById('nx').innerHTML='<button class="btn" id="n">التالي</button>';document.getElementById('n').onclick=next;
  document.getElementById('nx').scrollIntoView({behavior:'smooth',block:'end'});
}
function curRef(){ if(S.mode==='review'){var q=S.queue[S.i];return {day:q.day,idx:q.idx};} var list=S.phase==='main'?S.steps:S.retry;var step=list[S.i];return {day:S.meta.day,idx:S.steps.indexOf(step)}; }
function record(step,ok){
  var r=curRef();
  st.mistakes=st.mistakes.filter(function(m){return !(m.day===r.day&&m.idx===r.idx);});
  if(ok){ if(S.mode==='review'||S.phase==='main')S.right++; }
  else{ st.mistakes.push({day:r.day,idx:r.idx}); if(S.mode==='day'&&S.phase==='main')S.wrong.push(r.idx); else if(S.mode==='review')S.wrong.push(r.idx); }
  save(st);
}
function norm(t){return t.toLowerCase().replace(/[\u064B-\u0652\u0640]/g,'').replace(/[’']/g,"'").replace(/\s+/g,' ');}
function correct(step){
  var v=norm(document.getElementById('ta').value);
  if(v.replace(/\s/g,'').length<3){document.getElementById('fb').innerHTML='<div class="fb no">اكتب ترجمتك الأول.</div>';return;}
  document.getElementById('ta').disabled=true;
  var res=step.checks.map(function(c){return {l:c.label,ok:c.any.some(function(a){return v.indexOf(norm(a))>-1;})};});
  var good=res.filter(function(r){return r.ok;}).length;
  var fb='<div class="fb '+(good===res.length?'ok':'no')+'"><b>'+(good===res.length?'✓ ممتاز، كل العناصر موجودة':'عندك '+good+' من '+res.length+' عناصر')+'</b>'+md(step.why)+'</div>';
  fb+='<ul class="chk">'+res.map(function(r){return '<li>'+(r.ok?'<span class="mk ok">&#10003;</span>':'<span class="mk no">!</span>')+' <span class="ltr">'+esc(r.l)+'</span></li>';}).join('')+'</ul><div class="muted">الترجمة النموذجية:</div><div class="model'+(step.direction==='en-ar'?' ar':'')+'">'+esc(step.model)+'</div><div class="muted">مفيش ترجمة واحدة صح. لو صياغتك مختلفة بس نقلت نفس الأثر، تمام.</div>';
  document.getElementById('fb').innerHTML=fb;
  document.getElementById('nx').innerHTML='<button class="btn" id="n">خلصت اليوم</button>';document.getElementById('n').onclick=next;
  S.tgood=good===res.length;
  document.getElementById('nx').scrollIntoView({behavior:'smooth',block:'end'});
}
function next(){S.i++;render();}
function finishDay(){
  st.done[S.meta.day]={date:today()};
  if(st.dates.indexOf(today())<0)st.dates.push(today());
  save(st);
  var pct=S.total?Math.round(S.right/S.total*100):100;
  app.innerHTML=header()+'<div class="card center"><div class="big"><span class="badge">&#10003;</span></div><h2>خلّصت يوم '+S.meta.day+'</h2><div class="muted">أجبت صح من أول مرة على '+S.right+' من '+S.total+' سؤال ('+pct+'%)</div><div class="muted">السلسلة: '+streakLabel(streak())+'</div></div>'+(st.mistakes.length?'<button class="btn alt" id="rv">راجع أخطائي ('+st.mistakes.length+')</button>':'')+'<button class="btn" id="h">الرئيسية</button>';
  document.getElementById('h').onclick=home;var rv=document.getElementById('rv');if(rv)rv.onclick=startReview;
}
function finishReview(){
  app.innerHTML=header()+'<div class="card center"><div class="big"><span class="badge">'+(S.wrong.length?'&#8635;':'&#10003;')+'</span></div><h2>خلصت المراجعة</h2><div class="muted">صح: '+S.right+' · لسه محتاج مراجعة: '+S.wrong.length+'</div></div><button class="btn" id="h">الرئيسية</button>';
  document.getElementById('h').onclick=home;
}
if(S===null&&!window.__noinit){
  fetchJSON('lessons.json').then(function(i){index=i;home();}).catch(function(){app.innerHTML='<div class="card" style="margin-top:30px">تعذر تحميل المحتوى. اتأكد من الاتصال بالإنترنت وافتح التطبيق مرة تانية.</div>';});
}
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){});});}
})();
