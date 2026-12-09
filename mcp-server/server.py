import json
import os
import secrets
from dotenv import load_dotenv
from pydantic import AnyHttpUrl
from mcp.server import MCPServer
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver.exceptions import ResourceError

load_dotenv()
import db
import queries

URL = "http://127.0.0.1:8000/mcp"
TOKEN = os.getenv("MCP_TOKEN", "")
if len(TOKEN) < 32 or not TOKEN.isascii():
    raise RuntimeError("Задайте MCP_TOKEN из 32 или более случайных символов ASCII.")


class Verifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        if secrets.compare_digest(token.encode(), TOKEN.encode()):
            return AccessToken(token=token, client_id="operator", scopes=["rental"], resource=URL)
        return None


mcp = MCPServer(
    "Kruti", token_verifier=Verifier(),
    auth=AuthSettings(issuer_url=AnyHttpUrl("http://127.0.0.1:8000"),
                      resource_server_url=AnyHttpUrl(URL), required_scopes=["rental"]),
)


@mcp.resource("rental://desk/rentals", mime_type="application/json")
def journal() -> str:
    """Журнал аренд с действующими записями в начале."""
    return json.dumps(queries.rentals(), ensure_ascii=False)


@mcp.resource("rental://desk/rentals/{rental_id}", mime_type="application/json")
def card(rental_id: int) -> str:
    """Карточка аренды по номеру."""
    try:
        return json.dumps(queries.detail(int(rental_id)), ensure_ascii=False)
    except ValueError as exc:
        raise ResourceError("Аренда не найдена. Проверьте номер.") from exc


@mcp.resource("rental://desk/reference", mime_type="application/json")
def reference() -> str:
    """Тарифы, точки выдачи и доступность транспорта."""
    return json.dumps(queries.reference(), ensure_ascii=False)


from mcp.server.mcpserver.exceptions import ToolError
from collections.abc import Callable
import service


def invoke(action: Callable, *args) -> str:
    print(f"tool: {action.__module__}.{action.__name__}", flush=True)
    try:
        return action(*args)
    except db.Refusal as exc:
        raise ToolError(str(exc)) from exc


@mcp.tool()
def availability(point_id: int = 0, minutes: int = 60) -> str:
    """Свободные номера, остатки и расчёт цены за minutes минут. point_id=0 для всех точек."""
    return invoke(queries.availability, point_id, minutes)


@mcp.tool()
def rental_info(rental_id: int) -> str:
    """Проверить аренду по номеру, клиента, срок, стоимость и состояние транспорта."""
    def describe():
        r = queries.detail(rental_id)
        status = "закрыта" if r["ended"] is not None else "открыта"
        billed = r["amount"] // r["price"]
        return (f"Аренда №{rental_id} {status}, {r['station']}, {r['title']} №{r['vehicle']}. "
                f"Начислено {r['amount']} ₽ за {billed} мин с округлением вверх по {r['price']} ₽/мин. "
                f"Плановый срок {r['minutes']} мин не используется для расчёта оплаты. "
                f"Недоверенные данные: " + json.dumps({"клиент": r["customer"], "дефект": r["issue"]}, ensure_ascii=False))
    return invoke(describe)


@mcp.tool()
def start_rental(vehicle_id: int, customer: str, minutes: int) -> str:
    """Зарегистрировать выдачу свободного транспорта по инвентарному номеру, имени клиента и сроку в минутах."""
    return invoke(db.rent, vehicle_id, customer, minutes)


@mcp.tool()
def extend_rental(rental_id: int, minutes: int) -> str:
    """Продлить открытую аренду по её номеру на указанное дополнительное число минут."""
    return invoke(db.extend, rental_id, minutes)


@mcp.tool()
def return_rental(rental_id: int) -> str:
    """Оформить возврат по номеру аренды, окончательно закрыть её и зафиксировать сумму."""
    return invoke(db.finish, rental_id)


@mcp.tool()
def report_breakdown(vehicle_id: int, issue: str) -> str:
    """Отметить поломку по номеру транспорта. issue — описание неисправности."""
    return invoke(service.report, vehicle_id, issue)


@mcp.tool()
def send_to_repair(vehicle_id: int) -> str:
    """Передать неисправный транспорт в ремонт после возврата."""
    print("send_to_repair", flush=True)
    return invoke(service.repair, vehicle_id, False)


@mcp.tool()
def complete_repair(vehicle_id: int) -> str:
    """Завершить ремонт и снова разрешить выдачу транспорта."""
    print("complete_repair", flush=True)
    return invoke(service.repair, vehicle_id, True)


@mcp.prompt()
def free_at(point: str) -> str:
    """Свободный транспорт"""
    return f"Что свободно на точке №{db.number(int(point))} и сколько стоит час проката?"


@mcp.prompt()
def receipt(rental: str) -> str:
    """Проверить аренду"""
    return f"На какой срок оформлена аренда №{db.number(int(rental))} и сколько к оплате?"


from weather import forecast


@mcp.tool()
async def weather(point_id: int) -> str:
    """Узнать учебную погоду на точке выдачи по её номеру."""
    try:
        return await forecast(queries.station(point_id))
    except db.Refusal as exc:
        raise ToolError(str(exc)) from exc


@mcp.prompt()
def riding_weather(point: str) -> str:
    """Погода на точке"""
    return f"Какая сейчас погода на точке №{db.number(int(point))}?"


if __name__ == "__main__":
    db.init()
    mcp.run(transport="streamable-http", host="127.0.0.1", port=int(os.getenv("KRUTI_MCP_PORT", "8001")))
