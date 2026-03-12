# PDF Firma

Solucion minima para firmar PDFs con PAdES-B-B usando Node.js.

## Levantar en local

### Requisitos

- Node.js 20+
- npm

### 1) Instalar dependencias

```bash
npm install
```

### 2) Ejecutar firma por CLI

```bash
npm run sign:cli -- \
  --p12 ./certificado.pfx \
  --password TU_PASSWORD_PFX \
  --input ./documento.pdf \
  --output ./documento-firmado.pdf
```

Salida esperada:

- `documento-firmado.pdf`

### Variables de entorno (alternativa)

```bash
P12_PASSWORD=TU_PASSWORD_PFX \
P12_PATH=./certificado.pfx \
INPUT_PDF=./documento.pdf \
OUTPUT_PDF=./documento-firmado.pdf \
npm run sign:cli
```

## Ejecucion con Docker

### 1) Preparar archivos

Crea una carpeta `data/` en la raiz del proyecto y coloca:

- `data/certificado.pfx`
- `data/documento.pdf`

### 2) Definir contraseña del certificado

Crea un archivo `.env` en la raiz:

```env
P12_PASSWORD=tu_password_pfx
```

### 3) Ejecutar firma con Docker Compose

```bash
docker compose run --rm pdf-firma
```

Salida esperada:

- `data/documento-firmado.pdf`

### 4) Cambiar nombres/rutas de archivos (opcional)

```bash
docker compose run --rm \
  -e P12_PATH=/data/mi-cert.pfx \
  -e INPUT_PDF=/data/mi-doc.pdf \
  -e OUTPUT_PDF=/data/mi-doc-firmado.pdf \
  pdf-firma
```

### Uso directo con docker run

```bash
docker build -t pdf-firma .
docker run --rm \
  --user "$(id -u):$(id -g)" \
  -v "$(pwd)/data:/data" \
  -e P12_PASSWORD=tu_password_pfx \
  -e P12_PATH=/data/certificado.pfx \
  -e INPUT_PDF=/data/documento.pdf \
  -e OUTPUT_PDF=/data/documento-firmado.pdf \
  pdf-firma
```
