from fastapi import FastAPI, HTTPException, status, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
from bson import ObjectId
from datetime import datetime
import bcrypt
import os
import re
import certifi
import smtplib
from email.message import EmailMessage
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MONGO_URI = os.getenv("MONGO_URI")
if not MONGO_URI:
    raise RuntimeError("No se encontró la variable MONGO_URI en el archivo .env")

SMTP_USER = os.getenv("SMTP_USER")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")

client = AsyncIOMotorClient(MONGO_URI, tlsCAFile=certifi.where())
db = client.habilit_db

class ReporteInput(BaseModel):
    alumno: str
    edad: int
    fecha: str
    institucion: str = ""
    grado: str = ""
    nombreEncargado: str = ""
    parentescoEncargado: str = ""
    correoEncargado: str
    telefonoEncargado: str
    carnet: str
    tutor: str
    cursos: List[str]
    observaciones: str
    comentarios: str
    recomendaciones: str
    criterios: Dict[str, int]

class ReporteCreate(ReporteInput):
    creadoPor: str

class Reporte(ReporteInput):
    id: str
    creadoPor: str
    creadoEn: str

class LoginRequest(BaseModel):
    usuario: str
    password: str

class AutorizarAccionRequest(BaseModel):
    password: str
    accion: str
    reporte_id: Optional[str] = None

@app.get("/")
def inicio():
    return {"mensaje": "El backend de HabiliT con FastAPI y MongoDB Atlas está activo y funcionando correctamente."}

@app.post("/api/login")
async def login(datos: LoginRequest):
    usuario_ingresado = datos.usuario.strip()
    regex_usuario = re.compile(f"^{re.escape(usuario_ingresado)}$", re.IGNORECASE)
    usuario_db = await db.usuarios.find_one({"usuario": regex_usuario})

    if not usuario_db:
        print(f"[LOGIN] Usuario no encontrado en BD para: '{usuario_ingresado}'")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario no encontrado"
        )

    hash_en_db = str(usuario_db.get("password", "")).strip()
    pass_recibida = str(datos.password).strip()

    print(f"🔍 [LOGIN] Usuario encontrado: {usuario_db.get('nombreReal')}")
    print(f"    -> Hash en BD (largo {len(hash_en_db)}): {repr(hash_en_db)}")
    print(f"    -> Pass Recibida (largo {len(pass_recibida)}): {repr(pass_recibida)}")

    if not hash_en_db:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Contraseña incorrecta"
        )

    try:
        coincide = bcrypt.checkpw(
            pass_recibida.encode("utf-8"),
            hash_en_db.encode("utf-8")
        )
    except ValueError as e:
        print(f"[LOGIN] ValueError en bcrypt.checkpw: {e}")
        coincide = False

    if not coincide:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Contraseña incorrecta"
        )

    return {"ok": True, "usuario": usuario_db.get("nombreReal")}

@app.post("/api/autorizar-accion")
async def autorizar_accion(datos: AutorizarAccionRequest):
    accion_solicitada = datos.accion.strip().lower()
    password_recibida = str(datos.password).strip()

    print(f"[AUTH] accion_solicitada={repr(accion_solicitada)} | pass_len={len(password_recibida)}")

    if not password_recibida:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debe ingresar la clave de autorización"
        )

    coincidencias_filtro = await db.claves_auth.count_documents({
        "activa": True,
        "acciones_permitidas": accion_solicitada
    })
    print(f"[AUTH] docs_que_cumplen_filtro={coincidencias_filtro}")

    cursor = db.claves_auth.find({
        "activa": True,
        "acciones_permitidas": accion_solicitada
    })

    async for clave_doc in cursor:
        hash_en_bd = str(clave_doc.get("password_hash", "")).strip()
        print(f"[AUTH] doc_id={clave_doc.get('_id')} | hash_len={len(hash_en_bd)} | hash_prefix={hash_en_bd[:7]} | hash_full={repr(hash_en_bd)}")
        if not hash_en_bd:
            continue

        try:
            coincide = bcrypt.checkpw(
                password_recibida.encode("utf-8"),
                hash_en_bd.encode("utf-8")
            )
        except ValueError as e:
            print(f"[AUTH] ValueError en bcrypt.checkpw: {e}")
            coincide = False

        print(f"[AUTH] coincide={coincide}")
        if coincide:
            return {
                "ok": True,
                "autorizado": True,
                "accion": accion_solicitada,
                "llave": clave_doc.get("nombre", "Autorizada")
            }

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Clave de autorización incorrecta o sin permisos para esta acción"
    )

@app.get("/api/reportes", response_model=List[Reporte])
async def listar_reportes():
    reportes = []
    cursor = db.reportes.find({})
    async for documento in cursor:
        documento["id"] = str(documento["_id"])
        del documento["_id"]
        reportes.append(documento)
    return reportes

@app.post("/api/reportes", response_model=Reporte)
async def crear_reporte(datos: ReporteCreate):
    nuevo_reporte = datos.dict()
    nuevo_reporte["creadoEn"] = datetime.utcnow().isoformat() + "Z"

    resultado = await db.reportes.insert_one(nuevo_reporte)
    nuevo_reporte["id"] = str(resultado.inserted_id)

    if "_id" in nuevo_reporte:
        del nuevo_reporte["_id"]

    return nuevo_reporte

@app.put("/api/reportes/{reporte_id}", response_model=Reporte)
async def actualizar_reporte(reporte_id: str, datos: ReporteInput):
    if not ObjectId.is_valid(reporte_id):
        raise HTTPException(status_code=400, detail="ID de reporte inválido")

    actualizacion = datos.dict()
    resultado = await db.reportes.find_one_and_update(
        {"_id": ObjectId(reporte_id)},
        {"$set": actualizacion},
        return_document=True
    )

    if not resultado:
        raise HTTPException(status_code=404, detail="Reporte no encontrado")

    resultado["id"] = str(resultado["_id"])
    del resultado["_id"]
    return resultado

@app.delete("/api/reportes/{reporte_id}")
async def eliminar_reporte(reporte_id: str):
    if not ObjectId.is_valid(reporte_id):
        raise HTTPException(status_code=400, detail="ID de reporte inválido")

    resultado = await db.reportes.delete_one({"_id": ObjectId(reporte_id)})
    if resultado.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Reporte no encontrado")

    return {"mensaje": "Reporte eliminado con éxito"}

@app.post("/api/reportes/{reporte_id}/enviar-correo")
async def enviar_reporte_correo(
    reporte_id: str,
    archivo_pdf: UploadFile = File(...)
):
    if not SMTP_USER or not SMTP_PASSWORD:
        raise HTTPException(status_code=500, detail="Credenciales SMTP no configuradas en el servidor")

    if not ObjectId.is_valid(reporte_id):
        raise HTTPException(status_code=400, detail="ID de reporte inválido")

    reporte = await db.reportes.find_one({"_id": ObjectId(reporte_id)})
    if not reporte:
        raise HTTPException(status_code=404, detail="Reporte no encontrado")

    correo_destino = reporte.get("correoEncargado", "").strip()
    if not correo_destino:
        raise HTTPException(status_code=400, detail="El reporte no tiene un correo de encargado registrado")

    alumno = reporte.get("alumno", "Alumno")
    encargado = reporte.get("nombreEncargado", "Encargado/a")
    fecha = reporte.get("fecha", "")
    institucion = reporte.get("institucion", "")

    contenido_pdf = await archivo_pdf.read()
    nombre_archivo = f"Reporte_{alumno.replace(' ', '_')}_{fecha}.pdf"

    msg = EmailMessage()
    msg["Subject"] = f"Reporte de Seguimiento - {alumno} ({fecha})"
    msg["From"] = f"Sistema HabiliT <{SMTP_USER}>"
    msg["To"] = correo_destino

    msg.set_content(
        f"Estimado/a {encargado},\n\n"
        f"Adjunto encontrará el reporte de seguimiento de {alumno} ({institucion}) correspondiente a la fecha {fecha}.\n\n"
        f"Atentamente,\nEquipo HabiliT"
    )

    msg.add_alternative(
        f"""
        <div style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;">
            <h2 style="color: #0f4c5c;">Reporte de Seguimiento</h2>
            <p>Estimado/a <strong>{encargado}</strong>,</p>
            <p>Adjunto a este correo encontrará el reporte de seguimiento correspondiente a <strong>{alumno}</strong> ({institucion}), con fecha <strong>{fecha}</strong>.</p>
            <p>Atentamente,<br><strong>Equipo HabiliT</strong></p>
        </div>
        """,
        subtype="html"
    )

    msg.add_attachment(
        contenido_pdf,
        maintype="application",
        subtype="pdf",
        filename=nombre_archivo
    )

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as smtp:
            smtp.login(SMTP_USER, SMTP_PASSWORD)
            smtp.send_message(msg)
        return {"ok": True, "mensaje": f"Reporte enviado correctamente a {correo_destino}"}
    except Exception as e:
        print(f"Error SMTP al enviar correo: {e}")
        raise HTTPException(status_code=500, detail="No se pudo enviar el correo electrónico")