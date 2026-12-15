/* Welcome dialog: shows once per visit */
(function(){
if(/^\/admin/.test(location.pathname)||/preview=1/.test(location.search))return;
try{if(sessionStorage.getItem('shk_welcome'))return}catch(e){}
var css=document.createElement('style');css.textContent=
'.wl{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:18px;background:rgba(20,3,8,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;transition:opacity .45s}'+
'.wl.on{opacity:1}'+
'.wl__box{position:relative;width:min(420px,100%);padding:38px 28px 28px;border-radius:26px;text-align:center;color:#f6ece1;background:radial-gradient(90% 60% at 80% 0%,#7d1a2f,transparent),linear-gradient(180deg,#3a0b17,#220610);border:1px solid #d9a67966;box-shadow:0 40px 90px -20px #000;transform:translateY(24px) scale(.94);transition:transform .55s cubic-bezier(.2,.9,.3,1.2)}'+
'.wl.on .wl__box{transform:none}'+
'.wl__x{position:absolute;top:10px;right:12px;width:36px;height:36px;border:0;border-radius:50%;background:#ffffff14;color:#f6ece1;font-size:20px;line-height:1;cursor:pointer}'+
'.wl__ph{width:84px;height:84px;margin:0 auto 14px;border-radius:50%;overflow:hidden;border:2px solid #d9a679;box-shadow:0 0 0 5px #d9a67933}'+
'.wl__ph img{width:100%;height:100%;object-fit:cover;object-position:60% 14%;transform:scale(2.4);transform-origin:60% 16%}'+
'.wl__hi{font:400 3rem/1 "Pinyon Script","Cormorant Garamond",cursive;color:#d9a679;margin:0}'+
'.wl__t{font:400 1.7rem/1.15 "Bodoni Moda",Georgia,serif;margin:6px 0 12px}'+
'.wl__p{font:400 .98rem/1.6 Outfit,Arial,sans-serif;color:#f6ece1cc;margin:0 0 20px}'+
'.wl__b{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}'+
'.wl__b a,.wl__b button{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 22px;border-radius:99px;font:500 .92rem Outfit,Arial,sans-serif;text-decoration:none;cursor:pointer;border:1px solid #d9a679}'+
'.wl__b a{background:#d9a679;color:#2a0711}.wl__b button{background:transparent;color:#f6ece1}'+
'@media(prefers-reduced-motion:reduce){.wl,.wl__box{transition:none}}';
document.head.appendChild(css);
function show(){
var img=document.querySelector('[data-img="portrait"]');var src=img?img.getAttribute('src'):'/img/founder2.jpg';
var wa=document.querySelector('a.js-wa');var href=wa&&wa.getAttribute('href')&&wa.getAttribute('href')!=='#'?wa.getAttribute('href'):'#book';
var d=document.createElement('div');d.className='wl';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Welcome');
d.innerHTML='<div class="wl__box"><button class="wl__x" type="button" aria-label="Close">&times;</button><div class="wl__ph"><img alt="" src="'+src+'"></div><p class="wl__hi">Hi angels,</p><h2 class="wl__t">Welcome to Makeup by Shakila</h2><p class="wl__p">Bridal, goddess and HD makeup, hair styling and a full beauty salon in Madurai. Have a look around, and message me when you are ready to book your glow.</p><div class="wl__b"><button type="button" data-c>Explore the site</button><a href="'+href+'" target="_blank" rel="noopener">Book on WhatsApp</a></div></div>';
document.body.appendChild(d);
requestAnimationFrame(function(){requestAnimationFrame(function(){d.classList.add('on')})});
function close(){d.classList.remove('on');try{sessionStorage.setItem('shk_welcome','1')}catch(e){}setTimeout(function(){d.remove()},500);document.removeEventListener('keydown',k)}
function k(e){if(e.key==='Escape')close()}
document.addEventListener('keydown',k);
d.addEventListener('click',function(e){if(e.target===d||e.target.closest('[data-c],.wl__x'))close();else if(e.target.closest('a'))close()});
d.querySelector('[data-c]').focus();
}
function go(){setTimeout(show,1200)}
go();
})();
