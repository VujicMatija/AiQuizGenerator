import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.admin import router as admin_router
from app.auth import router as auth_router
from app.materials import router as materials_router
from app.quizzes import router as quizzes_router
from app.student import router as student_router
app = FastAPI(title="AI Quiz Generator API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(student_router)
app.include_router(materials_router)
app.include_router(quizzes_router)
@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}