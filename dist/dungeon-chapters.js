// Original, data-driven campaign content. Add more chapters/floors here.
const room=(map,x,y,w,h)=>{for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)map[yy][xx]=0};
const point=(x,y)=>({x:x+.5,y:y+.5});
// Build a floor from data: rooms, terrain, spawn, enemies, goals, doors and items.
function floor({name,story,rooms,spawn,angle,enemies,items,doors=[],chests=[],terrain=[],exit,theme,goal}){
 const map=Array.from({length:13},()=>Array(15).fill(1));
 for(const r of rooms)room(map,...r);
 for(const [x,y,tile] of terrain){if(map[y]?.[x]!==0)throw Error("Terrain must be placed on open floor");map[y][x]=tile;}
 return {name,story,map,spawn:{...point(...spawn),angle},enemies:enemies.map(([type,x,y,angle=0,route=[]])=>({type,...point(x,y),angle,patrol:[point(x,y),...route.map(([px,py])=>point(px,py))]})),items:items.map(([type,x,y])=>({type,...point(x,y)})),doors:doors.map(([x,y])=>point(x,y)),chests:chests.map(([x,y,gold,heal,loot])=>({...point(x,y),gold,heal,loot})),exit:point(...exit),theme,goal};
}
// ===== CAMPAIGN CONTENT =====
// Edit level data here, not the core DungeonDepths game loop.
export const chapters=[{
 id:'ember-seal',title:'Chapter I: The Ember Seal',
 opening:'A fire beneath the old watchtower has gone silent. The village needs the Ember Seal before the darkness spreads.',
 ending:'The Ember Seal warms in your hand. Far below, a sealed passage answers its light. Your story is only beginning.',
 floors:[
  floor({name:'Lost Watchtower',story:'Find the bronze sigil to open the stairwell. The old watchmen no longer answer to the living.',
   rooms:[[1,1,5,4],[7,1,7,4],[5,2,3,1],[2,4,1,5],[1,8,5,4],[4,9,7,1],[10,7,4,5],[11,4,1,4],[7,5,3,3],[8,4,1,2],[8,7,1,3]],
   spawn:[2,2],angle:0,enemies:[['shade',4,3,0,[[5,3],[5,1],[3,1]]],['shade',9,2,Math.PI,[[12,2],[12,3],[8,3]]],['sentinel',4,10,Math.PI/2,[[4,11],[2,11],[2,9]]],['shade',11,9,-Math.PI/2,[[13,9],[13,11],[11,11]]]],
   terrain:[[8,1,8],[9,1,8],[8,4,9],[13,4,10],[10,3,3],[3,10,4],[11,1,5],[12,1,5],[13,1,5],[11,2,5],[12,2,6],[13,2,5],[11,3,5],[12,3,5],[13,3,5]],
   doors:[[6,2],[2,6],[11,5]],chests:[[8,3,25,12,"tempered-weapon"],[4,11,18,10,"field-armor"]],items:[['potion',2,3],['coins',7,2],['sigil',2,10],['potion',8,6],['coins',12,2]],exit:[12,10],theme:'slate',goal:'Find the bronze sigil'}),
  floor({name:'Ember Vault',story:'Recover the Ember Seal and defeat the Hollow Warden. The escape arch lies beyond the vault.',
   rooms:[[1,1,5,4],[1,4,2,6],[1,9,5,3],[5,10,6,1],[6,1,8,4],[5,2,2,1],[10,4,2,3],[7,6,7,6],[5,6,3,1],[4,6,2,3],[2,7,3,1]],
   spawn:[2,2],angle:0,enemies:[['sentinel',4,2,Math.PI,[[4,4],[2,4],[2,1]]],['shade',9,2,0,[[12,2],[12,4],[8,4]]],['sentinel',2,10,Math.PI/2,[[4,10],[4,11],[1,11]]],['warden',10,8,Math.PI/2,[[10,10],[8,10],[8,8]]],['shade',11,8,-Math.PI/2,[[12,8],[12,9],[11,9]]]],
   terrain:[[8,2,8],[9,3,9],[13,4,10],[9,4,3],[13,8,4],[9,9,3],[9,7,5],[10,7,5],[11,7,5],[12,7,5],[9,8,5],[10,8,6],[11,8,6],[12,8,5],[10,9,5],[11,9,5],[12,9,5]],
   doors:[[3,7],[6,6],[6,10]],chests:[[8,3,30,12,"swift-charm"],[8,9,35,16,"iron-armor"]],items:[['potion',3,3],['coins',7,2],['potion',2,9],['potion',8,7],['relic',12,8]],exit:[12,11],theme:'ember',goal:'Recover the Seal and defeat the Warden'})
 ]
}];



