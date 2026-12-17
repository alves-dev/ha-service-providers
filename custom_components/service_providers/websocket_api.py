from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api

from .storage import ProviderStore

EVENT_UPDATED = "service_providers_updated"


def _store(hass: Any) -> ProviderStore:
    store = hass.data.get("service_providers")
    if store is None:
        raise ValueError("A integração Service Providers não está configurada")
    return store


def _require_admin(connection: Any) -> None:
    if not connection.user or not connection.user.is_admin:
        raise PermissionError("A operação exige usuário administrador")


def _send_error(connection: Any, msg: dict[str, Any], error: Exception) -> None:
    code = "unauthorized" if isinstance(error, PermissionError) else "validation_error"
    connection.send_error(msg["id"], code, str(error))


async def _run_write(hass: Any, connection: Any, msg: dict[str, Any], operation: Any) -> None:
    try:
        _require_admin(connection)
        result = await operation()
    except (PermissionError, ValueError) as error:
        _send_error(connection, msg, error)
        return
    connection.send_result(msg["id"], result)
    hass.bus.async_fire(EVENT_UPDATED)


@websocket_api.websocket_command({"type": "service_providers/list"})
@websocket_api.async_response
async def list_command(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    try:
        result = await _store(hass).async_list()
    except ValueError as error:
        _send_error(connection, msg, error)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {"type": "service_providers/category/add", "name": str, vol.Optional("icon"): str}
)
@websocket_api.async_response
async def add_category(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass, connection, msg, lambda: _store(hass).async_add_category(msg["name"], msg.get("icon"))
    )


@websocket_api.websocket_command(
    {
        "type": "service_providers/category/update",
        "category_id": str,
        "name": str,
        vol.Optional("icon"): str,
    }
)
@websocket_api.async_response
async def update_category(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass,
        connection,
        msg,
        lambda: _store(hass).async_update_category(
            msg["category_id"], msg["name"], msg.get("icon")
        ),
    )


@websocket_api.websocket_command({"type": "service_providers/category/delete", "category_id": str})
@websocket_api.async_response
async def delete_category(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass, connection, msg, lambda: _store(hass).async_delete_category(msg["category_id"])
    )


@websocket_api.websocket_command({"type": "service_providers/provider/add", "data": dict})
@websocket_api.async_response
async def add_provider(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(hass, connection, msg, lambda: _store(hass).async_add_provider(msg["data"]))


@websocket_api.websocket_command(
    {"type": "service_providers/provider/update", "provider_id": str, "data": dict}
)
@websocket_api.async_response
async def update_provider(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass,
        connection,
        msg,
        lambda: _store(hass).async_update_provider(msg["provider_id"], msg["data"]),
    )


@websocket_api.websocket_command({"type": "service_providers/provider/delete", "provider_id": str})
@websocket_api.async_response
async def delete_provider(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass, connection, msg, lambda: _store(hass).async_delete_provider(msg["provider_id"])
    )


@websocket_api.websocket_command(
    {"type": "service_providers/service/add", "provider_id": str, "data": dict}
)
@websocket_api.async_response
async def add_service(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass,
        connection,
        msg,
        lambda: _store(hass).async_add_service(msg["provider_id"], msg["data"]),
    )


@websocket_api.websocket_command(
    {"type": "service_providers/service/update", "service_id": str, "data": dict}
)
@websocket_api.async_response
async def update_service(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass,
        connection,
        msg,
        lambda: _store(hass).async_update_service(msg["service_id"], msg["data"]),
    )


@websocket_api.websocket_command({"type": "service_providers/service/delete", "service_id": str})
@websocket_api.async_response
async def delete_service(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass,
        connection,
        msg,
        lambda: _store(hass).async_delete_service(msg["service_id"]),
    )


@websocket_api.websocket_command(
    {"type": "service_providers/rating/set", "provider_id": str, "rating": vol.Any(dict, None)}
)
@websocket_api.async_response
async def set_rating(hass: Any, connection: Any, msg: dict[str, Any]) -> None:
    await _run_write(
        hass,
        connection,
        msg,
        lambda: _store(hass).async_set_rating(msg["provider_id"], msg["rating"]),
    )


def register(hass: Any) -> None:
    for handler in (
        list_command,
        add_category,
        update_category,
        delete_category,
        add_provider,
        update_provider,
        delete_provider,
        add_service,
        update_service,
        delete_service,
        set_rating,
    ):
        websocket_api.async_register_command(hass, handler)
