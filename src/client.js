const React = require('react');
const h = React.createElement;
const id = 'dsh-huaying';
const storageKey = 'dsh-huaying.preferences.v1';
const defaults = Object.freeze({enabled:true, intensity:48, speed:75, sparkle:true, motion:'auto', palette:'blue'});
const palettes = [
  ['blue','月蓝','Moon blue','#7799eb'],
  ['lilac','藤紫','Lilac','#b28bea'],
  ['pink','樱粉','Sakura','#ee8eac'],
  ['jade','青瓷','Celadon','#54bfae']
];
const chinese = () => !/^(en|de|fr|es|it|pt|ru|ja|ko)/i.test(document.documentElement.lang || navigator.language || 'zh');
const say = (zh,en) => chinese() ? zh : en;

function normalize(raw={}) {
  const num=(k,lo,hi)=>Number.isFinite(raw?.[k]) ? Math.max(lo,Math.min(hi,Math.round(raw[k]))) : defaults[k];
  return {
    enabled: raw?.enabled !== false,
    palette:palettes.some(([id])=>id===raw?.palette) ? raw.palette : defaults.palette,
    intensity:num('intensity',10,85),
    speed:num('speed',25,150),
    sparkle:raw?.sparkle !== false,
    motion:['auto','play','pause'].includes(raw?.motion) ? raw.motion : 'auto'
  };
}
function readPrefs(){
  try {return normalize(JSON.parse(window.localStorage.getItem(storageKey)));} catch {return {...defaults};}
}

function install(store) {
  const style=document.createElement('style');
  style.dataset.huaying='style';
  style.textContent=sheet;
  document.head.append(style);
  const layer=document.createElement('div');
  layer.id='huaying-garden';
  layer.setAttribute('aria-hidden','true');
  const canvas=document.createElement('canvas');
  layer.append(canvas);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let garden, raf=0, timer, last, time=2.6, pending=true, disposed=false;

  function stop() {
    cancelAnimationFrame(raf);
    raf=0;
    last=undefined;
  }
  function hide(){
    stop();
    layer.remove();
    document.body.removeAttribute('data-huaying');
  }
  function frame(now) {
    raf=0;
    const s=store.current;
    if(disposed || !s.enabled || document.hidden) return;
    const playing=s.motion==='play' || (s.motion==='auto' && !reduced.matches);
    if(!pending && playing && last!==undefined && now-last<1000/30-1){
      raf=requestAnimationFrame(frame);
      return;
    }
    try {
      if(!garden) garden=createGarden(canvas);
      if(pending) {
        garden.resize(Math.max(1,window.innerWidth),Math.max(1,window.innerHeight),window.devicePixelRatio);
        pending=false;
      }
      if(playing && last!==undefined) time=(time+Math.min(100,now-last)*.001*s.speed/100)%14;
      last=now;
      garden.drawAt(time,s.sparkle);
      if(!layer.isConnected){
        document.body.prepend(layer);
        document.body.setAttribute('data-huaying','active');
      }
      if(playing) raf=requestAnimationFrame(frame);
    } catch(error) {
      hide();
      garden=undefined;
      pending=true;
      console.warn('[dsh-huaying] Canvas unavailable',error);
    }
  }
  function sync() {
    stop();
    if(disposed || !store.current.enabled) return hide();
    layer.dataset.palette=store.current.palette;
    layer.style.setProperty('--hy-strength',String(store.current.intensity/100));
    if(!document.hidden) raf=requestAnimationFrame(frame);
  }
  function resize() {
    clearTimeout(timer);
    timer=setTimeout(()=>{pending=true;sync()},120);
  }
  function storage(e) {
    if(e.key===storageKey || e.key===null) store.replace(readPrefs(),false);
  }
  const unsubscribe=store.subscribe(sync);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('storage',storage);
  reduced.addEventListener('change',sync);
  window.addEventListener('resize',resize);
  sync();
  return ()=>{
    disposed=true;
    unsubscribe();
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',sync);
    window.removeEventListener('storage',storage);
    window.removeEventListener('resize',resize);
    reduced.removeEventListener('change',sync);
    hide();
    style.remove();
    garden=undefined;
    canvas.width=canvas.height=1;
  };
}

function createPanel(store,ctx){
  // Share the client's preference with General settings, including system mode.
  const subscribeTheme=cb=>ctx.on('theme/change',cb);
  const readTheme=()=>ctx.theme.getTheme().preference;
  const readWallpaper=()=>store.current;
  return function HuayingSettings() {
    const s=React.useSyncExternalStore(store.subscribe,readWallpaper);
    const theme=React.useSyncExternalStore(subscribeTheme,readTheme);
    const change=patch=>store.replace({...store.current,...patch});
    const choices=(label,options,current,select,disabled=false)=>h('div',{className:'hy-motion'},
      h('span',null,label),
      h('div',{role:'group','aria-label':label},...options.map(([value,title,color])=>
        h('button',{type:'button',key:value,disabled,'aria-pressed':current===value,onClick:()=>select(value)},
          color && h('i',{'aria-hidden':true,style:{backgroundColor:color}}),title))));
    const slider=(name,label,low,high,step,output)=>h('label',{className:'hy-range'},
      h('span',null,label),h('output',null,output),
      h('input',{type:'range',min:low,max:high,step,value:s[name],disabled:!s.enabled,
        'aria-label':label,onChange:e=>change({[name]:Number(e.target.value)})}));
    const toggle=(name,label)=>h('label',{className:'hy-toggle'},label,
      h('input',{type:'checkbox',role:'switch',checked:s[name],onChange:e=>change({[name]:e.target.checked})}));
    return h('section',{className:'hy-settings'},
      h('div',{className:'hy-header'},
        h('div',null,h('h2',null,say('花影','Huaying')),
          h('p',null,say('界面主题与 DSH 通用设置同步，深色下星光更清晰。','The theme applies across DSH. Stars stand out in dark mode.'))),
        h('button',{type:'button',onClick:()=>store.replace(defaults)},say('重置壁纸','Reset wallpaper'))),
      h('div',{className:'hy-card'},
        choices(say('界面主题','App theme'),[
          ['system',say('跟随系统','System')],['light',say('浅色','Light')],['dark',say('深色','Dark')]
        ],theme,value=>ctx.theme.setTheme(value)),
        toggle('enabled',say('显示花海壁纸','Show wallpaper')),
        choices(say('花朵配色','Flower color'),palettes.map(([key,zh,en,color])=>[key,say(zh,en),color]),
          s.palette,palette=>change({palette}),!s.enabled),
        slider('intensity',say('花海浓度','Opacity'),10,85,1,s.intensity+'%'),
        choices(say('动态效果','Motion'),[
          ['auto',say('跟随系统','System')],['play',say('播放','Play')],['pause',say('静止','Still')]
        ],s.motion,motion=>change({motion}),!s.enabled),
        slider('speed',say('飘落速度','Speed'),25,150,5,(s.speed/100).toFixed(2)+'×'),
        toggle('sparkle',say('星光闪烁','Twinkle'))),
      h('p',null,say('设置自动保存在当前客户端。选择「跟随系统」时，系统的「减少动态效果」会让花海静止。',
        'Saved on this client. System mode respects your reduced motion preference.')));
  };
}

exports.name=id;
exports.inject=['slots','theme'];
exports.apply=function apply(ctx){
  const subscribers=new Set();
  const store={
    current:readPrefs(),
    subscribe(cb){subscribers.add(cb);return ()=>subscribers.delete(cb)},
    replace(value,persist=true){
      this.current=normalize(value);
      if(persist)try{window.localStorage.setItem(storageKey,JSON.stringify(this.current))}catch{}
      for(const cb of subscribers)cb();
    }
  };
  ctx.effect(()=>install(store));
  ctx.slots.inject('settings.section',()=>ctx.slots.register({
    name:'settings.section',id,order:510,label:()=>say('花影','Huaying')
  },createPanel(store,ctx)));
};
