try:
    from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, Text
    from sqlalchemy.types import JSON
    from sqlalchemy.ext.declarative import declarative_base
    from sqlalchemy.orm import sessionmaker
    SQLALCHEMY_AVAILABLE = True
except ImportError:
    SQLALCHEMY_AVAILABLE = False
    class declarative_base:
        pass
    def Column(*args, **kwargs):
        return None
    Integer = String = Float = DateTime = Text = None
    class JSON:
        pass

from datetime import datetime
from typing import Optional, List, Dict
import json
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

if SQLALCHEMY_AVAILABLE:
    Base = declarative_base()
    
    class OCRResult(Base):
        __tablename__ = 'ocr_results'
        
        id = Column(Integer, primary_key=True, index=True)
        filename = Column(String, nullable=False)
        document_type = Column(String, default='general')
        original_path = Column(String)
        processed_path = Column(String)
        extracted_text = Column(Text)
        confidence = Column(Float)
        ocr_method = Column(String)
        word_count = Column(Integer)
        structured_data = Column(JSON)
        created_at = Column(DateTime, default=datetime.utcnow)
        processing_time = Column(Float)
        
        def to_dict(self) -> Dict:
            return {
                'id': self.id,
                'filename': self.filename,
                'document_type': self.document_type,
                'extracted_text': self.extracted_text,
                'confidence': self.confidence,
                'ocr_method': self.ocr_method,
                'word_count': self.word_count,
                'structured_data': self.structured_data,
                'created_at': self.created_at.isoformat() if self.created_at else None,
                'processing_time': self.processing_time
            }
else:
    class Base:
        pass
    
    class OCRResult:
        pass


class Database:
    
    def __init__(self, db_path: str = "ocr_results.db"):
        if not SQLALCHEMY_AVAILABLE:
            logger.warning("Database disabled - SQLAlchemy not installed. Install with: pip install sqlalchemy")
            self.enabled = False
            return
        
        self.enabled = True
        self.engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
        Base.metadata.create_all(bind=self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
    
    def get_session(self):
        if not self.enabled:
            return None
        return self.SessionLocal()
    
    def save_result(
        self,
        filename: str,
        extracted_text: str,
        confidence: float,
        ocr_method: str,
        word_count: int,
        document_type: str = 'general',
        original_path: Optional[str] = None,
        processed_path: Optional[str] = None,
        structured_data: Optional[Dict] = None,
        processing_time: Optional[float] = None
    ) -> int:
        if not self.enabled:
            import time
            return int(time.time())
        
        session = self.get_session()
        try:
            result = OCRResult(
                filename=filename,
                document_type=document_type,
                original_path=original_path,
                processed_path=processed_path,
                extracted_text=extracted_text,
                confidence=confidence,
                ocr_method=ocr_method,
                word_count=word_count,
                structured_data=structured_data,
                processing_time=processing_time
            )
            session.add(result)
            session.commit()
            session.refresh(result)
            return result.id
        finally:
            session.close()
    
    def get_result(self, result_id: int) -> Optional[OCRResult]:
        if not self.enabled:
            return None
        
        session = self.get_session()
        try:
            return session.query(OCRResult).filter(OCRResult.id == result_id).first()
        finally:
            session.close()
    
    def get_all_results(self, limit: int = 100, offset: int = 0) -> List[OCRResult]:
        if not self.enabled:
            return []
        
        session = self.get_session()
        try:
            return session.query(OCRResult).order_by(OCRResult.created_at.desc()).limit(limit).offset(offset).all()
        finally:
            session.close()
    
    def delete_result(self, result_id: int) -> bool:
        if not self.enabled:
            return False
        
        session = self.get_session()
        try:
            result = session.query(OCRResult).filter(OCRResult.id == result_id).first()
            if result:
                session.delete(result)
                session.commit()
                return True
            return False
        finally:
            session.close()
