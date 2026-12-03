/* Network-only. No private pages, catalog responses, API results or mutations are cached. */
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET"||req.mode!=="navigate"||new URL(req.url).origin!==self.location.origin)return;
  event.respondWith(fetch(req).catch(()=>new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><main><h1>Connection unavailable / इंटरनेट उपलब्ध नहीं है</h1><p>Reconnect and reload. Orders, stock reservations and payments are not confirmed offline.</p><p lang="hi">इंटरनेट से जुड़ें और पेज फिर खोलें। ऑफलाइन ऑर्डर, स्टॉक या भुगतान की पुष्टि नहीं होती।</p><a href="/en">Try again / फिर प्रयास करें</a></main></html>',
    {status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; base-uri 'none'; frame-ancestors 'none'"}}
  )));
});

