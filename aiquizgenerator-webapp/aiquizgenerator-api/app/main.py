from fastapi import FastAPI
from app.auth import router as auth_router



app = FastAPI(title="AI Quiz Generator API")
app.include_router(auth_router)

@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}