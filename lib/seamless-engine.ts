import {TeleMusicAudioEngine,type PlaybackCallbacks} from './audio-engine';
import {DEFAULT_SOUND,type SoundSettings} from './sound-settings';
import {fadeDuration} from './seamless-policy';
import type {Track} from './types';
type Callbacks=PlaybackCallbacks&{onTransition:(track:Track,time:number)=>void};
type Deck={engine:TeleMusicAudioEngine;track:Track|null};
type Next=Deck&{track:Track;sound:SoundSettings;gain:number};
export class SeamlessEngine{
 private active:Deck;
 private next:Next|null=null;
 private outgoing:Deck|null=null;
 private pending=false;
 private epoch=0;
 private fadeTimer:ReturnType<typeof setTimeout>|null=null;
 private volume=0.78;
 private muted=false;
 private seconds=0;
 private preload=false;
 private playing=false;
 private sound=DEFAULT_SOUND;
 private gain=0;
 constructor(private callbacks:Callbacks){this.active=this.createDeck();}
 private createDeck():Deck{
  const deck:Deck={track:null,engine:new TeleMusicAudioEngine({
   onTimeUpdate:(t,d)=>{if(this.active!==deck)return;this.callbacks.onTimeUpdate(t,d);if(this.playing)this.check(t,d);},
   onEnded:()=>{if(this.active!==deck)return;if(this.pending)return;if(this.playing&&this.next&&this.preload){void this.transition(0);return;}this.playing=false;this.callbacks.onEnded();},
   onError:m=>{if(this.active!==deck)return;this.playing=false;this.callbacks.onError(m);}
  })};return deck;
 }
 configure(preload:boolean,seconds:number){this.preload=preload;this.seconds=Math.max(0,Math.min(8,seconds||0));if(!preload)this.clearNext();}
 prepareNext(track:Track,blob:Blob,sound:SoundSettings,gain:number){
  if(!this.preload||track.id===this.active.track?.id)return;
  if(this.next?.track.id===track.id){this.next.engine.setSoundSettings(sound);this.next.engine.setTrackGainDb(gain);this.next.sound=sound;this.next.gain=gain;return;}
  this.clearNext();const deck=this.createDeck();const next=Object.assign(deck,{track,sound,gain});
  next.engine.setSoundSettings(sound);next.engine.setTrackGainDb(gain);next.engine.setVolume(this.volume,this.muted);next.engine.setFadeImmediate(0);
  next.engine.loadTrack(track,blob,0);this.next=next;
 }
 clearNext(){this.epoch++;this.pending=false;const n=this.next;this.next=null;n?.engine.destroy();}
 private finishOutgoing(){if(this.fadeTimer!==null)clearTimeout(this.fadeTimer);this.fadeTimer=null;const o=this.outgoing;this.outgoing=null;o?.engine.destroy();this.active.engine.setFadeImmediate(1);}
 private check(t:number,d:number){if(!this.next||!this.preload||!this.seconds||this.pending||this.outgoing)return;
  const remain=d-t;if(remain<=this.seconds+.15&&remain>.25&&this.active.engine.canFade()&&this.next.engine.isReady()){
   const f=fadeDuration(this.seconds,remain,this.next.track.durationSec);if(f>=.25)void this.transition(f);
  }
 }
 private async transition(seconds:number){
  const n=this.next;if(!n||this.pending)return;this.pending=true;const ticket=this.epoch,old=this.active;
  n.engine.setFadeImmediate(seconds>0?0:1);
  const started=await n.engine.play();
  if(ticket!==this.epoch||this.next!==n||this.active!==old||!this.playing)return;
  this.pending=false;
  if(!started){this.clearNext();if(old.engine.isEnded()){this.playing=false;this.callbacks.onEnded();}return;}
  this.next=null;
  const fade=seconds>0&&old.engine.canFade()&&n.engine.canFade()?fadeDuration(seconds,old.engine.remaining(),n.track.durationSec):0;
  this.active=n;this.sound=n.sound;this.gain=n.gain;
  if(fade>.1){this.outgoing=old;old.engine.fadeTo(0,fade);n.engine.fadeTo(1,fade);this.fadeTimer=setTimeout(()=>this.finishOutgoing(),fade*1000+100);}
  else{old.engine.destroy();n.engine.setFadeImmediate(1);}
  this.callbacks.onTransition(n.track,n.engine.getCurrentTime());
 }
 loadTrack(track:Track,blob?:Blob|null,start=0){this.clearNext();this.finishOutgoing();this.playing=false;this.active.track=track;this.active.engine.loadTrack(track,blob,start);}
 async play(){this.playing=true;const ok=await this.active.engine.play();if(!ok)this.playing=false;return ok;}
 pause(){this.playing=false;this.clearNext();this.finishOutgoing();this.active.engine.pause();}
 seek(t:number){this.clearNext();this.finishOutgoing();this.active.engine.seek(t);}
 setPlaybackEnd(id:string,end:number|null){if(this.active.track?.id===id)this.active.engine.setPlaybackEnd(end);}
 getCurrentTime(){return this.active.engine.getCurrentTime();}
 readSpectrum(bins:Uint8Array<ArrayBuffer>,transient=false,rhythm?:Float32Array){return this.active.engine.readSpectrum(bins,transient,rhythm);}
 setSoundSettings(s?:SoundSettings){this.sound=s??DEFAULT_SOUND;this.active.engine.setSoundSettings(s);}
 setTrackGainDb(db:number){this.gain=db;this.active.engine.setTrackGainDb(db);}
 setVolume(v:number,m:boolean){this.volume=v;this.muted=m;this.active.engine.setVolume(v,m);this.next?.engine.setVolume(v,m);this.outgoing?.engine.setVolume(v,m);}
 destroy(){this.playing=false;this.clearNext();this.finishOutgoing();this.active.engine.destroy();}
}
