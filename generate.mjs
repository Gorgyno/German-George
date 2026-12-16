import fs from 'node:fs';
const KEY=process.env.ANTHROPIC_API_KEY,MODEL=process.env.MODEL||'claude-sonnet-5-5',DRY=process.env.DRY==='1';
const rd=(f,d)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return d}};
const lessons=rd('lessons.json',[]),tips=rd('tips.json',[]);
const today=new Date().toISOString().slice(0,10),id='a'+today.replace(/-/g,'');
if(lessons.some(l=>l.id===id)){console.log('already generated today');process.exit(0)}
const base=['التحيات والنطق','Dativ والأفعال المنفصلة والوقت','Akkusativ وhaben والأفعال الناقصة','Wo وWohin','Perfekt مع haben','العائلة والملكية','müssen wollen dürfen','weil','Perfekt مع sein','Imperativ','الاتجاهات'];
const done=base.concat(lessons.map(l=>l.t));
async function call(body){
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':KEY,'anthropic-version':'2023-06-01','content-type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)throw new Error('API '+r.status+' '+await r.text());
  return (await r.json()).content.filter(b=>b.type==='text').map(b=>b.text).join('');
}
const grab=t=>{const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw new Error('no json');return JSON.parse(t.slice(a,b+1))};
const strip=s=>String(s).replace(/<[^>]*>/g,'').trim();
const clean=h=>String(h).replace(/<\/?(script|style|iframe|object|embed|link|meta)[^>]*>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi,'').replace(/javascript:/gi,'');
function validate(u){
  const e=m=>{throw new Error('invalid unit: '+m)};
  if(!u||typeof u.t!=='string'||u.t.length<5)e('title');
  if(!Array.isArray(u.v)||u.v.length<3||u.v.some(w=>!Array.isArray(w)||w.length<3||w.some(s=>typeof s!=='string'||!s)))e('vocab');
  if(typeof u.r!=='string'||u.r.length<20)e('rule');
  if(!Array.isArray(u.x)||u.x.length<5)e('exercises');
  const seen=new Set();
  for(const x of u.x){
    if(!Array.isArray(x)||x.length!==7||x.some(s=>typeof s!=='string'))e('item shape');
    const [i,,,,a,w,exp]=x;
    if(!i||seen.has(i)||!a||!exp)e('item fields '+i);seen.add(i);
    if(w){const ws=w.split('|');if(ws.length<2||ws.includes(a)||new Set(ws).size!==ws.length)e('wrongs '+i)}
  }
}
const prompt=`أنت مصمم مناهج ألمانية لمتعلم ناطق بالعربية (A1 متقدم نحو A2). الوحدات الموجودة: ${done.join(' | ')}.
1) ابحث في الويب عن موضوعات منهج Goethe A1/A2 وعن طرق تعلم مدعومة بالأبحاث، ثم اختر وحدة جديدة واحدة غير مكررة تناسب التسلسل.
2) أعد JSON فقط بلا أي نص آخر: {"tip":{"t":"نصيحة علمية قصيرة بالعربية","src":"اسم المصدر"},"unit":{"t":"الوحدة N: العنوان","v":[["كلمة ألمانية مع الأداة","المعنى بالعربية","النطق بحروف عربية"]],"r":"HTML قصير للقاعدة باستعمال <b> و<table class='de'> فقط","x":[["معرّف فريد","التصنيف","جملة ألمانية فيها ___","تلميح عربي","الإجابة","خطأ1|خطأ2 أو فارغ للكتابة","شرح قصير"]]}}
القواعد: ألمانية صحيحة 100% بمستوى A1-A2؛ 5 إلى 6 كلمات و5 تمارين؛ لا تتكرر الإجابة الصحيحة بين الخيارات الخاطئة؛ معرّفات التمارين تبدأ بـ ${id}.`;
let out;
if(DRY)out=JSON.parse(fs.readFileSync(process.env.FIXTURE,'utf8'));
else{
  if(!KEY)throw new Error('ANTHROPIC_API_KEY missing');
  out=grab(await call({model:MODEL,max_tokens:6000,tools:[{type:'web_search_20250305',name:'web_search',max_uses:5}],messages:[{role:'user',content:prompt}]}));
}
let u=out.unit;validate(u);
if(!DRY){
  const rv=grab(await call({model:MODEL,max_tokens:6000,messages:[{role:'user',content:'راجع صحة الألمانية والترجمة في هذه الوحدة. أعد JSON فقط: {"ok":true} إن كانت سليمة، أو {"ok":false,"unit":{الوحدة المصححة بالبنية نفسها}}\n'+JSON.stringify(u)}]}));
  if(!rv.ok&&rv.unit){u=rv.unit;validate(u)}
}
u.id=id;u.t=strip(u.t);u.r=clean(u.r);u.v=u.v.map(w=>w.map(strip));u.x=u.x.map(x=>x.map(strip));
lessons.push(u);
fs.writeFileSync('lessons.json',JSON.stringify(lessons));
if(out.tip&&out.tip.t){tips.unshift({d:today,t:strip(out.tip.t),src:strip(out.tip.src||'')});fs.writeFileSync('tips.json',JSON.stringify(tips.slice(0,30)))}
console.log('added',id,u.t);
