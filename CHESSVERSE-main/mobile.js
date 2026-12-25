(()=>{
const V={p:1,n:3,b:3,r:5,q:9,k:0},NM={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'};
const art=t=>(t==='r'||t==='q'?'a ':'o ')+NM[t];
const pc=(t,c)=>`<span class="piece ${c==='w'?'white':'black'}">${pieceSvg(t)}</span>`;
const body=document.body;

/* peças comidas */
function caps(){
  if(!game)return;
  body.classList.toggle('km-puzzle',!['bot','local','online','crazy'].includes(mode));
  const h=game.history({verbose:true}),me=flipped?'b':'w';
  const bars=document.querySelectorAll('#page-play .playerbar');
  [me==='w'?'b':'w',me].forEach((side,i)=>{
    const bar=bars[i];if(!bar)return;
    let el=bar.querySelector('.kcap');
    if(!el){el=document.createElement('div');el.className='kcap';const box=document.createElement('div');const info=bar.querySelector('.player-info');info.before(box);box.append(info,el)}
    const got=h.filter(m=>m.color===side&&m.captured).map(m=>m.captured).sort((a,b)=>V[b]-V[a]);
    const diff=h.reduce((s,m)=>s+(m.captured?V[m.captured]*(m.color===side?1:-1):0),0);
    el.innerHTML=got.map(t=>pc(t,side==='w'?'b':'w')).join('')+(diff>0?`<b>+${diff}</b>`:'');
  });
}
const _rb=renderBoard;renderBoard=function(){_rb();caps()};

const _rm=renderMoves;renderMoves=function(){
  _rm();const box=$('moves');if(!body.classList.contains('km-play'))return;
  const rows=box.querySelectorAll('.move-row');
  for(let i=0;i<rows.length-1&&box.scrollHeight>box.clientHeight+1;i++)rows[i].remove();
};

/* modo partida: sem rolagem da página */
let lock=null;
const _sp=showPage;showPage=function(n){
  _sp(n);const on=n==='play';
  body.classList.toggle('km-play',on);
  if(on)$('moves').scrollTop=$('moves').scrollHeight;
  if(on)navigator.wakeLock?.request('screen').then(l=>lock=l).catch(()=>{});
  else{lock?.release().catch(()=>{});lock=null}
};

/* arraste interrompido pelo sistema não deixa peça presa */
window.addEventListener('pointercancel',()=>{try{drag=null}catch(e){}document.querySelectorAll('.dragpiece').forEach(e=>e.remove());if(game)renderBoard()});

/* botões de fim de jogo */
function menu(){closeReview();closeResult();if(mode==='online')exitPlay();showPage('home')}
function search(){
  closeReview();closeResult();
  if(kMe){if(kOnl)kLeave();playGlobal()}
  else{toast('Sem conta: nova partida contra o computador. Entre para jogar online.');startGame('bot')}
}
const acts=document.querySelector('#result-modal .hero-actions');
const rm=$('btn-rematch');
acts.innerHTML='';
const mk=(txt,fn,cls='ghost')=>{const b=document.createElement('button');b.className='btn '+cls;b.textContent=txt;b.onclick=fn;acts.appendChild(b)};
acts.appendChild(rm);
mk('🔍 Revisar partida',()=>{closeResult();kReviewStart()},'primary');
mk('🌐 Buscar outra partida',search,'primary');
mk('🏠 Voltar ao menu',menu);

/* revisão */
let R=null;
function closeReview(){if(!R)return;clearInterval(R.timer);R.w?.terminate();R=null;$('kr').remove()}
kReviewStart=function(){
  if(!game||R)return;
  const h=game.history({verbose:true});if(!h.length)return toast('Nenhum lance para revisar.');
  while(game.undo());const g=new Chess(game.fen()),f=[g.fen()];h.forEach(m=>game.move(m));h.forEach(m=>{g.move(m);f.push(g.fen())});
  R={h,f,i:0,ev:{},q:Promise.resolve(),timer:null,w:null};
  try{R.w=new Worker(URL.createObjectURL(new Blob([$('kw-src').textContent],{type:'text/javascript'})))}catch(e){}
  body.insertAdjacentHTML('beforeend','<div id="kr" role="dialog" aria-label="Revisão da partida"><div><h2 style="margin:0">Revisão da partida</h2><div id="kr-board"></div><div class="kr-row"><button class="btn" data-a="first" aria-label="Início">⏮</button><button class="btn" data-a="prev" aria-label="Lance anterior">◀</button><button class="btn primary" data-a="play">▶ Replay</button><button class="btn" data-a="next" aria-label="Próximo lance">▶|</button></div><div id="kr-text" aria-live="polite"></div><div class="kr-row"><button class="btn ghost" data-a="menu">Voltar ao menu</button><button class="btn primary" data-a="search">Buscar outra partida</button></div></div></div>');
  $('kr').onclick=e=>{const a=e.target.closest('[data-a]')?.dataset.a;if(!a)return;
    if(a==='menu')return menu();if(a==='search')return search();
    if(a==='play')return R.timer?stop():play();
    stop();go(a==='first'?0:R.i+(a==='next'?1:-1))};
  go(0);
};
function stop(){clearInterval(R.timer);R.timer=null;$('kr').querySelector('[data-a=play]').textContent='▶ Replay'}
function play(){
  if(R.i>=R.h.length)go(0);
  $('kr').querySelector('[data-a=play]').textContent='⏸ Pausar';
  R.timer=setInterval(()=>{go(R.i+1);if(R.i>=R.h.length)stop()},2800);
}
function go(i){
  const prev=R.i;R.i=Math.max(0,Math.min(R.h.length,i));
  const g=new Chess(R.f[R.i]),m=R.h[R.i-1],B=$('kr-board');B.innerHTML='';
  const cells={};
  for(let r=8;r>0;r--)for(let c=0;c<8;c++){
    const s='abcdefgh'[c]+r,p=g.get(s),el=document.createElement('i');
    el.className=((r+c)%2?'l':'d')+(m&&(s===m.from||s===m.to)?' h':'');
    if(p)el.innerHTML=pc(p.type,p.color);B.appendChild(el);cells[s]=el;
  }
  if(m&&R.i===prev+1){
    const slide=(from,to)=>{const p=cells[to].firstChild,a=cells[from],b=cells[to];p?.animate([{transform:`translate(${a.offsetLeft-b.offsetLeft}px,${a.offsetTop-b.offsetTop}px)`},{transform:'none'}],{duration:600,easing:'ease-in-out'})};
    slide(m.from,m.to);
    const rank=m.from[1];if(m.flags.includes('k'))slide('h'+rank,'f'+rank);if(m.flags.includes('q'))slide('a'+rank,'d'+rank);
  }
  explain();
}
/* avaliação sempre do ponto de vista das brancas */
function evalAt(i){
  return R.ev[i]||=(R.q=R.q.then(()=>new Promise(res=>{
    const g=new Chess(R.f[i]);
    if(g.in_checkmate())return res({s:g.turn()==='w'?-1500:1500});
    if(g.game_over())return res({s:0});
    if(!R.w)return res(null);
    R.w.onmessage=e=>{const d=e.data||{},s=Math.max(-1500,Math.min(1500,d.score||0));res({s:g.turn()==='w'?s:-s,best:d.from?{from:d.from,to:d.to,promotion:d.promotion}:null})};
    R.w.onerror=()=>res(null);
    R.w.postMessage({fen:R.f[i],cfg:{depth:4,time:500,noise:0,blunder:0}});
  })));
}
function why(m,i){
  const g=new Chess(R.f[i]),t=[],c=m.color;
  if(g.in_checkmate())return ['Xeque-mate: o rei não tem fuga, bloqueio nem captura possível.'];
  if(/[kq]/.test(m.flags))t.push('O roque protege o rei e ativa a torre.');
  if(m.captured)t.push(`Captura ${art(m.captured)}, que vale ${V[m.captured]} ponto(s).`);
  if(m.promotion)t.push(`O peão é promovido a ${NM[m.promotion]}.`);
  if(g.in_check())t.push('Dá xeque e obriga o adversário a responder.');
  if((m.piece==='n'||m.piece==='b')&&m.from[1]===(c==='w'?'1':'8'))t.push(`Desenvolve o ${NM[m.piece]}, que passa a participar do jogo.`);
  if(['d4','d5','e4','e5'].includes(m.to))t.push('Ocupa o centro, de onde as peças controlam mais casas.');
  const hit=g.moves({verbose:true}).filter(x=>x.to===m.to&&x.captured);
  if(hit.length){const low=Math.min(...hit.map(x=>V[x.piece]||99));
    let safe=false;g.move(hit[0]);safe=g.moves({verbose:true}).some(x=>x.to===m.to&&x.captured);g.undo();
    if(!safe)t.push(`Atenção: ${art(m.piece)} pode ser capturado(a) sem recaptura em ${m.to}.`);
    else if(low<V[m.piece])t.push(`Atenção: uma peça de menor valor pode capturar em ${m.to}.`);}
  if(!t.length)t.push(m.piece==='p'?'Avança o peão para ganhar espaço e abrir caminhos.':`Reposiciona ${art(m.piece)} para outra casa.`);
  return t;
}
async function explain(){
  const me=R,i=R.i,box=$('kr-text');
  if(!i){box.innerHTML='Posição inicial. Toque em <b>▶ Replay</b> para ver a partida com as explicações.';return}
  const m=R.h[i-1],head=`<b>${Math.ceil(i/2)}. ${m.color==='w'?'Brancas':'Pretas'}: ${dSan(m.san)}</b><br>${why(m,i).join(' ')}`;
  box.innerHTML=head+'<br><small>Analisando…</small>';
  const a=await evalAt(i-1),b=await evalAt(i);
  if(R!==me||R.i!==i)return;
  if(!a||!b){box.innerHTML=head;return}
  const loss=Math.max(0,(m.color==='w'?1:-1)*(a.s-b.s));
  const [label,color]=loss>=300?['Erro grave','#ff637d']:loss>=150?['Erro','#ff9f43']:loss>=60?['Imprecisão','#f3c969']:['Bom lance','#31d6c2'];
  let tip='';
  if(loss>=60&&a.best){const x=new Chess(R.f[i-1]).move(a.best);if(x&&x.san!==m.san)tip=`<br>O computador prefere <b>${dSan(x.san)}</b>. ${why(x,addPos(i-1,x)).join(' ')}`}
  box.innerHTML=head+`<br><b style="color:${color}">${label}</b>${tip}`;
}
function addPos(i,m){const g=new Chess(R.f[i]);g.move(m);R.f.alt=g.fen();return 'alt'}
})();
