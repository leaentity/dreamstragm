/* 日历首页（一级界面）。插画目前是按 Figma 稿描的占位 SVG；
   拿到导出素材后，只需替换 backdrop()、SHEEP 和 DUCK。 */
const DreamCalendar=(()=>{
 const pad=n=>String(n).padStart(2,'0');
 function shift(month,delta){const [y,m]=month.split('-').map(Number),d=new Date(y,m-1+delta,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`;}
 // 周一开头；前后补空鸭子到整周。
 function cells(month){const [y,m]=month.split('-').map(Number),lead=(new Date(y,m-1,1).getDay()+6)%7,days=new Date(y,m,0).getDate(),total=Math.ceil((lead+days)/7)*7;
  return Array.from({length:total},(_,i)=>{const n=i-lead+1;return n<1||n>days?null:{day:n,date:`${month}-${pad(n)}`};});}
 // 临时素材：设计稿的画面截图（800×1200）。下面的坐标都是这张图里的像素；
 // 换成 Figma 3x 导出图时，只需改 REF 和这些裁切框。
 const REF='assets/calendar/home-ref.jpg';
 const crop=(x,y,w,h,extra='',cls='')=>`<svg class="${cls}" viewBox="${x} ${y} ${w} ${h}" aria-hidden="true"><image href="${REF}" width="800" height="1200"/>${extra}</svg>`;
 const patch=(x,y,w,h,cls)=>`<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>`;
 // 鸭子：空位、白色、蓝色。原图里的数字用同色小块盖住，再由代码写入当月日期。
 const ducks={empty:()=>crop(63,727,97.4,66),white:()=>crop(549.8,727,97.4,66,patch(560,756,22,24,'cal-paper-fill')),filled:()=>crop(452.6,727,97.4,66,patch(459,756,21,23,'cal-duck-fill'))};
 // [标题, 动作, 热区 x, y, w, h, 中文标签遮盖框]
 const actions=[['Write','new',322,198,140,132,[346,294,94,36]],['Speak','newVoice',500,198,142,140,[516,298,112,40]],['Patterns','calPatterns',252,368,126,122,[258,454,118,36]],['Stats','calStats',420,368,120,122,[438,450,84,38]],['Dream Book','calBook',582,372,134,120,[582,454,134,38]]];
 const BOX={x:50,y:130,w:698,h:546};
 function view({month,today,dreams,L,esc,locale}){const [y,m]=month.split('-').map(Number),current=today.startsWith(month);
  const name=new Intl.DateTimeFormat('en',{month:'short'}).format(new Date(y,m-1,1)).toUpperCase();
  const week=locale==='zh-CN'?['一','二','三','四','五','六','日']:['MON','TUE','WED','THU','FRI','SAT','SUN'];
  const list=cells(month);
  const duck=c=>{if(!c)return `<span class="duck duck-empty" aria-hidden="true">${ducks.empty()}</span>`;
   const count=dreams.filter(d=>d.date===c.date).length,future=c.date>today;
   const label=`${c.date} · ${count?L('Dreams recorded: {count}',{count}):future?L('Not yet'):L('No dream yet. Add one')}`;
   return `<button class="duck${count?' duck-filled':''}${c.date===today?' duck-today':''}${future?' duck-future':''}" data-a="calDay:${c.date}" aria-label="${esc(label)}"${future&&!count?' disabled':''}>${count?ducks.filled():ducks.white()}<b>${c.day}</b></button>`;};
  const zh=locale==='zh-CN';
  const spot=([t,a,x,y,w,h,[lx,ly,lw,lh]])=>`<button class="sheep" data-a="${a}" aria-label="${esc(L(t))}" style="left:${(x-BOX.x)/BOX.w*100}%;top:${(y-BOX.y)/BOX.h*100}%;width:${w/BOX.w*100}%;height:${h/BOX.h*100}%">${crop(x,y,w,h,zh?patch(lx,ly,lw,lh,'cal-wash-fill')+`<text x="${lx+lw/2}" y="${ly+lh-7}">${L(t)}</text>`:'')}</button>`;
  return `<div class="cal"><div class="cal-top"><div class="cal-month"><span>${pad(m)}</span><button data-a="calMonth:-1" aria-label="${esc(L('Previous month'))}">‹</button><button data-a="calMonth:1" aria-label="${esc(L('Next month'))}">›</button></div><button class="cal-date" data-a="settings" aria-label="${esc(L('Settings'))}"><span>${name}</span><span>${current?today.slice(8):y}</span></button></div>
<div class="cal-art"><div class="cal-art-box">${crop(BOX.x,BOX.y,BOX.w,BOX.h,patch(630,126,120,32,'cal-paper-fill')+patch(50,126,92,8,'cal-paper-fill'))}${actions.map(spot).join('')}</div></div>
${zh?`<div class="cal-week" aria-hidden="true">${week.map(w=>`<span>${w}</span>`).join('')}</div>`:crop(62.6,703,682,24,'','cal-weekart')}
<div class="cal-grid" role="group" aria-label="${esc(`${y}-${pad(m)}`)}">${list.map(duck).join('')}</div></div>`;
 }
 return {view,cells,shift};
})();
if(typeof module!=='undefined')module.exports=DreamCalendar;
