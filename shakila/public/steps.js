(function(){
if(!window.gsap||!window.ScrollTrigger||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
gsap.registerPlugin(ScrollTrigger);
var sl=document.querySelectorAll('#steps .sl');
sl.forEach(function(s,i){if(i===sl.length-1)return;
var sp=s.querySelector('.sp'),c=s.querySelector('.sc');
gsap.to(c,{rotationZ:(Math.random()-.5)*10,scale:.7,rotationX:40,ease:'power1.in',scrollTrigger:{trigger:s,pin:sp,start:'top 0%',end:'+='+innerHeight,scrub:true}});
gsap.to(c,{autoAlpha:0,ease:'power1.in',scrollTrigger:{trigger:c,start:'top -80%',end:'+='+(innerHeight*.5),scrub:true}});
});
})();
