// Public releases are unranked and separate from the original ranked registry.
async function catalog(){
 if(document.body.dataset.gamePage)return;const root=document.getElementById('studioGameCatalog');if(!root)return;
 try{const r=await fetch('/api/studio-games',{cache:'no-store'});if(!r.ok)return;const {games}=await r.json();if(!Array.isArray(games)||!games.length)return;
 const grid=root.querySelector('.gameGrid');for(const g of games){if(!/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(g.id))continue;
  const card=document.createElement('article');card.className='gameCard';const body=document.createElement('div');body.className='cardBody';
  const h=document.createElement('h3'),a=document.createElement('a');a.className='gameNameLink';a.href='/play/?game='+g.id;a.textContent=g.title;h.append(a);const p=document.createElement('p');p.textContent=g.description;const c=document.createElement('div');c.className='cardBottom';const genre=document.createElement('span');genre.className='record';genre.textContent=g.genre;const play=document.createElement('a');play.className='playButton';play.href=a.href;play.textContent='▶ Play';c.append(genre,play);body.append(h,p,c);card.append(body);grid.append(card)
 }root.hidden=!grid.children.length}catch{}
}
catalog()
