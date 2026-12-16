// Cover the layout swap while the native window travels. Only the artwork
// scales with the viewport; the audio element stays mounted in TeleMusicApp.
export function installMiniMotion(host) {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let current;
  const cover = () => document.querySelector('.tm-mini-art') ||
    document.querySelector('.tm-player-layer[data-open=true] .tm-immersive-cover') ||
    document.querySelector('.tm-dock-track [data-tm-shared-cover]');
  function clear() {
    if (!current) return;
    clearTimeout(current.timeout);
    current.veil.remove();
    delete root.dataset.tmMiniMoving;
    current = undefined;
  }
  // Prepare a bounded still of the cover and its wash during the entrance.
  // Native motion can start immediately without a full WebView screenshot.
  function makeStill(image, veil, tile) {
    const w = innerWidth, h = innerHeight;
    const scale = Math.min(1.8, 960 / Math.max(w,h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d', {alpha:false});
    if (!ctx) return '';
    const rect = tile.getBoundingClientRect();
    const accent = getComputedStyle(root);
    const rgb = ['r','g','b'].map(k=>accent.getPropertyValue('--accent-'+k).trim()).join(',');
    ctx.scale(scale,scale);
    ctx.fillStyle = getComputedStyle(veil).backgroundColor;
    ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.scale(w*.75,h*.58);
    const glow = ctx.createRadialGradient(1/3,.42/.58,0,1/3,.42/.58,.92);
    glow.addColorStop(0,'rgba('+rgb+',0.4)');
    glow.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,2,2);
    ctx.restore();
    const side = Math.min(image.naturalWidth,image.naturalHeight);
    ctx.beginPath();
    ctx.roundRect(rect.x,rect.y,rect.width,rect.height,parseFloat(getComputedStyle(tile).borderRadius));
    ctx.shadowBlur = 32 * scale;
    ctx.shadowOffsetY = 12 * scale;
    ctx.shadowColor = '#0006';
    ctx.fillStyle = '#161822';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,
      rect.x,rect.y,rect.width,rect.height);
    return canvas.toDataURL('image/jpeg',.91).split(',')[1];
  }
  function prepare(id) {
    clear();
    const source = cover();
    const image = source?.querySelector('img');
    if (document.hidden || reduce.matches || root.dataset.tmMotion !== 'full' ||
        root.dataset.ecoMode === 'true' || root.dataset.tmPlayerTransition || !image?.naturalWidth) {
      host.postMessage('mini:skip:'+id);
      return;
    }
    const veil = document.createElement('div');
    veil.className = 'tm-mini-handoff';
    veil.setAttribute('aria-hidden','true');
    const tile = document.createElement('img');
    tile.src = image.currentSrc || image.src;
    const start = box(source);
    veil.style.backgroundImage = 'radial-gradient(ellipse at 25% 42%,rgba(var(--accent-r),var(--accent-g),var(--accent-b),.4),transparent 65%)';
    veil.append(tile);
    document.body.append(veil);
    root.dataset.tmMiniMoving = 'true';
    current = {id, veil, tile, timeout:setTimeout(clear, 2400)};
    let still = '';
    try { still = makeStill(image,veil,tile); } catch { /* Cross-origin artwork cannot be sampled. */ }
    const timing = {duration:145,easing:'ease-in-out'};
    veil.animate([{opacity:0},{opacity:1}],timing);
    tile.animate([start,box(tile)],timing).onfinish = () => {
      requestAnimationFrame(()=>{ if (current?.id === id) host.postMessage(still ? 'mini:move:'+id+':'+still : 'mini:skip:'+id); });
    };
  }
  function box(el) {
    const r = el.getBoundingClientRect();
    return {left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',borderRadius:getComputedStyle(el).borderRadius};
  }
  function arrive(id) {
    if (current?.id !== id) return;
    const {veil,tile} = current;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if (current?.id !== id) return;
      const target = cover();
      if (target?.offsetWidth) tile.animate([box(tile),box(target)],{duration:235,easing:'cubic-bezier(.22,.76,.24,1)',fill:'forwards'});
      veil.animate([{opacity:1},{opacity:1,offset:.15},{opacity:0}],{duration:265,easing:'ease-in-out',fill:'forwards'}).onfinish=()=>{
        if(current?.id === id)clear();
      };
    }));
  }
  host.addEventListener('message', ({data}) => {
    if(typeof data!=='string')return;
    if(data.startsWith('mini:prepare:'))prepare(data.slice(13));
    if(data.startsWith('mini:arrived:'))arrive(data.slice(13));
  });
}
