/* Grid pulse: a fine grid that takes soft bridal colour where the pointer passes.
   Plain-JS port of the React GridPulse component (this site has no React/Tailwind). */
(function(){
var host=document.querySelector('.hero2');
if(!host||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var CELL=26,REACH=2.6,AMBIENT=2,MAXLIT=160,AVOID='.hero2 h1,.hero2 p,.hero2 .btn,.hero2 a,.hero2 button,.hero2 .bento';
var HUES=[345,335,355,25,38,48],TINTS=[72,65,58,51],FAINT=.1,FADE=2.2,PAD=5,FIN=160,FOUT=750;
if(getComputedStyle(host).position==='static')host.style.position='relative';
var box=document.createElement('div');box.setAttribute('aria-hidden','true');
box.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0;'+
'background-image:linear-gradient(to right,rgba(255,235,225,.07) 1px,transparent 1px),linear-gradient(to bottom,rgba(255,235,225,.07) 1px,transparent 1px);background-size:'+CELL+'px '+CELL+'px;'+
'-webkit-mask-image:linear-gradient(to bottom,#000 88%,transparent);mask-image:linear-gradient(to bottom,#000 88%,transparent)';
var cv=document.createElement('canvas');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%';
box.appendChild(cv);host.insertBefore(box,host.firstChild);
var ctx=cv.getContext('2d'),cols=1,rows=1,W=0,H=0,clear=[],cells=new Map(),frame=0,visible=true;
function measureText(){var b=box.getBoundingClientRect();clear=[];host.querySelectorAll(AVOID.replace(/\.hero2 /g,'')).forEach(function(n){
var r=document.createRange();r.selectNodeContents(n);var ls=[].slice.call(r.getClientRects()).filter(function(x){return x.width>0&&x.height>0});
if(!ls.length)ls=[n.getBoundingClientRect()];ls.forEach(function(x){clear.push({l:x.left-b.left-PAD,t:x.top-b.top-PAD,r:x.right-b.left+PAD,b:x.bottom-b.top+PAD})})})}
function measure(){W=box.clientWidth;H=box.clientHeight;cols=Math.max(1,Math.ceil(W/CELL));rows=Math.max(1,Math.ceil(H/CELL));
var d=Math.min(devicePixelRatio||1,2);cv.width=Math.round(W*d);cv.height=Math.round(H*d);ctx.setTransform(d,0,0,d,0,0);measureText();wake()}
function bright(c,r){var x=c*CELL+CELL/2,y=r*CELL+CELL/2,n=1e9;for(var i=0;i<clear.length;i++){var q=clear[i],dx=Math.max(q.l-x,0,x-q.r),dy=Math.max(q.t-y,0,y-q.b);n=Math.min(n,Math.hypot(dx,dy));if(!n)break}
return n===1e9?1:FAINT+(1-FAINT)*Math.min(1,n/(FADE*CELL))}
function ink(){return'hsl('+HUES[Math.random()*HUES.length|0]+' 85% '+TINTS[Math.random()*TINTS.length|0]+'%)'}
var eo=function(t){return 1-(1-t)*(1-t)},ei=function(t){return t*t};
function draw(now){frame=0;ctx.clearRect(0,0,W,H);cells.forEach(function(c,k){var a;
if(now<c.until)a=eo(Math.min(1,(now-c.born)/FIN));else{var t=(now-c.until)/FOUT;if(t>=1){cells.delete(k);return}a=1-ei(t)}
ctx.globalAlpha=a*c.dim*.85;ctx.fillStyle=c.col;ctx.fillRect(c.c*CELL+1,c.r*CELL+1,CELL-1,CELL-1)});
ctx.globalAlpha=1;if(cells.size)frame=requestAnimationFrame(draw)}
function wake(){if(!frame)frame=requestAnimationFrame(draw)}
function light(c,r,hold){if(c<0||r<0||c>=cols||r>=rows||cells.size>=MAXLIT)return;var k=c+','+r,now=performance.now(),o=cells.get(k);if(o&&now<o.until)return;
var born=now;if(o){var f=1-ei(Math.min(1,(now-o.until)/FOUT));born=now-(1-Math.sqrt(1-f))*FIN}
cells.set(k,{c:c,r:r,col:o?o.col:ink(),dim:bright(c,r),born:born,until:now+hold});wake()}
var at=null,pend=0;
function paint(){pend=0;if(!at)return;var cx=Math.floor(at.x/CELL),cy=Math.floor(at.y/CELL),s=Math.ceil(REACH);
for(var dy=-s;dy<=s;dy++)for(var dx=-s;dx<=s;dx++){var a=Math.hypot(dx,dy);if(a>REACH)continue;if(Math.random()>1-a/(REACH+.6))continue;light(cx+dx,cy+dy,260+Math.random()*900)}}
addEventListener('pointermove',function(e){var b=box.getBoundingClientRect();at={x:e.clientX-b.left,y:e.clientY-b.top};if(!pend)pend=requestAnimationFrame(paint)},{passive:true});
(function drift(){setTimeout(drift,1400+Math.random()*1800);if(!visible||document.hidden)return;for(var i=0;i<AMBIENT;i++)light(Math.random()*cols|0,Math.random()*rows|0,900+Math.random()*1600)})();
if('IntersectionObserver'in window)new IntersectionObserver(function(e){visible=e[0].isIntersecting}).observe(host);
if('ResizeObserver'in window)new ResizeObserver(measure).observe(box);else addEventListener('resize',measure);
measure();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(measureText);
addEventListener('load',measureText);
})();
