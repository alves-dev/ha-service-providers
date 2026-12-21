const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);

class ServiceProvidersCard extends HTMLElement {
  setConfig(config) {
    this.config = config || {};
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._data ||= { categories: [], providers: [] };
    this._selectedCategory ||= "";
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

  whatsappNumber(phone) {
    const text = String(phone || "").trim();
    if (!/^[+\d\s().-]+$/.test(text) || (text.match(/\+/g) || []).length > 1 || (text.includes("+") && !text.startsWith("+"))) return null;
    const digits = text.replaceAll(/\D/g, "");
    if (text.startsWith("+")) return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
    if (/^55\d{10,11}$/.test(digits)) return digits;
    if (/^[1-9]\d{9,10}$/.test(digits)) return `55${digits}`;
    return null;
  }

  render() {
    if (!this.shadowRoot) return;
    const categories = this._data.categories || [];
    const providers = (this._data.providers || []).filter((provider) =>
      !this._selectedCategory || provider.category_ids.includes(this._selectedCategory),
    );
    const options = categories.map((category) => `<option value="${escapeHtml(category.id)}" ${category.id === this._selectedCategory ? "selected" : ""}>${escapeHtml(category.name)}</option>`).join("");
    const emptyMessage = this._error || (this._data.providers?.length ? "Nenhum prestador nesta categoria" : "Nenhum prestador registrado");
    const cards = providers.length ? providers.map((provider) => this.providerTemplate(provider)).join("") : `<div class="empty"><ha-icon icon="mdi:account-search-outline"></ha-icon><p>${escapeHtml(emptyMessage)}</p></div>`;
    this.shadowRoot.innerHTML = `
      <ha-card>
        <div class="content">
          <header class="header"><div><span class="eyebrow">CONTATOS</span><h2>${escapeHtml(this.config.title || "Prestadores de serviço")}</h2></div><ha-icon class="header-icon" icon="mdi:account-hard-hat-outline"></ha-icon></header>
          <div class="filter"><label for="category">Categoria</label><select id="category"><option value="">Todas as categorias</option>${options}</select></div>
          ${!categories.length ? '<p class="hint">Não existem categorias cadastradas.</p>' : ""}
          <div class="providers">${cards}</div>
        </div>
      </ha-card>
      <style>
        :host { display:block; color:var(--primary-text-color); } * { box-sizing:border-box; }
        .content { padding:20px; } .header { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:20px; } h2,h3,p { margin:0; } h2 { margin-top:5px; font-size:1.25rem; line-height:1.2; letter-spacing:-.02em; } h3 { font-size:1.05rem; line-height:1.3; overflow-wrap:anywhere; }
        .eyebrow, .label { color:var(--secondary-text-color); font-size:.7rem; font-weight:700; letter-spacing:.08em; text-transform:uppercase; } .eyebrow { color:var(--primary-color); } .header-icon { color:var(--primary-color); background:var(--secondary-background-color); border-radius:12px; padding:10px; box-sizing:content-box; }
        .filter { display:grid; gap:7px; margin-bottom:16px; } label { color:var(--secondary-text-color); font-size:.8rem; font-weight:600; } select { width:100%; min-height:42px; padding:9px 12px; font:inherit; color:var(--primary-text-color); background:var(--card-background-color); border:1px solid var(--divider-color); border-radius:9px; } select:focus-visible,a:focus-visible { outline:2px solid var(--primary-color); outline-offset:3px; }
        .providers { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr)); gap:12px; } .provider { min-width:0; padding:16px; background:var(--card-background-color); border:1px solid var(--divider-color); border-radius:12px; } .provider-top { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; } .provider-info { min-width:0; } .categories { display:flex; flex-wrap:wrap; gap:5px; margin-top:8px; } .tag { display:inline-flex; align-items:center; gap:5px; padding:4px 8px; border-radius:99px; background:var(--secondary-background-color); color:var(--secondary-text-color); font-size:.72rem; overflow-wrap:anywhere; } .tag ha-icon { --mdc-icon-size:15px; color:var(--primary-color); flex:none; }
        .average { display:flex; align-items:center; gap:5px; flex:none; padding:7px 9px; border-radius:9px; background:var(--secondary-background-color); color:var(--primary-color); font-weight:700; font-size:.95rem; } .average ha-icon { --mdc-icon-size:18px; } .average small { color:var(--secondary-text-color); font-size:.72rem; font-weight:500; }
        .provider-description { margin-top:12px; line-height:1.45; overflow-wrap:anywhere; white-space:pre-wrap; } .contact { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:18px; } .contact-info { display:grid; gap:5px; min-width:0; } .phone { overflow-wrap:anywhere; font-weight:500; } .whatsapp { display:inline-flex; align-items:center; gap:6px; color:var(--primary-color); border:1px solid var(--divider-color); border-radius:8px; padding:8px 10px; text-decoration:none; font-size:.8rem; font-weight:600; } .whatsapp ha-icon { --mdc-icon-size:18px; }
        .rating { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; margin-top:16px; } .rating-item { display:grid; gap:4px; padding:9px; border-radius:8px; background:var(--secondary-background-color); font-size:.8rem; } .rating-item strong { color:var(--primary-text-color); } .rating-item span { color:var(--secondary-text-color); font-size:.72rem; }
        .service { display:grid; gap:6px; border-top:1px solid var(--divider-color); margin-top:16px; padding-top:15px; line-height:1.4; font-size:.87rem; overflow-wrap:anywhere; } .service-description { line-height:1.45; } .service-details, .muted, .hint { color:var(--secondary-text-color); } .hint { margin:0 0 12px; font-size:.85rem; } .empty { grid-column:1/-1; display:grid; justify-items:center; gap:10px; text-align:center; padding:30px 12px; color:var(--secondary-text-color); border:1px dashed var(--divider-color); border-radius:10px; } .empty ha-icon { color:var(--primary-color); --mdc-icon-size:30px; }
        @media (max-width:380px) { .content { padding:16px; } .rating-item { padding:7px; } }
      </style>`;
    this.shadowRoot.querySelector("#category")?.addEventListener("change", (event) => {
      this._selectedCategory = event.target.value;
      this.render();
    });
  }

  providerTemplate(provider) {
    const rating = provider.rating;
    const average = rating ? ((rating.price + rating.timeliness + rating.quality) / 3).toFixed(1).replace(".", ",") : null;
    const badge = rating ? `<div class="average" aria-label="Média ${average} de 5"><ha-icon icon="mdi:star"></ha-icon><small>Média</small>${average}<small>/ 5</small></div>` : "";
    const tags = (provider.categories || []).map((category) => `<span class="tag"><ha-icon icon="${escapeHtml(category.icon || "mdi:tag-outline")}"></ha-icon>${escapeHtml(category.name)}</span>`).join("");
    const number = this.whatsappNumber(provider.phone);
    const whatsapp = number ? `<a class="whatsapp" href="https://wa.me/${number}" target="_blank" rel="noopener noreferrer" aria-label="Abrir WhatsApp para ${escapeHtml(provider.name)}"><ha-icon icon="mdi:whatsapp"></ha-icon>WhatsApp</a>` : "";
    const description = provider.description ? `<div class="provider-description"><span class="label">Descrição</span><div>${escapeHtml(provider.description)}</div></div>` : "";
    const ratingDetails = rating ? `<div class="rating"><div class="rating-item"><span>Preço</span><strong>${rating.price} / 5</strong></div><div class="rating-item"><span>Prazo</span><strong>${rating.timeliness} / 5</strong></div><div class="rating-item"><span>Qualidade</span><strong>${rating.quality} / 5</strong></div></div>` : '<p class="muted" style="margin-top:16px">Sem avaliação</p>';
    const services = provider.services || [];
    const dated = services.filter((item) => item.service_date);
    const service = [...(dated.length ? dated : services)].sort((a, b) => (b.service_date || "").localeCompare(a.service_date || "") || (b.created_at || "").localeCompare(a.created_at || ""))[0];
    const details = service ? [service.service_date ? this.formatDate(service.service_date) : "", service.amount !== null && service.amount !== undefined ? this.formatMoney(service.amount) : ""].filter(Boolean).join(" · ") : "";
    const serviceDescription = `<span class="label">Descrição</span><span class="service-description">${escapeHtml(service?.description || "Sem descrição")}</span>`;
    const serviceContent = service ? `${serviceDescription}<span class="service-details">${escapeHtml(details)}</span>` : '<span class="muted">Nenhum serviço registrado</span>';
    return `<article class="provider"><div class="provider-top"><div class="provider-info"><h3>${escapeHtml(provider.name)}</h3><div class="categories">${tags}</div>${description}</div>${badge}</div><div class="contact"><div class="contact-info"><span class="label">Telefone</span><span class="phone">${escapeHtml(provider.phone)}</span></div>${whatsapp}</div>${ratingDetails}<div class="service"><span class="label">Último serviço</span>${serviceContent}</div></article>`;
  }
}

customElements.define("service-providers-card", ServiceProvidersCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "service-providers-card", name: "Service Providers", description: "Consulta de prestadores de serviço", preview: true });
