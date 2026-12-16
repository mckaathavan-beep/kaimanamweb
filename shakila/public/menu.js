/* Phone menu: burger that opens the page links */
(function(){
var hd=document.querySelector('body>header'),nav=hd&&hd.querySelector('.hnav');if(!nav||/^\/admin/.test(location.pathname)&&0)return;
var wrap=hd.querySelector('.wrap');
var b=document.createElement('button');b.type='button';b.className='burger';b.setAttribute('aria-label','Open menu');b.setAttribute('aria-expanded','false');b.innerHTML='<i></i><i></i><i></i>';
wrap.appendChild(b);
var p=document.createElement('div');p.className='mpanel';p.hidden=true;
var h='';[].slice.call(nav.children).forEach(function(c){if(c.classList.contains('dd')){h+='<div class="mg">'+c.querySelector('button').firstChild.textContent.trim()+'</div>';c.querySelectorAll('.ddm a').forEach(function(a){h+='<a class="ms" href="'+a.getAttribute('href')+'">'+a.textContent+'</a>'})}else h+='<a href="'+c.getAttribute('href')+'">'+c.textContent+'</a>'});
var wa=hd.querySelector('.js-wa');
h+='<a class="mwa js-wa" target="_blank" rel="noopener" href="'+((wa&&wa.getAttribute('href'))||'#book')+'">WhatsApp</a>';
p.innerHTML=h;hd.appendChild(p);
function set(o){hd.classList.toggle('mopen',o);p.hidden=!o;b.setAttribute('aria-expanded',o);b.setAttribute('aria-label',o?'Close menu':'Open menu')}
b.addEventListener('click',function(){set(p.hidden)});
p.addEventListener('click',function(e){if(e.target.closest('a'))set(false)});
document.addEventListener('keydown',function(e){if(e.key==='Escape')set(false)});
addEventListener('resize',function(){if(innerWidth>1260)set(false)});

/* one-time hint pointing at the menu button */
(function(){
try{if(sessionStorage.getItem('shk_tip'))return}catch(e){}
var tries=0,tip;
function show(){
  if(document.querySelector('.wl')&&tries++<40)return setTimeout(show,800);
  if(getComputedStyle(b).display==='none')return;
  tip=document.createElement('div');tip.className='mtip';tip.setAttribute('role','status');tip.innerHTML='Tap here for the menu';hd.appendChild(tip);
  try{sessionStorage.setItem('shk_tip','1')}catch(e){}
  setTimeout(hide,9000);
}
function hide(){if(tip){tip.remove();tip=null}}
b.addEventListener('click',hide);
setTimeout(show,1800);
})();
})();
