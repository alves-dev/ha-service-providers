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

  render() {
    const categories = this.categories;
    const providers = this.providers;
    this.innerHTML = `
      <main class="page">
        <header><h1>Service Providers</h1><p>Administração de categorias, prestadores, avaliações e serviços.</p></header>
        ${this.error ? `<p class="error">${escapeHtml(this.error)}</p>` : ""}
        <section class="panel"><h2>Categorias</h2>
          <form id="category-form" class="inline-form"><input name="name" required placeholder="Nova categoria"><button>Adicionar</button></form>
          <ul class="category-list">${categories.map((category) => `<li><span>${escapeHtml(category.name)}</span><button data-edit-category="${category.id}">Editar</button><button class="danger" data-delete-category="${category.id}">Excluir</button></li>`).join("") || '<li class="muted">Nenhuma categoria cadastrada.</li>'}</ul>
        </section>
        <section class="panel"><div class="section-heading"><h2>Prestadores</h2><button id="new-provider">Novo prestador</button></div>
          <div class="providers">${providers.map((provider) => this.providerTemplate(provider, categories)).join("") || '<p class="muted">Nenhum prestador cadastrado.</p>'}</div>
        </section>
      </main>
      <style>
        :host { display:block; color:var(--primary-text-color); background:var(--primary-background-color); min-height:100%; }
        .page { max-width:1200px; margin:auto; padding:24px; } header { margin-bottom:20px; } h1,h2,h3 { margin-top:0; } header p,.muted { color:var(--secondary-text-color); }
        .panel { background:var(--card-background-color); border-radius:12px; padding:20px; margin-bottom:20px; box-shadow:var(--ha-card-box-shadow, 0 2px 4px #0002); }
        .section-heading,.inline-form, li,.provider-head,.actions,.rating-grid { display:flex; gap:8px; align-items:center; } .section-heading { justify-content:space-between; }
        input,select,textarea { box-sizing:border-box; width:100%; padding:9px; border:1px solid var(--divider-color); border-radius:5px; color:inherit; background:var(--card-background-color); } textarea { min-height:70px; }
        button { border:0; border-radius:5px; padding:9px 12px; cursor:pointer; color:var(--text-primary-color); background:var(--primary-color); } button.danger { background:var(--error-color); } button.secondary { background:var(--secondary-text-color); }
        .inline-form input { max-width:320px; } ul { padding:0; list-style:none; } li { justify-content:space-between; border-bottom:1px solid var(--divider-color); padding:8px 0; } li span { flex:1; }
        .providers { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(340px, 100%),1fr)); gap:16px; } .provider { border:1px solid var(--divider-color); border-radius:8px; padding:16px; } .provider-head { justify-content:space-between; align-items:flex-start; } .provider-head h3 { margin-bottom:4px; }
        .small { font-size:.9rem; color:var(--secondary-text-color); } .service { border-top:1px solid var(--divider-color); margin-top:12px; padding-top:12px; } .rating-grid { display:grid; grid-template-columns:repeat(3,1fr); margin:10px 0; } .rating-grid label { font-size:.85rem; } .actions { flex-wrap:wrap; margin-top:12px; } .error { color:var(--error-color); }
        dialog { border:1px solid var(--divider-color); border-radius:10px; background:var(--card-background-color); color:inherit; width:min(560px, calc(100% - 32px)); } dialog::backdrop { background:#0008; } .form-grid { display:grid; gap:10px; } .checks { display:flex; gap:12px; flex-wrap:wrap; } .checks label { display:flex; gap:4px; align-items:center; }
      </style>`;
    this.bind();
  }

  providerTemplate(provider, categories) {
    const names = (provider.categories || []).map((category) => category.name).join(" · ");
    const rating = provider.rating;
    return `<article class="provider"><div class="provider-head"><div><h3>${escapeHtml(provider.name)}</h3><div class="small">${escapeHtml(names)}</div><div>${escapeHtml(provider.phone)}</div></div><div class="actions"><button data-edit-provider="${provider.id}">Editar</button><button class="danger" data-delete-provider="${provider.id}">Excluir</button></div></div>
      ${rating ? `<div class="rating-grid"><span>Preço ${rating.price}/5</span><span>Prazo ${rating.timeliness}/5</span><span>Qualidade ${rating.quality}/5</span></div>` : '<p class="muted">Sem avaliação</p>'}
      <div class="actions"><button data-rating="${provider.id}">${rating ? "Editar avaliação" : "Adicionar avaliação"}</button>${rating ? `<button class="secondary" data-remove-rating="${provider.id}">Remover avaliação</button>` : ""}</div>
      <div class="service"><strong>Serviços</strong>${(provider.services || []).map((service) => `<div><div>${service.description || "Sem descrição"}</div><div class="small">${service.service_date || "Sem data"}${service.amount !== null && service.amount !== undefined ? ` · R$ ${Number(service.amount).toFixed(2).replace(".", ",")}` : ""}</div><div class="actions"><button data-edit-service="${service.id}">Editar</button><button class="danger" data-delete-service="${service.id}">Excluir</button></div></div>`).join("") || '<p class="muted">Nenhum serviço registrado.</p>'}<button data-new-service="${provider.id}">Adicionar serviço</button></div></article>`;
  }

  bind() {
    this.querySelector("#category-form")?.addEventListener("submit", (event) => { event.preventDefault(); this.command({ type: "service_providers/category/add", name: event.target.elements.namedItem("name").value }); });
    this.querySelector("#new-provider")?.addEventListener("click", () => this.providerDialog());
    this.querySelectorAll("[data-edit-category]").forEach((button) => button.addEventListener("click", () => { const category = this.categories.find((item) => item.id === button.dataset.editCategory); const name = prompt("Nome da categoria", category.name); if (name !== null) this.command({ type: "service_providers/category/update", category_id: category.id, name }); }));
    this.querySelectorAll("[data-delete-category]").forEach((button) => button.addEventListener("click", () => { if (confirm("Excluir esta categoria? Categorias em uso não podem ser excluídas.")) this.command({ type: "service_providers/category/delete", category_id: button.dataset.deleteCategory }); }));
    this.querySelectorAll("[data-edit-provider]").forEach((button) => button.addEventListener("click", () => this.providerDialog(this.providers.find((item) => item.id === button.dataset.editProvider))));
    this.querySelectorAll("[data-delete-provider]").forEach((button) => button.addEventListener("click", () => { if (confirm("Excluir este prestador e seus serviços?")) this.command({ type: "service_providers/provider/delete", provider_id: button.dataset.deleteProvider }); }));
    this.querySelectorAll("[data-rating]").forEach((button) => button.addEventListener("click", () => this.ratingDialog(this.providers.find((item) => item.id === button.dataset.rating))));
    this.querySelectorAll("[data-remove-rating]").forEach((button) => button.addEventListener("click", () => { if (confirm("Remover a avaliação atual?")) this.command({ type: "service_providers/rating/set", provider_id: button.dataset.removeRating, rating: null }); }));
    this.querySelectorAll("[data-new-service]").forEach((button) => button.addEventListener("click", () => this.serviceDialog(button.dataset.newService)));
    this.querySelectorAll("[data-edit-service]").forEach((button) => { const service = this.providers.flatMap((item) => item.services || []).find((item) => item.id === button.dataset.editService); button.addEventListener("click", () => this.serviceDialog(service.provider_id, service)); });
    this.querySelectorAll("[data-delete-service]").forEach((button) => button.addEventListener("click", () => { if (confirm("Excluir este serviço?")) this.command({ type: "service_providers/service/delete", service_id: button.dataset.deleteService }); }));
  }

  dialog(content) { const element = document.createElement("dialog"); element.innerHTML = content; document.body.append(element); element.addEventListener("close", () => element.remove(), { once: true }); element.showModal(); return element; }

  providerDialog(provider = null) {
    const selected = new Set(provider?.category_ids || []);
    const dialog = this.dialog(`<form method="dialog" class="form-grid"><h2>${provider ? "Editar" : "Novo"} prestador</h2><input name="name" required placeholder="Nome" value="${escapeHtml(provider?.name || "")}"><input name="phone" required placeholder="Telefone" value="${escapeHtml(provider?.phone || "")}"><div class="checks">${this.categories.map((category) => `<label><input type="checkbox" name="category" value="${category.id}" ${selected.has(category.id) ? "checked" : ""}>${escapeHtml(category.name)}</label>`).join("")}</div><div class="actions"><button value="cancel" formnovalidate class="secondary">Cancelar</button><button value="save">Salvar</button></div></form>`);
    dialog.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); if (event.submitter?.value === "cancel") { dialog.close(); return; } const form = event.target; const data = { name: form.elements.namedItem("name").value, phone: form.phone.value, category_ids: [...form.querySelectorAll("[name=category]:checked")].map((item) => item.value), rating: provider?.rating || null }; dialog.close(); this.command(provider ? { type: "service_providers/provider/update", provider_id: provider.id, data } : { type: "service_providers/provider/add", data }); });
  }

  ratingDialog(provider) {
    const rating = provider.rating || { price: 3, timeliness: 3, quality: 3 };
    const dialog = this.dialog(`<form method="dialog" class="form-grid"><h2>Avaliação: ${escapeHtml(provider.name)}</h2><div class="rating-grid">${["price", "timeliness", "quality"].map((key) => `<label>${key === "price" ? "Preço" : key === "timeliness" ? "Prazo" : "Qualidade"}<select name="${key}">${[1,2,3,4,5].map((value) => `<option ${value === rating[key] ? "selected" : ""}>${value}</option>`).join("")}</select></label>`).join("")}</div><div class="actions"><button value="cancel" formnovalidate class="secondary">Cancelar</button><button value="save">Salvar</button></div></form>`);
    dialog.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); if (event.submitter?.value === "cancel") { dialog.close(); return; } const form = event.target; dialog.close(); this.command({ type: "service_providers/rating/set", provider_id: provider.id, rating: { price: Number(form.price.value), timeliness: Number(form.timeliness.value), quality: Number(form.quality.value) } }); });
  }

  serviceDialog(providerId, service = null) {
    const dialog = this.dialog(`<form method="dialog" class="form-grid"><h2>${service ? "Editar" : "Novo"} serviço</h2><input name="description" placeholder="Descrição" value="${escapeHtml(service?.description || "")}"><input name="service_date" type="date" value="${service?.service_date || ""}"><input name="amount" type="number" min="0" step="0.01" placeholder="Valor em R$" value="${service?.amount ?? ""}"><textarea name="comment" placeholder="Comentário">${escapeHtml(service?.comment || "")}</textarea><div class="actions"><button value="cancel" formnovalidate class="secondary">Cancelar</button><button value="save">Salvar</button></div></form>`);
    dialog.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); if (event.submitter?.value === "cancel") { dialog.close(); return; } const form = event.target; const data = { description: form.description.value, service_date: form.service_date.value, amount: form.amount.value, comment: form.comment.value }; dialog.close(); this.command(service ? { type: "service_providers/service/update", service_id: service.id, data } : { type: "service_providers/service/add", provider_id: providerId, data }); });
  }
}

customElements.define("service-providers-admin", ServiceProvidersAdmin);
