const PdfSigner = require('../index.js');
const fs = require('fs');
const path = require('path');

async function runTest() {
  try {
    console.log('🚀 Iniciando prueba de firma...');

    // 1. Configuración (Ajusta estas rutas a tus archivos reales)
    const config = {
      p12Path: path.join(__dirname, '../../certificado.pfx'),
      password: '0800jeremias',
      inputPdf: path.join(__dirname, '../../documento.pdf'),
      outputPdf: path.join(__dirname, '../../documento-firmado.pdf')
    };

    // 2. Instanciar nuestra librería
    const signer = new PdfSigner(config.p12Path, config.password);

    // 3. Leer el PDF original
    const pdfBuffer = fs.readFileSync(config.inputPdf);

    // 4. Ejecutar la firma
    console.log('✍️ Firmando documento...');
    const signedPdfBuffer = await signer.sign(pdfBuffer);

    // 5. Guardar el resultado
    fs.writeFileSync(config.outputPdf, signedPdfBuffer);

    console.log('✅ ¡Éxito! El archivo firmado se ha guardado en:', config.outputPdf);
    console.log('💡 Tip: Abre el archivo en Adobe Acrobat Reader para verificar la validez.');

  } catch (error) {
    console.error('❌ Error durante la prueba:', error.message);
  }
}

runTest();
