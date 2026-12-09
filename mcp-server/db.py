import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

BASE = Path(__file__).resolve().parent
DATABASE = Path(os.getenv("RENTAL_DB") or BASE / "rental.sqlite3")


class Refusal(ValueError):
    """Сообщение, которое можно безопасно передать оператору."""


@contextmanager
def connection(write=False):
    db = sqlite3.connect(DATABASE, timeout=5)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys=ON")
        with db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db
    finally:
        db.close()


def init():
    with connection(True) as db:
        db.executescript((BASE / "schema.sql").read_text(encoding="utf-8"))


def number(value: int, maximum=2_147_483_647, label="Номер") -> int:
    if type(value) is not int or not 1 <= value <= maximum:
        raise Refusal(f"{label} — целое число от 1 до {maximum}.")
    return value


def clean(value: str, limit: int, label: str) -> str:
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise Refusal(f"{label} должно содержать от 1 до {limit} символов.")
    return " ".join(value.split())


def vehicle(db, vehicle_id: int):
    row = db.execute("SELECT * FROM fleet WHERE id=?", (number(vehicle_id),)).fetchone()
    if not row:
        raise Refusal("Транспорт не найден. Проверьте инвентарный номер.")
    return row


def active(db, rental_id: int):
    row = db.execute("SELECT * FROM rentals WHERE id=?", (number(rental_id),)).fetchone()
    if not row:
        raise Refusal("Аренда не найдена. Укажите номер аренды, а не транспорта.")
    if row["ended"] is not None:
        raise Refusal("Аренда уже закрыта. Выберите действующую аренду.")
    return row


def charge(started: int, ended: int, price: int) -> int:
    return max(1, (ended - started + 59) // 60) * price


def rent(vehicle_id: int, customer: str, minutes: int) -> str:
    name = clean(customer, 80, "Имя клиента")
    number(minutes, 1440, "Длительность в минутах")
    with connection(True) as db:
        v = vehicle(db, vehicle_id)
        if not v["available"]:
            raise Refusal("Этот транспорт недоступен. Выберите свободный номер в справочнике.")
        cur = db.execute(
            "INSERT INTO rentals(vehicle,customer,started,minutes,price) VALUES(?,?,?,?,?)",
            (vehicle_id, name, int(time.time()), minutes, v["price"]),
        )
        return f"Аренда №{cur.lastrowid} открыта. Транспорт №{vehicle_id}, план {minutes} мин, {minutes * v['price']} ₽."


def extend(rental_id: int, minutes: int) -> str:
    number(minutes, 1440, "Продление в минутах")
    with connection(True) as db:
        row = active(db, rental_id)
        if vehicle(db, row["vehicle"])["state"] != "ok":
            raise Refusal("Обнаружена поломка. Оформите возврат вместо продления.")
        plan = row["minutes"] + minutes
        if plan > 1440:
            raise Refusal(f"Срок не может превышать сутки. Можно добавить до {1440-row['minutes']} мин.")
        db.execute("UPDATE rentals SET minutes=? WHERE id=?", (plan, rental_id))
        return f"Аренда №{rental_id} продлена. Новый срок {plan} мин, по плану {plan * row['price']} ₽."


def finish(rental_id: int) -> str:
    with connection(True) as db:
        row = active(db, rental_id)
        end = max(int(time.time()), row["started"])
        total = charge(row["started"], end, row["price"])
        db.execute("UPDATE rentals SET ended=?, total=? WHERE id=?", (end, total, rental_id))
        info = "Доступен для выдачи." if vehicle(db, row["vehicle"])["available"] else "Ожидает ремонта."
        return f"Аренда №{rental_id} закрыта. К оплате {total} ₽. {info}"
