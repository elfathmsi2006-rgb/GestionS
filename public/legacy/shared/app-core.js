
const KEY='stockOuate1',T={mp:'Matière première',pf:'Produit fini',dr:'Déchet recyclable'};
let _ACFG=(window.APP_CONFIG||{}); let _APP_MODULES=_ACFG.modules?new Set(_ACFG.modules):null;
let db={art:[],doc:[],n:1},tab=_ACFG.home||'Tableau de bord',lines=[],pLines=[],pNR=[],ok=true;
let idb=null,acc=null,acq=new Map(),gen=0,sale=false,hf={},jd='',nbH=100;
/* Mode local : base IndexedDB (grande capacité) ; reprend l'ancienne base localStorage au premier lancement */
const req=r=>new Promise((ok,ko)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
async function ouvrirBase(){if(NET)return;
 try{const o=indexedDB.open(KEY,1);o.onupgradeneeded=()=>o.result.createObjectStore('b');idb=await req(o)}catch(e){idb=null}
 try{let d=idb&&await req(idb.transaction('b').objectStore('b').get('db'));if(!d){const t=localStorage.getItem(KEY);if(t)d=JSON.parse(t)}if(d){db=d;docVer++}}catch(e){ok=false}}
function ecrireLocal(){const echec=()=>say('Enregistrement impossible : exportez la base.');
 try{if(!ok)throw 0;if(!idb){localStorage.setItem(KEY,JSON.stringify(db));return}
  const t=idb.transaction('b','readwrite');t.onabort=t.onerror=echec;t.objectStore('b').put(db,'db')}catch(e){echec()}}
const photo=d=>new Map(d.doc.map(x=>[x.id,JSON.stringify(x)]));
const $=i=>document.getElementById(i),num=v=>parseFloat(String(v).replace(',','.'))||0;
const f=v=>(Math.round(v*1000)/1000).toLocaleString('fr-FR');
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const say=t=>{$('msg').textContent=t;if(t)$('msg').scrollIntoView({block:'nearest'})};
const NET=location.protocol.startsWith('http')&&!_ACFG.localOnly,SKEY='stockSession';let moi=null,token='',comptes=[],ver=0,file=Promise.resolve(),attente=0;
function sauverSession(){try{sessionStorage.setItem(SKEY,JSON.stringify({token,moi}))}catch(e){}}
function chargerSession(){try{const s=JSON.parse(sessionStorage.getItem(SKEY));if(s&&s.token&&s.moi){token=s.token;moi=s.moi}}catch(e){}}
function oublierSession(){try{sessionStorage.removeItem(SKEY)}catch(e){}token='';moi=null}
function logAct(action, entite, detail){
  db.log=db.log||[];
  db.log.unshift({date:new Date().toLocaleString('sv-SE').replace(' ',' '),user:(typeof moi!=='undefined'&&moi&&moi.nom)||'',action,entite,detail:String(detail||'')});
  if(db.log.length>3000) db.log.length=3000;
}
function save(){docVer++;if(!NET)return ecrireLocal();
 attente++;const g=gen,docs=photo(db),reste=JSON.stringify({...db,doc:[]});
 file=file.then(async()=>{try{if(g!==gen)return;
  /* seuls les bons ajoutés, modifiés ou supprimés sont envoyés */
  const maj=[...docs].filter(([id,j])=>acq.get(id)!==j).map(x=>x[1]),sup=[...acq.keys()].filter(id=>!docs.has(id));
  const r=await fetch('db',{method:'POST',headers:{'Content-Type':'application/json','X-Version':ver,'X-Token':token},body:'{"reste":'+reste+',"maj":['+maj.join()+'],"sup":'+JSON.stringify(sup)+'}'});
  if(r.status==409){await sync(true);say('Un autre poste a modifié les données : refaites la dernière saisie.')}else if(r.status==403){await sync(true);say('Vous n’avez pas ce droit : saisie refusée.')}else if(r.status==401){oublierSession();render()}else if(r.status==400||r.status==413){let m='';try{m=(await r.json()).error||''}catch(e){}await sync(true);say('Saisie refus\u00e9e'+(m?' : '+m:'.'))}else if(!r.ok)throw 0;else{ver=(await r.json()).v;acq=docs}}
  catch(e){sale=true;say('Serveur injoignable : la dernière saisie n’est pas enregistrée.')}finally{attente--}})}
async function sync(force){if(!NET||!moi||(attente&&!force))return;try{const r=await fetch('db?v='+(force||sale?-1:ver),{headers:{'X-Token':token}});if(r.status==401){oublierSession();return render()}const j=await r.json();if(attente&&!force)return;if(j.maj){const m=new Map(db.doc.map(d=>[d.id,d]));j.sup.forEach(i=>m.delete(i));j.maj.forEach(d=>m.set(d.id,d));j.db={...j.reste,doc:[...m.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id)}}
 if(j.db){sale=false;const avant=db.art.map(a=>a.id).join();db=j.db;ver=j.v;acq=photo(db);gen++;docVer++;anomaliesC=null;
 if(['Tableau de bord','Stock','Historique','Journal','Réception transfert interne'].includes(tab)&&!(tab=='Réception transfert interne'&&[...document.querySelectorAll('#app input')].some(i=>i.value))||avant!=db.art.map(a=>a.id).join())render();else majAlerte()}else ver=j.v}catch(e){say('Serveur injoignable.')}}
const lieux=()=>[{id:0,nom:'Magasin central'},...(db.at||[])],nomL=i=>i==-1?'En transit':lieux().find(a=>a.id==(i||0))?.nom||'?';
let vu='';
const choix=(id,l,sel,extra='')=>`<label>${l}<select id="${id}" ${extra}>${lieux().map(a=>`<option value="${a.id}" ${a.id==sel?'selected':''}>${esc(lib(a))}</option>`).join('')}</select></label>`;
/* transferts en deux temps (envoi puis confirmation) et gestionnaires limités à leur emplacement */
const TRANSIT=-1,RT='Réception transfert interne';
const cle=n=>String(n).trim().toLowerCase();
const monAcc=()=>moi&&!moi.admin?db.acc?.[cle(moi.nom)]:undefined;
const mesL=()=>{if(!moi||moi.admin)return;const a=monAcc();if(a)return a.l.length?a.l:undefined;const g=db.gest?.[cle(moi.nom)];return g===undefined?undefined:[g]};
const aMoi=l=>{const m=mesL();return !m||m.includes(+l||0)};
const monAt=()=>mesL()?.[0];
const GLOB=['Tableau de bord','Journal','États','Rapport mensuel','Articles','Contrôle'];
const ecrans=()=>[...Object.values(SEC),'Transfert','Stock','Inventaire','Historique','Réception','Sortie',...GLOB];
const formAcc=()=>'<fieldset><legend>Ses ateliers et magasins</legend>'+lieux().map(a=>`<label>${esc(a.nom)}<input type="checkbox" id="al_${a.id}"></label>`).join('')+'</fieldset><fieldset><legend>Ses écrans</legend>'+ecrans().map((t,i)=>`<label>${LIB[t]||t}${GLOB.includes(t)?' (tous ateliers)':''}<input type="checkbox" id="ae_${i}"></label>`).join('')+'</fieldset>';
const enAttente=d=>!!d.att&&!recs().has(d.id);
const aRecevoir=()=>db.doc.filter(d=>enAttente(d)&&aMoi(d.att.to));
const concerne=d=>!mesL()||(!!d.att&&aMoi(d.att.to))||d.l.some(x=>aMoi(x.l));
function autorise(t){const acc=monAcc(),e=acc?.e?.length?acc.e:undefined,m=mesL();
 if(e&&![RT,'Apparence','Mon compte','Aucun accès'].includes(t)&&!e.includes(t=='Production'?SEC[sec]:t))return false;
 if(!m)return true;
 const i=Object.values(SEC).indexOf(t);if(i>=0||t=='Production'){const k=i>=0?i:Object.keys(SEC).indexOf(sec),ok=[EMPL[k],...(k==6?['Atelier couture','Atelier découpe bande']:[])].map(cle);return m.some(l=>ok.includes(cle(nomL(l))))}
 if(!m.some(estMag)&&['Achats','Fournisseurs','Réception'].includes(t))return false;
 return !!e||[RT,'Transfert','Achats','Fournisseurs','Réception','Sortie','Inventaire','Stock','Historique','Apparence','Mon compte'].includes(t)}
let anomaliesC=null;
const banniere=()=>{const A=anomalies(),n=aRecevoir().length;return A.length?`<section id="alerteTr" role="alert" style="border:2px solid var(--bad);color:var(--bad)"><b>${A.length} signalement(s) d’erreur ou d’écart</b> (dont ${n} transfert(s) interne(s) à valider). <button onclick="go('Contrôle')">Voir le détail</button>${n?` <button onclick="go('${RT}')">Valider les transferts</button>`:''}</section>`:''};
function majAlerte(){const e=$('alerteTr'),h=tab==RT?'':banniere();if(e){if(h)e.outerHTML=h;else e.remove()}else if(h&&$('app'))$('app').insertAdjacentHTML('afterbegin',h);
 const b=[...document.querySelectorAll('nav button')].find(b=>(b.getAttribute('onclick')||'').includes(RT)),n=aRecevoir().length;if(b){b.textContent=RT+(n?' ('+n+')':'');b.style.cssText=n?'background:#b3261e;color:#fff':''}}
function verrouLieu(){if(!mesL())return;document.querySelectorAll('#app select#el,#app select#lieu,#app select#rl,#app select[id^="e_"]').forEach(s=>{[...s.options].filter(o=>!aMoi(o.value)).forEach(o=>o.remove());if(s.options.length<2)s.disabled=true})}
function recevoirVue(){const nom=u=>UW[u],L=aRecevoir(),E=ecartsTransit();
 return '<h2>Réception de transfert interne</h2>'+(L.map(d=>`<section><h3>${esc(d.ref)} du ${esc(d.date)} · de ${esc(nomL(d.l[0].l))} vers ${esc(nomL(d.att.to))}</h3><p>Comptez la marchandise, saisissez la quantité réellement reçue, puis confirmez.</p>`
  +table(['Article','Envoyé','Compté'],d.l.filter(x=>x.s>0).map((x,i)=>{const u=un(art(x.a));return tr([esc(lib(art(x.a))),f(x[u])+' '+nom(u),`<input type="number" min="0" step="any" id="rc${d.id}_${i}" aria-label="Quantité comptée ${esc(lib(art(x.a)))}">`])}))
  +`<div class="row"><button class="p" onclick="confirmerTr(${d.id})">Valider le bon</button></div></section>`).join('')||'<section>Aucun transfert en attente.</section>')+suiviTr()
  +(E.length?'<section><h3>Écarts restés en transit</h3><p>Quantités envoyées mais non reçues. Vérifiez avec les deux ateliers.</p>'+table(['Bon','Expéditeur','Destinataire','Article','Manquant',''],E.map(e=>tr([esc(e.d.ref),esc(nomL(e.d.l[0].l)),esc(nomL(e.d.att.to)),esc(lib(art(e.a))),f(e.q[un(art(e.a))])+' '+UW[un(art(e.a))],aMoi(e.d.l[0].l)?btn('Retourner à l’expéditeur',`retourTr(${e.d.id},${e.a})`):''])))+'</section>':'')}
const visible=d=>!d.rec&&!d.ret;
function statutTr(d){if(!d.att)return '';const r=db.doc.find(x=>x.rec==d.id);return r?'Validé le '+r.date+(r.par?' par '+r.par:'')+(r.al?' (avec écart)':''):'En attente de validation'}
const recu=(d,a)=>db.doc.filter(x=>x.rec==d.id).flatMap(x=>x.l).filter(x=>x.a==a&&x.s>0).reduce((n,x)=>n+(x[un(art(a))]||0),0); /* cf. index recs() */
const trajet=d=>nomL(d.l[0].l)+' → '+nomL(d.att?d.att.to:d.l[1].l);
function suiviTr(){const D=db.doc.filter(d=>d.att&&concerne(d)).slice(-15).reverse();return '<section><h3>Suivi des transferts internes</h3>'+table(['N°','Date','De → Vers','Statut',''],D.map(d=>tr([esc(d.ref),esc(d.date),esc(trajet(d)),esc(statutTr(d)),btn('Imprimer',`imprimer(${d.id})`)])))+'</section>'}
function ecartsTransit(){const R=new Map();db.doc.forEach(y=>{if(y.rec!=null||y.ret!=null){const k=y.rec!=null?y.rec:y.ret,L=R.get(k)||[];L.push(...y.l.filter(x=>x.s>0));R.set(k,L)}});
 return db.doc.filter(d=>d.att&&!enAttente(d)&&concerne(d)).flatMap(d=>d.l.filter(x=>x.s>0).map(x=>{const C=(R.get(d.id)||[]).filter(y=>y.a==x.a),q={};
  ['r','k','m'].forEach(c=>q[c]=r3((x[c]||0)-C.reduce((n,y)=>n+(y[c]||0),0)));return{d,a:x.a,q}}).filter(e=>e.q[un(art(e.a))]>.001))}
function docTransit(o,vers,lignes,extra){const date=auj()>o.date?auj():o.date;if(clos(date))return say(CLOS),false;
 const d={id:db.n++,type:'Transfert',date,ref:o.ref+(extra.rec?'-R':'-RET'),l:lignes.flatMap(x=>[{...x,s:-1,l:TRANSIT},{...x,s:1,l:vers}]),perte:0,ecart:0,...extra};
 db.doc.push(d);if(negatif()||o.l.some(x=>stock(x.a,TRANSIT).some(v=>v<-.001))){db.doc.pop();return say('Quantité en transit insuffisante.'),false}recalcul();save();return true}
function confirmerTr(id){const o=db.doc.find(d=>d.id==id);if(!o||!enAttente(o)||!concerne(o))return render();if(!ouvert('Transfert'))return say('Vous n’avez pas le droit de confirmer un transfert.');
 const E=o.l.filter(x=>x.s>0),L=[],al=[];for(const[i,x]of E.entries()){const u=un(art(x.a)),v=$('rc'+id+'_'+i).value,q=num(v);
  if(v===''||q<0)return say('Saisissez la quantité comptée de chaque article (0 si rien reçu).');
  if(q>x[u]+.001)return say(lib(art(x.a))+' : vous avez compté plus que l’envoi. Recomptez, ou demandez à l’expéditeur un transfert complémentaire.');
  if(q<x[u]-.001)al.push('écart de réception : '+lib(art(x.a))+', '+f(r3(x[u]-q))+' '+UW[u]+' manquant(s)');
  if(q>0){const p=q/x[u];L.push({a:x.a,r:r3((x.r||0)*p),k:r3((x.k||0)*p),m:r3((x.m||0)*p),[u]:q})}}
 if(!L.length)return say('Rien à recevoir : demandez à l’expéditeur de supprimer son bon de transfert.');
 if(docTransit(o,o.att.to,L,{rec:o.id,par:moi?.nom||'',...(al.length?{al}:{})})){render();say('Bon '+o.ref+(al.length?' validé avec écart.':' validé.'))}}
function retourTr(id,a){const e=ecartsTransit().find(e=>e.d.id==id&&e.a==a);if(!e)return;if(docTransit(e.d,e.d.l[0].l,[{a,...e.q}],{ret:id})){render();say('Quantité retournée à l’expéditeur.')}}
/* magasins, achats (fournisseurs, commandes, réceptions) et vues par atelier */
const MAGS=['Magasin accessoires','Magasin fibre','Magasin produit fini'];
const estMag=i=>!+i||/^magasin/i.test(nomL(+i));
const manqueMag=()=>MAGS.filter(n=>!lieux().some(l=>l.nom.toLowerCase()==n.toLowerCase()));
function creerMagasins(){db.at||=[];const M=manqueMag();M.forEach(nom=>db.at.push({id:db.n++,nom}));if(M.length)logAct('Création','Magasins',M.join(', '));save();render();say(M.length+' magasin(s) créé(s).')}
function creerMagasinsAtelier(){db.at||=[];const A=lieux().filter(a=>a.id!==0&&!estMag(a.id));const exist=new Set(lieux().map(l=>l.nom.toLowerCase()));let n=0;A.forEach(a=>{['Magasin MP - '+a.nom,'Magasin PF - '+a.nom].forEach(nom=>{if(!exist.has(nom.toLowerCase())){db.at.push({id:db.n++,nom});exist.add(nom.toLowerCase());n++}})});if(n)logAct('Création','Magasins',n+' magasin(s) PF/MP');save();render();say(n?n+' magasin(s) PF/MP cr\u00e9\u00e9(s).':'Les magasins PF/MP existent d\u00e9j\u00e0 pour chaque atelier.')}
const fourn=id=>(db.fr||[]).find(f=>f.id==id),achat=id=>(db.ach||[]).find(c=>c.id==id);
const FRC=[['fn','Raison sociale','nom'],['ft','Téléphone','tel'],['fa','Adresse','adr'],['fc','RC','rc'],['fi','NIF','nif']];let modF=0;
function addFr(){const o=Object.fromEntries(FRC.map(([i,,k])=>[k,$(i).value.trim()]));db.fr||=[];
 if(!o.nom||db.fr.some(f=>f.id!=modF&&f.nom.toLowerCase()==o.nom.toLowerCase()))return say('Saisissez une raison sociale nouvelle.');
 const f=fourn(modF);if(f){Object.assign(f,o);logAct('Modification','Fournisseur',o.nom);}else{db.fr.push({id:db.n++,...o});logAct('Création','Fournisseur',o.nom);}modF=0;save();render();say('Fournisseur enregistré.')}
function modFr(id){modF=id;const x=fourn(id);FRC.forEach(([i,,k])=>$(i).value=x[k]||'');say('Modifiez la fiche puis enregistrez.')}
function delFr(id){if(db.doc.some(d=>d.fr==id)||(db.ach||[]).some(c=>c.fr==id))return say('Fournisseur utilisé : suppression impossible.');const f=fourn(id);db.fr=db.fr.filter(x=>x.id!=id);logAct('Suppression','Fournisseur',f?.nom||('ID '+id));save();render()}
function frVue(){return '<section><h3>Fiche fournisseur</h3><div class="row">'+FRC.map(([i,l])=>inp(i,l,'text')).join('')+'<button class="p" onclick="addFr()">Enregistrer le fournisseur</button></div></section><section>'
 +table(['Fournisseur','Téléphone','Adresse','RC','NIF','Réceptions','Total acheté DA',''],(db.fr||[]).map(x=>{const D=db.doc.filter(d=>d.type=='Réception'&&d.fr==x.id);return tr([...['nom','tel','adr','rc','nif'].map(k=>esc(x[k]||'')),D.length,da(D.reduce((n,d)=>n+d.l.reduce((m,l)=>m+(l.v||0),0),0)),btn('Modifier',`modFr(${x.id})`)+' '+btn('Supprimer',`delFr(${x.id})`)])}))+'</section>'}
const optFr=()=>'<option value="">(choisir)</option>'+(db.fr||[]).map(f=>`<option value="${f.id}">${esc(f.nom)}</option>`).join('');
const recuAch=(c,a,sauf)=>r3(db.doc.filter(d=>d.type=='Réception'&&d.ach==c.id&&d.id!=sauf).reduce((n,d)=>n+d.l.reduce((m,x)=>m+(x.a==a?x[un(art(a))]||0:0),0),0));
function statutAch(c){if(c.annulee)return 'Annulée';if(c.l.every(x=>recuAch(c,x.a)>=x.q-.001))return 'Reçue';const s=c.l.some(x=>recuAch(c,x.a)>0)?'Partielle':'En attente';return c.delai&&c.delai<auj()?s+' (en retard)':s}
const choixFr=()=>'<label>Fournisseur<select id="fr">'+optFr()+'</select></label><label>Commande d’achat<select id="ach" onchange="choisirAch()"><option value="">Sans commande</option>'+(db.ach||[]).filter(c=>!c.annulee&&(c.l.some(x=>recuAch(c,x.a)<x.q-.001)||db.doc.some(d=>d.id==edit&&d.ach==c.id))).map(c=>`<option value="${c.id}">${esc(c.ref)} · ${esc(fourn(c.fr)?.nom||'')}</option>`).join('')+'</select></label>';
function choisirAch(){const c=achat($('ach').value);if(c)$('fr').value=c.fr}
let achL=[];
function majAch(){const k={};['adate','afr','adelai'].forEach(i=>{if($(i))k[i]=$(i).value});say('');render();for(const i in k)$(i).value=k[i]}
function uniteAch(){const a=art($('aa_')?.value);if(a){$('au_').textContent=UW[un(a)];$('ap').value=a.px||''}}
function ajouterAch(){const a=+$('aa_').value,q=num($('aq').value),pr=num($('ap').value);if(!art(a)||q<=0)return say('Choisissez un article et une quantité positive.');
 const x=achL.find(x=>x.a==a);if(x){x.q=r3(x.q+q);x.p=pr}else achL.push({a,q,p:pr});majAch()}
function retirerAch(i){achL.splice(i,1);majAch()}
function enregistrerAch(){const fr=+$('afr').value;if(!fr)return say('Choisissez le fournisseur (créez sa fiche dans Fournisseurs).');if(!achL.length)return say('Ajoutez au moins un article.');
 db.ach||=[];const n=db.ach.reduce((m,c)=>Math.max(m,parseInt(c.ref.slice(3))||0),0)+1;db.ach.push({id:db.n++,ref:'BA-'+String(n).padStart(3,'0'),date:$('adate').value||auj(),fr,delai:$('adelai').value,l:achL});achL=[];save();render();say('Commande d’achat enregistrée.')}
function annulerAch(id){const c=achat(id);c.annulee=!c.annulee;save();render()}
function supprimerAch(id,b){if(db.doc.some(d=>d.ach==id))return say('Des réceptions sont liées : annulez la commande au lieu de la supprimer.');if(!b.dataset.c){b.dataset.c=1;b.textContent='Confirmer';return}db.ach=db.ach.filter(c=>c.id!=id);save();render()}
function receptionner(id){const c=achat(id);go('Réception');if(!$('ach'))return;$('ach').value=id;$('fr').value=c.fr;const x=c.l.find(x=>recuAch(c,x.a)<x.q-.001);if(x){$('a').value=x.a;unites();$('a').dispatchEvent(new Event('change'));if($('p'))$('p').value=x.p||''}say('Réception liée à '+c.ref+' : saisissez la quantité réellement reçue.')}
function imprimerAch(id){const c=achat(id),x=fourn(c.fr)||{},P=voirPrix();$('print').innerHTML=`<div style="display:flex;justify-content:space-between;border-bottom:3px solid #0b4d27">${logo()}<h2>${esc(db.soc||'')}</h2><div style="text-align:right"><h2>Bon de commande fournisseur</h2><p>N° ${esc(c.ref)} · Date : ${esc(c.date)}</p></div></div><p><b>Fournisseur : ${esc(x.nom||'')}</b>${x.tel?'<br>Téléphone : '+esc(x.tel):''}${c.delai?'<br>Livraison souhaitée : '+esc(c.delai):''}</p>`
 +table(['Article','Quantité',...(P?['Prix unitaire DA','Montant DA']:[])],[...c.l.map(l=>tr([esc(lib(art(l.a))),f(l.q)+' '+UW[un(art(l.a))],...(P?[da(l.p||0),da(l.q*(l.p||0))]:[])])),...(P?[tr(['<b>TOTAL</b>','','',da(c.l.reduce((n,l)=>n+l.q*(l.p||0),0))])]:[])])+'<p style="display:flex;justify-content:space-between;margin-top:50px"><span>Service achats</span><span>Direction</span></p>';window.print()}
function achatsVue(){const L=[...(db.ach||[])].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
 return `<section><h3>Nouvelle commande d’achat</h3><div class="row">${inp('adate','Date','date',auj())}<label>Fournisseur<select id="afr">${optFr()}</select></label>${inp('adelai','Livraison souhaitée','date')}</div><div class="row"><label>Article<select id="aa_" onchange="uniteAch()">${db.art.filter(a=>a.t=='mp').concat(db.art.filter(a=>a.t!='mp')).map(a=>`<option value="${a.id}">${esc(lib(a))}</option>`).join('')}</select></label><label><span>Quantité (<span id="au_">kg</span>)</span><input id="aq" type="number" step="any" min="0"></label>${inp('ap','Prix unitaire DA')}<button onclick="ajouterAch()">Ajouter la ligne</button></div>`
 +table(['Article','Quantité','Prix unitaire DA',''],achL.map((x,i)=>tr([esc(lib(art(x.a))),f(x.q)+' '+UW[un(art(x.a))],da(x.p),btn('Retirer',`retirerAch(${i})`)])))+'<div class="row"><button class="p" onclick="enregistrerAch()">Enregistrer la commande</button></div></section><section><h3>Suivi des achats</h3>'
 +table(['N°','Date','Fournisseur','Commandé / reçu / reste','Statut',''],L.map(c=>tr([esc(c.ref),esc(c.date),esc(fourn(c.fr)?.nom||''),c.l.map(x=>{const u=' '+UW[un(art(x.a))],v=recuAch(c,x.a);return esc(lib(art(x.a)))+' : '+f(x.q)+' / '+f(v)+' / '+f(Math.max(0,r3(x.q-v)))+u}).join('<br>'),statutAch(c),
  (c.annulee||statutAch(c)=='Reçue'?'':btn('Réceptionner',`receptionner(${c.id})`)+' ')+btn('Imprimer',`imprimerAch(${c.id})`)+' '+btn(c.annulee?'Réactiver':'Annuler',`annulerAch(${c.id})`)+' '+btn('Supprimer',`supprimerAch(${c.id},this)`)])))+'</section>'}
/* tableau de bord : global ou par atelier / magasin */
let tbAt='';
const secDeLieu=id=>Object.keys(SEC)[EMPL.findIndex(n=>n.toLowerCase()==nomL(id).toLowerCase())];
function resumeLieu(id){const m=auj().slice(0,7),mois=db.doc.filter(d=>d.date.startsWith(m)),som=(D,f2)=>D.reduce((n,d)=>n+d.l.reduce((u,x)=>u+((x.l||0)==id&&f2(x)?x.v||0:0),0),0),k=secDeLieu(id);
 return {k,stock:db.art.reduce((n,a)=>n+stock(a.id,id)[{r:0,k:1,m:2}[un(a)]]*cu(a.id),0),achats:som(mois.filter(d=>d.type=='Réception'),x=>true),entre:som(mois.filter(d=>d.type=='Transfert'&&(d.rec||!d.att&&!d.ret)),x=>x.s>0),sorti:som(mois.filter(d=>d.type=='Transfert'&&!d.rec&&!d.ret),x=>x.s<0),
  ventes:mois.filter(d=>d.type=='Sortie').flatMap(d=>d.l).filter(x=>(x.l||0)==id&&x.pv).reduce((n,x)=>n+vente(x),0),ecart:mois.filter(d=>d.type=='Inventaire').flatMap(d=>d.l).filter(x=>(x.l||0)==id).reduce((n,x)=>n+x.s*(x.v||0),0),
  attente:db.doc.filter(d=>enAttente(d)&&d.att.to==id).length,q:k?qtesProd(mois.filter(d=>d.type=='Production'&&secDe(d)==k)):null}}
function tbLieux(){const P=voirPrix();return '<section><h3>Vue par atelier et magasin (mois en cours)</h3>'+table(['Emplacement','Consommé','Produit','Déchet recyclable','Non recyclable','Transferts à valider',...(P?['Stock DA','Reçu par transfert DA','Envoyé DA','Écart inventaire DA']:[])],
 lieux().map(l=>{const r=resumeLieu(l.id);return tr([`<button onclick="tbAt='${l.id}';render()">${esc(l.nom)}</button>`,r.q?qTxt(r.q.mp):'-',r.q?qTxt(r.q.pf):'-',r.q?qTxt(r.q.dr):'-',r.q?qTxt(r.q.nr):'-',r.attente||'-',...(P?[da(r.stock),da(r.entre),da(r.sorti),da(r.ecart)]:[])])}))+'</section>'}
function tbUn(id){const r=resumeLieu(id),P=voirPrix(),card=(l,v)=>`<div>${l}<b>${v}</b></div>`;
 return '<h2>'+esc(nomL(id))+' : mois en cours</h2><div class="kpi">'+(r.q?card('Matière consommée',qTxt(r.q.mp))+card('Produit',qTxt(r.q.pf))+card('Déchets recyclables',qTxt(r.q.dr)+'<br><small>'+qPc(r.q.dr,r.q.mp)+'</small>')+card('Non recyclables',qTxt(r.q.nr)+'<br><small>'+qPc(r.q.nr,r.q.mp)+'</small>'):'')
  +(P?card('Valeur du stock',da(r.stock)+' DA')+card('Reçu par transfert',da(r.entre)+' DA')+card('Envoyé par transfert',da(r.sorti)+' DA')+card('Écart d’inventaire',da(r.ecart)+' DA')+(estMag(id)?card('Achats réceptionnés',da(r.achats)+' DA'):'')+(voirMarge()&&r.ventes?card('Ventes',da(r.ventes)+' DA'):''):'')+card('Transferts à valider',r.attente)
  +card('Écarts de transfert',ecartsTransit().filter(e=>e.d.att.to==id||e.d.l[0].l==id).length)
  +card('Stock sous minimum',db.art.filter(a=>a.min&&stock(a.id,id)[IQ[un(a)]]+.0005<a.min).length)+'</div><section><h3>Stock présent</h3>'
  +table(['Article','Quantité',...(P?['Valeur DA']:[])],db.art.map(a=>[a,stock(a.id,id)[{r:0,k:1,m:2}[un(a)]]]).filter(x=>Math.abs(x[1])>.0005).map(([a,q])=>tr([esc(lib(a)),f(q)+' '+UW[un(a)],...(P?[da(q*cu(a.id))]:[])])))+'</section>'+controleLieu(id)}
function tableau(){const sel='<section><div class="row"><label>Afficher<select onchange="tbAt=this.value;render()"><option value="">Global (toute l’entreprise)</option>'+lieux().map(l=>`<option value="${l.id}" ${String(l.id)===tbAt?'selected':''}>${esc(l.nom)}</option>`).join('')+'</select></label></div></section>';
 return sel+(tbAt!==''&&lieux().some(l=>String(l.id)===tbAt)?tbUn(+tbAt):signalement()+direction()+tbLieux()+bord()+tableauKpi()+ecartsIntExt()+controleJour()+graphe())}
function imprimerComptage(){$('print').innerHTML=`<h2>${esc(db.soc||'')}</h2><h3>Feuille de comptage physique : ${esc(nomL(invL))} · ${auj()}</h3>`+table(['Article','Unité','Quantité comptée','Observation'],db.art.filter(a=>stock(a.id,invL).some(v=>Math.abs(v)>.0005)).map(a=>tr([esc(lib(a)),UW[un(a)],'',''])))+'<p style="display:flex;justify-content:space-between;margin-top:40px"><span>Compté par</span><span>Gestionnaire de stock</span><span>Contrôle de gestion</span></p>';window.print()}
const LIB={Transfert:'Transfert interne',Commandes:'Commandes clients','Réception':'Réception achats',Sortie:'Sortie / vente','Achats':'Commandes d’achat',Ateliers:'Ateliers et magasins'};
const EMPL=['Atelier ouate','Atelier ouatinage','Atelier fibre cardée','Atelier blocs mousse','Atelier découpe roulé','Atelier découpe clients','Atelier roulé','Atelier découpe bande','Atelier couture'];
const manqueAt=()=>EMPL.filter(n=>!lieux().some(l=>l.nom.toLowerCase()==n.toLowerCase()));
function creerAteliers(){db.at||=[];const M=manqueAt();M.forEach(nom=>db.at.push({id:db.n++,nom}));if(M.length)logAct('Création','Ateliers',M.join(', '));save();render();say(M.length+' emplacement(s) créé(s).')}
function addAt(){const nom=$('an').value.trim();if(!nom||lieux().some(a=>a.id!=modAt&&a.nom.toLowerCase()==nom.toLowerCase()))return say('Saisissez un nom d’atelier nouveau.');if(modAt){db.at.find(a=>a.id==modAt).nom=nom;logAct('Modification','Atelier',nom);}else{(db.at||=[]).push({id:db.n++,nom});logAct('Création','Atelier',nom);}save();go('Ateliers')}
function delAt(id,b){if(db.doc.some(d=>d.att?.to==id||d.l.some(x=>x.l==id)))return say('Atelier utilisé dans des bons : suppression impossible.');if(!b.dataset.c){b.dataset.c=1;b.textContent='Confirmer';return}const a=db.at.find(x=>x.id==id);db.at=db.at.filter(x=>x.id!=id);logAct('Suppression','Atelier',a?.nom||('ID '+id));save();render();say('Atelier supprimé.',true)}
/* index de calcul : sommes des bons dans l'ordre chronologique, identiques aux parcours directs */
let docVer=0,aggC=null,aggK='',parArtC=null,parArtK='',recSet=null,recSetK='';
const docSig=()=>db.doc.length+'|'+db.doc[0]?.id+'|'+db.doc[db.doc.length-1]?.id+'|'+docVer;
function aggStock(j){const k=(j||'')+'|'+docSig();if(aggC&&aggK===k)return aggC;
 const g=new Map(),gl=new Map();
 for(const d of db.doc){if(j&&d.date>j)continue;
  for(const x of d.l){let c=g.get(x.a);if(!c)g.set(x.a,c=[0,0,0,0]);
   const lk=x.a+'|'+(x.l||0);let cl=gl.get(lk);if(!cl)gl.set(lk,cl=[0,0,0,0]);
   c[0]+=x.s*x.r;c[1]+=x.s*x.k;c[2]+=x.s*x.m;c[3]+=x.s*(x.v||0);
   cl[0]+=x.s*x.r;cl[1]+=x.s*x.k;cl[2]+=x.s*x.m}}
 aggK=k;return aggC={g,gl}}
function parArt(){const k=docSig();if(parArtC&&parArtK===k)return parArtC;
 const m=new Map();db.doc.forEach(d=>d.l.forEach(x=>{let L=m.get(x.a);if(!L)m.set(x.a,L=[]);L.push([d,x])}));
 parArtK=k;return parArtC=m}
const recs=()=>{const k=docSig();if(recSet&&recSetK===k)return recSet;recSetK=k;return recSet=new Set(db.doc.map(d=>d.rec).filter(x=>x!=null))};
const art=id=>db.art.find(a=>a.id==id);
const pur=a=>!!a&&a.u=='m'&&!a.pk; /* mètre linéaire pur */
function stock(id,l){if(acc&&l===undefined)return acc[id]?.slice(0,3)||[0,0,0];const A=aggStock();
 const c=l===undefined?A.g.get(id):A.gl.get(id+'|'+l);return c?[c[0],c[1],c[2]]:[0,0,0]}
const table=(h,rows)=>'<table><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+(rows.join('')||'<tr><td colspan="9">Rien à afficher pour le moment.</td></tr>')+'</table>';
const tr=c=>'<tr>'+c.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
const inp=(id,l,t='number',v='')=>`<label>${l}<input id="${id}" type="${t}" value="${v}" step="any" min="0"></label>`;
const U={k:'kg',r:'unité',m:'mètre'},un=a=>a.u||'k',da=v=>!voirPrix()?'•••':v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
const sval=id=>acc?acc[id]?.[3]||0:aggStock().g.get(id)?.[3]||0;
function cu(id){const a=art(id),q=stock(id)[{r:0,k:1,m:2}[un(a)]];return q>.0005?sval(id)/q:a.px||0}
function valoriser(L,t,det=[]){L.forEach(x=>{const a=art(x.a); if(!a){x.v=0;return;} if(t=='Réception'){ if(x.p!=null){const pu=x.pu||un(a); x.v=(x[pu]||0)*x.p;} else {x.v=(x[un(a)]||0)*(a.px||0);} } else {x.v=(x[un(a)]||0)*cu(x.a);} });
 if(t=='Production'){const M=L.filter(x=>x.s<0),mk=M.reduce((n,x)=>n+x.k,0),moy=mk?M.reduce((n,x)=>n+x.v,0)/mk:0,pk=id=>{const m=M.find(x=>x.a==id);return m&&m.k?m.v/m.k:moy},vo=x=>{const u=un(art(x.o)),m=M.find(y=>y.a==x.o);return m&&m[u]?x[u]*m.v/m[u]:x.k*moy};
  L.filter(x=>art(x.a).t=='dr').forEach(x=>{const D=det.filter(y=>y.dr==x.a);x.v=x.o!=null?vo(x):D.reduce((n,y)=>n+y.dk*pk(y.mp),0)+(x.k-D.reduce((n,y)=>n+y.dk,0))*moy});
  const net=L.reduce((n,x)=>n+(x.s<0?x.v:art(x.a).t=='dr'?-x.v:0),0),pf=L.filter(x=>role(x)=='pf'),c=pf.every(x=>x.k>0)?'k':pf.every(x=>x.m>0)?'m':'r',tot=pf.reduce((n,x)=>n+x[c],0);pf.forEach(x=>x.v=tot?net*x[c]/tot:0)}}
/* ateliers de production ; le produit d'un atelier peut être consommé par un autre */
const SEC={o:'Production ouate',w:'Production ouatinage',f:'Fibre cardée',b:'Production mousse atelier blocs',d1:'Production mousse découpe roulé',d2:'Production mousse découpe clients',r:'Production atelier roulé',cb:'Production découpe bande',ct:'Production couture'},MX=['w','b','d1','d2','r'],secDe=o=>o.sec||'o';let sec='o';
const cand=t=>db.art.filter(a=>t=='mp'?a.t=='mp'||(a.t=='pf'&&secDe(a)!=sec):t=='pf'?a.t=='pf'&&secDe(a)==sec:a.t=='dr');
const role=x=>x.s<0?'mp':art(x.a).t=='dr'?'dr':'pf';
/* en production, chaque atelier travaille par défaut sur son propre emplacement */
function defP(){if(mesL()){const n=cle(EMPL[Object.keys(SEC).indexOf(sec)]);return mesL().find(l=>cle(nomL(l))==n)??monAt()}const n=EMPL[Object.keys(SEC).indexOf(sec)].toLowerCase();return (db.at||[]).find(a=>a.nom.toLowerCase()==n)?.id??defL()}
function pDef(){const pf=cand('pf')[0],mp=cand('mp')[0],dr=cand('dr')[0];return [pf&&{l:defP(),uid:1,t:'pf',a:pf.id,k:''},mp&&{l:defP(),uid:2,t:'mp',a:mp.id,k:''},dr&&{l:defP(),uid:3,t:'dr',a:dr.id,k:''}].filter(Boolean);}
function pNew(t,a){return {uid:Date.now()+Math.random(),t,a,k:''}}
function pNrTotal(){return pNR.reduce((s,x)=>s+num(x.k),0)}
function setPx(id,v){art(id).px=num(v);save()}
function qtesProd(D){const q={mp:{},pf:{},dr:{},nr:{}},add=(o,u,v)=>{if(v)o[u]=(o[u]||0)+v};
 D.forEach(d=>{if(d.type!='Production')return;d.l.forEach(x=>{const u=un(art(x.a));add(q[role(x)],u,x[u]||0)});
  if(isMx(d))(d.nrm||[]).forEach(n=>add(q.nr,un(art(n.a)),n.q));else add(q.nr,'k',d.perte||0)});return q}
const qTxt=o=>Object.entries(o).map(([u,v])=>f(r3(v))+' '+UW[u]).join(' + ')||'0';
const qPc=(o,mp)=>Object.entries(o).filter(([u])=>mp[u]).map(([u,v])=>f(Math.round(v/mp[u]*1000)/10)+' % ('+UW[u]+')').join(' · ')||'-';
function bord(){
 const mois=new Date().toLocaleDateString('en-CA').slice(0,7),D=db.doc.filter(d=>d.type=='Production'&&d.date.startsWith(mois)),q=qtesProd(D);
 const val=D.reduce((n,d)=>n+d.l.reduce((u,x)=>u+(role(x)=='pf'?x.v||0:0),0),0);
 const vt=t=>db.art.filter(a=>!t||a.t==t).reduce((n,a)=>n+sval(a.id),0),card=(l,v)=>`<div>${l}<b>${v}</b></div>`;
 const top=db.art.map(a=>[a.nom,sval(a.id),stock(a.id)]).sort((a,b)=>b[1]-a[1]).slice(0,8),max=Math.max(1,...top.map(x=>x[1]));
 return '<h2>Stock actuel</h2><div class="kpi">'+card('Valeur totale',da(vt())+' DA')+Object.entries(T).map(([k,n])=>card(n,da(vt(k))+' DA')).join('')+'</div><h2>Production du mois</h2><div class="kpi">'+card('Matière consommée',qTxt(q.mp))+card('Produit fini',qTxt(q.pf))+card('Valeur produite',da(val)+' DA')+card('Produit / consommé',qPc(q.pf,q.mp))+card('Déchets recyclables',qTxt(q.dr)+'<br><small>'+qPc(q.dr,q.mp)+'</small>')+card('Non recyclables',qTxt(q.nr)+'<br><small>'+qPc(q.nr,q.mp)+'</small>')+'</div><section><h2>Valeur par article</h2>'+(top.map(([n,v,st])=>`<div>${esc(n)} : ${f(st[0])} u, ${f(st[1])} kg, ${f(st[2])} ml, ${da(v)} DA</div><div class="bar" style="width:${Math.max(0,v/max*100)}%"></div>`).join('')||'Ajoutez vos articles puis une réception.')+'</section>'}
function go(t){const k=Object.keys(SEC).find(k=>SEC[k]==t);if(k){sec=k;t='Production'}if(NET&&moi&&!ouvert(t))t=ouvert(tab)?tab:Object.keys(ACC).find(ouvert)||'Aucun accès';edit=modA=modAt=modC=0;if(!autorise(t))t=RT;tab=t;lines=[];pLines=t=='Production'?pDef():[];pNR=t=='Production'?[{uid:'nr1',k:''}]:[];say('');render();if(t=='Production')pCalc()}
const ACC={Factures:'sortie',Formules:'articles','Réemploi':'production',Inventaire:'inventaire',Clients:'articles',Articles:'articles',Ateliers:'articles',Transfert:'transfert','Réception':'reception',Production:'production',Sortie:'sortie'},RIGHTS={articles:'Articles',reception:'Réception',production:'Production',sortie:'Sortie',transfert:'Transfert',inventaire:'Inventaire',annuler:'Supprimer un bon',modifier:'Modifier un bon'};
const VUES={v_bord:'Tableau de bord',v_stock:'Stock',v_journal:'Journal',v_histo:'Historique',v_etats:'États',v_fic:'Fichiers'};
for(const [k,t] of Object.entries(VUES)){ACC[t]=k;RIGHTS[k]='Voir : '+t}ACC['Contrôle']='v_stock';ACC.Commandes='sortie';ACC.Fournisseurs='reception';ACC.Achats='reception';ACC['Réception transfert interne']='transfert';
const peut=d=>!NET||moi.admin||moi.droits.includes(d),ouvert=t=>!ACC[t]||peut(ACC[t]);
RIGHTS.v_prix='Voir : Prix et valeurs';RIGHTS.v_marge='Voir : Ventes et marges';const voirMarge=()=>!NET||!moi||peut('v_marge');ACC['Rapport mensuel']='v_etats';ACC['À vérifier']='v_histo';
function voirPrix(){return !NET||!moi||peut('v_prix')}
const sansPrix=R=>{if(voirPrix())return R;const g=R[0].map(h=>!/DA|Prix|Valeur|Coût|Marge|Vente/.test(h));return R.map(l=>l.filter((_,i)=>g[i]))};
const api=async(u,o)=>{const r=await fetch(u,{method:o?'POST':'GET',headers:{'Content-Type':'application/json','X-Token':token},body:o&&JSON.stringify(o)});if(!r.ok)throw r.status;return r.json()};
async function connecter(){try{const j=await api('login',{nom:$('login').value,mdp:$('mdp').value});token=j.token;moi=j;sauverSession();ver=0;say('');await sync(true);go('Tableau de bord')}catch(e){say(e==429?'Trop d’essais : réessayez dans 15 minutes.':'Nom ou mot de passe incorrect.')}}
async function voirComptes(){try{comptes=await api('users');go('Utilisateurs')}catch(e){say('Accès refusé.')}}
async function compte(o){try{comptes=await api('users',o);say('');render()}catch(e){say('Refusé : mot de passe de 8 caractères minimum ; vous ne pouvez pas retirer votre propre accès.')}}
function ajouterCompte(){const n=$('un').value,adm=$('ua').checked,l=lieux().filter(a=>$('al_'+a.id).checked).map(a=>+a.id),e=ecrans().filter((t,i)=>$('ae_'+i).checked);
 if(!adm&&e.length&&!l.length)return say('Cochez au moins un atelier ou magasin.');
 const d=new Set(Object.keys(RIGHTS).filter(k=>$('d_'+k).checked));e.forEach(t=>{const k=ACC[Object.values(SEC).includes(t)?'Production':t];if(k)d.add(k)});
 if(!adm&&(l.length||e.length)){(db.acc||={})[cle(n)]={l,e};}else delete db.acc?.[cle(n)];save();
 compte({nom:n,mdp:$('um').value,admin:adm,droits:[...d]})}
const auj=()=>new Date().toLocaleDateString('en-CA'),IQ={r:0,k:1,m:2},r2=v=>Math.round(v*100)/100;
const ETATS={mp:'État du stock matière première',pf:'État du stock produit fini',dr:'État du stock recyclé',jour:'Produit fini par jour et coût',ecart:'Écarts de production',at:'Sorties vers ateliers (transferts)',cl:'Sorties clients',jE:'Journal des bons d’entrée',jS:'Journal des bons de sortie',jT:'Journal des bons de transfert',jP:'Journal des bons de production',fiche:'Fiche de stock (mouvements par article)',lieu:'Stock par emplacement',conso:'Consommation matière première',parcl:'Récapitulatif par client',marge:'Marge bénéficiaire par vente',margeA:'Marge bénéficiaire par article',theo:'Consommation théorique (formule) / réelle',revient:'Coût de revient par produit fini',dechets:'Déchets par atelier et par matière',rotation:'Rotation et stock dormant',flux:'Synthèse financière mensuelle',semi:'Semi-finis : produit, consommé, vendu, stock',achats:'Achats par fournisseur et article',ecarts:'Écarts : inventaires et transferts'};
let eq={et:'mp',du:auj().slice(0,8)+'01',au:auj()};
function mvtStock(id,l){let qe=0,ve=0,qs=0,vs=0;const u=un(art(id)),idx=IQ[u];
 (parArt().get(id)||[]).forEach(([d,x])=>{if(l!==undefined&&(x.l||0)!=l) return; const q=[x.r,x.k,x.m][idx]; if(x.s>0){qe+=q;ve+=(x.v||0)} else {qs+=q;vs+=(x.v||0)}});
 const qf=qe-qs,vf=ve-vs,etat=(qe>.0005||qs>.0005)?(qe>.0005&&qs>.0005?'Mouvement':(qe>.0005?'Entrée':'Sortie')):'Sans mouvement';
 return {etat,qe,ve,qs,vs,qf,vf,u}}
function stockVue(){const l=vu===''?undefined:+vu;let tot=0;
 const blocs=Object.entries(T).map(([t,n])=>{let st=0;const rows=db.art.filter(a=>a.t==t&&(l===undefined||stock(a.id,l).some(v=>Math.abs(v)>.0005))).map(a=>{const q=stock(a.id,l),v=l===undefined?sval(a.id):q[IQ[un(a)]]*cu(a.id);st+=v;const pu=i=>q[i]>.0005?da(v/q[i]):'-';const m=mvtStock(a.id,l);
   return tr([esc(lib(a)),f(q[0]),f(q[1]),f(q[2]),pu(0),pu(1),pu(2),da(v),m.etat,da(m.ve),da(m.vs),f(m.qs),f(m.qf),da(m.vf),peut('articles')?btn('Modifier',`modArt(${a.id})`)+' '+btn('Supprimer',`delArt(${a.id},this)`):''])});tot+=st;
  return '<section><h3>'+n+' : '+da(st)+' DA</h3>'+table(['Article','Unités','Kg','Mètres lin.','PU / unité','PU / kg','PU / m','Valeur totale','État Mouvement','Valeur Entrée','Valeur Sortie','Quantité Sortie','Quantité Finale','Valeur Finale',''],rows)+'</section>'});
 return blocs.join('')+'<section><h2>Valeur totale du stock : '+da(tot)+' DA</h2></section>'}
/* analyses de direction : lecture seule des bons */
function synthese(m){const o={achats:0,prod:0,ca:0,co:0,nr:0,stock:0};
 db.doc.forEach(d=>{const mm=d.date.slice(0,7);if(mm>m)return;d.l.forEach(x=>{o.stock+=x.s*(x.v||0);if(mm<m)return;
   if(d.type=='Réception')o.achats+=x.v||0;if(d.type=='Production'&&role(x)=='pf')o.prod+=x.v||0;if(d.type=='Sortie'&&x.pv){o.ca+=vente(x);o.co+=x.v||0}});
  if(mm==m&&d.type=='Production')o.nr+=(bonsP(d).find(b=>b.t=='nr')?.L||[]).reduce((n,x)=>n+x.v,0)});
 o.marge=o.ca-o.co;return o}
function direction(){if(!voirPrix()||!voirMarge())return '';
 const m=auj().slice(0,7),[y,mo]=m.split('-').map(Number),p=mo>1?y+'-'+String(mo-1).padStart(2,'0'):(y-1)+'-12',A=synthese(m),B=synthese(p),taux=o=>o.ca?o.marge/o.ca*100:0;
 const R=[['Ventes (DA)','ca'],['Coût des ventes (DA)','co'],['Marge (DA)','marge'],['Achats / réceptions (DA)','achats'],['Valeur produite (DA)','prod'],['Déchets non recyclables (DA)','nr'],['Valeur du stock (DA)','stock']]
  .map(([n,k])=>tr([n,da(A[k]),da(B[k]),Math.abs(B[k])>.005?(A[k]>=B[k]?'+':'')+f(Math.round((A[k]-B[k])/Math.abs(B[k])*1000)/10)+' %':'-']));
 R.splice(3,0,tr(['Taux de marge',f(Math.round(taux(A)*10)/10)+' %',f(Math.round(taux(B)*10)/10)+' %',f(Math.round((taux(A)-taux(B))*10)/10)+' pt']));
 return '<section><h3>Vue direction : mois en cours et mois précédent</h3>'+table(['Indicateur','Mois en cours','Mois précédent','Évolution'],R)+'</section>'}
function analyse(et,du,au,docs,dans){const P=docs.filter(d=>dans(d)&&d.type=='Production'),q=(x,u)=>x[u]||0,div=(a,b)=>b?r2(a/b):'-';
 if(et=='theo'){const FORM=new Map();(db.f||[]).forEach(r=>{const L=FORM.get(r.pf)||[];L.push(r);FORM.set(r.pf,L)});
  const B=P.filter(d=>d.l.filter(x=>art(x.a).t=='pf').every(x=>FORM.has(x.a))),re={},th={};
  B.forEach(d=>d.l.forEach(x=>{const qx=q(x,un(art(x.a)));re[x.a]=(re[x.a]||0)+qx;(FORM.get(x.a)||[]).forEach(r=>{th[r.a]=(th[r.a]||0)+qx*r.q/100})}));
  return[['Matière','Unité','Théorique','Réel','Écart','Écart %','Écart DA'],...db.art.filter(a=>a.t=='mp').map(a=>{const T=th[a.id]||0,R=re[a.id]||0;return[a.nom,UW[un(a)],r2(T),r2(R),r2(R-T),T?r2((R-T)/T*100):'-',r2((R-T)*cu(a.id))]}).filter(l=>l[2]||l[3])]}
 if(et=='achats'){const G={};docs.filter(d=>dans(d)&&d.type=='Réception').forEach(d=>d.l.forEach(x=>{const o=G[(d.fr||0)+'|'+x.a]||={fr:d.fr,a:x.a,n:0,q:0,v:0,p:0};const q_=x[un(art(x.a))]||0;o.n++;o.q+=q_;o.v+=x.v||0;if(q_)o.p=(x.v||0)/q_}));
  const R=Object.values(G).map(o=>[fourn(o.fr)?.nom||'(sans fournisseur)',lib(art(o.a)),UW[un(art(o.a))],o.n,r2(o.q),r2(o.v),div(o.v,o.q),r2(o.p)]).sort((a,b)=>a[0].localeCompare(b[0]));
  return[['Fournisseur','Article','Unité','Réceptions','Quantité','Valeur DA','Prix moyen DA','Dernier prix DA'],...R,['TOTAL','','','','',r2(R.reduce((n,x)=>n+x[5],0)),'','']]}
 if(et=='ecarts'){const R=docs.filter(d=>dans(d)&&d.type=='Inventaire').flatMap(d=>d.l.map(x=>[d.date,d.ref,nomL(x.l),lib(art(x.a)),UW[un(art(x.a))],'Inventaire',r2(x.s*q(x,un(art(x.a)))),r2(x.s*(x.v||0))]));
  ecartsTransit().filter(e=>dans(e.d)).forEach(e=>{const u=un(art(e.a));R.push([e.d.date,e.d.ref,nomL(e.d.l[0].l)+' → '+nomL(e.d.att.to),lib(art(e.a)),UW[u],'Transfert non reçu',r2(-e.q[u]),r2(-e.q[u]*cu(e.a))])});
  return[['Date','Bon','Emplacement','Article','Unité','Origine de l’écart','Écart','Valeur DA'],...R,['TOTAL','','','','','','',r2(R.reduce((n,x)=>n+x[7],0))]]}
 if(et=='semi'){const R=db.art.filter(a=>a.t=='pf'&&(a.sf||(parArt().get(a.id)||[]).some(([d,x])=>d.type=='Production'&&x.s<0))).map(a=>{const u=un(a),som=(D,f2)=>D.reduce((n,d)=>n+d.l.reduce((m,x)=>m+(x.a==a.id&&f2(x)?q(x,u):0),0),0),
    conso=Object.entries(SEC).map(([k,n])=>[n,som(P.filter(d=>secDe(d)==k),x=>x.s<0)]).filter(c=>c[1]);
   return[a.nom,UW[u],SEC[secDe(a)],r2(som(P,x=>x.s>0)),r2(conso.reduce((n,c)=>n+c[1],0)),conso.map(([n,v])=>n+' : '+f(v)).join(' · ')||'-',r2(som(docs.filter(d=>dans(d)&&d.type=='Sortie'),x=>true)),r2(docs.filter(d=>d.date<=au).reduce((n,d)=>n+d.l.reduce((m,x)=>m+(x.a==a.id?x.s*q(x,u):0),0),0))]});
  return[['Article','Unité','Atelier producteur','Produit','Consommé par les ateliers','Détail par atelier','Vendu aux clients','Stock'],...R]}
 if(et=='flux'){const M=[];for(let m=du.slice(0,7);m<=au.slice(0,7)&&M.length<60;){M.push(m);const[y,n]=m.split('-').map(Number);m=n<12?y+'-'+String(n+1).padStart(2,'0'):(y+1)+'-01'}
  const V=voirMarge();return[['Mois','Achats DA','Valeur produite DA',...(V?['Ventes DA','Coût des ventes DA','Marge DA','Marge / ventes %']:[]),'Déchets non recyclables DA','Valeur stock fin de mois DA'],
   ...M.map(m=>{const o=synthese(m);return[m,r2(o.achats),r2(o.prod),...(V?[r2(o.ca),r2(o.co),r2(o.marge),o.ca?r2(o.marge/o.ca*100):'-']:[]),r2(o.nr),r2(o.stock)]})]}
 if(et=='revient'){const V=voirMarge(),S=docs.filter(d=>dans(d)&&d.type=='Sortie').flatMap(d=>d.l);
  return[['Produit','Unité','Quantité produite','Coût total DA','Coût unitaire DA',...(V?['Quantité vendue','Prix de vente moyen DA','Coût unitaire vendu DA','Marge unitaire DA','Marge %']:[])],
   ...db.art.filter(a=>a.t=='pf').map(a=>{const u=un(a),L=P.flatMap(d=>d.l.filter(x=>x.a==a.id&&x.s>0)),Q=L.reduce((n,x)=>n+q(x,u),0),C=L.reduce((n,x)=>n+(x.v||0),0),
     T2=S.filter(x=>x.a==a.id&&x.pv>0),qv=T2.reduce((n,x)=>n+q(x,u),0),ca=T2.reduce((n,x)=>n+vente(x),0),co=T2.reduce((n,x)=>n+(x.v||0),0);
    return Q||qv?[a.nom,UW[u],r2(Q),r2(C),div(C,Q),...(V?[r2(qv),div(ca,qv),div(co,qv),div(ca-co,qv),ca?r2((ca-co)/ca*100):'-']:[])]:null}).filter(Boolean)]}
 if(et=='dechets'){const G={},g=(d,a)=>G[secDe(d)+'|'+a]||={at:SEC[secDe(d)],a,c:0,cv:0,r:0,rv:0,n:0,nv:0};
  P.forEach(d=>{const M=d.l.filter(x=>x.s<0);M.forEach(x=>{const o=g(d,x.a);o.c+=q(x,un(art(x.a)));o.cv+=x.v||0});
   d.l.filter(x=>role(x)=='dr').forEach(x=>{const id=x.o??M[0]?.a;if(!art(id))return;const o=g(d,id);o.r+=q(x,un(art(id)));o.rv+=x.v||0});
   if(isMx(d))(d.nrm||[]).forEach(n=>{const C=M.filter(x=>x.a==n.a),u=un(art(n.a)),c=C.reduce((t,x)=>t+q(x,u),0),o=g(d,n.a);o.n+=n.q;o.nv+=c?n.q*C.reduce((t,x)=>t+(x.v||0),0)/c:0});
   else{const mk=M.reduce((t,x)=>t+x.k,0),mv=M.reduce((t,x)=>t+(x.v||0),0);if(mk&&d.perte)M.forEach(x=>{const o=g(d,x.a),part=x.k/mk;o.n+=d.perte*part;o.nv+=d.perte*part*mv/mk})}});
  const R=Object.values(G).map(o=>[o.at,lib(art(o.a)),UW[un(art(o.a))],r2(o.c),r2(o.r),r2(o.n),o.c?r2((o.r+o.n)/o.c*100):'-',r2(o.cv),r2(o.rv),r2(o.nv)]),t=i=>r2(R.reduce((n,x)=>n+x[i],0));
  return[['Atelier','Matière','Unité','Consommé','Recyclable','Non recyclable','Déchet %','Valeur consommée DA','Valeur recyclable DA','Valeur non recyclable DA'],...R,['TOTAL','','','','','','',t(7),t(8),t(9)]]}
 const jours=Math.max(1,Math.round((new Date(au)-new Date(du))/864e5)+1);
 return[['Article','Unité','Stock','Valeur stock DA','Sorties de la période','Couverture (jours)','Dernier mouvement','Statut'],
  ...db.art.map(a=>{const u=un(a);let st=0,v=0,s=0,der='';(parArt().get(a.id)||[]).forEach(([d,x])=>{if(d.date>au)return;st+=x.s*q(x,u);v+=x.s*(x.v||0);if(d.type!='Transfert'){if(d.date>der)der=d.date;if(x.s<0&&dans(d))s+=q(x,u)}});
   return st>.0005||s?[a.nom,UW[u],r2(st),r2(v),r2(s),s?Math.round(st/s*jours):'-',der||'-',st>.0005&&!s?'Dormant':st<=.0005?'Rupture':'Actif']:null}).filter(Boolean).sort((a,b)=>b[3]-a[3])]}
function etatData(){if(/^marge/.test(eq.et)&&!voirMarge())eq.et='mp';const{et,du,au}=eq,dans=d=>d.date>=du&&d.date<=au,docs=[...db.doc].sort((a,b)=>a.date.localeCompare(b.date)),somme=(L,i)=>L.reduce((n,x)=>n+[x.r,x.k,x.m,x.v||0][i],0);
 const J={jE:'Réception',jS:'Sortie',jT:'Transfert',jP:'Production'},tot=(R,i)=>r2(R.reduce((n,x)=>n+x[i],0));
 if(['revient','dechets','rotation','flux','semi','achats','ecarts','theo'].includes(et))return analyse(et,du,au,docs,dans);
 if(J[et]){const R=docs.filter(d=>dans(d)&&d.type==J[et]&&visible(d)).map(d=>{const L=d.l.filter(x=>d.type=='Transfert'?x.s>0:d.type=='Production'?art(x.a).t=='pf':true),tiers=d.type=='Sortie'?d.client||'':d.type=='Transfert'?trajet(d):nomL(d.l[0].l);return[d.date,d.ref,tiers,L.length,r2(somme(L,0)),r2(somme(L,1)),r2(somme(L,2)),r2(somme(L,3))]});
  return[['Date','Référence',et=='jS'?'Client':'Emplacement','Lignes','Unités','Kg','Mètres lin.','Valeur DA'],...R,['TOTAL',R.length+' bon(s)','','',tot(R,4),tot(R,5),tot(R,6),tot(R,7)]]}
 if(et=='marge'||et=='margeA'){const V=docs.filter(d=>dans(d)&&d.type=='Sortie').flatMap(d=>d.l.filter(x=>x.pv>0).map(x=>({d,x,ca:vente(x),co:x.v||0})));
  const fin=(ca,co)=>[r2(ca),r2(co),r2(ca-co),co?r2((ca-co)/co*100):'-',ca?r2((ca-co)/ca*100):'-'],S=(L,k)=>L.reduce((n,y)=>n+y[k],0),H=['Vente DA','Coût DA','Marge DA','Marge / coût %','Marge / vente %'];
  if(et=='margeA'){const G=new Map();V.forEach(y=>{const L=G.get(y.x.a)||[];L.push(y);G.set(y.x.a,L)});
   return[['Article','Unité','Quantité',...H],...db.art.map(a=>[a,G.get(a.id)||[]]).filter(z=>z[1].length).map(([a,L])=>[lib(a),UW[un(a)],r2(L.reduce((n,y)=>n+(y.x[un(a)]||0),0)),...fin(S(L,'ca'),S(L,'co'))]),['TOTAL','','',...fin(S(V,'ca'),S(V,'co'))]]}
  return[['Date','N°','Client','Article','Unité','Quantité',...H],...V.map(({d,x,ca,co})=>[d.date,d.ref,d.client||'',lib(art(x.a)),UW[un(art(x.a))],r2(x[un(art(x.a))]||0),...fin(ca,co)]),['TOTAL','','','','','',...fin(S(V,'ca'),S(V,'co'))]]}
 if(et=='fiche'){const R=db.art.flatMap(a=>{let q=0;return(parArt().get(a.id)||[]).map(([d,x])=>{const n=x[un(a)]||0;q+=x.s*n;return[d.date,lib(a),d.ref,d.type,nomL(x.l),UW[un(a)],x.s>0?r2(n):0,x.s<0?r2(n):0,r2(q),dans(d)]})}).filter(l=>l.pop());
  return[['Date','Article','Référence','Bon','Emplacement','Unité','Entrée','Sortie','Solde'],...R]}
 if(et=='lieu'){const G=aggStock(au).gl;return[['Emplacement','Article','Unités','Kg','Mètres lin.','Valeur DA'],...[...lieux(),{id:-1,nom:'En transit'}].flatMap(l=>db.art.flatMap(a=>{const c=G.get(a.id+'|'+l.id);if(!c)return[];const q=[c[0],c[1],c[2]];return q.some(v=>Math.abs(v)>.0005)?[[l.nom,lib(a),...q.map(r2),r2(q[IQ[un(a)]]*cu(a.id))]]:[]}))]}
 if(et=='conso'){const R=db.art.filter(a=>a.t!='dr').map(a=>{const L=(parArt().get(a.id)||[]).filter(([d,x])=>dans(d)&&d.type=='Production'&&x.s<0).map(([,x])=>x);return[lib(a),r2(somme(L,0)),r2(somme(L,1)),r2(somme(L,2)),r2(somme(L,3))]});return[['Matière','Unités','Kg consommés','Mètres lin. consommés','Valeur DA'],...R.filter(l=>l[1]||l[2]||l[3]),['TOTAL',tot(R,1),tot(R,2),tot(R,3),tot(R,4)]]}
 if(et=='parcl'){const D=docs.filter(d=>dans(d)&&d.type=='Sortie'),R=[...new Set(D.map(d=>d.client||''))].map(c=>{const M=D.filter(d=>(d.client||'')==c),L=M.flatMap(d=>d.l);return[c||'(sans client)',M.length,r2(somme(L,0)),r2(somme(L,1)),r2(somme(L,2)),r2(somme(L,3))]});return[['Client','Bons','Unités','Kg','Mètres lin.','Valeur DA'],...R,['TOTAL',tot(R,1),tot(R,2),tot(R,3),tot(R,4),tot(R,5)]]}
 if(T[et]){const G=aggStock(au).g;const R=db.art.filter(a=>a.t==et).map(a=>{const c=G.get(a.id)||[0,0,0,0],q=[c[0],c[1],c[2],c[3]];const n=q[IQ[un(a)]];return[lib(a),r2(q[0]),r2(q[1]),r2(q[2]),UW[un(a)],n>.0005?r2(q[3]/n):'-',r2(q[3])]});
  return[['Article','Unités','Kg','Mètres lin.','Unité','Coût unitaire DA','Valeur DA'],...R,['TOTAL','','','','','',r2(R.reduce((n,x)=>n+x[6],0))]]}
 if(et=='jour'){const R=[];db.art.filter(a=>a.t=='pf').forEach(a=>{const LA=parArt().get(a.id)||[],jours=[...new Set(LA.filter(([d])=>dans(d)&&d.type!='Transfert').map(([d])=>d.date))];
   jours.forEach(j=>{const n=IQ[un(a)],L=f2=>LA.filter(([d])=>f2(d)).map(([,x])=>x),av=L(d=>d.date<j),J=L(d=>d.date==j&&d.type!='Transfert'),E=J.filter(x=>x.s>0),S=J.filter(x=>x.s<0),net=(X,i)=>X.reduce((n,x)=>n+x.s*[x.r,x.k,x.m,x.v||0][i],0),cout=somme(L(d=>d.date==j&&d.type=='Production'),3),prodK=somme(L(d=>d.date==j&&d.type=='Production'),n);
    R.push([j,lib(a),UW[un(a)],r2(net(av,n)),r2(somme(E,n)),r2(somme(S,n)),r2(net(av,n)+net(J,n)),r2(cout),prodK?r2(cout/prodK):'-',r2(net(av,3)+net(J,3))])})});
  return[['Date','Article','Unité','Stock initial','Entrées','Sorties','Stock final','Coût de production','Coût unitaire DA','Valeur stock final'],...R.sort((a,b)=>a[0].localeCompare(b[0]))]}
 if(et=='ecart')return[['Date','Réf','MP kg','PF kg','Recyclé kg','Non recyclable kg','Écart kg','Rendement %'],...docs.filter(d=>dans(d)&&d.type=='Production'&&!isMx(d)).map(d=>{const k=t=>somme(d.l.filter(x=>art(x.a).t==t),1),mp=k('mp');return[d.date,d.ref,r2(mp),r2(k('pf')),r2(k('dr')),r2(d.perte),r2(mp-k('pf')-k('dr')-d.perte),mp?r2(k('pf')/mp*100):'-']})];
 const R=docs.filter(d=>dans(d)&&d.type==(et=='at'?'Transfert':'Sortie')&&!d.att&&!d.ret).flatMap(d=>d.l.flatMap((x,i)=>et=='at'&&x.s<0?[]:[[d.date,d.ref,et=='at'?nomL(d.rec?db.doc.find(o=>o.id==d.rec)?.l[0].l:d.l[i-1].l):d.client||'',et=='at'?nomL(x.l):nomL(x.l),lib(art(x.a)),r2(x.r),r2(x.k),r2(x.m),x.k?r2(x.v/x.k):'-',r2(x.v||0)]]));
 return[['Date','Réf',et=='at'?'De':'Client',et=='at'?'Vers':'Depuis','Article','Unités','Kg','Mètres lin.','Coût / kg','Valeur DA'],...R,['TOTAL','','','','','','','','',r2(R.reduce((n,x)=>n+x[9],0))]]}
function etatHtml(){const[h,...R]=sansPrix(etatData()),c=v=>typeof v=='number'?v.toLocaleString('fr-FR',{maximumFractionDigits:2}):esc(v);return '<h3>'+ETATS[eq.et]+'</h3>'+table(h,R.map(l=>tr(l.map(c))))}
function majEtat(){eq={et:$('et').value,du:$('du').value,au:$('au').value};render()}
function etatXl(){if(!window.XLSX)return say('Fichier xlsx.full.min.js absent du dossier.');const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sansPrix(etatData())),eq.et);XLSX.writeFile(wb,'etat_'+eq.et+'_'+eq.au+'.xlsx')}
function etatPdf(){$('print').innerHTML='<p>'+(['mp','pf','dr','lieu','rotation','semi'].includes(eq.et)?'Au '+eq.au:'Du '+eq.du+' au '+eq.au)+'</p>'+etatHtml();window.print()}
const CH=[['cid','Client ID','cid'],['cn','Raison sociale','nom'],['ca','Adresse','adr'],['ct','Téléphone','tel'],['rc','RC','rc'],['nif','NIF','nif'],['nis','NIS','nis'],['ai','AI','ai']];let modC=0;
function addCl(){const o=Object.fromEntries(CH.map(([i,,k])=>[k,$(i).value.trim()]));db.cl||=[];
 if(!o.nom||db.cl.some(c=>c.id!=modC&&c.nom.toLowerCase()==o.nom.toLowerCase()))return say('Saisissez une raison sociale nouvelle.');
 const c=db.cl.find(x=>x.id==modC);if(c){const old=c.nom;db.doc.forEach(d=>{if(d.client==old)d.client=o.nom});(db.cmd||[]).forEach(d=>{if(d.client==old)d.client=o.nom});Object.assign(c,o);logAct('Modification','Client',(o.cid?o.cid+' - ':'')+o.nom)}else{db.cl.push({id:db.n++,...o});logAct('Création','Client',(o.cid?o.cid+' - ':'')+o.nom)}save();go('Clients')}
function modCl(id){go('Clients');modC=id;const c=db.cl.find(x=>x.id==id);CH.forEach(([i,,k])=>$(i).value=c[k]||'');say('Modifiez la fiche puis enregistrez.')}
function delCl(id,b){const c=db.cl.find(x=>x.id==id);if(db.doc.some(d=>d.client==c.nom)||(db.cmd||[]).some(o=>o.client==c.nom))return say('Client utilisé dans des bons : suppression impossible.');if(!b.dataset.c){b.dataset.c=1;b.textContent='Confirmer';return}db.cl=db.cl.filter(x=>x!=c);logAct('Suppression','Client',(c.cid?c.cid+' - ':'')+(c.nom||''));save();render();say('Client supprimé.',true)}
function choixCl(){const noms=[...new Set([...(db.cl||[]).map(c=>c.nom),...db.doc.map(d=>d.client).filter(Boolean)])];return '<label>Client<select id="client"><option value="">(choisir)</option>'+noms.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('')+'</select></label>'}
function setSoc(v){db.soc=v.trim();save()}
const TITRES={'Réception':['Bon d’entrée','BE'],Sortie:['Bon de sortie','BS'],Transfert:['Bon de transfert interne','BT'],Production:['Bon de production','BP'],'Réemploi':['Bon de réemploi','RE'],Inventaire:['Bon d’inventaire (écarts)','IN']};
function numero(t){const p=TITRES[t][1]+'-',n=db.doc.reduce((m,d)=>d.ref?.startsWith(p)?Math.max(m,parseInt(d.ref.slice(p.length))||0):m,0);return p+String(n+1).padStart(3,'0')}
function imprimer(id){const d=db.doc.find(x=>x.id==id),c=(db.cl||[]).find(x=>x.nom==d.client),tf=d.type=='Transfert';
 const bloc=(titre,L)=>{if(!L.length)return '';const tot=k=>f(L.reduce((n,[x])=>n+x[k],0));return (titre?'<h3>'+titre+'</h3>':'')+table(['Article',tf?'De → Vers':'Emplacement','Unités','Kg','Mètres lin.'],[...L.map(([x,lieu])=>tr([esc(lib(art(x.a))),esc(lieu),f(x.r),f(x.k),f(x.m)])),tr(['<b>TOTAL</b>','',tot('r'),tot('k'),tot('m')])])};
 const L=d.l.flatMap((x,i)=>tf&&x.s<0?[]:[[x,tf?(d.att?trajet(d):nomL(d.l[i-1].l)+' → '+nomL(x.l)):nomL(x.l)]]);
 const corps=d.type=='Production'?[['pf','Produit fini'],['mp','Matière première consommée'],['dr','Déchets recyclables']].map(([t,n])=>bloc(n,L.filter(([x])=>art(x.a).t==t))).join('')+(isMx(d)?'<h3>Bilan par matière</h3>'+bilanH(d.l,d.nrm):'<p>Déchets non recyclables : <b>'+f(d.perte)+' kg</b></p>'):bloc('',L)+(d.att?'<p>Statut : <b>'+esc(statutTr(d))+'</b></p>'+(enAttente(d)?'':'<h3>Quantités validées à la réception</h3>'+table(['Article','Envoyé','Reçu'],d.l.filter(x=>x.s>0).map(x=>{const u=un(art(x.a));return tr([esc(lib(art(x.a))),f(x[u])+' '+UW[u],f(r3(recu(d,x.a)))+' '+UW[u]])}))):'');
 $('print').innerHTML=`<div style="display:flex;justify-content:space-between;border-bottom:3px solid #0b4d27">${logo()}<h2>${esc(db.soc||'')}</h2><div style="text-align:right"><h2>${TITRES[d.type][0]}</h2><p>N° ${esc(d.ref||'-')} · Date : ${esc(d.date)}</p></div></div>`+(d.fr?'<p><b>Fournisseur : '+esc(fourn(d.fr)?.nom||'')+'</b></p>':'')+(d.client?'<p><b>Client : '+esc(d.client)+'</b>'+(c?CH.slice(1).filter(([,,k])=>c[k]).map(([,l,k])=>'<br>'+l+' : '+esc(c[k])).join(''):'')+'</p>':'')+corps+'<p style="display:flex;justify-content:space-between;margin-top:50px"><span>Établi par</span><span>Magasinier</span><span>Réceptionnaire</span></p>';window.print()}
/* bons générés à partir d'un bon de production : simple lecture du BP, aucun mouvement de stock en plus */
const BONS_P=[['mp','Bon de sortie — matières consommées','BSM','Sortie'],['pf','Bon d’entrée — produit fini','BEF','Réception'],['dr','Bon d’entrée — produit recyclable','BER','Réception'],['nr','Bon de sortie — déchets non recyclables','BSD','Sortie']];
let bpVu=0;
function bonsP(d){const M=d.l.filter(x=>x.s<0),som=(L,c)=>L.reduce((n,x)=>n+(x[c]||0),0);
 return BONS_P.map(([t,titre,p,type])=>{let L;
  if(t!='nr')L=d.l.filter(x=>role(x)==t).map(x=>({nom:lib(art(x.a)),lieu:nomL(x.l),r:x.r,k:x.k,m:x.m,v:x.v||0}));
  else if(isMx(d))L=(d.nrm||[]).filter(n=>n.q).map(n=>{const C=M.filter(x=>x.a==n.a),u=un(art(n.a)),c=som(C,u),o={nom:'Déchet de '+lib(art(n.a)),lieu:nomL(C[0]?.l),r:0,k:0,m:0,v:c?n.q*som(C,'v')/c:0};o[u]=n.q;return o});
  else{const mk=som(M,'k');L=d.perte>.0005?[{nom:'Déchets non recyclables',lieu:nomL(M[0]?.l),r:0,k:d.perte,m:0,v:mk?d.perte*som(M,'v')/mk:0}]:[]}
  return {t,titre,type,ref:p+'-'+d.ref,L}}).filter(b=>b.L.length)}
function imprimerBons(id,t){const d=db.doc.find(x=>x.id==id),B=bonsP(d).filter(b=>!t||b.t==t),P=voirPrix(),tot=(L,c)=>L.reduce((n,x)=>n+x[c],0);
 $('print').innerHTML=B.map((b,i)=>`<div style="${i<B.length-1?'break-after:page;page-break-after:always':''}"><div style="display:flex;justify-content:space-between;border-bottom:3px solid #0b4d27">${logo()}<h2>${esc(db.soc||'')}</h2><div style="text-align:right"><h2>${b.titre}</h2><p>N° ${esc(b.ref)} · Date : ${esc(d.date)}</p></div></div><p>Bon de production : <b>${esc(d.ref)}</b> · Atelier : ${esc(SEC[secDe(d)])}</p>`
  +table(['Article','Emplacement','Unités','Kg','Mètres lin.',...(P?['Valeur DA']:[])],[...b.L.map(x=>tr([esc(x.nom),esc(x.lieu),f(x.r),f(x.k),f(x.m),...(P?[da(x.v)]:[])])),tr(['<b>TOTAL</b>','',f(tot(b.L,'r')),f(tot(b.L,'k')),f(tot(b.L,'m')),...(P?['<b>'+da(tot(b.L,'v'))+'</b>']:[])])])
  +(b.t=='nr'?'<p><small>Ces déchets font partie des matières consommées du bon de sortie : ils ne sont pas déduits une deuxième fois du stock.</small></p>':'')
  +'<p style="display:flex;justify-content:space-between;margin-top:50px"><span>Établi par</span><span>Magasinier</span><span>Responsable atelier</span></p></div>').join('');window.print()}
const ligneBP=(d,b)=>tr([esc(b.ref),esc(d.date),b.titre,b.L.map(x=>esc(x.nom)+' : '+['r','k','m'].filter(c=>x[c]).map(c=>f(x[c])+' '+UW[c]).join(', ')).join('<br>'),btn('Imprimer',`imprimerBons(${d.id},'${b.t}')`)]);
const tableBP=rows=>table(['N°','Date','Bon','Détail',''],rows);
function voirBons(id){bpVu=id;render();$('bonsbp')?.scrollIntoView({block:'nearest'})}
function panneauBP(){const d=db.doc.find(x=>x.id==bpVu&&x.type=='Production');if(!d)return '';
 return '<section id="bonsbp"><h3>Bons générés par '+esc(d.ref)+'</h3><div class="row"><button class="p" onclick="imprimerBons('+d.id+')">Imprimer tous les bons</button></div>'+tableBP(bonsP(d).map(b=>ligneBP(d,b)))+'</section>'}
function generes(type){const R=db.doc.filter(d=>d.type=='Production'&&garde(d)).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).slice(0,nbH).flatMap(d=>bonsP(d).filter(b=>b.type==type).map(b=>ligneBP(d,b)));
 return R.length?'<section><h3>'+HIST[type]+' générés par la production</h3>'+tableBP(R)+'</section>':''}
function derniers(t){const D=db.doc.filter(d=>d.type==t&&visible(d)&&concerne(d)).slice(-10).reverse();if(t=='Production'){const pf=(d,fn)=>d.l.filter(x=>role(x)=='pf').map(fn).join('<br>');
  return '<section><h3>Derniers bons à imprimer</h3>'+table(['N°','Date','Produit fini','Quantité',''],D.map(d=>tr([esc(d.ref||'-'),esc(d.date),pf(d,x=>esc(lib(art(x.a)))),pf(d,x=>f(x[un(art(x.a))])+' '+UW[un(art(x.a))]),btn('Imprimer',`imprimer(${d.id})`)+' '+btn('Bons générés',`histo='Production';go('Historique');voirBons(${d.id})`)])))+'</section>'}
 return '<section><h3>Derniers bons à imprimer</h3>'+table(['N°','Date','Client',''],D.map(d=>tr([esc(d.ref||'-'),esc(d.date),esc(d.client||''),btn('Imprimer',`imprimer(${d.id})`)])))+'</section>'}
let histo='Réception';
const HIST={'Réception':'Bons d’entrée',Sortie:'Bons de sortie',Transfert:'Bons de transfert interne',Production:'Bons de production','Réemploi':'Réemplois',Inventaire:'Inventaires'};
function filtrer(k,v){hf[k]=v;nbH=100;render()}
const norm=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const garde=d=>concerne(d)&&(!hf.q||norm([d.ref,d.date,d.client||'',...d.l.map(x=>lib(art(x.a)))].join(' ')).includes(norm(hf.q)))&&(!hf.du||d.date>=hf.du)&&(!hf.au||d.date<=hf.au)&&(!hf.cl||d.client==hf.cl)&&(!hf.a||d.l.some(x=>x.a==hf.a));
function filtres(){const o=(k,l,L)=>`<label>${l}<select onchange="filtrer('${k}',this.value)"><option value="">Tous</option>${L.map(([v,n])=>`<option value="${esc(v)}" ${v==hf[k]?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`,
 dt=(k,l)=>`<label>${l}<input type="date" value="${hf[k]||''}" onchange="filtrer('${k}',this.value)"></label>`;
 return `<section><div class="row"><label>Rechercher (puis Entrée)<input type="search" value="${esc(hf.q||'')}" onchange="filtrer('q',this.value)" placeholder="N°, article, client"></label>`+dt('du','Du')+dt('au','Au')+o('cl','Client',[...new Set(db.doc.map(d=>d.client).filter(Boolean))].map(c=>[c,c]))+o('a','Article',db.art.map(a=>[a.id,lib(a)]))+'<button onclick="hf={};render()">Effacer les filtres</button></div></section>'}
function journal(){const j=jd||auj(),T2={},R=db.doc.filter(d=>d.date==j).flatMap(d=>d.l.map(x=>{const u=un(art(x.a)),q=x[u]||0,e=x.s>0?q:0,s=x.s<0?q:0;if(d.type!='Transfert'){const t=T2[u]||=[0,0];t[0]+=e;t[1]+=s}return tr([esc(d.ref),d.type,esc(d.client||''),esc(lib(art(x.a))),esc(nomL(x.l)),e?f(e)+' '+UW[u]:'',s?f(s)+' '+UW[u]:''])}));
 return `<section><div class="row"><label>Journée<input type="date" value="${j}" onchange="jd=this.value;render()"></label><button onclick="imprJournal()">Imprimer / PDF</button></div></section><section id="jr"><h3>Journal des mouvements du ${j}</h3>`+table(['N°','Bon','Client','Article','Emplacement','Entrée','Sortie'],R)+`<p><b>Entrées : ${Object.entries(T2).map(([u,t])=>f(t[0])+' '+UW[u]).join(' + ')||0} · Sorties : ${Object.entries(T2).map(([u,t])=>f(t[1])+' '+UW[u]).join(' + ')||0}</b> (hors transferts)</p></section>`+controleJour()}
function imprJournal(){$('print').innerHTML=$('jr').innerHTML;window.print()}
let mois='';
/* mouvements du mois par article (kg), au coût moyen pondéré ; les transferts s'annulent */
function detailMois(m){const pu=(v,q)=>Math.abs(q)>.0005?r2(v/q):'-';
 const S=[['Article','Type','Unité','Initial','Initial DA','PU initial DA','Entrées','Entrées DA','PU entrées DA','Sorties','Sorties DA','PU sorties DA','Final','Final DA','PU final DA']],M=[['Article','Unité','Quantité vendue','Ventes DA','Coût DA','PU vente DA','PU coût DA','Marge DA','Marge / ventes %']];
 let tv=0,tc=0;
 db.art.forEach(a=>{let iq=0,iv=0,eq2=0,ev=0,sq=0,sv=0,vk=0,ca=0,co=0;
  (parArt().get(a.id)||[]).forEach(([d,x])=>{const mm=d.date.slice(0,7);if(mm>m)return;const k=x[un(a)]||0,v=x.v||0;
   if(mm<m){iq+=x.s*k;iv+=x.s*v}else if(d.type!='Transfert'){if(x.s>0){eq2+=k;ev+=v}else{sq+=k;sv+=v}
    if(d.type=='Sortie'&&x.pv){vk+=k;ca+=vente(x);co+=v}}});
  const fq=iq+eq2-sq,fv=iv+ev-sv;
  if(iq||eq2||sq||fq)S.push([lib(a),T[a.t],UW[un(a)],r2(iq),r2(iv),pu(iv,iq),r2(eq2),r2(ev),pu(ev,eq2),r2(sq),r2(sv),pu(sv,sq),r2(fq),r2(fv),pu(fv,fq)]);
  if(ca||vk){tv+=ca;tc+=co;M.push([lib(a),UW[un(a)],r2(vk),r2(ca),r2(co),pu(ca,vk),pu(co,vk),r2(ca-co),ca?r2((ca-co)/ca*100):'-'])}});
 M.push(['TOTAL','','',r2(tv),r2(tc),'','',r2(tv-tc),tv?r2((tv-tc)/tv*100):'-']);return{S,M}}
/* produits finis : coût de production et vente ramenés au mètre linéaire */
function parMetre(m){const R=[['Article','Produit ml','Coût production DA/ml','Vendu ml','Prix vente DA/ml','Coût vendu DA/ml','Marge DA/ml','Marge %']],manque=[];
 db.art.filter(a=>a.t=='pf').forEach(a=>{const ml=x=>x.m||(a.pk&&a.pm?x.k*a.pm/a.pk:0),pu=(v,q)=>q?r2(v/q):'-';let pm=0,pv=0,vm=0,ca=0,co=0,trou=false;
  (parArt().get(a.id)||[]).forEach(([d,x])=>{if(!d.date.startsWith(m)||(d.type!='Production'&&d.type!='Sortie'))return;if(d.type=='Production'&&x.s<0)return;const q=ml(x);if(!q){trou=true;return}
   if(d.type=='Production'){pm+=q;pv+=x.v||0}else if(x.pv){vm+=q;ca+=vente(x);co+=x.v||0}});
  if(trou)manque.push(lib(a));if(pm||vm)R.push([lib(a),r2(pm),pu(pv,pm),r2(vm),pu(ca,vm),pu(co,vm),vm?r2((ca-co)/vm):'-',ca?r2((ca-co)/ca*100):'-'])});
 return{R,manque}}
function blocMetre(m){const{R,manque}=parMetre(m),L=voirPrix()&&voirMarge()?R:R.map(l=>[l[0],l[1],l[3]]);
 return '<h3>Comparaison au mètre linéaire (produits finis)</h3>'+grille(L)+(manque.length?`<p style="color:var(--bad)">⚠ Mètres manquants pour ${esc(manque.join(', '))} : renseignez « Kg par unité » et « Mètres par unité » dans Articles.</p>`:'')}
const grille=R=>{const c=v=>typeof v=='number'?v.toLocaleString('fr-FR',{maximumFractionDigits:2}):esc(v);return table(R[0],R.slice(1).map(l=>tr(l.map(c))))};
function moisXl(){if(!window.XLSX)return say('Fichier xlsx.full.min.js absent du dossier.');const m=mois||auj().slice(0,7),{S,M}=detailMois(m),wb=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sansPrix(S)),'Stock');if(voirPrix()&&voirMarge())XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(M),'Marge');if(voirPrix()&&voirMarge())XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(parMetre(m).R),'Metre lineaire');XLSX.writeFile(wb,'rapport_'+m+'.xlsx')}
function rapport(){const m=mois||auj().slice(0,7),D=db.doc.filter(d=>d.date.startsWith(m)),q=qtesProd(D),sk={};let prod=0,rec=0,ca=0,co=0;
 D.forEach(d=>d.l.forEach(x=>{if(d.type=='Production'&&role(x)=='pf')prod+=x.v||0;if(d.type=='Réception')rec+=x.v||0;if(d.type=='Sortie'){const u=un(art(x.a));sk[u]=(sk[u]||0)+(x[u]||0);if(x.pv){ca+=vente(x);co+=x.v||0}}}));
 const fin=db.doc.filter(d=>d.date.slice(0,7)<=m).reduce((n,d)=>n+d.l.reduce((u,x)=>u+x.s*(x.v||0),0),0);
 const R=[['Matière consommée',qTxt(q.mp)],['Produit fini',qTxt(q.pf)],['Produit / consommé',qPc(q.pf,q.mp)],['Déchets recyclables',qTxt(q.dr)+' · '+qPc(q.dr,q.mp)],['Non recyclables',qTxt(q.nr)+' · '+qPc(q.nr,q.mp)],['Sorties clients',qTxt(sk)],['Bons à vérifier',D.filter(d=>d.al&&!d.vu).length]];
 if(voirPrix())R.push(['Réceptions',da(rec)+' DA'],['Valeur produite',da(prod)+' DA'],['Stock à la fin du mois',da(fin)+' DA']);
 if(voirPrix()&&voirMarge())R.push(['Ventes',da(ca)+' DA'],['Coût des ventes',da(co)+' DA'],['Marge',da(ca-co)+' DA']);
 return `<section><div class="row"><label>Mois<input type="month" value="${m}" onchange="mois=this.value;render()"></label><button onclick="moisXl()">Excel</button><button onclick="imprJournal()">Imprimer / PDF</button></div></section><section id="jr">${logo()}<h3>${esc(db.soc||'')} · Rapport du mois ${m}</h3>`+table(['Indicateur','Valeur'],R.map(tr))+blocMetre(m)+'<h3>Production par atelier</h3>'+table(['Atelier','Consommé','Produit','Recyclé','Non recyclable',...(voirPrix()?['Valeur produite DA']:[])],Object.entries(SEC).map(([k,n])=>{const A=D.filter(d=>d.type=='Production'&&secDe(d)==k),q=qtesProd(A),v=A.reduce((t,d)=>t+d.l.reduce((u,x)=>u+(role(x)=='pf'?x.v||0:0),0),0);return tr([n,qTxt(q.mp),qTxt(q.pf),qTxt(q.dr),qTxt(q.nr),...(voirPrix()?[da(v)]:[])])}))+'<h3>Quantités et valeurs par article</h3>'+grille(sansPrix(detailMois(m).S))+(voirPrix()&&voirMarge()?'<h3>Marge sur les ventes</h3>'+grille(detailMois(m).M):'')+'</section>'}
function verifie(id){db.doc.find(d=>d.id==id).vu=true;save();render()}
const aVoir=()=>'<section><h3>Bons à vérifier</h3>'+table(['N°','Date','Bon','Remarques',''],db.doc.filter(d=>d.al&&!d.vu).reverse().map(d=>tr([esc(d.ref),esc(d.date),d.type,esc(d.al.join(' · ')),peut('modifier')?btn('Vérifié',`verifie(${d.id})`):''])))+'</section>';
async function changerMdp(){const n=$('n1').value;if(n.length<8||n!=$('n2').value)return say('8 caractères minimum, saisis deux fois à l’identique.');
 try{await api('mdp',{ancien:$('n0').value,nouveau:n});go('Mon compte');say('Mot de passe changé.')}catch(e){say('Refusé : ancien mot de passe incorrect.')}}
addEventListener('change',e=>{const m=e.target.id.match(/^([rm])_(.+)$/);if(tab!='Production'||!m)return;const a=art(+$('a_'+m[2]).value),v=num(e.target.value);
 if(pur(a)){pCalc();return}
 if(!a.pk||(m[1]=='m'&&!a.pm))return say(a.nom+' : renseignez « Kg par unité » et « Mètres par unité » dans Articles.');
 $('k_'+m[2]).value=+(m[1]=='r'?v*a.pk:v*a.pk/a.pm).toFixed(3);pApercu()});
/* libellés des cellules pour l'affichage sur petit écran */
function etiqueter(t){const H=[...(t.rows[0]?.cells||[])].map(c=>c.textContent);
 [...t.rows].slice(1).forEach(r=>[...r.cells].forEach((c,i)=>{c.dataset.l=c.colSpan>1?'':H[i]||'';if(c.querySelector('select')||(i==0&&!c.querySelector('input')))c.classList.add('large')}));
 if(tab=='Production'&&t.querySelector('td input,td select'))t.classList.add('saisie')}
function chercher(){document.querySelectorAll('#app table').forEach(t=>{if(t.dataset.q)return;t.dataset.q=1;etiqueter(t)})}
new MutationObserver(chercher).observe(document.getElementById('app'),{childList:true,subtree:true});
function graphe(){const J=[...Array(14)].map((_,i)=>new Date(Date.now()-(13-i)*864e5).toLocaleDateString('en-CA')),Q={};
 db.doc.forEach(d=>{const j=J.indexOf(d.date);if(j<0)return;d.l.forEach(x=>{const s=d.type=='Production'&&role(x)=='pf'?0:d.type=='Sortie'?1:-1,a=art(x.a);if(s<0||!a)return;const u=un(a),v=x[u]||0;if(v)(Q[u]||=J.map(()=>[0,0]))[j][s]+=v})});
 const bloc=u=>{const q=Q[u],max=Math.max(...q.flat())||1,tot=i=>f(r3(q.reduce((n,c)=>n+c[i],0))),b=(v,c,j,n)=>`<i title="${J[j]} · ${n} : ${f(v)} ${UW[u]}" style="flex:1;height:${v/max*100}%;background:${c}"></i>`;
  return `<h3>En ${{k:'kilogrammes',m:'mètres linéaires',r:'unités'}[u]} (${UW[u]})</h3><p><b style="color:#2e9e5b">■</b> Production : ${tot(0)} ${UW[u]} &nbsp; <b style="color:#d98a00">■</b> Sorties clients : ${tot(1)} ${UW[u]} &nbsp; (maximum par jour : ${f(r3(max))} ${UW[u]})</p><div style="display:flex;gap:4px;height:140px">${q.map((c,j)=>`<div style="flex:1;display:flex;align-items:flex-end;gap:1px">${b(c[0],'#2e9e5b',j,'Production')}${b(c[1],'#d98a00',j,'Sorties')}</div>`).join('')}</div><div style="display:flex;justify-content:space-between"><small>${J[0].slice(5)}</small><small>${J[13].slice(5)}</small></div>`};
 return '<section><h2>14 derniers jours</h2>'+(['k','m','r'].filter(u=>Q[u]).map(bloc).join('')||'<p>Aucune production ni sortie sur les 14 derniers jours.</p>')+'</section>'}
function voirHisto(t){bpVu=0;histo=t;nbH=100;say('');render()}
function histoVue(){const t=histo,P=t=='Production',D=db.doc.filter(d=>d.type==t&&visible(d)&&garde(d)).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
 const rows=D.slice(0,nbH).map(d=>{const L=d.l.filter(x=>t!='Transfert'||x.s>0),tiers=t=='Sortie'?esc(d.client||''):t=='Transfert'?esc(trajet(d)):t=='Réception'?esc(fourn(d.fr)?.nom||''):'';
  const det=L.map(x=>(P?({mp:'Consommé · ',pf:'Produit · ',dr:'Recyclé · '}[role(x)]):'')+(t=='Inventaire'||t=='Réemploi'?(x.s>0?'+ ':'− '):'')+esc(lib(art(x.a)))+' : '+f(x.r)+' u, '+f(x.k)+' kg, '+f(x.m)+' m'+(t=='Transfert'?'':' ('+esc(nomL(x.l))+')')).join('<br>')+(d.al?'<br><span style="color:var(--bad)">⚠ '+esc(d.al.join(' · '))+'</span>':'')+(d.att?'<br><b>'+esc(statutTr(d))+'</b>'+db.doc.filter(x=>x.rec==d.id&&x.al).map(x=>'<br><span style="color:var(--bad)">⚠ '+esc(x.al.join(' · '))+'</span>').join(''):'');
  const val=L.filter(x=>!P||art(x.a).t=='pf').reduce((n,x)=>n+(x.v||0),0);
  return tr([esc(d.ref||'-'),esc(d.date),...(t=='Sortie'||t=='Transfert'||t=='Réception'?[tiers]:[]),det,...(P?(isMx(d)?[f(d.perte)+' kg / '+f(d.perteM||0)+' ml','-']:[f(d.perte),f(d.ecart)]):[]),da(val),btn('Imprimer',`imprimer(${d.id})`)+' '+(P?btn('Bons générés',`voirBons(${d.id})`)+' ':'')+(TITRES[t]&&t!='Inventaire'&&t!='Réemploi'?btn('Modifier',`modBon(${d.id})`):'')+' '+btn('Supprimer',`delDoc(${d.id},this)`)])});
 return (P?panneauBP():'')+filtres()+'<div class="row">'+Object.entries(HIST).map(([k,n])=>`<button class="${k==t?'p':''}" onclick="voirHisto('${k}')">${n} (${db.doc.filter(d=>d.type==k&&visible(d)&&concerne(d)).length})</button>`).join('')+'</div><section><h3>'+HIST[t]+'</h3>'+table(['N°','Date',...(t=='Sortie'?['Client']:t=='Transfert'?['De → Vers']:t=='Réception'?['Fournisseur']:[]),'Détail',...(P?['Perte kg','Écart kg']:[]),P?'Valeur produite DA':'Valeur DA',''],rows)+(D.length>nbH?`<button onclick="nbH+=100;render()">Afficher plus (${D.length-nbH} restants)</button>`:'')+'</section>'+(t=='Réception'||t=='Sortie'?generes(t):'')}
const clos=d=>db.clo&&d<=db.clo,CLOS='Période clôturée : modification interdite.';
const UW={k:'kg',m:'ml',r:'u'};
/* quantités d'une ligne : seule l'unité de la fiche est saisie, le reste est converti */
function qte(x,a){const u=a?un(a):'k',v=num(x[u]),pk=a?.pk||0,pm=a?.pm||0,z=n=>+n.toFixed(3),r=u=='r'?v:u=='m'?(pm?v/pm:0):(pk?v/pk:0);
 return{r:z(r),k:z(u=='k'?v:r*pk),m:z(u=='m'?v:r*pm)}}
const kgL=x=>qte(x,ficheQ(x)).k;
const mixte=()=>MX.includes(sec)||pLines.some(x=>x.t!='dr'&&art(x.a)&&un(art(x.a))!='k'&&!art(x.a).pk);
const isMx=d=>MX.includes(d.sec)||!!d.mx;
function unites(){const ok=(a,c)=>c==un(a)||(c=='k'?!!a.pk:c=='m'?!!a.pm:!!(a.pk||a.pm)),set=(e,o)=>{if(e){e.disabled=!o;if(!o)e.value=''}};
 const a=$('a')&&art($('a').value);if(a&&$('r')){['r','k','m'].forEach(c=>set($(c),ok(a,c)));if($('pu'))$('pu').value=un(a)}
 if(tab=='Inventaire')db.art.forEach(a=>['r','k','m'].forEach(c=>set($('i'+c+a.id),ok(a,c))))}
function bilan(L,nrm=[]){const P=L.filter(x=>role(x)=='pf'),pu=P.length&&P.every(x=>un(art(x.a))==un(art(P[0].a)))?un(art(P[0].a)):'m',pf=P.reduce((n,x)=>n+(+x[pu]||0),0);
 return [...new Set(L.filter(x=>x.s<0).map(x=>x.a))].map(id=>{const u=un(art(id)),som=A=>r3(A.reduce((n,x)=>n+(+x[u]||0),0)),c=som(L.filter(x=>x.s<0&&x.a==id)),rec=som(L.filter(x=>role(x)=='dr'&&x.o==id)),nr=r3(nrm.filter(x=>x.a==id).reduce((n,x)=>n+x.q,0)),net=r3(c-rec-nr);return{id,u,pu,c,rec,nr,net,ml:pf?r3(net/pf):0,pc:c?r3((rec+nr)/c*100):0}})}
const r3=v=>Math.round(v*1000)/1000;
const bilanH=(L,nrm)=>table(['Matière','Consommé','Déchet recyclable','Non recyclable','Net dans le produit','Net par unité produite','Déchet %'],bilan(L,nrm).map(b=>{const q=v=>f(v)+' '+UW[b.u];return tr([esc(lib(art(b.id))),q(b.c),q(b.rec),q(b.nr),`<b style="color:${b.net<0?'#b3261e':'#137a3c'}">${q(b.net)}</b>`,f(b.ml)+' '+UW[b.u]+' / '+UW[b.pu],f(b.pc)+' %'])}));
const nrLignes=()=>pLines.filter(x=>x.t=='mp'&&num(x.nr)).map(x=>({a:x.a,q:num(x.nr)}));
function recalcul(){docVer++;const T2=[...db.doc].sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);db.doc=[];acc={};
 try{for(const d of T2){if(d.type=='Réception')d.l.forEach(x=>{const q=x[un(art(x.a))];if(q)x.p=(x.v||0)/q});
  if(d.type=='Réemploi'){const x=d.l[0];d.l[0].v=d.l[1].v=x[un(art(x.a))]*cu(x.a)}else valoriser(d.l,d.type,d.det||[]);db.doc.push(d);
  d.l.forEach(x=>{const c=acc[x.a]||=[0,0,0,0];c[0]+=x.s*x.r;c[1]+=x.s*x.k;c[2]+=x.s*x.m;c[3]+=x.s*(x.v||0)})}}finally{acc=null}}
function creer(type,l,date){if(clos(date))return say(CLOS);const d={id:db.n++,type,date,ref:numero(type),l,perte:0,ecart:0};db.doc.push(d);
 if(negatif()){db.doc.pop();return say('Stock insuffisant.')}recalcul();save();histo=type;go('Historique')}
/* le réemploi se saisit dans l'unité du déchet ; la matière obtenue doit avoir la même */
function reUnite(){const a=art($('ra')?.value);if(!a)return;const u=un(a),b=$('rb');$('ru').textContent=UW[u];
 if(un(art(b.value)||{})!=u){const o=[...b.options].find(o=>o.value&&un(art(o.value))==u);if(o){b.value=o.value;const i=b.previousElementSibling?.previousElementSibling;if(i?.list)i.value=''}}}
function reemployer(){const a=+$('ra').value,b=+$('rb').value,q=num($('rk').value),l=+$('rl').value;if(!a||!b||q<=0)return say('Choisissez les deux articles et la quantité.');
 const u=un(art(a));if(un(art(b))!=u)return say('La matière obtenue doit être dans la même unité que le déchet ('+UW[u]+').');
 const x={r:0,k:0,m:0,[u]:q};creer('Réemploi',[{a,...x,s:-1,l},{a:b,...x,s:1,l}],$('date').value)}
let invL=0;
function _invRows(){
 return db.art.map(a=>{const th=stock(a.id,invL);
  const v={r:$('ir'+a.id)?$('ir'+a.id).value:'',k:$('ik'+a.id)?$('ik'+a.id).value:'',m:$('im'+a.id)?$('im'+a.id).value:''};
  const has=v.r!==''||v.k!==''||v.m!=='';
  const co=['r','k','m'].map((c,i)=>v[c]===''?th[i]:+num(v[c]));
  const ec=co.map((x,i)=>Math.round((x-th[i])*1000)/1000);
  const pu=cu(a.id)||a.px||0; const uv=un(a); const ecQ=uv==='r'?ec[0]:(uv==='m'?ec[2]:ec[1]);
  return {a,th,co,ec,has,ecQ,ecVal:Math.round(ecQ*pu*100)/100};
 });
}
function exporterInventaire(){
 if(!window.XLSX)return say('Fichier xlsx.full.min.js absent du dossier.');
 const rows=[["R\u00e9f\u00e9rence","D\u00e9signation","Unit\u00e9","Lieu","Th\u00e9orique Unit\u00e9s","Th\u00e9orique Kg","Th\u00e9orique M","Compt\u00e9 Unit\u00e9s","Compt\u00e9 Kg","Compt\u00e9 M","\u00c9cart Unit\u00e9s","\u00c9cart Kg","\u00c9cart M","\u00c9cart (unit\u00e9 principale)","Valeur \u00e9cart DA"]];
 _invRows().forEach(({a,th,co,ec,has,ecQ,ecVal})=>{
  rows.push([a.rf||'',a.nom,UW[un(a)],nomL(invL),th[0],th[1],th[2],has?co[0]:'',has?co[1]:'',has?co[2]:'',has?ec[0]:'',has?ec[1]:'',has?ec[2]:'',has?ecQ:'',has?ecVal:'']);
 });
 const wb=XLSX.utils.book_new(); const ws=XLSX.utils.aoa_to_sheet(rows);
 XLSX.utils.book_append_sheet(wb,ws,'Inventaire');
 XLSX.writeFile(wb,'inventaire_'+(nomL(invL)||'lieu').replace(/[^a-z0-9_-]+/gi,'_')+'_'+auj()+'.xlsx');
 say('Export inventaire g\u00e9n\u00e9r\u00e9.');
}
function exporterHistoriqueInventaires(){
 if(!window.XLSX)return say('Fichier xlsx.full.min.js absent du dossier.');
 const docs=db.doc.filter(d=>d.type==='Inventaire').sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const rows=[["Date","R\u00e9f\u00e9rence","Lieu","Article","Unit\u00e9","Qt\u00e9 compt\u00e9e (\u00e9cart +)","Qt\u00e9 compt\u00e9e (\u00e9cart -)","\u00c9cart net (unit\u00e9 principale)","Valeur \u00e9cart DA"]];
 docs.forEach(d=>{(d.l||[]).forEach(x=>{
  const a=art(x.a); if(!a) return; const u=un(a); const q=x[u]||0; const v=x.v||0;
  rows.push([d.date,d.ref||'',nomL(x.l),lib(a),UW[u],x.s>0?q:'',x.s<0?q:'',(x.s>0?1:-1)*q,(x.s||0)*v]);
 });});
 const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'Inventaires');
 XLSX.writeFile(wb,'historique_inventaires_'+auj()+'.xlsx');
 say('Historique inventaires export\u00e9.');
}
let _invImport=null;
async function importerInventaire(file){
 try{
  if(!file)return; if(!/\.(xlsx|xls|csv)$/i.test(file.name))return say('Format non accept\u00e9 : utilisez Excel (.xlsx/.xls) ou CSV.');
  if(!window.XLSX)return say('Fichier xlsx.full.min.js absent du dossier.');
  const buf=await file.arrayBuffer(); let wb;
  if(/\.csv$/i.test(file.name))wb=XLSX.read(new TextDecoder().decode(buf),{type:'string',raw:true}); else wb=XLSX.read(buf);
  const R=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
  if(!R.length)return say('Fichier vide.');
  const map=new Map();
  R.forEach(r=>{
   const ref=String(r['R\u00e9f\u00e9rence']||r['Reference']||r['reference']||'').trim().toUpperCase();
   const nom=String(r['D\u00e9signation']||r['Designation']||r['designation']||r['Article']||'').trim().toLowerCase();
   let a=null; if(ref)a=db.art.find(x=>(x.rf||'').toUpperCase()===ref); if(!a&&nom)a=db.art.find(x=>x.nom.toLowerCase()===nom); if(!a)return;
   const g=(...keys)=>{for(const k of keys){if(r[k]!==''&&r[k]!==undefined&&r[k]!==null) return r[k]} return ''};
   const cr=g('Compt\u00e9 Unit\u00e9s','Compte Unites','Compt\u00e9 Unit\u00e9s','compt\u00e9 unit\u00e9s');
   const ck=g('Compt\u00e9 Kg','Compte Kg','Compt\u00e9 Kg','compt\u00e9 kg');
   const cm=g('Compt\u00e9 M','Compte M','Compt\u00e9 M','Compt\u00e9 M\u00e8tres','Compte Metres','compt\u00e9 m');
   map.set(a.id,{r:cr,k:ck,m:cm});
  });
  if(!map.size)return say("Aucune ligne reconnue. Colonnes attendues : R\u00e9f\u00e9rence (ou D\u00e9signation) + Compt\u00e9 Unit\u00e9s / Compt\u00e9 Kg / Compt\u00e9 M.");
  _invImport=map; render();
  map.forEach((v,id)=>{['r','k','m'].forEach(c=>{const el=$('i'+c+id); if(el && v[c]!=='') el.value=v[c];});});
  say(map.size+" ligne(s) d'inventaire import\u00e9e(s). V\u00e9rifiez puis cliquez sur \"Valider l'inventaire\".");
 }catch(e){console.error(e); say('Fichier non lisible ou format invalide.');}
}
function compter(){const L=[];db.art.forEach(a=>{const q=stock(a.id,invL),ec=['r','k','m'].map((c,i)=>{const v=$('i'+c+a.id).value;return v===''?0:Math.round((num(v)-q[i])*1000)/1000});
  [1,-1].forEach(sg=>{const [r,k,m]=ec.map(v=>v*sg>0?v*sg:0);if(r||k||m)L.push({a:a.id,r,k,m,s:sg,l:invL})})});
 if(!L.length)return say('Aucun écart à enregistrer.');creer('Inventaire',L,$('date').value)}
const opt=t=>db.art.filter(a=>a.t==t).map(a=>`<option value="${a.id}">${esc(lib(a))}</option>`).join('');
function setClo(v){db.clo=v;save();say(v?'Clôturé jusqu’au '+v:'Clôture levée.')}
function addF(){const pf=+$('fp').value,a=+$('fa').value,q=num($('fq').value);if(!pf||!a||q<=0)return say('Choisissez le produit, la matière et la quantité.');
 db.f=(db.f||[]).filter(r=>r.pf!=pf||r.a!=a).concat({pf,a,q});logAct('Création/MAJ','Formule',(lib(art(pf))||pf)+' <- '+(lib(art(a))||a)+' : '+q);save();say('');render()}
function delF(pf,a){db.f=db.f.filter(r=>r.pf!=pf||r.a!=a);logAct('Suppression','Formule',(lib(art(pf))||pf)+' <- '+(lib(art(a))||a));save();render()}
function appliquer(){const keep=pKeep(),besoin={};pRead().filter(x=>x.t=='pf').forEach(x=>(db.f||[]).filter(r=>r.pf==x.a).forEach(r=>besoin[r.a]=(besoin[r.a]||0)+(x[un(art(x.a))]||0)*r.q/100));
 if(!Object.keys(besoin).length)return say('Saisissez la quantité du produit fini et créez sa formule.');
 pLines=pLines.filter(l=>l.t!='mp').concat(Object.entries(besoin).map(([a,k])=>({...pNew('mp',+a),l:+($('lieu')?.value??defP()),k:'',[un(art(+a))]:String(Math.round(k*1000)/1000)})));say('');pRerender(keep)}
const vente=x=>(x.pv||0)*(x[x.pu]||0);
function lettres(n){const u=['','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'],d=['','','vingt','trente','quarante','cinquante','soixante','soixante','quatre-vingt','quatre-vingt'];
 const c=(n,fin)=>{if(n<20)return u[n];if(n<100){const t=Math.floor(n/10),r=n%10+(t==7||t==9?10:0);if(!r)return d[t]+(t==8&&fin?'s':'');return d[t]+((r==1||r==11)&&t<8?' et ':'-')+u[r]}
  const h=Math.floor(n/100),r=n%100;return (h>1?u[h]+' ':'')+'cent'+(h>1&&!r&&fin?'s':'')+(r?' '+c(r,fin):'')};
 if(!n)return 'zéro';const M=Math.floor(n/1e6),K=Math.floor(n/1000)%1000,R=n%1000;
 return [M?c(M,true)+' million'+(M>1?'s':''):'',K?(K>1?c(K,false)+' ':'')+'mille':'',R?c(R,true):''].filter(Boolean).join(' ')}
function setInfo(v){db.socInfo=v.trim();save()}
const facturee=id=>(db.fa||[]).find(x=>!x.annulee&&x.bons.includes(id));
let fcl='';
const aFacturer=()=>db.doc.filter(d=>d.type=='Sortie'&&!facturee(d.id));
function creerFacture(){const ids=aFacturer().filter(d=>$('fb'+d.id)?.checked).map(d=>d.id),D=db.doc.filter(d=>ids.includes(d.id)),date=$('fdate').value;
 if(!D.length)return say('Cochez au moins un bon de sortie.');
 if(D.some(d=>d.l.some(x=>!x.pv)))return say('Prix de vente manquant : modifiez le bon de sortie.');
 if(D.some(d=>d.date>date))return say('La facture ne peut pas précéder ses bons.');
 db.fa||=[];if(db.fa.some(x=>x.date>date))return say('Une facture plus récente existe : gardez l’ordre chronologique.');
 const an=date.slice(0,4),n=db.fa.filter(x=>x.date.startsWith(an)).length+1;
 db.fa.push({id:db.n++,num:'FA-'+an+'-'+String(n).padStart(3,'0'),date,client:fcl,bons:ids});save();say('');render()}
function annulerFa(id,b){if(!b.dataset.c){b.dataset.c=1;b.textContent='Confirmer';return}db.fa.find(x=>x.id==id).annulee=true;save();render();say('Facture annulée.',true)}
const totalFa=a=>db.doc.filter(d=>a.bons.includes(d.id)).reduce((n,d)=>n+d.l.reduce((m,x)=>m+vente(x),0),0);
function factureVue(){const libres=aFacturer(),clients=[...new Set(libres.map(d=>d.client||''))];if(!clients.includes(fcl))fcl=clients[0]??'';
 const B=libres.filter(d=>(d.client||'')==fcl);
 return `<section><h3>Nouvelle facture</h3><div class="row">${inp('fdate','Date','date',auj())}<label>Client<select onchange="fcl=this.value;render()">${clients.map(c=>`<option value="${esc(c)}" ${c==fcl?'selected':''}>${esc(c||'(sans client)')}</option>`).join('')}</select></label><button class="p" onclick="creerFacture()">Créer la facture</button></div>`+table(['Bon de sortie','Date','Montant DA','À facturer'],B.map(d=>tr([esc(d.ref),esc(d.date),d.l.every(x=>x.pv)?da(d.l.reduce((n,x)=>n+vente(x),0)):'prix manquant',`<input type="checkbox" id="fb${d.id}" aria-label="Facturer ${esc(d.ref)}">`])))+'</section><section><h3>Factures</h3>'+table(['N°','Date','Client','Montant DA',''],[...(db.fa||[])].reverse().map(a=>tr([esc(a.num),esc(a.date),esc(a.client),a.annulee?'Annulée':da(totalFa(a)),a.annulee?'':btn('Imprimer',`facture(${a.id})`)+' '+btn('Annuler',`annulerFa(${a.id},this)`)])))+'</section>'}
function facture(id){const a=db.fa.find(x=>x.id==id),D=db.doc.filter(x=>a.bons.includes(x.id)),d={client:a.client,date:a.date,l:D.flatMap(x=>x.l)},c=(db.cl||[]).find(x=>x.nom==a.client);
 const nomU={k:'kg',m:'m',r:'unité',c:'cm³'},total=totalFa(a);
 $('print').innerHTML=`<div style="display:flex;justify-content:space-between;border-bottom:3px solid #0b4d27"><div>${logo()}<h2>${esc(db.soc||'')}</h2><p style="white-space:pre-line">${esc(db.socInfo||'')}</p></div><div style="text-align:right"><h2>FACTURE</h2><p>N° ${esc(a.num)} · Date : ${esc(d.date)}<br>Bons de sortie : ${esc(D.map(x=>x.ref).join(', '))}</p></div></div><p><b>Client : ${esc(d.client||'')}</b>${c?CH.slice(1).filter(([,,k])=>c[k]).map(([,l,k])=>'<br>'+l+' : '+esc(c[k])).join(''):''}</p>`+table(['Désignation','Quantité','Prix unitaire DA','Montant DA'],[...d.l.map(x=>tr([esc(lib(art(x.a))+(x.dm?' · Réf. '+mmRef(x.dm)+' · '+mmCm(x.dm).toLocaleString('fr-FR')+' cm³/pièce × '+x.r:'')),f(x[x.pu])+' '+nomU[x.pu],x.pu=='c'?x.pv.toLocaleString('fr-FR',{maximumFractionDigits:6}):da(x.pv),da(vente(x))])),tr(['<b>TOTAL</b>','','','<b>'+da(total)+'</b>'])])+`<p>Arrêtée la présente facture à la somme de : <b>${lettres(Math.floor(Math.round(total*100)/100))} dinars algériens et ${lettres(Math.round(total*100)%100)} centimes</b>.</p><p style="text-align:right;margin-top:40px">Cachet et signature</p>`;window.print()}
function logo(h=60){return db.logo?`<img src="${esc(db.logo)}" alt="Logo" style="height:${h}px">`:''}
function setLogo(f){const i=new Image();i.onload=()=>{const c=document.createElement('canvas'),k=Math.min(1,160/i.height,480/i.width);c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);db.logo=c.toDataURL('image/png');URL.revokeObjectURL(i.src);save();render()};i.onerror=()=>say('Image non lisible.');i.src=URL.createObjectURL(f)}
/* apparence : mode, couleur et contraste, mémorisés sur cet appareil */
const COULEURS={vert:['Vert',150],bleu:['Bleu',215],turquoise:['Turquoise',185],violet:['Violet',265],rose:['Rose',335],rouge:['Rouge bordeaux',355],orange:['Orange',25],marron:['Marron',18,35],gris:['Gris ardoise',215,12]};
let TH={mode:'auto',c:'vert',k:'normal'};try{Object.assign(TH,JSON.parse(localStorage.getItem('themeStock')||'{}'))}catch(e){}
const SOMBRE=matchMedia('(prefers-color-scheme: dark)');
const estSombre=()=>TH.mode=='sombre'||(TH.mode=='auto'&&SOMBRE.matches);
function appliquerTheme(){const[,h,sat=65]=COULEURS[TH.c]||COULEURS.vert,d=estSombre(),F=TH.k=='fort',D=TH.k=='doux',c=(s,l)=>`hsl(${h} ${s}% ${l}%)`,g=Math.min(sat,22);
 const V=d?{bg:c(g,F?3:D?13:8),card:c(g,F?6:D?17:11.5),ink:c(g,F?100:D?84:93),soft:c(g,F?85:D?62:68),line:c(g,F?48:D?24:21),ac:c(Math.min(sat,70),F?70:60),on:c(sat,8),bad:'#ff8d83',side:c(Math.min(sat,45),F?4:D?14:9),th:c(g,F?11:D?21:15)}
  :{bg:c(g,F?94:D?94:96),card:D?c(g,98.5):'#fff',ink:c(g,F?2:D?27:13),soft:c(F?g:12,F?20:D?48:40),line:c(g,F?52:D?91:87),ac:c(sat,F?20:D?37:28),on:'#fff',bad:F?'#8c0f08':'#b3261e',side:c(Math.min(sat,45),F?7:D?22:12),th:c(g,F?91:97)};
 const r=document.documentElement;for(const k in V)r.style.setProperty('--'+k,V[k]);r.style.colorScheme=d?'dark':'light'}
function setTheme(k,v){TH[k]=v;try{localStorage.setItem('themeStock',JSON.stringify(TH))}catch(e){}appliquerTheme();render()}
SOMBRE.addEventListener?.('change',appliquerTheme);appliquerTheme();
let cmdL=[];
const commande=id=>(db.cmd||[]).find(c=>c.id==id);
const livre=(c,a,sauf)=>r3(db.doc.filter(d=>d.type=='Sortie'&&d.cmd==c.id&&d.id!=sauf).reduce((n,d)=>n+d.l.reduce((m,x)=>m+(x.a==a?x[un(art(a))]||0:0),0),0));
function statutCmd(c){if(c.annulee)return 'Annulée';if(c.l.every(x=>livre(c,x.a)>=x.q-.001))return 'Livrée';const s=c.l.some(x=>livre(c,x.a)>0)?'Partielle':'En attente';return c.delai&&c.delai<auj()?s+' (en retard)':s}
function ajouterCmd(){const a=+$('ca_').value,q=num($('cq').value);if(!art(a)||q<=0)return say('Choisissez un article et une quantité positive.');
 const x=cmdL.find(x=>x.a==a);if(x)x.q=r3(x.q+q);else cmdL.push({a,q});majCmd()}
function retirerCmd(i){cmdL.splice(i,1);majCmd()}
function majCmd(){const k={};['cdate','client','cdelai'].forEach(i=>{if($(i))k[i]=$(i).value});say('');render();for(const i in k)$(i).value=k[i]}
function uniteCmd(){const a=art($('ca_')?.value);if(a)$('cu_').textContent=UW[un(a)]}
function enregistrerCmd(){const client=$('client').value,date=$('cdate').value||auj();if(!client)return say('Choisissez le client.');if(!cmdL.length)return say('Ajoutez au moins un article à la commande.');
 db.cmd||=[];const n=db.cmd.reduce((m,c)=>Math.max(m,parseInt(c.ref.slice(3))||0),0)+1;
 db.cmd.push({id:db.n++,ref:'BC-'+String(n).padStart(3,'0'),date,client,delai:$('cdelai').value,l:cmdL});cmdL=[];save();render();say('Commande enregistrée.')}
function annulerCmd(id){const c=commande(id);c.annulee=!c.annulee;save();render()}
function supprimerCmd(id,b){if(db.doc.some(d=>d.cmd==id))return say('Des sorties sont liées à cette commande : annulez-la au lieu de la supprimer.');if(!b.dataset.c){b.dataset.c=1;b.textContent='Confirmer';return}db.cmd=db.cmd.filter(c=>c.id!=id);save();render()}
function livrerCmd(id){const c=commande(id);go('Sortie');if($('cmd')){$('cmd').value=id;$('client').value=c.client;const r=c.l.find(x=>livre(c,x.a)<x.q-.001);if(r){$('a').value=r.a;unites();$('a').dispatchEvent(new Event('change'))}say('Sortie liée à '+c.ref+' : saisissez la quantité livrée et le prix.')}}
function choisirCmd(){const c=commande($('cmd').value);if(c)$('client').value=c.client}
const choixCmd=()=>'<label>Commande<select id="cmd" onchange="choisirCmd()"><option value="">Sans commande</option>'+(db.cmd||[]).filter(c=>!c.annulee&&(c.l.some(x=>livre(c,x.a)<x.q-.001)||db.doc.some(d=>d.id==edit&&d.cmd==c.id))).map(c=>`<option value="${c.id}">${esc(c.ref)} · ${esc(c.client)}</option>`).join('')+'</select></label>';
function imprimerCmd(id){const c=commande(id);$('print').innerHTML=`<div style="display:flex;justify-content:space-between;border-bottom:3px solid #0b4d27">${logo()}<h2>${esc(db.soc||'')}</h2><div style="text-align:right"><h2>Bon de commande</h2><p>N° ${esc(c.ref)} · Date : ${esc(c.date)}</p></div></div><p><b>Client : ${esc(c.client)}</b>${c.delai?'<br>Livraison prévue : '+esc(c.delai):''}</p>`
 +table(['Article','Commandé','Livré','Reste'],c.l.map(x=>{const u=' '+UW[un(art(x.a))],v=livre(c,x.a);return tr([esc(lib(art(x.a))),f(x.q)+u,f(v)+u,f(Math.max(0,r3(x.q-v)))+u])}))+'<p style="display:flex;justify-content:space-between;margin-top:50px"><span>Établi par</span><span>Client</span></p>';window.print()}
function commandesVue(){const L=[...(db.cmd||[])].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
 return `<section><h3>Nouvelle commande client</h3><div class="row">${inp('cdate','Date','date',auj())}${choixCl()}${inp('cdelai','Livraison prévue','date')}</div><div class="row"><label>Article<select id="ca_" onchange="uniteCmd()">${db.art.filter(a=>a.t=='pf').concat(db.art.filter(a=>a.t!='pf')).map(a=>`<option value="${a.id}">${esc(lib(a))}</option>`).join('')}</select></label><label><span>Quantité (<span id="cu_">kg</span>)</span><input id="cq" type="number" step="any" min="0"></label><button onclick="ajouterCmd()">Ajouter la ligne</button></div>`
 +table(['Article','Quantité',''],cmdL.map((x,i)=>tr([esc(lib(art(x.a))),f(x.q)+' '+UW[un(art(x.a))],btn('Retirer',`retirerCmd(${i})`)])))+'<div class="row"><button class="p" onclick="enregistrerCmd()">Enregistrer la commande</button></div></section><section><h3>Suivi des commandes</h3>'
 +table(['N°','Date','Client','Livraison prévue','Commandé / livré / reste','Statut',''],L.map(c=>tr([esc(c.ref),esc(c.date),esc(c.client),esc(c.delai||'-'),c.l.map(x=>{const u=' '+UW[un(art(x.a))],v=livre(c,x.a);return esc(lib(art(x.a)))+' : '+f(x.q)+' / '+f(v)+' / '+f(Math.max(0,r3(x.q-v)))+u}).join('<br>'),statutCmd(c),
   (c.annulee||statutCmd(c)=='Livrée'?'':btn('Livrer',`livrerCmd(${c.id})`)+' ')+btn('Imprimer',`imprimerCmd(${c.id})`)+' '+btn(c.annulee?'Réactiver':'Annuler',`annulerCmd(${c.id})`)+' '+btn('Supprimer',`supprimerCmd(${c.id},this)`)])))+'</section>'}
const stockAt=(id,j,l)=>{const A=aggStock(j),c=l===undefined?A.g.get(id):A.gl.get(id+'|'+l);return c?[c[0],c[1],c[2]]:[0,0,0]};
/* source unique des erreurs et écarts : tableau de bord, bandeau et onglet Contrôle */
function anomalies(force){if(!force&&anomaliesC)return anomaliesC;const R=[],p=(t,m,g)=>R.push([t,m,g]),qu=x=>x[un(art(x.a))]||0;
 db.art.forEach(a=>lieux().forEach(l=>{const q=stock(a.id,l.id);if(q.some(v=>v<-.001))p('Stock négatif',a.nom+' ('+l.nom+')','Stock')}));
 negDates(db.doc).forEach(n=>p('Stock négatif à une date',lib(art(n.a))+' ('+nomL(n.l)+') au '+n.date+' : '+f(n.q)+' '+UW[un(art(n.a))]+' : une sortie est datée avant l’entrée','Historique'));
 db.art.forEach(a=>{const q=stock(a.id)[{r:0,k:1,m:2}[un(a)]],v=sval(a.id);
  if(q>.001&&Math.abs(v)<.005)p('Stock sans valeur',a.nom+' : '+f(q)+' '+UW[un(a)]+' à 0 DA (prix manquant ?)','Stock');
  if(Math.abs(q)<=.001&&Math.abs(v)>=1)p('Valeur sans stock',a.nom+' : '+da(v)+' DA pour une quantité nulle','Stock');
  if(a.min&&q+.0005<a.min)p('Stock sous minimum',a.nom+' : '+f(q)+' '+UW[un(a)]+' < '+f(a.min)+' '+UW[un(a)],'Stock')});
 const refs={};db.doc.forEach(d=>{const n=d.ref+' ('+d.date+')',k=d.type+'|'+String(d.ref).toLowerCase();if(refs[k])p('Référence en double',d.type+' '+d.ref,'Historique');refs[k]=1;
  d.l.forEach(x=>{const a=art(x.a);if(!a)return p('Article supprimé',n,'Historique');if(!qu(x))p('Quantité manquante',n+' : '+a.nom+' sans quantité en '+UW[un(a)],'Historique');if((x.v||0)<0)p('Valeur négative',n+' : '+a.nom,'Historique');
   if(d.type=='Sortie'){if(!x.pv)p('Vente sans prix',n+' : '+a.nom,'Sortie');else if(vente(x)<(x.v||0)-.01)p('Vente sous le coût',n+' : '+a.nom,'Sortie')}});
  if(d.type=='Production'){const s=g=>d.l.filter(x=>g>0?x.s>0:x.s<0).reduce((t,x)=>t+(x.v||0),0);if(voirPrix()&&Math.abs(s(1)-s(-1))>1)p('Valeur de production',n+' : consommé '+da(s(-1))+' DA, obtenu '+da(s(1))+' DA','Historique');
   if(isMx(d)){bilan(d.l,d.nrm||[]).filter(b=>b.net<-.001).forEach(b=>p('Bilan matière',n+' : '+lib(art(b.id))+', les déchets dépassent la consommation','Historique'));d.l.filter(x=>role(x)=='dr'&&x.o&&art(x.o)&&art(x.a)&&un(art(x.a))!=un(art(x.o))).forEach(x=>p('Unité du déchet',n+' : '+lib(art(x.a)),'Historique'))}
   else{const e=-d.l.reduce((t,x)=>t+x.s*(x.k||0),0)-(d.perte||0);if(Math.abs(e)>.01)p('Bilan matière',n+' : écart de '+f(e)+' kg','Historique')}}});
 aRecevoir().forEach(d=>p('Transfert à valider',d.ref+' du '+d.date+' : '+nomL(d.l[0].l)+' → '+nomL(d.att.to),RT));
 ecartsTransit().forEach(e=>{const u=un(art(e.a)),qq=r3(e.q[u]);p('Écart de transfert interne',e.d.ref+' · '+lib(art(e.a))+' : '+f(qq)+' '+UW[u]+' manquant(s) ('+da(qq*cu(e.a))+' DA)',RT)});
 db.doc.filter(d=>d.type=='Inventaire').forEach(d=>{const L=d.l.filter(x=>Math.abs(x.s*(x[un(art(x.a))]||0))>.001||Math.abs(x.s*(x.v||0))>.005);
  if(L.length)p('Écart d’inventaire',d.ref+' du '+d.date+' ('+nomL(L[0].l)+') : '+L.length+' ligne(s), '+da(L.reduce((n,x)=>n+x.s*(x.v||0),0))+' DA','Inventaire')});
 const aV=db.doc.filter(d=>d.al&&!d.vu);if(aV.length)p('Bon à vérifier',aV.length+' bon(s) : '+aV.slice(-6).map(d=>d.ref||d.date).join(', '),'À vérifier');
 (db.cmd||[]).filter(c=>!c.annulee&&c.delai&&c.delai<auj()&&c.l.some(x=>livre(c,x.a)<x.q-.001)).forEach(c=>p('Commande client en retard',c.ref+' · '+c.client+' · prévue le '+c.delai,'Commandes'));
 (db.ach||[]).filter(c=>!c.annulee&&c.delai&&c.delai<auj()&&c.l.some(x=>recuAch(c,x.a)<x.q-.001)).forEach(c=>p('Commande achat en retard',c.ref+' · '+(fourn(c.fr)?.nom||'')+' · prévue le '+c.delai,'Achats'));
 const NF=aFacturer().filter(d=>d.l.every(x=>x.pv));if(NF.length)p('Sortie non facturée',NF.length+' bon(s) pour '+da(NF.reduce((n,d)=>n+d.l.reduce((m,x)=>m+vente(x),0),0))+' DA','Factures');
 if(db.doc.length&&db.exp!=auj())p('Sauvegarde','Aucune exportation de la base aujourd’hui','Fichiers');
 return anomaliesC=R}
let nbA=20;
function signalement(){const A=anomalies();
 return '<section><h3>Signaux d’erreurs et d’écarts ('+A.length+')</h3>'+(A.length?table(['Signal','Détail','Accès'],A.slice(0,nbA).map(([t,m,g])=>tr([esc(t),esc(m),g?btn('Voir',`go('${g}')`):''])))+(A.length>nbA?`<button onclick="nbA+=20;render()">Afficher plus (${A.length-nbA} restants)</button>`:''):'<p><b>Aucune erreur ni écart détecté.</b></p>')+'</section>'}
/* écarts entre transferts internes (ateliers / magasins) et mouvements externes (achats / ventes) */
function ecartsIntExt(){const m=auj().slice(0,7),P=voirPrix(),M=db.doc.filter(d=>d.date.startsWith(m)),dA=v=>P?da(v):'•••';
 const val=(L,f)=>L.reduce((n,x)=>n+f(x),0),att=aRecevoir(),manq=ecartsTransit(),mp=db.art.find(a=>a.t=='mp');
 const iAtt=val(att.flatMap(d=>d.l.filter(x=>x.s>0)),x=>x.v||0);
 const iManq=manq.reduce((n,e)=>n+r3(e.q[un(art(e.a))])*cu(e.a),0);
 const iInvL=db.doc.filter(d=>d.type=='Inventaire'&&d.l.some(x=>Math.abs(x.s*(x.v||0))>.005));
 const iInv=iInvL.reduce((n,d)=>n+d.l.reduce((u,x)=>u+x.s*(x.v||0),0),0);
 const iProd=db.doc.filter(d=>d.type=='Production').reduce((n,d)=>n+(isMx(d)?bilan(d.l,d.nrm||[]).filter(b=>b.u=='k'&&b.net<-.001).reduce((u,b)=>u-b.net,0):Math.abs(d.ecart||0)),0);
 const eAchL=(db.ach||[]).filter(c=>!c.annulee&&c.l.some(x=>recuAch(c,x.a)<x.q-.001));
 const eAch=eAchL.reduce((n,c)=>n+c.l.reduce((u,x)=>u+Math.max(0,r3(x.q-recuAch(c,x.a)))*(x.p||art(x.a).px||0),0),0);
 const eCmd=(db.cmd||[]).filter(c=>!c.annulee).reduce((n,c)=>n+c.l.reduce((u,x)=>u+Math.max(0,r3(x.q-livre(c,x.a))),0),0);
 const eNFL=aFacturer().filter(d=>d.l.every(x=>x.pv)),eNF=eNFL.reduce((n,d)=>n+d.l.reduce((u,x)=>u+vente(x),0),0);
 const eSPL=M.filter(d=>d.type=='Sortie'&&d.l.some(x=>!x.pv)),eSP=eSPL.reduce((n,d)=>n+d.l.reduce((u,x)=>u+(x.v||0),0),0);
 const iTot=iAtt+iManq+Math.abs(iInv)+(mp?iProd*cu(mp.id):0),eTot=eAch+eNF+eSP;
 const card=(l,v)=>`<div>${l}<b>${v}</b></div>`;
 const R=[['Transfert','Interne','Transferts à valider',att.length+' bon(s)',dA(iAtt),RT],
  ['Transfert','Interne','Quantités manquantes à la réception',manq.length+' ligne(s)',dA(iManq),RT],
  ['Inventaire','Interne','Écarts constatés en stock',iInvL.length+' bon(s)',dA(iInv),'Inventaire'],
  ['Production','Interne','Écarts de bilan matière',iProd?f(iProd)+' kg':'-',dA(mp?iProd*cu(mp.id):0),'Historique'],
  ['Achats','Externe','Commandes fournisseur : reste à recevoir',eAchL.length+' commande(s)',dA(eAch),'Achats'],
  ['Ventes','Externe','Sorties non facturées',eNFL.length+' bon(s)',dA(eNF),'Factures'],
  ['Ventes','Externe','Ventes sans prix de vente',eSPL.length+' bon(s)',dA(eSP),'Sortie'],
  ['Commandes','Externe','Commandes clients : reste à livrer',f(eCmd)+' unités / kg / ml','-','Commandes']];
 return '<section><h3>Écarts : transferts internes et mouvements externes</h3><div class="kpi">'
  +card('À régulariser — interne',dA(iTot)+' DA')+card('À régulariser — externe',dA(eTot)+' DA')
  +card('Écart total',dA(iTot+eTot)+' DA')+card('Transferts à valider',att.length)+card('Écarts de réception',manq.length)
  +'</div>'+table(['Origine','Flux','Contrôle','Écart','Valeur DA',''],R.map(([o,f2,t,q,v,g])=>tr([o,f2,t,q,v,btn('Voir',`go('${g}')`)])))+'</section>'}
/* contrôle journalier des opérations, de l'équilibre matière et des stocks */
let jctl='';
const imprControleJour=()=>{$('print').innerHTML=$('cj')?.innerHTML||'';window.print()};
function controleJour(){const j=jctl||jd||auj(),D=db.doc.filter(d=>d.date==j),P=voirPrix(),card=(l,v)=>`<div>${l}<b>${v}</b></div>`;
 const unites=L=>{const o={};L.forEach(x=>{const u=un(art(x.a));if(x[u])o[u]=(o[u]||0)+x[u]});return qTxt(o)};
 const T5=['Réception','Sortie','Transfert','Production','Réemploi','Inventaire'];
 const ops=T5.map(t=>{const B=D.filter(d=>d.type==t),L=B.flatMap(d=>d.l.filter(x=>!d.att||x.s>0)),al=B.filter(d=>d.al&&!d.vu).length;
  return tr([t,B.length,B.length?unites(L):'-',P?da(t=='Sortie'?L.reduce((n,x)=>n+vente(x),0):L.reduce((n,x)=>n+(x.v||0),0))+' DA':'•••',al?'⚠ '+al+' à vérifier':'OK'])});
 const Pd=D.filter(d=>d.type=='Production'),pL=Pd.map(d=>{const q=qtesProd([d]),bad=isMx(d)?bilan(d.l,d.nrm||[]).some(b=>b.net<-.001):Math.abs(d.ecart)>.01;
  return tr([esc(d.ref),esc(SEC[secDe(d)]),qTxt(q.mp),qTxt(q.pf),qTxt(q.dr),qTxt(q.nr),isMx(d)?'-':f(r3(q.mp.k-q.pf.k-q.dr.k-(d.perte||0)))+' kg',bad?'<b style="color:var(--bad)">⚠ Écart</b>':'OK'])});
 const Tf=D.filter(d=>d.type=='Transfert'&&!d.ret),tL=Tf.map(d=>{const u=x=>un(art(x.a)),E=d.l.filter(x=>x.s>0),manq=E.reduce((n,x)=>n+Math.max(0,r3(x[u(x)]-recu(d,x.a))),0);
  return tr([esc(d.ref),esc(trajet(d)),f(E.reduce((n,x)=>n+(x.v||0),0))+' DA',manq?f(manq):'-',esc(statutTr(d))])});
 const neg=negDates(db.doc.filter(d=>d.date<=j)),stkNeg=db.art.filter(a=>lieux().some(l=>stockAt(a.id,j,l.id).some(v=>v<-.001)));
 const bas=db.art.filter(a=>a.min&&stockAt(a.id,j)[IQ[un(a)]]+.0005<a.min);
 const att=aRecevoir().filter(d=>d.date<=j).length,ec=ecartsTransit().filter(e=>e.d.date<=j).length,av=db.doc.filter(d=>d.al&&!d.vu&&d.date<=j).length;
 const stkJ=db.doc.filter(d=>d.date<=j).reduce((n,d)=>n+d.l.reduce((u,x)=>u+x.s*(x.v||0),0),0);
 return `<section id="cj"><h3>Contrôle journalier</h3><div class="row"><label>Jour à contrôler<input type="date" value="${j}" onchange="jctl=this.value;render()"></label><button onclick="imprControleJour()">Imprimer / PDF</button></div>`+
  '<div class="kpi">'+card('Bons du jour',D.length)+card('Réceptions',D.filter(d=>d.type=='Réception').length)+card('Sorties',D.filter(d=>d.type=='Sortie').length)
  +card('Bons de production',Pd.length)+card('Transferts',Tf.length)+card('Stocks négatifs',stkNeg.length+neg.length)
  +card('Sous minimum',bas.length)+card('Transferts à valider',att)+card('Écarts de transit',ec)+card('Valeur du stock',P?da(stkJ)+' DA':'•••')+'</div>'
  +'<h3>Opérations du '+j+'</h3>'+table(['Bon','Bons','Quantités','Valeur DA','Contrôle'],ops)
  +(pL.length?'<h3>Équilibre matière du jour (MP = PF + recyclables + non recyclables)</h3>'+table(['N°','Atelier','Consommé','Produit fini','Recyclable','Non recyclable','Écart kg','Statut'],pL):'')
  +(tL.length?'<h3>Transferts internes du jour</h3>'+table(['N°','De → Vers','Valeur envoyée','Manquant','Statut'],tL):'')
  +'<h3>État des stocks au '+j+'</h3>'+table(['Contrôle','Résultat','Détail'],
   [tr(['Stocks négatifs',stkNeg.length+neg.length,stkNeg.map(a=>a.nom).concat(neg.map(n=>lib(art(n.a))+' au '+n.date)).join(', ')||'Aucun']),
    tr(['Stocks sous minimum',bas.length,bas.map(a=>a.nom+' : '+f(stockAt(a.id,j)[IQ[un(a)]])+' / '+f(a.min)+' '+UW[un(a)]).join(', ')||'Aucun']),
    tr(['Transferts à valider',att,att?aRecevoir().filter(d=>d.date<=j).map(d=>d.ref).join(', '):'Aucun']),
    tr(['Écarts de transfert',ec,ec?ecartsTransit().filter(e=>e.d.date<=j).map(e=>e.d.ref+' : '+lib(art(e.a))).join(', '):'Aucun']),
    tr(['Bons à vérifier',av,av?'Voir l’onglet « À vérifier »':'Aucun'])])+'</section>'}
/* tableau de bord : tous les KPI et analyses de coûts / marges existants */
function tableauKpi(){const m=auj().slice(0,7),du=m+'-01',au=auj(),docs=[...db.doc].sort((a,b)=>a.date.localeCompare(b.date)),dans=d=>d.date>=du&&d.date<=au,P=voirPrix(),V=voirMarge(),A=synthese(m);
 const card=(l,v)=>`<div>${l}<b>${v}</b></div>`,pc=(a,b)=>b?f(r2(a/b*100))+' %':'-',q=qtesProd(docs.filter(d=>d.type=='Production'));
 const det=(titre,R)=>'<details><summary style="cursor:pointer;font-weight:700">'+titre+'</summary>'+grille(sansPrix(R))+'</details>';
 return '<h3>KPI coûts, marges et écarts ('+m+')</h3><div class="kpi">'
  +(V?card('Ventes',da(A.ca)+' DA')+card('Coût des ventes',da(A.co)+' DA')+card('Marge',da(A.marge)+' DA')+card('Taux de marge',pc(A.marge,A.ca)):'')
  +card('Achats / réceptions',da(A.achats)+' DA')+card('Valeur produite',da(A.prod)+' DA')
  +(V?card('Déchets non recyclables',da(A.nr)+' DA'):'')
  +card('Valeur du stock',da(A.stock)+' DA')+card('Produit / consommé',qPc(q.pf,q.mp))
  +card('Déchets recyclables',qTxt(q.dr)+'<br><small>'+qPc(q.dr,q.mp)+'</small>')
  +card('Signalements',anomalies().length)+'</div>'
  +'<section>'+det('Coût de revient et marge par produit fini',analyse('revient',du,au,docs,dans))
  +(V?det('Marge par article (mois en cours)',detailMois(m).M)+'<details><summary style="cursor:pointer;font-weight:700">Comparaison au mètre linéaire (produits finis)</summary>'+blocMetre(m)+'</details>':'')
  +det('Déchets par atelier et par matière',analyse('dechets',du,au,docs,dans))
  +det('Consommation théorique (formule) / réelle',analyse('theo',du,au,docs,dans))
  +det('Rotation et stock dormant / rupture',analyse('rotation',du,au,docs,dans))
  +det('Écarts : inventaires et transferts non reçus',analyse('ecarts',du,au,docs,dans))
  +(P?det('Synthèse financière mensuelle',analyse('flux',du,au,docs,dans))+det('Achats par fournisseur et article',analyse('achats',du,au,docs,dans)):'')
  +det('Semi-finis : produit, consommé, vendu, stock',analyse('semi',du,au,docs,dans))+'</section>'}
/* contrôle journalier d'un emplacement depuis son tableau de bord */
function controleLieu(id){const j=jctl||jd||auj(),D=db.doc.filter(d=>d.date==j&&concerne(d)),bas=db.art.filter(a=>a.min&&stockAt(a.id,j,id)[IQ[un(a)]]+.0005<a.min),neg=db.art.filter(a=>stockAt(a.id,j,id).some(v=>v<-.001));
 return '<section><h3>Contrôle journalier de '+esc(nomL(id))+' ('+j+')</h3>'+table(['Contrôle','Résultat'],
  [tr(['Bons du jour',D.length+' bon(s)']),tr(['Stocks négatifs',neg.length?neg.map(a=>a.nom).join(', '):'Aucun']),
   tr(['Stocks sous minimum',bas.length?bas.map(a=>a.nom).join(', '):'Aucun']),
   tr(['Transferts à valider',db.doc.filter(d=>enAttente(d)&&d.att.to==id).length]),
   tr(['Écarts de transfert',ecartsTransit().filter(e=>e.d.att.to==id||e.d.l[0].l==id).length])])+'</section>'}
function controles(){const A=anomalies();
 return '<section><h3>Contrôle de cohérence</h3><p>'+(A.length?A.length+' point(s) à regarder.':'<b>Aucune anomalie détectée.</b>')+' Ce contrôle ne modifie rien.</p>'+(A.length?table(['Contrôle','Détail','Accès'],A.map(([t,m,g])=>tr([t,esc(m),g?btn('Voir',`go('${g}')`):'']))):'')+'</section>'+ecartsIntExt()+controleJour()}
function apparence(){const b=(k,v,n,x='')=>`<button class="${TH[k]==v?'p':''}" aria-pressed="${TH[k]==v}" onclick="setTheme('${k}','${v}')">${x}${n}</button>`;
 return '<section><h3>Mode</h3><div class="row">'+b('mode','auto','Automatique')+b('mode','clair','Clair')+b('mode','sombre','Sombre')+'</div><h3>Couleur</h3><div class="row">'+Object.entries(COULEURS).map(([v,[n,h,sat=65]])=>b('c',v,n,`<span style="display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:8px;vertical-align:-2px;border:1px solid #fff;background:hsl(${h} ${sat}% 42%)"></span>`)).join('')+'</div><h3>Contraste</h3><div class="row">'+b('k','doux','Doux')+b('k','normal','Normal')+b('k','fort','Fort')+'</div><p>Le choix est enregistré sur cet appareil uniquement.</p></section>'}
/* référence article : attribuée automatiquement, modifiable */
const PREF={mp:'MP',pf:'PF',sf:'SF',dr:'DR'};
const lib=a=>!a?'':a.rf?a.rf+' · '+a.nom:a.nom;
function majRef(){const M={};db.art.forEach(a=>{const [p,n]=String(a.rf||'').split('-');if(+n)M[p]=Math.max(M[p]||0,+n)});db.art.forEach(a=>{if(!a.rf){const p=PREF[a.sf?'sf':a.t]||'AR';M[p]=(M[p]||0)+1;a.rf=p+'-'+String(M[p]).padStart(4,'0')}})}
const trouveArt=v=>{const s=String(v??'').trim().toLowerCase();return s?db.art.find(a=>a.rf?.toLowerCase()==s)||db.art.find(a=>a.nom.toLowerCase()==s||lib(a).toLowerCase()==s):undefined};
function render(){
 majRef();
 docVer++;anomaliesC=null;
 if(mesL()){if(vu===''||!aMoi(vu))vu=String(monAt());if(!aMoi(invL))invL=monAt();if(!autorise(tab))tab=RT}
 const _appTitle=_ACFG.title||(db.soc||'Stock et production'); document.querySelector('h1').innerHTML=logo(36)+esc(_appTitle)+'<small>'+esc(tab=='Production'?SEC[sec]:LIB[tab]||tab)+(_ACFG.unit?' · '+esc(_ACFG.unit):'')+(moi&&!_ACFG.unit?' - '+esc(moi.nom):'')+'</small>';
 if(NET&&!moi){$('nav').innerHTML='';$('app').innerHTML=`<section><h2>Connexion</h2><div class="row">${inp('login','Nom','text')}${inp('mdp','Mot de passe','password')}<button class="p" onclick="connecter()">Se connecter</button></div><p>Premier lancement : sur le PC principal, saisissez le nom et le mot de passe (8 caractères minimum) de l’administrateur.</p></section>`;return}
  const _NAV_ALL=[['Accueil',['Tableau de bord']],['Achats',['Fournisseurs','Achats','Réception']],['Production',Object.entries(SEC).filter(([k])=>k!='cb'&&k!='ct').map(([,n])=>n)],['Transferts',['Transfert',RT]],['Ventes',['Clients','Commandes','Sortie','Factures']],['Stock',['Stock','Inventaire','Réemploi','Journal','Historique','À vérifier','Contrôle']],['Rapports',['Rapport mensuel','États']],['Paramètres',['Articles','Ateliers','Formules','Fichiers','Apparence',"Actions history"]]];
 const _NAV_GROUPS=_APP_MODULES?_NAV_ALL.map(([g,L])=>[g,L.filter(t=>_APP_MODULES.has(t)||(Object.values(SEC).includes(t)&&_APP_MODULES.has('Production')))]).filter(([,L])=>L.length):_NAV_ALL;
 $('nav').innerHTML=_NAV_GROUPS.map(([g,L])=>{const v=L.filter(t=>autorise(t)&&ouvert(Object.values(SEC).includes(t)?'Production':t));return v.length?`<div><small>${g}</small>`+v.map(t=>`<button class="${t==(tab=='Production'?SEC[sec]:tab)?'on':''}" onclick="go('${t}')">${LIB[t]||t}</button>`).join('')+'</div>':''}).join('')+(NET&&moi.admin?'<button onclick="voirComptes()">Utilisateurs</button>':'')+(NET?'<button onclick="go(\'Mon compte\')">Mot de passe</button><button onclick="deconnecter()">Déconnexion</button>':'');

 if(_APP_MODULES){
  const _allow=t=>_APP_MODULES.has(t)||(Object.values(SEC).includes(t)&&_APP_MODULES.has('Production'))||t==='Mon compte';
  if(!_allow(tab) && !(tab==='Production'&&_APP_MODULES.has('Production'))){
   const _first=_NAV_GROUPS.flatMap(g=>g[1]).find(t=>autorise(t)&&ouvert(Object.values(SEC).includes(t)?'Production':t));
   if(_first){ const k=Object.keys(SEC).find(k=>SEC[k]===_first); if(k){sec=k;tab='Production';pLines=pDef();pNR=[{uid:'nr1',k:''}];} else {tab=_first; lines=[];} }
  }
 } let h=ouvert(tab)&&tab!='Aucun accès'?'':'<section>Aucun accès : demandez vos droits à l’administrateur.</section>';if(h){$('app').innerHTML=h;return}
 if(tab=='Tableau de bord')h=tableau();
 if(tab=='Apparence')h=apparence();
 if(tab=='Fournisseurs')h=frVue();
 if(tab=='Achats')h=achatsVue();
 if(tab==RT)h=recevoirVue();
 if(tab=='Contrôle')h=controles();
 if(tab=='Commandes')h=commandesVue();
 if(tab=='Clients')h=`<section><h3>Fiche client</h3><div class="row">${CH.map(([i,l])=>inp(i,l,'text')).join('')}<button class="p" onclick="addCl()">Enregistrer le client</button></div><div class="row" style="margin-top:8px"><button onclick="exporterTab('Clients','xlsx')">Exporter Excel</button><button onclick="exporterTab('Clients','csv')">Exporter CSV</button><label>Importer (Excel/CSV)<input type="file" accept=".xlsx,.xls,.csv" onchange="importerTab('Clients',this.files[0]);this.value=''"></label></div><p class="muted">Colonnes attendues : Client ID, Raison sociale, Adresse, Téléphone, RC, NIF, NIS, AI.</p></section><section>`+table(['Client ID','Client','Adresse','Téléphone','RC','NIF','Bons','Valeur sorties DA',''],(db.cl||[]).map(c=>{const D=db.doc.filter(d=>d.type=='Sortie'&&d.client==c.nom);return tr([...['cid','nom','adr','tel','rc','nif'].map(k=>esc(c[k]||'')),D.length,da(D.reduce((n,d)=>n+d.l.reduce((m,x)=>m+(x.v||0),0),0)),btn('Modifier',`modCl(${c.id})`)+' '+btn('Supprimer',`delCl(${c.id},this)`)])}))+'</section>';
 if(tab=='Réemploi')h=`<section><h3>Réintégrer un déchet recyclé en matière première</h3><div class="row">${inp('date','Date','date',auj())}<label>Déchet recyclé<select id="ra" onchange="reUnite()">${opt('dr')}</select></label><label>Devient la matière<select id="rb">${opt('mp')}</select></label><label><span>Quantité (<span id="ru">kg</span>)</span><input id="rk" type="number" step="any" min="0"></label>${choix('rl','Emplacement',defL())}<button class="p" onclick="reemployer()">Valider</button></div></section>`+derniers('Réemploi');
 if(tab=='Inventaire')h=`<section><div class="row">${inp('date','Date','date',auj())}<label>Emplacement<select onchange="invL=+this.value;render()">${optL(invL)}</select></label></div><div class="row" style="margin-top:8px"><button onclick="exporterInventaire()">Exporter inventaire / comparaison (Excel)</button><label>Importer inventaire (Excel/CSV)<input type="file" accept=".xlsx,.xls,.csv" onchange="importerInventaire(this.files[0]);this.value=''"></label><button onclick="imprimerComptage()">Feuille de comptage</button><button onclick="exporterHistoriqueInventaires()">Exporter historique inventaires (Excel)</button></div><p>Saisissez les quantit\u00e9s compt\u00e9es (vide = pas d'\u00e9cart). Vous pouvez aussi exporter la feuille, la remplir sous Excel, puis l'importer.</p>`+table(['Article','Th\u00e9orique (u / kg / m)','Unit\u00e9s compt\u00e9es','Kg compt\u00e9s','M\u00e8tres compt\u00e9s'],db.art.map(a=>tr([esc(lib(a)),stock(a.id,invL).map(f).join(' / '),...['r','k','m'].map(c=>`<input type="number" min="0" step="any" id="i${c}${a.id}">`)])))+'<button class="p" onclick="compter()">Valider l\'inventaire</button></section>';
 if(tab=='Formules')h=`<section><h3>Formule : quantité de matière pour 100 unités de produit fini (chaque article dans son unité : kg, ml ou unité)</h3><div class="row"><label>Produit fini<select id="fp">${opt('pf')}</select></label><label>Matière<select id="fa">${opt('mp')}</select></label>${inp('fq','Quantité pour 100')}<button class="p" onclick="addF()">Enregistrer</button></div><div class="row" style="margin-top:8px"><button onclick="exporterTab('Formules','xlsx')">Exporter Excel</button><button onclick="exporterTab('Formules','csv')">Exporter CSV</button><label>Importer (Excel/CSV)<input type="file" accept=".xlsx,.xls,.csv" onchange="importerTab('Formules',this.files[0]);this.value=''"></label></div><p class="muted">Colonnes attendues : Produit fini, Matière, Kg pour 100 kg (les articles doivent déjà exister ; la colonne « Kg pour 100 kg » contient la quantité dans l’unité de chaque article).</p></section><section>`+table(['Produit fini','Matière','Quantité pour 100',''],(db.f||[]).map(r=>tr([esc(lib(art(r.pf))||'?'),esc(lib(art(r.a))||'?'),f(r.q)+' '+UW[un(art(r.a)||{})]+' pour 100 '+UW[un(art(r.pf)||{})],btn('Supprimer',`delF(${r.pf},${r.a})`)])))+'</section>';
 if(tab=='Factures')h=factureVue();
 if(tab=='Stock')h='<section><div class="row"><label>Lieu<select onchange="vu=this.value;render()"><option value="">Tous</option>'+lieux().map(a=>`<option value="${a.id}" ${String(a.id)===vu?'selected':''}>${esc(lib(a))}</option>`).join('')+'</select></label><button onclick="exporterTab(\'Stock\',\'xlsx\')">Exporter Excel</button><button onclick="exporterTab(\'Stock\',\'csv\')">Exporter CSV</button><label>Importer (Excel/CSV)<input type="file" accept=".xlsx,.xls,.csv" onchange="importerTab(\'Stock\',this.files[0]);this.value=\'\'"></label></div><p class="muted">Import Stock : colonnes attendues (Article, Unités, Kg, Mètres lin., Prix unitaire DA). Les lignes sont chargées dans un bon de réception à valider.</p></section>'+stockVue();
 if(tab=='États')h=`<section><div class="row"><label>État<select id="et" onchange="majEtat()">${Object.entries(ETATS).filter(([k])=>(voirMarge()||!/^marge/.test(k))&&(voirPrix()||k!='flux')).map(([k,v])=>`<option value="${k}" ${k==eq.et?'selected':''}>${v}</option>`).join('')}</select></label>${inp('du','Du','date',eq.du)}${inp('au','Au','date',eq.au)}<button class="p" onclick="majEtat()">Afficher</button><button onclick="etatXl()">Excel</button><button onclick="etatPdf()">Imprimer / PDF</button></div></section><section>${etatHtml()}</section>`;
 if(tab=='Utilisateurs')h=`<section><h2>Opérateurs</h2><div class="row">${inp('un','Nom','text')}${inp('um','Mot de passe','password')}${[['Ce qu’il fait',0],['Ce qu’il voit',1]].map(([titre,n])=>`<fieldset><legend>${titre}</legend>${Object.entries(RIGHTS).filter(([k])=>+k.startsWith('v_')==n).map(([k,v])=>`<label>${v.replace('Voir : ','')}<input type="checkbox" id="d_${k}"></label>`).join('')}</fieldset>`).join('')}${formAcc()}<label>Administrateur<input type="checkbox" id="ua"></label><button class="p" onclick="ajouterCompte()">Enregistrer</button></div><p>Même nom : mise à jour des droits (mot de passe vide = inchangé).</p>`+table(['Nom','Droits',''],comptes.map((c,i)=>tr([esc(c.nom),c.admin?'Administrateur':c.droits.map(d=>RIGHTS[d]).join(', '),`<button onclick="compte({nom:comptes[${i}].nom,supprimer:1})">Supprimer</button> `+btn('Modifier',`modCompte(${i})`)])))+'</section>';
 if(tab=="Actions history")h='<section><h2>Actions history</h2><p class="muted">Historique des actions CUD (création / modification / suppression). Les lectures ne sont pas enregistrées.</p><div class="row"><button onclick="exporterTab(\'Actions history\',\'xlsx\')">Exporter Excel</button><button onclick="exporterTab(\'Actions history\',\'csv\')">Exporter CSV</button><button onclick="if(confirm(\'Vider l\\\'historique des actions ?\')){db.log=[];save();render();}">Vider</button></div></section><section>'+table(['Date','Utilisateur','Action','Élément','Détail'],(db.log||[]).slice(0,500).map(x=>tr([esc(x.date||''),esc(x.user||''),esc(x.action||''),esc(x.entite||''),esc(x.detail||'')])) )+(((db.log||[]).length>500)?'<p class="muted">Affichage limité aux 500 dernières actions.</p>':'')+'</section>';
 if(tab=='Fichiers')h=`<section><label>Clôturer la période jusqu’au<input type="date" value="${db.clo||''}" onchange="setClo(this.value)"></label></section><section><label>Logo (en-tête et bons imprimés)<input type="file" accept="image/*" onchange="setLogo(this.files[0])"></label></section><section><label>Nom de votre société (imprimé sur les bons)<input value="${esc(db.soc||'')}" onchange="setSoc(this.value)"></label><label>Adresse, téléphone, RC, NIF, NIS, AI (imprimés sur la facture)<textarea rows="5" onchange="setInfo(this.value)">${esc(db.socInfo||'')}</textarea></label></section><section><h2>Exporter</h2><div class="row"><label>Contenu<select id="quoi"><option>Stock</option><option>Mouvements</option><option>Articles</option><option>Clients</option><option>Ateliers</option><option>Formules</option></select></label><button onclick="xl('xlsx')">Excel</button><button onclick="xl('csv')">CSV</button><button onclick="word()">Word</button><button onclick="pdf()">PDF</button></div><h2>Importer (Excel ou CSV)</h2><p>Utilisez un fichier Excel/CSV avec les mêmes colonnes que l'export de l'onglet (Articles, Clients, Ateliers, Formules ou Stock). Le format Stock importe les lignes dans un bon de réception à valider.</p><input type="file" accept=".xlsx,.xls,.csv" onchange="imp(this.files[0]);this.value=''"><h2>Base de données</h2>${NET?'':`<p><button class="p" onclick="activerAuto()">Sauvegarde automatique (10 min)</button> ${fichier?'Activée : '+esc(fichier.name):'Non activée'}</p>`}<div class="row"><button onclick="exporter()">Exporter la base</button><label>Importer la base (remplace tout)<input type="file" accept=".json,.gz" onchange="importer(this.files[0])"></label></div></section>`;
 if(tab=='Ateliers')h=`<section><h3>Ateliers et magasins</h3><div class="row">${inp('an',"Nom de l'atelier / magasin",'text')}<button class="p" onclick="addAt()">Enregistrer</button>${manqueAt().length?`<button onclick="creerAteliers()">Cr\u00e9er les ateliers manquants (${manqueAt().length})</button>`:''}${manqueMag().length?`<button onclick="creerMagasins()">Cr\u00e9er les magasins par d\u00e9faut (${manqueMag().length})</button>`:''}<button onclick="creerMagasinsAtelier()">Cr\u00e9er magasin PF et MP par atelier</button></div><div class="row" style="margin-top:8px"><button onclick="exporterTab('Ateliers','xlsx')">Exporter Excel</button><button onclick="exporterTab('Ateliers','csv')">Exporter CSV</button><label>Importer (Excel/CSV)<input type="file" accept=".xlsx,.xls,.csv" onchange="importerTab('Ateliers',this.files[0]);this.value=''"></label></div><p class="muted">Cr\u00e9ez ou modifiez un atelier ou un magasin, puis enregistrez. Le bouton \u00ab Cr\u00e9er magasin PF et MP par atelier \u00bb ajoute automatiquement un magasin mati\u00e8re premi\u00e8re et un magasin produit fini pour chaque atelier.</p>`+table(['Nom','Type','Valeur du stock DA',''],(db.at||[]).map(t=>tr([esc(t.nom),estMag(t.id)?'Magasin':'Atelier',da(db.art.reduce((n,a)=>n+stock(a.id,t.id)[{r:0,k:1,m:2}[un(a)]]*cu(a.id),0)),btn('Supprimer',`delAt(${t.id},this)`)+' '+btn('Modifier',`modAtelier(${t.id})`)])))+'</section>';
 if(tab=='Articles')h=`<section><div class="row">${inp('refa','Référence (vide = automatique)','text')}${inp('nom','Désignation','text')}<label>Type<select id="t">${Object.entries(T).map(([k,v])=>`<option value=\"${k}\">${v}</option>`).join('')}<option value="sf">Produit semi-fini</option></select></label><label>Atelier qui le produit<select id="sec">${Object.entries(SEC).map(([k,v])=>`<option value=\"${k}\">${v}</option>`).join('')}</select></label>${inp('pk','Kg par unité')}${inp('pm','Mètres par unité')}<label>Unité de mesure<select id="u">${Object.entries(U).map(([k,v])=>`<option value=\"${k}\">${v}</option>`).join('')}</select></label>${inp('px','Prix unitaire DA')}${inp('mini','Stock minimum (dans l’unité de l’article)')}<label><input type="checkbox" id="mlp"> Mètre linéaire pur (valorisé au mètre)</label><button class="p" onclick="addArt()">Enregistrer l’article</button></div><div class="row" style="margin-top:8px"><button onclick="exporterTab('Articles','xlsx')">Exporter Excel</button><button onclick="exporterTab('Articles','csv')">Exporter CSV</button><label>Importer (Excel/CSV)<input type="file" accept=".xlsx,.xls,.csv" onchange="importerTab('Articles',this.files[0]);this.value=''"></label></div><p class="muted">Colonnes attendues : Désignation, Type, Atelier (produit fini), Kg par unité, Mètres par unité, Valorisé par, Prix unitaire DA, Stock minimum kg.</p>`+table(['Référence','Désignation','Type','Unité de mesure','Kg/unité','M/unité','Prix DA',''],db.art.map(a=>tr([esc(a.rf),esc(a.nom),typeNom(a),choixUnite(a),f(a.pk),f(a.pm),`<input type=\"number\" step=\"any\" min=\"0\" value=\"${a.px||0}\" onchange=\"setPx(${a.id},this.value)\"> / ${U[un(a)]}`,btn('Supprimer',`delArt(${a.id},this)`)+' '+btn('Modifier',`modArt(${a.id})`)])))+'</section>';
 if(['Réception','Sortie','Transfert'].includes(tab)){
  h=`<section>${tab=='Transfert'?'<h3>Bon de transfert interne</h3>':''}<div class="row">${inp('date','Date','date',new Date().toLocaleDateString('en-CA'))}${inp('ref','Référence du bon','text')}${tab=='Sortie'?choixCl()+choixCmd():''}${tab=='Réception'?choixFr():''}</div>
  <div class="row"><label>Article<select id="a" onchange="unites();conv()">${db.art.map(a=>`<option value="${a.id}">${esc(lib(a))} (${T[a.t]})</option>`).join('')}</select></label>${inp('r','Unités').replace('>',' >').replace('<input','<input oninput="conv()"')}${inp('k','Kg réels')}${inp('m','Mètres lin.')}${tab=='Réception'?inp('p','Prix unitaire DA (vide = fiche)')+'<label>Prix par<select id="pu"><option value="k">kg</option><option value="m">mètre</option><option value="r">unité</option></select></label>':''}${tab=='Sortie'?inp('pv','Prix de vente DA')+'<label>Prix par<select id="pu"><option value="k">kg</option><option value="m">mètre</option><option value="r">unité</option></select></label>':''}${choix('el',tab=='Réception'?'Entrée dans':'Sortie de',0)}${tab=='Transfert'?choix('ev','Entrée dans',defL()):''}<button onclick="addLine()">Ajouter la ligne</button></div>`
  +(valoriser(lines,tab),table(['Article','Mouvement','Unités','Kg','M','Valeur DA',...(tab=='Sortie'?['Vente DA']:[]),tab=='Réception'?'Entrée dans':'Sortie de',...(tab=='Transfert'?['Entrée dans']:[]),''],lines.map((x,i)=>tr([esc(lib(art(x.a))),tab=='Transfert'?'Transfert':x.s>0?'Entrée':'Sortie',f(x.r),f(x.k),f(x.m),da(x.v),...(tab=='Sortie'?[da(vente(x))]:[]),`<select aria-label="Emplacement" onchange="majLigne(${i},'l',this.value)">${optL(x.l)}</select>`,...(tab=='Transfert'?[`<select aria-label="Destination" onchange="majLigne(${i},'to',this.value)">${optL(x.to)}</select>`]:[]),`<button onclick="lines.splice(${i},1);redraw()">Supprimer</button> `+btn('Modifier',`modLigne(${i})`)]))))
  +`<div class="row"><button class="p" onclick="valider()">Valider le bon</button></div></section>`;
 }
 if(tab=='Production'){
  ajusterDR();
  const secW=mixte();
  const ro='readonly tabindex="-1" style="background:#eef3ee;color:#55695c"';
  const opts=(t,sel,o)=>cand(t).filter(a=>!o||a.id==sel||un(a)==un(o)).map(a=>`<option value="${a.id}" ${a.id==sel?'selected':''}>${esc(lib(a))}</option>`).join('');
  const sec=(t,titre,addLabel)=>{
    const ls=pLines.filter(x=>x.t==t);
    const rows=ls.map((x,i)=>tr([...(t=='dr'?[`<select id="o_${x.uid}" aria-label="Matière d’origine" onchange="pSetOrig('${x.uid}',this.value)">${pLines.filter(l=>l.t=='mp').map(l=>`<option value="${l.a}" ${l.a==pOrig(x)?'selected':''}>Issu de : ${esc(lib(art(l.a)))}</option>`).join('')}</select>`]:[]),`<select id="a_${x.uid}" onchange="pSetArt('${x.uid}',this.value)">${opts(t,x.a,t=='dr'&&secW?art(pOrig(x)):null)}</select>`,
      `<input type="number" min="0" step="any" id="r_${x.uid}" value="${esc(x.r||'')}">`,
      `<input type="number" min="0" step="any" id="k_${x.uid}" value="${esc(x.k)}" oninput="pCalc()">`,
      `<input type="number" min="0" step="any" id="m_${x.uid}" value="${esc(x.m||'')}">`,
      `<output id="v_${x.uid}"></output>`,
      `<select id="e_${x.uid}" aria-label="Emplacement" onchange="pCalc()">${optL(x.l)}</select>`,
      `<button onclick="pDel('${x.uid}')">Supprimer (-)</button>`]));
    const total=ls.reduce((s,x)=>s+num(x.k),0);
    const totalId=t==='pf'?'totPF':t==='mp'?'totMP':'totDR';
    return '<h3>'+titre+'</h3>'+table([...(t=='dr'?['Origine']:[]),'Article','Unités','Kg','Mètres lin.','Valeur DA',t=='mp'?'Sortie de':'Entrée dans',''],rows)+(secW?'<div>':`<div class="row"><b>Total : <span id="${totalId}">${f(total)}</span> kg`)+(secW?'':'')+`${secW?'</div>':'</b></div>'}<div class="row"><button onclick="pAdd('${t}')">${addLabel}</button></div>`;
  };
  const nrRows=pNR.map((x,i)=>tr([`<input type="number" min="0" step="any" id="nr_${x.uid}" value="${esc(x.k)}" oninput="pCalc()" aria-label="Non recyclable ${i+1}">`,`<button onclick="pDelNR('${x.uid}')">Supprimer (-)</button>`]));
  const nrTotal=pNrTotal();
  const totalPF=pLines.filter(x=>x.t=='pf').reduce((s,x)=>s+num(x.k),0);
  const totalDR=pLines.filter(x=>x.t=='dr').reduce((s,x)=>s+num(x.k),0);
  const totalMP=pLines.filter(x=>x.t=='mp').reduce((s,x)=>s+num(x.k),0);
  const req=totalPF+totalDR+nrTotal; const diff=totalMP-req;
  h=`<section><h2>Bon de production</h2><div class="row">${inp('date','Date','date',new Date().toLocaleDateString('en-CA'))}${inp('ref','Référence du bon','text')}${choix('lieu','Emplacement pour toutes les lignes',defP(),'onchange="pTous(this.value)"')}<button onclick="appliquer()">Proposer selon la formule</button></div>
  <p><b>Saisie :</b> entrez les quantités manuellement dans chaque ligne. Les totaux sont calculés automatiquement.</p>`
  +sec('pf','Produit fini (entrée)','Ajouter un produit fini (+)')
  +sec('mp','Matière première consommée (sortie)','Ajouter une matière première (+)')
  +sec('dr','Déchets recyclables','Ajouter une ligne déchet recyclable (+)')+aideDR()
  +(secW?'<h3>Déchets non recyclables (par matière, dans son unité)</h3>'+table(['Matière','Quantité non recyclable'],pLines.filter(x=>x.t=='mp').map(x=>tr([esc(lib(art(x.a)))+' ('+UW[un(art(x.a))]+')',`<input type="number" min="0" step="any" id="n_${x.uid}" value="${esc(x.nr||'')}" oninput="pCalc()">`])))+'<h3>Bilan par matière</h3><div id="bil"></div>':'<h3>Déchets non recyclables</h3>'+table(['Kg',''],nrRows)+`<div class="row"><b>Total : <span id="totNR">${f(nrTotal)}</span> kg</b></div><div class="row"><button onclick="pAddNR()">Ajouter une ligne non recyclable (+)</button></div>`
  +`<div class="row" id="balanceBox" style="padding:10px;border:1px solid #dbe6dd;border-radius:8px;background:#f7faf7"><b>Equilibre matiere :</b>&nbsp; Requis (PF + recyclables + non recyclables) = <span id="reqTot">${f(req)}</span> kg &nbsp;|&nbsp; MP total = <span id="mpTot">${f(totalMP)}</span> kg &nbsp;|&nbsp; Ecart = <span id="diffTot" style="font-weight:700;color:${Math.abs(diff)<.001?'#137a3c':'#b3261e'}">${f(diff)}</span> kg</div>`
  )+`<div class="row"><button class="p" onclick="bonProd()">Valider le bon</button></div></section>`;
 }
 if(tab=='Historique')h=histoVue();
 if(tab=='Journal')h=journal();
 if(tab=='Rapport mensuel')h=rapport();
 if(tab=='À vérifier')h=aVoir();
 if(tab=='Mon compte')h=`<section><h3>Changer mon mot de passe</h3><div class="row">${inp('n0','Ancien','password')}${inp('n1','Nouveau','password')}${inp('n2','Répéter le nouveau','password')}<button class="p" onclick="changerMdp()">Changer</button></div></section>`;
 if(tab=='Production'&&!cand('pf').length)h='<section><b>Aucun produit pour « '+SEC[sec]+' ».</b> Créez d’abord ses articles dans Articles : Type « Produit fini », Atelier « '+SEC[sec]+' ».</section>'+h;
 if(['Réception','Sortie','Transfert','Production'].includes(tab))h='<section><button onclick="repeter()">⟳ Répéter le dernier bon</button></section>'+h;
 if(TITRES[tab])h+=derniers(tab);
 $('app').innerHTML=h;unites();verrouLieu();majAlerte();if(mesL()&&(tab=='Stock'||tab=='Inventaire'))[...($('app').querySelector('select')?.options||[])].filter(o=>o.value===''||!aMoi(o.value)).forEach(o=>o.remove());if(tab=='Commandes')uniteCmd();if(tab=='Achats')uniteAch();if(tab=='Réception')[...($('el')?.options||[])].filter(o=>!estMag(o.value)).forEach(o=>o.remove());if(tab=='Réemploi')reUnite();
}
function pKeep(){const keep={};['date','ref','lieu'].forEach(i=>{if($(i))keep[i]=$(i).value}); pSync(); return keep}
function pRerender(keep){render(); Object.keys(keep||{}).forEach(i=>{if($(i))$(i).value=keep[i]}); pCalc();}
function redraw(){const keep={};['date','ref','lieu','el','ev','client','cmd','fr','ach'].forEach(i=>{if($(i))keep[i]=$(i).value}); if(tab==='Production'){pSync(); render(); Object.keys(keep).forEach(i=>{if($(i))$(i).value=keep[i]}); pCalc(); return;} render(); ['date','ref','el','ev','client','cmd','fr','ach'].forEach(i=>{if($(i)&&keep[i]!==undefined)$(i).value=keep[i]});}
function conv(){const a=art($('a').value),r=num($('r').value);if(a&&r){if(a.pk)$('k').value=+(r*a.pk).toFixed(3);if(a.pm)$('m').value=+(r*a.pm).toFixed(3)}}
function pSetArt(uid,val){const x=pLines.find(l=>String(l.uid)===String(uid));if(x){if(x.t=='mp')pLines.forEach(l=>{if(l.t=='dr'&&l.o==x.a)l.o=+val});x.a=+val;x.r=x.k=x.m='';['r','k','m'].forEach(c=>{const e=$(c+'_'+uid);if(e)e.value=''});redraw();}}
function pAdd(t){const a=cand(t).find(x=>!pLines.some(l=>l.t==t&&l.a==x.id))||cand(t)[0];if(!a)return say('Aucun article de ce type.');const keep=pKeep();pLines.push({...pNew(t,a.id),l:+($('lieu')?.value??defP())});pRerender(keep);}
function pDel(uid){const x=pLines.find(l=>String(l.uid)===String(uid));if(!x)return;const same=pLines.filter(l=>l.t==x.t);if(same.length<=1)return say('Impossible de supprimer la derniere ligne.');const keep=pKeep();pLines=pLines.filter(l=>String(l.uid)!==String(uid));pRerender(keep);}
function pAddNR(){const keep=pKeep();pNR.push({uid:Date.now()+Math.random(),k:''});pRerender(keep);}
function pDelNR(uid){if(pNR.length<=1){pNR[0].k=''; const el=$('nr_'+pNR[0].uid); if(el) el.value=''; pCalc(); return;} const keep=pKeep();pNR=pNR.filter(x=>String(x.uid)!==String(uid));pRerender(keep);}
function pSync(){pLines.forEach(x=>{const sel=$('a_'+x.uid);if(sel)x.a=+sel.value;const a=art(x.a),u=a?un(a):'k',e=$(u+'_'+x.uid);if(e)x[u]=e.value;const n=$('n_'+x.uid);if(n)x.nr=n.value;const o=$('o_'+x.uid);if(o)x.o=+o.value;const l=$('e_'+x.uid);if(l)x.l=+l.value;});pNR.forEach(x=>{const k=$('nr_'+x.uid);if(k)x.k=k.value;});}
 function pCalc(){
 pSync();
 const pfs=pLines.filter(x=>x.t=='pf'),mps=pLines.filter(x=>x.t=='mp'),drs=pLines.filter(x=>x.t=='dr');
 const totalPF=pfs.reduce((s,x)=>s+kgL(x),0), totalMP=mps.reduce((s,x)=>s+kgL(x),0), totalDR=drs.reduce((s,x)=>s+kgL(x),0), totalNR=pNrTotal();
 const req=totalPF+totalDR+totalNR, diff=totalMP-req;
 const setT=(id,v)=>{const e=$(id); if(e)e.textContent=f(v);};
 setT('totPF',totalPF); setT('totMP',totalMP); setT('totDR',totalDR); setT('totNR',totalNR); setT('reqTot',req); setT('mpTot',totalMP);
 const dEl=$('diffTot'); if(dEl){dEl.textContent=f(diff); dEl.style.color=Math.abs(diff)<.001?'#137a3c':'#b3261e';}
 pApercu();
 if($('bil'))$('bil').innerHTML=bilanH(pRead(),nrLignes());
}
function pOrig(x){const m=pLines.filter(l=>l.t=='mp').map(l=>l.a);return m.includes(x.o)?x.o:m[0]}
const optL=sel=>lieux().map(a=>`<option value="${a.id}" ${a.id==(sel||0)?'selected':''}>${esc(lib(a))}</option>`).join('');
const defL=()=>db.at?.[0]?.id||0;
function majLigne(i,k,v){lines[i][k]=+v}
function pTous(v){pSync();pLines.forEach(x=>x.l=+v);const keep=pKeep();pLines.forEach(x=>{const e=$('e_'+x.uid);if(e)e.value=v});pCalc()}
const typeNom=a=>a.sf?'Produit semi-fini':T[a.t];
const utilise=id=>db.doc.some(d=>d.l.some(x=>x.a==id))||[...(db.cmd||[]),...(db.ach||[])].some(c=>c.l.some(x=>x.a==id));
function setUnite(id,u){const a=art(id);
 if(utilise(id)){render();return say('Unité verrouillée : article déjà mouvementé.')}
 if(db.art.some(z=>z.id!=id&&z.nom.toLowerCase()==a.nom.toLowerCase()&&un(z)==u)){render();return say('Cet article existe déjà en '+UW[u]+'.')}
 a.u=u;save();render();say(a.nom+' : unité '+U[u]+'. Vérifiez le prix unitaire.')}
const choixUnite=a=>utilise(a.id)?U[un(a)]+' (verrouillée)':`<select aria-label="Unité de ${esc(lib(a))}" onchange="setUnite(${a.id},this.value)">${Object.entries(U).map(([k,v])=>`<option value="${k}" ${k==un(a)?'selected':''}>${v}</option>`).join('')}</select>`;
function addArt(){const nom=$('nom').value.trim();if(!nom)return say('Saisissez la désignation.');
 const rf=$('refa').value.trim().toUpperCase();if(rf&&db.art.some(z=>z.id!=modA&&z.rf?.toUpperCase()==rf))return say('Référence déjà utilisée.');
 const o={nom,...(rf?{rf}:{}),t:$('t').value,sec:$('sec').value,pk:num($('pk').value),pm:num($('pm').value),u:$('u').value,px:num($('px').value),min:num($('mini').value)};
 if($('mlp')?.checked)Object.assign(o,{u:'m',pk:0,pm:0});o.sf=o.t=='sf';if(o.sf)o.t='pf';
 {const meme=z=>z.id!=modA&&z.nom.toLowerCase()==o.nom.toLowerCase();
  if(db.art.some(z=>meme(z)&&un(z)==o.u))return say('Cet article existe déjà en '+UW[o.u]+'.');
  if(db.art.some(meme)){o.nom+=' ('+UW[o.u]+')';if(db.art.some(meme))return say('Cet article existe déjà en '+UW[o.u]+'.')}}
 if(modA){if(o.t!=art(modA).t&&db.doc.some(d=>d.l.some(x=>x.a==modA)))return say('Type non modifiable : article déjà utilisé.');if(o.u!=un(art(modA))&&db.doc.some(d=>d.l.some(x=>x.a==modA)))return say('Unité non modifiable : article déjà utilisé. Créez un nouvel article.');Object.assign(art(modA),o);logAct('Modification','Article',o.nom||('ID '+modA));}else{db.art.push({id:db.n++,...o});logAct('Création','Article',o.nom);}save();go('Articles')}
function delArt(id,b){if((db.f||[]).some(r=>r.pf==id||r.a==id)||utilise(id))return say('Article utilisé dans des bons : supprimez-les d’abord.');if(!b.dataset.c){b.dataset.c=1;b.textContent='Confirmer';return}const a=art(id);db.art=db.art.filter(x=>x.id!=id);logAct('Suppression','Article',a?.nom||('ID '+id));save();render();say('Article supprimé.',true)}
function addLine(){const a=art($('a').value);if(!a)return say('Créez d’abord un article.');
 const x={a:a.id,r:num($('r').value),k:num($('k').value),m:num($('m').value)};
 if(x.r<0||x.k<0||x.m<0||!(x.r||x.k||x.m))return say('Saisissez des quantités positives.');
 {const a=art(x.a);if(x.m&&!x.k&&a.pk&&a.pm){x.k=+(x.m*a.pk/a.pm).toFixed(3);x.r||=+(x.m/a.pm).toFixed(3)}if(a.pk&&x.k&&!x.r)x.r=+(x.k/a.pk).toFixed(3);if(a.pm&&x.r&&!x.m)x.m=+(x.r*a.pm).toFixed(3)}
 if($('p')&&$('p').value!==''){x.p=num($('p').value); x.pu=$('pu')?$('pu').value:un(a); if(x.p>0&&!x[x.pu])return say('Saisissez la quantité correspondant à l’unité de prix.');}
 if(!(x[un(a)]>0))return say('Saisissez la quantité dans l’unité de l’article.');x.s=tab=='Sortie'?-1:1;if(tab=='Sortie'){x.pv=num($('pv').value);x.pu=$('pu').value;if(x.pv>0&&!x[x.pu])return say('Saisissez la quantité correspondant à l’unité de prix.')}x.l=+$('el').value;if(tab=='Transfert')x.to=+$('ev').value;say('');lines.push(x);redraw()}
/* atelier en unités mixtes : le déchet recyclable suit l'unité de sa matière d'origine (tissu en ml, ouate en kg) */
function ficheQ(x){const a=art(x.a);if(x.t=='dr'&&mixte()){const o=art(pOrig(x));if(o&&a&&un(o)==un(a))return o}return a}
const nomDR=o=>'Déchet recyclable '+o.nom;
function ajusterDR(){if(!mixte())return;pLines.filter(x=>x.t=='dr').forEach(x=>{const o=art(pOrig(x));if(!o)return;x.o=o.id;
 const L=cand('dr').filter(a=>un(a)==un(o)),n=L.find(a=>a.nom==nomDR(o)),a=art(x.a);
 const choisi=x.pour!=o.id&&n?n:a&&un(a)==un(o)?a:n||L[0];x.pour=o.id;
 if(choisi&&choisi.id!=x.a){if(!a||un(a)!=un(choisi))x.r=x.k=x.m='';x.a=choisi.id}})}
function pSetOrig(uid,v){const keep=pKeep(),x=pLines.find(l=>String(l.uid)===String(uid));if(x)x.o=+v;pRerender(keep)}
function creerDR(id){const keep=pKeep(),o=art(id);db.art.push({id:db.n++,nom:nomDR(o),t:'dr',sec:secDe(o),pk:o.pk||0,pm:o.pm||0,u:un(o),px:0,min:0});save();pRerender(keep)}
function aideDR(){if(!mixte())return '';return [...new Set(pLines.filter(x=>x.t=='dr').map(pOrig))].map(art).filter(Boolean).map(o=>{
 const L=cand('dr').filter(a=>un(a)==un(o));if(L.some(a=>a.nom==nomDR(o))||(un(o)=='k'&&L.length))return '';
 return '<div class="row">'+(L.length?'':'<b style="color:var(--bad)">Aucun article déchet recyclable en '+UW[un(o)]+' pour '+esc(o.nom)+'.</b>')+(peut('articles')?btn('Créer « '+esc(nomDR(o))+' » ('+UW[un(o)]+')',`creerDR(${o.id})`):' Demandez à l’administrateur de créer cet article.')+'</div>'}).join('')}
function pRead(){pSync();return pLines.map(x=>({a:x.a,...qte(x,ficheQ(x)),s:x.t=='mp'?-1:1,t:x.t,l:x.l||0,...(x.t=='dr'?{o:pOrig(x)}:{})})).filter(x=>x.r||x.k||x.m)}
function pApercu(){pSync();const L=pLines.map(x=>({uid:x.uid,a:x.a,...qte(x,ficheQ(x)),s:x.t=='mp'?-1:1,t:x.t,...(x.t=='dr'?{o:pOrig(x)}:{})}));
 valoriser(L,'Production',[]);L.forEach(x=>{const u=un(art(x.a));['r','k','m'].forEach(c=>{const e=$(c+'_'+x.uid);if(!e)return;const main=c==u;e.readOnly=!main;e.style.background=main?'':'#eef3ee';e.oninput=main?pCalc:null;if(!main)e.value=x[c]||''});const o=$('v_'+x.uid);if(o)o.textContent=x[u]?da(x.v):''});}
function bonProd(){
  if(tab!='Production')return;
  pSync();
  const pfs=pLines.filter(x=>x.t=='pf'),mps=pLines.filter(x=>x.t=='mp'),drs=pLines.filter(x=>x.t=='dr');
  if(!pfs.length||!mps.length)return say('Ajoutez au moins un produit fini et une matière première.');
  if(pLines.some(x=>!art(x.a)))return say('Sélectionnez un article pour chaque ligne.');
  const dup=(arr)=>{const seen=new Set(); for(const x of arr){if(seen.has(x.a))return true; seen.add(x.a);} return false;};
  const cle=(x,o='')=>({a:x.a+'-'+(x.l||0)+'-'+o});
  if(dup(pfs.map(x=>cle(x)))||dup(mps.map(x=>cle(x)))||dup(drs.map(x=>cle(x,pOrig(x)))))return say('Un même article est sélectionné deux fois dans la même section.');
  if([...pLines,...pNR].some(x=>num(x.k)<0))return say('Saisissez des quantités positives.');
  if(mixte()){const P=pRead();if(pfs.some(x=>!P.some(y=>y.t=='pf'&&y.a==x.a&&y[un(art(y.a))]>0)))return say('Saisissez la quantité de chaque produit dans l’unité de sa fiche.');
   const bad=P.find(y=>y.t=='dr'&&un(art(y.a))!=un(art(y.o)));if(bad)return say(lib(art(bad.a))+' : le déchet doit être dans la même unité que sa matière d’origine ('+UW[un(art(bad.o))]+').');
   if([...pLines].some(x=>num(x.nr)<0))return say('Saisissez des quantités positives.');
   const neg=bilan(P,nrLignes()).find(b=>b.net<0);if(neg)return say(lib(art(neg.id))+' : les déchets dépassent la quantité consommée.')}
  else if(pfs.some(x=>kgL(x)<=0))return say('Saisissez la quantité de chaque produit fini.');
  if(mps.some(x=>num(x[un(art(x.a))])<=0))return say('Saisissez la quantité de chaque matière première.');
  if(drs.some(x=>num(x.k)<0))return say('Saisissez des quantités positives.');
  if(pNR.some(x=>num(x.k)<0))return say('Saisissez des quantités positives.');
  const totalPF=pfs.reduce((s,x)=>s+kgL(x),0), totalMP=mps.reduce((s,x)=>s+kgL(x),0), totalDR=drs.reduce((s,x)=>s+kgL(x),0), totalNR=pNrTotal();
  const req=totalPF+totalDR+totalNR;
  const solde=+(totalMP-req).toFixed(3);if(!mixte()&&Math.abs(solde)>.001)return say('Le total matieres premieres ('+f(totalMP)+' kg) doit etre egal au total requis ('+f(req)+' kg = PF + recyclables + non recyclables).');
  const sans=pRead().find(x=>(un(art(x.a))=='r'&&!x.r)||(un(art(x.a))=='m'&&!x.m));
  if(sans)return say(lib(art(sans.a))+' : renseignez Kg et Mètres par unité dans la fiche, sinon la valeur est nulle.');
  pCalc();
  lines=pRead().map(x=>({a:x.a,r:x.r,k:x.k,m:x.m,s:x.s,l:x.l,...(x.o!=null?{o:x.o}:{})}));
  valider();
}
let actif=Date.now();['click','keydown','touchstart'].forEach(e=>addEventListener(e,()=>actif=Date.now()));
setInterval(()=>{if(NET&&moi&&!attente&&Date.now()-actif>18e5)location.reload()},60000);
let edit=0,fait=false,modA=0,modAt=0;
const btn=(t,a)=>`<button onclick="${a}">${t}</button>`;
const negatif=()=>{const q={};db.doc.forEach(d=>d.l.forEach(x=>{const c=q[x.a+'|'+(x.l||0)]||=[0,0,0];c[0]+=x.s*x.r;c[1]+=x.s*x.k;c[2]+=x.s*x.m}));
 return db.art.some(a=>lieux().some(l=>q[a.id+'|'+l.id]?.some(v=>v<-.001)))};
function valider(){if(edit&&facturee(edit))return say('Bon facturé : annulez d’abord la facture.');const av=db.doc.find(d=>d.id==edit);if(clos($('date').value)||(av&&clos(av.date)))return say(CLOS);const avant=db.doc;fait=false;if(edit)db.doc=avant.filter(d=>d.id!=edit);enregistrer(avant);if(!fait)db.doc=avant}
function mettre(o){for(const k in o)if($(k))$(k).value=o[k]||''}
function modArt(id){go('Articles');modA=id;const a=art(id);mettre({refa:a.rf,nom:a.nom,t:a.sf?'sf':a.t,sec:secDe(a),pk:a.pk,pm:a.pm,u:un(a),px:a.px,mini:a.min});say('Modifiez la fiche puis enregistrez.');if(utilise(id)){$('u').disabled=true;if($('mlp'))$('mlp').disabled=true;say('Cet article a déjà des mouvements : son unité est verrouillée. Pour une autre unité, créez un nouvel article.')}}
function modAtelier(id){go('Ateliers');modAt=id;mettre({an:nomL(id)})}
function modCompte(i){const c=comptes[i];mettre({un:c.nom});$('ua').checked=c.admin;Object.keys(RIGHTS).forEach(k=>$('d_'+k).checked=c.droits.includes(k));const a=db.acc?.[cle(c.nom)];lieux().forEach(x=>$('al_'+x.id).checked=!!a?.l.includes(+x.id));ecrans().forEach((t,j)=>$('ae_'+j).checked=!!a?.e.includes(t))}
function modLigne(i){const x=lines.splice(i,1)[0];redraw();const a=art(x.a);mettre({a:x.a,r:x.r,k:x.k,m:x.m,p:x.p,pv:x.pv,pu:x.pu||(a?un(a):'k')});$('el').value=x.l||0;if(x.to!=null)$('ev').value=x.to}
function repeter(){const d=db.doc.filter(d=>d.type==tab&&visible(d)&&!d.mm&&concerne(d)&&(tab!='Production'||secDe(d)==sec)).sort((a,b)=>b.id-a.id)[0];if(!d)return say('Aucun bon à répéter.');modBon(d.id,true)}
function modBon(id,copie){const o=db.doc.find(x=>x.id==id);if(!copie&&o&&(o.att||o.rec||o.ret))return say('Un transfert envoyé ne se modifie pas : supprimez-le (avant confirmation) et refaites-le.');if(!copie&&!peut('modifier'))return say('Vous n’avez pas le droit de modifier un bon.');
 const d=db.doc.find(x=>x.id==id),t=d.type;if(t=='Production')sec=secDe(d);if(!ouvert(t))return say('Vous n’avez pas le droit de saisir ce type de bon.');go(t);edit=id;const de=d.l.find(x=>x.s<0)?.l,vers=d.l.find(x=>x.s>0)?.l;
 mettre({date:d.date,ref:d.ref,client:d.client,cmd:d.cmd,fr:d.fr,ach:d.ach});
  if(t=='Production'){
   const pfKg=d.l.filter(x=>role(x)=='pf').reduce((s,x)=>s+x.k,0);
   const recKg=d.l.filter(x=>role(x)=='dr').reduce((s,x)=>s+x.k,0);
   const nrKg=+((d.perte||0).toFixed(3));
   const byType=(tt)=>d.l.filter(x=>role(x)===tt).map((x,i)=>({uid:Date.now()+Math.random()+i,t:tt,a:x.a,o:x.o,l:x.l||0,r:String(x.r||''),k:String(x.k||''),m:String(x.m||'')}));
   let pfs=byType('pf'), mps=byType('mp'), drs=byType('dr');
   if(!pfs.length){const a=db.art.find(a=>a.t=='pf'); if(a) pfs=[{uid:Date.now()+1,t:'pf',a:a.id,k:String(pfKg||'')}];}
   if(!mps.length){const a=db.art.find(a=>a.t=='mp'); if(a) mps=[{uid:Date.now()+2,t:'mp',a:a.id,k:String((pfKg+recKg+nrKg)||'')}];}
   if(!drs.length){const a=db.art.find(a=>a.t=='dr'); if(a) drs=[{uid:Date.now()+3,t:'dr',a:a.id,k:String(recKg||'')}];}
   (d.nrm||[]).forEach(n=>{const m=mps.find(x=>x.a==n.a&&!x.nr);if(m)m.nr=String(n.q)});
   if(!d.nrm&&nrKg){const m=mps.find(x=>un(art(x.a))=='k');if(m)m.nr=String(nrKg)}
   pLines=[...pfs,...mps,...drs];
   pNR=[{uid:Date.now()+Math.random(),k:nrKg?String(nrKg):''}];
   render(); $('lieu').value=d.l[0].l||0; mettre({date:d.date,ref:d.ref,client:d.client,cmd:d.cmd,fr:d.fr,ach:d.ach});
   pCalc();
  }
  else{lines=d.l.flatMap((x,i)=>{if(t=='Transfert'&&x.s<0)return[];const q=x[un(art(x.a))];return[{a:x.a,r:x.r,k:x.k,m:x.m,s:x.s,l:t=='Transfert'?d.l[i-1].l||0:x.l||0,...(t=='Transfert'?{to:d.att?d.att.to:x.l||0}:{}),...(t=='Réception'&&q?{p:x.v/q,pu:un(art(x.a))}:{}),...(x.pv?{pv:x.pv,pu:x.pu}:{})}]});redraw()}
  if(copie){edit=0;mettre({date:auj()});$('ref').value='';return say('Copie du bon '+d.ref+' : ajustez les quantités puis validez.')}
  say('Modification du bon : corrigez puis validez.')}
/* contrôle de saisie : signale sans jamais bloquer */
function negDates(docs){const q=Object.create(null),R=[],vu=new Set(),T2=[...docs].sort((a,b)=>a.date.localeCompare(b.date));let touched=new Set();
 T2.forEach((d,i)=>{d.l.forEach(x=>{const k=x.a+'|'+(x.l||0);q[k]=(q[k]||0)+x.s*(x[un(art(x.a)||{})]||0);touched.add(k)});
  if(T2[i+1]?.date==d.date)return;for(const k of touched)if(q[k]<-.001&&!vu.has(k)){vu.add(k);const[a,l]=k.split('|').map(Number);R.push({k,a,l,date:d.date,q:q[k]})}touched=new Set()});return R}
function controler(){if(!$('date').value)$('date').value=auj();const date=$('date').value,ref=$('ref').value.trim(),cl=$('client')?.value||'';
 const A=[];valoriser(lines,tab);
 if(date>auj())A.push('date dans le futur');
 {const base=db.doc.filter(d=>d.id!=edit),deja=new Set(negDates(base).map(n=>n.k));negDates([...base,{date,l:lines.flatMap(({to,...x})=>tab=='Transfert'?[{...x,s:-1},{...x,s:1,l:to}]:[x])}]).filter(n=>!deja.has(n.k)).forEach(n=>A.push(lib(art(n.a))+' : stock négatif au '+n.date+' (bon antidaté)'))}
 if(ref&&db.doc.some(d=>d.type==tab&&d.ref.toLowerCase()==ref.toLowerCase()))A.push('référence '+ref+' déjà utilisée');
 if(date<new Date(Date.now()-7*864e5).toLocaleDateString('en-CA'))A.push('date de plus de 7 jours');
 if(tab=='Sortie'&&!cl)A.push('aucun client choisi');
 lines.forEach(x=>{const a=art(x.a),H=db.doc.filter(d=>d.type==tab).flatMap(d=>d.l.filter(y=>y.a==x.a&&y.s==x.s)).slice(-30),moy=H.reduce((n,y)=>n+y.k,0)/H.length;
  if(H.length>=5&&x.k>3*moy)A.push(a.nom+' : '+f(x.k)+' kg, plus de 3 fois la moyenne ('+f(moy)+' kg)');
  if(a.pk&&x.r&&x.k&&Math.abs(x.k-x.r*a.pk)>.05*x.r*a.pk)A.push(a.nom+' : les kg ne correspondent pas aux unités');
  if(tab=='Sortie'){if(!x.pv)A.push(a.nom+' : prix de vente vide');else if(vente(x)<x.v)A.push(a.nom+' : vente sous le coût')}});
 if(tab=='Production'&&mixte()&&bilan(lines,nrLignes()).some(b=>b.c&&b.nr>.1*b.c))A.push('déchets non recyclables supérieurs à 10 % d’une matière');
 if(tab=='Production'){const mp=lines.filter(x=>x.s<0).reduce((n,x)=>n+x.k,0);if(mp&&pNrTotal()>.1*mp&&!mixte())A.push('déchets non recyclables supérieurs à 10 % de la matière')}
 const cle=l=>JSON.stringify(l.filter(x=>tab!='Transfert'||x.s!==-1).map(x=>[x.a,x.k,x.r,x.m]).sort());
 if(db.doc.some(d=>d.type==tab&&d.date==date&&(d.client||'')==cl&&cle(d.l)==cle(lines.map(x=>({...x,s:1})))))A.push('un bon identique existe déjà à cette date');
 return A}
function enregistrer(avant){
 if(!lines.length)return say('Ajoutez au moins une ligne.');
 if((tab=='Transfert'||tab=='Sortie')&&lines.some(x=>mmLots().some(c=>c.a==x.a&&c.l==(x.l||0))))return say('Mousse en dimensions : utilisez Mousse au cm, Stock par dimension.');
 if(tab=='Transfert'&&lines.some(x=>(x.l||0)==x.to))return say('Choisissez deux emplacements différents sur chaque ligne.');
 if(tab=='Transfert'&&lines.some(x=>x.to!=lines[0].to||(x.l||0)!=(lines[0].l||0)))return say('Un bon de transfert = un seul expéditeur et un seul destinataire. Faites un autre bon.');
 if(monAt()!==undefined&&lines.some(x=>(tab!='Production'&&tab!='Transfert'||x.s<0||tab=='Transfert')&&!aMoi(x.l)))return say('Vous ne pouvez saisir que pour votre emplacement.');
 if(tab=='Sortie'||tab=='Transfert'||tab=='Production'){const besoin={};lines.filter(x=>x.s<0||tab=='Transfert').forEach(x=>{const c=x.a+'|'+(x.l||0),q=besoin[c]||=[0,0,0];q[0]+=x.r;q[1]+=x.k;q[2]+=x.m});
  for(const c in besoin){const [id,l]=c.split('|').map(Number),st=stock(id,l);if(besoin[c].some((v,i)=>v>st[i]+.001))return say('Stock insuffisant ('+nomL(l)+') : '+lib(art(id)))}}
 const cmd=tab=='Sortie'?+($('cmd')?.value||0):0,fr=tab=='Réception'?+($('fr')?.value||0):0,ach=tab=='Réception'?+($('ach')?.value||0):0;
 if(tab=='Réception'&&lines.some(x=>!estMag(x.l||0)))return say('Les achats se réceptionnent dans un magasin, puis se transfèrent aux ateliers.');
 if(ach&&fr!=achat(ach).fr)return say('Le fournisseur de la réception doit être celui de la commande.');if(cmd&&($('client')?.value||'')!=commande(cmd).client)return say('Le client de la sortie doit être celui de la commande.');
 const A=controler();
 if(tab=='Réception'&&db.fr?.length&&!fr)A.push('aucun fournisseur choisi');
 if(ach){const c=achat(ach);[...new Set(lines.map(x=>x.a))].forEach(a=>{const o=c.l.find(x=>x.a==a),q=r3(lines.filter(x=>x.a==a).reduce((n,x)=>n+(x[un(art(a))]||0),0));
   if(!o)A.push(lib(art(a))+' : article non prévu dans '+c.ref);else if(recuAch(c,a,edit)+q>o.q+.001)A.push(lib(art(a))+' : quantité reçue supérieure à la commande '+c.ref)})}
 if(cmd){const c=commande(cmd);[...new Set(lines.map(x=>x.a))].forEach(a=>{const o=c.l.find(x=>x.a==a),q=r3(lines.filter(x=>x.a==a).reduce((n,x)=>n+(x[un(art(a))]||0),0));
   if(!o)A.push(lib(art(a))+' : article non prévu dans '+c.ref);else if(livre(c,a,edit)+q>o.q+.001)A.push(lib(art(a))+' : quantité livrée supérieure à la commande '+c.ref)})}
 const d={id:db.n++,type:tab,date:$('date').value,ref:$('ref').value.trim()||numero(tab),client:$('client')?.value.trim(),l:lines,perte:0,ecart:0,...(cmd?{cmd}:{}),...(fr?{fr}:{}),...(ach?{ach}:{}),...(tab=='Production'?{sec}:{}),...(A.length?{al:A}:{})};
 if(tab=='Production'){
  if(!lines.some(x=>x.s<0)||!lines.some(x=>x.s>0))return say('Il faut la matière consommée et au moins un produit obtenu.');
  if(lines.some(x=>mixte()?!x[un(art(x.a))]:!x.k))return say('En production, saisissez les kg sur chaque ligne (contrôle matière).');
  d.perte=pNrTotal();d.ecart=-lines.reduce((t,x)=>t+x.s*x.k,0)-d.perte;
  if(mixte()){d.mx=true;d.nrm=nrLignes();const t=u=>r3(d.nrm.filter(x=>un(art(x.a))==u).reduce((n,x)=>n+x.q,0));d.perte=t('k');d.perteM=t('m');d.ecart=0}}
 valoriser(lines,tab);
 if(lines.some(x=>x.v<0))return say('Les déchets recyclables dépassent la matière consommée : vérifiez les kg.');
 d.l=tab!='Transfert'?lines.map(x=>({...x,l:x.l||0})):lines.flatMap(({to,...x})=>[{...x,s:-1,l:x.l||0},{...x,s:1,l:TRANSIT}]);if(tab=='Transfert')d.att={to:lines[0].to};
 if(edit){d.id=edit;db.doc.splice(avant.findIndex(x=>x.id==edit),0,d)}else db.doc.push(d);
 if(negatif())return say('Modification impossible : une partie de ce stock a déjà été utilisée.');
 fait=true;recalcul();logAct(edit?'Modification':'Création','Bon',d.type+' '+(d.ref||'')+' ('+(d.date||'')+')');save();const e=d.ecart;const envoi=d.att?'Bon '+d.ref+' envoyé : en attente de validation par '+nomL(d.att.to)+'.':'';histo=d.type;bpVu=d.type=='Production'?d.id:0;go('Historique');if(bpVu)say('Bon '+d.ref+' enregistré : '+bonsP(d).length+' bons générés.');if(d.type=='Production'&&Math.abs(e)>.001)say('Bon enregistré avec un écart de '+f(e)+' kg.');if(A.length)say('Bon enregistré. À vérifier : '+A.join(' · '));if(envoi)say(envoi+(A.length?' À vérifier : '+A.join(' · '):''))}
function delDoc(id,b){const lies=db.doc.filter(x=>x.rec==id||x.ret==id);if(lies.length&&monAt()!==undefined)return say('Ce transfert est déjà validé : seul le responsable peut le supprimer.');if(lies.some(x=>clos(x.date)))return say(CLOS);if(facturee(id))return say('Bon facturé : annulez d’abord la facture.');if(clos(db.doc.find(x=>x.id==id).date))return say(CLOS);if(!peut('annuler'))return say('Vous n’avez pas le droit d’annuler un bon.');if(!b.dataset.c){b.dataset.c=1;b.textContent='Confirmer';return}
 const d=db.doc.find(x=>x.id==id),avant=db.doc;db.doc=avant.filter(x=>x!=d&&!lies.includes(x));
 if([d,...lies].some(o=>o.l.some(x=>stock(x.a,x.l||0).some(v=>v<-.001)))){db.doc=avant;return say('Annulation impossible : ce stock a déjà été consommé ou sorti.')}
 recalcul();logAct('Suppression','Bon',(d?.type||'')+' '+(d?.ref||'')+' ('+(d?.date||'')+')');save();render()}
function exporter(){db.exp=auj();save();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.download='stock_sauvegarde.json';a.click()}
const donnees=q=>sansPrix(toutes(q));
function toutes(q){
 if(q=='Articles')return entetes('Articles').concat(lignesExport('Articles'));
 if(q=='Clients')return entetes('Clients').concat(lignesExport('Clients'));
 if(q=='Ateliers')return entetes('Ateliers').concat(lignesExport('Ateliers'));
 if(q=='Formules')return entetes('Formules').concat(lignesExport('Formules'));
 if(q=='Stock')return entetes('Stock').concat(lignesExport('Stock'));
 return[['Date','Bon','Référence','Lieu','Article','Sens','Unités','Kg','Mètres','Valeur DA'],...db.doc.flatMap(d=>d.l.map(x=>[d.date,d.type,d.ref,nomL(x.l),lib(art(x.a)),x.s>0?'Entrée':'Sortie',x.r,x.k,x.m,Math.round((x.v||0)*100)/100]))]}
function entetes(tab){
 if(tab=='Articles')return [['Référence','Désignation','Type','Atelier (produit fini)','Kg par unité','Mètres par unité','Valorisé par','Prix unitaire DA','Stock minimum kg']];
 if(tab=='Clients')return [['Client ID','Raison sociale','Adresse','Téléphone','RC','NIF','NIS','AI']];
 if(tab=='Actions history')return [['Date','Utilisateur','Action','Élément','Détail']];
 if(tab=='Ateliers')return [["Nom de l'atelier"]];
 if(tab=='Formules')return [['Produit fini','Matière','Kg pour 100 kg']];
 if(tab=='Stock')return [['Référence','Article','Type','Unités','Kg','Mètres lin.','PU / unité','PU / kg','PU / m','Valeur totale','État Mouvement','Valeur Entrée','Valeur Sortie','Quantité Sortie','Quantité Finale','Valeur Finale']];
 return [[]];
}
function lignesExport(tab){
 if(tab=='Articles')return db.art.map(a=>[a.rf,a.nom,typeNom(a),SEC[secDe(a)]||'',a.pk||0,a.pm||0,U[un(a)],a.px||0,a.min||0]);
 if(tab=='Clients')return (db.cl||[]).map(c=>[c.cid||'',c.nom||'',c.adr||'',c.tel||'',c.rc||'',c.nif||'',c.nis||'',c.ai||'']);
 if(tab=='Actions history')return (db.log||[]).map(x=>[x.date||'',x.user||'',x.action||'',x.entite||'',x.detail||'']);
 if(tab=='Ateliers')return (db.at||[]).map(a=>[a.nom]);
 if(tab=='Formules')return (db.f||[]).map(r=>[art(r.pf)?.nom||'',art(r.a)?.nom||'',r.q]);
 if(tab=='Stock'){const l=vu===''?undefined:+vu;return db.art.map(a=>{const q=stock(a.id,l),v=l===undefined?sval(a.id):q[IQ[un(a)]]*cu(a.id);const pu=i=>q[i]>.0005?Math.round(v/q[i]*100)/100:'';const m=mvtStock(a.id,l);return [a.rf,a.nom,T[a.t],r2(q[0]),r2(q[1]),r2(q[2]),pu(0),pu(1),pu(2),Math.round(v*100)/100,m.etat,r2(m.ve),r2(m.vs),r2(m.qs),r2(m.qf),r2(m.vf)]});}
 return [];
}
async function lireTableau(file){
 const buf=await file.arrayBuffer();let wb;
 if(/\.csv$/i.test(file.name))wb=XLSX.read(new TextDecoder().decode(buf),{type:'string',raw:true});
 else if(/\.(xlsx|xls)$/i.test(file.name))wb=XLSX.read(buf);
 else throw new Error('format');
 const R=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
 return R;
}
function exporterTab(tab,ext){
 if(!window.XLSX)return say('Fichier xlsx.full.min.js absent du dossier.');
 const rows=entetes(tab).concat(lignesExport(tab));
 const ws=XLSX.utils.aoa_to_sheet(rows);
 if(ext=='csv')return charger(tab+'.csv','\ufeff'+XLSX.utils.sheet_to_csv(ws,{FS:';'}),'text/csv');
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,tab.slice(0,31));XLSX.writeFile(wb,tab+'.xlsx');
}
async function importerTab(tab,file){
 try{
  if(!/\.(xlsx|xls|csv)$/i.test(file.name))return say('Format non accepté : utilisez un fichier Excel (.xlsx/.xls) ou CSV.');
  if(!window.XLSX)return say('Fichier xlsx.full.min.js absent du dossier.');
  const R=await lireTableau(file); if(!R.length)return say('Fichier vide.');
  const inv=(o,v)=>{const s=String(v).trim().toLowerCase(); return Object.keys(o).find(k=>o[k].toLowerCase()===s||k.toLowerCase()===s)};
  if(tab=='Articles'){
   const manq=R.find(x=>!String(x['Désignation']||'').trim()||!inv({...T,sf:'Produit semi-fini'},x['Type']));
   if(manq)return say("Import Articles refusé : colonnes attendues (Désignation, Type, Atelier (produit fini), Kg par unité, Mètres par unité, Valorisé par, Prix unitaire DA, Stock minimum kg). Vérifiez chaque ligne.");
   const gardes=[];R.forEach(x=>{const nom=String(x['Désignation']).trim(); const rf=String(x['Référence']||'').trim().toUpperCase(),parRf=rf?db.art.find(z=>z.rf?.toUpperCase()===rf):null; let a=parRf||db.art.find(z=>z.nom.toLowerCase()===nom.toLowerCase()); const ty=inv({...T,sf:'Produit semi-fini'},x['Type']),t=ty=='sf'?'pf':ty; if(!a){a={id:db.n++,nom,t};db.art.push(a)}
    const secInv=inv(SEC,x['Atelier (produit fini)']),avant={u:un(a),t:a.t};
    if(parRf)a.nom=nom; else if(rf)a.rf=rf;
     Object.assign(a,{t, sf:ty=='sf', pk:num(x['Kg par unité']), pm:num(x['Mètres par unité']), u:inv(U,x['Valorisé par'])||a.u||'k', px:num(x['Prix unitaire DA']), min:num(x['Stock minimum kg']), ...(secInv?{sec:secInv}:{})});
    if(avant&&utilise(a.id)&&(un(a)!=avant.u||a.t!=avant.t)){a.u=avant.u;a.t=avant.t;gardes.push(a.nom)}
   });
   save(); go('Articles'); say(R.length+' article(s) importé(s).'+(gardes.length?' Unité et type conservés (article déjà mouvementé) : '+gardes.join(', '):''));
  } else if(tab=='Clients'){
   const manq=R.find(x=>!String(x['Raison sociale']||'').trim());
   if(manq)return say("Import Clients refusé : colonne \"Raison sociale\" obligatoire (colonnes attendues : Client ID, Raison sociale, Adresse, Téléphone, RC, NIF, NIS, AI).");
   db.cl=db.cl||[]; R.forEach(x=>{const nom=String(x['Raison sociale']).trim(); let c=db.cl.find(z=>(z.nom||'').toLowerCase()===nom.toLowerCase()); if(!c){c={id:db.n++,nom};db.cl.push(c)}
    Object.assign(c,{cid:String(x['Client ID']||c.cid||'').trim(), nom, adr:String(x['Adresse']||'').trim(), tel:String(x['Téléphone']||'').trim(), rc:String(x['RC']||'').trim(), nif:String(x['NIF']||'').trim(), nis:String(x['NIS']||'').trim(), ai:String(x['AI']||'').trim()});
   });
   save(); go('Clients'); say(R.length+' client(s) importé(s).');
  } else if(tab=='Ateliers'){
   const manq=R.find(x=>!String(x["Nom de l'atelier"]||x['Nom']||'').trim());
   if(manq)return say("Import Ateliers refusé : colonne \"Nom de l'atelier\" obligatoire.");
   db.at=db.at||[]; R.forEach(x=>{const nom=String(x["Nom de l'atelier"]||x['Nom']||'').trim(); if(!nom) return; if(lieux().some(z=>z.nom.toLowerCase()===nom.toLowerCase())) return; db.at.push({id:db.n++,nom}); });
   save(); go('Ateliers'); say(R.length+' atelier(s) importé(s).');
  } else if(tab=='Formules'){
   const nomA=trouveArt;
   const bad=R.find(x=>!nomA(x['Produit fini'])||!nomA(x['Matière'])||!(num(x['Kg pour 100 kg'])>0));
   if(bad)return say("Import Formules refusé : colonnes attendues (Produit fini, Matière, Kg pour 100 kg). Les articles doivent exister et la quantité doit être > 0.");
   db.f=db.f||[]; R.forEach(x=>{const pf=nomA(x['Produit fini']).id,a=nomA(x['Matière']).id,q=num(x['Kg pour 100 kg']); const e=db.f.find(r=>r.pf==pf&&r.a==a); if(e)e.q=q; else db.f.push({pf,a,q}); });
   save(); go('Formules'); say(R.length+' formule(s) importée(s).');
  } else if(tab=='Stock'){
   // import stock as reception lines (validated by user before saving)
   const nomA=trouveArt;
   const L=R.map(x=>{const a=nomA(x['Référence']||x['Article']||x['Désignation']); return {a:a?.id,r:num(x['Unités']||x['Unites']),k:num(x['Kg']),m:num(x['Mètres lin.']||x['Metres lin.']||x['Mètres']||x['Metres']),p:(x['Prix unitaire DA']=== ''||x['Prix unitaire DA']==null||x['Prix unitaire DA']===undefined)?undefined:num(x['Prix unitaire DA']),s:1};});
   if(L.some(x=>!x.a||x.r<0||x.k<0||x.m<0||!(x.r||x.k||x.m)))return say("Import Stock refusé : colonnes attendues (Article, Unités, Kg, Mètres lin., Prix unitaire DA). Articles existants et quantités positives requis.");
   go('Réception'); lines=L; redraw(); say('Lignes de stock importées : vérifiez puis validez le bon de réception.');
   return;
  }
 }catch(e){ console.error(e); say('Fichier non lisible ou format invalide. Utilisez Excel (.xlsx/.xls) ou CSV.'); }
}
function charger(nom,texte,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([texte],{type}));a.download=nom;a.click()}
const html=q=>'<h2>'+q+'</h2><table border="1" style="border-collapse:collapse">'+donnees(q).map(l=>'<tr>'+l.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</table>';
function word(){const q=$('quoi').value;charger(q+'.doc','\ufeff<html><meta charset="utf-8"><body>'+html(q)+'</body></html>','application/msword')}
function pdf(){$('print').innerHTML=html($('quoi').value);window.print()}
function xl(ext){const q=$('quoi').value;if(!window.XLSX)return say('Fichier xlsx.full.min.js absent du dossier.');
 const ws=XLSX.utils.aoa_to_sheet(donnees(q));if(ext=='csv')return charger(q+'.csv','\ufeff'+XLSX.utils.sheet_to_csv(ws,{FS:';'}),'text/csv');
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,q);XLSX.writeFile(wb,q+'.xlsx')}
async function imp(f){try{
 if(!/\.(xlsx|xls|csv)$/i.test(f.name))return say('Format non accepté : utilisez un fichier Excel (.xlsx/.xls) ou CSV.');
 const R=await lireTableau(f); if(!R.length)throw 0;
 const cols=Object.keys(R[0]||{});
 const has=(...ks)=>ks.every(k=>cols.includes(k));
 if(has('Désignation','Type')) return importerTab('Articles', f);
 if(has('Raison sociale')) return importerTab('Clients', f);
 if(has("Nom de l'atelier")) return importerTab('Ateliers', f);
 if(has('Produit fini','Matière','Kg pour 100 kg')) return importerTab('Formules', f);
 if(has('Article','Kg')) return importerTab('Stock', f);
 // fallback: old reception lines format
 const nom=trouveArt;
 const L=R.map(x=>({a:nom(x.Article)?.id,r:num(x['Unités']),k:num(x.Kg),m:num(x['Mètres']),p:x.Prix===''||x.Prix==null?undefined:num(x.Prix),s:1}));
 if(L.some(x=>!x.a||x.r<0||x.k<0||x.m<0||!(x.r||x.k||x.m)))return say('Fichier non reconnu ou quantité non valide. Utilisez les modèles exportés par onglet (Articles, Clients, Ateliers, Formules, Stock).');
 go('Réception');lines=L;redraw();say('Vérifiez les lignes puis validez le bon.');
 }catch(e){say('Fichier non lisible ou format invalide. Utilisez Excel (.xlsx/.xls) ou CSV.')}}
let fichier=null;
async function ecrireAuto(){if(!fichier)return;try{const w=await fichier.createWritable();await w.write(JSON.stringify(db));await w.close();say('')}catch(e){say('Sauvegarde automatique en échec : réactivez-la.')}}
async function activerAuto(){if(!window.showSaveFilePicker)return say('Utilisez Chrome ou Edge pour la sauvegarde automatique.');
 try{fichier=await showSaveFilePicker({suggestedName:'sauvegarde_auto.json'})}catch(e){return}await ecrireAuto();render()}
setInterval(ecrireAuto,600000);
async function importer(file){try{const d=JSON.parse(await (file.name.endsWith('.gz')?new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text():file.text()));if(!Array.isArray(d.art)||!Array.isArray(d.doc))throw 0;if(!confirm('Remplacer toutes les données actuelles ?'))return;db=d;ok=true;save();render()}catch(e){say('Fichier de sauvegarde non valide.')}}
async function deconnecter(){if(NET&&token)try{await fetch('logout',{method:'POST',headers:{'X-Token':token}})}catch(e){}oublierSession();location.reload()}
const _renderBase=render;
render=function(){_renderBase.apply(this,arguments);if(typeof window.APP_AFTER_RENDER==='function')window.APP_AFTER_RENDER();};
ouvrirBase().then(()=>{db.doc.forEach(d=>d.ref||=numero(d.type));navigator.storage?.persist?.();if(NET)chargerSession();
 if(typeof window.APP_INIT==='function')window.APP_INIT();
 const _k=Object.keys(SEC).find(k=>SEC[k]===tab);if(_k){sec=_k;tab='Production';pLines=pDef();pNR=[{uid:'nr1',k:''}];}
 render();if(NET){sync();setInterval(sync,3000)}});

/* recherche rapide d'article à côté de chaque liste */
let nRech=0;
const normR=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function rechArt(){document.querySelectorAll('select[id^="a_"],#a,#ra,#rb,#fp,select#fa').forEach(s=>{if(s.dataset.r)return;s.dataset.r=1;
 const i=document.createElement('input'),d=document.createElement('datalist'),O=[...s.options];
 d.id='rech'+(++nRech);i.setAttribute('list',d.id);i.placeholder='Rechercher…';O.forEach(o=>d.append(new Option(o.text)));
 const choisir=o=>{if(!o)return;s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}))};
 i.oninput=()=>choisir(O.find(o=>o.text==i.value));
 i.onkeydown=e=>{if(e.key=='Enter'&&i.value){e.preventDefault();choisir(O.find(o=>normR(o.text).includes(normR(i.value))))}};
 s.before(i,d);});}
new MutationObserver(rechArt).observe(document.body,{childList:true,subtree:true});
