#!/usr/bin/env python3
"""Run two independent services; Ctrl+C stops both. Build the solution first."""
import os, signal, subprocess, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
processes = []
def cleanup():
    for process in processes:
        if process.poll() is None: process.terminate()
    for process in processes:
        try: process.wait(timeout=8)
        except subprocess.TimeoutExpired: process.kill()
def stop(*_):
    cleanup()
    raise SystemExit(0)
signal.signal(signal.SIGINT, stop)
signal.signal(signal.SIGTERM, stop)
try:
    for name, settings in [
        ('Inventory.Service', {'DataDirectory':str(ROOT/'data/inventory'), 'SeedDemo':'true', 'GrpcPort':'5182', 'HealthPort':'5181'}),
        ('Orders.Service', {'DataDirectory':str(ROOT/'data/orders'), 'InventoryUrl':'http://localhost:5182', 'Port':'5180'})]:
        project = ROOT/'src'/name
        dll = project/'bin/Debug/net10.0'/f'{name}.dll'
        if not dll.exists(): raise SystemExit('Run dotnet build Stockflow.slnx first.')
        processes.append(subprocess.Popen(['dotnet',str(dll)], cwd=project, env={**os.environ,**settings}))
    print('\nStockflow: http://localhost:5180 — Ctrl+C to stop both services.\n', flush=True)
    while all(p.poll() is None for p in processes): time.sleep(.5)
    raise SystemExit(1)
finally:
    cleanup()
