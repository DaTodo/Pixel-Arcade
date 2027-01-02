import {MARSH,duckPose} from './marsh-settings.js';
import {drawMarsh,drawHuntingHUD,prepareMarshCanvas} from './marsh-renderer.js';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const between=(rng,[a,b])=>a+rng()*(b-a);
// ===== DUCK FACTORY =====
export function createDuck(type,rng=Math.random,initial=true,round=1){
    const flying=type==='flight',direction=rng()<.5?-1:1;
    return {type,direction,x:initial?between(rng,[45,MARSH.width-45]):direction===1?-50:MARSH.width+50,
        y:between(rng,flying?MARSH.flightHeight:MARSH.swimHeight),
        speed:between(rng,flying?MARSH.flightSpeed:MARSH.swimSpeed)*(1+(round-1)*.16),
        phase:rng()*Math.PI*2,female:rng()<.45,decision:3+rng()*7,alert:0,hitTime:0};
}
export class MarshHunter{
    constructor(api,rng=Math.random){
        this.api=api;this.rng=rng;this.keys=api.keys;this.score=0;this.hp=1;this.over=false;this.elapsed=0;
        this.p={x:320,y:155,rise:0};this.stick={x:0,y:0,held:false};this.mouseStand=0;this.fireHeld=false;
        this.round=1;this.totalHits=0;this.shots=0;this.streak=0;this.ammo=MARSH.magazine;
        this.reload=0;this.cooldown=0;this.flash=0;this.recoil=0;this.pending=0;this.notice='Hold to stand. Aim and fire.';this.noticeTime=3;
        this.ducks=[];this.transition=0;this.particles=[];this.beginRound();
    }
    beginRound(){
        this.time=MARSH.roundSeconds;this.hits=0;this.target=MARSH.roundTargets[this.round-1];
        this.ammo=MARSH.magazine;this.reload=0;this.transition=0;this.pending=0;this.streak=0;
        this.ducks=[...Array.from({length:MARSH.flyingDucks},()=>createDuck('flight',this.rng,true,this.round)),
            ...Array.from({length:MARSH.swimmingDucks},()=>createDuck('swim',this.rng,true,this.round))];
        this.say('ROUND '+this.round+' · '+this.target+' DUCKS',2.3);this.api.marshEvent?.('round');
    }
    say(message,seconds=1.3){this.notice=message;this.noticeTime=seconds}
    // ===== INPUT =====
    // The left joystick is analog. Even its neutral center counts as standing.
    setJoystick(x,y,held){this.stick={x:clamp(x,-1,1),y:clamp(y,-1,1),held:!!held}}
    aimAt(x,y){if(this.over)return;this.p.x=clamp(x,MARSH.aimMargin,MARSH.width-MARSH.aimMargin);this.p.y=clamp(y,18,291);this.mouseStand=2}
    clearInput(){this.setJoystick(0,0,false);this.mouseStand=0;this.pending=0;this.fireHeld=false}
    requestFire(){
        if(this.over||this.transition||this.reload||this.cooldown>0)return false;
        if(!this.ammo){this.startReload();return false}
        if(this.p.rise<.76){if(!this.stick.held&&!this.mouseStand&&!this.keyboardAim().held){this.say('Stand to fire');return false}
            this.pending=.4;return true}
        return this.fire();
    }
    startReload(){
        if(this.over||this.reload||this.ammo===MARSH.magazine)return false;
        this.reload=MARSH.reloadSeconds;this.pending=0;this.say('Reloading…',MARSH.reloadSeconds);this.api.marshEvent?.('reload');return true;
    }
    keyboardAim(){
        const has=(...codes)=>codes.some(k=>this.keys.has(k));
        const x=Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA'));
        const y=Number(has('ArrowDown','KeyS'))-Number(has('ArrowUp','KeyW'));
        return {x,y,held:has('ArrowRight','ArrowLeft','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight')};
    }
    // ===== ARCADE HIT DETECTION =====
    // Pick at most one duck whose current drawn body intersects the reticle.
    fire(){
        if(this.over||this.transition||this.reload||this.cooldown>0||!this.ammo||this.p.rise<.76)return false;
        this.ammo--;this.shots++;this.cooldown=MARSH.shotCooldown;this.flash=.09;this.recoil=.19;this.pending=0;
        this.api.marshEvent?.('shot');
        let chosen=null,best=Infinity;
        for(const d of this.ducks){
            if(d.type==='hit')continue;
            const q=duckPose(d,this.elapsed),distance=Math.hypot(this.p.x-q.x,this.p.y-q.y);
            // A forgiving arcade radius scales with duck size, not real weapon physics.
            if(distance<19*q.scale+6&&distance<best){chosen=d;best=distance}
        }
        if(chosen){
            const q=duckPose(chosen,this.elapsed);this.hits++;this.totalHits++;this.streak++;
            const points=(q.flying?MARSH.flightPoints:MARSH.swimPoints)+Math.min(5,this.streak-1)*10;
            this.score+=points;chosen.type='hit';chosen.hitTime=.65;chosen.hitX=q.x;chosen.hitY=q.y;
            this.particles.push({x:q.x,y:q.y,life:.75,points});
            this.say('+'+points+(this.streak>1?' · '+this.streak+' STREAK':''));this.api.marshEvent?.('hit');
        }else{this.streak=0;this.say('Miss — try again',.8)}
        // A shot startles swimming ducks nearby, giving concealment value.
        for(const d of this.ducks)if(d.type==='swim'&&Math.abs(d.x-this.p.x)<170){d.alert=2.1;d.type='takeoff';d.goalY=between(this.rng,MARSH.flightHeight);d.speed=between(this.rng,MARSH.flightSpeed)*(1+(this.round-1)*.16)}
        if(this.hits>=this.target)this.finishRound();
        else if(!this.ammo)this.startReload();
        return true;
    }
    // ===== DUCK BEHAVIOR =====
    updateDuck(d,dt){
        if(d.type==='hit'){
            d.hitTime-=dt;
            if(d.hitTime<=0)Object.assign(d,createDuck(this.rng()<.65?'flight':'swim',this.rng,false,this.round));
            return;
        }
        d.x+=d.direction*d.speed*dt;d.decision-=dt;
        if(d.type==='swim'){
            d.alert=clamp(d.alert+(this.p.rise>.78?dt*(1+.18*(this.round-1)):-dt*2),0,3);
            if(d.alert>1.45||d.decision<=0){d.type='takeoff';d.goalY=between(this.rng,MARSH.flightHeight);d.speed=between(this.rng,MARSH.flightSpeed)*(1+(this.round-1)*.16)}
        }else if(d.type==='takeoff'){
            d.y=Math.max(d.goalY,d.y-dt*90);
            if(d.y<=d.goalY){d.type='flight';d.decision=4+this.rng()*7;d.alert=0}
        }else if(d.type==='flight'&&d.decision<=0){
            if(this.p.rise<.35&&this.rng()<.55&&d.x>100&&d.x<MARSH.width-100){d.type='landing';d.goalY=between(this.rng,MARSH.swimHeight)}
            else d.decision=3+this.rng()*6;
        }else if(d.type==='landing'){
            d.y=Math.min(d.goalY,d.y+dt*58);
            if(this.p.rise>.75){d.type='takeoff';d.goalY=between(this.rng,MARSH.flightHeight)}
            else if(d.y>=d.goalY){d.type='swim';d.speed=between(this.rng,MARSH.swimSpeed);d.decision=4+this.rng()*8;d.alert=0}
        }
        if(d.x>MARSH.width+60||d.x< -60)Object.assign(d,createDuck(this.rng()<.72?'flight':'swim',this.rng,false,this.round));
    }
    // ===== ROUNDS AND SCORING =====
    finishRound(){
        const bonus=Math.ceil(this.time)*10;this.score+=bonus;this.transition=2.6;this.pending=0;
        this.say('ROUND CLEAR · +'+bonus+' TIME BONUS',2.6);this.api.marshEvent?.('round');
    }
    finish(won){
        if(this.over)return;this.over=true;this.hp=won?1:0;this.clearInput();
        const accuracy=this.shots?Math.round(100*this.totalHits/this.shots):0;
        this.api.finish(this.score,{won,title:won?'Marsh mastered!':'Time is up',description:'Round '+this.round+' · '+this.totalHits+' ducks · '+accuracy+'% accuracy'});
    }
    // ===== FRAME UPDATE =====
    update(dt){
        if(this.over)return;dt=clamp(dt,0,.05);this.elapsed+=dt;
        this.cooldown=Math.max(0,this.cooldown-dt);this.flash=Math.max(0,this.flash-dt);this.recoil=Math.max(0,this.recoil-dt);this.noticeTime=Math.max(0,this.noticeTime-dt);
        this.mouseStand=Math.max(0,this.mouseStand-dt);
        const kb=this.keyboardAim(),held=this.stick.held||kb.held||this.mouseStand>0;
        const goal=held?1:0,delta=goal-this.p.rise;
        this.p.rise+=Math.sign(delta)*Math.min(Math.abs(delta),dt*MARSH.riseRate);
        const x=this.stick.held?this.stick.x:kb.x,y=this.stick.held?this.stick.y:kb.y;
        const n=Math.max(1,Math.hypot(x,y));this.p.x=clamp(this.p.x+x/n*MARSH.aimSpeed*dt,MARSH.aimMargin,MARSH.width-MARSH.aimMargin);
        this.p.y=clamp(this.p.y+y/n*MARSH.aimSpeed*dt,18,291);
        this.particles=this.particles.filter(p=>(p.life-=dt)>0);
        if(this.transition){
            this.transition=Math.max(0,this.transition-dt);
            if(!this.transition){if(this.round===MARSH.roundTargets.length){this.finish(true);return}this.round++;this.beginRound()}
        }else{
            if(this.reload){this.reload=Math.max(0,this.reload-dt);if(!this.reload){this.ammo=MARSH.magazine;this.api.marshEvent?.('ready');this.say('Ready',.7)}}
            const pressed=this.keys.has('Space')||this.keys.has('KeyZ');
            if(pressed&&!this.fireHeld)this.requestFire();this.fireHeld=pressed;
            if(this.pending){this.pending=Math.max(0,this.pending-dt);if(this.pending&&this.p.rise>=.76)this.fire()}
            if(!this.transition){this.time=Math.max(0,this.time-dt);if(!this.time){this.finish(false);return}}
            for(const d of this.ducks)this.updateDuck(d,dt);
        }
        this.api.hud?.('SCORE '+this.score,'ROUND '+this.round+' · '+this.hits+'/'+this.target,'AMMO '+this.ammo+'/'+MARSH.magazine+' · '+Math.ceil(this.time)+'s');
    }
    draw(ctx){
        const size=prepareMarshCanvas(ctx);ctx.save();
        ctx.setTransform(size.width/MARSH.width,0,0,size.height/MARSH.height,0,0);
        drawMarsh(ctx,this.elapsed,this.p.rise,this.ducks);drawHuntingHUD(ctx,this);ctx.restore();
    }
}
