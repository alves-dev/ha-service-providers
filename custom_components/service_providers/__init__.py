from __future__ import annotations

from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

from .storage import ProviderStore

DOMAIN = "service_providers"


async def async_setup(hass: HomeAssistant, config: dict[str, Any]) -> bool:
    from .websocket_api import register

    store = ProviderStore(hass)
    await store.async_load()
    hass.data[DOMAIN] = store
    register(hass)
    return True
