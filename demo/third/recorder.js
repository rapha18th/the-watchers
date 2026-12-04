/*
 * A self-hosted session recorder, set up the way many shops ship one: rrweb with input masking off.
 * It batches everything it sees and posts it home every two seconds. It does not check consent.
 */
(function () {
  var events = [];
  window.rrweb.record({
    emit: function (e) { events.push(e); },
    maskAllInputs: false,
    sampling: { mousemove: 50 }
  });
  setInterval(function () {
    if (!events.length) return;
    var body = JSON.stringify(events.splice(0));
    fetch('http://ghostreplay.localhost:' + location.port + '/ingest', {
      method: 'POST', body: body, keepalive: body.length < 60000, headers: { 'content-type': 'text/plain' }
    }).catch(function () {});
  }, 2000);
})();
