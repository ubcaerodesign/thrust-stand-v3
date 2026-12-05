"""
AeroThrust V3 - Motor Control & Hardware Routing Endpoints
"""

import serial.tools.list_ports
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/control", tags=["Control"])


class ConnectRequest(BaseModel):
    mode: str = Field(..., example="simulator", description="'simulator', 'serial', or 'legacy_serial'")
    port: str = Field("COM3", description="Serial port if mode is 'serial' or 'legacy_serial'")
    baudrate: int = Field(115200, description="Baud rate for serial")


class ThrottleRequest(BaseModel):
    throttle_pct: float = Field(..., ge=0.0, le=100.0, description="Throttle percentage (0-100%)")
    mode: str = Field("dshot", description="'dshot' or 'pwm'")


class TareRequest(BaseModel):
    mask: int = Field(0x0F, description="Channel bitmask (0x01=Ch1, 0x02=Ch2, 0x0F=All)")


class CurrentLimitsRequest(BaseModel):
    soft_current_a: float = Field(..., gt=0.0, le=150.0, description="Soft current limit in Amps (scales back throttle)")
    hard_current_a: float = Field(..., gt=0.0, le=150.0, description="Hard current limit in Amps (triggers E-Stop)")
    soft_limit_enabled: bool = Field(True, description="Enable or disable soft throttle scale-back")


class SimConfigRequest(BaseModel):
    max_rpm: float = Field(16500.0, ge=100.0, le=100000.0)
    max_thrust_g: float = Field(2400.0, ge=10.0, le=50000.0)
    max_torque_g: float = Field(180.0, ge=0.0, le=10000.0)
    idle_current_a: float = Field(0.8, ge=0.0, le=50.0)
    max_current_a: float = Field(38.0, ge=0.5, le=200.0)
    battery_v_open_circuit: float = Field(16.8, ge=3.0, le=60.0)
    battery_internal_r: float = Field(0.028, ge=0.0, le=2.0)
    battery_capacity_mah: float = Field(2200.0, ge=100.0, le=50000.0)


@router.get("/ports")
async def list_serial_ports():
    try:
        ports = [p.device for p in serial.tools.list_ports.comports()]
    except Exception:
        ports = []
    return {"ports": ports}


@router.post("/connect")
async def connect_hardware(req: ConnectRequest, request: Request):
    manager = request.app.state.connection_manager
    if req.mode == "simulator":
        success = await manager.connect_simulator()
    elif req.mode == "serial":
        success = await manager.connect_serial(req.port, req.baudrate)
    elif req.mode == "legacy_serial":
        baud = req.baudrate if req.baudrate != 115200 else 9600
        success = await manager.connect_legacy_serial(req.port, baud)
    else:
        raise HTTPException(status_code=400, detail="Invalid mode. Must be 'simulator', 'serial', or 'legacy_serial'")

    if not success:
        raise HTTPException(status_code=500, detail=f"Failed to connect to {req.mode}")
    return {"status": "connected", "mode": req.mode}


@router.post("/disconnect")
async def disconnect_hardware(request: Request):
    manager = request.app.state.connection_manager
    await manager.disconnect()
    return {"status": "disconnected"}


@router.post("/throttle")
async def set_throttle(req: ThrottleRequest, request: Request):
    manager = request.app.state.connection_manager
    protocol_mode = 0x01 if req.mode.lower() == "dshot" else 0x00
    success = await manager.set_throttle(req.throttle_pct, protocol_mode)
    if not success:
        raise HTTPException(status_code=400, detail="Failed to command throttle. Is stand connected and E-Stop cleared?")
    return {"status": "ok", "throttle_pct": req.throttle_pct}


@router.post("/estop")
async def trigger_emergency_stop(request: Request):
    manager = request.app.state.connection_manager
    await manager.trigger_estop()
    return {"status": "emergency_stop_triggered"}


@router.post("/tare")
async def tare_load_cells(req: TareRequest, request: Request):
    manager = request.app.state.connection_manager
    success = await manager.tare(req.mask)
    if not success:
        raise HTTPException(status_code=400, detail="Failed to command tare.")
    return {"status": "ok", "tared_mask": hex(req.mask)}


@router.get("/limits")
async def get_current_limits(request: Request):
    manager = request.app.state.connection_manager
    return manager.get_current_limits()


@router.post("/limits")
async def set_current_limits(req: CurrentLimitsRequest, request: Request):
    manager = request.app.state.connection_manager
    if req.soft_current_a >= req.hard_current_a:
        raise HTTPException(status_code=400, detail="Soft limit must be strictly less than hard cutoff limit.")

    manager.set_current_limits(req.soft_current_a, req.hard_current_a, req.soft_limit_enabled)
    return {"status": "ok", "limits": manager.get_current_limits()}


@router.get("/sim-config")
async def get_sim_config(request: Request):
    manager = request.app.state.connection_manager
    return manager.get_sim_config()


@router.post("/sim-config")
async def set_sim_config(req: SimConfigRequest, request: Request):
    manager = request.app.state.connection_manager
    if req.max_current_a < req.idle_current_a:
        raise HTTPException(status_code=400, detail="Peak current must be greater than or equal to idle current.")

    await manager.set_sim_config(req.model_dump())
    return {"status": "ok", "config": manager.get_sim_config()}