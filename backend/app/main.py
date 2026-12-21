"""
AeroThrust - FastAPI Main Application Entrypoint
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.services.storage_service import StorageService
from app.services.connection_manager import ConnectionManager
from app.routers import control, telemetry, session, sequence


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[INIT] Starting AeroThrust Backend Services...")
    storage = StorageService()
    await storage.start()

    connection_manager = ConnectionManager(storage)

    app.state.storage_service = storage
    app.state.connection_manager = connection_manager

    yield

    print("[SHUTDOWN] Terminating AeroThrust Backend Services...")
    await connection_manager.disconnect()
    await storage.stop()


app = FastAPI(
    title="AeroThrust Backend",
    description="Asynchronous Telemetry & Control Engine for UBC AeroDesign Thrust Stand",
    version="3.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(control.router)
app.include_router(telemetry.router)
app.include_router(session.router)
app.include_router(sequence.router)


@app.get("/health")
async def health_check():
    manager = app.state.connection_manager
    return {
        "status": "healthy",
        "service": "AeroThrust-Core",
        "update_idle": (
            manager.transport is None
            and not manager.sequence_service.is_running
            and app.state.storage_service.active_run_id is None
        ),
    }