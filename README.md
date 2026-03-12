# PDF Firma

Solucion minima para firmar PDFs con PAdES-B-B usando Node.js.

## Uso como libreria

```js
const fs = require('fs');
const PdfSigner = require('pdf-firma-pades');

async function main() {
  const signer = new PdfSigner('./certificado.pfx', 'TU_PASSWORD_PFX');
  const input = fs.readFileSync('./documento.pdf');
  const signed = await signer.sign(input);
  fs.writeFileSync('./documento-firmado.pdf', signed);
}

main();
```

## Publicar en npm

1. Inicia sesion en npm:

```bash
npm login
```

2. Verifica el paquete que se subira:

```bash
npm run pack:check
```

3. Publica:

```bash
npm publish --access public
```

Nota:
- Si el nombre `pdf-firma-pades` ya existe en npm, cambia `name` en `package.json`.
- Este paquete solo incluye la libreria (`src/index.js`, `src/crypto`, `src/pdf`).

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

## Node-RED basico con la libreria

Este proyecto incluye una instancia Node-RED preconfigurada para usar `PdfSigner`.

### 1) Levantar Node-RED

```bash
docker compose up -d nodered
```

### 2) Abrir editor

- URL: `http://localhost:1880`

### 3) Ejecutar flow de firma

En el tab `PDF Firma`:

1. Haz clic en `Deploy`.
2. Presiona el nodo `Firmar documento`.

Entrada/salida por defecto:

- Entrada: `/documents/documento.pdf`
- Certificado: `/documents/certificado.pfx`
- Salida: `/documents/documento-firmado-nodered.pdf`

`/documents` apunta a la carpeta local `./data`.

### 4) Contraseña del certificado

Node-RED usa `P12_PASSWORD` del `.env` del proyecto.
