import asyncio

import pytest

from custom_components.service_providers.storage import ProviderStore


def test_store_preserves_relationships_and_blocks_category_delete_in_use():
    async def scenario():
        store = ProviderStore(None)
        category = await store.async_add_category("Elétrica")
        provider = await store.async_add_provider(
            {"name": "  José  ", "phone": "+55 34 99999-0000", "category_ids": [category["id"]]}
        )
        service = await store.async_add_service(provider["id"], {"amount": "0"})
        await store.async_set_rating(provider["id"], {"price": 5, "timeliness": 4, "quality": 3})
        result = await store.async_list()
        assert result["providers"][0]["categories"][0]["name"] == "Elétrica"
        assert result["providers"][0]["services"][0]["id"] == service["id"]
        assert result["providers"][0]["rating"]["quality"] == 3
        with pytest.raises(ValueError, match="em uso"):
            await store.async_delete_category(category["id"])

    asyncio.run(scenario())


def test_store_allows_empty_service_and_removes_provider_services():
    async def scenario():
        store = ProviderStore(None)
        category = await store.async_add_category("Limpeza")
        provider = await store.async_add_provider(
            {"name": "Maria", "phone": "11 9999-0000", "category_ids": [category["id"]]}
        )
        await store.async_add_service(provider["id"], {})
        await store.async_delete_provider(provider["id"])
        assert (await store.async_list())["providers"] == []
        assert store.data["services"] == {}

    asyncio.run(scenario())


def test_close_waits_for_pending_write():
    async def scenario():
        store = ProviderStore(None)
        entered = asyncio.Event()
        release = asyncio.Event()

        async def save():
            entered.set()
            await release.wait()

        store._save = save
        write = asyncio.create_task(store.async_add_category("Teste"))
        await entered.wait()
        close = asyncio.create_task(store.async_close())
        await asyncio.sleep(0)
        assert not close.done()
        release.set()
        await write
        await close

    asyncio.run(scenario())
