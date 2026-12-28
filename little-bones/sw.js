// Shows reminders and answers taps on them. It never touches the site's own requests.
// A push arrives empty: what to say comes from the plan this device saved for itself.
const PUSH = 'https://posture-push.joeferber.com';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const at = p => new URL(p, self.registration.scope).href;
self.addEventListener('push', e => e.waitUntil((async () => {
  let plan = null; try { plan = await (await (await caches.open('lb')).match(at('plan')))?.json(); } catch { /* say something general */ }
  const n = new Date(), today = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`, q = plan?.days?.[n.getDay()], done = plan?.done === today;
  await self.registration.showNotification(done ? 'Done for today' : q?.w ? `Time for ${q.name}` : 'Time for your posture workout', { body: done ? 'You already finished a workout today.' : q?.w ? `${q.min} min. Your vertebrae are ready when you are.` : 'Your vertebrae are ready when you are.', icon: at('art/wave.png'), image: at('art/wave-big.jpg'), tag: 'posture', renotify: true, data: { w: done ? '' : q?.w || 'desk' }, actions: done ? [] : [{ action: 'go', title: 'Start' }, { action: 'later', title: 'In 10 minutes' }] });
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const { w = '' } = e.notification.data || {}, act = e.action === 'later' ? 'later' : 'go';
  e.waitUntil((async () => {
    const page = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => c.url.startsWith(self.registration.scope)), sub = act === 'later' && await self.registration.pushManager?.getSubscription();
    if (sub) { await fetch(`${PUSH}/later`, { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); return; }
    if (page) { page.postMessage({ remind: act, w }); if (act === 'go') await page.focus(); } else if (act === 'go') await self.clients.openWindow(w ? `./#go-${w}` : './');
  })());
});
