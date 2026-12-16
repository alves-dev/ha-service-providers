const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);

class ServiceProvidersCard extends HTMLElement {
  setConfig(config) {
    this.config = config || {};
    this.attachShadow({ mode: "open" });
    this._unsubscribe = null;
    this._data = { categories: [], providers: [] };
    this._selectedCategory = "";
    this.render();
  }

  set hass(value) {
    this._hass = value;
    if (!this._loaded) {
      this._loaded = true;
      this.load();
    }
  }

  disconnectedCallback() {
    if (this._unsubscribe) this._unsubscribe();
    this._unsubscribe = null;
    this._loaded = false;
  }

  async load() {
    try {
      this._data = await this._hass.callWS({ type: "service_providers/list" });
      if (!this._unsubscribe) {
        this._unsubscribe = await this._hass.connection.subscribeEvents(
          () => this.load(), "service_providers_updated",
        );
      }
      this._error = "";
      this.render();
    } catch (error) {
      this._error = error.message || "Não foi possível carregar os prestadores";
      this.render();
    }
  }

  formatMoney(value) {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
  }

  formatDate(value) {
    if (!value) return "";
    return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
  }

  render() {
    if (!this.shadowRoot) return;
    const categories = this._data.categories || [];
    const providers = (this._data.providers || []).filter((provider) =>
      !this._selectedCategory || provider.category_ids.includes(this._selectedCategory),
    );
    const cards = providers.length
      ? providers.map((provider) => this.providerTemplate(provider)).join("")
      : `<p class="empty">${escapeHtml(this._error || (this._data.providers?.length ? "Nenhum prestador nesta categoria" : "Nenhum prestador registrado"))}</p>`;

    this.shadowRoot.innerHTML = `
      <ha-card header="${escapeHtml(this.config.title || "Prestadores de serviço")}">
        <div class="content">
          <label>Categoria
            <select id="category">
              <option value="">Todas</option>
              ${categories.map((category) => `<option value="${category.id}" ${category.id === this._selectedCategory ? "selected" : ""}>${escapeHtml(category.name)}</option>`).join("")}
            </select>
          </label>
          ${!categories.length ? '<p class="hint">Não existem categorias cadastradas.</p>' : ""}
          <div class="providers">${cards}</div>
        </div>
      </ha-card>
      <style>
        .content { padding: 16px; }
        label { display: block; font-weight: 500; margin-bottom: 16px; }
        select { display: block; width: 100%; margin-top: 6px; padding: 8px; color: var(--primary-text-color); background: var(--card-background-color); border: 1px solid var(--divider-color); border-radius: 4px; }
        .providers { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
        .provider { border: 1px solid var(--divider-color); border-radius: 8px; padding: 12px; }
        h3 { margin: 0 0 4px; font-size: 1.1rem; }
        .categories { color: var(--secondary-text-color); font-size: .9rem; }
        .phone, .service { margin-top: 10px; }
        .rating { margin-top: 10px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; font-size: .85rem; }
        .average { font-weight: 600; margin-top: 8px; }
        .muted, .empty, .hint { color: var(--secondary-text-color); }
        .empty, .hint { margin-bottom: 0; }
      </style>`;
    this.shadowRoot.querySelector("#category")?.addEventListener("change", (event) => {
      this._selectedCategory = event.target.value;
      this.render();
    });
  }

  providerTemplate(provider) {
    const rating = provider.rating;
    const average = rating ? ((rating.price + rating.timeliness + rating.quality) / 3).toFixed(1).replace(".", ",") : null;
    const services = provider.services || [];
    const dated = services.filter((item) => item.service_date);
    const service = [...(dated.length ? dated : services)].sort((a, b) => (b.service_date || "").localeCompare(a.service_date || "") || (b.created_at || "").localeCompare(a.created_at || ""))[0];
    return `<article class="provider">
      <h3>${escapeHtml(provider.name)}</h3>
      <div class="categories">${(provider.categories || []).map((category) => category.name).join(" · ")}</div>
      <div class="phone"><strong>Telefone</strong><br>${escapeHtml(provider.phone)}</div>
      ${rating ? `<div class="rating"><span>Preço ${rating.price}/5</span><span>Prazo ${rating.timeliness}/5</span><span>Qualidade ${rating.quality}/5</span></div><div class="average">Média ${average} ★</div>` : '<div class="muted">Sem avaliação</div>'}
      <div class="service"><strong>Último serviço</strong><br>${service ? `${service.description ? `<span>${escapeHtml(service.description)}</span><br>` : ""}${service.service_date ? `<span>${this.formatDate(service.service_date)}</span>` : ""}${service.amount !== null && service.amount !== undefined ? ` · ${this.formatMoney(service.amount)}` : ""}` : '<span class="muted">Nenhum serviço registrado</span>'}</div>
    </article>`;
  }
}

customElements.define("service-providers-card", ServiceProvidersCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "service-providers-card", name: "Service Providers", description: "Consulta de prestadores de serviço", preview: true });
