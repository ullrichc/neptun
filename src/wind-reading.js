// The on-screen instrument and the logbook use the same local velocity.
const compass={
  de:['N','NO','O','SO','S','SW','W','NW'],
  en:['N','NE','E','SE','S','SW','W','NW']
};
export function windReading(east,north,vertical,lang){
  const horizontal=Math.hypot(east,north);
  const speed=Math.round(3.6*Math.hypot(horizontal,vertical));
  if(!speed)return '0 km/h';
  const dir=Math.round(Math.atan2(east,north)*4/Math.PI);
  const direction=horizontal<Math.abs(vertical)?(vertical>0?'↑':'↓'):compass[lang][(dir+8)%8];
  return speed.toLocaleString(lang==='de'?'de-DE':'en-GB')+' km/h '+direction;
}
