/* Single shared rAF clock for every sprite animation (vd18 smoothness).
   Before: each character ran its own rAF + React setTick at 12fps, so a
   hall full of characters meant dozens of React re-renders per second and
   uneven frame delivery. Now one rAF drives all subscribers, which update
   their DOM node directly (transform only, no React render). The clock
   stops entirely when nothing is subscribed or the tab is hidden. */
type Subscriber = (now: number) => void;
const subs = new Set<Subscriber>();
let raf = 0;
function loop(now: number) {
  raf = subs.size ? requestAnimationFrame(loop) : 0;
  if (document.hidden) return;
  for (const cb of [...subs]) cb(now);
}
export function subscribeMotionClock(cb: Subscriber): () => void {
  subs.add(cb);
  if (!raf) raf = requestAnimationFrame(loop);
  return () => { subs.delete(cb); };
}
export function motionClockSubscribers(): number { return subs.size; }
