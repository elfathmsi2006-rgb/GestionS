
(()=>{const nz=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),mem={};
const iso=s=>{let m=s.match(/\d{4}-\d{2}-\d{2}/);if(m)return m[0];m=s.match(/(\d{2})\/(\d{2})\/(\d{4})/);return m?m[3]+'-'+m[2]+'-'+m[1]:''};
function poser(t,i){if(t.dataset.f)return;const R=[...t.rows].filter(r=>!r.querySelector('th'));if(R.length<9)return;t.dataset.f=1;
 const key=(document.querySelector('nav button.on')?.textContent||'')+'|'+i,v=mem[key]||={q:'',du:'',au:''},D=R.map(r=>iso(r.textContent)),X=R.map(r=>nz(r.textContent));
 let max=100;const bar=document.createElement('div');bar.className='fbar';
 const champ=(k,type,lab)=>{const l=document.createElement('label'),e=document.createElement('input');e.type=type;e.value=v[k];e.oninput=()=>{v[k]=e.value;max=100;go_()};l.append(lab+' ',e);bar.append(l)};
 champ('q','search','Filtrer');if(D.some(x=>x)){champ('du','date','Du');champ('au','date','Au')}
 const n=document.createElement('span'),plus=document.createElement('button');plus.type='button';plus.textContent='Afficher plus';plus.onclick=()=>{max+=100;go_()};bar.append(n,plus);
 function go_(){const w=nz(v.q).split(/\s+/).filter(Boolean);let c=0;R.forEach((r,j)=>{const ok=/^TOTAL/.test(r.cells[0].textContent)||w.every(m=>X[j].includes(m))&&(!D[j]||((!v.du||D[j]>=v.du)&&(!v.au||D[j]<=v.au)));r.classList.toggle('fx',!ok);if(ok)c++;r.classList.toggle('fc',ok&&c>max)});n.textContent=Math.min(c,max)+' / '+c+' ligne(s)';plus.hidden=c<=max}
 t.before(bar);go_()}
const app=document.getElementById('app'),tout=()=>app.querySelectorAll('table').forEach(poser);
new MutationObserver(tout).observe(app,{childList:true,subtree:true});tout()})();
