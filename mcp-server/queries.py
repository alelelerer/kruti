import time
from db import connection, charge, number, Refusal

DETAIL = """SELECT a.*, f.title, f.station, f.state, f.issue
            FROM rentals a JOIN fleet f ON f.id=a.vehicle"""


def summary(row):
    item = dict(row)
    item["due"] = row["started"] + row["minutes"] * 60
    item["amount"] = row["total"] or charge(row["started"], int(time.time()), row["price"])
    return item


def rentals() -> list[dict]:
    with connection() as db:
        return [summary(r) for r in db.execute(DETAIL + " ORDER BY a.ended IS NULL DESC,a.id DESC LIMIT 100")]


def detail(rental_id: int) -> dict:
    with connection() as db:
        row = db.execute(DETAIL + " WHERE a.id=?", (number(rental_id),)).fetchone()
        if not row:
            raise Refusal("Аренда не найдена. Проверьте номер.")
        return summary(row)


def reference() -> dict:
    with connection() as db:
        return {
            "points": [dict(p) for p in db.execute("""
                SELECT p.*, count(f.id) AS size, coalesce(sum(f.available),0) AS free,
                  count(CASE WHEN f.available AND f.kind='bike' THEN 1 END) AS bikes,
                  count(CASE WHEN f.available AND f.kind='scooter' THEN 1 END) AS scooters
                FROM points p LEFT JOIN fleet f ON p.id=f.point GROUP BY p.id ORDER BY p.id LIMIT 30""")],
            "rates": [dict(r) for r in db.execute("SELECT * FROM rates ORDER BY price LIMIT 10")],
            "fleet": [dict(v) for v in db.execute("SELECT * FROM fleet ORDER BY id LIMIT 200")],
        }


def station(point_id: int) -> dict:
    with connection() as db:
        row = db.execute("SELECT * FROM points WHERE id=?", (number(point_id),)).fetchone()
        if not row:
            raise Refusal("Нет такой точки. Уточните номер в справочнике.")
        return dict(row)


def availability(point_id: int, minutes: int) -> str:
    number(minutes, 1440, "Длительность в минутах")
    if point_id != 0:
        station(point_id)
    ref = reference()
    lines = []
    for p in ref["points"]:
        if point_id and p["id"] != point_id:
            continue
        lines.append(f"Точка №{p['id']} {p['name']}. Свободно {p['free']} из {p['size']}.")
        for r in ref["rates"]:
            ids = [str(v["id"]) for v in ref["fleet"]
                   if v["available"] and v["point"] == p["id"] and v["kind"] == r["kind"]]
            lines.append(f"{r['title']}, {r['price']} ₽/мин, за {minutes} мин {r['price']*minutes} ₽. "
                         f"Свободно {len(ids)}: {', '.join(ids[:20]) or 'нет свободных номеров'}.")
    return "\n".join(lines)
