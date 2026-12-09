import math
import os
import time
import httpx2
from db import Refusal

BASE = os.getenv("WEATHER_URL", "https://mocks.academy.sharapov.biz/open-meteo").rstrip("/")
cache: dict[tuple[str, int], tuple[float, str]] = {}


async def forecast(point: dict) -> str:
    key = (BASE, point["id"])
    if key in cache and cache[key][0] > time.monotonic():
        return cache[key][1]
    try:
        async with httpx2.AsyncClient(timeout=5, headers={"User-Agent": "Kruti-Rental/1.0"}) as client:
            response = await client.get(f"{BASE}/v1/forecast", params={
                "latitude": point["lat"], "longitude": point["lon"],
                "current": "temperature_2m,wind_speed_10m",
            })
            response.raise_for_status()
            data = response.json()
            current = data.get("current") or data["current_weather"]
            temp = float(current.get("temperature_2m", current.get("temperature")))
            wind = float(current.get("wind_speed_10m", current.get("windspeed")))
            if not math.isfinite(temp) or not math.isfinite(wind):
                raise ValueError()
    except httpx2.TimeoutException as exc:
        raise Refusal("Сервис погоды не ответил вовремя. Повторите запрос позже.") from exc
    except httpx2.HTTPStatusError as exc:
        raise Refusal(f"Сервис погоды вернул код {exc.response.status_code}. Попробуйте позже.") from exc
    except httpx2.RequestError as exc:
        raise Refusal("Нет связи с сервисом погоды. Проверьте подключение.") from exc
    except (ValueError, KeyError, TypeError, AttributeError) as exc:
        raise Refusal("Сервис погоды прислал повреждённые данные. Попробуйте позже.") from exc
    result = f"Учебная погода · {point['name']}: {temp:g} °C, ветер {wind:g} км/ч."
    cache[key] = (time.monotonic() + 600, result)
    return result
