import React from 'react';
import {createRoot} from 'react-dom/client';
import TeleMusicApp from '../components/TeleMusicApp';
import './compiled-glass.css';
import './desktop-layout.css';
import './editorial.css';
if(import.meta.env.VITE_TELEMUSIC_MOBILE==='1'){window.__TELEMUSIC_MOBILE__=true;document.documentElement.dataset.tmPlatform='mobile';document.querySelector('meta[name=viewport]')?.setAttribute('content','width=device-width, initial-scale=1, viewport-fit=cover');}
import {installMiniMotion} from './mini-motion.js';
import {desktopLaunch} from './desktop-launch.js';
if(window.__TELEMUSIC_DESKTOP__ && window.chrome?.webview){
  installMiniMotion(window.chrome.webview);
  desktopLaunch(window.chrome.webview);
}
createRoot(document.getElementById('root')).render(<TeleMusicApp/>);
