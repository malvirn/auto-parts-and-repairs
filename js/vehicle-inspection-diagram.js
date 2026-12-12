const CONDITIONS=[
 {name:"Scratch",label:"Scratched",color:"#f59e0b"},
 {name:"Crack",label:"Cracked",color:"#a855f7"},
 {name:"Missing",label:"Missing",color:"#3b82f6"},
 {name:"Broken",label:"Broken",color:"#64748b"},
 {name:"Dent",label:"Dent",color:"#ef4444"}
];
const PART_SPRITES={
 bonnet:[0,0,120,80],windscreen:[120,0,120,80],roof:[240,0,120,80],"rear-glass":[360,0,120,80],"boot":[480,0,120,80],"boot-lid":[480,0,120,80],
 "front-bumper":[0,80,120,80],"rear-bumper":[120,80,120,80],
 "l-headlight":[240,80,120,80],"r-headlight":[360,80,120,80],
 "l-taillight":[480,80,120,80],"r-taillight":[0,160,120,80],
 "lf-wing":[120,160,120,80],"rf-wing":[240,160,120,80],
 "lf-door":[360,160,120,80],"lr-door":[480,160,120,80],
 "rf-door":[0,240,120,80],"rr-door":[120,240,120,80],
 "l-mirror":[240,240,120,80],"r-mirror":[360,240,120,80],
 "wheel-lf":[480,240,120,80],"wheel-rf":[0,320,120,80],"wheel-lr":[120,320,120,80],"wheel-rr":[240,320,120,80],
 "l-fog-light":[240,80,120,80],"r-fog-light":[360,80,120,80],
 "front-plate-area":[480,0,120,80],"rear-plate-area":[480,0,120,80],
 "boot-spoiler":[480,0,120,80],"lr-quarter":[120,160,120,80],"rr-quarter":[240,160,120,80],
 "l-side-skirt":[0,80,120,80],"r-side-skirt":[120,80,120,80],"spare-wheel":[240,320,120,80]
};
const CONDITION_LABELS=Object.fromEntries(CONDITIONS.map(c=>[c.name,c.label]));
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function conditionFor(entry){return entry?.dmg?.[0]||"No Damage";}
function colorFor(condition){return CONDITIONS.find(c=>c.name===condition)?.color||"#20ad5a";}
function spriteStyle(key){
 const crop=PART_SPRITES[key];if(!crop)return "";
 const scale=Math.min(100/crop[2],66/crop[3]);
 return `background-size:${600*scale}px ${400*scale}px;background-position:${-crop[0]*scale}px ${-crop[1]*scale}px`;
}
function ensureStyles(){
 if(document.getElementById("vehicle-inspection-diagram-styles"))return;
 const style=document.createElement("style");style.id="vehicle-inspection-diagram-styles";
 style.textContent=`
 .vi-wrap{width:100%;min-width:0}
 .vi-legend{display:flex;flex-wrap:wrap;gap:8px 12px;margin:0 0 14px;color:var(--check-muted,#9ca8b7);font-size:.76rem}
 .vi-legend span{display:inline-flex;align-items:center;gap:6px}
 .vi-dot{width:10px;height:10px;border-radius:50%;display:inline-block}
 .vi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:10px}
 .vi-part-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0;padding:9px;border:2px solid var(--check-border,#394554);border-radius:11px;background:var(--check-card-2,#1c242e);color:var(--check-text,#edf1f7);text-align:center;cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s}
 .vi-part-card:focus-visible{outline:3px solid #fff;outline-offset:2px}
 .vi-part-card[disabled]{cursor:default}
 .vi-part-icon{display:grid;place-items:center;width:100px;height:66px;flex:none;border-radius:7px;background:#0b1220;color:var(--part-color,#20ad5a)}
 .vi-part-icon svg{width:54px;height:48px;fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 5px var(--part-color,#20ad5a))}
 .vi-part-card.vi-photo-card{display:flex;flex-direction:column;align-items:stretch;aspect-ratio:4/3;padding:0;overflow:hidden;border-radius:11px;background:#0b1220;line-height:1}
 .vi-part-card.vi-photo-card .vi-part-photo{height:calc(100% - 25px);min-height:0;flex:1;padding:4px}
 .vi-part-caption{display:block;flex:none;min-height:25px;padding:5px 4px;background:#111c2a;color:#f5f7fb;font-size:.7rem;font-weight:800;line-height:1.1;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .vi-part-card.vi-photo-card .vi-part-photo{display:block;width:100%;height:auto;min-height:0;object-fit:contain;padding:4px;border:0;border-radius:inherit;background:transparent}
 .vi-part-card.vi-photo-card[data-condition="No Damage"]{border-color:#20ad5a}
 .vi-part-card.vi-photo-card[data-condition="Scratch"]{border-color:#f59e0b}
 .vi-part-card.vi-photo-card[data-condition="Crack"]{border-color:#a855f7}
 .vi-part-card.vi-photo-card[data-condition="Missing"]{border-color:#3b82f6}
 .vi-part-card.vi-photo-card[data-condition="Broken"]{border-color:#94a3b8}
 .vi-part-card.vi-photo-card[data-condition="Dent"]{border-color:#ef4444}
 .vi-part-photo[data-photo-part="bonnet"]{object-position:50% 50%}
 .vi-part-photo[data-photo-part="roof"]{object-position:50% 50%}
 .vi-part-photo[data-photo-part="windscreen"]{object-position:50% 50%}
 .vi-part-photo[data-photo-part^="wheel"]{object-position:50% 50%}
 .vi-part-card.vi-photo-card .vi-white-bg{mix-blend-mode:multiply}
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="bumper"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="grille"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="door"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="rear-glass"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="boot-lid"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="side-skirt"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="plate"]{object-fit:contain}
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="fender"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="mirror"]{object-fit:cover}
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="headlight"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="fog-light"],
 .vi-part-card.vi-photo-card .vi-part-photo[data-photo-part="taillight"]{object-fit:contain}
 .vi-part-card[data-condition="No Damage"]{--part-color:#20ad5a}
 .vi-part-card[data-condition="Scratch"]{--part-color:#f59e0b;border-color:#f59e0b;background:color-mix(in srgb,#f59e0b 13%,var(--check-card-2,#1c242e))}
 .vi-part-card[data-condition="Crack"]{--part-color:#a855f7;border-color:#a855f7;background:color-mix(in srgb,#a855f7 13%,var(--check-card-2,#1c242e))}
 .vi-part-card[data-condition="Missing"]{--part-color:#3b82f6;border-color:#3b82f6;background:color-mix(in srgb,#3b82f6 13%,var(--check-card-2,#1c242e))}
 .vi-part-card[data-condition="Broken"]{--part-color:#94a3b8;border-color:#94a3b8;background:color-mix(in srgb,#64748b 18%,var(--check-card-2,#1c242e))}
 .vi-part-card[data-condition="Dent"]{--part-color:#ef4444;border-color:#ef4444;background:color-mix(in srgb,#ef4444 16%,var(--check-card-2,#1c242e))}
 .vi-part-name{font-size:.78rem;font-weight:800;line-height:1.25}
 .vi-part-condition{display:inline-flex;align-items:center;justify-content:center;min-height:25px;padding:4px 8px;border-radius:999px;background:var(--part-color,#20ad5a);color:#101820;font-size:.68rem;font-weight:900}

 .vi-hotspot-hint{margin:10px 0 0;color:var(--check-muted,#9ca8b7);font-size:.8rem}
 .vi-summary{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
 .vi-count{padding:7px 10px;border:1px solid var(--check-border,#394554);border-radius:8px;font-size:.78rem;font-weight:700;color:var(--check-text,#e7edf3)}
 .vi-part-dialog{position:fixed;inset:0;z-index:99999;display:grid;place-items:end center;padding:12px;background:#000a}
 .vi-part-panel{width:min(100%,460px);max-height:90vh;overflow:auto;padding:18px;border:1px solid #44505d;border-radius:18px;background:#17212d;color:#f2f5f8;box-shadow:0 20px 60px #0008}
 .vi-part-panel h3{margin:0 0 14px;font-size:1.1rem}
 .vi-check-options{display:grid;gap:8px}
 .vi-check-option{display:flex;align-items:center;gap:10px;min-height:43px;padding:8px 11px;border:1px solid #465363;border-radius:9px;background:#202d3b;color:#f2f5f8;font-size:.9rem;font-weight:700}
 .vi-check-option input{width:19px;height:19px;margin:0;accent-color:var(--choice-color);flex:none}
 .vi-check-option:has(input:checked){border-color:var(--choice-color);background:color-mix(in srgb,var(--choice-color) 18%,#202d3b)}
 .vi-simple-panel{max-width:360px}
 .vi-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .vi-options button{min-height:44px;border:1px solid #465363;border-radius:9px;background:#202d3b;color:#f2f5f8;font:inherit;font-weight:700}
 .vi-options button[aria-pressed=true]{border-color:#24b66a;background:#12663b}
 .vi-options button[data-damage=Scratch][aria-pressed=true]{background:#80500a;border-color:#f59e0b}
 .vi-options button[data-damage=Dent][aria-pressed=true]{background:#842a2a;border-color:#ef4444}
 .vi-options button[data-damage=Missing][aria-pressed=true]{background:#173f78;border-color:#3b82f6}
 .vi-options button[data-damage=Broken][aria-pressed=true]{background:#39434f;border-color:#94a3b8}
 .vi-options button[data-damage=Crack][aria-pressed=true]{background:#562c7d;border-color:#a855f7}
 .vi-part-panel label{display:grid;gap:6px;margin-top:12px;font-size:.82rem;font-weight:700}
 .vi-part-panel textarea,.vi-part-panel input[type=file]{width:100%;min-height:44px;padding:9px;border:1px solid #465363;border-radius:8px;background:#202d3b;color:#fff;font:inherit}
 .vi-part-photo{display:block;max-width:100%;max-height:190px;object-fit:contain;border-radius:8px;margin-top:8px}
 .vi-part-actions{display:flex;gap:8px;margin-top:14px}.vi-part-actions button{flex:1;min-height:44px;border:0;border-radius:9px;background:#18a65b;color:white;font:inherit;font-weight:800}.vi-part-actions .vi-cancel{background:#344252}
 @media(min-width:760px){.vi-part-dialog{place-items:center}}
 @media(max-width:520px){.vi-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.vi-part-card{padding:7px 4px}.vi-part-icon{width:100px;height:66px;flex:none}}
 /* Light mode: keep every inspection label readable on the light page. */
 :root[data-theme="light"] .vi-wrap{--check-text:#17211b;--check-muted:#59636e;--check-border:#d5dbe1;--check-card-2:#fff;color:#17211b}
 :root[data-theme="light"] .vi-legend,:root[data-theme="light"] .vi-hotspot-hint{color:#59636e}
 :root[data-theme="light"] .vi-part-card:not(.vi-photo-card){background:#fff;color:#17211b;border-color:#cbd3dc}
 :root[data-theme="light"] .vi-part-card:not(.vi-photo-card) .vi-part-name{color:#17211b}
 :root[data-theme="light"] .vi-part-card:not(.vi-photo-card) .vi-part-condition{color:#fff}
 :root[data-theme="light"] .vi-count{background:#fff;border-color:#d5dbe1;color:#263238}
 :root[data-theme="light"] .vi-part-panel{background:#fff;color:#17211b;border-color:#d5dbe1;box-shadow:0 20px 60px #0003}
 :root[data-theme="light"] .vi-part-panel h3{color:#17211b}
 :root[data-theme="light"] .vi-check-option{background:#f5f7f9;border-color:#d5dbe1;color:#17211b}
 :root[data-theme="light"] .vi-check-option:has(input:checked){background:color-mix(in srgb,var(--choice-color) 14%,#fff);border-color:var(--choice-color);color:#17211b}
 :root[data-theme="light"] .vi-part-actions button{color:#17211b;border-color:#cbd3dc;background:#f5f7f9}
 :root[data-theme="light"] .vi-part-actions [data-save]{background:#168b50;border-color:#168b50;color:#fff}
 :root[data-theme="light"] .vi-part-actions [data-close]{background:#fff;color:#344054}

 `;
 document.head.append(style);
}
function partIcon(part){
 const key=part.key,name=part.name.toLowerCase();
 let type="panel";
 if(key.startsWith("wheel")||key==="spare-wheel")type="wheel";
 else if(key.includes("door"))type="door";
 else if(key.includes("headlight")||key.includes("taillight")||key.includes("fog-light")||name.includes("light"))type="light";
 else if(key.includes("windscreen")||key.includes("glass")||key==="roof")type="glass";
 else if(key.includes("mirror"))type="mirror";
 else if(key.includes("bumper")||key.includes("skirt"))type="bumper";
 const shapes={
 wheel:`<circle cx="32" cy="32" r="23"/><circle cx="32" cy="32" r="9"/><path d="M32 9v14m0 18v14M9 32h14m18 0h14M16 16l10 10m12 12 10 10m0-32L38 26M26 38 16 48"/>`,
 door:`<path d="M15 8h29l5 48H11z"/><path d="M20 14h19l3 23H18zM37 43h5"/>`,
 light:`<path d="M13 18Q32 6 51 18v28Q32 58 13 46z"/><path d="M19 23q13-8 26 0M19 41q13 8 26 0M56 18l7-5M58 32h8M56 46l7 5"/>`,
 glass:`<path d="M8 43 17 15q15-8 30 0l9 28q-22 12-48 0z"/><path d="M17 15 21 42m26-27-4 27M11 44h42"/>`,
 mirror:`<path d="M20 18q-5-8 5-10h15q12 0 12 13v14q0 13-12 13H25q-10-2-5-12z"/><path d="m24 47-8 11m8-11 10 1"/>`,
 bumper:`<path d="M10 24q22-14 44 0l-3 20q-19 10-38 0z"/><path d="M16 29h32M17 43h30"/>`,
 panel:`<path d="M10 19q22-12 44 0l-4 28q-18 9-36 0z"/><path d="M17 25q15-7 30 0"/>`
 };
 return `<span class="vi-part-icon" aria-hidden="true"><svg viewBox="0 0 64 64" role="img">${shapes[type]}</svg></span>`;
}
const PART_PHOTOS={
 headlight:"https://pic.pngsucai.com/00/93/96/080cda56f8bec9bd.webp",
 fog:"https://pic.pngsucai.com/00/99/10/f35c85ca8634f18c.webp",
 taillight:"https://pic.mksucai.com/00/10/68/8a2d4161be68b475.webp",
 body:"https://toppng.com/public/uploads/preview/body-parts-car-body-parts-11563171618havvx3lz2a.png",
 frontBumper:"https://avto-zapchasti.in.ua/image/cache/catalog/products/9c2b5af1-68f4-11e8-974b-50e549e32db5151-1000x1000.jpeg",
 rearBumper:"https://images.carid.com/replacement/items/id0004aa3493c00.jpg",
 grille:"https://ic.carid.com/replace/items/ho1200268_0.jpg",
 door:"https://vemostar.com/cdn/shop/files/BHO-DR0052.png?v=1776625914",
 roof:"https://www.carid.com/images/pages/roof-panels/replacement-roof-panel.jpg",
 rearGlass:"https://images.carid.com/pages/back-glass/rear-window-glass.jpg",
 bootLid:"https://www.carbody.com/carbody/2025/08/21/sy-kia20-03w-o.jpg",
 sideSkirt:"https://images.carid.com/replacement/items/id0146aa0017r00.jpg",
 spoiler:"https://w7.pngwing.com/pngs/830/448/png-transparent-carbon-fibers-motor-vehicle-spoilers-bumper-japanese-domestic-market-carbon-fiber-angle-furniture-auto-part.png",
 plate:"https://www.k2-industries.com/cdn/shop/files/LP-MA1068118-1.jpg?v=1772745962&width=1500"
};
function photoMarkup(part,kind,src,alt,whiteBackground=false){
 return `<img class="vi-part-photo${whiteBackground?" vi-white-bg":""}" data-photo-part="${kind}" src="${src}" alt="${esc(alt)}" loading="lazy">`;
}
function partVisual(part){
 const key=part.key;
 if(key==="bonnet")return `<img class="vi-part-photo" data-photo-part="bonnet" src="https://images.pexels.com/photos/12920563/pexels-photo-12920563.jpeg?auto=compress&cs=tinysrgb&w=700" alt="Silver car bonnet" loading="lazy">`;
 if(key==="roof")return photoMarkup(part,"roof",PART_PHOTOS.roof,"Replacement car roof panel",true);
 if(key==="windscreen")return `<img class="vi-part-photo" data-photo-part="windscreen" src="https://www.pngkey.com/png/detail/842-8427367_windshield-png-car-glass-png.png" alt="Isolated car windscreen with transparent background" loading="lazy">`;
 if(key.startsWith("wheel-")||key==="spare-wheel")return `<img class="vi-part-photo" data-photo-part="wheel" src="https://pngimg.com/uploads/car_wheel/car_wheel_PNG1069.png" alt="Silver alloy wheel and tyre with transparent background" loading="lazy">`;
 if(key.includes("headlight"))return photoMarkup(part,"headlight",PART_PHOTOS.headlight,"Automotive headlight");
 if(key.includes("fog-light"))return photoMarkup(part,"fog-light",PART_PHOTOS.fog,"Automotive fog light");
 if(key.includes("taillight"))return photoMarkup(part,"taillight",PART_PHOTOS.taillight,"Automotive tail light");
 if(key.includes("wing")||key.includes("quarter"))return photoMarkup(part,"fender",PART_PHOTOS.body,"Automotive fender and body panel");
 if(key.includes("mirror"))return photoMarkup(part,"mirror",PART_PHOTOS.body,"Automotive side mirror");
 if(key==="front-bumper")return photoMarkup(part,"bumper",PART_PHOTOS.frontBumper,"Front car bumper",true);
 if(key==="rear-bumper")return photoMarkup(part,"bumper",PART_PHOTOS.rearBumper,"Rear car bumper",true);
 if(key==="grille")return photoMarkup(part,"grille",PART_PHOTOS.grille,"Car front grille",true);
 if(key.includes("door"))return photoMarkup(part,"door",PART_PHOTOS.door,"Replacement car door shell",true);
 if(key==="rear-glass")return photoMarkup(part,"rear-glass",PART_PHOTOS.rearGlass,"Rear windscreen glass",true);
 if(key==="boot-lid"||key==="boot")return photoMarkup(part,"boot-lid",PART_PHOTOS.bootLid,"Car boot lid",true);
 if(key.includes("side-skirt"))return photoMarkup(part,"side-skirt",PART_PHOTOS.sideSkirt,"Car side skirt",true);
 if(key==="boot-spoiler")return photoMarkup(part,"spoiler",PART_PHOTOS.spoiler,"Car rear spoiler");
 if(key.includes("plate-area"))return photoMarkup(part,"plate",PART_PHOTOS.plate,"Vehicle number plate mounting bracket",true);
 return partIcon(part);
}
function partCard(part,report,interactive){
 const entry=report?.parts?.[part.key]||{dmg:[]},condition=conditionFor(entry);
 const photoPart=part.key==="bonnet"||part.key==="roof"||part.key==="windscreen"||part.key.startsWith("wheel-")||part.key==="spare-wheel"||part.key.includes("headlight")||part.key.includes("fog-light")||part.key.includes("taillight")||part.key.includes("wing")||part.key.includes("quarter")||part.key.includes("mirror")||part.key.includes("bumper")||part.key==="grille"||part.key.includes("door")||part.key==="rear-glass"||part.key==="boot-lid"||part.key==="boot"||part.key.includes("side-skirt")||part.key==="boot-spoiler"||part.key.includes("plate-area");
 return `<button type="button" class="vi-part-card${photoPart?" vi-photo-card":""}" data-part="${esc(part.key)}" data-condition="${esc(condition)}" ${interactive?"":"disabled"} aria-label="${esc(part.name)}: ${esc(condition)}">
 ${partVisual(part)}${photoPart?`<span class="vi-part-caption">${esc(part.name)}</span><span class="vi-part-state">${esc(condition==="No Damage"?"No damage":CONDITION_LABELS[condition]||condition)}</span>`:`<span class="vi-part-name">${esc(part.name)}</span><span class="vi-part-condition">${esc(condition==="No Damage"?condition:CONDITION_LABELS[condition]||condition)}</span>`}</button>`;
}
function summaryMarkup(parts,report){
 const marked=parts.filter(p=>report?.parts?.[p.key]?.dmg?.length).length;
 return `<span class="vi-count">${marked} damaged part${marked===1?"":"s"}</span><span class="vi-count">${parts.length-marked} parts: No Damage</span>`;
}
export function mountVehicleInspectionDiagram(el,{parts,getReport,onSelect,interactive=true}){
 if(!el)return;ensureStyles();const report=getReport?.()||{parts:{}};
 el.innerHTML=`<div class="vi-wrap">
 <div class="vi-legend"><span><i class="vi-dot" style="background:#20ad5a"></i>No Damage</span><span><i class="vi-dot" style="background:#f59e0b"></i>Scratched</span><span><i class="vi-dot" style="background:#a855f7"></i>Cracked</span><span><i class="vi-dot" style="background:#3b82f6"></i>Missing</span><span><i class="vi-dot" style="background:#64748b"></i>Broken</span><span><i class="vi-dot" style="background:#ef4444"></i>Dent</span></div>
 <div class="vi-grid">${parts.map(part=>partCard(part,report,interactive)).join("")}</div>
 <p class="vi-hotspot-hint">${interactive?"Select any silver vehicle part to change its condition. All parts start as No Damage.":"Vehicle part conditions recorded at drop-off."}</p>
 <div class="vi-summary">${summaryMarkup(parts,report)}</div></div>`;
 if(interactive)el.onclick=event=>{const card=event.target.closest("[data-part]");if(card)onSelect?.(card.dataset.part)};
 // Third-party part photos can fail to load: fall back to the drawn icon instead of showing alt text.
 el.querySelectorAll("img.vi-part-photo").forEach(img=>img.addEventListener("error",()=>{const card=img.closest("[data-part]");const part=parts.find(p=>p.key===card?.dataset.part);if(!part)return;card.classList.add("vi-photo-fallback");img.outerHTML=partIcon(part);},{once:true}));
}
export function vehicleDiagramSnapshot(parts,report){
 ensureStyles();return `<div class="vi-wrap"><div class="vi-grid">${parts.map(part=>partCard(part,report,false)).join("")}</div></div>`;
}
export function openVehiclePartEditor({part,entry,onSave,readOnly=false}){
 ensureStyles();
 const overlay=document.createElement("div");overlay.className="vi-part-dialog";
 const choices=[{value:"",label:"No Damage",color:"#20ad5a"},...CONDITIONS.map(c=>({value:c.name,label:c.label,color:c.color}))];
 let selected=entry?.dmg?.[0]||"";
 const render=()=>{overlay.innerHTML=`<section class="vi-part-panel vi-simple-panel" role="dialog" aria-modal="true" aria-label="${esc(part.name)} condition">
 <h3>${esc(part.name)}</h3>
 <div class="vi-check-options">${choices.map(c=>`<label class="vi-check-option" style="--choice-color:${c.color}"><input type="checkbox" name="part-condition" value="${esc(c.value)}" ${selected===c.value?"checked":""} ${readOnly?"disabled":""}><span>${esc(c.label)}</span></label>`).join("")}</div>
 <div class="vi-part-actions"><button type="button" class="vi-cancel" data-close>Cancel</button><button type="button" data-save ${readOnly?"disabled":""}>Save</button></div></section>`;};
 const close=()=>{overlay.remove();document.removeEventListener("keydown",keyHandler)};
 const keyHandler=e=>{if(e.key==="Escape")close()};
 overlay.addEventListener("change",e=>{
  const input=e.target.closest('input[name="part-condition"]');if(!input)return;
  if(input.checked){selected=input.value;overlay.querySelectorAll('input[name="part-condition"]').forEach(other=>{if(other!==input)other.checked=false})}
  else if(selected===input.value){selected=""}
 });
 overlay.addEventListener("click",e=>{
  if(e.target===overlay||e.target.closest("[data-close]")){close();return}
  if(e.target.closest("[data-save]")){onSave?.({...entry,dmg:selected?[selected]:[],photo:entry?.photo||"",note:entry?.note||""});close()}
 });
 document.addEventListener("keydown",keyHandler);document.body.append(overlay);render();
}
