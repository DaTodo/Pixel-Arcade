// Original game audio: locally hosted soundtrack plus procedural spatial sound effects.
// ===== SOUNDTRACK AND SPATIAL EFFECTS =====
// One looping music file plus synthesized noise effects; no new audio runs while paused/muted.
export class BellAudio {
 // Music player and cached audio graph; avoid creating Web Audio nodes every frame.
 constructor(){this.music=new Audio('/bell-suspense.mp3');this.music.loop=true;this.music.preload='none';this.music.volume=.43;this.music.preservesPitch=true;this.enabled=false;this.ctx=null;this.breathTime=0;this.breathIn=true;this.envTime=3;this.rate=1;this.master=null;this.started=false}
 // Request playback during a click/tap to satisfy mobile autoplay rules.
 prime(ctx){
  // Called from a user gesture so mobile browsers can authorize playback.
  this.ctx=ctx;this.music.play().then(()=>{if(!this.enabled)this.music.pause()}).catch(()=>{});
 }
 // ===== ADAPTIVE TEMPO, BREATHING, ENVIRONMENT =====
 // Called by main.js each frame; starts/stops sound with the game state.
 sync(ctx,wanted,game,dt){
  if(!wanted){if(this.enabled){this.enabled=false;this.music.pause();this.master?.gain.setTargetAtTime(0,this.ctx.currentTime,.045)}return}
  if(!this.enabled){this.enabled=true;this.ctx=ctx;this.breathTime=0;this.envTime=2;this.music.play().catch(()=>{});if(ctx?.state==='running')this.setup(ctx);this.master?.gain.setTargetAtTime(.85,ctx.currentTime,.07)}
  // Change these coefficients to tune music tempo: calm ~0.88x, maximum ~1.71x.
  const threat=game?.tension||0,targetRate=.88+threat*.83;
  this.rate+=(targetRate-this.rate)*Math.min(1,dt*2);
  this.music.playbackRate=this.rate;this.music.volume=.34+threat*.30;
  if(!ctx||ctx.state!=='running'||!game)return;
  if(!this.master){this.setup(ctx);this.master.gain.setTargetAtTime(.85,ctx.currentTime,.06)}
  // Exertion (0–1) sets breath interval, loudness and inhale/exhale duration.
  this.breathTime-=dt;const effort=game.exertion||0;
  if(effort>.04&&this.breathTime<=0){
   this.breathIn=!this.breathIn;const duration=(this.breathIn?.32:.43)*(1.25-.40*effort);
   this.noise({duration,volume:(.025+.11*effort)*(game.hidden?.40:1),freq:this.breathIn?870:620,q:.65,attack:duration*.34,pan:0,wet:0});
   this.breathTime=duration+.10+(1-effort)*.18;
  }
  // Occasional distant environmental noises add tension independent of enemy movement.
  this.envTime-=dt;
  if(this.envTime<=0){this.envTime=5+Math.random()*8;this.noise({duration:.65,volume:.025,freq:300+Math.random()*1200,q:3,attack:.035,pan:Math.random()*2-1,wet:.65})}
 }
 // ===== WEB AUDIO GRAPH =====
 // Master gain, feedback delay for hall reverberation, and reusable white-noise buffer.
 setup(ctx){
  if(this.master&&this.ctx===ctx)return;
  this.ctx=ctx;this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination);
  const delay=ctx.createDelay(.4),feed=ctx.createGain(),filter=ctx.createBiquadFilter();delay.delayTime.value=.105;feed.gain.value=.28;filter.type='lowpass';filter.frequency.value=1900;delay.connect(filter);filter.connect(feed);feed.connect(delay);filter.connect(this.master);this.reverb=delay;
  const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=b.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;this.noiseBuffer=b;
 }
 // One filtered noise burst with envelope, stereo panning and optional reverb.
 noise({duration=.18,volume=.09,freq=850,q=.8,attack=.012,pan=0,wet=.2}){
  const ctx=this.ctx;if(!this.enabled||!ctx||ctx.state!=='running'||!this.master)return;
  try{const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),t=ctx.currentTime;
   s.buffer=this.noiseBuffer;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+Math.min(duration*.8,attack));g.gain.exponentialRampToValueAtTime(.0001,t+duration);
   s.connect(f);f.connect(g);let out=g;if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);out=p}out.connect(this.master);
   if(wet&&this.reverb){const w=ctx.createGain();w.gain.value=wet;out.connect(w);w.connect(this.reverb)}
   s.start(t,Math.random()*(1.9-duration),duration);s.stop(t+duration+.01);
  }catch{}
 }
 // ===== DIRECTIONAL SOUND =====
 // Relative angle sets stereo pan; distance and blocked sight attenuate/muffle the effect.
 event(kind,pos,game){
  if(!this.enabled||!game)return;const p=game.p,dx=pos.x-p.x,dy=pos.y-p.y,d=Math.hypot(dx,dy),pan=Math.sin(Math.atan2(dy,dx)-p.angle),wall=!game.sight(p,pos,false),atten=(wall?.43:1)/(1+d*.26+d*d*.045);
  if(kind==='enemyStep'){
   this.noise({duration:pos.running?.16:.23,volume:.34*atten,freq:wall?165:330,q:.85,pan,wet:.50});
   this.noise({duration:.085,volume:.12*atten,freq:wall?420:1100,q:1.2,pan,wet:.28});
  }else if(kind==='door'){
   this.noise({duration:.62,volume:.14*atten,freq:wall?340:680,q:4,attack:.15,pan,wet:.48});
   this.noise({duration:.12,volume:.20*atten,freq:240,q:1.2,pan,wet:.35});
  }else if(kind==='spotted'||kind==='caught'){
   this.noise({duration:.7,volume:kind==='caught'?.40:.18,freq:kind==='caught'?440:980,q:.75,attack:.025,pan,wet:.65});
  }
 }
 // Local footsteps have no positional pan; sprinting makes them stronger.
 playerStep(running){this.noise({duration:.16,volume:running?.14:.075,freq:running?360:265,q:.9,wet:.25})}
 // Reset the soundtrack and mute the effect graph when leaving a run.
 stop(){this.enabled=false;this.music.pause();this.music.currentTime=0;this.rate=1;if(this.master&&this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.03)}
}
