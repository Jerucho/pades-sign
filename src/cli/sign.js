const fs = require('fs');
const path = require('path');
const PdfSigner = require('../index');

function getArg(name) {
  const pref = `--${name}=`;
  const direct = process.argv.find((a) => a.startsWith(pref));
  if (direct) return direct.slice(pref.length);

  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return undefined;
}

function getConfig() {
  const inputPdf = getArg('input') || process.env.INPUT_PDF || '/data/documento.pdf';
  const outputPdf = getArg('output') || process.env.OUTPUT_PDF || '/data/documento-firmado.pdf';
  const p12Path = getArg('p12') || process.env.P12_PATH || '/data/certificado.pfx';
  const password = getArg('password') || process.env.P12_PASSWORD;

  if (!password) {
    throw new Error(
      'Falta la contraseña del certificado. Define P12_PASSWORD o usa --password.'
    );
  }

  return {
    inputPdf: path.resolve(inputPdf),
    outputPdf: path.resolve(outputPdf),
    p12Path: path.resolve(p12Path),
    password,
  };
}

async function main() {
  const config = getConfig();

  if (!fs.existsSync(config.p12Path)) {
    throw new Error(`No existe el certificado: ${config.p12Path}`);
  }
  if (!fs.existsSync(config.inputPdf)) {
    throw new Error(`No existe el PDF de entrada: ${config.inputPdf}`);
  }

  const signer = new PdfSigner(config.p12Path, config.password);
  const inputBuffer = fs.readFileSync(config.inputPdf);
  const signedPdfBuffer = await signer.sign(inputBuffer);

  const outDir = path.dirname(config.outputPdf);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(config.outputPdf, signedPdfBuffer);

  console.log(`PDF firmado creado en: ${config.outputPdf}`);
}

main().catch((error) => {
  console.error(`Error al firmar: ${error.message}`);
  process.exit(1);
});
