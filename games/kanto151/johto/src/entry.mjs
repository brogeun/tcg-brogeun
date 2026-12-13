const query = new URLSearchParams(location.search);
const voyage = query.get('voyage') === '1';
const preview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && query.get('dev') === '1';

if (voyage || preview) {
  const worker = new URL('../johto-pack-sw.js', document.baseURI);
  try {
    if (voyage && (!/^[a-f0-9]{64}$/.test(query.get('pack') || '') ||
        navigator.serviceWorker?.controller?.scriptURL !== worker.href)) {
      throw Error('선착장에서 성도 파일을 확인해 주세요.');
    }
    await import('./app.mjs');
  } catch (error) {
    document.querySelector('#entry-error').textContent = '성도를 열 수 없어요. ' + error.message;
    if (voyage) document.querySelector('#pack-recovery').hidden = false;
  }
}
