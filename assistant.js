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
 return {period:1,c,i,name,ar:'',tests,secs,skills,badges,overall:mean(tests.map(t=>t.pct)),prev:null};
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
 return {period:2,c,i,name:s.n,ar:s.ar||'',tests,secs,skills,badges,overall:mean(tests.map(t=>t.pct)),prev,note:s.note||''};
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
const STOP=new Set(['تقرير','report','for','of','the','from','to','من','الي','الى','عن','في','على','علي','عايز','عاوز','اعمل','اعملي','اعرض','وريني','هات','طالب','الطالب','للطالب','student','فتره','الفتره','للفتره','و','مع','ركز','قارن','مقارنه','بين','ولي','امر','الامر','parent','رساله','لولي','اختبار','الاختبار','test','period','الفترتين','فترتين','الاولي','الاول','اولي','first','الثانيه','الثاني','ثانيه','second','فصل','الفصل','لفصل','class','كلاس','تحليل','ده','دا','دي','اللي','كل','بالانجليزي','pdf','مين','محتاج','محتاجين','دعم','ضعاف','الضعاف','ضعيف','افضل','الاوائل','اوائل','المتفوقين','top','best','support','طلاب','الطلاب','both','compare','progress','تقدم','مستوي','مستوى','درجات','نتيجه','نتايج','نتائج','بتاع','بتاعه','لـ','ل','يا','لو','سمحت','please']);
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
 return {kind:'student',s,p,K,pos,P,tips,cmp,charts,opt,c:m.c,title:nm,sub:`Class ${m.c} · ${PERIOD_NAME[p]} · First Term`};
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
function parentMsg(R){
 const s=R.s;if(s.overall==null)return '';const cat=catPct(s.secs),st=CATS.filter((c,k)=>cat[k]!=null&&cat[k]>=80),wk=CATS.filter((c,k)=>cat[k]!=null&&cat[k]<60);
 return `Dear parent of ${s.name},\nWe would like to share your son's results in the English ${PERIOD_NAME[R.p]}: his overall result is ${fp(s.overall)} (${lvl(s.overall)}).${st.length?`\nWe are pleased with his strengths in ${listEn(st)}.`:''}${wk.length?`\nWe kindly ask you to follow up with him at home on ${listEn(wk)}, and we will keep supporting him in class.`:'\nWe wish him continued success.'}\nWith thanks and appreciation,\nMr. Hamada Dife – English Teacher`;
}

/* ---------- report HTML ---------- */
const reports={};let seq=0;
function kpis(R){if(R.kind==='student'){const s=R.s;return [['Overall result',fp(s.overall),lvl(s.overall),lvlColor(s.overall)],['Class average',fp(R.K.mean),'same tests','' ],['Rank in class',R.pos>=0?(R.pos+1)+' / '+R.K.rank.length:'—','assessed students','']]}
 const K=R.K;return [['Class average',fp(K.mean),lvl(K.mean),lvlColor(K.mean)],['Students assessed',K.assessed+' / '+K.n,'with results',''],['Pass rate',fp(K.pass),TH.pass+'% or more',''],['Below '+TH.atRisk+'%',fp(K.risk),'need support','']]}
function reportHTML(R){
 const id='asr'+(++seq);reports[id]=R;
 let h=`<div class="as-report" id="${id}" dir="ltr" lang="en"><div class="as-head"><div><span class="as-eyebrow">${R.kind==='student'?'STUDENT REPORT':'CLASS REPORT'} · AJYAL AL-MAWAHIB SCHOOLS</span><h2>${esc(R.title)}${R.kind==='student'&&R.s.ar?` <small dir="rtl" lang="ar">${esc(R.s.ar)}</small>`:''}</h2><p class="muted">${esc(R.sub)}</p></div>`;
 h+=`<div class="as-btns"><button class="dl" data-as="pdf" data-rep="${id}">⬇ Download PDF</button><button class="as-b" data-as="print" data-rep="${id}">Print</button><button class="as-b" data-as="copy" data-rep="${id}">Copy text</button></div></div>`;
 h+=`<div class="kpis">${kpis(R).map(k=>`<div class="kpi"><span>${k[0]}</span><b${k[3]?` style="color:${k[3]}"`:''}>${esc(k[1])}</b><span>${esc(k[2])}</span></div>`).join('')}</div>`;
 h+=`<h3>Analysis</h3>${R.P.map(p=>`<p>${esc(p)}</p>`).join('')}`;
 const ch=R.charts;
 if(ch.bar||ch.radar){h+=`<h3>Charts</h3><div class="two">${ch.bar?`<div class="as-chart"><h4>${R.kind==='student'?'Student and class average by test':R.cmp&&R.p===2?'First and Second Period by test':'Class average by test'}</h4>${ch.bar}</div>`:''}${ch.radar?`<div class="as-chart"><h4>Skill areas (radar)</h4>${ch.radar}</div>`:''}</div>`}
 if(ch.cmp)h+=`<div class="as-chart" style="max-width:560px"><h4>First and Second Period by test</h4>${ch.cmp}</div>`;
 if(ch.secs)h+=`<div class="as-chart"><h4>Score by question</h4>${ch.secs}</div>`;
 if(ch.lv)h+=`<div class="as-chart" style="max-width:720px"><h4>Students by level</h4>${ch.lv}</div>`;
 if(R.kind==='class'&&R.K.assessed){h+=`<div class="two"><div><h4>Top ${R.top.length}</h4><ol>${R.top.map(s=>`<li>${esc(s.name)} <small>${fp(s.overall)}</small></li>`).join('')}</ol></div><div><h4>Below 60% (need support)</h4>${R.sup.length?`<ul>${R.sup.map(s=>`<li>${esc(s.name)} <small>${fp(s.overall)}</small></li>`).join('')}</ul>`:'<p class="muted">No student is below 60%.</p>'}</div></div>`}
 if(R.tips.length)h+=`<h3>Recommendations</h3><ul>${R.tips.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`;
 if(R.kind==='student'&&R.opt.parent){const m=parentMsg(R);if(m)h+=`<h3>Message to parent</h3><p class="as-msg">${esc(m).replace(/\n/g,'<br>')}</p><p class="muted" dir="rtl" lang="ar">الرسالة دي نص بتنسخه وتبعته بنفسك، المساعد مش بيبعت حاجة لحد.</p>`}
 h+=`<p class="muted">Results come from this page only. Missing results are never counted as zero.</p></div>`;
 return h;
}
function plainText(R){
 let t=`${R.kind==='student'?'Student report':'Class report'}: ${R.title}\n${R.sub}\n\n`+kpis(R).map(k=>`${k[0]}: ${k[1]} (${k[2]})`).join('\n')+'\n\n'+R.P.join('\n')+'\n';
 if(R.kind==='class'&&R.K.assessed)t+=`\nTop students:\n${R.top.map((s,k)=>`${k+1}. ${s.name} ${fp(s.overall)}`).join('\n')}\n\nBelow 60%:\n${R.sup.map(s=>`- ${s.name} ${fp(s.overall)}`).join('\n')||'- none'}\n`;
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
  ctx.direction='ltr';ctx.textAlign='left';ctx.fillStyle='#1b2430';ctx.font='bold 34px Tahoma, Arial';ctx.fillText('Ajyal Al-Mawahib Schools',230,80);ctx.font='bold 27px Tahoma, Arial';ctx.fillStyle=C1;ctx.fillText((R.kind==='student'?'Student report · ':'Class report · ')+R.title,230,124);ctx.font='21px Tahoma, Arial';ctx.fillStyle='#5b6675';ctx.fillText(R.sub,230,160);
  ctx.fillStyle='#d9dee6';ctx.fillRect(L,188,X-L,2);y=215};
 const need=h=>{if(!cv||y+h>H-100)page()};
 const text=(s,size=22,color='#1b2430',bold=false,gap=1.5)=>{ctx.font=(bold?'bold ':'')+size+'px Tahoma, Arial';const words=String(s).split(/\s+/),lines=[];let cur='';for(const w of words){const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>X-L&&cur){lines.push(cur);cur=w}else cur=t}if(cur)lines.push(cur);for(const ln of lines){need(size*gap);ctx.font=(bold?'bold ':'')+size+'px Tahoma, Arial';ctx.fillStyle=color;ctx.direction='ltr';ctx.textAlign='left';ctx.fillText(ln,L,y+size);y+=size*gap}};
 const head=s=>{y+=12;need(70);text(s,28,C1,true,1.45);y+=4};
 const pic=async(svg,label,wFrac=1,ratio)=>{if(!svg)return;const im=await svgImg(svg);const w=(X-L)*wFrac,h=w*(im.height/im.width);need(h+40);ctx.fillStyle='#5b6675';ctx.font='20px Tahoma, Arial';ctx.textAlign='left';ctx.fillText(label,L,y+20);y+=30;ctx.drawImage(im,L,y,w,h);y+=h+12};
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
 if(R.kind==='class'&&R.K.assessed){head('Top students');R.top.forEach((s,k)=>text(`${k+1}. ${s.name} – ${fp(s.overall)}`,21));head('Below 60% (need support)');if(R.sup.length)R.sup.forEach(s=>text(`• ${s.name} – ${fp(s.overall)}`,21));else text('No student is below 60%.',21,'#5b6675')}
 if(R.tips.length){head('Recommendations');R.tips.forEach(t=>{text('• '+t,21);y+=3})}
 if(R.kind==='student'&&R.opt.parent){const m=parentMsg(R);if(m){need(70+m.split('\n').length*66);head('Message to parent');m.split('\n').forEach(l=>text(l,21))}}
 y+=10;text('Results come from the school report page only. Missing results are never counted as zero.',17,'#5b6675');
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
const EX=['تقرير عمر 6B الفترة الثانية','تقرير فصل 6A الفترة الأولى','قارن عمر بين الفترتين مع رسالة لولي الأمر','مين محتاج دعم في 5A','أفضل 5 في 6B','مساعدة'];
panel.innerHTML=`<div class="wrap"><section class="as-box" lang="ar"><h2>✦ المساعد الذكي للتقارير</h2><p class="muted">اكتب طلبك بالعربي. المساعد بيقرا النتايج اللي على الصفحة دي بس، وبيطلع تقرير بالإنجليزي برسوم بيانية وملف PDF. مش بيغير أي درجة، ومش بيبعت حاجة لحد.</p>
<form class="as-row" id="asForm"><textarea id="asIn" rows="2" placeholder="مثال: تقرير عمر 6B الفترة الثانية" aria-label="اكتب طلبك"></textarea><button class="as-send" type="submit">إرسال</button></form>
<div class="chips" id="asChips">${EX.map(e=>`<button type="button" data-ex="${esc(e)}">${esc(e)}</button>`).join('')}</div></section><div class="as-log" id="asLog"></div></div>`;
let turn=null;
const newTurn=()=>{turn=document.createElement('div');turn.className='as-turn';$('asLog').prepend(turn);return turn};
const userMsg=t=>{newTurn();const d=document.createElement('div');d.className='as-u';d.dir='auto';d.textContent=t;turn.appendChild(d)};
const bot=(html,raw)=>{if(!turn)newTurn();const d=document.createElement('div');d.className=raw?'':'as-bot';d.innerHTML=html;turn.appendChild(d);try{turn.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}return d};
function helpHTML(){return `<b>أقدر أعمل:</b><ul class="as-help">
<li><b>تقرير طالب:</b> «تقرير عمر 6B الفترة الثانية» أو «تقرير خالد الفترة الأولى».</li>
<li><b>مقارنة الفترتين:</b> «قارن عمر بين الفترتين».</li>
<li><b>تقرير فصل:</b> «تقرير فصل 6A الفترة الأولى».</li>
<li><b>مين محتاج دعم:</b> «مين محتاج دعم في 5A».</li>
<li><b>الأوائل:</b> «أفضل 5 في 6B».</li>
<li><b>رسالة لولي الأمر:</b> زوّد «مع رسالة لولي الأمر» على أي تقرير طالب.</li></ul>
<p class="muted">لو مقلتش الفترة، بطلع تقرير الفترة الثانية مع مقارنة بالأولى. التقرير بيتعمل بالإنجليزي، وتقدر تنزله PDF أو تطبعه أو تنسخه. المساعد مش بيضيف ولا بيعدل درجات، لأن الدرجات متسجلة جوه الصفحة نفسها.</p>`}
function pickHTML(ms,text){return `لقيت أكتر من طالب بالاسم ده. تقصد مين؟<div class="as-pick">${ms.slice(0,12).map(m=>`<button type="button" class="as-b" data-pick="${esc(m.c+'|'+(m.i1||'')+'|'+(m.i2||''))}" data-text="${esc(text)}">${esc(m.name)}${m.ar?' · '+esc(m.ar):''} (${m.c})</button>`).join('')}</div>`}
function runStudent(m,text){
 const per=periodOf(text),opt={parent:/ولي|parent/.test(nrm(text)),both:per==='both'};
 const p=per===1?1:2;
 if(p===2&&!m.i2){bot(`مش لاقي ${esc(m.name)} في بيانات الفترة الثانية، فهطلعلك تقرير الفترة الأولى.`);}
 const pp=p===2&&!m.i2?1:p===1&&!m.i1?2:p;
 if(p===1&&!m.i1)bot(`مش لاقي ${esc(m.name)} في الفترة الأولى، فهطلعلك تقرير الفترة الثانية.`);
 const R=studentReport(m,pp,{...opt,both:true});if(!R){bot('معنديش نتايج للطالب ده.');return}
 bot(`ده تقرير <b>${esc(R.s.name)}</b> (${m.c}) · ${PERIOD_NAME[pp]}.`);bot(reportHTML(R),true);
}
function handle(raw){
 const text=raw.trim();if(!text)return;userMsg(text);
 const t=nrm(text),cls=classOf(text),per=periodOf(text);
 if(/^(مساعده|help|\?|ازاي|بتعمل ايه)/.test(t)){bot(helpHTML());return}
 const wantSupport=/محتاج|محتاجين|دعم|ضعاف|الضعاف|ضعيف|متعثر|support|at risk/.test(t),wantTop=/افضل|الاوائل|اوائل|المتفوقين|top|best/.test(t);
 const isClass=/فصل|الفصل|كلاس|class/.test(t);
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
