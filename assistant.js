/* Smart assistant (tab "✦ المساعد") — free, works fully inside the browser, no outside service, no API key.
   - Reads the results already on this page (First Period templates + Second Period data). It never changes any mark.
   - Builds English reports for a student or a class, with charts, and a PDF made in the browser.
   - The other tabs, the data and the existing chat assistant stay exactly as they are. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const digits=s=>String(s).replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776);
const nrm=s=>digits(String(s)).normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase();
const tokens=s=>nrm(s).replace(/[^\p{L}\p{N}]+/gu,' ').split(/\s+/).filter(Boolean);
const mean=a=>{const n=a.filter(v=>typeof v==='number'&&isFinite(v));return n.length?n.reduce((x,y)=>x+y,0)/n.length:null};
const fp=v=>v==null||!isFinite(v)?'—':Math.round(v)+'%';
const fm=v=>v==null?'—':(Math.round(v*10)/10).toString();
const listEn=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
const LV=[['Distinguished',90],['Proficient',80],['Approaching Proficiency',70],['Developing',60],['Below Expectations',50],['At Risk',0]];
const lvl=p=>p==null?'No data':LV.find(l=>p>=l[1])[0];
const lvlColor=p=>p==null?'#7a8597':p>=80?'#1f7a4d':p>=60?'#a86a00':'#b3382c';
const C1='#2f6f9f',C2='#d98a1f',CP1='#7a8ba0';
const CLASSES=['5A','6A','6B'];
const PERIOD_NAME={1:'First Period Test',2:'Second Periodic Test'};

/* ---------- reading the page's data (read only) ---------- */
let P2=null;try{P2=JSON.parse($('p2data').textContent)}catch(e){P2=null}
const TH=(P2&&P2.meta&&P2.meta.thresholds)||{pass:50,mastery:80,excellence:90,atRisk:50};
const shortOf=n=>{let m=/English World\s*(\d)/i.exec(n);if(m)return 'EW'+m[1];m=/Top Goal\s*(\d)/i.exec(n);if(m)return 'Top Goal '+m[1];return String(n).split('–')[0].trim()};
const num=s=>{const v=parseFloat(String(s).replace(/[^\d.\-]/g,''));return isFinite(v)?v:null};
function category(label,skill){const s=(label+' '+(skill||'')).toLowerCase();
 if(/read/.test(s))return 'Reading';if(/spell|orthograph/.test(s))return 'Spelling';if(/writ|composition|rearrange|build the sentence|sentence order/.test(s))return 'Writing';
 if(/grammar|correct the mistake|mistakes/.test(s))return 'Grammar';if(/vocab|match|words to pictures/.test(s))return 'Vocabulary';if(/general|communicat|respon|everyday/.test(s))return 'Communication';return 'Other'}
const PROG=/تغير|تطور|تقدم|progress|change|قارن|مقارنه|الفترتين|فترتين|الفرق/;
const CATS=['Reading','Vocabulary','Grammar','Writing','Spelling','Communication'];

function p1Student(c,i){
 const t=document.querySelector(`template.r[data-c="${c}"][data-i="${i}"]`);if(!t)return null;const f=t.content;
 const h=f.querySelector('h3');const name=h?h.textContent.trim():'Student '+i;
 const tests=[];
 f.querySelectorAll('table').forEach(tb=>{const th=tb.querySelector('thead');if(!th||!/Marks earned/i.test(th.textContent)||tests.length)return;
  tb.querySelectorAll('tbody tr').forEach(tr=>{const td=tr.querySelectorAll('td');if(td.length<4)return;const full=td[0].textContent.trim(),e=num(td[1].textContent),mx=num(td[2].textContent);
   tests.push({name:full,short:shortOf(full),earned:e,max:mx,pct:e!=null&&mx?e/mx*100:null})})});
 const secs=[];
 f.querySelectorAll('.prof').forEach(p=>{const b=p.querySelector('b');const sh=b?b.textContent.trim():'';
  p.querySelectorAll('.pr').forEach(r=>{const l=(r.querySelector('.pl')||{}).textContent||'',v=(r.querySelector('.pv')||{}).textContent||'';const m=/([\d.]+)\s*\/\s*([\d.]+)/.exec(v);
   const e=m?+m[1]:null,mx=m?+m[2]:null;secs.push({test:sh,label:l.trim(),cat:category(l),earned:e,max:mx,pct:e!=null&&mx?e/mx*100:null})})});
 const skills=[...f.querySelectorAll('.skb')].map(s=>[(s.querySelector('span')||{}).textContent||'',((s.querySelector('b')||{}).textContent||'').trim()]);
 const badges=[...f.querySelectorAll('.bx.ctr')].map(b=>{const h4=b.querySelector('h4'),svg=b.querySelector('svg'),p=b.querySelector('p');const lab=h4?(h4.childNodes[0].textContent||'').trim():'';return [lab,svg?svg.getAttribute('aria-label'):'',p?p.textContent.trim():'']});
 const imgs=[...f.querySelectorAll('.paper')].map(d=>{const im=d.querySelector('img'),sm=d.querySelector('summary');return im?{t:(sm?sm.textContent:'').replace(/^Test paper:\s*/,'').trim(),src:im.getAttribute('src')}:null}).filter(Boolean);
 const skillRows=[];f.querySelectorAll('table.skill tbody tr').forEach(tr=>{const td=[...tr.querySelectorAll('td')].map(x=>x.innerText!==undefined&&x.innerText!==''?x.innerText:x.textContent);if(td.length>=7)skillRows.push({test:td[0].trim(),skill:td[1].replace(/\s+/g,' ').trim(),marks:td[3].trim(),pct:td[4].trim(),interp:td[5].trim(),next:td[6].trim()})});
 return {period:1,c,i,name,ar:'',tests,secs,skills,badges,overall:mean(tests.map(t=>t.pct)),prev:null,imgs,skillRows};
}
function p1Names(c){const n=document.querySelectorAll(`template.r[data-c="${c}"]`).length;const a=[];for(let i=1;i<=n;i++){const s=p1Student(c,i);if(s)a.push(s)}return a}
function p2Student(c,i){
 if(!P2||!P2.classes[c])return null;const C=P2.classes[c],s=C.students[i-1];if(!s)return null;
 const tests=C.tests.map(t=>{const abs=s.absent&&s.absent[t.k],r=s.r?s.r[t.k]:null,ok=!abs&&typeof r==='number'&&t.max&&r>=0&&r<=t.max;return{k:t.k,name:t.name,short:t.short||shortOf(t.name),earned:ok?r:null,max:t.max,pct:ok?r/t.max*100:null,absent:!!abs}});
 const secs=[];C.tests.forEach(t=>{const v=(s.sec||{})[t.k];if(!v)return;t.sections.forEach((q,k)=>{const e=v[k];secs.push({test:t.short||shortOf(t.name),label:q.label,cat:category(q.label,q.skill),earned:e==null?null:e,max:q.max,pct:e!=null&&q.max?e/q.max*100:null})})});
 const names=['Listening','Speaking','Reading','Writing'];const skills=s.sk?names.map((n,k)=>[n,s.sk[k]||'—']):[];
 const g=o=>o?[o.g||'',o.t||'']:['',''];
 const badges=[['Participating',...g(s.pa)],['Self-training',...g(s.st)],['Homework',...g(s.hw)]];
 if(s.ea)badges.push(['English activity',...g(s.ea)]);
 if(s.pt!=null)badges.push(['Performance task',s.pt==='B'?'B':typeof s.pt==='number'?s.pt+'/40':'',typeof s.pt==='number'?'Completed the performance tasks':'']);
 const prev=C.tests.map(t=>{const pv=(s.prev||[]).find(p=>(p.t&&p.t.includes(t.k))||(/^EW/i.test(t.k)&&/English World/i.test(p.t))||(/^TG/i.test(t.k)&&/Top Goal/i.test(p.t)));return{short:t.short||shortOf(t.name),p1:pv&&pv.m!=null&&pv.max?pv.m/pv.max*100:null,p1m:pv?pv.m:null,p1max:pv?pv.max:null}});
 return {period:2,c,i,name:s.n,ar:s.ar||'',tests,secs,skills,badges,overall:mean(tests.map(t=>t.pct)),prev,note:s.note||'',imgs:(s.img||[]).map(x=>({t:x.t,src:x.src})),miss:s.miss||{}};
}
function p2List(c){return P2&&P2.classes[c]?P2.classes[c].students.map((_,k)=>p2Student(c,k+1)):[]}
const cache={};
function list(c,p){const k=c+p;return cache[k]||(cache[k]=p===1?p1Names(c):p2List(c))}

/* ---------- matching names (Arabic or English) ---------- */
const latinTok=s=>String(s).toLowerCase().replace(/['’`]/g,'').split(/[^a-z]+/).filter(Boolean).map(w=>w.length>4&&w.startsWith('al')?w.slice(2):w).filter(w=>!['al','bin','ibn','el'].includes(w));
const lev=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 2;const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]};
const tokEq=(a,b)=>{if(a===b)return true;if(a.startsWith('abd')||b.startsWith('abd'))return a.length>=6&&b.length>=6&&lev(a,b)<=1;return (a.length>=4&&b.length>=4&&(a.slice(0,4)===b.slice(0,4)||lev(a,b)<=1))||(a.length>=3&&b.length>=3&&a.slice(0,3)===b.slice(0,3)&&Math.min(a.length,b.length)<=4&&lev(a,b)<=2)};
function pairScore(a,b){const A=latinTok(a),B=latinTok(b);if(!A.length||!B.length)return {s:0,first:false};const first=tokEq(A[0],B[0]);let s=first?1:0;A.slice(1).forEach(x=>{if(B.slice(1).some(y=>tokEq(x,y)))s++});return {s,first}}
const MAPS={};
function mapOf(c){if(MAPS[c])return MAPS[c];const L2=list(c,2),L1=list(c,1),pairs=[];
 L2.forEach(a=>L1.forEach(b=>{const r=pairScore(a.name,b.name),d=Math.abs(a.i-b.i);if(!r.s)return;if(!r.first&&(r.s<1||d>1))return;pairs.push({a:a.i,b:b.i,s:r.s,first:r.first,d})}));
 pairs.sort((x,y)=>y.s-x.s||x.d-y.d);const m21={},m12={};
 const firstCount=(L,i)=>{const f=latinTok((L.find(x=>x.i===i)||{}).name||'')[0];return L.filter(x=>latinTok(x.name)[0]&&tokEq(latinTok(x.name)[0],f||'#')).length};
 pairs.forEach(p=>{if(m21[p.a]||m12[p.b])return;const ok=p.s>=2||(p.first&&(p.d<=2||(firstCount(L2,p.a)===1&&firstCount(L1,p.b)===1)))||(!p.first&&p.d<=1);if(ok){m21[p.a]=p.b;m12[p.b]=p.a}});
 return MAPS[c]={m21,m12}}
function bestOther(name,c,p){// p = the period to look in; name must be from the other period
 const M=mapOf(c),from=p===1?list(c,2):list(c,1),s=from.find(x=>x.name===name);if(!s)return null;const j=p===1?M.m21[s.i]:M.m12[s.i];return j?list(c,p).find(x=>x.i===j)||null:null}
const STOP=new Set(['تقرير','report','for','of','the','from','to','من','الي','الى','عن','في','على','علي','عايز','عاوز','اعمل','اعملي','اعرض','وريني','هات','طالب','الطالب','للطالب','student','فتره','الفتره','للفتره','و','مع','ركز','قارن','مقارنه','بين','ولي','امر','الامر','parent','رساله','لولي','اختبار','الاختبار','test','period','الفترتين','فترتين','الاولي','الاول','اولي','first','الثانيه','الثاني','ثانيه','second','فصل','الفصل','لفصل','class','كلاس','تحليل','ده','دا','دي','اللي','كل','بالانجليزي','pdf','مين','محتاج','محتاجين','دعم','ضعاف','الضعاف','ضعيف','افضل','الاوائل','اوائل','المتفوقين','top','best','support','طلاب','الطلاب','both','compare','progress','تقدم','مستوي','مستوى','درجات','نتيجه','نتايج','نتائج','بتاع','بتاعه','لـ','ل','يا','لو','سمحت','please','period','periods','vs','versus','change','changes','analysis','between','and','progress','p1','p2','التغير','تغير','والتغير','التطور','تطور','والتطور','التقدم','الفرق','لـ','مفصل','تفصيلي','بالتفصيل','تفصيل','كامل','detailed','full','detail','عن']);
function classOf(text){const t=nrm(text).replace(/\s+/g,'');const m=/(5|6)(a|b|ا|ب|اي|بي)(?![a-z\u0600-\u06ff])/i.exec(t)||/(5|6)(a|b|ا|ب)/i.exec(t);if(!m)return null;const g=m[1],s=/^(b|ب|بي)$/.test(m[2])?'B':'A';const c=g+s;return CLASSES.includes(c)?c:null}
function periodOf(text){const t=nrm(text);if(/الفترتين|فترتين|قارن|مقارنه|compare|both|تقدم|progress/.test(t))return 'both';if(/الاولي|الاول\b|اولي|first|p1|period 1|فتره 1|الفتره 1/.test(t))return 1;if(/الثانيه|الثاني\b|ثانيه|second|p2|period 2|فتره 2|الفتره 2/.test(t))return 2;return null}
function queryTokens(text){return tokens(text).filter(w=>!STOP.has(w)&&!/^\d+$/.test(w)&&!/^(5|6)(a|b|ا|ب)$/.test(w)&&!['a','b','ا','ب','بي','اي'].includes(w)&&w.length>1).map(w=>w.length>3&&/^[وبل]/.test(w)&&/[\u0600-\u06ff]/.test(w)?w:w)}
function matchScore(q,s){
 let sc=0;const arT=tokens(s.ar||''),enT=latinTok(s.name);
 q.forEach(w=>{const variants=[w];if(/^[وبل]/.test(w)&&w.length>3)variants.push(w.slice(1));if(w.startsWith('ال')&&w.length>4)variants.push(w.slice(2));
  if(/[\u0600-\u06ff]/.test(w)){if(arT.some(a=>variants.some(v=>a===v||a==='ال'+v||(v.length>=4&&a.startsWith(v)))))sc++}
  else{const l=latinTok(w)[0];if(l&&enT.some(a=>tokEq(l,a)))sc++}});
 return sc;
}
function findStudents(text,cls){
 const q=queryTokens(text);if(!q.length)return [];
 const out=[];
 (cls?[cls]:CLASSES).forEach(c=>{
  list(c,2).forEach(s=>{const v=matchScore(q,s);if(v)out.push({c,i2:s.i,i1:null,name:s.name,ar:s.ar,sc:v})});
  list(c,1).forEach(s=>{const v=matchScore(q,s);if(!v)return;const o=bestOther(s.name,c,2);const ex=o&&out.find(x=>x.c===c&&x.i2===o.i);if(ex){ex.i1=s.i;ex.sc=Math.max(ex.sc,v)}else out.push({c,i2:o?o.i:null,i1:s.i,name:o?o.name:s.name,ar:o?o.ar:'',sc:v})});
 });
 out.forEach(x=>{if(x.i1==null&&x.i2!=null){const o=bestOther(x.name,x.c,1);if(o)x.i1=o.i}});
 const top=Math.max(0,...out.map(x=>x.sc));return out.filter(x=>x.sc===top);
}

/* ---------- charts (self-contained SVG, same colours as the site) ---------- */
function barSVG(groups,series,title){
 // groups: [{label, values:[v per series]}]; series: [{name,color}]
 const n=groups.length,k=series.length,W=600,H=330,x0=60,x1=580,y0=250,y1=30,Y=p=>y0-(Math.max(0,Math.min(100,p))/100)*(y0-y1);
 const gw=(x1-x0)/Math.max(1,n),bw=Math.min(70,(gw-20)/k);let b='';
 for(let p=0;p<=100;p+=20){const y=Y(p);b+=`<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#d9dee6"/><text x="${x0-8}" y="${y+4}" text-anchor="end" font-size="12" fill-opacity=".7">${p}%</text>`}
 groups.forEach((g,gi)=>{const gx=x0+gi*gw+(gw-bw*k)/2;g.values.forEach((v,si)=>{const x=gx+si*bw;if(v==null){b+=`<text x="${x+bw/2}" y="${y0-8}" text-anchor="middle" font-size="11" fill-opacity=".6">No data</text>`;return}
  b+=`<rect x="${x+3}" y="${Y(v)}" width="${bw-6}" height="${y0-Y(v)}" fill="${series[si].color}" rx="2"/><text x="${x+bw/2}" y="${Y(v)-6}" text-anchor="middle" font-size="13" font-weight="bold">${Math.round(v)}%</text>`});
  b+=`<text x="${x0+gi*gw+gw/2}" y="${y0+22}" text-anchor="middle" font-size="13">${esc(g.label)}</text>`});
 let lx=x0;series.forEach(s=>{b+=`<rect x="${lx}" y="${H-32}" width="14" height="14" fill="${s.color}" rx="2"/><text x="${lx+20}" y="${H-20}" font-size="13">${esc(s.name)}</text>`;lx+=30+s.name.length*7.5});
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:Tahoma,Arial,sans-serif;fill:currentColor;direction:ltr"><title>${esc(title)}</title>${b}</svg>`;
}
function radarSVG(labels,series,title){
 const W=600,H=380,cx=300,cy=185,R=135,n=labels.length;let b='';
 if(n<3)return '';
 const pt=(i,p)=>{const a=-Math.PI/2+i*2*Math.PI/n,r=R*Math.max(0,Math.min(100,p||0))/100;return [cx+r*Math.cos(a),cy+r*Math.sin(a)]};
 [20,40,60,80,100].forEach(p=>{b+=`<polygon points="${labels.map((_,i)=>pt(i,p).join(',')).join(' ')}" fill="none" stroke="#d9dee6"/>`});
 labels.forEach((l,i)=>{const [x,y]=pt(i,100),[tx,ty]=pt(i,118);b+=`<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#d9dee6"/><text x="${tx}" y="${ty+4}" text-anchor="${Math.abs(tx-cx)<10?'middle':tx>cx?'start':'end'}" font-size="13">${esc(l)}</text>`});
 [20,60,100].forEach(p=>{b+=`<text x="${cx+4}" y="${cy-R*p/100+4}" font-size="10" fill-opacity=".6">${p}%</text>`});
 series.forEach(s=>{const pts=s.values.map((v,i)=>pt(i,v));b+=`<polygon points="${pts.map(p=>p.join(',')).join(' ')}" fill="${s.color}" fill-opacity=".22" stroke="${s.color}" stroke-width="2.5"/>`;pts.forEach((p,i)=>{if(s.values[i]!=null)b+=`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${s.color}"/>`})});
 let lx=170;series.forEach(s=>{b+=`<rect x="${lx}" y="${H-24}" width="14" height="14" fill="${s.color}" rx="2"/><text x="${lx+20}" y="${H-12}" font-size="13">${esc(s.name)}</text>`;lx+=40+s.name.length*7.5});
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:Tahoma,Arial,sans-serif;fill:currentColor;direction:ltr"><title>${esc(title)}</title>${b}</svg>`;
}
function hbarSVG(rows,title){ // rows [{label,pct,color}]
 const W=600,rh=30,H=rows.length*rh+20,x0=200,x1=530;let b='';
 rows.forEach((r,i)=>{const y=10+i*rh;b+=`<text x="${x0-10}" y="${y+18}" text-anchor="end" font-size="12">${esc(r.label.length>30?r.label.slice(0,29)+'…':r.label)}</text><rect x="${x0}" y="${y+6}" width="${x1-x0}" height="14" fill="#d9dee6" rx="3"/>`;
  if(r.pct!=null)b+=`<rect x="${x0}" y="${y+6}" width="${(x1-x0)*Math.max(0,Math.min(100,r.pct))/100}" height="14" fill="${r.color||lvlColor(r.pct)}" rx="3"/>`;b+=`<text x="${x1+8}" y="${y+18}" font-size="12" font-weight="bold">${r.pct==null?'—':Math.round(r.pct)+'%'}</text>`});
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:Tahoma,Arial,sans-serif;fill:currentColor;direction:ltr"><title>${esc(title)}</title>${b}</svg>`;
}
const catPct=secs=>CATS.map(c=>{const s=secs.filter(x=>x.cat===c&&x.earned!=null&&x.max);const m=s.reduce((a,x)=>a+x.max,0);return m?s.reduce((a,x)=>a+x.earned,0)/m*100:null});

/* ---------- analysis ---------- */
const TIP={Reading:'Read a short text with him three times a week and ask two questions about it (who, what, why).',
 Vocabulary:'Revise the unit words with picture cards and a five-word quiz at the start of each lesson.',
 Grammar:'Practise the target grammar rule with short sentences he corrects and then writes himself.',
 Writing:'Give him sentence frames, then ask for one short paragraph a week with clear feedback.',
 Spelling:'A weekly spelling list of eight words: look, say, cover, write, check.',
 Communication:'Use short daily question-and-answer drills with everyday classroom situations.',
 Other:'Revise this section with a short worksheet and check it together.'};
function classStats(c,p){const L=list(c,p);const ov=L.map(s=>s.overall).filter(v=>v!=null);
 const tnames=(L.find(s=>s.tests.length)||{tests:[]}).tests.map(t=>t.short);
 const tm=tnames.map((_,k)=>mean(L.map(s=>s.tests[k]&&s.tests[k].pct)));
 const allSecs=[].concat(...L.map(s=>s.secs));
 const rank=L.filter(s=>s.overall!=null).sort((a,b)=>b.overall-a.overall);
 return {L,n:L.length,assessed:ov.length,mean:mean(ov),tnames,tm,cats:catPct(allSecs),
  pass:ov.length?ov.filter(v=>v>=TH.pass).length/ov.length*100:null,mast:ov.length?ov.filter(v=>v>=TH.mastery).length/ov.length*100:null,risk:ov.length?ov.filter(v=>v<TH.atRisk).length/ov.length*100:null,rank};
}
const sgn=v=>v==null?'—':(Math.round(v)>0?'+':'')+Math.round(v)+'%';
const sgnM=v=>{if(v==null)return '—';const a=Math.abs(v),t=a<0.05?'0':Math.abs(a-Math.round(a))<0.05?String(Math.round(a)):a.toFixed(1);return v>0.05?'+'+t:v<-0.05?'-'+t:'0'};
function sdOf(a){const n=a.length;if(n<2)return null;const m=a.reduce((x,y)=>x+y,0)/n;return Math.sqrt(a.reduce((x,v)=>x+(v-m)**2,0)/(n-1))}
function progressOf(m){
 const s2=m.i2?p2Student(m.c,m.i2):null;if(!s2)return null;
 const items=s2.tests.map((t,k)=>{const pv=s2.prev[k]||{};const p1p=pv.p1,p2p=t.pct;let dp=null,dm=null,trend='none';
  if(p1p!=null&&p2p!=null){dp=p2p-p1p;if(pv.p1max===t.max&&pv.p1m!=null&&t.earned!=null)dm=t.earned-pv.p1m;trend=dp>0.05?'up':dp<-0.05?'down':'same'}
  return {short:t.short,p1m:pv.p1m,p1max:pv.p1max,p1p,p2m:t.earned,p2max:t.max,p2p,absent:t.absent,dp,dm,trend}});
 const mt=items.filter(x=>x.dp!=null);if(!items.some(x=>x.p1p!=null))return {items,none:true};
 let ov1=null,ov2=null,odp=null,odm=null,otrend='none';
 if(mt.length){ov1=mean(mt.map(x=>x.p1p));ov2=mean(mt.map(x=>x.p2p));odp=ov2-ov1;const d=mt.map(x=>x.dm).filter(v=>v!=null);if(d.length===mt.length)odm=mean(d);otrend=odp>0.05?'up':odp<-0.05?'down':'same'}
 const ups=mt.filter(x=>x.trend==='up'),downs=mt.filter(x=>x.trend==='down');
 const higher=odp==null?'—':otrend==='up'?'Period 2 (تقدم)':otrend==='down'?'Period 1 (هبوط)':'Equal (ثبات)';
 const upTxt=ups.length?ups.map(x=>`${x.short} (${sgn(x.dp)})`).join(', '):'None';
 const dnTxt=downs.length?downs.map(x=>`${x.short} (${sgn(x.dp)})`).join(', '):'None';
 const insight=otrend==='up'?`Overall progress of ${sgn(odp)} in Period 2 compared to Period 1${downs.length?` (note the decline in ${downs.map(x=>x.short).join(' & ')}, which needs targeted review)`:''}.`
  :otrend==='down'?`Overall decline of ${sgn(odp)} in Period 2 compared to Period 1; targeted follow-up is recommended in ${downs.map(x=>x.short).join(' & ')}${ups.length?`, while keeping the progress in ${ups.map(x=>x.short).join(' & ')}`:''}.`
  :otrend==='same'?'Consistent level across both periods (0% change).':'Only one period has a matching score for each test so far; both periods are needed to measure change.';
 return {items,ov1,ov2,odp,odm,otrend,ups,downs,higher,upTxt,dnTxt,insight};
}
function detailOf(m,p,s,K){
 const L=K.L;
 const results=s.tests.map((t,k)=>{const ps=L.map(x=>x.tests[k]&&x.tests[k].pct).filter(v=>v!=null);const mu=mean(ps),sd=sdOf(ps);
  const z=t.pct!=null&&sd?(t.pct-mu)/sd:null,pr=t.pct!=null&&ps.length?(ps.filter(v=>v<t.pct).length+.5*ps.filter(v=>v===t.pct).length)/ps.length*100:null;
  return {name:t.name,short:t.short,earned:t.earned,max:t.max,pct:t.pct,absent:t.absent,level:lvl(t.pct),z,pr,classMean:mu}});
 const byTest=[...new Set(s.secs.map(x=>x.test))].map(tn=>{const q=s.secs.filter(x=>x.test===tn&&x.pct!=null);return {test:tn,strong:q.filter(x=>x.pct>=80).map(x=>x.label),weak:q.filter(x=>x.pct<60).map(x=>x.label)}});
 let weakest=null;s.secs.forEach(x=>{if(x.pct!=null&&(!weakest||x.pct<weakest.pct))weakest=x});
 const ov=s.overall;let plan=null;
 if(ov!=null){const tier=ov>=90?['Enrichment','Higher-order reading, creative writing and an individual challenge target.']:ov>=80?['Maintain and extend','Extension tasks on the weakest section; keep accuracy high.']:ov>=70?['Tier 1 — classroom support','Short in-class practice and feedback on the weakest section.']:ov>=50?['Tier 2 — targeted small group','Two short small-group sessions a week for three weeks on the priority skill.']:['Tier 3 — intensive support','Individual support several times a week, with a diagnostic check first.'];
  const focus=weakest&&weakest.pct<80?`${weakest.label} (${weakest.test}, now ${fp(weakest.pct)})`:'the lowest-scoring area of the next test';
  plan=[['Readiness',ov>=80?'Meets the standard':ov>=70?'Approaching mastery':ov>=50?'Requires targeted support':'Requires intensive intervention'],['Support level',tier[0]],['Priority skill',focus],['SMART target',`Within four weeks, raise ${focus} to at least ${Math.min(100,Math.max(80,Math.ceil(((weakest&&weakest.pct)||ov)/10)*10+10))}% on a short check of the same skill.`],['Strategy',tier[1]],['Follow-up','Re-check the priority skill with a short quiz after four weeks; review at the next periodic test.']]}
 const prog=progressOf(m);
 const progChart=prog&&!prog.none?barSVG([...prog.items.map(x=>({label:x.short,values:[x.p1p,x.p2p]})),...(prog.odp!=null?[{label:'Overall',values:[prog.ov1,prog.ov2]}]:[])],[{name:'Period 1 · الأولى',color:CP1},{name:'Period 2 · الثانية',color:C1}],'Period 1 vs Period 2 performance comparison'):null;
 return {results,byTest,plan,prog,progChart,imgs:s.imgs||[],skillRows:s.skillRows||[]};
}
function studentReport(m,p,opt){
 // m: match {c,i1,i2}; p: 1|2
 const s=p===1?(m.i1?p1Student(m.c,m.i1):null):(m.i2?p2Student(m.c,m.i2):null);
 if(!s)return null;
 const K=classStats(m.c,p);const pos=K.rank.findIndex(x=>x.i===s.i);
 const P=[],nm=s.name,cat=catPct(s.secs);
 const done=s.tests.filter(t=>t.pct!=null);
 if(!done.length)P.push(`No ${PERIOD_NAME[p]} results have been entered for ${nm} yet. Missing results are never counted as zero.`);
 else{
  P.push(`In the ${PERIOD_NAME[p]}, ${nm} (Class ${m.c}) scored ${listEn(done.map(t=>`${fm(t.earned)}/${fm(t.max)} in ${t.short} (${fp(t.pct)})`))}. His overall result is ${fp(s.overall)}, which is “${lvl(s.overall)}”.`);
  if(K.mean!=null){const d=Math.round(s.overall-K.mean);P.push(d>=3?`He is ${d} points above the class average (${fp(K.mean)})${pos>=0?` and ranks ${pos+1} of ${K.rank.length} assessed students`:''}.`:d<=-3?`He is ${-d} points below the class average (${fp(K.mean)})${pos>=0?` and ranks ${pos+1} of ${K.rank.length} assessed students`:''}.`:`He is close to the class average (${fp(K.mean)})${pos>=0?` and ranks ${pos+1} of ${K.rank.length} assessed students`:''}.`)}
  const miss=s.tests.filter(t=>t.pct==null);if(miss.length)P.push(`No result yet for ${listEn(miss.map(t=>t.short))}${miss.some(t=>t.absent)?' (absent)':''}; the overall result uses the entered test only.`);
 }
 const strong=CATS.filter((c,k)=>cat[k]!=null&&cat[k]>=80),weak=CATS.filter((c,k)=>cat[k]!=null&&cat[k]<60),mid=CATS.filter((c,k)=>cat[k]!=null&&cat[k]>=60&&cat[k]<80);
 const cv=c=>`${c} (${fp(cat[CATS.indexOf(c)])})`;
 if(strong.length)P.push(`Strengths: ${listEn(strong.map(cv))}.`);
 if(mid.length)P.push(`Developing: ${listEn(mid.map(cv))}.`);
 if(weak.length)P.push(`Needs support: ${listEn(weak.map(cv))}.`);
 const weakQ=s.secs.filter(x=>x.pct!=null&&x.pct<60);
 if(weakQ.length)P.push(`Questions below 60%: ${listEn(weakQ.map(x=>`${x.test} ${x.label} (${fm(x.earned)}/${fm(x.max)})`))}.`);
 // period comparison
 let cmp=null;
 if(p===2&&s.prev){const items=s.tests.map((t,k)=>({short:t.short,p1:s.prev[k]&&s.prev[k].p1,p2:t.pct})).filter(x=>x.p1!=null||x.p2!=null);
  const both=items.filter(x=>x.p1!=null&&x.p2!=null);if(items.some(x=>x.p1!=null))cmp={items,ov1:mean(both.map(x=>x.p1)),ov2:mean(both.map(x=>x.p2))};
  if(cmp&&both.length){const d=Math.round(cmp.ov2-cmp.ov1);P.push(`Compared with the First Period Test (same tests only): ${fp(cmp.ov1)} → ${fp(cmp.ov2)}, ${d>0?'up '+d+' points (progress)':d<0?'down '+(-d)+' points (decline)':'stable'}. ${both.map(x=>{const e=Math.round(x.p2-x.p1);return `${x.short}: ${fp(x.p1)} → ${fp(x.p2)} (${e>0?'+':''}${e})`}).join('; ')}.`)}
 }
 if(p===1&&opt.both&&m.i2){const s2=p2Student(m.c,m.i2);if(s2&&s2.overall!=null&&s.overall!=null){const d=Math.round(s2.overall-s.overall);P.push(`In the Second Periodic Test his overall result is ${fp(s2.overall)} (${d>0?'+':''}${d} points).`)}}
 const sk=s.skills.filter(x=>x[1]&&x[1]!=='—');if(sk.length)P.push(`Skill grades: ${sk.map(x=>x[0].trim()+' '+x[1]).join(', ')}.`);
 const bd=s.badges.filter(x=>x[1]||x[2]);if(bd.length)P.push(bd.map(x=>`${x[0]}: ${x[1]?x[1]+(x[2]?' – ':''):''}${x[2]}`).join('. ')+'.');
 const tips=(weak.length?weak:mid.slice().sort((a,b)=>cat[CATS.indexOf(a)]-cat[CATS.indexOf(b)]).slice(0,2)).map(c=>c+': '+TIP[c]);
 if(!tips.length&&done.length)tips.push('Keep him challenged with one extension task per unit and praise his effort.');
 const charts={};
 if(done.length){
  charts.bar=barSVG(s.tests.map((t,k)=>({label:t.short,values:[t.pct,K.tm[k]]})),[{name:nm.split(' ')[0],color:C1},{name:'Class average',color:C2}],'Student and class average by test');
  const lab=CATS.filter((c,k)=>cat[k]!=null||K.cats[k]!=null);const idx=lab.map(c=>CATS.indexOf(c));
  if(lab.length>=3)charts.radar=radarSVG(lab,[{name:nm.split(' ')[0],color:C1,values:idx.map(k=>cat[k])},{name:'Class',color:C2,values:idx.map(k=>K.cats[k])}],'Skill areas');
  if(cmp)charts.cmp=barSVG(cmp.items.map(x=>({label:x.short,values:[x.p1,x.p2]})),[{name:'First Period',color:CP1},{name:'Second Period',color:C1}],'First and Second Period by test');
  charts.secs=hbarSVG(s.secs.map(x=>({label:x.test+' · '+x.label,pct:x.pct})),'Score by question');
 }
 const D=(opt.detail||opt.progress)?detailOf(m,p,s,K):null;if(D)charts.cmp=null;
 if(opt.progress&&!opt.detail){for(const k in charts)delete charts[k];const keep=P.filter(x=>/^In the |^Compared with|^No |^In the Second/.test(x));P.length=0;P.push(...keep)}
 return {kind:'student',s,p,K,pos,P,tips,cmp,charts,opt,D,c:m.c,title:nm,sub:opt.progress&&!opt.detail?`Class ${m.c} · Period 1 vs Period 2 Progress & Change Analysis`:`Class ${m.c} · ${PERIOD_NAME[p]} · First Term${D?' · Detailed report':''}`};
}
function classReport(c,p,opt){
 const K=classStats(c,p);const P=[];
 if(!K.assessed)P.push(`No ${PERIOD_NAME[p]} results have been entered for Class ${c} yet.`);
 else{
  P.push(`Class ${c}, ${PERIOD_NAME[p]}: ${K.assessed} of ${K.n} students have results. The class average is ${fp(K.mean)} (“${lvl(K.mean)}”). ${K.tnames.map((t,k)=>`${t}: ${fp(K.tm[k])}`).join(', ')}.`);
  P.push(`Pass rate (${TH.pass}% or more): ${fp(K.pass)}. Mastery (${TH.mastery}% or more): ${fp(K.mast)}. Below ${TH.atRisk}%: ${fp(K.risk)}.`);
  const st=CATS.filter((x,k)=>K.cats[k]!=null&&K.cats[k]>=80),wk=CATS.filter((x,k)=>K.cats[k]!=null&&K.cats[k]<65);
  if(st.length)P.push(`Strongest skill areas: ${listEn(st.map(x=>`${x} (${fp(K.cats[CATS.indexOf(x)])})`))}.`);
  if(wk.length)P.push(`Weakest skill areas: ${listEn(wk.map(x=>`${x} (${fp(K.cats[CATS.indexOf(x)])})`))}.`);
  const missing=K.L.filter(s=>s.overall==null);if(missing.length)P.push(`No results yet: ${missing.length} student${missing.length===1?'':'s'}. They are not counted as zero.`);
 }
 let cmp=null;
 if(p===2||opt.both){const K1=classStats(c,1),K2=p===2?K:classStats(c,2);if(K1.assessed&&K2.assessed){cmp={K1,K2};const d=Math.round(K2.mean-K1.mean);P.push(`First Period average ${fp(K1.mean)} → Second Period ${fp(K2.mean)} (${d>0?'+':''}${d} points). The two periods use different papers, so read this as a guide.`)}}
 const top=K.rank.slice(0,opt.n||5),sup=K.rank.filter(s=>s.overall<60).reverse();
 const tips=CATS.filter((x,k)=>K.cats[k]!=null&&K.cats[k]<65).map(x=>x+': '+TIP[x].replace(/ him /g,' students ').replace(/ his /g,' their ').replace(/^Read a short text with him/,'Read a short text with the class'));
 const charts={};
 if(K.assessed){
  charts.bar=barSVG(K.tnames.map((t,k)=>({label:t,values:cmp&&p===2?[(()=>{const j=cmp.K1.tnames.findIndex(x=>x===t||x.slice(0,2)===t.slice(0,2));return j>=0?cmp.K1.tm[j]:null})(),K.tm[k]]:[K.tm[k]]})),cmp&&p===2?[{name:'First Period',color:CP1},{name:'Second Period',color:C1}]:[{name:'Class average',color:C1}],'Class average by test');
  const lab=CATS.filter((x,k)=>K.cats[k]!=null);if(lab.length>=3)charts.radar=radarSVG(lab,[{name:'Class '+c,color:C1,values:lab.map(x=>K.cats[CATS.indexOf(x)])}],'Class skill areas');
  charts.lv=hbarSVG(LV.map(l=>{const k=K.rank.filter(s=>lvl(s.overall)===l[0]).length;return{label:`${l[0]} (${k})`,pct:K.assessed?k/K.assessed*100:null,color:lvlColor(l[1]+1)}}),'Students by level');
 }
 return {kind:'class',K,p,P,tips,top,sup,cmp,charts,opt,c,title:'Class '+c,sub:`${PERIOD_NAME[p]} · First Term · Class analysis`};
}
function classProgress(c){
 const L=list(c,2),rows=[];L.forEach(s=>{const g=progressOf({c,i2:s.i});if(g&&!g.none&&g.odp!=null)rows.push({name:s.name,ov1:g.ov1,ov2:g.ov2,odp:g.odp,odm:g.odm,otrend:g.otrend,g})});
 const tests=(L.find(s=>s.tests.length)||{tests:[]}).tests.map(t=>t.short);
 const per=tests.map((t,k)=>{const pr=L.map(s=>{const g=progressOf({c,i2:s.i});const x=g&&g.items&&g.items[k];return x&&x.p1p!=null&&x.p2p!=null?x:null}).filter(Boolean);return {short:t,n:pr.length,p1:mean(pr.map(x=>x.p1p)),p2:mean(pr.map(x=>x.p2p))}});
 const ov1=mean(rows.map(r=>r.ov1)),ov2=mean(rows.map(r=>r.ov2)),odp=ov1!=null&&ov2!=null?ov2-ov1:null;
 const up=rows.filter(r=>r.otrend==='up').sort((a,b)=>b.odp-a.odp),dn=rows.filter(r=>r.otrend==='down').sort((a,b)=>a.odp-b.odp),eq=rows.filter(r=>r.otrend==='same');
 const P=[];
 if(!rows.length)P.push(`No student in Class ${c} has scores in both periods yet, so the change cannot be measured.`);
 else{P.push(`Class ${c}: ${rows.length} of ${L.length} students have scores in both periods. The class average moved from ${fp(ov1)} in Period 1 to ${fp(ov2)} in Period 2 (${sgn(odp)}).`);
  P.push(`${up.length} student${up.length===1?'':'s'} progressed, ${dn.length} declined and ${eq.length} stayed the same.`);
  P.push(per.filter(x=>x.n).map(x=>`${x.short}: ${fp(x.p1)} → ${fp(x.p2)} (${sgn(x.p2-x.p1)}, ${x.n} students)`).join('; ')+'.');
  if(dn.length)P.push(`Biggest declines: ${listEn(dn.slice(0,5).map(r=>`${r.name} (${sgn(r.odp)})`))}. These students need a short follow-up on the units they found harder.`);
  if(up.length)P.push(`Biggest progress: ${listEn(up.slice(0,5).map(r=>`${r.name} (${sgn(r.odp)})`))}.`);}
 const charts={};if(rows.length)charts.bar=barSVG([...per.filter(x=>x.n).map(x=>({label:x.short,values:[x.p1,x.p2]})),{label:'Overall',values:[ov1,ov2]}],[{name:'Period 1 · الأولى',color:CP1},{name:'Period 2 · الثانية',color:C1}],'Class average, Period 1 vs Period 2');
 rows.sort((a,b)=>b.odp-a.odp);
 return {kind:'cprog',c,p:2,rows,per,ov1,ov2,odp,up,dn,eq,P,tips:[],charts,opt:{},n:L.length,title:'Class '+c,sub:'Period 1 vs Period 2 Progress & Change Analysis · First Term'};
}
function parentMsg(R){
 const s=R.s;if(s.overall==null)return '';const cat=catPct(s.secs),st=CATS.filter((c,k)=>cat[k]!=null&&cat[k]>=80),wk=CATS.filter((c,k)=>cat[k]!=null&&cat[k]<60);
 return `Dear parent of ${s.name},\nWe would like to share your son's results in the English ${PERIOD_NAME[R.p]}: his overall result is ${fp(s.overall)} (${lvl(s.overall)}).${st.length?`\nWe are pleased with his strengths in ${listEn(st)}.`:''}${wk.length?`\nWe kindly ask you to follow up with him at home on ${listEn(wk)}, and we will keep supporting him in class.`:'\nWe wish him continued success.'}\nWith thanks and appreciation,\nMr. Hamada Dife – English Teacher`;
}

/* ---------- report HTML ---------- */
const reports={};let seq=0;
function kpis(R){if(R.kind==='cprog')return [['Class change',sgn(R.odp),`${fp(R.ov1)} → ${fp(R.ov2)}`,R.odp==null?'':Math.round(R.odp)>0?'#1f7a4d':Math.round(R.odp)<0?'#b3382c':'#a86a00'],['Progress',String(R.up.length),'students','#1f7a4d'],['Decline',String(R.dn.length),'students','#b3382c'],['Stable',String(R.eq.length),'students','']];
 if(R.kind==='student'){const s=R.s;return [['Overall result',fp(s.overall),lvl(s.overall),lvlColor(s.overall)],['Class average',fp(R.K.mean),'same tests','' ],['Rank in class',R.pos>=0?(R.pos+1)+' / '+R.K.rank.length:'—','assessed students','']]}
 const K=R.K;return [['Class average',fp(K.mean),lvl(K.mean),lvlColor(K.mean)],['Students assessed',K.assessed+' / '+K.n,'with results',''],['Pass rate',fp(K.pass),TH.pass+'% or more',''],['Below '+TH.atRisk+'%',fp(K.risk),'need support','']]}
const trCls=t=>t==='up'?'d-up':t==='down'?'d-dn':t==='same'?'d-eq':'';
const stPill=(dp,t)=>dp==null||t==='none'?'<span class="pill none">No P1/P2 pair</span>':t==='up'?`<span class="pill up">▲ Progress · تقدم <bdi dir="ltr">(${sgn(dp)})</bdi></span>`:t==='down'?`<span class="pill dn">▼ Decline · هبوط <bdi dir="ltr">(${sgn(dp)})</bdi></span>`:'<span class="pill eq">● Stable · ثبات <bdi dir="ltr">(0%)</bdi></span>';
function detailHTML(R){const D=R.D,only=R.opt.progress&&!R.opt.detail;let h='';
 if(!only)h+=`<h3>Results in detail</h3><div class="scroll"><table><thead><tr><th>Test</th><th>Marks earned</th><th>Marks available</th><th>%</th><th>Performance level</th><th>Class average</th><th>z-score</th><th>Percentile rank</th></tr></thead><tbody>${D.results.map(r=>`<tr><td>${esc(r.name)}</td><td class="num">${r.earned!=null?fm(r.earned):r.absent?'Absent':'No data'}</td><td class="num">${fm(r.max)}</td><td class="num">${fp(r.pct)}</td><td>${esc(r.level)}</td><td class="num">${fp(r.classMean)}</td><td class="num">${r.z==null?'—':fm(r.z)}</td><td class="num">${fp(r.pr)}</td></tr>`).join('')}</tbody></table></div>`;
 h+=`<h3>Period 1 vs Period 2 Progress &amp; Change Analysis · تحليل التغير والتطور بين الفترتين</h3>`;
 const P=D.prog;
 if(!P||P.none)h+=`<p class="muted">No First Period Test scores are recorded for this student, so the Period 1 vs Period 2 comparison is not available yet.</p>`;
 else{h+=`<div class="scroll"><table><thead><tr><th>Test</th><th>Period 1 · الأولى</th><th>Period 2 · الثانية</th><th>Mark change</th><th>% change</th><th>Status / الحالة</th></tr></thead><tbody>${P.items.map(x=>`<tr><td>${esc(x.short)}</td><td class="num">${x.p1m!=null?fm(x.p1m)+'/'+fm(x.p1max)+' ('+fp(x.p1p)+')':'No data'}</td><td class="num">${x.p2m!=null?fm(x.p2m)+'/'+fm(x.p2max)+' ('+fp(x.p2p)+')':x.absent?'Absent':'No data'}</td><td class="num ${trCls(x.trend)}">${sgnM(x.dm)}</td><td class="num ${trCls(x.trend)}">${sgn(x.dp)}</td><td>${stPill(x.dp,x.trend)}</td></tr>`).join('')}${P.odp!=null?`<tr style="background:var(--bg)"><td><b>Overall (matched)</b></td><td class="num"><b>${fp(P.ov1)}</b></td><td class="num"><b>${fp(P.ov2)}</b></td><td class="num ${trCls(P.otrend)}"><b>${sgnM(P.odm)}</b></td><td class="num ${trCls(P.otrend)}"><b>${sgn(P.odp)}</b></td><td>${stPill(P.odp,P.otrend)}</td></tr>`:''}</tbody></table></div>`;
  if(D.progChart)h+=`<div class="as-chart" style="max-width:620px"><h4>Period 1 vs Period 2 performance comparison</h4>${D.progChart}</div>`;
  h+=`<div class="kpis">${[[P.odp!=null?sgn(P.odp)+(P.odm!=null?' ('+sgnM(P.odm)+')':''):'—','Overall change · مقدار التغير'],[P.higher,'Higher period · الفترة الأعلى'],[P.upTxt,'Progress areas · مواطن التقدم'],[P.dnTxt,'Decline areas · مواطن الهبوط']].map(k=>`<div class="kpi"><b style="font-size:1.05rem">${esc(k[0])}</b><span>${esc(k[1])}</span></div>`).join('')}</div><p>${esc(P.insight)}</p><p class="muted">Period 1 and Period 2 assess different units; the percentages show score movement between periods.</p>`}
 if(only)return h;
 if(D.byTest.length)h+=`<h3>Strengths and areas for improvement</h3><div class="two">${D.byTest.map(b=>`<div><b>${esc(b.test)}</b><p><span class="k">Strengths:</span> ${esc(b.strong.join('; ')||'No section at 80% or above yet.')}</p><p><span class="k">Weaknesses:</span> ${esc(b.weak.join('; ')||'No section below 60%.')}</p></div>`).join('')}</div>`;
 if(D.skillRows.length)h+=`<h3>Skill analysis</h3><div class="scroll"><table><thead><tr><th>Test</th><th>Skill assessed</th><th>Marks</th><th>%</th><th>Interpretation</th><th>Next step</th></tr></thead><tbody>${D.skillRows.map(r=>`<tr><td>${esc(r.test)}</td><td>${esc(r.skill)}</td><td class="num">${esc(r.marks)}</td><td class="num">${esc(r.pct)}</td><td>${esc(r.interp)}</td><td>${esc(r.next)}</td></tr>`).join('')}</tbody></table></div>`;
 if(D.plan)h+=`<h3>Readiness and individual plan</h3><table><tbody>${D.plan.map(r=>`<tr><td class="k">${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table><p class="muted">Recommendation for teacher review.</p>`;
 return h}
function reportHTML(R){
 const id='asr'+(++seq);reports[id]=R;
 let h=`<div class="as-report" id="${id}" dir="ltr" lang="en"><div class="as-head"><div><span class="as-eyebrow">${R.kind==='student'?'STUDENT REPORT':R.kind==='cprog'?'CLASS PROGRESS REPORT':'CLASS REPORT'} · AJYAL AL-MAWAHIB SCHOOLS</span><h2>${esc(R.title)}${R.kind==='student'&&R.s.ar?` <small dir="rtl" lang="ar">${esc(R.s.ar)}</small>`:''}</h2><p class="muted">${esc(R.sub)}</p></div>`;
 h+=`<div class="as-btns"><button class="dl" data-as="pdf" data-rep="${id}">⬇ Download PDF</button><button class="as-b" data-as="print" data-rep="${id}">Print</button><button class="as-b" data-as="copy" data-rep="${id}">Copy text</button></div></div>`;
 h+=`<div class="kpis">${kpis(R).map(k=>`<div class="kpi"><span>${k[0]}</span><b${k[3]?` style="color:${k[3]}"`:''}>${esc(k[1])}</b><span>${esc(k[2])}</span></div>`).join('')}</div>`;
 h+=`<h3>Analysis</h3>${R.P.map(p=>`<p>${esc(p)}</p>`).join('')}`;
 const ch=R.charts;
 if(ch.bar||ch.radar){h+=`<h3>Charts</h3><div class="two">${ch.bar?`<div class="as-chart"><h4>${R.kind==='student'?'Student and class average by test':R.kind==='cprog'?'Class average, Period 1 vs Period 2':R.cmp&&R.p===2?'First and Second Period by test':'Class average by test'}</h4>${ch.bar}</div>`:''}${ch.radar?`<div class="as-chart"><h4>Skill areas (radar)</h4>${ch.radar}</div>`:''}</div>`}
 if(ch.cmp)h+=`<div class="as-chart" style="max-width:560px"><h4>First and Second Period by test</h4>${ch.cmp}</div>`;
 if(ch.secs)h+=`<div class="as-chart"><h4>Score by question</h4>${ch.secs}</div>`;
 if(ch.lv)h+=`<div class="as-chart" style="max-width:720px"><h4>Students by level</h4>${ch.lv}</div>`;
 if(R.kind==='cprog'&&R.rows.length)h+=`<h3>Student by student</h3><div class="scroll"><table><thead><tr><th>Student</th><th>Period 1 · الأولى</th><th>Period 2 · الثانية</th><th>% change</th><th>Status / الحالة</th></tr></thead><tbody>${R.rows.map(r=>`<tr><td>${esc(r.name)}</td><td class="num">${fp(r.ov1)}</td><td class="num">${fp(r.ov2)}</td><td class="num ${trCls(r.otrend)}">${sgn(r.odp)}</td><td>${stPill(r.odp,r.otrend)}</td></tr>`).join('')}</tbody></table></div><p class="muted">Only tests with a score in both periods are compared. Period 1 and Period 2 assess different units.</p>`;
 if(R.kind==='class'&&R.K&&R.K.assessed){h+=`<div class="two"><div><h4>Top ${R.top.length}</h4><ol>${R.top.map(s=>`<li>${esc(s.name)} <small>${fp(s.overall)}</small></li>`).join('')}</ol></div><div><h4>Below 60% (need support)</h4>${R.sup.length?`<ul>${R.sup.map(s=>`<li>${esc(s.name)} <small>${fp(s.overall)}</small></li>`).join('')}</ul>`:'<p class="muted">No student is below 60%.</p>'}</div></div>`}
 if(R.D)h+=detailHTML(R);
 if(R.tips.length&&!(R.opt&&R.opt.progress&&!R.opt.detail))h+=`<h3>Recommendations</h3><ul>${R.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`;
 if(R.D&&R.D.imgs.length&&!R.opt.progress)h+=`<h3>Test papers · أوراق الاختبار</h3>${R.D.imgs.map(x=>`<details class="paper" open><summary>Test paper: ${esc(x.t)}</summary><a href="${esc(x.src)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(x.src)}" alt="Scanned paper: ${esc(x.t)}"></a></details>`).join('')}`;
 if(R.kind==='student'&&R.opt.parent){const m=parentMsg(R);if(m)h+=`<h3>Message to parent</h3><p class="as-msg">${esc(m).replace(/\n/g,'<br>')}</p><p class="muted" dir="rtl" lang="ar">الرسالة دي نص بتنسخه وتبعته بنفسك، المساعد مش بيبعت حاجة لحد.</p>`}
 h+=`<p class="muted">Results come from this page only. Missing results are never counted as zero.</p></div>`;
 return h;
}
function plainText(R){
 let t=`${R.kind==='student'?'Student report':'Class report'}: ${R.title}\n${R.sub}\n\n`+kpis(R).map(k=>`${k[0]}: ${k[1]} (${k[2]})`).join('\n')+'\n\n'+R.P.join('\n')+'\n';
 if(R.kind==='cprog'&&R.rows.length)t+=`\nStudent by student:\n${R.rows.map(r=>`- ${r.name}: ${fp(r.ov1)} → ${fp(r.ov2)} (${sgn(r.odp)})`).join('\n')}\n`;
 if(R.kind==='class'&&R.K&&R.K.assessed)t+=`\nTop students:\n${R.top.map((s,k)=>`${k+1}. ${s.name} ${fp(s.overall)}`).join('\n')}\n\nBelow 60%:\n${R.sup.map(s=>`- ${s.name} ${fp(s.overall)}`).join('\n')||'- none'}\n`;
 if(R.D){const D=R.D;t+=`\nResults in detail:\n${D.results.map(r=>`- ${r.short}: ${r.earned!=null?fm(r.earned)+'/'+fm(r.max)+' ('+fp(r.pct)+')':'No data'}, ${r.level}, class ${fp(r.classMean)}, z ${r.z==null?'—':fm(r.z)}, percentile ${fp(r.pr)}`).join('\n')}\n`;
  if(D.prog&&!D.prog.none){const P=D.prog;t+=`\nPeriod 1 vs Period 2 Progress & Change:\n${P.items.map(x=>`- ${x.short}: ${fp(x.p1p)} → ${fp(x.p2p)} (${sgn(x.dp)})`).join('\n')}\nOverall change: ${sgn(P.odp)} · Higher period: ${P.higher}\nProgress areas: ${P.upTxt} · Decline areas: ${P.dnTxt}\n${P.insight}\n`}
  if(D.plan)t+=`\nReadiness and individual plan:\n${D.plan.map(r=>`- ${r[0]}: ${r[1]}`).join('\n')}\n`}
 if(R.tips.length)t+=`\nRecommendations:\n${R.tips.map(x=>'- '+x).join('\n')}\n`;
 if(R.kind==='student'&&R.opt.parent){const m=parentMsg(R);if(m)t+=`\n${m}\n`}
 return t;
}

/* ---------- PDF (canvas pages, same charts) ---------- */
function pdfFromPages(images){
 const enc=new TextEncoder(),chunks=[],offsets=[0];let pos=0;
 const put=v=>{const b=typeof v==='string'?enc.encode(v):v;chunks.push(b);pos+=b.length};
 const obj=(id,body)=>{offsets[id]=pos;put(`${id} 0 obj\n`);put(body);put('\nendobj\n')};
 put('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,`<< /Type /Pages /Count ${images.length} /Kids [${images.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`);
 images.forEach((im,i)=>{const id=3+i*3;obj(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);offsets[id+1]=pos;put(`${id+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.length} >>\nstream\n`);put(im);put('\nendstream\nendobj\n');const stream='q 595.28 0 0 841.89 0 0 cm /Im Do Q';obj(id+2,`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)});
 const start=pos;put(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);for(let i=1;i<offsets.length;i++)put(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);put(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);return new Blob(chunks,{type:'application/pdf'});
}
const svgImg=svg=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;const vb=/viewBox="0 0 (\d+) (\d+)"/.exec(svg)||[0,600,330];i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('fill:currentColor','fill:#1b2430').replace('<svg ',`<svg width="${vb[1]*2}" height="${vb[2]*2}" `))});
async function makePDF(id){
 const R=reports[id];const W=1190,H=1684,L=85,X=1105;
 const logo=document.querySelector('.hero img');if(logo&&!logo.complete)await logo.decode().catch(()=>{});
 const imgs=[];let cv,ctx,y;
 const fin=()=>{if(!cv)return;ctx.direction='ltr';ctx.textAlign='center';ctx.fillStyle='#5b6675';ctx.font='20px Tahoma, Arial';ctx.fillText(`Created by Mr. Hamada Dife  •  ${imgs.length+1}`,W/2,H-55);const b=atob(cv.toDataURL('image/jpeg',.93).split(',')[1]);imgs.push(Uint8Array.from(b,c=>c.charCodeAt(0)));cv=null};
 const page=()=>{fin();cv=document.createElement('canvas');cv.width=W;cv.height=H;ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.fillStyle=C1;ctx.fillRect(0,0,W,14);
  if(logo&&logo.naturalWidth){const r=Math.min(120/logo.naturalWidth,120/logo.naturalHeight);ctx.drawImage(logo,L-10,34,logo.naturalWidth*r,logo.naturalHeight*r)}
  ctx.direction='ltr';ctx.textAlign='left';ctx.fillStyle='#1b2430';ctx.font='bold 34px Tahoma, Arial';ctx.fillText('Ajyal Al-Mawahib Schools',230,80);ctx.font='bold 27px Tahoma, Arial';ctx.fillStyle=C1;ctx.fillText((R.kind==='student'?'Student report · ':R.kind==='cprog'?'Class progress · ':'Class report · ')+R.title,230,124);ctx.font='21px Tahoma, Arial';ctx.fillStyle='#5b6675';ctx.fillText(R.sub,230,160);
  ctx.fillStyle='#d9dee6';ctx.fillRect(L,188,X-L,2);y=215};
 const need=h=>{if(!cv||y+h>H-100)page()};
 const text=(s,size=22,color='#1b2430',bold=false,gap=1.5)=>{ctx.font=(bold?'bold ':'')+size+'px Tahoma, Arial';const words=String(s).split(/\s+/),lines=[];let cur='';for(const w of words){const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>X-L&&cur){lines.push(cur);cur=w}else cur=t}if(cur)lines.push(cur);for(const ln of lines){need(size*gap);ctx.font=(bold?'bold ':'')+size+'px Tahoma, Arial';ctx.fillStyle=color;ctx.direction='ltr';ctx.textAlign='left';ctx.fillText(ln,L,y+size);y+=size*gap}};
 const head=s=>{y+=12;need(70);text(s,28,C1,true,1.45);y+=4};
 const pic=async(svg,label,wFrac=1,ratio)=>{if(!svg)return;const im=await svgImg(svg);const w=(X-L)*wFrac,h=w*(im.height/im.width);need(h+40);ctx.fillStyle='#5b6675';ctx.font='20px Tahoma, Arial';ctx.textAlign='left';ctx.fillText(label,L,y+20);y+=30;ctx.drawImage(im,L,y,w,h);y+=h+12};
  const table=(cols,rows,boldLast)=>{const total=cols.reduce((a,c)=>a+c[1],0),sc=(X-L)/total;const ws=cols.map(c=>c[1]*sc);
   const wrap=(s,w,font)=>{ctx.font=font;const words=String(s).split(/\s+/),out=[];let cur='';for(const wd of words){const t=cur?cur+' '+wd:wd;if(ctx.measureText(t).width>w-12&&cur){out.push(cur);cur=wd}else cur=t}if(cur)out.push(cur);return out.length?out:['']};
   const row=(cells,hd,bold,color)=>{const font=(hd||bold?'bold ':'')+(hd?15:16)+'px Tahoma, Arial';const ls=cells.map((c,j)=>wrap(c,ws[j],font));const rh=Math.max(...ls.map(l=>l.length))*21+14;if(!cv||y+rh>H-100){page();if(!hd)row(cols.map(c=>c[0]),true)}
    if(hd){ctx.fillStyle='#f2f4f7';ctx.fillRect(L,y,X-L,rh)}let x=L;ls.forEach((l,j)=>{ctx.font=font;ctx.fillStyle=hd?'#5b6675':(color&&color[j])||'#1b2430';ctx.direction='ltr';ctx.textAlign='left';l.forEach((ln,k)=>ctx.fillText(ln,x+6,y+22+k*21));x+=ws[j]});ctx.strokeStyle='#d9dee6';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(L,y+rh);ctx.lineTo(X,y+rh);ctx.stroke();y+=rh};
   need(80);row(cols.map(c=>c[0]),true);rows.forEach((r,k)=>row(r.cells||r,false,boldLast&&k===rows.length-1,r.color));y+=10};
 page();
 const K=kpis(R),bw=(X-L-20*(K.length-1))/K.length;
 K.forEach((b,i)=>{const bx=L+i*(bw+20);ctx.strokeStyle='#d9dee6';ctx.lineWidth=2;ctx.strokeRect(bx,y,bw,120);ctx.direction='ltr';ctx.textAlign='left';ctx.fillStyle='#5b6675';ctx.font='19px Tahoma, Arial';ctx.fillText(b[0],bx+16,y+32);ctx.fillStyle=b[3]||'#1b2430';ctx.font='bold 36px Tahoma, Arial';ctx.fillText(b[1],bx+16,y+78);ctx.fillStyle='#5b6675';ctx.font='17px Tahoma, Arial';ctx.fillText(b[2].length>26?b[2].slice(0,25)+'…':b[2],bx+16,y+106)});y+=145;
 head('Analysis');R.P.forEach(p=>{text(p,21);y+=5});
 const ch=R.charts;
 if(ch.bar||ch.radar){head('Charts');
  if(ch.bar&&ch.radar){const a=await svgImg(ch.bar),b=await svgImg(ch.radar);const cw=(X-L-30)/2,ha=cw*a.height/a.width,hb=cw*b.height/b.width;need(Math.max(ha,hb)+40);ctx.fillStyle='#5b6675';ctx.font='19px Tahoma, Arial';ctx.textAlign='left';ctx.fillText('Results by test',L,y+20);ctx.fillText('Skill areas (radar)',L+cw+30,y+20);y+=30;ctx.drawImage(a,L,y,cw,ha);ctx.drawImage(b,L+cw+30,y,cw,hb);y+=Math.max(ha,hb)+12}
  else await pic(ch.bar||ch.radar,'Results',0.6)}
 if(ch.cmp)await pic(ch.cmp,'First and Second Period by test',0.62);
 if(ch.secs)await pic(ch.secs,'Score by question',0.9);
 if(ch.lv)await pic(ch.lv,'Students by level',0.8);
 if(R.kind==='cprog'&&R.rows.length){head('Student by student');const col=t=>t==='up'?'#1f7a4d':t==='down'?'#b3382c':'#a86a00';table([['Student',3],['Period 1',1.3],['Period 2',1.3],['% change',1.2],['Status',1.8]],R.rows.map(r=>({cells:[r.name,fp(r.ov1),fp(r.ov2),sgn(r.odp),r.otrend==='up'?'▲ Progress':r.otrend==='down'?'▼ Decline':'● Stable'],color:[0,0,0,col(r.otrend),col(r.otrend)]})));text('Only tests with a score in both periods are compared. Period 1 and Period 2 assess different units.',17,'#5b6675')}
 if(R.kind==='class'&&R.K&&R.K.assessed){head('Top students');R.top.forEach((s,k)=>text(`${k+1}. ${s.name} – ${fp(s.overall)}`,21));head('Below 60% (need support)');if(R.sup.length)R.sup.forEach(s=>text(`• ${s.name} – ${fp(s.overall)}`,21));else text('No student is below 60%.',21,'#5b6675')}
 if(R.D){const D=R.D;
  const only=R.opt.progress&&!R.opt.detail;
  if(!only){head('Results in detail');table([['Test',3],['Earned',1],['Out of',1],['%',1],['Level',2],['Class avg',1.2],['z-score',1],['Percentile',1.2]],D.results.map(r=>[r.name,r.earned!=null?fm(r.earned):r.absent?'Absent':'No data',fm(r.max),fp(r.pct),r.level,fp(r.classMean),r.z==null?'—':fm(r.z),fp(r.pr)]))}
  head('Period 1 vs Period 2 Progress & Change Analysis');const P=D.prog;
  if(!P||P.none)text('No First Period Test scores are recorded for this student, so the comparison is not available yet.',20,'#5b6675');
  else{const col=t=>t==='up'?'#1f7a4d':t==='down'?'#b3382c':t==='same'?'#a86a00':'#1b2430';const st=(dp,t)=>dp==null||t==='none'?'No P1/P2 pair':t==='up'?'▲ Progress ('+sgn(dp)+')':t==='down'?'▼ Decline ('+sgn(dp)+')':'● Stable (0%)';
   const rows=P.items.map(x=>({cells:[x.short,x.p1m!=null?fm(x.p1m)+'/'+fm(x.p1max)+' ('+fp(x.p1p)+')':'No data',x.p2m!=null?fm(x.p2m)+'/'+fm(x.p2max)+' ('+fp(x.p2p)+')':x.absent?'Absent':'No data',sgnM(x.dm),sgn(x.dp),st(x.dp,x.trend)],color:[0,0,0,col(x.trend),col(x.trend),col(x.trend)]}));
   if(P.odp!=null)rows.push({cells:['Overall (matched)',fp(P.ov1),fp(P.ov2),sgnM(P.odm),sgn(P.odp),st(P.odp,P.otrend)],color:[0,0,0,col(P.otrend),col(P.otrend),col(P.otrend)]});
   table([['Test',1.6],['Period 1',2],['Period 2',2],['Mark change',1.3],['% change',1.2],['Status',2.2]],rows,P.odp!=null);
   if(D.progChart)await pic(D.progChart,'Period 1 vs Period 2 performance comparison',0.62);
   [['Overall change',P.odp!=null?sgn(P.odp)+(P.odm!=null?' ('+sgnM(P.odm)+')':''):'—'],['Higher period',P.higher.replace(/ \(.*\)/,'')],['Progress areas',P.upTxt],['Decline areas',P.dnTxt]].forEach(k=>text(k[0]+': '+k[1],20));text(P.insight,20,'#1b2430',true);text('Period 1 and Period 2 assess different units; the percentages show score movement between periods.',17,'#5b6675')}
  if(!only&&D.byTest.length){head('Strengths and areas for improvement');D.byTest.forEach(b=>{text(b.test,21,'#1b2430',true);text('Strengths: '+(b.strong.join('; ')||'No section at 80% or above yet.'),19,'#1f7a4d');text('Weaknesses: '+(b.weak.join('; ')||'No section below 60%.'),19,'#b3382c');y+=4})}
  if(!only&&D.skillRows.length){head('Skill analysis');table([['Test',1.2],['Skill assessed',2.6],['Marks',1],['%',0.9],['Interpretation',3],['Next step',2.3]],D.skillRows.map(r=>[r.test,r.skill,r.marks,r.pct,r.interp,r.next]))}
  if(!only&&D.plan){head('Readiness and individual plan');table([['Item',1],['Plan',4]],D.plan)}
 }
 if(R.tips.length&&!(R.opt&&R.opt.progress&&!R.opt.detail)){head('Recommendations');R.tips.forEach(t=>{text('• '+t,21);y+=3})}
 if(R.kind==='student'&&R.opt.parent){const m=parentMsg(R);if(m){need(70+m.split('\n').length*66);head('Message to parent');m.split('\n').forEach(l=>text(l,21))}}
 y+=10;text('Results come from the school report page only. Missing results are never counted as zero.',17,'#5b6675');
 if(R.D&&R.D.imgs.length&&!R.opt.progress){for(const im of R.D.imgs){try{const el=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=im.src});page();text('Test paper: '+im.t,22,C1,true);const mw=X-L,mh=H-100-y-10,r=Math.min(mw/el.naturalWidth,mh/el.naturalHeight);ctx.drawImage(el,L+(mw-el.naturalWidth*r)/2,y+5,el.naturalWidth*r,el.naturalHeight*r);y=H-100}catch(e){}}}
 fin();
 const blob=pdfFromPages(imgs),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=`Ajyal-${R.c}-${R.title.replace(/[^\p{L}\p{N}]+/gu,'_')}-Period${R.p}.pdf`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 return blob;
}

/* ---------- the tab and the chat ---------- */
const nav=document.querySelector('nav.tabs');if(!nav)return;
const tb=document.createElement('button');tb.id='tb-as';tb.setAttribute('role','tab');tb.setAttribute('aria-controls','tab-as');tb.setAttribute('aria-selected','false');tb.innerHTML='✦ المساعد<small>Report assistant</small>';nav.appendChild(tb);
const panel=document.createElement('div');panel.id='tab-as';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','tb-as');panel.hidden=true;
nav.parentNode.insertBefore(panel,$('tab-p2').nextSibling);
const css=document.createElement('style');css.textContent=`
#tab-as .as-box{direction:rtl;text-align:right}#tab-as .as-row{display:flex;gap:8px;margin-top:10px}#tab-as textarea{flex:1;font:inherit;font-size:16px;padding:10px 12px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);min-height:48px;resize:vertical}
#tab-as .as-send{font:inherit;font-weight:600;padding:0 18px;min-height:48px;border:0;border-radius:6px;background:var(--c1);color:#fff;cursor:pointer}
#tab-as .chips{margin-top:10px}#tab-as .as-turn{display:grid;gap:10px}#tab-as .as-log{display:grid;gap:18px}
#tab-as .as-u{justify-self:start;background:var(--c1);color:#fff;padding:8px 12px;border-radius:8px;max-width:90%;white-space:pre-wrap}
#tab-as .as-bot{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:12px 14px;direction:rtl;text-align:right}
#tab-as .as-report{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:16px;text-align:left}
#tab-as .as-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start}#tab-as .as-head h2{margin:4px 0}#tab-as .as-head small{font-weight:400}
#tab-as .as-eyebrow{font-size:.72rem;letter-spacing:.08em;color:var(--mut);font-weight:600}
#tab-as .as-btns{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#tab-as .as-btns .dl{margin-top:0}
#tab-as .as-b{font:inherit;font-weight:600;padding:9px 14px;min-height:42px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer}
#tab-as .as-chart{border:1px solid var(--line);border-radius:6px;padding:8px 12px;margin:8px 0;break-inside:avoid}#tab-as .as-chart h4{margin:4px 0 6px}
#tab-as .as-msg{background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:10px 12px}
#tab-as .as-pick{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#tab-as .as-help li{margin:3px 0}
@media print{body.as-printing .tabs,body.as-printing #tab-p1,body.as-printing #tab-p2,body.as-printing .as-box,body.as-printing .as-u,body.as-printing .as-bot,body.as-printing #chatfab,body.as-printing #chat{display:none!important}body.as-printing .as-report{display:none}body.as-printing .as-report.as-print-me{display:block;border:0}body.as-printing .as-btns{display:none}}
`;document.head.appendChild(css);
const EX=['تقرير مفصل عن عمر 6B','تقرير عمر 6B الفترة الثانية','تقرير فصل 6A الفترة الأولى','تحليل التغير بين الفترتين لعمر 6B','تحليل التغير بين الفترتين 6B','مين محتاج دعم في 5A','أفضل 5 في 6B','مساعدة'];
panel.innerHTML=`<div class="wrap"><section class="as-box" lang="ar"><h2>✦ المساعد الذكي للتقارير</h2><p class="muted">اكتب طلبك بالعربي. المساعد بيقرا النتايج اللي على الصفحة دي بس، وبيطلع تقرير بالإنجليزي برسوم بيانية وملف PDF. مش بيغير أي درجة، ومش بيبعت حاجة لحد.</p>
<form class="as-row" id="asForm"><textarea id="asIn" rows="2" placeholder="مثال: تقرير عمر 6B الفترة الثانية" aria-label="اكتب طلبك"></textarea><button class="as-send" type="submit">إرسال</button></form>
<div class="chips" id="asChips">${EX.map(e=>`<button type="button" data-ex="${esc(e)}">${esc(e)}</button>`).join('')}</div></section><div class="as-log" id="asLog"></div></div>`;
let turn=null;
const newTurn=()=>{turn=document.createElement('div');turn.className='as-turn';$('asLog').prepend(turn);return turn};
const userMsg=t=>{newTurn();const d=document.createElement('div');d.className='as-u';d.dir='auto';d.textContent=t;turn.appendChild(d)};
const bot=(html,raw)=>{if(!turn)newTurn();const d=document.createElement('div');d.className=raw?'':'as-bot';d.innerHTML=html;turn.appendChild(d);try{turn.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}return d};
function helpHTML(){return `<b>أقدر أعمل:</b><ul class="as-help">
<li><b>تقرير طالب:</b> «تقرير عمر 6B الفترة الثانية» أو «تقرير خالد الفترة الأولى».</li>
<li><b>تقرير مفصل:</b> «تقرير مفصل عن عمر 6B»: التقرير كامل، بجدول النتايج التفصيلي وتحليل التغير والتطور بين الفترتين والخطة الفردية وأوراق الاختبار.</li>
<li><b>تحليل التغير والتطور بين الفترتين:</b> لطالب «تحليل التغير بين الفترتين لعمر 6B»، أو لفصل كامل «تحليل التغير بين الفترتين 6B».</li>
<li><b>تقرير فصل:</b> «تقرير فصل 6A الفترة الأولى».</li>
<li><b>مين محتاج دعم:</b> «مين محتاج دعم في 5A».</li>
<li><b>الأوائل:</b> «أفضل 5 في 6B».</li>
<li><b>رسالة لولي الأمر:</b> زوّد «مع رسالة لولي الأمر» على أي تقرير طالب.</li></ul>
<p class="muted">لو مقلتش الفترة، بطلع تقرير الفترة الثانية مع مقارنة بالأولى. التقرير بيتعمل بالإنجليزي، وتقدر تنزله PDF أو تطبعه أو تنسخه. المساعد مش بيضيف ولا بيعدل درجات، لأن الدرجات متسجلة جوه الصفحة نفسها.</p>`}
function pickHTML(ms,text){return `لقيت أكتر من طالب بالاسم ده. تقصد مين؟<div class="as-pick">${ms.slice(0,12).map(m=>`<button type="button" class="as-b" data-pick="${esc(m.c+'|'+(m.i1||'')+'|'+(m.i2||''))}" data-text="${esc(text)}">${esc(m.name)}${m.ar?' · '+esc(m.ar):''} (${m.c})</button>`).join('')}</div>`}
function runStudent(m,text){
 const per=periodOf(text),opt={parent:/ولي ال?امر|لولي|parent/.test(nrm(text)),both:per==='both',detail:/مفصل|تفصيلي|بالتفصيل|تفصيل|كامل|detail|full/.test(nrm(text)),progress:PROG.test(nrm(text))};
 const p=per===1?1:2;
 if(p===2&&!m.i2){bot(`مش لاقي ${esc(m.name)} في بيانات الفترة الثانية، فهطلعلك تقرير الفترة الأولى.`);}
 const pp=p===2&&!m.i2?1:p===1&&!m.i1?2:p;
 if(p===1&&!m.i1)bot(`مش لاقي ${esc(m.name)} في الفترة الأولى، فهطلعلك تقرير الفترة الثانية.`);
 const R=studentReport(m,pp,{...opt,both:true});if(!R){bot('معنديش نتايج للطالب ده.');return}
 bot(`ده ${opt.detail?'التقرير المفصل لـ':opt.progress?'تحليل التغير والتطور بين الفترتين لـ':'تقرير'} <b>${esc(R.s.name)}</b> (${m.c})${opt.progress&&!opt.detail?'':' · '+PERIOD_NAME[pp]}.`);bot(reportHTML(R),true);
}
function handle(raw){
 const text=raw.trim();if(!text)return;userMsg(text);
 const t=nrm(text),cls=classOf(text),per=periodOf(text);
 if(/^(مساعده|help|\?|ازاي|بتعمل ايه)/.test(t)){bot(helpHTML());return}
 const wantSupport=/محتاج|محتاجين|دعم|ضعاف|الضعاف|ضعيف|متعثر|support|at risk/.test(t),wantTop=/افضل|الاوائل|اوائل|المتفوقين|top|best/.test(t);
 const isClass=/فصل|الفصل|كلاس|class/.test(t);
 if(PROG.test(t)&&!wantSupport&&!wantTop&&!queryTokens(text).length){
  if(cls){const R=classProgress(cls);bot(`ده تحليل التغير والتطور بين الفترتين لفصل <b>${cls}</b>. لو عايزه لطالب واحد، اكتب اسمه.`);bot(reportHTML(R),true);return}
  const sm=CLASSES.map(c=>{const R=classProgress(c);return `<li dir="ltr" style="text-align:left">${c}: ${fp(R.ov1)} → ${fp(R.ov2)} (${sgn(R.odp)}) · ▲ ${R.up.length} · ▼ ${R.dn.length}</li>`}).join('');
  bot(`<b>التغير بين الفترتين في الفصول الثلاثة:</b><ul>${sm}</ul>اكتب الفصل عشان أطلعلك التحليل الكامل بالرسم والجدول (مثال: «تحليل التغير بين الفترتين 6B»)، أو اسم الطالب (مثال: «تحليل التغير بين الفترتين لعمر 6B»).`);return}
 if(wantSupport||wantTop||(isClass&&cls&&!queryTokens(text).length)){
  if(!cls){bot('قولي الفصل: 5A أو 6A أو 6B.');return}
  const p=per===1?1:2,nm=/(\d+)/.exec(digits(text).replace(/(5|6)\s*[aAbB]/g,''));const n=nm?Math.min(20,Math.max(1,+nm[1])):5;
  const R=classReport(cls,p,{n,both:per==='both'});
  if(wantSupport&&!isClass){const L=R.K.L.filter(s=>s.overall!=null&&s.overall<60).sort((a,b)=>a.overall-b.overall);const nod=R.K.L.filter(s=>s.overall==null);
   bot(`<b>${cls} · ${PERIOD_NAME[p]}: الطلاب اللي أقل من 60%</b>${L.length?`<ol dir="ltr" style="text-align:left">${L.map(s=>`<li>${esc(s.name)} – ${fp(s.overall)} <small>(${esc(lvl(s.overall))})</small></li>`).join('')}</ol>`:'<p>مفيش طالب أقل من 60%.</p>'}${nod.length?`<p class="muted">عدد ${nod.length} لسه مالهمش نتيجة، ومش محسوبين صفر.</p>`:''}<p class="muted">اكتب «تقرير» واسم الطالب عشان تشوف نقاط ضعفه بالتفصيل.</p>`);return}
  if(wantTop&&!isClass){const L=R.K.rank.slice(0,n);bot(`<b>${cls} · ${PERIOD_NAME[p]}: أفضل ${L.length}</b><ol dir="ltr" style="text-align:left">${L.map(s=>`<li>${esc(s.name)} – ${fp(s.overall)}</li>`).join('')}</ol>`);return}
  bot(`ده تقرير فصل <b>${cls}</b> · ${PERIOD_NAME[p]}.`);bot(reportHTML(R),true);return;
 }
 const ms=findStudents(text,cls);
 if(!ms.length){
  if(cls&&isClass){const R=classReport(cls,per===1?1:2,{both:per==='both'});bot(reportHTML(R),true);return}
  bot(`مش لاقي اسم طالب في طلبك${cls?' في فصل '+cls:''}. اكتب الاسم زي ما هو، بالعربي أو بالإنجليزي، ومعاه الفصل لو تقدر.<br>${helpHTML()}`);return}
 if(ms.length>1){bot(pickHTML(ms,text));return}
 runStudent(ms[0],text);
}
panel.addEventListener('submit',e=>{e.preventDefault();const i=$('asIn');handle(i.value);i.value=''});
panel.addEventListener('keydown',e=>{if(e.target.id==='asIn'&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();handle(e.target.value);e.target.value=''}});
panel.addEventListener('click',async e=>{
 const ex=e.target.closest('[data-ex]');if(ex){handle(ex.dataset.ex);return}
 const pk=e.target.closest('[data-pick]');if(pk){const [c,i1,i2]=pk.dataset.pick.split('|');const nm=pk.textContent;userMsg(nm);runStudent({c,i1:i1?+i1:null,i2:i2?+i2:null,name:nm},pk.dataset.text);return}
 const b=e.target.closest('[data-as]');if(!b)return;const id=b.dataset.rep,R=reports[id];if(!R)return;
 if(b.dataset.as==='pdf'){const old=b.textContent;b.disabled=true;b.textContent='Preparing PDF…';try{await document.fonts.ready;await makePDF(id);b.textContent='✓ PDF ready'}catch(err){console.error(err);b.textContent='PDF failed, try again'}finally{setTimeout(()=>{b.disabled=false;b.textContent=old},2500)}}
 else if(b.dataset.as==='print'){const el=$(id);el.classList.add('as-print-me');document.body.classList.add('as-printing');const done=()=>{el.classList.remove('as-print-me');document.body.classList.remove('as-printing');window.removeEventListener('afterprint',done)};window.addEventListener('afterprint',done);window.print();setTimeout(done,1500)}
 else if(b.dataset.as==='copy'){const txt=plainText(R);try{await navigator.clipboard.writeText(txt);b.textContent='✓ Copied'}catch(err){const ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');b.textContent='✓ Copied'}catch(x){}ta.remove()}setTimeout(()=>b.textContent='Copy text',2000)}
});
function showAs(on){panel.hidden=!on;tb.setAttribute('aria-selected',on?'true':'false');if(on){['tab-p1','tab-p2'].forEach(x=>$(x).hidden=true);['tb-p1','tb-p2'].forEach(x=>$(x).setAttribute('aria-selected','false'))}}
tb.addEventListener('click',()=>{showAs(true);try{history.replaceState(null,'','#assistant')}catch(e){}setTimeout(()=>{const i=$('asIn');if(i)i.focus()},50)});
['tb-p1','tb-p2'].forEach(x=>$(x).addEventListener('click',()=>showAs(false)));
nav.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft')showAs(false)});
window.addEventListener('hashchange',()=>{if(location.hash==='#assistant')showAs(true);else showAs(false)});
if(location.hash==='#assistant')showAs(true);
bot(helpHTML());
})();
