import {MARSH,duckPose} from './marsh-settings.js';
import {drawMarsh,drawHuntingHUD,prepareMarshCanvas} from './marsh-renderer.js';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const between=(rng,[a,b])=>a+rng()*(b-a);
// ===== DUCK FACTORY =====
// Difficulty climbs smoothly without eventually making targets unplayable.
export function roundSpeed(round){return 1+(MARSH.maxSpeedMultiplier-1)*(1-Math.exp(-MARSH.speedGrowth*(round-1)))}
export function createDuck(type,rng=Math.random,initial=true,round=1){
    const flying=type==='flight',direction=rng()<.5?-1:1;
    return {type,direction,x:initial?between(rng,[45,MARSH.width-45]):direction===1?-50:MARSH.width+50,
        y:between(rng,flying?MARSH.flightHeight:MARSH.swimHeight),
        speed:between(rng,flying?MARSH.flightSpeed:MARSH.swimSpeed)*(flying?roundSpeed(round):1),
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
        // Each wave is one finite flock. No targets respawn mid-round.
        this.hits=0;this.escaped=0;this.target=MARSH.flockSize;this.phase='waiting';
        this.ammo=MARSH.magazine;this.reload=0;this.cooldown=0;this.transition=0;this.pending=0;this.streak=0;
        this.p.rise=0;this.mouseStand=0;this.needsRelease=this.stick.held||this.keyboardAim().held;
        this.ducks=Array.from({length:this.target},(_,i)=>{
            const d=createDuck('swim',this.rng,true,this.round);
            // Space the flock across the pond so all five are visible.
            d.x=100+i*110+between(this.rng,[-18,18]);
            d.y=between(this.rng,[191,242]);return d;
        });
        this.say(this.needsRelease?'Release to crouch, then rise':'Flock on the pond · rise when ready',3);
        this.api.marshEvent?.('round');
    }
    flushFlock(){
        this.phase='flight';
        for(const d of this.ducks){
            if(d.type!=='swim')continue;
            d.type='takeoff';
            // Each duck heads out toward either side of the scene.
            d.direction=d.x< MARSH.width/2?-1:1;
            d.goalY=between(this.rng,MARSH.flightHeight);
            d.speed=between(this.rng,MARSH.flightSpeed)*roundSpeed(this.round);
        }
        this.say('FLUSH! · Hit at least one duck',1.4);this.api.marshEvent?.('flush');
    }
    say(message,seconds=1.3){this.notice=message;this.noticeTime=seconds}
    // ===== INPUT =====
    // The left joystick is analog. Even its neutral center counts as standing.
    setJoystick(x,y,held){this.stick={x:clamp(x,-1,1),y:clamp(y,-1,1),held:!!held}}
    aimAt(x,y){if(this.over)return;this.p.x=clamp(x,MARSH.aimMargin,MARSH.width-MARSH.aimMargin);this.p.y=clamp(y,18,291);if(this.phase==='flight'&&this.mouseStand>0)this.mouseStand=2}
    raiseMouse(){if(!this.over&&!this.transition&&!this.needsRelease)this.mouseStand=2}
    clearInput(){this.setJoystick(0,0,false);this.mouseStand=0;this.pending=0;this.fireHeld=false}
    requestFire(){
        if(this.over||this.transition||this.needsRelease||this.reload||this.cooldown>0)return false;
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
        if(this.over||this.phase!=='flight'||this.transition||this.reload||this.cooldown>0||!this.ammo||this.p.rise<.76)return false;
        this.ammo--;this.shots++;this.cooldown=MARSH.shotCooldown;this.flash=.09;this.recoil=.19;this.pending=0;
        this.api.marshEvent?.('shot');
        let chosen=null,best=Infinity;
        for(const d of this.ducks){
            if(d.type==='hit'||d.type==='escaped')continue;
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
        // Resolve only after all five ducks are hit or have flown away.
        if(this.hits+this.escaped>=this.target)this.finishRound();
        else if(!this.ammo)this.startReload();
        return true;
    }
    // ===== DUCK BEHAVIOR =====
    updateDuck(d,dt){
        if(d.type==='hit'){d.hitTime=Math.max(0,d.hitTime-dt);return}
        if(d.type==='escaped')return;
        d.x+=d.direction*d.speed*dt;
        if(d.type==='swim'){
            // Wait indefinitely in cover: birds drift but never leave the pond.
            if(d.x<60||d.x>MARSH.width-60){
                d.x=clamp(d.x,60,MARSH.width-60);d.direction*=-1;
            }
            return;
        }
        if(d.type==='takeoff'){
            d.y=Math.max(d.goalY,d.y-dt*105*roundSpeed(this.round));
            if(d.y<=d.goalY)d.type='flight';
        }
        // Flew out of view? Gone for this round, never wrap or respawn.
        if(d.x>MARSH.width+MARSH.escapeMargin||d.x< -MARSH.escapeMargin){
            d.type='escaped';this.escaped++;
        }
    }
    // ===== ROUNDS AND SCORING =====
    finishRound(){
        if(this.transition||this.over)return;
        this.phase='result';this.transition=MARSH.roundPause;this.pending=0;this.reload=0;
        const perfect=this.hits===this.target;
        if(perfect)this.score+=MARSH.perfectBonus;
        this.say(this.hits===0?'NO DUCKS HIT · HUNT OVER':perfect?'PERFECT FLOCK · +'+MARSH.perfectBonus+' BONUS':this.hits+'/'+this.target+' HIT · NEXT FLOCK',MARSH.roundPause);
        this.api.marshEvent?.('round');
    }
    finish(){
        if(this.over)return;this.over=true;this.hp=0;this.clearInput();
        const accuracy=this.shots?Math.round(100*this.totalHits/this.shots):0;
        this.api.finish(this.score,{won:false,title:'The flock got away!',description:'Round '+this.round+' · '+this.totalHits+' ducks · '+accuracy+'% accuracy'});
    }
    // ===== FRAME UPDATE =====
    update(dt){
        if(this.over)return;dt=clamp(dt,0,.05);this.elapsed+=dt;
        this.cooldown=Math.max(0,this.cooldown-dt);this.flash=Math.max(0,this.flash-dt);this.recoil=Math.max(0,this.recoil-dt);this.noticeTime=Math.max(0,this.noticeTime-dt);
        this.mouseStand=Math.max(0,this.mouseStand-dt);
        const kb=this.keyboardAim(),inputHeld=this.stick.held||kb.held||this.mouseStand>0;
        if(this.needsRelease&&!inputHeld){this.needsRelease=false;this.say('Flock on the pond · rise when ready',2)}
        const held=inputHeld&&!this.needsRelease&&!this.transition;
        const goal=held?1:0,delta=goal-this.p.rise;
        this.p.rise+=Math.sign(delta)*Math.min(Math.abs(delta),dt*MARSH.riseRate);
        const x=this.stick.held?this.stick.x:kb.x,y=this.stick.held?this.stick.y:kb.y;
        const n=Math.max(1,Math.hypot(x,y));this.p.x=clamp(this.p.x+x/n*MARSH.aimSpeed*dt,MARSH.aimMargin,MARSH.width-MARSH.aimMargin);
        this.p.y=clamp(this.p.y+y/n*MARSH.aimSpeed*dt,18,291);
        if(this.phase==='waiting'&&this.p.rise>=.64)this.flushFlock();
        this.particles=this.particles.filter(p=>(p.life-=dt)>0);
        if(this.transition){
            this.transition=Math.max(0,this.transition-dt);
            for(const d of this.ducks)if(d.type==='hit')this.updateDuck(d,dt);
            if(!this.transition){
                if(!this.hits){this.finish();return}
                this.round++;this.beginRound();
            }
        }else{
            if(this.reload){this.reload=Math.max(0,this.reload-dt);if(!this.reload){this.ammo=MARSH.magazine;this.api.marshEvent?.('ready');this.say('Ready',.7)}}
            const pressed=this.keys.has('Space')||this.keys.has('KeyZ');
            if(pressed&&!this.fireHeld)this.requestFire();this.fireHeld=pressed;
            if(this.pending){this.pending=Math.max(0,this.pending-dt);if(this.pending&&this.p.rise>=.76)this.fire()}
            for(const d of this.ducks)this.updateDuck(d,dt);
            if(this.phase==='flight'&&this.hits+this.escaped>=this.target)this.finishRound();
        }
        this.api.hud?.('SCORE '+this.score,'ROUND '+this.round+' · '+this.hits+'/'+this.target,'AMMO '+this.ammo+'/'+MARSH.magazine+' · '+(this.phase==='waiting'?'READY':this.phase==='result'?'RESULT':(this.target-this.hits-this.escaped)+' LEFT'));
    }
    draw(ctx){
        const size=prepareMarshCanvas(ctx);ctx.save();
        ctx.setTransform(size.width/MARSH.width,0,0,size.height/MARSH.height,0,0);
        drawMarsh(ctx,this.elapsed,this.p.rise,this.ducks);drawHuntingHUD(ctx,this);ctx.restore();
    }
}
