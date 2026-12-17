"""Config flow for Service Providers."""

from typing import Any

from homeassistant import config_entries
from homeassistant.data_entry_flow import FlowResult

from . import DOMAIN


class ServiceProvidersConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Create a single local Service Providers configuration."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title="Service Providers", data={})
        return self.async_show_form(step_id="user")
