/* Explicit list-only SNKRDUNK thumbnails; detail artwork keeps its original URL. */
(() => {
  'use strict';
  const selector = [
    '#homeTopPokemon .card-img-thumb img', '#homeTopOnepiece .card-img-thumb img',
    '[data-home-top-list] img', '.set-tile-img img', '.price-card-img img', '.gs-row > img.gs-thumb',
    '.set-card-grid .set-card-img img', '.tci-grid .tci-art img', '.tci-set .tci-cover img',
    'img[data-card-thumbnail]',
  ].join(',');
  const excluded = [
    '#slideCardImg', '#slidePanel', '#priceDetailPanel', '#priceDetail',
    '.ci-card-detail', '.tci-detail', '.tci-art-large', '.enc-detail', '.enc-art',
    '.px-detail', '.px-art', '#cr-evidence-dialog', '[data-full-image]',
    '[data-original-only]', '[data-thumbnail-disabled]',
  ].join(',');
  const states = new WeakMap(), originals = new Map(), MAX_ORIGINALS = 512;
  const recoveries = new WeakMap();
  const recoverySelector = [
    selector, 'img.ci-panel-thumb', 'img.tci-box-thumbnail', '.enc-set-image img',
    '.enc-art img', '.ci-card-detail img', '.px-art img', '#slideCardImg img',
  ].join(',');

  function smaller(value) {
    if (typeof value !== 'string') return '';
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.hostname !== 'cdn.snkrdunk.com' ||
          url.username || url.password || (url.port && url.port !== '443') ||
          !/^\/upload_bg_removed\/[a-z0-9._-]+\.(?:webp|png|jpe?g)$/i.test(url.pathname) ||
          url.searchParams.getAll('size').length !== 1 || url.searchParams.get('size') !== 'l') return '';
      // The provider's literal size=l is 856px; size=m is 398px. Preserve every
      // other query byte and fragment, including potentially signed parameters.
      if (!/[?&]size=l(?=&|#|$)/.test(value)) return '';
      return value.replace(/([?&])size=l(?=&|#|$)/, '$1size=m');
    } catch { return ''; }
  }

  function remember(thumbnail, original) {
    const variants = new Set([thumbnail, new URL(thumbnail).href]);
    for (const variant of variants) {
      originals.delete(variant); originals.set(variant, original);
    }
    while (originals.size > MAX_ORIGINALS) originals.delete(originals.keys().next().value);
  }

  const source = image => image?.getAttribute?.('src') || image?.src || '';
  function original(value) {
    if (typeof value === 'string') return originals.get(value) || value;
    const recovery = recoveries.get(value);
    if (recovery && source(value) === recovery.retry) return recovery.original;
    const displayed = window.CardArtwork?.proxyOriginal?.(value);
    if (displayed) return displayed;
    const current = source(value), saved = value?.getAttribute?.('data-original-src');
    const state = states.get(value);
    if (state && (current === state.thumbnail || current === state.original)) return state.original;
    // The element carries its original even after the bounded reverse URL map
    // evicts an older entry. Do not mistake an unrelated fallback for that image.
    if (saved && (current === saved || smaller(saved) === current)) return saved;
    return current;
  }

  function retrySource(failed, image) {
    const url = new URL(failed, location.href);
    if (url.origin === location.origin) {
      if (/^\/images\/(?:box2?|sets|onepiece(?:-official|-products)?|japanese-products|pokemon(?:-vintage|-contained|-cn|-en-sheets)?)\//.test(url.pathname)
          && !url.searchParams.has('artRetry')) {
        url.searchParams.set('artRetry', '1');
        return url.pathname + url.search;
      }
    }
    if (/^https:\/\/cdn\.snkrdunk\.com\/upload_bg_removed\/[a-z0-9._-]+\.(?:webp|png|jpe?g)(?:\?size=[sml])?$/i.test(failed)
        && !image.hasAttribute('data-artwork-direct')) {
      return '/api/img?u=' + encodeURIComponent(failed);
    }
    return '';
  }

  // Capture before the list's final hide/remove handler. An existing size=m
  // thumbnail gets its original first. Never retry a different card or edition.
  function recoverImage(event) {
    const image = event.target;
    if (image?.tagName !== 'IMG' || !image.isConnected || !image.matches(recoverySelector) ||
        image.hasAttribute('srcset')) return;
    const failed = source(image);
    const prior = recoveries.get(image);
    if (!failed || prior?.retry === failed) {
      recoveries.delete(image);
      return;
    }
    const state = states.get(image);
    if (state && failed === state.thumbnail && !state.retried) return;
    let retry;
    try { retry = retrySource(failed, image); } catch { return; }
    if (!retry || retry === failed) return;
    event.stopImmediatePropagation();
    recoveries.set(image, {original:original(image), retry});
    image.referrerPolicy = 'no-referrer';
    image.setAttribute('src', retry);
  }

  const escapeAttribute = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function attributes(value) {
    const original = typeof value === 'string' ? value : '';
    const thumbnail = smaller(original);
    if (thumbnail) remember(thumbnail, original);
    return 'src="' + escapeAttribute(thumbnail || original) + '"' +
      (thumbnail ? ' data-original-src="' + escapeAttribute(original) + '"' : '');
  }

  function apply(root = globalThis.document) {
    if (!root) return 0;
    const images = [...(root.matches?.(selector) ? [root] : []), ...(root.querySelectorAll?.(selector) || [])];
    let changed = 0;
    for (const image of images) {
      if (image.tagName !== 'IMG' || !image.matches?.(selector) || image.closest?.(excluded) ||
          image.hasAttribute?.('srcset')) continue;
      const current = source(image), prior = states.get(image);
      if (prior && (current === prior.thumbnail || current === prior.original)) continue;
      // Templates may already select size=m before the browser sees an src.
      // Attach the same original/error state without reassigning that src.
      const saved = image.getAttribute('data-original-src');
      const preselected = saved && smaller(saved) === current;
      const fullSource = preselected ? saved : current;
      if (image.parentElement?.classList?.contains('set-card-img') && image.parentElement.closest('.set-card-grid') &&
          fullSource !== image.getAttribute('data-artwork-direct')) {
        const gridURL = window.CardArtwork?.gridURL?.(fullSource);
        if (gridURL && gridURL !== fullSource) {
          image.setAttribute('data-artwork-original', fullSource);
          image.setAttribute('src', gridURL);
          changed++;
          continue;
        }
      }
      const thumbnail = preselected ? current : smaller(current);
      if (!thumbnail) continue;
      const previous = prior && image.onerror === prior.handler ? prior.previous : image.onerror;
      const state = {original: fullSource, thumbnail, retried: false, previous};
      states.set(image, state);
      image.setAttribute('data-original-src', fullSource);
      state.handler = function(event) {
        const active = states.get(image);
        if (active === state && !active.retried && source(image) === active.thumbnail) {
          active.retried = true;
          image.setAttribute('src', active.original);
          return;
        }
        if (typeof state.previous === 'function') return state.previous.call(image, event);
      };
      image.onerror = state.handler;
      remember(thumbnail, fullSource);
      if (current !== thumbnail) {
        image.setAttribute('src', thumbnail);
        changed++;
      }
    }
    return changed;
  }

  globalThis.document?.addEventListener?.('error', recoverImage, true);
  window.CardThumbnails = Object.freeze({apply, original, attributes, selector, smaller});
})();
