FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HF_HOME=/home/embedder/.cache/huggingface
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir torch==2.15.0+cpu --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r requirements.txt \
    && useradd --create-home embedder \
    && install -d -o embedder -g embedder /home/embedder/.cache/huggingface
COPY main.py .
USER embedder
EXPOSE 8001
CMD ["sh","-c","exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8001} --no-access-log"]
