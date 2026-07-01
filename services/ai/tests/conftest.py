import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from fastapi import FastAPI
from fastapi.testclient import TestClient


def make_client(router, state: dict) -> TestClient:
    """Mounts a single module's router on a bare FastAPI app with mocked app.state
    attributes, so tests exercise the real decision logic without loading any of the
    actual torch/transformers/ultralytics models."""
    app = FastAPI()
    for key, value in state.items():
        setattr(app.state, key, value)
    app.include_router(router)
    return TestClient(app)
