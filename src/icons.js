// A matching line icon set in a 24-unit view box.
const strokes={
 narration:'<path d="M3 4h18v13H9l-5 4v-4H3ZM7 9v3m3.3-5v7m3.4-6v5M17 9v3"/>',
 arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
 left:'<path d="M21 12H4m7-7-7 7 7 7"/>',
 north:'<path d="m6 12 6-7 6 7m-6-7v15"/>',
 dots:'<path stroke-width="3.6" d="M4.7 12h.1m7.1 0h.1m7.1 0h.1"/>',
 collapse:'<path d="m6 12 6 6 6-6M6 6l6 6 6-6"/>',
 globe:'<circle cx="12" cy="12" r="9.4"/><path d="M3 9c4 1 11 0 16-3M4 13c4 .5 13-1 17-3M6 17c3 .4 9-1 15-3"/>',
 tour:'<circle cx="12" cy="12" r="9.5"/><path stroke="none" fill="currentColor" d="m10 7.5 6.5 4.5-6.5 4.5z"/>',
 solar:'<circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="9.6"/><path d="M16.8 9.5a5.4 5.4 0 1 1-3.1-2.6"/><circle cx="16" cy="8" r="1.5" fill="currentColor"/>',
 drag:'<path d="m2 12 3.5-3.5M2 12l3.5 3.5M2 12h20m0 0-3.5-3.5M22 12l-3.5 3.5M12 2l-3.5 3.5M12 2l3.5 3.5M12 2v20m0 0-3.5-3.5M12 22l3.5-3.5"/>',
 pointerTip:'<path d="m4 3 6 17 2.5-7 7.5-3zM13 13l6 6"/>',
 rewind:'<path d="M4 5v14m15-14L9 12l10 7z"/>',

 rotateView:'<path d="M2 12a10 10 0 0 1 17-7l2 2m0-5v5h-5M22 12a10 10 0 0 1-17 7l-2-2m0 5v-5h5"/><path d="M6.5 12q5.5-8 11 0-5.5 8-11 0Z"/><circle cx="12" cy="12" r="1.45"/>',
 lamp:'<path d="M9 17c0-3-3.5-3.8-3.5-8a6.5 6.5 0 1 1 13 0c0 4.2-3.5 5-3.5 8H9ZM9 20h6m-4.5 2h3M10 10l2 2 2-2m-2 2v5"/>',
 slice:'<path d="M12 2a10 10 0 1 1-9 5.64L12 12Z"/><path d="M12 6a6 6 0 1 1-5.4 3.4M12 9a3 3 0 1 1-2.65 1.65M3 4l4 2"/>' ,
 sun:'<circle cx="12" cy="12" r="4.8"/><path d="M12 1v2.5M12 20.5V23M1 12h2.5M20.5 12H23M4.2 4.2 6 6M18 18l1.8 1.8M4.2 19.8 6 18M18 6l1.8-1.8"/>',
 rotation:'<circle cx="12" cy="12" r="8"/><path d="M4.6 9c-2 .6-3.1 1.6-3.1 2.8 0 2 4.7 3.6 10.5 3.6s10.5-1.6 10.5-3.6c0-1.2-1.1-2.2-3.1-2.8M10.3 13.2l2.4 2.2-2.4 2.3M12 1v5m0 12v5"/>',
 grid:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M2.5 12h19M4 7.5h16M4 16.5h16"/>',
 compare:'<circle cx="9.5" cy="12" r="8"/><circle cx="17.5" cy="12" r="5"/><path d="M5 12h9m-9-2v4m9-4v4"/>',
 map:'<ellipse cx="12" cy="12" rx="11" ry="5.6" transform="rotate(-36 12 12)"/><circle cx="12" cy="12" r="3.1"/><path d="M4.6 7.8A8.4 8.4 0 0 1 12 3.5M19.4 16.3a8.6 8.6 0 0 1-7.4 4.2"/><circle cx="19.7" cy="5.6" r="1.8" fill="currentColor"/>',
 moons:'<circle cx="10.5" cy="13.5" r="8"/><path d="M13.5 6.1c-4.9.4-8.3 7-5 12.9l1.9 2.4"/><circle cx="19.4" cy="4.4" r="2.3"/>',
 book:'<path d="M12 6.5a11 11 0 0 0-9.5-2v14a11 11 0 0 1 9.5 2 11 11 0 0 1 9.5-2v-14a11 11 0 0 0-9.5 2Zm0 0v14M6 9h2.5M6 12.5h2.5M15.5 9H18M15.5 12.5H18"/>',
 infinity:'<path d="M17.5 7.2c6.1 0 6.1 9.6 0 9.6S12 7.2 6.5 7.2c-6.1 0-6.1 9.6 0 9.6s5.5-9.6 11-9.6Z"/>',
 mute:'<path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
 volume:'<path d="m11 4-6 5H2v6h3l6 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 settings:'<path d="m14.1 2 .7 2.5 1.8.8 2.4-1.2 2.8 2.8-1.2 2.3.8 1.9 2.5.7v3.8l-2.5.7-.8 1.9 1.2 2.3-2.8 2.8-2.4-1.2-1.8.8-.7 2.5h-3.9l-.7-2.5-1.9-.8-2.4 1.2-2.7-2.8 1.2-2.3-.8-1.9-2.5-.7v-3.8l2.5-.7.8-1.9-1.2-2.3 2.7-2.8 2.4 1.2 1.9-.8.7-2.5Z" transform="translate(1.7 .3) scale(.85)"/><circle cx="12" cy="12" r="3.6"/>',
 full:'<path d="M3 9V4a1 1 0 0 1 1-1h5M15 3h5a1 1 0 0 1 1 1v5M3 15v5a1 1 0 0 0 1 1h5M15 21h5a1 1 0 0 0 1-1v-5"/>',
 unfull:'<path d="M3 9h6V3M15 3v6h6M3 15h6v6M15 21v-6h6"/>',
 height:'<path d="M2 19a19 19 0 0 1 20 0M12 13V3M8 7l4-4 4 4"/><path d="M4 22a21 21 0 0 1 16 0" opacity=".5"/>',
 speed:'<path d="M3.3 19a10 10 0 1 1 17.4 0H3.3ZM12 14l4.4-5.2M6.5 10 5 8.6M12 6V4.5M5 15H3.4m17.2 0H19"/><circle cx="12" cy="14" r="1"/>',
 gravity:'<circle cx="12" cy="8" r="5"/><path d="M2 10c3 0 5 6 10 6s7-6 10-6M2 15c3 0 5 6 10 6s7-6 10-6"/>',
 fuel:'<path d="M3 21h12m-10 0V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M5 10h9m0 3h2c3 0 .4 5 3.4 5 1.1 0 1.6-.7 1.6-1.9V8l-3.8-4M21 10c-3 0-4-1-3-4"/>',
 clock:'<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
 play:'<path fill="currentColor" stroke="none" d="M6 4.8c0-1.5 1.4-2 2.5-1.3L20 10.7q1.6 1.3 0 2.6L8.5 20.5c-1.1.7-2.5.2-2.5-1.3Z"/>',
 pause:'<path stroke-width="3.6" d="M8 5v14m8-14v14"/>',
 slower:'<path fill="currentColor" stroke="none" d="m11.3 5-9 7 9 7zm10 0-9 7 9 7z"/>',
 faster:'<path fill="currentColor" stroke="none" d="m2.7 5 9 7-9 7zm10 0 9 7-9 7z"/>',
 pointer:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
 scan:'<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M1 12h22M8 9h8M8 15h8"/>',
 aim:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
 eye:'<path d="M1 12q11-16 22 0-11 16-22 0Z"/><circle cx="12" cy="12" r="3.75"/>',
 close:'<path d="M5 5l14 14m0-14L5 19"/>',
 info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 10v7m0-11v.5"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.4 2.65Q12 12.38 12 14.25M12 17v.2"/>',
 check:'<path d="m4 12 5 5 11-11"/>',
 back:'<path d="M4 5v6h6M4 11a8 8 0 1 1 1.4 6"/>',
 add:'<path d="M5 12h14M12 5v14"/>',
 sub:'<path d="M5 12h14"/>',
 thermometer:'<path d="M9 13V5a3 3 0 1 1 6 0v8a5 5 0 1 1-6 0ZM12 10v7"/><circle cx="12" cy="17" r="1.5"/>',
 wind:'<path d="M3 7h8a2.5 2.5 0 1 0-2.5-2.5M2 12h16a3 3 0 1 0-3-3M4 17h10a2.5 2.5 0 1 1-2.5 2.5"/>',
 pin:'<path d="M12 21S5 14 5 9a7 7 0 0 1 14 0c0 5-7 12-7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
 color:'<circle cx="12" cy="12" r="9.4"/><path fill="currentColor" stroke="none" d="M12 2.5a9.5 9.5 0 0 0 0 19Z"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 file:'<path d="M14 2H5v20h14V7ZM14 2v5h5M8 12h8m-8 4h6"/>',
};
const routeLines={
 orbit:'<circle cx="23" cy="22" r="11.6" fill="currentColor" fill-opacity=".09"/><path d="M11.5 21a11.5 11.5 0 1 1 14.8 12" opacity=".48"/><ellipse cx="23" cy="22" rx="21.1" ry="8.3" transform="rotate(-30 23 22)"/><circle cx="37.9" cy="9.8" r="2.5" fill="currentColor" stroke="none"/>',
 pass:'<path d="M9 34a12 12 0 1 1 22.4-7.2" fill="currentColor" fill-opacity=".07"/><path d="M9 34a12 12 0 0 0 22.4-7.2" opacity=".5"/><path d="M3 31C8 11 23 8 41 7"/><circle cx="30" cy="8.3" r="2.65" fill="currentColor" stroke="none"/>',
};
export function icon(name,size=20){
  const route=routeLines[name];
  return `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${route?'46 44':'24 24'}" fill="none" stroke="currentColor" stroke-width="${route?1.52:1.75}" stroke-linecap="round" stroke-linejoin="round">${route||strokes[name]||''}</svg>`;
}
export function attachIcons(scope=document){
  for(const el of scope.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon,el.dataset.size||20);
}
