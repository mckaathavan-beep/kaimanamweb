var ICO=[[/thread/i,'🧵'],[/razor/i,'🪒'],[/wax/i,'🍯'],[/de-?tan|bleach/i,'☀️'],[/clean ?up|cleanup/i,'🧼'],[/facial/i,'💆‍♀️'],[/pedi|leg cleanup/i,'🦶'],[/mani|arm cleanup/i,'💅'],[/colou?r|grey|streak|lighten|highlight|shade/i,'🎨'],[/botox|straighten|smooth|treatment|spa|dandruff|lice|split/i,'🧴'],[/oil|massage/i,'🌿'],[/wash|blow|dry|setting|curl|iron|style/i,'💨'],[/bang|fringe/i,'✨'],[/cut|trim|bob|layer|u cut|v cut|step/i,'✂️']];
var CICO={threading:'🧵',razor:'🪒',facewax:'🍯',bodywax:'🍯',skin:'🌸',facial:'💆‍♀️',pedi:'🦶',mani:'💅',wash:'💨',care:'🌿',cuts:'✂️',bangs:'✨',treat:'🧴',colour:'🎨'};
function ico(t){for(var i=0;i<ICO.length;i++)if(ICO[i][0].test(t))return ICO[i][1];return '✿'}
(function(){
var PREFIX='<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n';
var SUFFIX='</body></html>';
var FONT='https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=DM+Sans:wght@400;500;700&display=swap';
var CLOSE_S='<'+'/script>';
var S=JSON.parse(document.getElementById('site-data').textContent);
function applyTheme(){var q=(location.search.match(/theme=(\w+)/)||[])[1];document.documentElement.dataset.theme=q||(location.pathname.indexOf('/admin')===0&&S.theme)||'wine'}
applyTheme();

var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmt(n){return '₹'+Number(n||0).toLocaleString('en-IN')}
function pr(a,b){return b&&b!==a?fmt(a)+' – '+fmt(b):fmt(a)}
function get(p){return p.split('.').reduce(function(o,k){return o&&o[k]},S)}
function titleEm(t){var w=String(t||'').trim().split(/\s+/),l=w.pop()||'';return esc(w.join(' '))+(w.length?' ':'')+'<em>'+esc(l)+'</em>'}
function lines(t){return String(t||'').split('\n').map(function(x){return x.trim()}).filter(Boolean)}
function tl(t){var h=+t.slice(0,2),m=t.slice(2);return ((h+11)%12+1)+':'+m+(h<12?' AM':' PM')}
function uid(){return 'x'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36)}

/* ---------- static bindings ---------- */
function bindStatic(){
  document.querySelectorAll('[data-bind]').forEach(function(e){e.textContent=get(e.dataset.bind)||''});
  document.querySelectorAll('[data-img]').forEach(function(e){var v=S.images[e.dataset.img];if(v)e.setAttribute('src',v)});
  document.querySelectorAll('.js-wa').forEach(function(a){a.href='https://wa.me/'+S.contact.wa+(a.dataset.text?'?text='+encodeURIComponent(a.dataset.text):'')});
  document.querySelectorAll('.js-maps').forEach(function(a){a.href=S.contact.maps});
}
function telHref(n){n=String(n).replace(/[^\d+]/g,'');return 'tel:'+(n[0]==='+'?n:(n.length===10?'+91'+n:'+'+n))}
function renderLinks(){
  var c=S.contact,h='<a class="js-wa" href="#" target="_blank" rel="noopener"><span>WhatsApp</span><span>'+esc(c.waShow)+'</span></a>';
  (c.calls||[]).forEach(function(n){h+='<a href="'+esc(telHref(n))+'"><span>Call</span><span>'+esc(n)+'</span></a>'});
  if(c.insta)h+='<a href="https://www.instagram.com/'+encodeURIComponent(c.insta)+'/" target="_blank" rel="noopener"><span>Instagram</span><span>@'+esc(c.insta)+'</span></a>';
  if(/^https:\/\//.test(c.youtube||''))h+='<a href="'+esc(c.youtube)+'" target="_blank" rel="noopener"><span>YouTube</span><span>Tutorials</span></a>';
  if(c.address)h+='<div><span>Salon</span><span>'+esc(c.address)+'</span></div>';
  if(c.hours)h+='<div><span>Hours</span><span>'+esc(c.hours)+'</span></div>';
  $('links').innerHTML=h;
  var f='<span class="logo">Makeup by Shakila</span>Goddess · Bridal · HD makeup · Hair styling · Divine Beauty salon, Madurai<br>WhatsApp '+esc(c.waShow)+(c.calls&&c.calls.length?' · Call '+c.calls.map(esc).join(' · '):'')+(c.insta?' · @'+esc(c.insta):'')+(c.hours?'<br>'+esc(c.hours):'');
  $('footer').innerHTML=f;
  bindStatic();
}

/* ---------- gallery ---------- */
function renderGallery(){
  $('gallery').innerHTML=S.gallery.map(function(g){return '<figure><img loading="lazy" src="'+esc(g.src)+'" alt="'+esc(g.cap)+'">'+(g.cap?'<figcaption>'+esc(g.cap)+'</figcaption>':'')+'</figure>'}).join('');
  $('bts').innerHTML=S.bts.map(function(g){return '<a href="#work"><img loading="lazy" src="'+esc(g.src)+'" alt="'+esc(g.cap)+'"><span>'+esc(g.cap)+'</span></a>'}).join('');
}

/* ---------- packages ---------- */
function renderPackages(){
  var h='<div class="pk-grid">';
  S.packages.forEach(function(p){
    h+='<article class="pk'+(p.feat?' feat':'')+'"><div class="pk-top"><span class="eyebrow">Package</span>'+(p.feat?'<span class="pk-tag">Top tier</span>':'')+'</div><div class="pk-name">'+esc(p.name)+'</div><div class="pk-price">'+fmt(p.price)+'</div>'+(p.brands&&p.brands.length?'<div class="pk-br">'+p.brands.map(function(b){return '<span>'+esc(b)+'</span>'}).join('')+'</div>':'')+'<ul>'+p.items.map(function(i){return '<li>'+esc(i)+'</li>'}).join('')+'</ul><button class="btn'+(p.feat?' fill':'')+' sm" type="button" data-book="makeup|'+esc(p.name)+' package · '+fmt(p.price)+'">Book this package</button></article>';
  });
  h+='</div>';
  S.sessions.forEach(function(g){
    h+='<div class="sub-head"'+(/groom/i.test(g.title)?' id="groom"':/bridesmaid/i.test(g.title)?' id="bridesmaid"':'')+'><h3>'+titleEm(g.title)+'</h3></div><div class="mini-grid">'+g.list.map(function(m){return '<article class="mini"><div class="mini-h"><h4>'+esc(m.title)+'</h4><b>'+fmt(m.price)+'</b></div><ul>'+m.items.map(function(i){return '<li>'+esc(i)+'</li>'}).join('')+'</ul><button class="btn sm" type="button" data-book="makeup|'+esc(g.title)+'">Book</button></article>'}).join('')+'</div>';
  });
  h+='<div class="terms"><div class="eyebrow">Before you book</div><div class="tgrid">'+S.terms.map(function(t){return '<div><b>'+esc(t.t)+'</b><span>'+esc(t.d)+'</span></div>'}).join('')+'</div>'+(S.noref?'<p class="noref">'+esc(S.noref)+'</p>':'')+'</div>';
  $('pkgs').innerHTML=h;
}

/* ---------- courses ---------- */
function renderCourses(){
  var h='';
  S.courses.forEach(function(g,gi){
    h+='<div class="sub-head'+(gi===0?' first':'')+'" id="'+(gi===0?'c-makeup':'c-salon')+'"><h3>'+titleEm(g.title)+'</h3></div><div class="cc-grid">'+g.list.map(function(c){
      return '<article class="cc"><div class="ct"><h4>'+esc(c.title)+'</h4><b>'+fmt(c.fee)+'</b></div>'+(c.dur?'<div class="cd">'+esc(c.dur)+'</div>':'')+'<details'+(c.open?' open':'')+'><summary>What you learn</summary><ul>'+c.items.map(function(i){return '<li>'+esc(i)+'</li>'}).join('')+'</ul></details><button class="btn sm" type="button" data-book="makeup|Course: '+esc(c.title)+'">Enquire</button></article>';
    }).join('')+'</div>';
    if(gi===0&&S.comp&&S.comp.length)h+='<div class="comp"><div class="eyebrow">Complimentary classes</div><div class="chips2">'+S.comp.map(function(x){return '<span>'+esc(x)+'</span>'}).join('')+'</div></div>';
  });
  h+='<div class="terms"><div class="eyebrow">For every course</div><p>'+esc(S.courseTerms)+'</p>'+(S.noref?'<p class="noref">'+esc(S.noref)+'</p>':'')+'</div>';
  $('courses').innerHTML=h;
}

/* ---------- salon price menu ---------- */
var sel={},items={};
var cats=$('cats'),bar=$('catbar'),io=null;
function renderMenu(){
  var h='',b='';items={};sel={};
  S.menu.forEach(function(c){
    var vals=c.i.map(function(x){return +x[1]||0}),from=vals.length?Math.min.apply(null,vals):0;
    b+='<a href="#c-'+esc(c.id)+'" data-id="'+esc(c.id)+'">'+esc(c.n)+' '+esc(c.e)+'</a>';
    h+='<div class="cat" id="c-'+esc(c.id)+'"><header><h3><span class="cic">'+(CICO[c.id]||'✿')+'</span> '+esc(c.n)+' <em>'+esc(c.e)+'</em></h3><span class="from">From '+fmt(from)+'</span></header>'+(c.s?'<p class="sub">'+esc(c.s)+'</p>':'')+'<div class="rows">';
    c.i.forEach(function(x,k){
      var key=c.id+'-'+k;items[key]={n:x[0],a:+x[1]||0,b:+x[2]||+x[1]||0};
      h+='<button type="button" class="row" aria-pressed="false" data-k="'+esc(key)+'" data-t="'+esc((x[0]+' '+c.n+' '+c.e).toLowerCase())+'"><span class="tick">✓</span><span class="ic">'+ico(x[0]+' '+c.n)+'</span><span class="nm">'+esc(x[0])+'</span><span class="pr">'+pr(+x[1]||0,+x[2]||0)+'</span></button>';
    });
    h+='</div></div>';
  });
  cats.innerHTML=h;bar.innerHTML=b;$('q').value='';$('empty').classList.remove('show');
  upd();
  if(io)io.disconnect();
  if('IntersectionObserver' in window){
    io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){
      bar.querySelectorAll('a').forEach(function(a){a.classList.toggle('on',a.dataset.id===en.target.id.slice(2))});
      var on=bar.querySelector('a.on');if(on&&bar.scrollWidth>bar.clientWidth){bar.scrollTo({left:on.offsetLeft-24,behavior:'smooth'})}
    }})},{rootMargin:'-30% 0px -60% 0px'});
    cats.querySelectorAll('.cat').forEach(function(c){io.observe(c)});
  }
}
var bill=$('bill'),cnt=$('cnt'),sum=$('sum');
function upd(){
  var keys=Object.keys(sel),lo=0,hi=0;
  keys.forEach(function(k){var it=items[k];lo+=it.a;hi+=it.b});
  bill.classList.toggle('show',keys.length>0);document.body.classList.toggle('hasbill',keys.length>0);
  cnt.textContent=keys.length+(keys.length===1?' service':' services');
  sum.textContent=lo===hi?fmt(lo):fmt(lo)+' – '+fmt(hi);
  if(typeof refreshPick==='function')refreshPick();
}
cats.addEventListener('click',function(e){
  var r=e.target.closest('.row');if(!r)return;
  var k=r.dataset.k,on=r.getAttribute('aria-pressed')!=='true';
  r.setAttribute('aria-pressed',on);if(on)sel[k]=1;else delete sel[k];upd();
});
$('clr').addEventListener('click',function(){sel={};cats.querySelectorAll('.row').forEach(function(r){r.setAttribute('aria-pressed','false')});upd()});
$('q').addEventListener('input',function(){
  var v=this.value.trim().toLowerCase(),any=false;
  cats.querySelectorAll('.cat').forEach(function(c){
    var vis=0;c.querySelectorAll('.row').forEach(function(r){var m=!v||r.dataset.t.indexOf(v)>-1;r.hidden=!m;if(m)vis++});
    c.hidden=!vis;if(vis)any=true;
    var a=bar.querySelector('[data-id="'+c.id.slice(2)+'"]');if(a)a.style.display=vis?'':'none';
  });
  $('empty').classList.toggle('show',!any);
});

/* ---------- category panels + routing ---------- */
var tabs=document.querySelectorAll('.tab');
function show(name){
  ['makeup','salon'].forEach(function(n){$('p-'+n).hidden=(n!==name)});
  tabs.forEach(function(t){t.classList.toggle('on',t.dataset.go===name);t.setAttribute('aria-selected',t.dataset.go===name)});
}
function route(first){
  var h=decodeURIComponent(location.hash.slice(1)),el=h&&document.getElementById(h);
  if(!el){if(first)show('makeup');return}
  var p=el.closest('.panel');if(p)show(p.id.slice(2));
  setTimeout(function(){el.scrollIntoView({behavior:'smooth',block:'start'})},30);[1800,3600].forEach(function(t){setTimeout(function(){if(location.hash.slice(1)===h&&Math.abs(el.getBoundingClientRect().top-(el.classList.contains('sub-head')?96:64))>40)el.scrollIntoView({block:'start'})},t)});
}
window.addEventListener('hashchange',function(){route(false)});
document.addEventListener('click',function(e){
  var g=e.target.closest('[data-go]');if(!g)return;
  var n=g.dataset.go;e.preventDefault();show(n);
  if(location.hash!=='#'+n){location.hash=n}else{route(false)}
});

/* ---------- appointment form ---------- */
var SL=S.slots;
var f=$('f'),svSel=$('s'),dEl=$('d'),slotsEl=$('slots'),pick=$('pick'),errEl=$('err'),waBtn=$('wa'),cp=$('copy'),liveEl=$('live');
var taken={},chosenT='';
function svcList(){
  var mk=['Bridal makeup (not sure which package)'];
  S.packages.forEach(function(p){mk.push(p.name+' package · '+fmt(p.price))});
  S.sessions.forEach(function(g){mk.push(g.title)});
  mk.push('Trial makeup','Goddess / HD makeup','Hair styling','Mehendi','Course enquiry');
  return {makeup:mk,salon:['Salon services (from the price menu)','Threading / waxing','Facial / skin care','Hair cut / styling','Hair colour / treatment','Pedicure / manicure']};
}
function curCat(){return f.querySelector('input[name=cat]:checked').value}
function skey(c,d,t){return c+'_'+d+'_'+t}
var td=new Date();dEl.min=td.getFullYear()+'-'+('0'+(td.getMonth()+1)).slice(-2)+'-'+('0'+td.getDate()).slice(-2);
function renderServices(){
  var c=curCat(),keep=svSel.value;svSel.innerHTML='';
  svcList()[c].forEach(function(v){var o=document.createElement('option');o.textContent=v;svSel.appendChild(o)});
  [].forEach.call(svSel.options,function(o){if(o.textContent===keep)svSel.value=keep});
  refreshPick();
}
function refreshPick(){
  var ls=Object.keys(sel).map(function(k){var it=items[k];return it.n+' ('+pr(it.a,it.b)+')'});
  if(curCat()==='salon'&&ls.length){pick.hidden=false;pick.textContent='From your price menu: '+ls.join(', ')}
  else{pick.hidden=true;pick.textContent=''}
  sync();
}
function renderSlots(){
  var c=curCat(),d=dEl.value;slotsEl.innerHTML='';
  (SL[c]||[]).forEach(function(t){
    var lab=document.createElement('label'),inp=document.createElement('input'),sp=document.createElement('span');
    inp.type='radio';inp.name='t';inp.value=t;
    var busy=!!(d&&taken[skey(c,d,t)]);
    inp.disabled=busy;sp.textContent=tl(t)+(busy?' · booked':'');
    if(busy&&chosenT===t)chosenT='';
    inp.checked=(chosenT===t&&!busy);
    lab.className='slot'+(busy?' off':'');lab.appendChild(inp);lab.appendChild(sp);slotsEl.appendChild(lab);
  });
}
function build(){
  var c=curCat(),n=$('n').value.trim(),ph=$('ph').value.trim(),d=dEl.value,m=$('m').value.trim(),svc=svSel.value;
  var ls=Object.keys(sel).map(function(k){var it=items[k];return '- '+it.n+' ('+pr(it.a,it.b)+')'});
  var msg='Hi Shakila, I would like to book an appointment.\nCategory: '+(c==='makeup'?'Makeup Studio':'Divine Beauty Salon, Madurai')+'\nService: '+svc;
  if(c==='salon'&&ls.length)msg+='\nSelected services:\n'+ls.join('\n')+'\nEstimate: '+sum.textContent;
  msg+='\nDate: '+(d||'-')+'\nTime: '+(chosenT?tl(chosenT):'-')+'\nName: '+(n||'-')+'\nPhone: '+(ph||'-');
  if(m)msg+='\nNotes: '+m;
  msg+='\nPlease confirm the slot.';
  var err='';
  if(!n)err='Please add your name.';else if(!d)err='Please choose a date.';else if(!chosenT)err='Please choose a time.';
  return {msg:msg,err:err};
}
function sync(){waBtn.href='https://wa.me/'+S.contact.wa+'?text='+encodeURIComponent(build().msg)}
f.addEventListener('change',function(e){
  if(e.target.name==='cat'){chosenT='';renderServices();renderSlots()}
  else if(e.target.name==='t'){chosenT=e.target.value}
  else if(e.target===dEl){renderSlots()}
  errEl.textContent='';sync();
});
f.addEventListener('input',function(){sync()});
waBtn.addEventListener('click',function(e){var b=build();if(b.err){e.preventDefault();errEl.textContent=b.err}else{sync();saveBooking()}});
function saveBooking(){
  try{
    var lastK=f.dataset.sent,nowK=[dEl.value,chosenT,$('n').value,$('ph').value,svSel.value].join('|');
    if(lastK===nowK)return;f.dataset.sent=nowK;
    var its=Object.keys(sel).map(function(k){var it=items[k];return it?it.n:''}).filter(Boolean).join(', ');
    fetch('/api/book',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({cat:curCat(),service:svSel.value,items:curCat()==='salon'?its:'',date:dEl.value,time:chosenT,name:$('n').value,phone:$('ph').value,notes:$('m').value,website:($('hp')||{}).value||''})}).catch(function(){});
  }catch(x){}
}
/* confirmed bookings from the studio desk grey out taken slots */
if(location.pathname.indexOf('/admin')!==0){fetch('/api/slots').then(function(r){return r.json()}).then(function(j){(j.taken||[]).forEach(function(k){taken[k]=1});renderSlots()}).catch(function(){})}
cp.addEventListener('click',function(){
  var b=build();if(b.err){errEl.textContent=b.err;return}
  var done=function(){cp.textContent='Copied';setTimeout(function(){cp.textContent='Copy message'},1800)};
  var fb=function(){var t=document.createElement('textarea');t.value=b.msg;document.body.appendChild(t);t.select();try{document.execCommand('copy');done()}catch(x){}t.remove()};
  try{navigator.clipboard.writeText(b.msg).then(done,fb)}catch(x){fb()}
});
$('bwa').addEventListener('click',function(){
  f.querySelector('input[value=salon]').checked=true;chosenT='';renderServices();renderSlots();
});
document.addEventListener('click',function(e){
  var b=e.target.closest('[data-book]');if(!b)return;
  var v=b.dataset.book.split('|'),c=v[0],svc=v[1];
  f.querySelector('input[value='+c+']').checked=true;chosenT='';renderServices();renderSlots();
  var has=false;[].forEach.call(svSel.options,function(o){if(o.textContent===svc){svSel.value=svc;has=true}});
  if(!has){var o=document.createElement('option');o.textContent=svc;svSel.appendChild(o);svSel.value=svc}
  sync();$('book').scrollIntoView({behavior:'smooth',block:'start'});
});

/* ---------- render everything ---------- */
function renderReels(){
  var R=S.reels||{},g=R.goddess||[];
  document.querySelectorAll('[data-reel]').forEach(function(e){
    var k=e.dataset.reel,id=k==='t'?R.transform:g[+k.slice(1)];id=String(id||'').replace(/[^\w-]/g,'');
    if(!id){e.style.display='none';return}e.style.display='';
    var fr=e.querySelector('iframe'),u='https://www.instagram.com/reel/'+id+'/embed';if(fr.getAttribute('src')!==u)fr.setAttribute('src',u);
    e.querySelector('a').href='https://www.instagram.com/reel/'+id+'/';
  });
  var tr=document.getElementById('transformation');if(tr)tr.style.display=(R.transform?'':'none');
}
function renderAll(){
  bindStatic();renderReels();renderLinks();renderGallery();renderPackages();renderCourses();renderMenu();renderServices();renderSlots();
}
renderAll();route(true);
/* live preview from the admin page (same site only, inside an iframe) */
if(window.parent!==window&&/preview=1/.test(location.search)){window.addEventListener('message',function(e){
  if(e.origin!==location.origin||!e.data)return;
  if(e.data.shkS){S=e.data.shkS;renderAll()}
  if(e.data.shkGo){var t=document.querySelector(e.data.shkGo);if(t)t.scrollIntoView({block:'start'})}
})}

/* ---------- live availability + appointment desk (shared database) ---------- */
var cl=window.claude;
function startDesk(db){
  var desk=$('desk');desk.hidden=false;
  var dc=$('dc'),dt=$('dt'),dd=$('dd'),dn=$('dn'),dp=$('dp'),dv=$('dv'),de=$('derr'),list=$('dlist');
  function fill(){dt.innerHTML='';(SL[dc.value]||[]).forEach(function(t){var o=document.createElement('option');o.value=t;o.textContent=tl(t);dt.appendChild(o)})}
  dc.addEventListener('change',fill);fill();
  $('df').addEventListener('submit',function(e){
    e.preventDefault();de.textContent='';
    var n=dn.value.trim(),d=dd.value;
    if(!n||!d){de.textContent='Add a name and a date.';return}
    var k=skey(dc.value,d,dt.value),rec={name:n,phone:dp.value.trim(),cat:dc.value,service:dv.value.trim(),date:d,time:dt.value};
    db.doc('slots/'+k).set({cat:dc.value,date:d,time:dt.value}).then(function(){return db.doc('bookings/'+k).set(rec)}).then(function(){dn.value='';dp.value='';dv.value=''}).catch(function(x){de.textContent='Could not save. '+(x&&x.message||'')});
  });
  db.collection('bookings').orderBy('date').onSnapshot(function(sn){
    list.textContent='';
    if(sn.empty){var p=document.createElement('p');p.className='hint';p.textContent='No appointments yet.';list.appendChild(p);return}
    sn.docs.forEach(function(doc){
      var r=doc.data(),row=document.createElement('div'),tx=document.createElement('span'),bt=document.createElement('button');
      row.className='drow';
      tx.textContent=r.date+' · '+tl(r.time)+' · '+(r.cat==='makeup'?'Makeup':'Salon')+' · '+r.name+(r.phone?' · '+r.phone:'')+(r.service?' · '+r.service:'');
      bt.type='button';bt.className='btn sm';bt.textContent='Remove';
      bt.addEventListener('click',function(){db.doc('slots/'+doc.id).delete().then(function(){return db.doc('bookings/'+doc.id).delete()}).catch(function(){})});
      row.appendChild(tx);row.appendChild(bt);list.appendChild(row);
    });
  },function(){});
}
function renderReviews(){var el=document.getElementById('rv');if(!el||!(S.reviews&&S.reviews.length))return;
 document.getElementById('reviews').hidden=false;
 el.innerHTML=S.reviews.map(function(r){return '<figure class="rv"><div class="stars" aria-label="5 stars">★★★★★</div><blockquote>'+esc(r.t)+'</blockquote><figcaption><b>'+esc(r.n)+'</b><span>'+esc(r.s||'')+' · Google review</span></figcaption></figure>'}).join('');
 document.querySelectorAll('.js-maps').forEach(function(a){a.href=S.contact.maps});
}
renderReviews();
var _ra=renderAll;renderAll=function(){_ra();renderReviews();reveal()};
(function(){var lb=document.getElementById('lb');if(!lb)return;var im=lb.querySelector('img'),cp=lb.querySelector('p');
 document.addEventListener('click',function(e){var f=e.target.closest('#gallery figure');
  if(f){var i=f.querySelector('img');im.src=i.src;im.alt=i.alt;cp.textContent=i.alt;lb.hidden=false;return}
  if(!lb.hidden&&(e.target===lb||e.target.closest('.lbx')))lb.hidden=true});
 document.addEventListener('keydown',function(e){if(e.key==='Escape')lb.hidden=true})})();
function reveal(){if(!('IntersectionObserver' in window))return;
 var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{threshold:.08});
 document.querySelectorAll('.head,.pk,.mini,.cc,.look,.rv,.door,#gallery figure,.about .wrap>*').forEach(function(n){if(!n.classList.contains('rvl')){n.classList.add('rvl');io.observe(n)}})}
reveal();
window.__ready=(/preview=1/.test(location.search)?Promise.resolve(null):fetch('/api/content',{cache:'no-store'})).then(function(r){return r.ok?r.json():null}).then(function(j){
  if(j&&j.text&&j.images){Object.keys(j).forEach(function(k){var v=j[k];S[k]=(v&&typeof v==='object'&&!Array.isArray(v)&&S[k]&&typeof S[k]==='object'&&!Array.isArray(S[k]))?Object.assign({},S[k],v):v});renderAll()}
}).catch(function(){}).then(function(){document.documentElement.classList.remove('ld')});
window.__adminStart=function(token){
  return window.__ready.then(function(){
    function call(path,body,type){return fetch(path,{method:'POST',headers:{'authorization':'Bearer '+token,'content-type':type},body:body})}
    var art={publish:function(){return call('/api/save',JSON.stringify(S),'application/json').then(function(r){if(r.status===401)throw {code:'not_writer'};if(r.status===413)throw {code:'too_large'};if(!r.ok)throw {code:'x'}})}};
    var assets={upload:function(blob){return call('/api/upload',blob,'image/jpeg').then(function(r){if(!r.ok)throw new Error('Upload failed ('+r.status+')');return r.json()})}};
    initEditor(art,assets);
    var f=document.querySelector('.editfab');if(f)f.click();
  });
};

/* =====================================================================
   SITE EDITOR (admin). Edits change S, then "Save and publish" rebuilds
   the whole page document from S and publishes it.
   ===================================================================== */
function initEditor(art,assets){
  var dirty=false,tab='photos',drawer=null,statusEl,bodyEl,tabsEl,timer=null;
  function h(tag,props,kids){var e=document.createElement(tag);for(var k in props||{}){var v=props[k];if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(k,v)}(kids||[]).forEach(function(c){if(c==null)return;e.appendChild(typeof c==='string'?document.createTextNode(c):c)});return e}
  function setStatus(t,bad){if(statusEl){statusEl.textContent=t;statusEl.className='ast'+(bad?' bad':'')}}
  function touch(){dirty=true;setStatus('Unsaved changes');clearTimeout(timer);timer=setTimeout(function(){renderAll()},250)}
  function fld(label,val,set,o){o=o||{};var inp=h(o.area?'textarea':'input',{type:o.area?null:(o.type||'text'),placeholder:o.ph||'',rows:o.rows||null,inputmode:o.mode||null});inp.value=val==null?'':val;inp.addEventListener('input',function(){set(inp.value);touch()});return h('label',{class:'af'},[h('span',{text:label}),inp])}
  function chk(label,val,set){var i=h('input',{type:'checkbox'});i.checked=!!val;i.addEventListener('change',function(){set(i.checked);touch()});return h('label',{class:'ack'},[i,h('span',{text:label})])}
  function mini(text,fn,cls){return h('button',{type:'button',class:'abtn '+(cls||''),onclick:fn,text:text,'aria-label':text})}
  function move(arr,i,d){var j=i+d;if(j<0||j>=arr.length)return;var t=arr[i];arr[i]=arr[j];arr[j]=t;touch();redraw()}
  function remove(arr,i,label){if(confirm_(label)){arr.splice(i,1);touch();redraw()}}
  var pending=null;
  function confirm_(label){return true}
  function del(arr,i){return mini('Delete',function(ev){var b=ev.currentTarget;if(b.dataset.sure){arr.splice(i,1);touch();redraw()}else{b.dataset.sure='1';b.textContent='Tap again to delete';setTimeout(function(){if(b.isConnected){delete b.dataset.sure;b.textContent='Delete'}},3000)}},'danger')}
  function bar(arr,i){return h('div',{class:'arow tools2'},[mini('↑',function(){move(arr,i,-1)}),mini('↓',function(){move(arr,i,1)}),del(arr,i)])}
  function numv(v){var n=parseInt(String(v).replace(/[^\d]/g,''),10);return isNaN(n)?0:n}

  /* image upload */
  function prep(file){return new Promise(function(res,rej){var img=new Image(),u=URL.createObjectURL(file);img.onload=function(){var m=1600,s=Math.min(1,m/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?res(b):rej(new Error('Could not read this image'))},'image/jpeg',.86)};img.onerror=function(){URL.revokeObjectURL(u);rej(new Error('This file is not an image'))};img.src=u})}
  function upload(file){
    if(!assets)return Promise.reject(new Error('Photo upload is not available in this view'));
    return prep(file).then(function(b){return assets.upload(b,{type:'image/jpeg'})}).then(function(r){return r.url||('/_blob/'+r.id)});
  }
  function pickFiles(multi,cb){var i=h('input',{type:'file',accept:'image/*'});if(multi)i.multiple=true;i.addEventListener('change',function(){if(i.files&&i.files.length)cb([].slice.call(i.files))});i.click()}
  function uploadMsg(e){return 'Upload failed: '+((e&&(e.message||e.code))||'unknown error')}

  /* ---- tabs ---- */
  function tabPhotos(){
    var wrap=h('div',{class:'agrid'});
    if(!assets)wrap.appendChild(h('p',{class:'anote',text:'Photo upload is not enabled in this view. Open the page as its owner to upload.'}));
    wrap.appendChild(h('h3',{text:'Page photos'}));
    var slots=[['hero1','Home: large arch'],['hero2','Home: top right'],['hero3','Home: tall right'],['hero4','Home: bottom left'],['portrait','Shakila portrait'],['salon','Salon photo'],['door1','Makeup Studio card'],['door2','Salon card'],['look1','Bridal look'],['look2','Goddess look'],['look3','HD look']];
    slots.forEach(function(s){
      var st=h('span',{class:'ast2'});
      wrap.appendChild(h('div',{class:'acard arow'},[h('img',{class:'athumb',src:S.images[s[0]],alt:''}),h('div',{class:'agrow'},[h('b',{text:s[1]}),st]),mini('Replace photo',function(){pickFiles(false,function(fs){st.textContent='Uploading…';upload(fs[0]).then(function(u){S.images[s[0]]=u;touch();redraw()}).catch(function(e){st.textContent=uploadMsg(e)})})})]));
    });
    [['gallery','Portfolio gallery'],['bts','Round photos under the gallery']].forEach(function(g){
      var arr=S[g[0]],box=h('div',{class:'acard'}),st=h('p',{class:'anote'});
      box.appendChild(h('h3',{text:g[1]}));
      arr.forEach(function(it,i){
        box.appendChild(h('div',{class:'arow'},[h('img',{class:'athumb',src:it.src,alt:''}),h('div',{class:'agrow'},[fld('Caption',it.cap,function(v){it.cap=v})]),bar(arr,i)]));
      });
      box.appendChild(mini('Add photos',function(){pickFiles(true,function(fs){
        var n=0;st.textContent='Uploading 0 of '+fs.length+'…';
        fs.reduce(function(p,f){return p.then(function(){return upload(f).then(function(u){arr.push({src:u,cap:''});n++;st.textContent='Uploading '+n+' of '+fs.length+'…'})})},Promise.resolve()).then(function(){touch();redraw()}).catch(function(e){st.textContent=uploadMsg(e);if(n){touch();redraw()}});
      })},'primary'));
      box.appendChild(st);wrap.appendChild(box);
    });
    return wrap;
  }
  function tabPrices(){
    var wrap=h('div',{class:'agrid'});
    S.menu.forEach(function(c,ci){
      var box=h('div',{class:'acard'});
      box.appendChild(h('div',{class:'arow'},[h('b',{class:'agrow',text:c.n+' '+c.e}),bar(S.menu,ci)]));
      box.appendChild(h('div',{class:'arow'},[fld('Title',c.n,function(v){c.n=v}),fld('Highlighted word',c.e,function(v){c.e=v})]));
      box.appendChild(fld('Note under the title (optional)',c.s,function(v){c.s=v}));
      c.i.forEach(function(x,k){
        box.appendChild(h('div',{class:'arow price'},[fld('Service',x[0],function(v){x[0]=v}),fld('Price ₹',x[1],function(v){x[1]=numv(v)},{mode:'numeric'}),fld('To ₹ (range)',x[2]||'',function(v){var n=numv(v);if(n)x[2]=n;else x.length=2},{mode:'numeric'}),mini('✕',function(){c.i.splice(k,1);touch();redraw()},'danger')]));
      });
      box.appendChild(mini('Add a service',function(){c.i.push(['New service',0]);touch();redraw()},'primary'));
      wrap.appendChild(box);
    });
    wrap.appendChild(mini('Add a category',function(){S.menu.push({id:uid(),n:'New',e:'category',s:'',i:[['New service',0]]});touch();redraw()},'primary'));
    return wrap;
  }
  function tabPackages(){
    var wrap=h('div',{class:'agrid'});
    wrap.appendChild(h('h3',{text:'Wedding packages'}));
    S.packages.forEach(function(p,i){
      var box=h('div',{class:'acard'});
      box.appendChild(h('div',{class:'arow'},[h('b',{class:'agrow',text:p.name||'Package'}),bar(S.packages,i)]));
      box.appendChild(h('div',{class:'arow'},[fld('Name',p.name,function(v){p.name=v}),fld('Price ₹',p.price,function(v){p.price=numv(v)},{mode:'numeric'})]));
      box.appendChild(fld('Makeup brands (comma separated)',(p.brands||[]).join(', '),function(v){p.brands=v.split(',').map(function(x){return x.trim()}).filter(Boolean)}));
      box.appendChild(fld('What is included (one per line)',(p.items||[]).join('\n'),function(v){p.items=lines(v)},{area:1,rows:7}));
      box.appendChild(chk('Highlight as top tier',p.feat,function(v){p.feat=v}));
      wrap.appendChild(box);
    });
    wrap.appendChild(mini('Add a package',function(){S.packages.push({name:'New',price:0,brands:[],items:['First item'],feat:false});touch();redraw()},'primary'));
    wrap.appendChild(h('h3',{text:'Groom and bridesmaid sessions'}));
    S.sessions.forEach(function(g,gi){
      var box=h('div',{class:'acard'});
      box.appendChild(h('div',{class:'arow'},[fld('Group title',g.title,function(v){g.title=v}),bar(S.sessions,gi)]));
      g.list.forEach(function(m,mi){
        var sub=h('div',{class:'asub'});
        sub.appendChild(h('div',{class:'arow'},[fld('Session',m.title,function(v){m.title=v}),fld('Price ₹',m.price,function(v){m.price=numv(v)},{mode:'numeric'}),bar(g.list,mi)]));
        sub.appendChild(fld('Included (one per line)',(m.items||[]).join('\n'),function(v){m.items=lines(v)},{area:1,rows:4}));
        box.appendChild(sub);
      });
      box.appendChild(mini('Add a session',function(){g.list.push({title:'New session',price:0,items:['First item']});touch();redraw()}));
      wrap.appendChild(box);
    });
    wrap.appendChild(mini('Add a group',function(){S.sessions.push({title:'New group',list:[{title:'New session',price:0,items:['First item']}]});touch();redraw()},'primary'));
    wrap.appendChild(h('h3',{text:'Terms and conditions'}));
    var tb=h('div',{class:'acard'});
    S.terms.forEach(function(t,i){tb.appendChild(h('div',{class:'asub'},[h('div',{class:'arow'},[fld('Heading',t.t,function(v){t.t=v}),bar(S.terms,i)]),fld('Text',t.d,function(v){t.d=v},{area:1,rows:2})]))});
    tb.appendChild(mini('Add a term',function(){S.terms.push({t:'New term',d:''});touch();redraw()}));
    tb.appendChild(fld('Highlighted line',S.noref,function(v){S.noref=v}));
    wrap.appendChild(tb);
    return wrap;
  }
  function tabCourses(){
    var wrap=h('div',{class:'agrid'});
    S.courses.forEach(function(g,gi){
      var box=h('div',{class:'acard'});
      box.appendChild(h('div',{class:'arow'},[fld('Group title',g.title,function(v){g.title=v}),bar(S.courses,gi)]));
      g.list.forEach(function(c,ci){
        var sub=h('div',{class:'asub'});
        sub.appendChild(h('div',{class:'arow'},[fld('Course',c.title,function(v){c.title=v}),fld('Fee ₹',c.fee,function(v){c.fee=numv(v)},{mode:'numeric'}),bar(g.list,ci)]));
        sub.appendChild(fld('Duration',c.dur,function(v){c.dur=v}));
        sub.appendChild(fld('What you learn (one per line)',(c.items||[]).join('\n'),function(v){c.items=lines(v)},{area:1,rows:6}));
        sub.appendChild(chk('Show the list open by default',c.open,function(v){c.open=v}));
        box.appendChild(sub);
      });
      box.appendChild(mini('Add a course',function(){g.list.push({title:'New course',fee:0,dur:'',items:['First topic'],open:false});touch();redraw()}));
      wrap.appendChild(box);
    });
    wrap.appendChild(mini('Add a group',function(){S.courses.push({title:'New courses',list:[{title:'New course',fee:0,dur:'',items:['First topic'],open:false}]});touch();redraw()},'primary'));
    var b2=h('div',{class:'acard'});
    b2.appendChild(fld('Complimentary classes (one per line)',(S.comp||[]).join('\n'),function(v){S.comp=lines(v)},{area:1,rows:6}));
    b2.appendChild(fld('Payment note for every course',S.courseTerms,function(v){S.courseTerms=v},{area:1,rows:3}));
    wrap.appendChild(b2);
    return wrap;
  }
  function tabText(){
    var wrap=h('div',{class:'agrid'}),T=S.text;
    wrap.appendChild(h('div',{class:'acard'},[h('h3',{text:'Colour theme'}),h('div',{class:'arow'},[['noir','Black, ivory &amp; gold'],['bean','Coffee bean brown'],['wine','Dark maroon'],['luxe','Espresso &amp; gold'],['crimson','Plum &amp; gold'],['gold','Coffee &amp; gold'],['maroon','Dark maroon'],['coffee','Coffee bean'],['forest','Forest green']].map(function(t){return mini(t[1],function(){S.theme=t[0];applyTheme();touch();redraw()},S.theme===t[0]||(!S.theme&&t[0]==='crimson')?'primary':'')}))]));
    [['tag','Small label above the name',1],['lead','Home introduction',3],['about1','About Shakila, paragraph 1',4],['about2','About Shakila, paragraph 2',3],['salon','Salon description',4],['bookIntro','Booking introduction',3]].forEach(function(r){wrap.appendChild(fld(r[1],T[r[0]],function(v){T[r[0]]=v},{area:1,rows:r[2]}))});
    return wrap;
  }
  function tabContact(){
    var wrap=h('div',{class:'agrid'}),C=S.contact,P=S.stats;
    wrap.appendChild(h('div',{class:'acard'},[
      h('h3',{text:'Contact'}),
      fld('WhatsApp number with country code, digits only',C.wa,function(v){C.wa=v.replace(/[^\d]/g,'')},{mode:'numeric',ph:'917200420047'}),
      fld('WhatsApp number as shown on the page',C.waShow,function(v){C.waShow=v},{ph:'72004 20047'}),
      fld('Phone numbers for calls (comma separated)',(C.calls||[]).join(', '),function(v){C.calls=v.split(',').map(function(x){return x.trim()}).filter(Boolean)}),
      fld('Instagram username (no @)',C.insta,function(v){C.insta=v.replace(/^@/,'').trim()}),
      fld('YouTube channel link (https://…)',C.youtube,function(v){C.youtube=v.trim()}),
      fld('Google Maps link for the salon',C.maps,function(v){C.maps=v.trim()}),
      fld('Salon address',C.address,function(v){C.address=v}),
      fld('Opening hours (shown on the page when filled)',C.hours,function(v){C.hours=v},{ph:'Mon to Sat, 10 AM to 8 PM'})
    ]));
    wrap.appendChild(h('div',{class:'acard'},[
      h('h3',{text:'Numbers on the home page'}),
      fld('Instagram followers',P.followers,function(v){P.followers=v}),
      fld('Posts of work',P.posts,function(v){P.posts=v}),
      fld('Google rating',P.rating,function(v){P.rating=v})
    ]));
    function slotStr(a){return (a||[]).map(function(t){return t.slice(0,2)+':'+t.slice(2)}).join(', ')}
    function slotParse(v){return v.split(',').map(function(x){var m=x.trim().match(/^(\d{1,2}):?(\d{2})$/);return m?('0'+m[1]).slice(-2)+m[2]:null}).filter(Boolean)}
    wrap.appendChild(h('div',{class:'acard'},[
      h('h3',{text:'Appointment times'}),
      h('p',{class:'anote',text:'24-hour format, comma separated. Example: 10:00, 11:00, 14:00'}),
      fld('Makeup Studio times',slotStr(S.slots.makeup),function(v){S.slots.makeup=slotParse(v)}),
      fld('Beauty Salon times',slotStr(S.slots.salon),function(v){S.slots.salon=slotParse(v)})
    ]));
    return wrap;
  }

  var TABS=[['photos','Photos',tabPhotos],['prices','Salon prices',tabPrices],['packages','Packages',tabPackages],['courses','Courses',tabCourses],['text','Text',tabText],['contact','Contact',tabContact]];
  function redraw(){
    if(!bodyEl)return;
    var top=bodyEl.scrollTop;bodyEl.textContent='';
    var t=TABS.filter(function(x){return x[0]===tab})[0];
    bodyEl.appendChild(t[2]());bodyEl.scrollTop=top;
    tabsEl.querySelectorAll('button').forEach(function(b){b.className='atab'+(b.dataset.t===tab?' on':'')});
  }

  /* ---- build + publish the whole page ---- */
  function buildDoc(){
    var css=document.getElementById('site-css').textContent;
    var shell=document.getElementById('shell').innerHTML;
    var json=JSON.stringify(S).replace(/</g,'\\u003c');
    var app=document.getElementById('app').textContent;
    return PREFIX+'<title>Makeup by Shakila</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<link rel="stylesheet" href="'+FONT+'">\n<style id="site-css">'+css+'</style>\n<template id="shell">'+shell+'</template>\n<script type="application/json" id="site-data">'+json+CLOSE_S+'\n<script id="app">'+app+CLOSE_S+'\n'+SUFFIX;
  }
  window.__buildDoc=buildDoc;
  function save(btn){
    btn.disabled=true;setStatus('Publishing…');
    var doc='';
    art.publish(doc).then(function(){dirty=false;setStatus('Saved. The live website is updated.')}).catch(function(e){
      btn.disabled=false;
      var c=e&&e.code;
      if(c==='conflict')setStatus('Someone else published first. The page is reloading with their version; make your edits again.',true);
      else if(c==='not_writer'||c==='not_granted'||c==='not_declared')setStatus('You do not have permission to publish this page.',true);
      else if(c==='too_large')setStatus('The page is too large to publish. Remove some photos.',true);
      else if(c==='rate_limited')setStatus('Publishing too often. Wait a moment and try again.',true);
      else setStatus('Could not publish. Try again in a moment.',true);
    });
  }
  function openDrawer(){
    if(drawer){drawer.hidden=false;redraw();return}
    statusEl=h('span',{class:'ast',text:'No changes yet'});
    var saveBtn=h('button',{type:'button',class:'btn fill sm',text:'Save and publish'});
    saveBtn.addEventListener('click',function(){save(saveBtn)});
    tabsEl=h('div',{class:'atabs'},TABS.map(function(t){var b=h('button',{type:'button',class:'atab','data-t':t[0],text:t[1]});b.addEventListener('click',function(){tab=t[0];redraw()});return b}));
    bodyEl=h('div',{class:'adm-b'});
    var close=h('button',{type:'button',class:'btn sm',text:'Close'});
    close.addEventListener('click',function(){drawer.hidden=true});
    drawer=h('aside',{class:'adm','aria-label':'Edit site'},[
      h('div',{class:'adm-h'},[h('div',{},[h('b',{text:'Edit site'}),h('br'),statusEl]),h('div',{class:'arow'},[close,saveBtn])]),
      tabsEl,bodyEl]);
    document.body.appendChild(drawer);redraw();
  }
  var fab=h('button',{type:'button',class:'editfab',text:'Edit site'});
  fab.addEventListener('click',openDrawer);
  document.body.appendChild(fab);
}
})();

(function(){
if(!/^\/admin/.test(location.pathname))return;
var m=document.createElement('meta');m.name='robots';m.content='noindex,nofollow';document.head.appendChild(m);
document.title='Admin - Makeup by Shakila';
var lock=document.createElement('div');lock.className='lock';lock.id='lock';
lock.innerHTML='<form id="lf"><h1>Admin login</h1><input id="pw" type="password" placeholder="Admin password" autocomplete="current-password" required><button>Open editor</button><p id="le"></p></form>';
document.body.appendChild(lock);
var lf=document.getElementById('lf'),le=document.getElementById('le');
function go(tok){lock.remove();window.__adminStart(tok)}
var t=null;try{t=sessionStorage.getItem('adm')}catch(e){}
if(t)go(t);
lf.addEventListener('submit',function(e){e.preventDefault();le.textContent='';
 fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:document.getElementById('pw').value})})
 .then(function(r){return r.json().then(function(j){return [r.ok,j]})}).then(function(x){
   if(!x[0]){le.textContent=x[1].error||'Wrong password';return}
   try{sessionStorage.setItem('adm',x[1].token)}catch(e){}go(x[1].token)}).catch(function(){le.textContent='Network error'})});
})();
document.addEventListener('error',function(e){if(e.target&&e.target.tagName==='IMG')e.target.style.visibility='hidden'},true);

(function(){
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches,TOUCH=matchMedia('(hover: none),(pointer: coarse)').matches;
if(RM)return;
/* nav hides on scroll down, returns on scroll up */
var hd=document.querySelector('header'),ly=0;
if(hd){hd.style.transition='transform .45s cubic-bezier(.2,.7,.2,1)';
 addEventListener('scroll',function(){var y=scrollY;if(y>ly+6&&y>240)hd.style.transform='translateY(-100%)';else if(y<ly-6)hd.style.transform='';ly=y},{passive:true})}
/* stagger reveal delays */
function stagger(){document.querySelectorAll('.pk-grid,.mini-grid,.cc-grid,.rv-grid,.looks,.door-grid,#gallery,.addons').forEach(function(g){[].forEach.call(g.children,function(c,i){c.style.setProperty('--d',(i%6)*90+'ms')})})}
stagger();setInterval(stagger,1500);
/* floating tiles: gentle bob, scroll depth, cursor repulsion (uses the separate translate property) */
var mx=-999,my=-999,act=false;
if(!TOUCH)addEventListener('pointermove',function(e){mx=e.clientX;my=e.clientY;act=true},{passive:true});
var tiles=[],st={};
function collect(){tiles=[].slice.call(document.querySelectorAll('#gallery figure,.hero2 .bento figure,.look .ph,.door .arch'));tiles.forEach(function(t,i){if(!t._f)t._f={p:Math.random()*6.28,sp:.4+Math.random()*.3,a:4+i%3*3,d:(i%4)*.35+.4,ox:0,oy:0}})}
collect();setInterval(collect,2000);
var t0=performance.now();
function frame(){var t=(performance.now()-t0)/1000,H=innerHeight;
 for(var i=0;i<tiles.length;i++){var el=tiles[i],f=el._f;if(!f)continue;var r=el.getBoundingClientRect();if(r.bottom<-150||r.top>H+150)continue;
  var u=(r.top+r.height/2-H/2)/H,tx=0,ty=0;
  if(act){var dx=r.left+r.width/2-mx,dy=r.top+r.height/2-my,dd=Math.hypot(dx,dy),k=Math.max(0,1-dd/340)*22;tx=dx/(dd||1)*k;ty=dy/(dd||1)*k}
  f.ox+=(tx-f.ox)*.08;f.oy+=(ty-f.oy)*.08;
  var bx=Math.sin(t*f.sp+f.p)*f.a*.5,by=Math.cos(t*f.sp*.9+f.p)*f.a-u*f.d*26;
  el.style.translate=(bx+f.ox).toFixed(2)+'px '+(by+f.oy).toFixed(2)+'px'}
 requestAnimationFrame(frame)}
if(!TOUCH)requestAnimationFrame(frame);
/* hero: gold petals and sparkles that fall, tap to burst */
var hero=document.querySelector('.hero2');
if(hero){hero.style.position='relative';
 var cv=document.createElement('canvas');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';hero.insertBefore(cv,hero.firstChild);
 var cx=cv.getContext('2d'),P=[],dpr=Math.min(2,devicePixelRatio||1),W=0,Hh=0,vis=true;
 function rs(){var b=hero.getBoundingClientRect();W=b.width;Hh=b.height;cv.width=W*dpr;cv.height=Hh*dpr;cx.setTransform(dpr,0,0,dpr,0,0)}rs();addEventListener('resize',rs);
 new IntersectionObserver(function(e){vis=e[0].isIntersecting}).observe(hero);
 var cols=['#f3dcae','#c9a46a','#e8c98a','#a9824a','#fff3d6'];
 function add(x,y,vx,vy,big){if(P.length>90)P.shift();P.push({x:x,y:y,vx:vx,vy:vy,s:big?5+Math.random()*6:2+Math.random()*3,r:Math.random()*6,vr:(Math.random()-.5)*.1,c:cols[Math.random()*cols.length|0],kind:Math.random()<.5?0:1,life:0,max:big?260:600})}
 hero.addEventListener('pointerdown',function(e){if(e.target.closest('a,button'))return;var b=hero.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;for(var i=0;i<18;i++){var a=-Math.PI/2+(Math.random()-.5)*2.4,v=3+Math.random()*5;add(x,y,Math.cos(a)*v,Math.sin(a)*v,true)}});
 if(!TOUCH)setInterval(function(){if(vis&&!document.hidden)add(Math.random()*W,-10,(Math.random()-.5)*.4,.5+Math.random()*.6,false)},700);
 (function draw(){requestAnimationFrame(draw);if(!vis)return;cx.clearRect(0,0,W,Hh);
  for(var i=P.length-1;i>=0;i--){var p=P[i];p.life++;p.vy+=p.max<300?.12:.004;p.vx*=.995;p.x+=p.vx+Math.sin(p.life*.03+p.r)*.25;p.y+=p.vy;p.r+=p.vr;
   var al=Math.max(0,1-p.life/p.max);if(al<=0||p.y>Hh+20){P.splice(i,1);continue}
   cx.save();cx.globalAlpha=al*.9;cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;
   if(p.kind){cx.beginPath();cx.moveTo(0,-p.s);cx.lineTo(p.s*.6,0);cx.lineTo(0,p.s);cx.lineTo(-p.s*.6,0);cx.fill()}else{cx.beginPath();cx.ellipse(0,0,p.s*.55,p.s*.9,0,0,6.283);cx.fill()}
   cx.restore()}})();
 /* mouse tilt of the hero photos */
 if(!TOUCH){var bn=hero.querySelector('.bento');if(bn){bn.style.perspective='900px';hero.addEventListener('pointermove',function(e){var b=hero.getBoundingClientRect(),px=(e.clientX-b.left)/b.width-.5,py=(e.clientY-b.top)/b.height-.5;bn.style.transform='rotateY('+(px*8).toFixed(2)+'deg) rotateX('+(-py*5).toFixed(2)+'deg)'});hero.addEventListener('pointerleave',function(){bn.style.transform=''});bn.style.transition='transform .4s ease-out'}}
}
})();

(function(){
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches,TOUCH=matchMedia('(hover: none),(pointer: coarse)').matches,ADM=/^\/admin/.test(location.pathname);
if(RM)return;
/* scroll progress line */
var bar=document.createElement('div');bar.style.cssText='position:fixed;left:0;top:0;height:2px;width:100%;transform-origin:0 50%;transform:scaleX(0);background:linear-gradient(90deg,#c9a46a,#e7c98b);z-index:9998;pointer-events:none';document.body.appendChild(bar);
function prog(){var h=document.documentElement.scrollHeight-innerHeight;bar.style.transform='scaleX('+(h>0?Math.min(1,scrollY/h):0)+')'}
addEventListener('scroll',prog,{passive:true});prog();
/* hero title: words rise one by one */
var h1=document.querySelector('.hero2 h1');
if(h1&&!h1.dataset.split){h1.dataset.split=1;var n=0;
 (function walk(node){[].slice.call(node.childNodes).forEach(function(c){
  if(c.nodeType===3){var f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(function(w){if(!w)return;if(/^\s+$/.test(w)){f.appendChild(document.createTextNode(w));return}
   var o=document.createElement('span');o.style.cssText='display:inline-block;overflow:hidden;vertical-align:bottom;padding-bottom:.12em';var i=document.createElement('span');i.textContent=w;i.style.cssText='display:inline-block;transform:translateY(110%);transition:transform 1.1s cubic-bezier(.16,1,.3,1) '+(.25+n*.14)+'s';n++;o.appendChild(i);f.appendChild(o);setTimeout(function(){i.style.transform='none'},50)});c.replaceWith(f)}
  else if(c.nodeType===1)walk(c)})})(h1);
 h1.style.animation='none';h1.style.opacity=1}
/* count-up numbers */
var cio=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;cio.unobserve(e.target);var el=e.target,t=el.textContent,m=t.match(/[\d.]+/);if(!m)return;var end=parseFloat(m[0]),dec=(m[0].split('.')[1]||'').length,t0=performance.now();
 (function tick(now){var p=Math.min(1,(now-t0)/1600),v=end*(1-Math.pow(1-p,4));el.textContent=t.replace(m[0],v.toFixed(dec));if(p<1)requestAnimationFrame(tick);else el.textContent=t})(t0)})},{threshold:.6});
setTimeout(function(){document.querySelectorAll('.mstats b,.stats b').forEach(function(b){if(/\d/.test(b.textContent))cio.observe(b)})},600);
/* image parallax on hover */
if(!TOUCH)document.addEventListener('pointermove',function(e){var f=e.target.closest&&e.target.closest('#gallery figure,.look .ph,.door .arch');document.querySelectorAll('.zm').forEach(function(x){if(x!==f){x.classList.remove('zm');var im=x.querySelector('img');if(im)im.style.transform=''}});
 if(!f)return;f.classList.add('zm');var im=f.querySelector('img');if(!im)return;var r=f.getBoundingClientRect();im.style.transition='transform .25s ease-out';im.style.transform='scale(1.1) translate('+(-((e.clientX-r.left)/r.width-.5)*16).toFixed(1)+'px,'+(-((e.clientY-r.top)/r.height-.5)*16).toFixed(1)+'px)'},{passive:true});
/* photos fade in as they load */
function fades(){document.querySelectorAll('#gallery img,.look img,.door img,.bento img,.about img').forEach(function(i){if(i._fd)return;i._fd=1;if(i.complete&&i.naturalWidth)return;i.style.opacity=0;i.style.transition='opacity .9s ease';var ok=function(){i.style.opacity=1};i.addEventListener('load',ok);i.addEventListener('error',ok);setTimeout(ok,4000)})}
fades();setInterval(fades,2000);
/* drifting gold petals across the whole page, pushed by the cursor */
var cv=document.createElement('canvas');cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50';document.body.appendChild(cv);
var cx=cv.getContext('2d'),dpr=1,W=0,H=0;
function rs(){W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;cx.setTransform(dpr,0,0,dpr,0,0)}rs();addEventListener('resize',rs);
var N=TOUCH?0:8,ps=[],mx=-999,my=-999,lastY=scrollY,cols=['#e7c98b','#c9a46a','#d9b27a'];
for(var i=0;i<N;i++)ps.push({x:Math.random()*W,y:Math.random()*H,z:.5+Math.random()*1,r:Math.random()*6,vr:(Math.random()-.5)*.02,ph:Math.random()*6.28,ox:0,oy:0,c:cols[i%3],k:i%2});
if(!TOUCH)addEventListener('pointermove',function(e){mx=e.clientX;my=e.clientY},{passive:true});
(function loop(t){requestAnimationFrame(loop);if(document.hidden)return;var dy=scrollY-lastY;lastY=scrollY;cx.clearRect(0,0,W,H);
 ps.forEach(function(p){p.y+=.18*p.z-dy*.18*p.z;p.x+=Math.sin(t/1800+p.ph)*.35*p.z;p.r+=p.vr;
  var dx=p.x-mx,dd=p.y-my,d=Math.hypot(dx,dd),k=d<200?(1-d/200)*36:0;p.ox+=((dx/(d||1))*k-p.ox)*.08;p.oy+=((dd/(d||1))*k-p.oy)*.08;
  if(p.y>H+30)p.y=-30;if(p.y<-40)p.y=H+30;if(p.x>W+30)p.x=-30;if(p.x<-30)p.x=W+30;
  cx.save();cx.globalAlpha=.55;cx.translate(p.x+p.ox,p.y+p.oy);cx.rotate(p.r);cx.fillStyle=p.c;var s=7*p.z;cx.beginPath();
  if(p.k){cx.moveTo(0,-s);cx.lineTo(s*.55,0);cx.lineTo(0,s);cx.lineTo(-s*.55,0);cx.fill()}else{cx.ellipse(0,0,s*.5,s*.85,0,0,6.283);cx.fill()}cx.restore()})})(0);
})();
