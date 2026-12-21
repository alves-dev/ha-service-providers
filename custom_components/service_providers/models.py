from __future__ import annotations

import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any

SCHEMA_VERSION = 1


def _text(value: Any, field: str, required: bool = False) -> str:
    result = "" if value is None else str(value).strip()
    if required and not result:
        raise ValueError(f"{field} é obrigatório")
    return result


def validate_rating(value: Any) -> dict[str, int] | None:
    if value is None:
        return None
    if not isinstance(value, dict) or set(value) != {"price", "timeliness", "quality"}:
        raise ValueError("A avaliação deve conter preço, prazo e qualidade")
    result: dict[str, int] = {}
    for key, raw in value.items():
        if isinstance(raw, bool) or not isinstance(raw, int) or not 1 <= raw <= 5:
            raise ValueError(f"A nota de {key} deve ser um inteiro entre 1 e 5")
        result[key] = raw
    return result


def rating_average(rating: dict[str, int] | None) -> float | None:
    if rating is None:
        return None
    return round(sum(rating.values()) / 3, 1)


def validate_amount(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        amount = Decimal(str(value))
    except (InvalidOperation, ValueError) as err:
        raise ValueError("O valor do serviço deve ser numérico") from err
    if not amount.is_finite() or amount < 0:
        raise ValueError("O valor do serviço não pode ser negativo")
    return float(amount)


def validate_service_date(value: Any) -> str | None:
    if value in (None, ""):
        return None
    try:
        return date.fromisoformat(str(value)).isoformat()
    except ValueError as err:
        raise ValueError("A data do serviço deve ser válida no formato AAAA-MM-DD") from err


def normalize_category_name(value: Any) -> str:
    return " ".join(_text(value, "Nome da categoria", True).split())


def normalize_category_icon(value: Any) -> str:
    """Accept a Material Design icon name or use the default tag icon."""
    icon = _text(value, "Ícone") or "mdi:tag-outline"
    if not re.fullmatch(r"mdi:[a-z0-9]+(?:-[a-z0-9]+)*", icon) or len(icon) > 100:
        raise ValueError("O ícone deve usar o formato mdi:nome-do-icone")
    return icon


def category_key(value: str) -> str:
    return value.casefold()


def normalize_provider(
    data: dict[str, Any], categories: dict[str, dict[str, Any]]
) -> dict[str, Any]:
    name = " ".join(_text(data.get("name"), "Nome do prestador", True).split())
    phone = _text(data.get("phone"), "Telefone", True)
    description = _text(data.get("description"), "Descrição do prestador")
    category_ids = list(dict.fromkeys(data.get("category_ids") or []))
    if not category_ids:
        raise ValueError("O prestador deve ter pelo menos uma categoria")
    if any(category_id not in categories for category_id in category_ids):
        raise ValueError("Todas as categorias do prestador devem existir")
    return {
        "name": name,
        "phone": phone,
        "description": description,
        "category_ids": category_ids,
        "rating": validate_rating(data.get("rating")),
    }


def select_latest_service(services: list[dict[str, Any]]) -> dict[str, Any] | None:
    if not services:
        return None
    dated = [service for service in services if service.get("service_date")]
    if dated:
        return max(
            dated, key=lambda service: (service["service_date"], service.get("created_at", ""))
        )
    return max(services, key=lambda service: service.get("created_at", ""))


def normalize_service(data: dict[str, Any], provider_id: str) -> dict[str, Any]:
    return {
        "provider_id": provider_id,
        "description": _text(data.get("description"), "Descrição"),
        "service_date": validate_service_date(data.get("service_date")),
        "amount": validate_amount(data.get("amount")),
        "comment": _text(data.get("comment"), "Comentário"),
    }


def now_iso() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")
