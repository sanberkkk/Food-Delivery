FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY optimizer/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY optimizer/app ./app
COPY contracts/model-params.yaml ./contracts/model-params.yaml
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --retries=10 CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://localhost:8000/health').status==200 else 1)"
# İki işlem: CPU yoğun çözümler birbirini beklemesin. Ölçeklemek için compose'ta replicas artırılır.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
