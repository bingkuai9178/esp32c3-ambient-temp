const $=id=>document.getElementById(id);
const style=document.createElement('style');
style.textContent=`
*{box-sizing:border-box;margin:0;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
body{background:#fff;color:#000;min-height:100vh;padding:28px 18px 40px;transition:background .3s,color .3s}
body.dark{background:#000;color:#fff}
#rain{position:fixed;inset:0;pointer-events:none}
.wrap{position:relative;max-width:520px;margin:0 auto;display:flex;flex-direction:column;gap:16px}
.top{display:flex;justify-content:space-between;align-items:center}
h1{font-size:28px;font-weight:700}
.sub{opacity:.55;font-size:13px;margin-top:4px}
.card{background:rgba(128,128,128,.10);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(128,128,128,.25);border-radius:24px;padding:22px}
.label{font-size:13px;opacity:.55;margin-bottom:6px}
.big{font-size:76px;font-weight:200;line-height:1}
.big small{font-size:28px;opacity:.5}
.status{font-size:17px;font-weight:600;margin-top:10px}
.note{font-size:13px;opacity:.55;margin-top:8px;line-height:1.6}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.num{font-size:34px;font-weight:300}
.num small{font-size:15px;opacity:.5}
button{border:1px solid rgba(128,128,128,.35);background:rgba(128,128,128,.12);color:inherit;border-radius:999px;padding:9px 18px;font-size:15px;cursor:pointer}
button:active{opacity:.6}
input[type=file]{width:100%;font-size:14px;margin-bottom:12px;color:inherit}
.row{display:flex;gap:10px;align-items:center}
.danger{color:#e33}
`;
document.head.appendChild(style);
document.body.innerHTML=`
<canvas id="rain"></canvas>
<main class="wrap">
  <div class="top">
    <div><h1>环境温度</h1><div class="sub"><span id="conn">连接中…</span> · <span id="clock"></span></div></div>
    <button id="theme">昼夜</button>
  </div>
  <section class="card">
    <div class="label">估算环境温度</div>
    <div class="big"><span id="ambient">--.-</span><small> °C</small></div>
    <div class="status" id="status">等待数据…</div>
    <div class="note">芯片温度减去温差估算，温差可在下方调整并保存，仅作大概参考。低于 18°C 建议检查保暖，高于 27°C 注意降温。</div>
  </section>
  <div class="grid">
    <section class="card"><div class="label">芯片温度</div><div class="num"><span id="chip">--.-</span><small> °C</small></div></section>
    <section class="card"><div class="label">温差（可调）</div><div class="row"><input type="number" id="offset" step="0.1" min="0" max="30" style="width:90px"><button id="saveoffset">保存</button></div><div class="note" id="offmsg"></div></section>
  </div>
  <section class="card">
    <div class="label">固件更新</div>
    <input type="file" id="fw" accept=".bin">
    <div class="row"><button id="upload">上传更新</button><span class="note" id="upmsg"></span></div>
    <div class="note">选择 ota 固件包上传，更新后设备自动重启，Wi-Fi 设置保留。</div>
  </section>
  <section class="card">
    <div class="label">恢复出厂设置</div>
    <button id="reset" class="danger">恢复出厂</button>
    <div class="note">清除 Wi-Fi 设置，重启后重新配网。也可以长按板子 BOOT 键 5 秒。</div>
  </section>
</main>`;
if(matchMedia('(prefers-color-scheme: dark)').matches)document.body.classList.add('dark');
$('theme').onclick=()=>document.body.classList.toggle('dark');
setInterval(()=>{$('clock').textContent=new Date().toLocaleTimeString('zh-CN',{hour12:false})},1000);
function show(id,v){if(typeof v==='number'&&isFinite(v))$(id).textContent=v.toFixed(1)}
const es=new EventSource('/events');
es.onopen=()=>$('conn').textContent='已连接';
es.onerror=()=>$('conn').textContent='连接中断，重连中…';
es.addEventListener('state',e=>{
  const d=JSON.parse(e.data);
  if(d.id==='sensor/估算环境温度'){show('ambient',d.value);
    if(typeof d.value==='number')$('status').textContent=d.value<18?'偏冷，注意保暖':d.value>27?'偏热，注意降温':'温度舒适';}
  if(d.id==='sensor/芯片温度')show('chip',d.value);
  if(d.id==='number/温差'&&document.activeElement!==$('offset'))$('offset').value=Number(d.value).toFixed(1);
});
$('saveoffset').onclick=async()=>{
  const v=parseFloat($('offset').value);
  if(!isFinite(v)){$('offmsg').textContent='请输入数字';return}
  const r=await fetch('/number/温差/set?value='+v,{method:'POST',body:''});
  $('offmsg').textContent=r.ok?'已保存，重启不丢失':'保存失败';
};
$('upload').onclick=async()=>{
  const f=$('fw').files[0];
  if(!f){$('upmsg').textContent='先选择固件包';return}
  $('upmsg').textContent='上传中…';
  const fd=new FormData();fd.append('update',f);
  try{const r=await fetch('/update',{method:'POST',body:fd});
    $('upmsg').textContent=r.ok?'更新成功，设备重启中…':'更新失败';}
  catch(e){$('upmsg').textContent='更新失败';}
};
$('reset').onclick=async()=>{
  if(!confirm('确定恢复出厂设置？Wi-Fi 设置会被清除。'))return;
  await fetch('/switch/恢复出厂设置/turn_on',{method:'POST',body:''});
};
// 巨魔图标雨（与网站同款：单 canvas、DPR 上限、后台暂停）
const ICON='data:image/png;base64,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';
const c=$('rain'),x=c.getContext('2d');const img=new Image();img.src=ICON;
let W=0,H=0,drops=[];
function makeDrop(any){const s=36+Math.random()*50;
 return{x:Math.random()*W,y:any?Math.random()*H:-s-10-Math.random()*H*.35,s,
 vy:285+Math.random()*330,sway:Math.random()*6.28,amp:3+Math.random()*7,
 rot:(Math.random()-.5)*.7,vr:(Math.random()-.5)*.55,alpha:.30+Math.random()*.38}}
function resize(){const dpr=Math.min(1.5,devicePixelRatio||1);W=innerWidth;H=innerHeight;
 c.width=W*dpr;c.height=H*dpr;c.style.width=W+'px';c.style.height=H+'px';
 x.setTransform(dpr,0,0,dpr,0,0);
 const n=Math.max(70,Math.min(240,Math.round(W*H/9000)));
 drops=Array.from({length:n},()=>makeDrop(true));}
resize();let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(resize,180)});
let last=performance.now();
(function frame(now){requestAnimationFrame(frame);
 if(document.hidden){last=now;return}
 const dt=Math.min(.05,(now-last)/1000);last=now;
 x.clearRect(0,0,W,H);if(!img.complete)return;
 for(let i=0;i<drops.length;i++){const d=drops[i];
  d.y+=d.vy*dt;d.x-=d.vy*.38*dt;d.sway+=dt*1.6;d.rot+=d.vr*dt;
  if(d.x<-d.s)d.x=W+d.s;
  if(d.y-d.s>H){drops[i]=makeDrop(false);continue}
  x.save();x.globalAlpha=d.alpha;
  x.translate(d.x+Math.sin(d.sway)*d.amp,d.y);x.rotate(d.rot);
  x.drawImage(img,-d.s/2,-d.s/2,d.s,d.s);x.restore();}})(last);
