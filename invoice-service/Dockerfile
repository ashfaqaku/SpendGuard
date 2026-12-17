FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for pdfplumber (optional, pdfplumber is pure Python)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libxml2-dev \
    libxslt1-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

# Run the app; override PORT via env if your platform requires it
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
