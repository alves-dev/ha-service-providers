from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.core import HomeAssistant

from .storage import ProviderStore

DOMAIN = "service_providers"


async def async_setup_entry(hass: HomeAssistant, _entry: ConfigEntry) -> bool:
    """Load data and expose the administration panel for a config entry."""
    from homeassistant.components import panel_custom
    from homeassistant.components.http import StaticPathConfig

    from .websocket_api import register

    store = ProviderStore(hass)
    await store.async_load()
    if not hass.data.get(f"{DOMAIN}_frontend_registered"):
        frontend_path = Path(__file__).parent / "frontend"
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(
                    "/service_providers/service-providers-admin.js",
                    str(frontend_path / "service-providers-admin.js"),
                    True,
                ),
                StaticPathConfig(
                    "/service_providers/service-providers-card.js",
                    str(frontend_path / "service-providers-card.js"),
                    True,
                ),
            ]
        )
        register(hass)
        hass.data[f"{DOMAIN}_frontend_registered"] = True

    hass.data[DOMAIN] = store
    try:
        await panel_custom.async_register_panel(
            hass=hass,
            webcomponent_name="service-providers-admin",
            frontend_url_path="service-providers",
            sidebar_title="Service Providers",
            sidebar_icon="mdi:account-hard-hat",
            module_url="/service_providers/service-providers-admin.js?v=20261217-2",
            require_admin=True,
            config_panel_domain=DOMAIN,
        )
    except Exception:
        hass.data.pop(DOMAIN, None)
        raise
    return True


async def async_unload_entry(hass: HomeAssistant, _entry: ConfigEntry) -> bool:
    """Remove the panel without deleting the stored provider data."""
    from homeassistant.components import frontend

    frontend.async_remove_panel(hass, "service-providers")
    store = hass.data.pop(DOMAIN)
    await store.async_close()
    return True
