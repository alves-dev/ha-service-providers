from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

from .storage import ProviderStore

DOMAIN = "service_providers"


async def async_setup(hass: HomeAssistant, config: dict[str, Any]) -> bool:
    from homeassistant.components import panel_custom
    from homeassistant.components.http import StaticPathConfig

    from .websocket_api import register

    store = ProviderStore(hass)
    await store.async_load()
    hass.data[DOMAIN] = store
    register(hass)

    www_path = Path(__file__).parent / "frontend"
    if not hass.data.get(f"{DOMAIN}_frontend_registered"):
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(
                    "/service_providers/service-providers-admin.js",
                    str(www_path / "service-providers-admin.js"),
                    True,
                ),
                StaticPathConfig(
                    "/service_providers/service-providers-card.js",
                    str(www_path / "service-providers-card.js"),
                    True,
                ),
            ]
        )
        await panel_custom.async_register_panel(
            hass=hass,
            webcomponent_name="service-providers-admin",
            frontend_url_path="service-providers",
            sidebar_title="Service Providers",
            sidebar_icon="mdi:account-hard-hat",
            module_url="/service_providers/service-providers-admin.js?v=20261216-1",
            require_admin=True,
            config_panel_domain=DOMAIN,
        )
        hass.data[f"{DOMAIN}_frontend_registered"] = True
    return True
