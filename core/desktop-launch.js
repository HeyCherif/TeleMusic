// The Windows splash can start before IndexedDB or the artwork decoder is ready.
function rememberAtmosphere(host,root) {
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let last = '';
  function sync() {
    const {tmTheme,tmMotion,ecoMode} = root.dataset;
    if (!tmTheme || !tmMotion || !root.hasAttribute('data-eco-mode')) return;
    const living = tmMotion === 'full' && ecoMode !== 'true' && !media.matches && tmTheme !== 'oled';
    const colors = ['accent','accent-deep','accent-cool'].map(name =>
      ['r','g','b'].map(channel => {
        const value = root.style.getPropertyValue('--'+name+'-'+channel);
        return value ? Number(value).toString(16).padStart(2,'0') : '';
      }).join('')
    );
    if (colors.some(c => !/^[a-f0-9]{6}$/.test(c))) return;
    const next = [tmTheme,Number(living),...colors].join(':');
    if (next === last) return;
    last = next;
    host.postMessage('launch:palette:'+next);
  }
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(root,{attributes:true,attributeFilter:['style','data-tm-theme','data-tm-motion','data-eco-mode']});
  media.addEventListener('change',sync);
  window.addEventListener('pagehide',()=>{
    observer.disconnect();
    media.removeEventListener('change',sync);
  },{once:true});
}

// Register before React can signal window:ready. No listeners outside the Windows host.
export function desktopLaunch(host) {
  const root = document.documentElement;
  root.dataset.tmDesktop = 'true';
  root.dataset.tmLaunching = 'true';

  const app = document.getElementById('root');
  // Never expose a partially loaded library between the two splash surfaces.
  if (app) app.style.visibility = 'hidden';
  const unmask = () => { if (app) app.style.removeProperty('visibility'); };
  const emergency = setTimeout(finish, 12500);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = [];
  let overlay, background, label, logo, target, timer, done = false, playing = false;
  const ease = 'cubic-bezier(.22,.72,.22,1)';
  function finish() {
    if (done) return;
    done = true;
    delete root.dataset.tmLaunching;
    window.dispatchEvent(new Event('tm-launch-complete'));
    clearTimeout(emergency);
    unmask();
    clearTimeout(timer);
    animations.forEach(a => a.cancel());
    overlay?.remove();
    host.removeEventListener('message', receive);
    window.removeEventListener('resize', interrupt);
    window.removeEventListener('pointerdown', interrupt, true);
    window.removeEventListener('keydown', interrupt, true);
    document.removeEventListener('visibilitychange', interrupt);
    reduced.removeEventListener('change', interrupt);
    host.postMessage(playing ? 'launch:done' : 'launch:skip');
  }
  function interrupt() { if (overlay) finish(); }
  function motion(element, frames, duration, delay = 0, easing = ease) {
    if (!element) return;
    const animation = element.animate(frames, {duration, delay, easing, fill:'both'});
    animations.push(animation);
    return animation;
  }
  function play() {
    if (done || playing || !overlay) return;
    playing = true;
    clearTimeout(timer);
    timer = setTimeout(finish, 1600);
    const from = logo.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    if (root.dataset.tmMotion === 'soft' || !from.width || !to.width) {
      motion(overlay, [{opacity:1}, {opacity:0}], 240).onfinish = finish;
      return;
    }

    const dx = to.left + to.width / 2 - from.left - from.width / 2;
    const dy = to.top + to.height / 2 - from.top - from.height / 2;
    // PaintMark draws a 92px tile centered on a 160px canvas including the halo.
    const scale = to.width / (from.width * 92 / 160);
    const duration = 960;
    const landing = .82;
    const path = (x, y, size) => 'translate3d('+x+'px,'+y+'px,0) scale('+size+')';

    // Let the wordmark clear before the hero becomes readable. Fade only the
    // exported bitmap, leaving the live glass and its backdrop filters intact.
    motion(label, [
      {opacity:1, transform:'none'},
      {opacity:0, transform:'translateY(8px)'}
    ], 275, 0, 'cubic-bezier(.36,0,.55,1)');
    motion(background, [{opacity:1}, {opacity:0}], 780, 125, 'cubic-bezier(.38,0,.23,1)');

    // A quadratic arc lifts the mark above the hero. Sample once, then let
    // the compositor interpolate, even if React is busy restoring the library.
    const flight = Array.from({length:17}, (_, i) => {
      const t = i / 16;
      const lift = 4 * t * (1 - t) * Math.min(90, Math.abs(dy) * .28);
      return {transform:path(dx * t, dy * t - lift, 1 + (scale - 1) * t)};
    });
    motion(logo, flight, duration * landing, 0, 'cubic-bezier(.38,.02,.32,1)');
    // Keep both opacity tracks on the same clock, independent of travel easing.
    const end = duration * landing;
    // Reveal the title only after the mark has cleared the lettering.
    target.parentElement?.querySelectorAll('.tm-titlebar-name, .tm-titlebar-sub').forEach(text => {
      motion(text, [{opacity:0}, {opacity:1}], 230, duration - 230);
    });
    motion(target, [{opacity:0}, {opacity:1}], duration - end, end, 'linear');
    motion(logo, [{opacity:1}, {opacity:0}], duration - end, end, 'linear').onfinish = finish;
  }
  async function prepare(frame) {
    if (done || overlay) return;
    rememberAtmosphere(host,root);
    target = document.querySelector('.tm-titlebar-mark');
    if (!frame.animate || !target || reduced.matches || root.dataset.ecoMode === 'true' ||
        root.dataset.tmMotion === 'off') {
      unmask();
      requestAnimationFrame(()=>requestAnimationFrame(finish));
      return;
    }
    timer = setTimeout(finish, 2900);
    overlay = document.createElement('div');
    overlay.setAttribute('aria-hidden','true');
    overlay.id='tm-launch-overlay';
    overlay.style.cssText='position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:2147483646;contain:strict;isolation:isolate';
    function image(data,x,y) {
      const img = new Image();
      img.src = 'data:image/png;base64,'+data;
      img.style.cssText='position:absolute;max-width:none;left:'+x/frame.width*100+'%;top:'+y/frame.height*100+'%;';
      overlay.appendChild(img);
      return img;
    }
    background = image(frame.background,0,0);background.style.willChange='opacity';
    label = image(frame.label,frame.lx,frame.ly);
    logo = image(frame.mark,frame.left,frame.top);logo.style.willChange='transform,opacity';label.style.willChange='opacity';
    const artwork = [...document.querySelectorAll('.tm-page-enter img,.tm-dock-track img')].filter(img=>{const r=img.getBoundingClientRect();return r.width>0&&r.height>0&&r.top<innerHeight&&r.bottom>0});
    const artworkReady = Promise.all(artwork.slice(0,12).map(img=>img.decode().catch(()=>{})));
    await Promise.all([background,label,logo].map(async img=>{
      await img.decode();
      img.style.width = img.naturalWidth/frame.width*100+'%';
      img.style.height = img.naturalHeight/frame.height*100+'%';
    }));
    if (done) return;
    document.body.appendChild(overlay);
    unmask();
    // All final glass styles are in place before the first visible frame.
    await Promise.race([Promise.all([document.fonts.ready,artworkReady]),new Promise(resolve=>setTimeout(resolve,650))]);
    if (done) return;
    window.addEventListener('resize',interrupt);
    window.addEventListener('pointerdown',interrupt,true);
    window.addEventListener('keydown',interrupt,true);
    document.addEventListener('visibilitychange',interrupt);
    reduced.addEventListener('change',interrupt);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if (!done) host.postMessage('launch:painted');
    }));
  }
  function receive({data}) {
    if (typeof data !== 'string') return;
    try {
      if (data.startsWith('launch:prepare:')) prepare(JSON.parse(data.slice(15))).catch(finish);
      if (data === 'launch:play') play();
      if (data === 'launch:cancel') finish();
    } catch { finish(); }
  }
  host.addEventListener('message',receive);
}
