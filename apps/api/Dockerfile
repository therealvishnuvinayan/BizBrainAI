FROM python:3.12-slim
WORKDIR /app
COPY apps/api/pyproject.toml apps/api/requirements.lock ./
COPY apps/api/bizbrain_api ./bizbrain_api
RUN pip install --no-cache-dir -r requirements.lock && pip install --no-cache-dir --no-deps . \
    && useradd --create-home app && mkdir /data && chown app:app /data
ENV DATA_SOURCE=sample APP_DATA_DIR=/data PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
USER app
EXPOSE 8000
CMD ["uvicorn", "bizbrain_api.main:app", "--host", "0.0.0.0", "--port", "8000"]
