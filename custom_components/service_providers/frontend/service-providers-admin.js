const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);

class ServiceProvidersAdmin extends HTMLElement {
  set hass(value) {
    this._hass = value;
    if (!this._started) {
      this._started = true;
      this.load();
    }
  }

  async load() {
    try {
      this.data = await this._hass.callWS({ type: "service_providers/list" });
      this.error = "";
    } catch (error) {
      this.error = error.message || "Não foi possível carregar os dados";
    }
    this.render();
  }

  async command(message) {
    try {
      await this._hass.callWS(message);
      await this.load();
    } catch (error) {
      this.error = error.message || "Operação não concluída";
      this.render();
    }
  }

  get categories() {
    return this.data?.categories || [];
  }

  get providers() {
    return [...(this.data?.providers || [])].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  get filteredProviders() {
    const search = (this._providerSearch || "").trim().toLocaleLowerCase("pt-BR");
    const category = this._providerCategory || "";
    return this.providers.filter((provider) => {
      const matchesName = !search || provider.name.toLocaleLowerCase("pt-BR").includes(search);
      const matchesCategory = !category || (provider.category_ids || []).includes(category);
      return matchesName && matchesCategory;
    });
  }

  render() {
    const categories = this.categories;
    const providers = this.filteredProviders;
    const hasProviderFilter = Boolean((this._providerSearch || "").trim() || this._providerCategory);
    const emptyProviders = hasProviderFilter
      ? '<div class="empty-state"><ha-icon icon="mdi:account-search-outline"></ha-icon><strong>Nenhum prestador encontrado</strong><p>Tente ajustar a busca ou o filtro de categoria.</p></div>'
      : '<div class="empty-state"><ha-icon icon="mdi:account-search-outline"></ha-icon><strong>Nenhum prestador cadastrado</strong><p>Adicione uma categoria e cadastre seu primeiro contato.</p></div>';
    const categoryOptions = categories.map((category) => `<option value="${escapeHtml(category.id)}" ${category.id === this._providerCategory ? "selected" : ""}>${escapeHtml(category.name)}</option>`).join("");
    this.innerHTML = `
      <main class="page">
        <header class="page-header">
          <div><span class="eyebrow">SEU CADASTRO</span><h1>Prestadores de serviço</h1><p>Organize seus contatos, avaliações e histórico de serviços em um só lugar.</p></div>
          <button id="new-provider" class="primary-action"><ha-icon icon="mdi:plus"></ha-icon> Novo prestador</button>
        </header>
        ${this.error ? `<p class="error" role="alert">${escapeHtml(this.error)}</p>` : ""}
        ${!this.data && !this.error ? '<p class="loading" role="status">Carregando prestadores...</p>' : ""}
        <div class="layout">
          <section class="panel categories-panel" aria-labelledby="categories-title">
            <div class="section-heading"><div><span class="eyebrow">ORGANIZAÇÃO</span><h2 id="categories-title">Categorias <span class="count">${categories.length}</span></h2></div><ha-icon class="section-icon" icon="mdi:shape-outline"></ha-icon></div>
            <p class="section-description">Agrupe os prestadores por tipo de serviço.</p>
            <button id="new-category" class="secondary category-add"><ha-icon icon="mdi:plus"></ha-icon> Nova categoria</button>
            <ul class="category-list">${categories.map((category) => `<li><span class="category-name"><ha-icon icon="${escapeHtml(category.icon || "mdi:tag-outline")}"></ha-icon>${escapeHtml(category.name)}</span><button class="text-button" data-edit-category="${category.id}" aria-label="Editar categoria ${escapeHtml(category.name)}">Editar</button><button class="text-button danger" data-delete-category="${category.id}" aria-label="Excluir categoria ${escapeHtml(category.name)}">Excluir</button></li>`).join("") || '<li class="empty-category">Nenhuma categoria cadastrada.</li>'}</ul>
          </section>
          <section class="panel providers-panel" aria-labelledby="providers-title">
            <div class="section-heading"><div><span class="eyebrow">CONTATOS</span><h2 id="providers-title">Prestadores <span class="count">${providers.length}</span></h2></div><ha-icon class="section-icon" icon="mdi:account-group-outline"></ha-icon></div>
            <p class="section-description">Acesse os contatos e acompanhe os serviços realizados.</p>
            <div class="provider-filters"><label>Buscar por nome<input id="provider-search" type="search" placeholder="Ex.: Maria" value="${escapeHtml(this._providerSearch || "")}"></label><label>Filtrar por categoria<select id="provider-category"><option value="">Todas as categorias</option>${categoryOptions}</select></label></div>
            <div class="providers">${providers.map((provider) => this.providerTemplate(provider)).join("") || emptyProviders}</div>
          </section>
        </div>
      </main>
      <style>
        .page { box-sizing:border-box; min-height:100%; max-width:1440px; margin:0 auto; padding:36px clamp(16px, 4vw, 48px) 56px; color:var(--primary-text-color); }
        .page *, dialog * { box-sizing:border-box; }
        .page-header { display:flex; align-items:flex-end; justify-content:space-between; gap:24px; margin-bottom:32px; }
        h1,h2,h3,p { margin:0; } h1 { font-size:clamp(1.8rem, 3vw, 2.45rem); line-height:1.12; letter-spacing:-.035em; margin:8px 0 10px; } h2 { font-size:1.2rem; letter-spacing:-.02em; margin-top:7px; } h3 { font-size:1.05rem; overflow-wrap:anywhere; }
        .page-header p, .section-description, .muted { color:var(--secondary-text-color); line-height:1.5; } .page-header p { max-width:600px; } .eyebrow { color:var(--primary-color); font-size:.7rem; font-weight:700; letter-spacing:.12em; }
        .layout { display:grid; grid-template-columns:minmax(270px, 340px) minmax(0, 1fr); align-items:start; gap:20px; }
        .panel { min-width:0; padding:24px; border:1px solid var(--divider-color); border-radius:var(--ha-card-border-radius, 12px); background:var(--card-background-color); box-shadow:var(--ha-card-box-shadow, none); }
        .section-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; } .section-icon { color:var(--primary-color); padding:10px; box-sizing:content-box; border-radius:12px; background:var(--secondary-background-color); }
        .count { display:inline-flex; align-items:center; justify-content:center; min-width:25px; height:25px; margin-left:3px; padding:0 6px; border-radius:99px; background:var(--secondary-background-color); color:var(--secondary-text-color); font-size:.75rem; vertical-align:middle; }
        .section-description { font-size:.9rem; margin:12px 0 20px; }
        .provider-filters { display:grid; grid-template-columns:minmax(0, 1.4fr) minmax(190px, .8fr); gap:10px; margin:0 0 20px; } .provider-filters label { display:grid; gap:7px; color:var(--secondary-text-color); font-size:.8rem; font-weight:600; }
        button, input, select, textarea { font:inherit; } button { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-height:40px; padding:9px 14px; border:1px solid transparent; border-radius:8px; background:var(--primary-color); color:var(--text-primary-color); font-size:.875rem; font-weight:600; cursor:pointer; }
        button ha-icon { --mdc-icon-size:18px; } button:hover { filter:brightness(.94); } button:disabled { opacity:.55; cursor:wait; } button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline:2px solid var(--primary-color); outline-offset:2px; }
        .primary-action { min-height:44px; white-space:nowrap; } .text-button, button.secondary { background:transparent; color:var(--primary-color); border-color:var(--divider-color); } button.danger { background:transparent; color:var(--error-color); border-color:var(--divider-color); }
        input:not([type=checkbox]), select, textarea { width:100%; min-width:0; min-height:42px; padding:10px 12px; border:1px solid var(--divider-color); border-radius:8px; color:var(--primary-text-color); background:var(--card-background-color); } textarea { min-height:90px; resize:vertical; }
        .category-add { width:100%; } .icon-field { display:grid; gap:7px; } .icon-field label { font-size:.85rem; font-weight:600; } .icon-input { display:flex; align-items:center; gap:10px; } .icon-preview { color:var(--primary-color); padding:9px; border-radius:8px; background:var(--secondary-background-color); box-sizing:content-box; } .icon-help { color:var(--secondary-text-color); font-size:.8rem; line-height:1.4; }
        .inline-form { display:flex; gap:8px; } .inline-form input { flex:1; } .inline-form button { flex-shrink:0; }
        .category-list { list-style:none; margin:16px 0 0; padding:0; } .category-list li { display:flex; align-items:center; gap:6px; padding:11px 0; border-bottom:1px solid var(--divider-color); } .category-list li:last-child { border:0; } .category-name { display:flex; align-items:center; gap:8px; flex:1; min-width:0; overflow-wrap:anywhere; font-weight:500; } .category-name ha-icon { flex:none; color:var(--secondary-text-color); --mdc-icon-size:18px; } .category-list button { padding:6px; min-height:34px; border:0; font-size:.78rem; }
        .empty-category { color:var(--secondary-text-color); font-size:.875rem; }
        .providers { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr)); gap:16px; } .provider { min-width:0; border:1px solid var(--divider-color); border-radius:12px; padding:18px; background:var(--card-background-color); box-shadow:var(--ha-card-box-shadow, none); } .provider-head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; } .provider-head .actions { margin:0; justify-content:flex-end; }
        .provider-title { display:flex; align-items:center; flex-wrap:wrap; gap:10px; } .average { display:inline-flex; align-items:center; gap:4px; padding:5px 8px; border-radius:8px; background:var(--secondary-background-color); color:var(--primary-color); font-weight:700; font-size:.9rem; } .average ha-icon { --mdc-icon-size:17px; } .average small { color:var(--secondary-text-color); font-size:.7rem; font-weight:500; }
        .small { color:var(--secondary-text-color); font-size:.85rem; line-height:1.5; overflow-wrap:anywhere; } .provider-description { margin-top:10px; line-height:1.45; overflow-wrap:anywhere; white-space:pre-wrap; } .provider-contact { margin-top:10px; overflow-wrap:anywhere; font-weight:500; } .actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; } .actions button { min-height:36px; padding:7px 10px; font-size:.8rem; }
        .rating-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin:16px 0 0; } .rating-grid span { padding:10px; border-radius:9px; background:var(--secondary-background-color); color:var(--secondary-text-color); font-size:.8rem; } .rating-grid span strong { color:var(--primary-text-color); } .rating-grid label { display:grid; gap:6px; font-size:.85rem; }
        .service { border-top:1px solid var(--divider-color); margin-top:18px; padding-top:16px; } .service-record { display:grid; gap:6px; padding:12px 0; border-bottom:1px solid var(--divider-color); overflow-wrap:anywhere; } .service-description, .service-comment { line-height:1.45; white-space:pre-wrap; } .service > button { margin-top:12px; } .service .muted { font-size:.875rem; margin:10px 0 0; }
        .empty-state { grid-column:1/-1; display:grid; justify-items:center; text-align:center; gap:10px; padding:48px 20px; border:1px dashed var(--divider-color); border-radius:10px; color:var(--secondary-text-color); } .empty-state ha-icon { --mdc-icon-size:36px; color:var(--primary-color); } .empty-state strong { color:var(--primary-text-color); } .empty-state p { max-width:320px; line-height:1.5; font-size:.875rem; }
        .error { padding:12px 16px; margin-bottom:20px; border:1px solid var(--error-color); border-radius:8px; color:var(--error-color); } .loading { margin:0 0 20px; color:var(--secondary-text-color); }
        dialog { width:min(560px, calc(100% - 32px)); max-height:calc(100% - 32px); padding:24px; border:1px solid var(--divider-color); border-radius:12px; background:var(--card-background-color); color:var(--primary-text-color); box-shadow:var(--ha-card-box-shadow, 0 8px 24px rgba(0,0,0,.2)); } dialog::backdrop { background:rgba(0,0,0,.55); } .form-grid { display:grid; gap:14px; } .form-grid h2 { margin:0 0 4px; } .form-grid .actions { justify-content:flex-end; } .checks { display:flex; gap:10px; flex-wrap:wrap; } .checks label { display:flex; align-items:center; gap:6px; padding:8px 10px; border:1px solid var(--divider-color); border-radius:8px; } .checks input { accent-color:var(--primary-color); }
        .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
        @media (max-width:800px) { .layout { grid-template-columns:1fr; } .page-header { align-items:flex-start; } }
        @media (max-width:500px) { .page { padding:24px 16px 40px; } .page-header { flex-direction:column; align-items:stretch; gap:16px; } .primary-action { width:100%; } .panel { padding:18px; } .provider-filters { grid-template-columns:1fr; } .inline-form button span { display:none; } .provider-head { flex-direction:column; } .provider-head .actions { justify-content:flex-start; } }
      </style>`;
    this.bind();
  }

  providerTemplate(provider) {
    const names = (provider.categories || []).map((category) => category.name).join(" · ");
    const rating = provider.rating;
    const average = rating ? ((rating.price + rating.timeliness + rating.quality) / 3).toFixed(1).replace(".", ",") : null;
    const averageBadge = rating ? `<div class="average" aria-label="Média ${average} de 5"><ha-icon icon="mdi:star"></ha-icon><small>Média</small><span>${average}</span><small>/ 5</small></div>` : "";
    const description = provider.description ? `<div class="provider-description"><span class="small">Descrição</span><div>${escapeHtml(provider.description)}</div></div>` : "";
    return `<article class="provider"><div class="provider-head"><div><div class="provider-title"><h3>${escapeHtml(provider.name)}</h3>${averageBadge}</div><div class="small">${escapeHtml(names)}</div>${description}<div class="provider-contact">${escapeHtml(provider.phone)}</div></div><div class="actions"><button class="text-button" data-edit-provider="${provider.id}">Editar</button><button class="danger" data-delete-provider="${provider.id}">Excluir</button></div></div>
      ${rating ? `<div class="rating-grid"><span>Preço <strong>${rating.price}/5</strong></span><span>Prazo <strong>${rating.timeliness}/5</strong></span><span>Qualidade <strong>${rating.quality}/5</strong></span></div>` : '<p class="muted" style="margin-top: 16px">Sem avaliação</p>'}
      <div class="actions"><button class="secondary" data-rating="${provider.id}">${rating ? "Editar avaliação" : "Adicionar avaliação"}</button>${rating ? `<button class="secondary" data-remove-rating="${provider.id}">Remover avaliação</button>` : ""}</div>
      <div class="service"><strong>Serviços</strong>${(provider.services || []).map((service) => `<div class="service-record"><div class="small">Descrição</div><div class="service-description">${escapeHtml(service.description || "Sem descrição")}</div><div class="small">${escapeHtml(service.service_date || "Sem data")}${service.amount !== null && service.amount !== undefined ? ` · R$ ${Number(service.amount).toFixed(2).replace(".", ",")}` : ""}</div>${service.comment ? `<div class="small">Comentário</div><div class="service-comment">${escapeHtml(service.comment)}</div>` : ""}<div class="actions"><button class="secondary" data-edit-service="${service.id}">Editar</button><button class="danger" data-delete-service="${service.id}">Excluir</button></div></div>`).join("") || '<p class="muted">Nenhum serviço registrado.</p>'}<button class="secondary" data-new-service="${provider.id}">Adicionar serviço</button></div></article>`;
  }

  bind() {
    this.querySelector("#new-category")?.addEventListener("click", () => this.categoryDialog());
    this.querySelector("#new-provider")?.addEventListener("click", () => this.providerDialog());
    this.querySelectorAll("[data-edit-category]").forEach((button) => button.addEventListener("click", () => this.categoryDialog(this.categories.find((item) => item.id === button.dataset.editCategory))));
    this.querySelectorAll("[data-delete-category]").forEach((button) => button.addEventListener("click", () => { if (confirm("Excluir esta categoria? Categorias em uso não podem ser excluídas.")) this.command({ type: "service_providers/category/delete", category_id: button.dataset.deleteCategory }); }));
    this.querySelectorAll("[data-edit-provider]").forEach((button) => button.addEventListener("click", () => this.providerDialog(this.providers.find((item) => item.id === button.dataset.editProvider))));
    this.querySelectorAll("[data-delete-provider]").forEach((button) => button.addEventListener("click", () => { if (confirm("Excluir este prestador e seus serviços?")) this.command({ type: "service_providers/provider/delete", provider_id: button.dataset.deleteProvider }); }));
    this.querySelectorAll("[data-rating]").forEach((button) => button.addEventListener("click", () => this.ratingDialog(this.providers.find((item) => item.id === button.dataset.rating))));
    this.querySelectorAll("[data-remove-rating]").forEach((button) => button.addEventListener("click", () => { if (confirm("Remover a avaliação atual?")) this.command({ type: "service_providers/rating/set", provider_id: button.dataset.removeRating, rating: null }); }));
    this.querySelectorAll("[data-new-service]").forEach((button) => button.addEventListener("click", () => this.serviceDialog(button.dataset.newService)));
    this.querySelectorAll("[data-edit-service]").forEach((button) => { const service = this.providers.flatMap((item) => item.services || []).find((item) => item.id === button.dataset.editService); button.addEventListener("click", () => this.serviceDialog(service.provider_id, service)); });
    this.querySelectorAll("[data-delete-service]").forEach((button) => button.addEventListener("click", () => { if (confirm("Excluir este serviço?")) this.command({ type: "service_providers/service/delete", service_id: button.dataset.deleteService }); }));
    this.querySelector("#provider-search")?.addEventListener("input", (event) => {
      const cursor = event.target.selectionStart;
      this._providerSearch = event.target.value;
      this.render();
      const search = this.querySelector("#provider-search");
      search?.focus();
      if (cursor !== null && search) search.setSelectionRange(cursor, cursor);
    });
    this.querySelector("#provider-category")?.addEventListener("change", (event) => {
      this._providerCategory = event.target.value;
      this.render();
    });
  }

  dialog(content) { const element = document.createElement("dialog"); element.innerHTML = content; this.append(element); element.addEventListener("close", () => element.remove(), { once: true }); element.showModal(); return element; }

  categoryDialog(category = null) {
    const icon = category?.icon || "mdi:tag-outline";
    const dialog = this.dialog(`<form method="dialog" class="form-grid"><h2>${category ? "Editar" : "Nova"} categoria</h2><label for="category-name">Nome</label><input id="category-name" name="name" required placeholder="Nome da categoria" value="${escapeHtml(category?.name || "")}"><div class="icon-field"><label for="category-icon">Ícone</label><div class="icon-input"><ha-icon class="icon-preview" icon="${escapeHtml(icon)}"></ha-icon><input id="category-icon" name="icon" list="category-icon-options" value="${escapeHtml(icon)}" placeholder="mdi:tag-outline" pattern="mdi:[a-z0-9]+(-[a-z0-9]+)*" maxlength="100"></div><datalist id="category-icon-options"><option value="mdi:tag-outline"><option value="mdi:hammer-wrench"><option value="mdi:brush"><option value="mdi:flash"><option value="mdi:water"><option value="mdi:car-wrench"><option value="mdi:truck"><option value="mdi:food"><option value="mdi:account-hard-hat"></datalist><span class="icon-help">Escolha uma sugestão ou informe um ícone Material Design, por exemplo mdi:hammer-wrench.</span></div><div class="actions"><button value="cancel" formnovalidate class="secondary">Cancelar</button><button value="save">Salvar</button></div></form>`);
    const iconInput = dialog.querySelector('[name="icon"]');
    iconInput.addEventListener("input", () => { dialog.querySelector(".icon-preview").setAttribute("icon", iconInput.value || "mdi:tag-outline"); });
    dialog.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      if (event.submitter?.value === "cancel") { dialog.close(); return; }
      const name = event.target.elements.namedItem("name").value;
      const iconValue = iconInput.value.trim();
      dialog.close();
      this.command(category ? { type: "service_providers/category/update", category_id: category.id, name, icon: iconValue } : { type: "service_providers/category/add", name, icon: iconValue });
    });
  }

  providerDialog(provider = null) {
    const selected = new Set(provider?.category_ids || []);
    const dialog = this.dialog(`<form method="dialog" class="form-grid"><h2>${provider ? "Editar" : "Novo"} prestador</h2><input name="name" aria-label="Nome" required placeholder="Nome" value="${escapeHtml(provider?.name || "")}"><input name="phone" aria-label="Telefone" required placeholder="Telefone" value="${escapeHtml(provider?.phone || "")}"><textarea name="description" aria-label="Descrição do prestador" placeholder="Descrição do prestador">${escapeHtml(provider?.description || "")}</textarea><div class="checks">${this.categories.map((category) => `<label><input type="checkbox" name="category" value="${category.id}" ${selected.has(category.id) ? "checked" : ""}>${escapeHtml(category.name)}</label>`).join("")}</div><div class="actions"><button value="cancel" formnovalidate class="secondary">Cancelar</button><button value="save">Salvar</button></div></form>`);
    dialog.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); if (event.submitter?.value === "cancel") { dialog.close(); return; } const form = event.target; const data = { name: form.elements.namedItem("name").value, phone: form.phone.value, description: form.description.value, category_ids: [...form.querySelectorAll("[name=category]:checked")].map((item) => item.value), rating: provider?.rating || null }; dialog.close(); this.command(provider ? { type: "service_providers/provider/update", provider_id: provider.id, data } : { type: "service_providers/provider/add", data }); });
  }

  ratingDialog(provider) {
    const rating = provider.rating || { price: 3, timeliness: 3, quality: 3 };
    const dialog = this.dialog(`<form method="dialog" class="form-grid"><h2>Avaliação: ${escapeHtml(provider.name)}</h2><div class="rating-grid">${["price", "timeliness", "quality"].map((key) => `<label>${key === "price" ? "Preço" : key === "timeliness" ? "Prazo" : "Qualidade"}<select name="${key}">${[1,2,3,4,5].map((value) => `<option ${value === rating[key] ? "selected" : ""}>${value}</option>`).join("")}</select></label>`).join("")}</div><div class="actions"><button value="cancel" formnovalidate class="secondary">Cancelar</button><button value="save">Salvar</button></div></form>`);
    dialog.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); if (event.submitter?.value === "cancel") { dialog.close(); return; } const form = event.target; dialog.close(); this.command({ type: "service_providers/rating/set", provider_id: provider.id, rating: { price: Number(form.price.value), timeliness: Number(form.timeliness.value), quality: Number(form.quality.value) } }); });
  }

  serviceDialog(providerId, service = null) {
    const dialog = this.dialog(`<form method="dialog" class="form-grid"><h2>${service ? "Editar" : "Novo"} serviço</h2><input name="description" aria-label="Descrição" placeholder="Descrição" value="${escapeHtml(service?.description || "")}"><input name="service_date" aria-label="Data do serviço" type="date" value="${service?.service_date || ""}"><input name="amount" aria-label="Valor em reais" type="number" min="0" step="0.01" placeholder="Valor em R$" value="${service?.amount ?? ""}"><textarea name="comment" aria-label="Comentário" placeholder="Comentário">${escapeHtml(service?.comment || "")}</textarea><div class="actions"><button value="cancel" formnovalidate class="secondary">Cancelar</button><button value="save">Salvar</button></div></form>`);
    dialog.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); if (event.submitter?.value === "cancel") { dialog.close(); return; } const form = event.target; const data = { description: form.description.value, service_date: form.service_date.value, amount: form.amount.value, comment: form.comment.value }; dialog.close(); this.command(service ? { type: "service_providers/service/update", service_id: service.id, data } : { type: "service_providers/service/add", provider_id: providerId, data }); });
  }
}

customElements.define("service-providers-admin", ServiceProvidersAdmin);
