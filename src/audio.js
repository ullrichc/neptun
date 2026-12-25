// Optional sonification. No sound propagates through the vacuum outside.
export class Soundscape {
  constructor(volume=75){this.on=false;this.active=true;this.volume=volume}
  start(context){
    if(!this.ctx){
      this.ctx=context||new (window.AudioContext||window.webkitAudioContext)();
      const c=this.ctx;
      this.bus=c.createGain();this.bus.gain.value=.0001;
      const limit=c.createDynamicsCompressor();
      limit.threshold.value=-12;limit.knee.value=9;limit.ratio.value=8;
      limit.attack.value=.004;limit.release.value=.24;
      this.bus.connect(limit);limit.connect(c.destination);
      this.ambience=c.createGain();this.ambience.gain.value=.8;this.ambience.connect(this.bus);
      for(const f of [48.5,49.05,97,145.5,243.1]){
        const osc=c.createOscillator(),gain=c.createGain();
        osc.frequency.value=f;gain.gain.value=.012*55/f;
        osc.connect(gain);gain.connect(this.ambience);osc.start();
      }
      const buf=c.createBuffer(1,c.sampleRate*5,c.sampleRate),d=buf.getChannelData(0);
      this.noise=buf;
      for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
      const wind=c.createBufferSource(),filter=c.createBiquadFilter();
      this.rumble=c.createGain();filter.type='lowpass';filter.frequency.value=310;this.rumble.gain.value=.13;
      wind.buffer=buf;wind.loop=true;wind.connect(filter);filter.connect(this.rumble);this.rumble.connect(this.ambience);wind.start();
      this.channels=[];
      for(const [hz,q,pan] of [[85,1.3,0],[320,.77,-.49],[690,1.34,.59],[1280,2.4,.15],[2350,.62,-.09]]){
        const src=c.createBufferSource(),bp=c.createBiquadFilter(),gain=c.createGain();
        const stereo=c.createStereoPanner();
        src.buffer=buf;src.loop=true;src.playbackRate.value=.89+hz*.00018;
        bp.type='bandpass';bp.Q.value=q;bp.frequency.value=hz;
        gain.gain.value=0;stereo.pan.value=pan;
        src.connect(bp);bp.connect(gain);gain.connect(stereo);stereo.connect(this.bus);src.start(0,(hz%397)*.01);
        this.channels.push({bp,gain,hz,stereo,pan});
      }
      this.strain=c.createOscillator();this.tension=c.createGain();
      this.strain.type='triangle';this.strain.frequency.value=118;this.tension.gain.value=0;
      this.strain.connect(this.tension);this.tension.connect(this.bus);this.strain.start();
    }
    if(!this.ctx.startRendering)this.ctx.resume().catch(()=>{});
    this.on=true;this.focus(true);
  }
  focus(active){
    this.active=active;
    if(this.ctx)this.bus.gain.setTargetAtTime(active&&this.on?.95*(this.volume/100)**1.5:0,this.ctx.currentTime,.067);
  }
  level(value){this.volume=Math.min(100,Math.max(0,value));this.focus(this.active)}
  stop(){this.on=false;this.focus(false)}
  tone(low=650,delay=0,vol=.029,len=.09){
    if(!this.on)return;
    const c=this.ctx,t=c.currentTime+delay;
    const o=c.createOscillator(),g=c.createGain();
    o.frequency.value=low;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);
    g.gain.exponentialRampToValueAtTime(.0001,t+len);
    o.connect(g);g.connect(this.bus);o.start(t);o.stop(t+len+.01);
  }
  chime(){this.tone(470,0,.048,.29);this.tone(705,.1,.041,.33);this.tone(940,.2,.029,.31)}
  motion(k){if(this.on)this.rumble.gain.setTargetAtTime(.088+Math.min(.85,k*.49),this.ctx.currentTime,.2)}
  interior(flag){
    if(!this.on||this.room===flag)return;
    this.room=flag;this.ambience.gain.setTargetAtTime(flag?.91:0,this.ctx.currentTime,.11);
  }
  // Audible mapping of pressure and density, not a recording or a prediction.
  depth(s){
    if(!this.on)return;
    const t=this.ctx.currentTime;
    this.stream=true;this.interior(false);
    const p=Math.log10(1+s.p*10000)/7.23,d=Math.sqrt(s.rho/18.5);
    this.channels.forEach(({bp,gain,hz,stereo,pan},i)=>{
      const f=1+.13*Math.cos(t*.69+i);
      const volume=[.39,.13,.06,.021,.014][i];
      bp.frequency.setTargetAtTime(hz*(.75-.32*p+.05*f),t,.3);
      stereo.pan.setTargetAtTime(pan+.17*Math.sin(.285*t+i),t,.21);
      gain.gain.setTargetAtTime(volume*f*(.15+.72*p+.15*d),t,.31);
    });
    this.tension.gain.setTargetAtTime(.014*(.32+p)*(.78+.18*Math.sin(t*.43)),t,.34);
    this.strain.frequency.setTargetAtTime(91-33*p+32*d+.5*Math.sin(t*1.3),t,.32);
  }
  wind(source,active,lateral=0){
    if(!this.on)return;
    const now=this.ctx.currentTime;
    if(!active||!source){
      if(!this.stream)return;
      this.stream=false;
      for(const ch of this.channels)ch.gain.gain.setTargetAtTime(0,now,.08);
      this.tension.gain.setTargetAtTime(0,now,.1);
      return;
    }
    this.stream=true;this.interior(false);
    const m=source.m;
    const gust=Math.min(1,Math.abs(m.flow.vertical)/14);
    const pressure=Math.min(1.48,Math.sqrt(Math.max(0,m.q)/980));
    const energy=Math.min(1.46,Math.sqrt(m.relative/142));
    const modulation=(.92+.094*Math.sin(now*3.1)+.061*Math.cos(now*10.8)+.052*Math.sin(now*21.22));
    const vibration=Math.min(1.16,source.load/2.5);
    const amp=[.47,.139,.078,.054,.029];
    const side=Math.max(-1,Math.min(1,-lateral/(1+m.relative)));
    this.channels.forEach(({bp,gain,hz,stereo,pan},i)=>{
      const pitch=.49+energy*.58+.078*gust+.043*Math.sin(now*4.2+i);
      stereo.pan.setTargetAtTime(pan+.34*side+.06*Math.sin(now*2.7+i)*gust,now,.095);
      bp.frequency.setTargetAtTime(hz*pitch,now,.091);
      gain.gain.setTargetAtTime(amp[i]*pressure*modulation*(.79+.31*energy+.23*gust+.3*vibration),now,.052);
    });
    this.tension.gain.setTargetAtTime(.012*pressure*(.4+gust+vibration),now,.12);
    this.strain.frequency.setTargetAtTime(66+48*vibration+21*gust+3.3*Math.sin(now*11),now,.036);
  }
}
