import type { Daypart, WeatherKind } from "../lib/wallpaper-engine";
type Props = { title: string; tone: string; motionUrl?: string | null; posterUrl?: string | null; daypart: Daypart; weather: WeatherKind; isDynamic?: boolean; locked?:boolean; onUnlock?:()=>void; onPreview?:()=>void };
export default function MovingPreview({title,tone,motionUrl,posterUrl,daypart,weather,isDynamic,locked,onUnlock,onPreview}:Props) {
  return <div className={`art moving-preview scene-${tone} day-${daypart} weather-${weather}`} onPointerEnter={onPreview} onFocus={onPreview} tabIndex={0}>
    {motionUrl ? <video className="scene-video" autoPlay muted loop playsInline preload="metadata" poster={posterUrl ?? undefined} aria-label={`Moving wallpaper preview: ${title}`}><source src={motionUrl}/></video> : <><span className="motion-glow"/><span className="motion-horizon"/><span className="motion-particles"/><span className="motion-cloud cloud-one"/><span className="motion-cloud cloud-two"/>{weather === "rain" || weather === "storm" ? <span className="motion-rain"/> : null}<span className="motion-sheen"/></>}
    <small>{isDynamic ? "SMART MOTION" : "MOVING WALLPAPER"}</small><span>MAMU / LIVE PREVIEW</span>{locked?<div className="locked-layer"><b>PREMIUM</b><span>Jaribio limeisha</span><button onClick={onUnlock}>Tazama mipango</button></div>:null}
  </div>;
}
