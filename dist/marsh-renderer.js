import { MARSH, duckPose } from './marsh-settings.js';
const {width: W, height: H, horizon: Y} = MARSH;

// ===== RESOLUTION =====
// Logical coordinates stay 640x384; the backing buffer tracks the display size.
export function prepareMarshCanvas(ctx) {
    const c = ctx.canvas;
    if (typeof window !== 'undefined' && c?.getBoundingClientRect) {
        const r = c.getBoundingClientRect();
        const cssWidth = Math.min(r.width, r.height * W / H);
        if (cssWidth > 0) {
            const width = Math.max(1, Math.round(Math.min(MARSH.maxRenderWidth, cssWidth * Math.min(2, window.devicePixelRatio || 1))));
            const height = Math.round(width * H / W);
            if (c.width !== width || c.height !== height) {
                c.width = width;
                c.height = height;
                ctx.imageSmoothingEnabled = true;
            }
        }
        return {width: c.width, height: c.height};
    }
    return {width: W, height: H};
}

const gradient = (g, x0, y0, x1, y1, stops) => {
    const fill = g.createLinearGradient(x0, y0, x1, y1);
    for (const [position, color] of stops) fill.addColorStop(position, color);
    return fill;
};
function ellipse(g, x, y, rx, ry, color, rotation = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rotation, 0, Math.PI * 2);
    g.fill();
}
function polygon(g, color, points) {
    g.fillStyle = color;
    g.beginPath();
    points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.closePath();
    g.fill();
}
// Deterministic scenery: no Math.random() in draw(). Fixed silhouettes prevent
// distracting flickering and stay the same every frame.
const hash = n => { const a = Math.sin(n * 127.1 + 311.7) * 43758.5453; return a - Math.floor(a); };

// ===== BACKGROUND: SKY, SUN AND FOREST =====
function sky(g) {
    g.fillStyle = gradient(g, 0, 0, 0, 175, [[0,'#547f9a'], [.48,'#9eb8b6'], [1,'#f4d7a1']]);
    g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(455, 76, 4, 455, 76, 102);
    glow.addColorStop(0, '#fff2caaa'); glow.addColorStop(1, '#fff2ca00');
    g.fillStyle = glow; g.fillRect(340, 0, 235, 180);
    ellipse(g, 455, 76, 23, 23, '#fce8b3');
    for (let i = 0; i < 9; i++) {
        const x = hash(i + 70) * W, y = 22 + hash(i + 90) * 68;
        ellipse(g, x, y, 25 + hash(i) * 62, 2 + hash(i + 1) * 4, '#f9e8cb35');
    }
    // Distant rolling hills.
    g.beginPath(); g.moveTo(0, Y);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, 119 + 10 * Math.sin(x / 57) + 5 * Math.sin(x / 23));
    g.lineTo(W, Y + 6); g.lineTo(0, Y + 6); g.closePath(); g.fillStyle = '#81988e'; g.fill();
    // Two layers of irregular tree silhouettes create depth.
    for (let layer = 0; layer < 2; layer++) {
        const color = layer ? '#3d5d4d' : '#647d70';
        for (let i = 0; i < 82; i++) {
            const x = i * 8 + hash(i + 11 * layer) * 8;
            const base = Y + (layer ? 6 : -3) + Math.sin(x / 23) * 3;
            const h = (layer ? 15 : 22) + hash(i + 42 + layer * 19) * (layer ? 26 : 19);
            const r = 3 + hash(i + 33) * 8;
            polygon(g, color, [[x-r,base],[x-r*.8,base-h*.5],[x-r*.4,base-h*.56],
                [x,base-h],[x+r*.5,base-h*.56],[x+r*.8,base-h*.5],[x+r,base]]);
        }
    }
    g.fillStyle='#304e41'; g.fillRect(0, Y, W, 7);
    g.fillStyle='#91a17c'; g.fillRect(0, Y+2, W, 1.5);
}

// ===== WATER: GRADIENT, REFLECTIONS AND MOVING RIPPLES =====
function water(g, t) {
    g.fillStyle = gradient(g, 0, Y+6, 0, H, [[0,'#8d9f91'], [.2,'#718f8a'], [.65,'#436e72'], [1,'#294f56']]);
    g.fillRect(0, Y+7, W, H-Y-7);
    // Reflected sun flickers along horizontal ripples, wider toward the viewer.
    for (let i = 0; i < 35; i++) {
        const depth = i / 34, y = Y+14+depth*198;
        const center = 454 + Math.sin(t*1.2 + i*.71) * (3+depth*12);
        const width = 6 + depth*72 + hash(i+340)*20;
        ellipse(g, center, y, width*.5, .7+depth*.9, 'rgba(246,218,156,'+(.13+.13*Math.sin(i*2+t)+.06)+')');
    }
    for (let i = 0; i < 105; i++) {
        const depth = hash(i+151), x = (hash(i+12)*W + t*(3+depth*10)*MARSH.waterSpeed) % W;
        const y = Y+10+depth*depth*(H-Y-14);
        const len = 6 + depth*depth*40 + hash(i+40)*12;
        g.strokeStyle = i%4===0 ? '#d7e0ce42' : '#213f4b35';
        g.lineWidth = .45+depth*1.1; g.beginPath(); g.moveTo(x,y);
        g.quadraticCurveTo(x+len*.5,y+Math.sin(t+i)*1.2,x+len,y);g.stroke();
    }
    // Dark reflections below the far bank.
    for(let i=0;i<60;i++){const x=i*11;g.fillStyle='#35574822';g.fillRect(x,Y+8,3+hash(i+22)*6,6+hash(i+23)*16)}
}

// ===== DUCK SPRITES: FLIGHT AND SWIMMING =====
// Coordinates are local to the duck. Scale with depth, flip by travel direction.
function duckSprite(g, duck, t) {
    const pose=duckPose(duck,t);const flight=pose.flying,y=pose.y,scale=pose.scale;
    if (!flight) {
        g.strokeStyle='#d2decb55';g.lineWidth=.9;
        g.beginPath();g.ellipse(duck.x,y+7*scale,20*scale+Math.sin(t*3+duck.phase)*2,3.1*scale,0,0,Math.PI*2);g.stroke();
        ellipse(g,duck.x,y+12*scale,14*scale,2.1*scale,'#244a4e52');
    }
    g.save();g.translate(duck.x,y);g.scale(duck.direction*scale,scale);
    const body = duck.female ? '#7b6852' : '#a2a598';
    const wing = duck.female ? '#65513d' : '#777c72';
    // Tail, layered body and folded wing.
    polygon(g, '#34413c', [[-20,1],[-12,-4],[-9,6],[-21,5]]);
    ellipse(g,-2,2,17,8,body,-.10);
    ellipse(g,-5,3,12,5.7,wing,-.10);
    ellipse(g,1,3,6,2.3,duck.female?'#c1a37c':'#546e87');
    // Flapping wings follow a time-based oscillator; no gameplay changes.
    if(flight){
        const flap=Math.sin(t*13+duck.phase);
        polygon(g,wing,[[-8,-1],[-13,-10-15*flap],[-25,-14-19*flap],[-5,-10-3*flap],[9,0]]);
        polygon(g,'#4c514a99',[[-13,-10-15*flap],[-25,-14-19*flap],[-11,-8-7*flap],[-5,-2]]);
    }
    ellipse(g,11,-4,5.5,8,duck.female?'#746044':'#255945',.24);
    if(!duck.female)ellipse(g,10,0,6,1.1,'#d2ddd0');
    ellipse(g,14,-8,6.5,5.2,duck.female?'#846f4e':'#286151');
    polygon(g,duck.female?'#b78e4e':'#ddbf62',[[19,-9],[27,-6],[19,-4]]);
    ellipse(g,16,-9,1.0,1.0,'#162b28');
    g.restore();
}

// ===== FOREGROUND: REEDS AND CROUCH / STAND PARALLAX =====
function reeds(g,t,rise) {
    // Standing moves near vegetation down, not the world coordinates of ducks.
    const base=H+rise*66;
    for(let layer=0;layer<3;layer++){
        for(let i=0;i<94;i++){
            const x=i*7-10+hash(i+layer*200)*7;
            const edge=Math.abs(x-W/2)/(W/2);
            const h=65+hash(i+layer*157)*57+edge*52-layer*15;
            const sway=Math.sin(t*MARSH.windSpeed+i*.61+layer*.8)*(4+layer*2);
            const root=base+layer*10,tip=root-h;
            g.fillStyle=[ '#64764e', '#435c3a', '#263f31' ][layer];
            g.beginPath();g.moveTo(x-3-layer,root);
            g.quadraticCurveTo(x-8+sway*.4,root-h*.55,x+sway+hash(i+99)*14-7,tip);
            g.quadraticCurveTo(x+7+sway*.3,root-h*.5,x+3+layer,root);g.closePath();g.fill();
            if(i%13===0&&layer===1){ellipse(g,x+sway,tip-2,2.5,8,'#5b4632',sway*.025)}
        }
    }
    const shade=g.createLinearGradient(0,H-54,0,H);
    shade.addColorStop(0,'#101e1900');shade.addColorStop(1,'#13291fbb');g.fillStyle=shade;g.fillRect(0,H-54,W,54);
}

// ===== COMPOSITING =====
// Draw distant objects first and the foreground last so the reeds naturally
// overlap the pond and wildlife. Rendering does not change the simulation.
export function drawMarsh(g,t,rise,ducks){
    sky(g);water(g,t);
    for(const d of ducks.filter(d=>d.type==='swim').sort((a,b)=>a.y-b.y))duckSprite(g,d,t);
    for(const d of ducks.filter(d=>['flight','takeoff','landing'].includes(d.type)))duckSprite(g,d,t);
    for(const d of ducks.filter(d=>d.type==='hit')){const a=Math.max(0,d.hitTime/.65);g.save();g.globalAlpha=a;for(let j=0;j<6;j++){const angle=j*Math.PI/3,spread=(1-a)*28;ellipse(g,d.hitX+Math.cos(angle)*spread,d.hitY+Math.sin(angle)*spread,3,1.6,'#eee7cb',angle)}g.restore()}
    reeds(g,t,rise);
}
export function drawMarshArt(g,w,h){
    g.save();g.scale(w/W,h/H);
    // The ready screen and game card depict the same resting flock as a new round.
    drawMarsh(g,.6,0,[
        {type:'swim',x:95,y:192,direction:1,phase:0,female:false},
        {type:'swim',x:207,y:207,direction:-1,phase:2,female:true},
        {type:'swim',x:320,y:190,direction:1,phase:4,female:false},
        {type:'swim',x:433,y:209,direction:-1,phase:2,female:false},
        {type:'swim',x:545,y:193,direction:1,phase:3,female:true}
    ]);g.restore();
}

// ===== FIRST-PERSON WEAPON SILHOUETTE AND ARCADE HUD =====
// Cosmetic only: the game uses reticle/duck overlap, not realistic ballistics.
export function drawHuntingHUD(g,game){
    const p=game.p,rise=p.rise,x=p.x,y=p.y,recoil=game.recoil/.19;
    if(rise>.03){
        g.save();g.globalAlpha=Math.min(1,rise*1.7);
        const bx=320+(x-320)*.45,by=H+(1-rise)*100+recoil*25,tipX=x+(bx-x)*.26,tipY=y+(by-y)*.27;
        const dx=tipX-bx,dy=tipY-by,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
        const at=(xx,yy,offset)=>[xx+nx*offset,yy+ny*offset];
        // Stylized stock, barrel and highlight drawn as simple polygons.
        polygon(g,'#1e2924',[at(bx,by,25),at(tipX,tipY,6),at(tipX,tipY,-6),at(bx,by,-25)]);
        polygon(g,'#5f503a',[at(bx,by,24),at(bx+dx*.34,by+dy*.34,17),at(bx+dx*.34,by+dy*.34,-17),at(bx,by,-24)]);
        polygon(g,'#60716d',[at(bx+dx*.38,by+dy*.38,9),at(tipX,tipY,3),at(tipX,tipY,-3),at(bx+dx*.38,by+dy*.38,-8)]);
        if(game.flash>0){const f=game.flash/.09;g.globalAlpha=f;ellipse(g,tipX,tipY,19*f+3,12*f+2,'#fff0a7');ellipse(g,tipX,tipY,7*f+3,6*f+1,'#fff9dc')}
        g.restore();
    }
    // Crosshair color indicates the stance is ready, not a prediction of a hit.
    g.save();g.strokeStyle=rise>.75?'#f9f5dc':'#bfd3b3aa';g.lineWidth=1.8;
    g.beginPath();g.arc(x,y,11,0,Math.PI*2);g.stroke();g.beginPath();
    g.moveTo(x-19,y);g.lineTo(x-12,y);g.moveTo(x+12,y);g.lineTo(x+19,y);
    g.moveTo(x,y-19);g.lineTo(x,y-12);g.moveTo(x,y+12);g.lineTo(x,y+19);g.stroke();
    ellipse(g,x,y,1.5,1.5,'#f9f5dc');
    for(const p of game.particles){g.globalAlpha=Math.min(1,p.life*2);g.font='bold 14px system-ui';g.textAlign='center';g.fillStyle='#fff3bd';g.fillText('+1',p.x,p.y-(1-p.life)*24)}
    g.restore();
    // Compact overlay; the surrounding arcade HUD also displays these values.
    g.fillStyle='#0d211bd9';g.fillRect(8,8,135,43);g.fillRect(W-146,8,138,43);
    g.font='bold 12px system-ui';g.fillStyle='#e7f0d6';g.textAlign='left';g.fillText('ROUND '+game.round,16,23);
    g.fillText(game.hits+' HIT · '+(game.target-game.hits-game.escaped)+' LEFT',16,40);g.textAlign='right';g.fillText(game.score+' DUCKS',W-16,23);
    g.fillText(game.reload?'RELOADING…':game.ammo+'/'+MARSH.magazine+' AMMO',W-16,40);
    if(game.reload){g.fillStyle='#c0da7b';g.fillRect(W-138,46,122*(1-game.reload/MARSH.reloadSeconds),3)}
    if(game.phase==='waiting'||game.noticeTime>0){g.fillStyle='#12271ebd';g.fillRect(138,H-37,364,29);g.textAlign='center';g.font='bold 12px system-ui';g.fillStyle='#f3efd8';g.fillText(game.phase==='waiting'?(game.needsRelease?'Release the joystick / keys to crouch':'FLOCK READY · Rise when you are ready'):game.notice,W/2,H-18)}
    g.textAlign='left';
}
