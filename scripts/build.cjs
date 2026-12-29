const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
process.chdir(path.resolve(__dirname, '..'));
const snapshot = 'scripts/profile.json';
const data = JSON.parse(fs.readFileSync(process.argv[2] || snapshot, 'utf8'));
const { days, cards, pulls, merged, issues, repositories, languages } = data;
assert(days.length >= 365 && days.length <= 371);
const dayMs = 86400000;
let total = 0, streak = 0, longest = 0;
const months = new Map();
days.forEach(({date, count, level}, i) => {
  assert(Number.isInteger(count) && count >= 0 && Number.isInteger(level) && level >= 0 && level <= 4);
  if (i) assert.equal(Date.parse(date) - Date.parse(days[i-1].date), dayMs);
  total += count;
  streak = count ? streak + 1 : 0;
  longest = Math.max(longest, streak);
  const month = date.slice(0, 7);
  months.set(month, (months.get(month) || 0) + count);
});
assert.equal([...months.values()].reduce((a,b) => a+b,0), total);
assert(Object.keys(languages).length > 0 && Number.isInteger(repositories));
assert(merged <= pulls && cards.length === 2);
const end = days.at(-1).date;
const formatDate = new Intl.DateTimeFormat('en-US',{ timeZone:'UTC',month:'short',day:'numeric',year:'numeric' });
const monthName = m => new Date(m+'-01').toLocaleString('en-US',{month:'short',timeZone:'UTC'});
const esc = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const text = (x,y,v,size=14,cls='muted',anchor='start') => `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" text-anchor="${anchor}">${esc(v)}</text>`;
const rect = (x,y,w,h,cls) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${cls}"/>`;
const output = new Map();
const palettes = {
  dark:['#161b22','#30363d','#e6edf3','#99a3ae','#20262e','#545c65','#89919a','#c1c8cf','#edf2f6'],
  light:['#ffffff','#d1d9e0','#24292f','#59636e','#eff1f3','#c9ced3','#9ba3ab','#636d77','#303840']
};
function styles(mode) {
  const [bg,line,fg,muted,...levels] = palettes[mode];
  return `.panel{fill:${bg};stroke:${line}}.bold,.mono,.ink{fill:${fg}}.bold{font-weight:700}.muted,.small{fill:${muted}}.small,.mono{font-family:'Courier New',monospace}.track{stroke:${line}}.arc{stroke:${fg}}`+
    levels.map((c,i)=>`.l${i}{fill:${c}}`).join('');
}
function panel(name,variant,w,h,body,title) {
  const css = variant === 'dark' ? styles('dark') : styles('light')+
    (variant === 'light' ? '' : '@media(prefers-color-scheme:dark){'+styles('dark')+'}');
  output.set('assets/'+name+'-'+variant+'.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="Segoe UI,Arial,sans-serif"><title>${esc(title)}</title><style>${css}</style><rect x=".5" y=".5" width="${w-1}" height="${h-1}" class="panel"/>${body.join('\n')}</svg>\n`);
}
function calendar(w,variant) {
  const phone = variant === 'phone', pad = phone ? 16 : 28;
  const metrics = [[total,'Contributions'],[merged,'PRs merged'],[longest,'Longest streak'],[streak,'Current streak']];
  const b = [], cols = phone ? 2 : 4;
  metrics.forEach(([value,label],i)=>{
    const x=(i%cols+.5)*w/cols, y=(phone?39:68)+Math.floor(i/cols)*60;
    b.push(text(x,y,String(value).padStart(3,'0'),phone?24:35,'bold','middle'),text(x,y+22,label,phone?11:14,'muted','middle'));
  });
  const offset = new Date(days[0].date).getUTCDay();
  const weeks = Math.ceil((days.length+offset)/7);
  const perRow = phone ? Math.ceil(weeks/2) : weeks;
  const step = (w-2*pad)/perRow, top = phone ? 156 : 140;
  const rowHeight = 7*step+32;
  days.forEach(({date,count,level},i)=>{
    const week=Math.floor((i+offset)/7), x=pad+(week%perRow)*step;
    const base=top+Math.floor(week/perRow)*rowHeight, y=base+((i+offset)%7)*step;
    if(date.endsWith('-01')) b.push(text(x,base-9,monthName(date.slice(0,7)),phone?10:12,'small'));
    b.push('<g><title>'+date+' · '+count+'</title>'+rect(x,y,step*.8,step*.8,'l'+level)+'</g>');
  });
  const foot = Math.ceil(top + (phone?rowHeight:0) + 7*step + 20);
  b.push(text(pad,foot,'Updated '+formatDate.format(new Date(end)),phone?10:12,'small'));
  b.push(text(w-pad-106,foot,'Less',10,'small'));
  for(let i=0;i<5;i++) b.push(rect(w-pad-78+i*11,foot-9,9,9,'l'+i));
  b.push(text(w-pad,foot,'More',10,'small','end'));
  panel('activity',variant,w,foot+28,b,total+' contributions through '+end);
}
const descriptions = {'Dokploy/dokploy':['Open source alternative to Vercel,','Netlify and Heroku.'],'coollabsio/coolify':['An open source platform','for self-hosting applications.']};
function repository(card,w,variant) {
  const [owner,repo]=card.slug.split('/');
  const compact = w<430, pad=compact?12:26;
  const b=[rect(pad,22,30,4,'ink'),text(w-pad,62,'↗',18,'muted','end')];
  const lines=descriptions[card.slug];
  if(compact) b.push(text(pad,49,owner+' /',13),text(pad,76,repo,23,'bold'),text(pad,103,lines[0],13),text(pad,122,lines[1],13));
  else b.push('<text x='+JSON.stringify(String(pad))+' y='+JSON.stringify('62')+' class='+JSON.stringify('muted')+' font-size='+JSON.stringify('24')+'>'+esc(owner)+' / <tspan class='+JSON.stringify('bold')+'>'+esc(repo[0].toUpperCase()+repo.slice(1))+'</tspan></text>',text(pad,92,lines.join(' '),15));
  const stars = (card.stars/1000).toFixed(1)+'k';
  b.push(rect(pad,compact?140:150,100,24,'l1'),text(pad+10,compact?156:167,card.language.toLowerCase(),12,'mono'),
    text(w-pad,compact?179:166,card.merged+' merged  ·  ☆ '+stars,compact?11:14,'small','end'));
  if(!compact) b.push('<path class="ink" d="M160 146h7v-9h7v9h8v7h7v28h-7v8h-8v-8h-7v8h-7v-8h-7v-28h7z"/>'+rect(160,158,6,7,'l0')+rect(175,158,6,7,'l0'));
  panel(repo,variant,w,197,b,card.slug+' · '+card.merged+' merged pull requests');
}
function stats(w,variant) {
  const phone = variant==='phone', p=phone?16:28;
  const b=[text(p,40,'GitHub stats',17,'bold')];
  const rows=[['Public repositories',repositories],['Pull requests',pulls],['Merged',merged],['Issues opened',issues]];
  rows.forEach(([label,n],i)=>b.push(text(p,76+i*29,label,14),text(phone?181:w*.29,76+i*29,n,15,'bold','end')));
  const x=phone?p:w*.38, baseline=phone?345:189;
  b.push(text(x,phone?210:40,'Contributions by month',17,'bold'));
  const entries=[...months].slice(-12), step=(w-p-x)/entries.length, max=Math.max(1,...months.values());
  entries.forEach(([m,n],i)=>{
    const h=110*n/max, left=x+i*step;
    b.push(rect(left,baseline-Math.max(h,1),step*.75,Math.max(h,1),n?'l3':'l1'),text(left+step*.375,baseline+18,monthName(m)[0],11,'small','middle'));
    if(n) b.push(text(left+step*.375,baseline-h-7,n,12,'mono','middle'));
  });
  panel('repositories',variant,w,baseline+42,b,'GitHub stats and monthly contributions');
}
function languageCard(w,variant) {
  const p=variant==='phone'?16:28, b=[text(p,38,'Languages',17,'bold'),text(p,64,'By code size in original public repositories',13)];
  const entries=Object.entries(languages).sort((a,b)=>b[1]-a[1]), sum=entries.reduce((s,e)=>s+e[1],0);
  let x=p;
  entries.forEach(([,bytes],i)=>{const width=(w-2*p)*bytes/sum;b.push(rect(x,83,width,10,'l'+(4-i%4)));x+=width;});
  const cols=variant==='phone'?2:4;
  entries.forEach(([name,bytes],i)=>{const left=p+i%cols*(w-2*p)/cols,y=126+Math.floor(i/cols)*26;b.push(rect(left,y-9,9,9,'l'+(4-i%4)),text(left+16,y,name+'  '+(100*bytes/sum).toFixed(1)+'%',12,'mono'));});
  panel('languages',variant,w,140+Math.max(0,Math.ceil(entries.length/cols)-1)*26,b,'Repository languages by code size');
}
for(const [variant,width] of [['light',1060],['dark',1060],['tablet',760],['phone',370]]) {
  calendar(width,variant);
  for(const card of cards) repository(card,Math.floor(width*.49),variant);
  stats(width,variant);
  languageCard(width,variant);
}
function picture(name,width,alt) {
  return `<picture><source media="(max-width: 600px), (min-width: 768px) and (max-width: 860px)" srcset="assets/${name}-phone.svg"><source media="(max-width: 1199px)" srcset="assets/${name}-tablet.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><img src="assets/${name}-light.svg" width="${width}%" alt="${esc(alt)}"></picture>`;
}
const links=cards.map(card=>`<a href="https://github.com/${card.slug}/pulls?q=is%3Apr+author%3A${data.account}">${picture(card.slug.split('/')[1],49,card.slug+' pull requests by Sneha Singh')}</a>`);
const readme=[picture('activity',100,'Sneha Singh · '+total+' contributions through '+end),links.join(' '),picture('repositories',100,merged+' of '+pulls+' pull requests merged'),picture('languages',100,'Primary languages by code size: '+Object.keys(languages).join(', '))].map(s=>'<p>'+s+'</p>').join('\n\n')+'\n';
for(const [,file] of readme.matchAll(/(?:src|srcset)="([^"]+)"/g)) assert(output.has(file));
for(const [file,content] of output) fs.writeFileSync(file,content);
fs.writeFileSync('README.md',readme);
if(process.argv[2]) fs.writeFileSync(snapshot,JSON.stringify(data,null,2)+'\n');
console.log('Built '+output.size+' SVGs · '+days.length+' days · '+total+' contributions');

