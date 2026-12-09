from db import Refusal, clean, connection, vehicle


def report(vehicle_id: int, issue: str) -> str:
    description = clean(issue, 180, "Описание поломки")
    with connection(True) as db:
        if vehicle(db, vehicle_id)["state"] != "ok":
            raise Refusal("Поломка уже отмечена. Проверьте статус ремонта.")
        db.execute("UPDATE vehicles SET state='broken',issue=? WHERE id=?", (description, vehicle_id))
        return f"Поломка №{vehicle_id} отмечена. Выдача заблокирована."


def repair(vehicle_id: int, complete: bool) -> str:
    with connection(True) as db:
        v = vehicle(db, vehicle_id)
        if v["rental"] is not None:
            raise Refusal(f"Сначала оформите возврат по аренде №{v['rental']}.")
        if complete:
            if v["state"] != "repair":
                raise Refusal("Транспорт не в ремонте. Уточните номер.")
            db.execute("UPDATE vehicles SET state='ok',issue='' WHERE id=?", (vehicle_id,))
            return f"Ремонт завершён. №{vehicle_id} снова доступен."
        if v["state"] != "broken":
            raise Refusal("Передать в ремонт можно только транспорт с отмеченной поломкой.")
        db.execute("UPDATE vehicles SET state='repair' WHERE id=?", (vehicle_id,))
        return f"Транспорт №{vehicle_id} передан в ремонт."
