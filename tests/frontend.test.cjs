const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadComponent(name, filename) {
  let component;
  const context = {
    HTMLElement: class {
      attachShadow() {
        this.shadowRoot = { innerHTML: '', querySelector: () => ({ addEventListener: () => {} }) };
      }
    },
    customElements: { define: (elementName, klass) => { if (elementName === name) component = klass; } },
    window: {},
    Intl,
  };
  const sourcePath = path.join(__dirname, '..', 'custom_components', 'service_providers', 'frontend', filename);
  vm.runInNewContext(fs.readFileSync(sourcePath, 'utf8'), context, { filename: sourcePath });
  return new component();
}

const provider = {
  id: '1', name: 'Maria & João', phone: '(34) 99148-3383', category_ids: ['1'],
  categories: [{ name: '<Elétrica>' }], rating: { price: 4, timeliness: 5, quality: 4 }, services: [],
};

test('card displays average, escapes data and links a Brazilian number', () => {
  const card = loadComponent('service-providers-card', 'service-providers-card.js');
  const html = card.providerTemplate(provider);
  assert.match(html, /Média 4,3 de 5/);
  assert.match(html, /https:\/\/wa\.me\/5534991483383/);
  assert.match(html, /Maria &amp; João/);
  assert.match(html, /&lt;Elétrica&gt;/);
  assert.match(html, /rel="noopener noreferrer"/);
});

test('WhatsApp accepts explicit international numbers and rejects ambiguous or invalid values', () => {
  const card = loadComponent('service-providers-card', 'service-providers-card.js');
  assert.equal(card.whatsappNumber('+1 (212) 555-0123'), '12125550123');
  assert.equal(card.whatsappNumber('5534991483383'), '5534991483383');
  for (const value of ['99148-3383', '123', '+55 34 99148-3383 ramal 2', '123+4567890']) {
    assert.equal(card.whatsappNumber(value), null);
  }
  const html = card.providerTemplate({ ...provider, phone: '123', rating: null });
  assert.match(html, /Sem avaliação/);
  assert.doesNotMatch(html, /https:\/\/wa\.me\//);
});

test('admin panel presents the average only when rated', () => {
  const panel = loadComponent('service-providers-admin', 'service-providers-admin.js');
  assert.match(panel.providerTemplate(provider), /Média 4,3 de 5/);
  assert.match(panel.providerTemplate({ ...provider, rating: null }), /Sem avaliação/);
});


test('card loads, filters providers, updates and cleans up its subscription', async () => {
  const card = loadComponent('service-providers-card', 'service-providers-card.js');
  card.setConfig({ title: 'Contatos' });
  assert.match(card.shadowRoot.innerHTML, /Nenhum prestador registrado/);
  let updates;
  let subscriptions = 0;
  let cancelled = false;
  card._hass = {
    callWS: async () => ({ categories: [{ id: '1', name: 'Pintura' }], providers: [provider] }),
    connection: { subscribeEvents: async (callback) => { updates = callback; subscriptions++; return () => { cancelled = true; }; } },
  };
  await card.load();
  assert.match(card.shadowRoot.innerHTML, /Média 4,3/);
  card._selectedCategory = 'missing';
  card.render();
  assert.match(card.shadowRoot.innerHTML, /Nenhum prestador nesta categoria/);
  await updates();
  assert.equal(subscriptions, 1);
  card.disconnectedCallback();
  assert.equal(cancelled, true);
});

test('card shows an error and selects dated service before undated records', async () => {
  const card = loadComponent('service-providers-card', 'service-providers-card.js');
  card.setConfig({});
  card._hass = { callWS: async () => { throw new Error('Falha de conexão'); } };
  await card.load();
  assert.match(card.shadowRoot.innerHTML, /Falha de conexão/);
  const html = card.providerTemplate({ ...provider, services: [
    { description: 'Sem data', created_at: '2026-12-17', amount: null },
    { description: 'Com data', service_date: '2026-01-01', created_at: '2026-01-02', amount: 0 },
  ] });
  assert.match(html, /Com data/);
  assert.doesNotMatch(html, /Sem data/);
  assert.match(html, /R\$\s*0,00/);
});


test('category icons appear in card tags and legacy categories use a default', () => {
  const card = loadComponent('service-providers-card', 'service-providers-card.js');
  const html = card.providerTemplate({ ...provider, categories: [
    { name: 'Elétrica', icon: 'mdi:flash' }, { name: 'Antiga' },
  ] });
  assert.match(html, /icon="mdi:flash"/);
  assert.match(html, /icon="mdi:tag-outline"/);
  const escaped = card.providerTemplate({ ...provider, categories: [{ name: 'Teste', icon: 'mdi:bad"onclick' }] });
  assert.match(escaped, /mdi:bad&amp;quot;onclick|mdi:bad&quot;onclick/);
});
