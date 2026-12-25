// Render cost follows the number of rays. Only the ray grid changes within
// a quality preset, so tuning the cost cannot move the integration layers
// or change the light model, the observer or the simulation clock.
const levels=[96000,124000,160000,200000,250000,310000,380000,470000,
  580000,720000,900000,1120000,1400000,1750000,2100000,2304000];

export class CloudPacing{
  constructor(){this.select('auto')}
  select(quality){
    if(quality===this.quality)return;
    this.quality=quality;
    this.level=quality==='low'?2:6;
    this.limit=quality==='low'?2:levels.length-1;
    this.lock=0;
    this.sinceRaise=Infinity;
    this.rest();
  }
  get pixels(){return this.quality==='high'?3686400:levels[this.level]}
  window(){this.frames=0;this.ms=0;this.worst=0}
  rest(){
    this.skip=5;this.fast=0;this.slow=0;this.missed=0;this.window();
  }
  reduce(steps,screenPixels){
    // A small viewport can be cheaper than the nominal level already.
    while(this.level>0&&levels[this.level-1]>=screenPixels)this.level--;
    if(this.level>0){
      this.level=Math.max(0,this.level-steps);
      // Back off after a failed increase. Do not hunt around a boundary.
      this.lock=this.sinceRaise<3200?22000:4500;
      this.sinceRaise=Infinity;
    }
    this.rest();
  }
  sample(ms,screenPixels){
    // Ignore tab changes and intentional pauses. They tell us nothing
    // about the cost of drawing the next frame.
    if(this.quality==='high'||!(ms>0&&ms<1000)){this.rest();return}
    if(this.skip){this.skip--;return}
    this.sinceRaise+=ms;
    this.lock=Math.max(0,this.lock-ms);
    // Act promptly if every frame misses a 60 Hz refresh. One-off stalls
    // (e.g. shader warmup) are discarded in the regular half-second sample.
    this.missed=ms>=31?this.missed+1:0;
    this.frames++;this.ms+=ms;this.worst=Math.max(ms,this.worst);
    if(this.missed>=4){this.reduce(ms>45?2:1,screenPixels);return}
    if(this.frames<30)return;
    const mean=(this.ms-this.worst)/(this.frames-1);
    this.window();
    this.slow=mean>19?this.slow+1:0;
    if(mean>21||this.slow>=2){this.reduce(mean>30?2:1,screenPixels);return}
    this.fast=mean<17.45?this.fast+1:0;
    if(this.lock||this.level===this.limit||this.pixels>=screenPixels)return;
    if(this.fast>=4){
      this.level++;this.sinceRaise=0;this.rest();
    }
  }
}
