
/* Mousse au cm : blocs, grattage, découpe. Chaque opération crée un bon normal (stock, journal, valeur). */
const mmE={brut:'Bloc brut',gratte:'Bloc gratté',petit:'Petit bloc',mat:'Matelas',rouleau:'Rouleau',plaque:'Plaque'};
let mmOp='prod',mmF='';
const mmV=d=>d.L*d.W*d.H/1e6,mmD=d=>d.L+'×'+d.W+(d.H?'×'+d.H:''),mmQ=i=>num($(i)?.value||0);
function mmLots(){const g=new Map();for(const d of db.doc)for(const x of d.l){if(!x.dm)continue;const m=x.dm,k=[x.a,x.l||0,m.e,mmD(m)].join('|');
 const c=g.get(k)||{k,a:x.a,l:x.l||0,dm:m,n:0,kg:0,v:0};c.n+=x.s*x.r;c.kg+=x.s*x.k;c.v+=x.s*x.v;g.set(k,c)}return [...g.values()].filter(c=>c.n&&c.l!=-1)}
const mmSel=(id,lab,L,sel)=>`<label>${lab}<select id="${id}">${L.map(([v,t])=>`<option value="${esc(v)}"${v==sel?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const mmArts=t=>db.art.filter(a=>a.t==t&&un(a)=='k').map(a=>[a.id,a.nom]);
const mmLieu=n=>lieux().find(a=>a.nom==n)?.id||0;
const mmL=(id,lab,n)=>mmSel(id,lab,lieux().map(a=>[a.id,a.nom]),mesL()&&!aMoi(mmLieu(n))?monAt():mmLieu(n));
const mmLine=(a,s,r,k,v,l,dm)=>({a,s,r,k,m:0,v,l,...(dm?{dm}:{})});
function mmBon(type,sec,L,client){const date=$('mdt').value;
 if(!date||clos(date))return say('Date manquante ou période clôturée.');
 if(monAt()!==undefined&&L.some(x=>!aMoi(x.l)))return say('Vous ne pouvez saisir que pour votre emplacement.');
 db.doc.push({id:db.n++,type,ref:numero(type),date,sec,mm:1,l:L,...(client?{client}:{}),...(moi?{par:moi.nom}:{})});save();render();mmVue();say('Bon enregistré.')}
function mmProd(){const a=+$('ma').value,l=+$('ml').value,n=mmQ('mn'),dm={e:'brut',L:mmQ('mL'),W:mmQ('mW'),H:mmQ('mH')};
 const use=[...mmArts('mp'),...mmArts('dr')].map(([id])=>[id,mmQ('mp'+id)]).filter(u=>u[1]>0);
 if(!a||!mmV(dm)||!Number.isInteger(n)||n<1||!use.length)return say('Densité, dimensions, nombre et matières obligatoires.');
 const bad=use.find(([id,q])=>q>stock(id,l)[1]+.001);if(bad)return say('Stock insuffisant ('+nomL(l)+') : '+art(bad[0]).nom);
 const L=use.map(([id,q])=>mmLine(id,-1,0,q,q*cu(id),l));
 L.push(mmLine(a,1,n,L.reduce((s,x)=>s+x.k,0),L.reduce((s,x)=>s+x.v,0),l,dm));mmBon('Production','b',L)}
function mmCoupe(){const c=mmLots().find(c=>c.k==$('mlot').value),k=mmQ('mk'),to=+$('ml').value,dr=+$('mdr').value,gr=mmOp=='grat';
 if(!c||!Number.isInteger(k)||k<1||k>c.n)return say('Choisissez le bloc et un nombre disponible.');
 const out=[...document.querySelectorAll('.mo')].map(e=>{const [L,W,H,n]=[...e.querySelectorAll('input')].map(i=>num(i.value));
  return {dm:{e:gr?'gratte':e.querySelector('select').value,L,W,H},n:gr?k:n}}).filter(o=>mmV(o.dm)&&o.n>0);
 const b=c.dm,V=mmV(b)*k,used=out.reduce((s,o)=>s+mmV(o.dm)*o.n,0);
 if(!out.length||used>V+1e-9||out.some(({dm,n})=>!Number.isInteger(n)||dm.H>b.H||!((dm.L<=b.L&&dm.W<=b.W)||(dm.W<=b.L&&dm.L<=b.W))))return say('Les dimensions ne rentrent pas dans le bloc.');
 const kg=c.kg*k/c.n,v=c.v*k/c.n;let dk=kg*(1-used/V);if(gr){dk=mmQ('mdk');if(!dk)return say('Saisissez le poids de la chute pesée (kg).')}else if(mmQ('mdk'))dk=mmQ('mdk');
 if(dk>kg)return say('Déchet supérieur au poids du bloc.');if(dk>.001&&!dr)return say('Créez un article Déchet recyclable en kg.');
 const L=[mmLine(c.a,-1,k,kg,v,c.l,b)],bon=used?(kg-dk)/used:0,vd=v*dk/kg;
 out.forEach(o=>L.push(mmLine(c.a,1,o.n,bon*mmV(o.dm)*o.n,(v-vd)*mmV(o.dm)*o.n/used,to,o.dm)));
 if(dk>.001)L.push(mmLine(dr,1,0,dk,vd,to));mmBon('Production',gr?'b':mmOp,L)}
function mmSortie(i){const c=mmLots()[i],q=num($('ms'+i).value);if(!Number.isInteger(q)||q<1||q>c.n)return say('Quantité invalide.');
 const cl=$('mcl').value.trim(),pcm=art(c.a)?.pcm;if(!cl)return say('Saisissez le client.');const fini=c.dm.e=='fini',pf=fini?num(prompt('Prix de vente d’une pièce (DA)')||''):0;if(fini&&!(pf>0))return say('Saisissez le prix de la pièce.');if(!fini&&!pcm)return say('Saisissez le prix au cm³ de cette densité.');
 mmBon('Sortie','d2',[{...mmLine(c.a,-1,q,c.kg*q/c.n,c.v*q/c.n,c.l,c.dm),...(fini?{pu:'r',pv:pf}:{pu:'c',pv:pcm,c:mmCm(c.dm)*q})}],cl)}
function mmLigne(){const e=document.createElement('div');e.className='row mo';
 e.innerHTML=(mmOp=='grat'?'':mmSel('', 'Sortie',[['mat','Matelas'],['rouleau','Rouleau'],['plaque','Plaque'],['gratte','Bloc non coupé']],mmOp=='d1'?'rouleau':'mat'))+['Longueur cm','Largeur cm','Hauteur / ép. cm',...(mmOp=='grat'?[]:['Nb total'])].map(t=>`<label>${t}<input type="number" min="0" step="any"></label>`).join('');$('mlines').append(e)}
function mmVue(op){mmOp=op||mmOp;say('');const lots=mmLots();
 const tabs=[['prod','Production bloc'],['grat','Grattage'],['d1','Découpe roulé'],['d2','Découpe clients']].map(([k,t])=>`<button class="${k==mmOp?'p':''}" onclick="mmVue('${k}')">${t}</button>`).join(' ');
 let h=inp('mdt','Date','date',auj());
 if(mmOp=='prod')h+=mmSel('ma','Densité (article produit fini, kg)',mmArts('pf'))+mmL('ml','Atelier','Atelier blocs mousse')+inp('mL','Longueur cm')+inp('mW','Largeur cm')+inp('mH','Hauteur cm')+inp('mn','Nb blocs')+'</div><p>Matières et chutes consommées (kg)</p><div class="row">'+[...mmArts('mp'),...mmArts('dr')].map(([id,n])=>inp('mp'+id,esc(n)+' (dispo '+f(stock(id,+mmLieu('Atelier blocs mousse'))[1])+')')).join('')+'</div><button class="p" onclick="mmProd()">Valider</button>';
 else{const ok=mmOp=='grat'?['brut']:['gratte','petit','plaque'];
  h+=mmSel('mlot','Bloc à traiter',lots.filter(c=>ok.includes(c.dm.e)&&c.n>0).map(c=>[c.k,art(c.a)?.nom+' '+mmD(c.dm)+' ('+c.n+') · '+nomL(c.l)]))+inp('mk','Nb blocs','number',1)+mmL('ml','Atelier / stock de sortie',{grat:'Atelier blocs mousse',d1:'Atelier découpe roulé',d2:'Atelier découpe clients'}[mmOp])+mmSel('mdr','Article chute / flocons',mmArts('dr'))+inp('mdk',mmOp=='grat'?'Chute pesée kg (total)':'Flocons pesés kg')+'</div><div id="mlines"></div>'+(mmOp=='grat'?'':'<button onclick="mmLigne()">Ajouter une dimension</button> ')+'<button class="p" onclick="mmCoupe()">Valider</button><div>'}
 $('app').innerHTML=`<section><h2>Mousse au cm</h2><p>${tabs}</p><div class="row">${h}</div></section><section><h2>Stock par dimension</h2>`+(mmOp?`<div class="row"><label>Date de sortie<input id="mdts" type="date" value="${auj()}" onchange="$('mdt').value=this.value"></label><label>Client<input id="mcl" list="mcls"></label><datalist id="mcls">${(db.cl||[]).map(x=>`<option value="${esc(x.nom)}">`).join('')}</datalist></div>`:'')+'<input placeholder="Chercher : D18 190×90×17" value="'+esc(mmF)+'" onchange="mmF=this.value;mmVue()"><p>100 lignes au plus : utilisez la recherche.</p>'+table(['Article','État','Dimensions cm','cm³ / pièce','Prix / pièce DA','Atelier','Nb','kg','Valeur DA','Sortie'],lots.map((c,i)=>[c,i]).filter(([c])=>mmF.toLowerCase().split(' ').every(t=>(art(c.a)?.nom+' '+mmD(c.dm)).toLowerCase().includes(t))).slice(0,100).map(([c,i])=>tr([esc(art(c.a)?.nom||'?'),mmE[c.dm.e],mmD(c.dm),f(mmCm(c.dm)),art(c.a)?.pcm?da(mmCm(c.dm)*art(c.a).pcm):'—',esc(nomL(c.l)),c.n<0?'<b style="color:#b3261e">'+c.n+'</b>':c.n,f(c.kg),da(c.v),c.n>0?`<input id="ms${i}" type="number" min="1" style="width:70px"> <button onclick="mmSortie(${i})">Sortir</button>`:''])))+'</section>'+(voirPrix()?'<section><h2>Prix de vente au cm³</h2><div class="row">'+mmArts('pf').map(([id,n])=>`<label>${esc(n)} (DA / cm³)<input type="number" step="any" min="0" value="${art(id).pcm||''}" onchange="mmPrix(${id},this.value)"></label>`).join('')+'</div></section>':'');
 if(mmOp!='prod')mmLigne()}
const mmCm=d=>d.L*d.W*d.H;
function mmPrix(id,v){art(id).pcm=num(v);save();mmVue();say('Prix enregistré.')}
for(const n of ['modBon','repeter']){const o=window[n];window[n]=function(id){if(db.doc.find(d=>d.id==id)?.mm)return say('Bon mousse : supprimez-le puis ressaisissez-le.');return o.apply(this,arguments)}}
/* Découpe automatique : commande -> matelas + restes (quantités par bloc) */
function mmPlan(b,L,W,cmd,k=1){let [x,y]=[L,W];const nb=(p,q)=>Math.floor(b.L/p+1e-9)*Math.floor(b.W/q+1e-9);if(nb(W,L)>nb(L,W))[x,y]=[W,L];
 const nx=Math.floor(b.L/x+1e-9),ny=Math.floor(b.W/y+1e-9),cols=Array(nx*ny*k).fill(b.H),out=new Map(),manque=[],r=v=>Math.round(v*100)/100;
 if(!cols.length)return null;
 const add=(e,L,W,H,n=1)=>{const k=[e,L,W,H].join('|'),o=out.get(k)||{e,L,W,H,n:0};o.n+=n;out.set(k,o)};
 for(const[ep,q]of cmd){let reste=q??Infinity;for(let i=0;i<cols.length;i++)while(reste>0&&cols[i]>=ep-1e-9){cols[i]=r(cols[i]-ep);add('mat',L,W,ep);reste--}
  if(q!=null&&reste>0)manque.push(reste+' × ép. '+ep)}
 for(let j=0;j<k;j++){const C=cols.slice(j*nx*ny,(j+1)*nx*ny);if(C.every(h=>h==b.H))add('gratte',b.L,b.W,b.H);else C.forEach(h=>{if(h>=1)add('plaque',L,W,h)})}
 return{out:[...out.values()],manque}}
function mmAuto(){const c=mmLots().find(c=>c.k==$('mlot').value),L=mmQ('aL'),W=mmQ('aW');
 const cmd=[...$('aC').value.matchAll(/(\d+(?:[.,]\d+)?)(?:\s*[x×*:]\s*(\d+))?/gi)].map(m=>[num(m[1]),m[2]?+m[2]:null]).filter(v=>v[0]>0);
 if(!c||!L||!W||!cmd.length)return say('Choisissez le bloc, la longueur, la largeur et la commande.');
 const P=mmPlan(c.dm,L,W,cmd,mmQ('mk')||1);if(!P||!P.out.some(o=>o.e=='mat'))return say('Ces matelas ne rentrent pas dans le bloc.');
 $('mlines').innerHTML='';
 P.out.forEach(o=>{mmLigne();const e=$('mlines').lastElementChild;e.querySelector('select').value=o.e;e.querySelectorAll('input').forEach((i,n)=>i.value=[o.L,o.W,o.H,o.n][n])});
 say('Au total : '+P.out.map(o=>o.n+' '+mmE[o.e]+' '+mmD(o)).join(' ; ')+(P.manque.length?' | Ne rentre pas : '+P.manque.join(', '):'')+'. Vérifiez puis validez.')}
const mmVueBase=mmVue;mmVue=function(op){mmVueBase(op);if(mmOp!='d1'&&mmOp!='d2')return;
 $('mlines').insertAdjacentHTML('beforebegin','<h3>Calcul automatique</h3><div class="row">'+inp('aL','Longueur matelas cm','number',190)+inp('aW','Largeur matelas cm','number',90)+'<label>Commande : épaisseur × nombre<input id="aC" type="text" placeholder="18x5 16x3 (ou 18 = maximum)"></label><button onclick="mmAuto()">Calculer</button></div>');
 $('mlines').innerHTML=''};
/* Bloc brut : mesures standard mémorisées ; bloc gratté : mesures réelles à saisir */
const mmProdBase=mmProd;mmProd=function(){const s={L:mmQ('mL'),W:mmQ('mW'),H:mmQ('mH')},n=db.doc.length;mmProdBase();if(db.doc.length>n){db.mmStd=s;save();mmVue();say('Bon enregistré.')}};
const mmVueStd=mmVue;mmVue=function(op){mmVueStd(op);
 if(mmOp=='prod'&&db.mmStd)for(const k of ['L','W','H'])$('m'+k).value=db.mmStd[k];
 if(mmOp=='grat')$('mlines').insertAdjacentHTML('beforebegin','<h3>Mesures réelles du bloc gratté</h3><p>Mesurez le bloc après grattage. Des mesures différentes : une saisie par bloc.</p>')};
/* Transfert des blocs, matelas et plaques entre magasins, avec leurs mesures */
const mmVueTr=mmVue;mmVue=function(op){mmVueTr(op);if(ATF[mmOp])return;const L=mmLots();
 document.querySelectorAll('[onclick^="mmSortie("]').forEach(b=>{const i=+b.getAttribute('onclick').match(/\d+/)[0];b.insertAdjacentHTML('afterend',` <button onclick="mmTransfert(${i})">Transférer</button>`)});
 const q=document.querySelector('[onclick^="mmTransfert("]');if(q)q.closest('table').insertAdjacentHTML('beforebegin','<div class="row">'+mmSel('mvers','Transférer vers',lieux().map(a=>[a.id,a.nom]))+'</div>')};
/* Stock par magasin : articles, quantités et valeur */
/* contenu affiché seulement pour le magasin ouvert, 100 articles au plus : reste rapide avec des milliers d'articles */
let magOuvert=null,magQ='';
function voirMag(id){magOuvert=magOuvert===id?null:id;render()}
function stockMagasins(){const G=new Map();mmLots().forEach((c,i)=>{const k=c.a+'|'+c.l;(G.get(k)||G.set(k,[]).get(k)).push([c,i])});let T=0;
 const ctl=(id,l,i)=>{if(!aMoi(l))return'';const k=l+'_'+id+'_'+i;return `<input id="tq${k}" type="number" step="any" placeholder="Qté" style="width:70px"> <select id="td${k}">${lieux().filter(x=>x.id!=l).map(x=>`<option value="${x.id}">${esc(x.nom)}</option>`).join('')}</select> <button onclick="trMag(${id},${l},${i})">Transférer</button>`};
 const S=lieux().map(l=>{let tot=0,nb=0;const ouv=magOuvert===l.id,rows=[],m=magQ.toLowerCase();
  db.art.forEach(a=>{const q=stock(a.id,l.id);if(!q.some(v=>Math.abs(v)>.0005))return;const v=q[{r:0,k:1,m:2}[un(a)]]*cu(a.id);tot+=v;
   if(!ouv||(m&&!lib(a).toLowerCase().includes(m))||++nb>100)return;const D=G.get(a.id+'|'+l.id)||[];
   rows.push(tr(['<b>'+esc(lib(a))+'</b>',f(q[0]),f(q[1]),f(q[2]),da(v),D.length?'':ctl(a.id,l.id,-1)]));
   D.slice(0,50).forEach(([c,i])=>rows.push(tr(['↳ '+esc(mmE[c.dm.e]+' '+mmD(c.dm)),f(c.n),f(c.kg),'-',da(c.kg*cu(a.id)),ctl(a.id,l.id,i)])))});
  T+=tot;return `<p><button onclick="voirMag(${l.id})">${ouv?'▼':'▶'} ${esc(l.nom)} : ${da(tot)} DA</button></p>`+(ouv?`<input placeholder="Chercher un article" value="${esc(magQ)}" onchange="magQ=this.value;render()">`+(rows.length?table(['Article','Unités','Kg','Mètres lin.','Valeur DA','Transférer vers'],rows):'<p>Aucun article.</p>')+(nb>100?'<p>100 premiers articles affichés : utilisez la recherche.</p>':''):'')}).join('');
 return receptionDim()+'<section><h3>Stock par magasin : '+da(T)+' DA</h3>'+S+'</section>'}
const stockVueBase=stockVue;stockVue=function(){return stockMagasins()+stockVueBase()};
/* Transfert direct depuis Stock par magasin (quantité : dans l'unité de l'article, ou en pièces pour les dimensions) */
function trMag(id,l,i){const k=l+'_'+id+'_'+i,q=num($('tq'+k).value),to=+$('td'+k).value,c=i<0?null:mmLots()[i],st=stock(id,l),u={r:0,k:1,m:2}[un(art(id))],max=c?c.n:st[u];
 if(!(q>0)||q>max+.001)return say('Quantité invalide.');const date=auj();if(clos(date))return say('Période clôturée.');
 const p=q/max,r=c?q:st[0]*p,kg=c?c.kg*p:st[1]*p,m=c?0:st[2]*p,v=c?c.v*p:st[u]*p*cu(id);
 const li=(s,lieu)=>({a:id,s,r,k:kg,m,v,l:lieu,...(c?{dm:c.dm}:{})});
 if(!confirm('Envoyer '+f(q)+' de '+lib(art(id))+(c?' '+mmD(c.dm):'')+'\nDe : '+nomL(l)+'\nVers : '+nomL(to)+' ?'))return;
 db.doc.push({id:db.n++,type:'Transfert',ref:numero('Transfert'),date,sec:'d2',...(c?{mm:1}:{}),att:{to},l:[li(-1,l),li(1,TRANSIT)],...(moi?{par:moi.nom}:{})});save();render();say('Envoyé : en transit jusqu’à la réception.')}
/* Page Mousse au cm : même envoi avec réception */
function mmTransfert(i){const c=mmLots()[i],q=mmQ('ms'+i),to=+$('mvers').value;if(!q||q>c.n||!Number.isInteger(q))return say('Quantité invalide.');if(to==c.l)return say('Choisissez un autre magasin.');
 if(!confirm('Envoyer '+q+' × '+mmD(c.dm)+'\nDe : '+nomL(c.l)+'\nVers : '+nomL(to)+' ?'))return;
 const u=(s,l)=>({...mmLine(c.a,s,q,c.kg*q/c.n,c.v*q/c.n,l,c.dm)});db.doc.push({id:db.n++,type:'Transfert',ref:numero('Transfert'),date:$('mdt').value||auj(),sec:'d2',mm:1,att:{to},l:[u(-1,c.l),u(1,TRANSIT)],...(moi?{par:moi.nom}:{})});save();render();mmVue();say('Envoyé : en transit jusqu’à la réception.')}
/* Réception des blocs, matelas et plaques : comptage en pièces, sans écart possible */
function receptionDim(){const D=aRecevoir().filter(d=>d.mm);if(!D.length)return'';
 return '<section><h3>Mousse à réceptionner</h3>'+table(['Bon','Désignation','De → Vers','Pièces comptées',''],D.map(d=>{const x=d.l[1];return tr([esc(d.ref),esc(art(x.a)?.nom+' '+mmD(x.dm)),esc(nomL(d.l[0].l)+' → '+nomL(d.att.to)),`<input id="rd${d.id}" type="number" style="width:80px">`,`<button onclick="recDim(${d.id},false)">Confirmer</button> <button onclick="recDim(${d.id},true)">Refuser (retour)</button>`])}))+'</section>'}
function recDim(id,retour){const o=db.doc.find(d=>d.id==id);if(!o||!enAttente(o)||!concerne(o))return render();const x=o.l[1];
 if(retour){if(!confirm('Retourner cet envoi à l’expéditeur ?'))return}else if(num($('rd'+id).value)!=x.r)return say('Le compte ne correspond pas à l’envoi. Recomptez, ou refusez le bon.');
 if(docTransit(o,retour?o.l[0].l:o.att.to,[{...x}],{rec:o.id,par:moi?.nom||''})){render();say(retour?'Envoi retourné.':'Réception validée.')}}
const confirmerTrBase=confirmerTr;confirmerTr=function(id){if(db.doc.find(d=>d.id==id)?.mm){go('Stock');return say('Mousse : confirmez dans « Mousse à réceptionner ».')}confirmerTrBase(id)};
/* Production atelier roulé : matelas finis à partir des pièces de mousse, bandes, ouatinage et accessoires */
mmE.fini='Matelas fini';
/* atelier : [nom, magasin de sortie, libellé du produit] */
const ATF={roule:['Atelier roulé','Magasin produit fini roulé','Matelas fini'],bande:['Atelier découpe bande','Atelier découpe bande','Bande'],couture:['Atelier couture','Magasin produit fini','Article cousu (couette, oreiller, housse, drap)']};
let atf='roule';const RL=()=>+mmLieu(ATF[atf][0]),UI={r:0,k:1,m:2};
const roulM=()=>mmLots().filter(c=>c.l==RL()&&c.n>0&&c.dm.e!='brut');
const roulA=()=>{const d=new Set(mmLots().filter(c=>c.l==RL()).map(c=>c.a));return db.art.filter(a=>!d.has(a.id)&&stock(a.id,RL())[UI[un(a)]]>.0005)};
const roulCle=()=>[atf,$('rpa').value,mmQ('rL'),mmQ('rW'),mmQ('rH')].join('|');
function roulVue(){db.at||=[];const manq=[...new Set(Object.values(ATF).flatMap(a=>a.slice(0,2)))].filter(n=>!lieux().some(l=>l.nom==n));if(manq.length){manq.forEach(nom=>db.at.push({id:db.n++,nom}));save()}
 const M=roulM(),A=roulA(),n=(id,ph)=>`<input id="${id}" type="number" step="any" min="0" placeholder="${ph}" style="width:90px">`;
 const tabs=[['prod','Production bloc'],['grat','Grattage'],['d1','Découpe roulé'],['d2','Découpe clients'],...Object.entries(ATF).map(([k,v])=>[k,v[0].replace('Atelier ','Production ').replace('Production roulé','Production matelas roulé')])].map(([k,t])=>`<button class="${k==atf?'p':''}" onclick="mmVue('${k}')">${t}</button>`).join(' ');
 $('app').innerHTML='<div>'+tabs+'</div><section><h3>'+ATF[atf][0].replace('Atelier ','Production ')+'</h3><div class="row">'+inp('rdt','Date','date',auj())+mmSel('rpa',ATF[atf][2],db.art.filter(a=>a.t=='pf').map(a=>[a.id,a.nom]))+inp('rL','Longueur cm','number',atf=='roule'?190:'')+inp('rW','Largeur cm','number',atf=='roule'?90:'')+inp('rH',atf=='roule'?'Épaisseur cm':'Épaisseur cm (facultatif)')+inp('rN','Nombre de pièces')+mmSel('rto','Magasin de sortie',lieux().map(a=>[a.id,a.nom]),mmLieu(ATF[atf][1]))+'</div><h3>Pièces avec mesures consommées</h3>'+(M.length?table(['Pièce','Disponible','Consommé'],M.map((c,i)=>tr([esc(art(c.a)?.nom+' '+mmE[c.dm.e]+' '+mmD(c.dm)),f(c.n),n('rm'+i,'pièces')]))):'<p>Aucune pièce avec mesures dans cet atelier.</p>')+'<h3>Matières, semi-finis et accessoires</h3>'+(A.length?table(['Article','Disponible','Consommé'],A.map(a=>tr([esc(lib(a)),f(stock(a.id,RL())[UI[un(a)]])+' '+UW[un(a)],n('ra'+a.id,UW[un(a)])]))):'<p>Aucun article : faites d’abord les transferts vers cet atelier.</p>')+'<button onclick="roulProposer()">Proposer (comme la dernière fois)</button> <button class="p" onclick="roulValider()">Valider</button></section>';say('')}
function roulProposer(){const R=db.recettes?.[roulCle()],N=mmQ('rN');if(!R||!N)return say('Saisissez le nombre ; aucune consommation enregistrée pour ce matelas sinon.');
 roulA().forEach(a=>{if(R[a.id])$('ra'+a.id).value=r3(R[a.id]*N)});say('Vérifiez avec la fiche avant de valider.')}
function roulValider(){const a=+$('rpa').value,N=mmQ('rN'),dm={e:'fini',L:mmQ('rL'),W:mmQ('rW'),H:mmQ('rH')},date=$('rdt').value,l=RL(),to=+$('rto').value,L=[],rec={};
 if(!a||!(N>0)||!Number.isInteger(N)||!dm.L||!dm.W||(atf=='roule'&&!dm.H))return say('Choisissez l’article, ses mesures et le nombre.');
 if(!date||clos(date))return say('Date manquante ou période clôturée.');let err='',kg=0,val=0;
 roulM().forEach((c,i)=>{const q=mmQ('rm'+i);if(!q)return;if(q<0||q>c.n||!Number.isInteger(q))return err=art(c.a)?.nom+' '+mmD(c.dm)+' : quantité invalide.';const p=q/c.n;L.push(mmLine(c.a,-1,q,c.kg*p,c.v*p,l,c.dm));kg+=c.kg*p;val+=c.v*p});
 
 roulA().forEach(x=>{const q=mmQ('ra'+x.id);if(!q)return;const st=stock(x.id,l),u=UI[un(x)];if(q<0||q>st[u]+.001)return err=lib(x)+' : stock insuffisant.';const p=q/st[u],o={a:x.id,s:-1,r:st[0]*p,k:st[1]*p,m:st[2]*p,v:q*cu(x.id),l};L.push(o);kg+=o.k;val+=o.v;rec[x.id]=q/N});
 if(!err&&!L.length)err='Indiquez la consommation.';if(err)return say(err);if(!confirm(N+' pièces '+mmD(dm)+' vers '+nomL(to)+' ?'))return;
 L.push(mmLine(a,1,N,kg,val,to,dm));(db.recettes||={})[roulCle()]=rec;
 db.doc.push({id:db.n++,type:'Production',ref:numero('Production'),date,sec:'r',mm:1,l:L,perte:0,perteM:0,ecart:0,...(moi?{par:moi.nom}:{})});save();render();roulVue();say('Production enregistrée.')}
const mmVueRl=mmVue;mmVue=function(op){if(ATF[op||mmOp]){atf=op||mmOp;mmVueRl('prod');mmOp=atf;roulVue();return}
 mmVueRl(op);const b=$('app').querySelector('button[onclick="mmVue(\'d2\')"]');if(b)b.insertAdjacentHTML('afterend',[['roule','Production matelas roulé'],['bande','Production découpe bande'],['couture','Production couture']].map(([k,t])=>` <button onclick="mmVue('${k}')">${t}</button>`).join(''))};
/* Accès direct depuis le menu principal */
const navGroupsOpen={roule:false,mclient:false,mroule:false};
function navGroupSync(id){
  const nav=$('nav'); if(!nav) return;
  const sub=nav.querySelector('.nav-sub[data-group="'+id+'"]');
  const r=nav.querySelector('button[data-group="'+id+'"]');
  const open=!!navGroupsOpen[id];
  if(sub) sub.classList.toggle('open',open);
  if(r){ r.setAttribute('aria-expanded', String(open)); const chev=r.querySelector('.chev'); if(chev) chev.textContent=open?'▾':'▸'; }
}
function buildNavGroup(nav, anchor, cfg){
  if(!anchor||nav.querySelector('.nav-sub[data-group="'+cfg.id+'"]')) return;
  const childActive=cfg.items.some(it=>it.active());
  const hasActive=childActive || !!(cfg.active&&cfg.active());
  if(hasActive) navGroupsOpen[cfg.id]=true;
  const btn=document.createElement('button');
  btn.type='button'; btn.dataset.group=cfg.id; btn.className='nav-group-toggle'+(hasActive?' on':'');
  btn.setAttribute('aria-expanded', String(!!navGroupsOpen[cfg.id]));
  btn.onclick=()=>{ navGroupsOpen[cfg.id]=!navGroupsOpen[cfg.id]; navGroupSync(cfg.id); };
  btn.innerHTML='<span class="chev" aria-hidden="true">'+(navGroupsOpen[cfg.id]?'▾':'▸')+'</span><span>'+esc(cfg.label)+'</span>';
  const sub=document.createElement('div');
  sub.className='nav-sub'+(navGroupsOpen[cfg.id]?' open':''); sub.dataset.group=cfg.id;
  cfg.items.forEach(it=>{
    const b=document.createElement('button'); b.type='button'; b.id=it.id; b.textContent=it.label; b.onclick=it.onClick;
    if(it.active()) b.classList.add('on');
    sub.appendChild(b);
  });
  if(hasActive) btn.classList.add('on');
  anchor.after(btn, sub);
  if(cfg.replaceAnchor) anchor.style.display='none';
}
function atfNav(){
  const nav=$('nav'); if(!nav) return;
  const r=[...nav.querySelectorAll('button')].find(b=>b.getAttribute('onclick')==`go('${SEC.r}')`||b.dataset.group==='roule');
  if(!r) return;
  const unitKey=(typeof UNIT_CFG!=='undefined'&&UNIT_CFG&&['bande','couture','roule'].includes(UNIT_CFG.key))?UNIT_CFG.key:null;
  if(unitKey){
    if($('atf_couture')) return;
    r.after(...[['bande','Production découpe bande'],['couture','Production couture'],['roule','Production matelas roulé']].map(([k,t])=>{const b=document.createElement('button');b.id='atf_'+k;b.textContent=t;b.onclick=()=>mmVue(k);return b}));
    return;
  }
  if(nav.querySelector('.nav-sub[data-group="roule"]')) return;

  // Groupe: Production Atelier Roulé
  const rouleAnchor=r;
  buildNavGroup(nav, rouleAnchor, {
    id:'roule', label:SEC.r, replaceAnchor:true, active:()=>typeof sec!=='undefined'&&sec==='r',
    items:[
      {id:'atf_bande', label:'Production découpe bande', onClick:()=>mmVue('bande'), active:()=>typeof atf!=='undefined'&&atf==='bande'&&typeof sec!=='undefined'&&sec==='r'},
      {id:'atf_couture', label:'Production couture', onClick:()=>mmVue('couture'), active:()=>typeof atf!=='undefined'&&atf==='couture'&&typeof sec!=='undefined'&&sec==='r'},
      {id:'atf_roule', label:'Production Matelas', onClick:()=>mmVue('roule'), active:()=>typeof atf!=='undefined'&&atf==='roule'&&typeof sec!=='undefined'&&sec==='r'},
    ]
  });

  // Groupe: Atelier production Mousse Client (d2)
  const d2btn=[...nav.querySelectorAll('button')].find(b=>b.getAttribute('onclick')==`go('${SEC.d2}')`&&!b.closest('.nav-sub'));
  buildNavGroup(nav, d2btn, {
    id:'mclient', label:'Atelier production Mousse Client', replaceAnchor:true,
    items:[
      {id:'atf_grat_client', label:'Atelier grattage mousse client', onClick:()=>{ if(typeof sec==='undefined'||sec!=='b'){ go(SEC.b); setTimeout(()=>{ if(typeof mmVue==='function') mmVue('grat'); },0); } else mmVue('grat'); }, active:()=>false},
      {id:'atf_coupage_client', label:'Atelier coupage mousse client', onClick:()=>go(SEC.d2), active:()=>typeof sec!=='undefined'&&sec==='d2'},
    ]
  });

  // Groupe: Atelier production Mousse Roulé (d1)
  const d1btn=[...nav.querySelectorAll('button')].find(b=>b.getAttribute('onclick')==`go('${SEC.d1}')`&&!b.closest('.nav-sub'));
  buildNavGroup(nav, d1btn, {
    id:'mroule', label:'Atelier production Mousse Roulé', replaceAnchor:true,
    items:[
      {id:'atf_grat_roule', label:'Atelier grattage mousse Roulé', onClick:()=>{ if(typeof sec==='undefined'||sec!=='b'){ go(SEC.b); setTimeout(()=>{ if(typeof mmVue==='function') mmVue('grat'); },0); } else mmVue('grat'); }, active:()=>false},
      {id:'atf_coupage_roule', label:'Atelier coupage mousse Roulé', onClick:()=>go(SEC.d1), active:()=>typeof sec!=='undefined'&&sec==='d1'},
    ]
  });
}
const renderAtf=render;render=function(){renderAtf.apply(this,arguments);atfNav()};atfNav();
/* Base des dimensions de matelas : alimentée automatiquement par la production */
function mmRef(d){return 'M-'+mmD(d)}
function mmBase(){const g=new Map();for(const d of db.doc)for(const x of d.l)if(x.dm&&x.dm.e=='mat')g.set(x.a+'|'+mmD(x.dm),[x.a,x.dm]);return [...g.values()]}
const mmVueBd=mmVue;mmVue=function(op){mmVueBd(op);if(ATF[mmOp])return;const R=mmBase().map(([a,d])=>{const p=art(a)?.pcm,c=mmCm(d);return tr([esc(mmRef(d)),esc(art(a)?.nom),f(c),p?da(c*p):'-'])});
 if(R.length)$('app').insertAdjacentHTML('beforeend','<section><h3>Références matelas</h3>'+table(['Référence','Densité','cm³ / pièce','Prix / pièce DA'],R)+'</section>')};

