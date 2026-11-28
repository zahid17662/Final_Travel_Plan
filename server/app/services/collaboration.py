import json
import logging
from typing import Dict, List, Set
from fastapi import WebSocket

logger = logging.getLogger("collaboration")

class ConnectionManager:
    def __init__(self):
        # Maps trip_id -> set of active WebSockets
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        # Maps websocket -> user dict
        self.user_registry: Dict[WebSocket, dict] = {}

    async def connect(self, trip_id: str, websocket: WebSocket, user_info: dict, subprotocol: str | None = None):
        await websocket.accept(subprotocol=subprotocol)
        if trip_id not in self.active_connections:
            self.active_connections[trip_id] = set()
        self.active_connections[trip_id].add(websocket)
        self.user_registry[websocket] = user_info

        # Broadcast user_joined
        await self.broadcast(
            trip_id,
            {
                "type": "user_joined",
                "user": user_info,
                "online_count": len(self.active_connections[trip_id]),
            },
            exclude=websocket,
        )

    def disconnect(self, trip_id: str, websocket: WebSocket):
        if trip_id in self.active_connections and websocket in self.active_connections[trip_id]:
            self.active_connections[trip_id].remove(websocket)
            if not self.active_connections[trip_id]:
                del self.active_connections[trip_id]
        
        user_info = self.user_registry.pop(websocket, None)
        return user_info

    async def broadcast(self, trip_id: str, message: dict, exclude: WebSocket = None):
        if trip_id not in self.active_connections:
            return
        
        dead_sockets = []
        payload = json.dumps(message)
        for connection in list(self.active_connections[trip_id]):
            if connection == exclude:
                continue
            try:
                await connection.send_text(payload)
            except Exception:
                dead_sockets.append(connection)

        for dead in dead_sockets:
            self.disconnect(trip_id, dead)


collab_manager = ConnectionManager()
