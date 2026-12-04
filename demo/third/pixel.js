/*
 * An ad pixel with "advanced matching": when an email field changes, it normalises the address,
 * hashes it with SHA-256 and sends the hash home. Ad networks match that hash to a person.
 */
(function () {
  var base = 'http://pixel.localhost:' + location.port;
  new Image().src = base + '/p.gif?ev=PageView&dl=' + encodeURIComponent(location.href);

  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !/mail/i.test((t.type || '') + (t.name || '') + (t.autocomplete || ''))) return;
    var em = String(t.value || '').trim().toLowerCase();
    if (em.indexOf('@') < 1) return;
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(em)).then(function (d) {
      navigator.sendBeacon(base + '/collect', JSON.stringify({ ev: 'AddPaymentInfo', ud: { em: hex(d) } }));
      // The same hash again, this time as a "sync" script tag whose address carries it.
      var s = document.createElement('script');
      s.src = base + '/sync.js?em=' + hex(d);
      document.head.appendChild(s);
    });
  }, true);
})();
