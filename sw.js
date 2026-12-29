// Recebe os avisos de jogo. Não guarda páginas: o site sempre busca os dados novos.
self.addEventListener("push", (e) => {
  const d = e.data?.json() || {};
  e.waitUntil(self.registration.showNotification(d.titulo || "Arquiba", { body: d.corpo || "", icon: "/img/icon-192.png", tag: d.url, data: d.url || "/" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data));
});
