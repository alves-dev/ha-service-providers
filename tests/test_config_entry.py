"""Tests for the UI configuration and config entry lifecycle."""

import asyncio
import importlib
import sys
from types import ModuleType, SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pytest

import custom_components.service_providers as integration


def test_config_flow_creates_only_one_entry(monkeypatch):
    class AlreadyConfigured(Exception):
        pass

    class FakeFlow:
        def __init_subclass__(cls, **kwargs):
            super().__init_subclass__()

        async def async_set_unique_id(self, unique_id):
            self.unique_id = unique_id

        def _abort_if_unique_id_configured(self):
            if self.existing:
                raise AlreadyConfigured

        def async_show_form(self, **kwargs):
            return {"type": "form", **kwargs}

        def async_create_entry(self, **kwargs):
            return {"type": "create_entry", **kwargs}

    ha = ModuleType("homeassistant")
    ha.config_entries = SimpleNamespace(ConfigFlow=FakeFlow)
    flow_module = ModuleType("homeassistant.data_entry_flow")
    flow_module.FlowResult = dict
    monkeypatch.setitem(sys.modules, "homeassistant", ha)
    monkeypatch.setitem(sys.modules, "homeassistant.data_entry_flow", flow_module)
    sys.modules.pop("custom_components.service_providers.config_flow", None)
    flow_type = importlib.import_module("custom_components.service_providers.config_flow")
    flow = flow_type.ServiceProvidersConfigFlow()
    flow.existing = False
    assert asyncio.run(flow.async_step_user())["type"] == "form"
    entry = asyncio.run(flow.async_step_user({}))
    assert entry["data"] == {}
    assert flow.unique_id == integration.DOMAIN
    flow.existing = True
    with pytest.raises(AlreadyConfigured):
        asyncio.run(flow.async_step_user())
    sys.modules.pop("custom_components.service_providers.config_flow", None)


def test_entry_reload_registers_websocket_once_and_removes_panel(monkeypatch):
    async def scenario():
        panel = SimpleNamespace(async_register_panel=AsyncMock())
        frontend = SimpleNamespace(async_remove_panel=Mock())
        components = ModuleType("homeassistant.components")
        components.panel_custom = panel
        components.frontend = frontend
        http = ModuleType("homeassistant.components.http")
        http.StaticPathConfig = lambda *args: args
        websocket = ModuleType("custom_components.service_providers.websocket_api")
        websocket.register = Mock()
        monkeypatch.setitem(sys.modules, "homeassistant", ModuleType("homeassistant"))
        monkeypatch.setitem(sys.modules, "homeassistant.components", components)
        monkeypatch.setitem(sys.modules, "homeassistant.components.http", http)
        monkeypatch.setitem(sys.modules, websocket.__name__, websocket)
        store = SimpleNamespace(async_load=AsyncMock(), async_close=AsyncMock())
        monkeypatch.setattr(integration, "ProviderStore", lambda hass: store)
        hass = SimpleNamespace(
            data={}, http=SimpleNamespace(async_register_static_paths=AsyncMock())
        )
        entry = object()

        assert await integration.async_setup_entry(hass, entry)
        assert hass.data[integration.DOMAIN] is store
        assert await integration.async_unload_entry(hass, entry)
        assert integration.DOMAIN not in hass.data
        assert await integration.async_setup_entry(hass, entry)
        assert hass.http.async_register_static_paths.await_count == 1
        assert websocket.register.call_count == 1
        assert panel.async_register_panel.await_count == 2
        frontend.async_remove_panel.assert_called_once_with(hass, "service-providers")
        store.async_close.assert_awaited_once()

        panel.async_register_panel.side_effect = RuntimeError("panel failed")
        with pytest.raises(RuntimeError, match="panel failed"):
            await integration.async_setup_entry(hass, entry)
        assert integration.DOMAIN not in hass.data

    asyncio.run(scenario())


def test_websocket_returns_error_when_integration_is_unloaded(monkeypatch):
    def decorator(*args, **kwargs):
        return lambda function: function

    websocket_api = SimpleNamespace(websocket_command=decorator, async_response=lambda f: f)
    components = ModuleType("homeassistant.components")
    components.websocket_api = websocket_api
    monkeypatch.setitem(sys.modules, "homeassistant", ModuleType("homeassistant"))
    monkeypatch.setitem(sys.modules, "homeassistant.components", components)
    sys.modules.pop("custom_components.service_providers.websocket_api", None)
    api = importlib.import_module("custom_components.service_providers.websocket_api")
    hass = SimpleNamespace(data={}, bus=SimpleNamespace(async_fire=Mock()))
    connection = SimpleNamespace(user=SimpleNamespace(is_admin=True), send_error=Mock())
    asyncio.run(api.list_command(hass, connection, {"id": 1}))
    connection.send_error.assert_called_with(
        1, "validation_error", "A integração Service Providers não está configurada"
    )
    asyncio.run(api.add_category(hass, connection, {"id": 2, "name": "teste"}))
    connection.send_error.assert_called_with(
        2, "validation_error", "A integração Service Providers não está configurada"
    )
    hass.bus.async_fire.assert_not_called()
    sys.modules.pop("custom_components.service_providers.websocket_api", None)
