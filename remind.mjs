import fs from 'node:fs';
const topic=process.env.NTFY_TOPIC,DRY=process.env.DRY==='1',tz='Africa/Cairo';
const now=process.env.FAKE_NOW?new Date(process.env.FAKE_NOW):new Date();
const p=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).reduce((a,x)=>(a[x.type]=x.value,a),{});
const today=`${p.year}-${p.month}-${p.day}`,mins=+p.hour*60+ +p.minute;
const F=process.env.STATE||'state.json';let st={date:'',done:false,sent:[]};
try{st=JSON.parse(fs.readFileSync(F,'utf8'))}catch{}
if(st.date!==today)st={date:today,done:false,sent:[]};
async function pollDone(){
  if(DRY)return process.env.FAKE_DONE==='1';
  const r=await fetch(`https://ntfy.sh/${topic}-done/json?poll=1&since=12h`);
  return (await r.text()).split('\n').some(l=>{try{return JSON.parse(l).message===`done ${today}`}catch{return false}});
}
async function send(title,message){
  if(DRY){console.log('SEND:',title,'|',message);return}
  await fetch('https://ntfy.sh/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic,title,message,priority:4,tags:['fire']})});
}
if(!DRY&&!topic){console.error('NTFY_TOPIC missing');process.exit(1)}
if(!st.done&&await pollDone())st.done=true;
const slots=[[1200,'⏰ وقت الألمانية','حان وقت درس اليوم، وسلسلتك تنتظرك 🔥'],[1320,'🔥 سلسلتك في خطر','باقي ساعتان على نهاية اليوم'],[1380,'🚨 ساعة واحدة فقط','أنجز نشاطاً واحداً لتنقذ سلسلتك'],[1410,'💔 آخر 30 دقيقة','ستخسر سلسلتك الليلة!']];
for(const [m,t,msg] of slots){
  if(!st.done&&mins>=m&&mins<m+45&&!st.sent.includes(m)){st.sent.push(m);await send(t,msg)}
}
fs.writeFileSync(F,JSON.stringify(st));
console.log(`local ${today} ${p.hour}:${p.minute} done=${st.done} sent=${JSON.stringify(st.sent)}`);
