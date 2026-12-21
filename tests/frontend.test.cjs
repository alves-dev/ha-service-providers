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

test('provider description is displayed and escaped in the card and admin panel', () => {
  const described = { ...provider, description: 'Especialista em <elétrica> residencial' };
  const card = loadComponent('service-providers-card', 'service-providers-card.js');
  const panel = loadComponent('service-providers-admin', 'service-providers-admin.js');
  assert.match(card.providerTemplate(described), /Descrição[\s\S]*Especialista em &lt;elétrica&gt; residencial/);
  assert.match(panel.providerTemplate(described), /Descrição[\s\S]*Especialista em &lt;elétrica&gt; residencial/);
});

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

test('admin panel filters providers by name and category', () => {
  const panel = loadComponent('service-providers-admin', 'service-providers-admin.js');
  panel.data = {
    categories: [{ id: 'electric', name: 'Elétrica' }, { id: 'paint', name: 'Pintura' }],
    providers: [
      { id: '1', name: 'Maria', category_ids: ['electric'] },
      { id: '2', name: 'João', category_ids: ['paint'] },
      { id: '3', name: 'Marcos', category_ids: ['paint'] },
    ],
  };
  assert.equal([...panel.filteredProviders].map((item) => item.name).join('|'), ['João', 'Marcos', 'Maria'].sort((a, b) => a.localeCompare(b, 'pt-BR')).join('|'));
  panel._providerSearch = 'mar';
  assert.equal([...panel.filteredProviders].map((item) => item.name).join('|'), ['Maria', 'Marcos'].sort((a, b) => a.localeCompare(b, 'pt-BR')).join('|'));
  panel._providerCategory = 'paint';
  assert.equal([...panel.filteredProviders].map((item) => item.name).join('|'), 'Marcos');
});

test('admin panel and card show the service description without opening edit', () => {
  const service = { id: 'service-1', provider_id: '1', description: 'Troca de torneira', comment: 'Verificar vedação', service_date: '2026-02-21', amount: 300 };
  const panel = loadComponent('service-providers-admin', 'service-providers-admin.js');
  const card = loadComponent('service-providers-card', 'service-providers-card.js');
  const withService = { ...provider, services: [service] };

  assert.match(panel.providerTemplate(withService), /Descrição[\s\S]*Troca de torneira/);
  assert.match(panel.providerTemplate(withService), /Comentário[\s\S]*Verificar vedação/);
  assert.match(card.providerTemplate(withService), /Descrição[\s\S]*Troca de torneira/);
  assert.doesNotMatch(card.providerTemplate(withService), /Comentário|Verificar vedação/);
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

test('category dialog submits icon changes and supports cancel/preview', () => {
  const panel = loadComponent('service-providers-admin', 'service-providers-admin.js');
  let submitted;
  let closed = 0;
  const nameInput = { value: 'Nova' };
  const iconInput = { value: 'mdi:flash', addEventListener: (event, callback) => { iconInput.preview = callback; } };
  const form = { elements: { namedItem: (name) => name === 'name' ? nameInput : iconInput }, addEventListener: (event, callback) => { form.submit = callback; } };
  const preview = { setAttribute: (name, value) => { preview.value = value; } };
  panel.dialog = () => ({ querySelector: (selector) => selector === 'form' ? form : selector === '[name="icon"]' ? iconInput : preview, close: () => { closed++; } });
  panel.command = (message) => { submitted = message; };
  panel.categoryDialog({ id: 'cat-1', name: 'Antiga', icon: 'mdi:tag-outline' });
  iconInput.value = 'mdi:brush';
  iconInput.preview();
  form.submit({ preventDefault() {}, submitter: { value: 'save' }, target: form });
  assert.equal(preview.value, 'mdi:brush');
  assert.equal(submitted.type, 'service_providers/category/update');
  assert.equal(submitted.icon, 'mdi:brush');
  assert.equal(submitted.category_id, 'cat-1');
  assert.equal(closed, 1);

  submitted = null;
  panel.categoryDialog();
  form.submit({ preventDefault() {}, submitter: { value: 'cancel' }, target: form });
  assert.equal(submitted, null);
  assert.equal(closed, 2);
});
