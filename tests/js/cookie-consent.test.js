// Run with: node --test tests/js/cookie-consent.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../wifidb/wifidb/lib/js/cookie-consent.js'), 'utf8');

// A page with just enough of a browser: what was shown, and the consent updates sent to Google.
function load(settings, cookie = '') {
    const page = { banners: 0, updates: [] };
    const element = () => ({ style: {}, addEventListener() {}, remove() {} });
    const document = {
        cookie, readyState: 'complete', createElement: element,
        getElementById: (id) => (id === 'vi-cookie-banner' ? null : element()),
        body: { appendChild() { page.banners++; } },
    };
    const window = { WIFIDB_CONSENT: settings, gtag: (...a) => { if (a[0] === 'consent') { page.updates.push(a[2].ad_storage); } } };
    vm.runInNewContext(source, { window, document, location: { protocol: 'https:' } });
    page.window = window;
    // Google's script arrives: it runs what was queued
    page.google = (gdprApplies) => {
        page.revoked = 0;
        window.__tcfapi = (command, version, callback) => callback({ gdprApplies }, true);
        const fc = window.googlefc;
        const run = (entry) => entry.CONSENT_API_READY();
        fc.callbackQueue.forEach(run);
        fc.callbackQueue = { push: run };
        fc.showRevocationMessage = () => { page.revoked++; };
    };
    return page;
}

const denied = 'vi_cookie_consent=' + encodeURIComponent(JSON.stringify({ ad_storage: 'denied' }));
const granted = 'vi_cookie_consent=' + encodeURIComponent(JSON.stringify({ ad_storage: 'granted' }));

test('the banner asks when Google\'s message isn\'t used', () => {
    const page = load({ ask: true });
    assert.strictEqual(page.banners, 1);
    assert.deepStrictEqual(page.updates, []);
});

test('a visitor who isn\'t asked gets everything', () => {
    const page = load({ ask: false });
    assert.strictEqual(page.banners, 0);
    assert.deepStrictEqual(page.updates, ['granted']);
});

test('with Google\'s message there\'s no banner, and an old choice of the banner\'s doesn\'t count', () => {
    const page = load({ ask: true, google: true }, granted);
    page.google(true);
    assert.strictEqual(page.banners, 0);
    assert.deepStrictEqual(page.updates, []);
});

test('Cookie choices opens Google\'s message, or the policy page when it was blocked', () => {
    const page = load({ ask: true, google: true });
    assert.strictEqual(page.window.WifiDBCookieChoices(), true);
    page.google(true);
    assert.strictEqual(page.window.WifiDBCookieChoices(), false);
    assert.strictEqual(page.revoked, 1);
    assert.strictEqual(page.banners, 0);
});

test('a visitor Google says isn\'t under the European rules is treated like everyone else', () => {
    const page = load({ ask: true, google: true });
    page.google(false);
    assert.deepStrictEqual(page.updates, ['granted']);
    assert.strictEqual(page.window.WifiDBCookieChoices(), false);
    assert.strictEqual(page.banners, 1, 'the footer opens the banner for them');

    const refused = load({ ask: true, google: true }, denied);
    refused.google(false);
    assert.deepStrictEqual(refused.updates, ['denied'], 'their earlier choice is kept');
});
