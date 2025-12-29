
from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Optional
import os
import time
import shutil
from pathlib import Path
import logging
from datetime import datetime

from preprocessor import ImagePreprocessor
from ocr_engine import HindiOCREngine
from database import Database
from utils import (
    ensure_directories, is_image_file, get_export_path,
    export_to_json, export_to_excel, export_to_pdf
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Hindi OCR API",
    description="OCR system for Hindi government documents",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ensure_directories()

preprocessor = ImagePreprocessor()
ocr_engine = HindiOCREngine(use_paddle=True)
db = Database()

static_path = Path("static")
if static_path.exists():
    app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
async def root():
    return {
        "message": "Hindi OCR API",
        "version": "1.0.0",
        "features": [
            "Hindi text recognition",
            "Document preprocessing",
            "Batch processing",
            "Multiple export formats",
            "Real-time processing"
        ],
        "endpoints": {
            "docs": "/docs",
            "upload": "/api/upload",
            "batch_upload": "/api/batch-upload",
            "results": "/api/results",
            "export": "/api/export/{id}",
            "stats": "/api/stats"
        }
    }


@app.get("/api/stats")
async def get_stats():
    try:
        results = db.get_all_results(limit=1000)
        if results:
            total_processed = len(results)
            avg_confidence = sum(r.confidence for r in results if r.confidence) / total_processed if total_processed > 0 else 0
            total_words = sum(r.word_count for r in results if r.word_count) or 0
            
            return {
                "success": True,
                "stats": {
                    "total_processed": total_processed,
                    "avg_confidence": round(avg_confidence, 2),
                    "total_words": total_words,
                    "documents_today": len([r for r in results if r.created_at and (datetime.now() - r.created_at).days == 0])
                }
            }
        else:
            return {
                "success": True,
                "stats": {
                    "total_processed": 0,
                    "avg_confidence": 0,
                    "total_words": 0,
                    "documents_today": 0
                }
            }
    except Exception as e:
        logger.error(f"Error getting stats: {e}")
        return {
            "success": True,
            "stats": {
                "total_processed": 0,
                "avg_confidence": 0,
                "total_words": 0,
                "documents_today": 0
            }
        }


@app.post("/api/upload")
async def upload_document(
    file: UploadFile = File(...),
    document_type: str = Form("general"),
    enhance: bool = Form(True),
    ocr_method: str = Form("auto")
):
    if not is_image_file(file.filename):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    start_time = time.time()
    
    try:
        upload_path = f"uploads/{file.filename}"
        with open(upload_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        logger.info(f"Processing file: {file.filename}")
        
        processed_image = preprocessor.preprocess(upload_path, enhance=enhance)
        
        processed_path = f"processed/processed_{file.filename}"
        preprocessor.save_preprocessed(processed_image, processed_path)
        
        ocr_result = ocr_engine.extract_text(processed_path, method=ocr_method)
        
        structured_data = ocr_engine.extract_structured_data(
            ocr_result['text'],
            document_type=document_type
        )
        
        processing_time = time.time() - start_time
        
        result_id = db.save_result(
            filename=file.filename,
            extracted_text=ocr_result['text'],
            confidence=ocr_result['confidence'],
            ocr_method=ocr_result.get('method', ocr_method),
            word_count=ocr_result['word_count'],
            document_type=document_type,
            original_path=upload_path,
            processed_path=processed_path,
            structured_data=structured_data,
            processing_time=processing_time
        )
        
        return {
            "success": True,
            "result_id": result_id,
            "filename": file.filename,
            "extracted_text": ocr_result['text'],
            "confidence": ocr_result['confidence'],
            "ocr_method": ocr_result.get('method', ocr_method),
            "word_count": ocr_result['word_count'],
            "document_type": document_type,
            "structured_data": structured_data,
            "processing_time": round(processing_time, 2)
        }
    
    except Exception as e:
        logger.error(f"Error processing file: {e}")
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")


@app.post("/api/batch-upload")
async def batch_upload(
    files: List[UploadFile] = File(...),
    document_type: str = Form("general"),
    enhance: bool = Form(True),
    ocr_method: str = Form("auto")
):
    results = []
    errors = []
    
    for file in files:
        if not is_image_file(file.filename):
            errors.append({
                "filename": file.filename,
                "error": "File must be an image"
            })
            continue
        
        try:
            result = await upload_document(file, document_type, enhance, ocr_method)
            results.append(result)
        except Exception as e:
            errors.append({
                "filename": file.filename,
                "error": str(e)
            })
    
    return {
        "success": True,
        "processed": len(results),
        "failed": len(errors),
        "results": results,
        "errors": errors
    }


@app.get("/api/results")
async def get_results(limit: int = 100, offset: int = 0):
    results = db.get_all_results(limit=limit, offset=offset)
    return {
        "success": True,
        "count": len(results),
        "results": [result.to_dict() for result in results]
    }


@app.get("/api/results/{result_id}")
async def get_result(result_id: int):
    result = db.get_result(result_id)
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")
    
    return {
        "success": True,
        "result": result.to_dict()
    }


@app.get("/api/export/{result_id}")
async def export_result(
    result_id: int,
    format: str = "json"
):
    result = db.get_result(result_id)
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")
    
    result_dict = result.to_dict()
    
    if format == "json":
        output_path = get_export_path(result_id, "json")
        export_to_json(result_dict, output_path)
        return FileResponse(
            output_path,
            media_type="application/json",
            filename=f"result_{result_id}.json"
        )
    
    elif format == "excel":
        output_path = get_export_path(result_id, "xlsx")
        export_to_excel(result_dict, output_path)
        return FileResponse(
            output_path,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename=f"result_{result_id}.xlsx"
        )
    
    elif format == "pdf":
        output_path = get_export_path(result_id, "pdf")
        export_to_pdf(result_dict, output_path)
        return FileResponse(
            output_path,
            media_type="application/pdf",
            filename=f"result_{result_id}.pdf"
        )
    
    elif format == "txt":
        output_path = get_export_path(result_id, "txt")
        with open(output_path, 'w', encoding='utf-8') as f:
            f.write(result_dict['extracted_text'])
        return FileResponse(
            output_path,
            media_type="text/plain",
            filename=f"result_{result_id}.txt"
        )
    
    else:
        raise HTTPException(status_code=400, detail="Invalid format. Use: json, excel, pdf, txt")


@app.delete("/api/results/{result_id}")
async def delete_result(result_id: int):
    success = db.delete_result(result_id)
    if not success:
        raise HTTPException(status_code=404, detail="Result not found")
    
    return {"success": True, "message": "Result deleted"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
