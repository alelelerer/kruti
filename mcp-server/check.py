"""Приёмка на работающем MCP без изменения операторских записей."""
import asyncio
import json
import os
import httpx2
from dotenv import load_dotenv
from mcp.client.session import ClientSession
from mcp.client.streamable_http import streamable_http_client

load_dotenv()
URL = "http://127.0.0.1:8000/mcp"


async def main():
    async with httpx2.AsyncClient(timeout=12) as http:
        for headers in [{}, {"Authorization": "Bearer invalid"}]:
            assert (await http.post(URL, headers=headers, json={})).status_code == 401
        http.headers["Authorization"] = "Bearer " + os.environ["MCP_TOKEN"]
        async with streamable_http_client(URL, http_client=http) as streams:
            async with ClientSession(*streams) as client:
                await client.initialize()
                assert len((await client.list_tools()).tools) == 9
                assert len((await client.list_resources()).resources) >= 2
                assert (await client.list_resource_templates()).resource_templates
                assert (await client.get_prompt("free_at", arguments={"point": "1"})).messages
                async def read(path):
                    res = await client.read_resource("rental://desk/" + path)
                    return json.loads(res.contents[0].text)
                ref = await read("reference")
                assert sum(p["free"] for p in ref["points"]) == sum(v["available"] for v in ref["fleet"])
                rows = await read("rentals")
                if rows:
                    assert (await read(f"rentals/{rows[0]['id']}"))["id"] == rows[0]["id"]
                assert not (await client.call_tool("availability", arguments={"minutes": 30})).is_error
                assert (await client.call_tool("availability", arguments={"minutes": -1})).is_error
                result = await client.call_tool("weather", arguments={"point_id": 1})
                print("Погода:", result.content[0].text)
                if "/_fault/" in os.getenv("WEATHER_URL", ""):
                    assert result.is_error
                elif result.is_error:
                    print("ВНИМАНИЕ: обычную выдачу погоды проверить не удалось.")
                print("OK: авторизация, ресурсы, промпт, вызов и отказ")


if __name__ == "__main__":
    asyncio.run(main())
