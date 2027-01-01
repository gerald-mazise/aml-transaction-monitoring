"""
AML ProtoType — FastAPI server
Serves the ML pipeline, transactions, explanations, network, insights, reports.
"""

import os
import io
import tempfile
from contextlib import asynccontextmanager

from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

import pipeline

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BACKEND_DIR)
FRONTEND_DIST = os.path.join(PROJECT_DIR, "frontend", "dist")
INDEX_HTML = os.path.join(FRONTEND_DIST, "index.html")

STATE = {"data": None, "ready": False, "error": None}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Build pipeline at startup (cached artifacts make restarts instant)
    try:
        STATE["data"] = pipeline.build_from_csv()
        STATE["ready"] = True
        print("[API] Pipeline ready.")
    except Exception as e:
        STATE["error"] = str(e)
        print(f"[API] Startup error: {e}")
    yield


app = FastAPI(title="AML ProtoType API", version="1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def require_state():
    if not STATE["ready"] or STATE["data"] is None:
        raise HTTPException(status_code=503, detail=STATE["error"] or "Pipeline not ready")
    return STATE["data"]


@app.get("/api/health")
def health():
    return {"ready": STATE["ready"], "error": STATE["error"]}


@app.get("/api/overview")
def overview(threshold: int = Query(60, ge=0, le=100)):
    state = require_state()
    return pipeline.get_overview(state, threshold)


@app.get("/api/transactions")
def transactions(
    threshold: int = Query(60, ge=0, le=100),
    page: int = Query(1, ge=1),
    size: int = Query(25, ge=1, le=200),
    search: str = "",
    severity: str = "All",
    detection_source: str = "Any",
):
    state = require_state()
    return pipeline.get_transactions(
        state, threshold, page, size, search, severity, detection_source
    )


@app.get("/api/transactions/{index}")
def transaction(index: int):
    state = require_state()
    try:
        return pipeline.get_transaction(state, index)
    except KeyError:
        raise HTTPException(status_code=404, detail="Transaction not found")


@app.get("/api/explain/{index}")
def explain(index: int):
    state = require_state()
    try:
        return pipeline.get_explanation(state, index)
    except KeyError:
        raise HTTPException(status_code=404, detail="Transaction not found")


@app.get("/api/network")
def network(threshold: int = Query(60, ge=0, le=100), limit: int = Query(250, ge=1, le=1000)):
    state = require_state()
    return pipeline.get_network(state, threshold, limit)


@app.get("/api/insights")
def insights(threshold: int = Query(60, ge=0, le=100)):
    state = require_state()
    return pipeline.get_insights(state, threshold)


@app.get("/api/comparison")
def comparison(ml_threshold: float = Query(0.5, ge=0.0, le=1.0)):
    state = require_state()
    return pipeline.get_comparison(state, ml_threshold)


@app.get("/api/report/{index}")
def report(index: int, notes: str = ""):
    state = require_state()
    try:
        pdf_bytes = pipeline.generate_report_pdf(state, index, notes)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=AML_Report_{index}.pdf"},
        )
    except KeyError:
        raise HTTPException(status_code=404, detail="Transaction not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/upload")
async def upload(file: UploadFile = File(...)):
    """Upload a new CSV, retrain, and replace the active dataset."""
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a .csv file")

    tmp_dir = tempfile.gettempdir()
    tmp_path = os.path.join(tmp_dir, f"aml_upload_{file.filename}")
    content = await file.read()
    with open(tmp_path, "wb") as f:
        f.write(content)

    try:
        STATE["ready"] = False
        STATE["data"] = pipeline.build_from_csv(csv_path=tmp_path, force=True)
        STATE["ready"] = True
        return {"ok": True, "source": file.filename, "total": int(len(STATE["data"]["df"]))}
    except Exception as e:
        STATE["error"] = str(e)
        raise HTTPException(status_code=400, detail=f"Upload failed: {e}")


# ----------------------------------------------------------------------
# Serve the built React SPA (single-server, one-click launch)
# ----------------------------------------------------------------------
if os.path.isdir(os.path.join(FRONTEND_DIST, "assets")):
    app.mount(
        "/assets",
        StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")),
        name="assets",
    )


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    # Never shadow the API
    if full_path.startswith("api"):
        raise HTTPException(status_code=404, detail="Not found")
    # Serve real files (favicon, etc.) if they exist
    candidate = os.path.join(FRONTEND_DIST, full_path)
    if full_path and os.path.isfile(candidate):
        return FileResponse(candidate)
    if os.path.isfile(INDEX_HTML):
        return FileResponse(INDEX_HTML)
    raise HTTPException(
        status_code=404,
        detail="Frontend not built. Run 'npm run build' in the frontend folder.",
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)
