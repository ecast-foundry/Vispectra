import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { isLocalHost, normalizeAddress, shareTarget, qrSvg, qrMatrix } from '../../src/services/qr.js';

// A classic script (as the page loads it): run it and take its global.
const code = readFileSync(new URL('../../assets/vendor/qrcode.js', import.meta.url), 'utf8');
const lib = vm.runInNewContext(`${code}\n;qrcode`, {});

test('addresses a phone cannot open', () => {
  for (const h of ['localhost', '127.0.0.1', '127.1.2.3', '::1', '[::1]', '0.0.0.0', 'app.localhost']) assert.ok(isLocalHost(h), h);
  for (const h of ['192.168.1.20', 'vispectra.example.org', '10.0.0.5']) assert.ok(!isLocalHost(h), h);
});

test('what the user types becomes an address', () => {
  assert.equal(normalizeAddress('192.168.0.42:8801'), 'http://192.168.0.42:8801/');
  assert.equal(normalizeAddress(' http://192.168.1.2:8800/index.html '), 'http://192.168.1.2:8800/');
  assert.equal(normalizeAddress('127.0.0.1:8800'), '', 'not reachable from a phone');
  assert.equal(normalizeAddress('not an address at all'), '');
  assert.equal(normalizeAddress(''), '');
});

test('the QR points to this page when a phone can reach it, else the public address, else the saved one', () => {
  const lan = { protocol: 'http:', hostname: '192.168.1.20', origin: 'http://192.168.1.20:8801', pathname: '/index.html' };
  const local = { protocol: 'http:', hostname: '127.0.0.1', origin: 'http://127.0.0.1:8800', pathname: '/' };
  const site = { protocol: 'https:', hostname: 'x.github.io', origin: 'https://x.github.io', pathname: '/V/index.html' };
  const pub = { publicUrl: 'https://x.github.io/V/' };
  // On the network: that page (changes tried on a phone), not the public site.
  assert.deepEqual(shareTarget(lan, pub), { url: 'http://192.168.1.20:8801/', kind: 'page' });
  // On the public site: itself, as the public address.
  assert.deepEqual(shareTarget(site, pub), { url: 'https://x.github.io/V/', kind: 'public' });
  // Only this computer can open localhost: the public address.
  assert.deepEqual(shareTarget(local, { ...pub, saved: '192.168.1.20:8801' }), { url: 'https://x.github.io/V/', kind: 'public' });
  assert.deepEqual(shareTarget(lan, { publicUrl: '' }), { url: 'http://192.168.1.20:8801/', kind: 'page' });
  assert.deepEqual(shareTarget(local, { publicUrl: '' }), { url: '', kind: 'missing' });
  assert.deepEqual(shareTarget(local, { publicUrl: '', saved: '192.168.1.20:8801' }), { url: 'http://192.168.1.20:8801/', kind: 'lan' });
  assert.deepEqual(shareTarget({ protocol: 'tauri:', hostname: 'localhost' }, { publicUrl: '' }).kind, 'missing');
});

test('the QR is drawn (square, with its finder patterns)', () => {
  const m = qrMatrix(lib, 'http://192.168.0.42:8801/');
  assert.equal(m.length, m[0].length);
  assert.ok(m.length >= 21);
  // Top-left finder: dark 7×7 ring.
  assert.ok(m[0].slice(0, 7).every(Boolean) && m[6].slice(0, 7).every(Boolean));
  const svg = qrSvg(lib, 'http://192.168.0.42:8801/');
  assert.match(svg, /^<svg[^>]+viewBox="0 0 \d+ \d+"/);
});
