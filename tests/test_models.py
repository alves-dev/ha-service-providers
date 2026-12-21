from custom_components.service_providers.models import (
    normalize_provider,
    normalize_service,
    rating_average,
    select_latest_service,
    validate_rating,
)


def test_provider_requires_existing_category_and_normalizes_name():
    result = normalize_provider(
        {
            "name": "  José   Silva ",
            "phone": " (34) 99999-0000 ",
            "description": "  Eletricista residencial ",
            "category_ids": ["cat-1"],
        },
        {"cat-1": {"id": "cat-1"}},
    )
    assert result["name"] == "José Silva"
    assert result["phone"] == "(34) 99999-0000"
    assert result["description"] == "Eletricista residencial"


def test_provider_description_is_optional_for_legacy_data():
    result = normalize_provider(
        {"name": "José", "phone": "1", "category_ids": ["cat-1"]},
        {"cat-1": {"id": "cat-1"}},
    )
    assert result["description"] == ""


def test_provider_rejects_missing_category():
    try:
        normalize_provider({"name": "José", "phone": "1", "category_ids": []}, {})
    except ValueError as error:
        assert "categoria" in str(error)
    else:
        raise AssertionError("expected validation error")


def test_rating_requires_three_integer_notes_and_calculates_average():
    rating = validate_rating({"price": 4, "timeliness": 5, "quality": 4})
    assert rating_average(rating) == 4.3


def test_latest_service_prefers_most_recent_known_service_date():
    services = [
        {"id": "old", "service_date": "2026-02-20", "created_at": "2026-03-01T00:00:00+00:00"},
        {"id": "new", "service_date": "2026-02-21", "created_at": "2026-02-22T00:00:00+00:00"},
        {"id": "undated", "created_at": "2026-04-01T00:00:00+00:00"},
    ]
    assert select_latest_service(services)["id"] == "new"


def test_latest_service_uses_creation_time_when_all_are_undated():
    services = [
        {"id": "old", "created_at": "2026-02-01T00:00:00+00:00"},
        {"id": "new", "created_at": "2026-02-02T00:00:00+00:00"},
    ]
    assert select_latest_service(services)["id"] == "new"


def test_empty_service_is_valid():
    assert normalize_service({}, "provider-1") == {
        "provider_id": "provider-1",
        "description": "",
        "service_date": None,
        "amount": None,
        "comment": "",
    }


def test_nonfinite_amount_is_rejected():
    import pytest

    from custom_components.service_providers.models import validate_amount

    for value in ("NaN", "Infinity", "-Infinity"):
        with pytest.raises(ValueError):
            validate_amount(value)
