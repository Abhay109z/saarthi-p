# Saarthi: Hindi OCR System for Government Documents

## 👋 Overview

Welcome to **Saarthi**, your digital companion for digitizing Hindi government documents. Whether it's FIRs, witness statements, court orders, or field reports, Saarthi helps you convert physical papers into searchable, editable digital text with ease.

This project combines powerful OCR technology with a user-friendly interface to solve real-world digitization challenges.

## ✨ Features

- **Hindi & English Support**: Accurately recognizes mixed-language text, including handwritten notes.
- **Smart Preprocessing**: Automatically cleans up noisy images, corrects skew, and enhances contrast for better results.
- **Batch Processing**: Upload and process multiple documents at once to save time.
- **Multiple Exports**: Download your data in PDF, Excel, JSON, or Text formats.
- **Dual Backend**: Choose between a lightweight FastAPI (Python) backend or a real-time Node.js backend.
- **Modern UI**: A clean, responsive interface designed for efficiency.

## 🚀 Getting Started

Getting Saarthi up and running is simple. We've provided scripts to automate the setup process.

### Prerequisites

- **Python 3.9+**
- **Node.js & npm** (for the real-time React version)
- **Tesseract OCR** with Hindi language support
  - *macOS*: `brew install tesseract tesseract-lang`
  - *Ubuntu*: `sudo apt-get install tesseract-ocr tesseract-ocr-hin`
  - *Windows*: Download from [UB-Mannheim](https://github.com/UB-Mannheim/tesseract/wiki)

### Quick Setup (FastAPI Version)

1. **Run the setup script**:
   ```bash
   cd scripts
   ./setup.sh
   ```
   This will create a virtual environment, install dependencies, and set up necessary directories.

2. **Start the server**:
   ```bash
   ./run.sh
   ```

3. **Open the app**:
   Visit [http://localhost:8000/static/index.html](http://localhost:8000/static/index.html) in your browser.

## 📂 Project Structure

We've organized the code to keep things clean and modular:

```
saarthi-p/
├── fastapi_app/           # Python Backend (FastAPI)
│   ├── main.py            # API Server
│   ├── ocr_engine.py      # Core OCR Logic
│   ├── preprocessor.py    # Image Enhancement
│   ├── database.py        # Data Storage
│   └── ...
├── backend/               # Node.js Backend (Alternative)
│   ├── server.js
│   └── ...
├── frontend/              # React Frontend (Modern UI)
│   ├── src/
│   └── ...
└── scripts/               # Helper Scripts
    ├── run.sh
    └── setup.sh
```

## 💻 Tech Stack

- **Core**: Python (FastAPI), Node.js (Express)
- **OCR Engine**: Tesseract 5, PaddleOCR (Optional)
- **Image Processing**: OpenCV, PIL, Sharp
- **Frontend**: React 18, HTML/CSS/JS
- **Database**: SQLite / SQLAlchemy

## 🛠️ Troubleshooting

**Common Issues:**

- **Port in use?**
  If port 8000 or 5000 is busy, use our kill script:
  ```bash
  cd scripts
  ./KILL_PORT.sh
  ```

- **Tesseract not found?**
  Make sure Tesseract is installed and added to your system PATH.

- **Missing dependencies?**
  Run `python fastapi_app/check_dependencies.py` to see what's missing.

## 🤝 Contributing

Built with ❤️ for the Hackathon - Hindi OCR Challenge.
Feel free to fork, improve, and submit pull requests!

---

**License**: MIT
