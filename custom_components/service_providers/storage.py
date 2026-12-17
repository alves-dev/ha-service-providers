from __future__ import annotations

import asyncio
from copy import deepcopy
from typing import Any
from uuid import uuid4

from .models import (
    SCHEMA_VERSION,
    category_key,
    normalize_category_icon,
    normalize_category_name,
    normalize_provider,
    normalize_service,
    now_iso,
    validate_rating,
)


class ProviderStore:
    def __init__(self, hass: Any) -> None:
        self._hass = hass
        self._store: Any = None
        self._lock = asyncio.Lock()
        self.data: dict[str, Any] = {
            "schema_version": SCHEMA_VERSION,
            "categories": {},
            "providers": {},
            "services": {},
        }

    async def async_load(self) -> None:
        from homeassistant.helpers.storage import Store

        self._store = Store(self._hass, SCHEMA_VERSION, "service_providers", private=True)
        loaded = await self._store.async_load()
        if isinstance(loaded, dict):
            self.data = self._migrate(loaded)

    @staticmethod
    def _migrate(data: dict[str, Any]) -> dict[str, Any]:
        return {
            "schema_version": SCHEMA_VERSION,
            "categories": data.get("categories", {})
            if isinstance(data.get("categories", {}), dict)
            else {},
            "providers": data.get("providers", {})
            if isinstance(data.get("providers", {}), dict)
            else {},
            "services": data.get("services", {})
            if isinstance(data.get("services", {}), dict)
            else {},
        }

    async def async_close(self) -> None:
        """Wait for any in-flight writes before unloading the integration."""
        async with self._lock:
            return

    async def _save(self) -> None:
        if self._store is not None:
            await self._store.async_save(deepcopy(self.data))

    async def _mutate(self, callback: Any) -> Any:
        async with self._lock:
            result = callback()
            await self._save()
            return result

    async def async_list(self) -> dict[str, Any]:
        async with self._lock:
            categories = deepcopy(self.data["categories"])
            providers = deepcopy(self.data["providers"])
            services = deepcopy(self.data["services"])
        for provider in providers.values():
            provider["categories"] = [
                categories[item] for item in provider["category_ids"] if item in categories
            ]
            provider_services = [
                item for item in services.values() if item["provider_id"] == provider["id"]
            ]
            provider["services"] = provider_services
        return {"categories": list(categories.values()), "providers": list(providers.values())}

    async def async_add_category(self, name: str, icon: str | None = None) -> dict[str, Any]:
        normalized = normalize_category_name(name)
        normalized_icon = normalize_category_icon(icon)

        def add() -> dict[str, Any]:
            if any(
                category_key(item["name"]) == category_key(normalized)
                for item in self.data["categories"].values()
            ):
                raise ValueError("Já existe uma categoria com esse nome")
            category = {
                "id": uuid4().hex,
                "name": normalized,
                "icon": normalized_icon,
                "created_at": now_iso(),
            }
            self.data["categories"][category["id"]] = category
            return deepcopy(category)

        return await self._mutate(add)

    async def async_update_category(
        self, category_id: str, name: str, icon: str | None = None
    ) -> dict[str, Any]:
        normalized = normalize_category_name(name)

        def update() -> dict[str, Any]:
            category = self.data["categories"].get(category_id)
            if category is None:
                raise ValueError("Categoria não encontrada")
            if any(
                item["id"] != category_id and category_key(item["name"]) == category_key(normalized)
                for item in self.data["categories"].values()
            ):
                raise ValueError("Já existe uma categoria com esse nome")
            normalized_icon = normalize_category_icon(icon) if icon is not None else None
            category["name"] = normalized
            if normalized_icon is not None:
                category["icon"] = normalized_icon
            return deepcopy(category)

        return await self._mutate(update)

    async def async_delete_category(self, category_id: str) -> None:
        def delete() -> None:
            if category_id not in self.data["categories"]:
                raise ValueError("Categoria não encontrada")
            if any(
                category_id in provider["category_ids"]
                for provider in self.data["providers"].values()
            ):
                raise ValueError("Não é possível excluir uma categoria em uso")
            del self.data["categories"][category_id]

        await self._mutate(delete)

    async def async_add_provider(self, data: dict[str, Any]) -> dict[str, Any]:
        def add() -> dict[str, Any]:
            provider = normalize_provider(data, self.data["categories"])
            timestamp = now_iso()
            provider.update({"id": uuid4().hex, "created_at": timestamp, "updated_at": timestamp})
            self.data["providers"][provider["id"]] = provider
            return deepcopy(provider)

        return await self._mutate(add)

    async def async_update_provider(self, provider_id: str, data: dict[str, Any]) -> dict[str, Any]:
        def update() -> dict[str, Any]:
            current = self.data["providers"].get(provider_id)
            if current is None:
                raise ValueError("Prestador não encontrado")
            updated = normalize_provider(data, self.data["categories"])
            updated.update(
                {"id": provider_id, "created_at": current["created_at"], "updated_at": now_iso()}
            )
            self.data["providers"][provider_id] = updated
            return deepcopy(updated)

        return await self._mutate(update)

    async def async_delete_provider(self, provider_id: str) -> None:
        def delete() -> None:
            if provider_id not in self.data["providers"]:
                raise ValueError("Prestador não encontrado")
            del self.data["providers"][provider_id]
            self.data["services"] = {
                key: item
                for key, item in self.data["services"].items()
                if item["provider_id"] != provider_id
            }

        await self._mutate(delete)

    async def async_set_rating(
        self, provider_id: str, rating: dict[str, int] | None
    ) -> dict[str, Any]:
        def update() -> dict[str, Any]:
            provider = self.data["providers"].get(provider_id)
            if provider is None:
                raise ValueError("Prestador não encontrado")
            provider["rating"] = validate_rating(rating)
            provider["updated_at"] = now_iso()
            return deepcopy(provider)

        return await self._mutate(update)

    async def async_add_service(self, provider_id: str, data: dict[str, Any]) -> dict[str, Any]:
        def add() -> dict[str, Any]:
            if provider_id not in self.data["providers"]:
                raise ValueError("Prestador não encontrado")
            service = normalize_service(data, provider_id)
            service.update({"id": uuid4().hex, "created_at": now_iso(), "updated_at": now_iso()})
            self.data["services"][service["id"]] = service
            return deepcopy(service)

        return await self._mutate(add)

    async def async_update_service(self, service_id: str, data: dict[str, Any]) -> dict[str, Any]:
        def update() -> dict[str, Any]:
            current = self.data["services"].get(service_id)
            if current is None:
                raise ValueError("Serviço não encontrado")
            service = normalize_service(data, current["provider_id"])
            service.update(
                {"id": service_id, "created_at": current["created_at"], "updated_at": now_iso()}
            )
            self.data["services"][service_id] = service
            return deepcopy(service)

        return await self._mutate(update)

    async def async_delete_service(self, service_id: str) -> None:
        def delete() -> None:
            if service_id not in self.data["services"]:
                raise ValueError("Serviço não encontrado")
            del self.data["services"][service_id]

        await self._mutate(delete)
