import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fetchPackAsset, packLocations} from '../src/johto-pack.mjs';

test('only a byte-identical copy of edge-modified HTML can be cached for offline play', async () => {
  const root = new URL('https://example.test/games/kanto151/');
  const html = '<!doctype html><title>Johto</title>';
  const path = 'johto/index.html';
  const sha256 = createHash('sha256').update(html).digest('hex');
  const file = {path, bytes:Buffer.byteLength(html), sha256};
  const locations = packLocations(root);
  const cache = new Map();
  const content = {put:(key, result) => cache.set(key, result)};
  const urls = [];
  let mirror = 'corrupt';
  const request = async (url, options) => {
    urls.push(url.href);
    assert.equal(options.headers['X-Johto-Pack-Source'], 'origin');
    if (url.href === new URL(path, root).href) return new Response(html + '<script async></script>');
    assert.equal(url.href, new URL(path + '.bin', root).href);
    return new Response(mirror, {headers:{'Content-Type':'application/octet-stream'}});
  };
  await assert.rejects(fetchPackAsset(file, {root, locations, content, request}), {code:'JOHTO_PACK_SOURCE_CHANGED'});
  assert.equal(cache.size, 0);
  mirror = html;
  const verified = await fetchPackAsset(file, {root, locations, content, request});
  assert.equal(urls.length, 4);
  assert.match(verified.headers.get('Content-Type'), /^text\/html/);
  assert.equal(await verified.text(), html);
  assert.equal(await cache.get(locations.blob(sha256)).text(), html);

  const canonicalOnly = async url => {
    assert.equal(url.href, new URL(path, root).href);
    return new Response(html);
  };
  await fetchPackAsset(file, {root, locations, content, request:canonicalOnly});
});
