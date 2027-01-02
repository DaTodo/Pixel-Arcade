// ===== GAME SOUND EFFECTS =====
// Original procedural environmental effects (no music or external assets).
export class MarshAudio{
    constructor(){this.ctx=null;this.master=null;this.wind=null;this.enabled=false;this.nextCall=0}
    sync(ctx,wanted){
        if(!ctx||ctx.state!=='running'||!wanted){if(this.enabled){this.enabled=false;this.master?.gain.setTargetAtTime(0,this.ctx.currentTime,.06)}return}
        if(this.ctx!==ctx||!this.master){
            this.ctx=ctx;this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination);
            const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;this.buffer=b;
            this.wind=ctx.createBufferSource();this.wind.buffer=b;this.wind.loop=true;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=340;
            const g=ctx.createGain();g.gain.value=.065;this.wind.connect(f);f.connect(g);g.connect(this.master);this.wind.start();
        }
        if(!this.enabled){this.enabled=true;this.master.gain.setTargetAtTime(.8,ctx.currentTime,.12);this.nextCall=ctx.currentTime+3}
        if(ctx.currentTime>=this.nextCall){this.nextCall=ctx.currentTime+4+Math.random()*6;this.call()}
    }
    noise(duration,volume,freq){
        const c=this.ctx,t=c.currentTime,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
        s.buffer=this.buffer;f.type='lowpass';f.frequency.value=freq;g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);
        s.connect(f);f.connect(g);g.connect(this.master);s.start(t,0,duration);s.stop(t+duration+.01);
    }
    // A quiet, short, pitch-sliding duck call, not a musical phrase.
    call(){
        try{const c=this.ctx,t=c.currentTime,o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();
            o.type='sawtooth';o.frequency.setValueAtTime(510,t);o.frequency.exponentialRampToValueAtTime(260,t+.22);
            f.type='bandpass';f.frequency.value=640;f.Q.value=1.2;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.018,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.24);
            o.connect(f);f.connect(g);g.connect(this.master);o.start(t);o.stop(t+.25);
            this.noise(.48,.018,520);
        }catch{}
    }
    event(kind){
        if(!this.enabled||this.ctx.state!=='running')return;
        try{
            if(kind==='shot'){this.noise(.19,.26,1150);this.noise(.36,.09,240)}
            else if(kind==='reload')this.noise(.25,.05,2400);
            else if(kind==='ready')this.noise(.065,.04,1900);
            else if(kind==='hit')this.noise(.09,.035,3100);
            else if(kind==='flush'){this.noise(.45,.065,1700);this.call()}
            else if(kind==='round')this.noise(.20,.025,1100);
        }catch{}
    }
}
