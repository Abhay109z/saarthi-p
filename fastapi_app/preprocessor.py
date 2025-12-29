import cv2
import numpy as np
from PIL import Image
from typing import Tuple, Optional
import logging

try:
    from skimage import filters, restoration
    SKIMAGE_AVAILABLE = True
except ImportError:
    SKIMAGE_AVAILABLE = False

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class ImagePreprocessor:
    
    def __init__(self):
        self.default_dpi = 300
    
    def preprocess(self, image_path: str, enhance: bool = True) -> np.ndarray:
        img = cv2.imread(image_path)
        if img is None:
            raise ValueError(f"Could not load image from {image_path}")
        
        logger.info(f"Original image shape: {img.shape}")
        
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        denoised = self.denoise(gray)
        
        deskewed = self.deskew(denoised)
        
        if enhance:
            enhanced = self.enhance_image(deskewed)
        else:
            enhanced = deskewed
        
        final = self.ensure_resolution(enhanced)
        
        logger.info(f"Preprocessed image shape: {final.shape}")
        return final
    
    def denoise(self, image: np.ndarray) -> np.ndarray:
        denoised = cv2.bilateralFilter(image, 9, 75, 75)
        
        denoised = cv2.fastNlMeansDenoising(denoised, None, 10, 7, 21)
        
        return denoised
    
    def deskew(self, image: np.ndarray) -> np.ndarray:
        edges = cv2.Canny(image, 50, 150, apertureSize=3)
        
        lines = cv2.HoughLines(edges, 1, np.pi / 180, 200)
        
        if lines is None or len(lines) == 0:
            logger.warning("No lines detected for skew correction")
            return image
        
        angles = []
        for line in lines[:20]:
            rho, theta = line[0]
            angle = np.degrees(theta) - 90
            if -45 < angle < 45:
                angles.append(angle)
        
        if not angles:
            return image
        
        median_angle = np.median(angles)
        
        if abs(median_angle) < 0.5:
            return image
        
        logger.info(f"Detected skew angle: {median_angle:.2f} degrees")
        
        (h, w) = image.shape[:2]
        center = (w // 2, h // 2)
        M = cv2.getRotationMatrix2D(center, median_angle, 1.0)
        rotated = cv2.warpAffine(
            image, M, (w, h),
            flags=cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_REPLICATE
        )
        
        return rotated
    
    def enhance_image(self, image: np.ndarray) -> np.ndarray:
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(image)
        
        adaptive_thresh = cv2.adaptiveThreshold(
            enhanced, 255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY,
            11, 2
        )
        
        blended = cv2.addWeighted(enhanced, 0.7, adaptive_thresh, 0.3, 0)
        
        return blended
    
    def ensure_resolution(self, image: np.ndarray, min_dpi: int = 300) -> np.ndarray:
        height, width = image.shape[:2]
        
        current_dpi = 72
        
        if height < 1000 or width < 1000:
            scale_factor = max(1000 / height, 1000 / width)
            new_width = int(width * scale_factor)
            new_height = int(height * scale_factor)
            
            resized = cv2.resize(
                image,
                (new_width, new_height),
                interpolation=cv2.INTER_CUBIC
            )
            logger.info(f"Upscaled image from {width}x{height} to {new_width}x{new_height}")
            return resized
        
        return image
    
    def crop_document(self, image: np.ndarray) -> np.ndarray:
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image.copy()
        
        _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        
        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        if not contours:
            return image
        
        largest_contour = max(contours, key=cv2.contourArea)
        
        x, y, w, h = cv2.boundingRect(largest_contour)
        
        padding = 10
        x = max(0, x - padding)
        y = max(0, y - padding)
        w = min(image.shape[1] - x, w + 2 * padding)
        h = min(image.shape[0] - y, h + 2 * padding)
        
        cropped = image[y:y+h, x:x+w]
        logger.info(f"Cropped document: {w}x{h}")
        
        return cropped
    
    def save_preprocessed(self, image: np.ndarray, output_path: str):
        cv2.imwrite(output_path, image)
        logger.info(f"Saved preprocessed image to {output_path}")
