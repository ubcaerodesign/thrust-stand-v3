"""
AeroThrust - Backend Configuration & Safety Limits
"""

import sys
import tempfile
from pathlib import Path

# Paths: Use a user-writable directory when frozen (PyInstaller), or project root in dev
if getattr(sys, "frozen", False):
    # Keep existing sessions and exports in place for upgrades.
    legacy = Path.home() / "AeroThrust_V3"
    user_base = legacy if legacy.is_dir() else Path.home() / "AeroThrust"
    try:
        user_base.mkdir(parents=True, exist_ok=True)
        BASE_DIR = user_base
    except Exception:
        BASE_DIR = Path(tempfile.gettempdir()) / user_base.name
else:
    # Resolve 4 levels up from backend/app/core/config.py -> Project Root
    BASE_DIR = Path(__file__).resolve().parent.parent.parent.parent

DATA_DIR = BASE_DIR / "data"
EXPORTS_DIR = BASE_DIR / "exports"

# Ensure runtime directories exist
DATA_DIR.mkdir(parents=True, exist_ok=True)
EXPORTS_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_PATH = DATA_DIR / "aerothrust.db"

# Network & Server
API_HOST = "127.0.0.1"
API_PORT = 8010

# Hardware & Simulation Defaults
SIMULATOR_HOST = "127.0.0.1"
SIMULATOR_PORT = 8765
DEFAULT_SERIAL_BAUD = 115200

# Safety & Timing Parameters
HEARTBEAT_INTERVAL_SEC = 0.100       # Send keep-alive every 100ms
WATCHDOG_TIMEOUT_SEC = 0.250         # Stand triggers failsafe if no ping for 250ms
STORAGE_FLUSH_INTERVAL_SEC = 0.200   # Flush batched samples to SQLite every 200ms

# Default Safety Tripwires & Limiter Thresholds
DEFAULT_SOFT_CURRENT_AMPS = 40.0     # Roll back throttle if sustained above 40A
DEFAULT_MAX_CURRENT_AMPS = 55.0      # Hard cutoff above 55A to protect ESC
SOFT_LIMIT_ENABLED_DEFAULT = True    # Enable soft rollback by default
CURRENT_SPIKE_TIME_HARD_SEC = 0.080  # 80ms persistence for hard cut (filters inrush spikes)
CURRENT_SPIKE_TIME_SOFT_SEC = 0.060  # 60ms persistence before scaling back throttle
DEFAULT_MIN_VOLTAGE_3S = 9.9         # 3.3V/cell cutoff for Micro Class 3S LiPo
DEFAULT_MIN_VOLTAGE_4S = 13.2        # 3.3V/cell cutoff for Advanced Class 4S LiPo
DEFAULT_MIN_VOLTAGE_6S = 19.8        # 3.3V/cell cutoff for 6S LiPo