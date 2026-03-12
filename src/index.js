const PdfModel = require('./pdf/PdfModel');
const ByteManager = require('./pdf/ByteManager');
const Signer = require('./crypto/Signer');
const CertificateManager = require('./crypto/Certificate');

class PdfSigner {
  constructor(p12Path, password) {
    this.certManager = new CertificateManager();
    this.credentials = this.certManager.loadFromP12(p12Path, password);
  }

  async sign(inputPdfBuffer) {
    // 1. Preparar el PDF (crear el hueco de ceros y estructura)
    const pdfModel = new PdfModel();
    const { preparedPdf } = await pdfModel.prepareForSignature(inputPdfBuffer);

    // 2. Encontrar la ubicación del hueco hexadecimal
    const { signatureStart, signatureEnd } = ByteManager.findPlaceholderOffsets(preparedPdf);

    // 3. Calcular el ByteRange real
    const byteRange = ByteManager.calculateByteRange(preparedPdf, signatureStart, signatureEnd);

    // 4. INYECTAR el ByteRange real en el buffer antes de hashear
    // Esto es vital: el PDF debe contener los números reales del ByteRange
    const pdfWithByteRange = this._replaceByteRange(preparedPdf, byteRange);

    // 5. Construir los bytes exactos que se van a firmar (ByteRange)
    const dataToHash = Buffer.concat([
      pdfWithByteRange.slice(byteRange[0], byteRange[1]),
      pdfWithByteRange.slice(byteRange[2], byteRange[2] + byteRange[3])
    ]);

    // 6. Generar la firma CMS/PKCS#7 detached con el contenido real del ByteRange
    const signature = Signer.createPkcs7(
      dataToHash,
      this.credentials.cert,
      this.credentials.key,
      this.credentials.certChain
    );

    // 7. Preparar la firma en Hexadecimal
    let signatureHex = signature.toString('hex');
    const targetLength = signatureEnd - signatureStart;

    if (signatureHex.length > targetLength) {
      throw new Error('La firma PKCS7 es más grande que el espacio reservado');
    }

    // Rellenar con ceros a la derecha para que mida exactamente lo mismo que el hueco
    signatureHex = signatureHex.padEnd(targetLength, '0');

    // 8. Inyectar la firma final en el hueco
    const finalPdf = Buffer.concat([
      pdfWithByteRange.slice(0, signatureStart),
      Buffer.from(signatureHex), // Esto escribe los CARACTERES hex (ej: "3082...")
      pdfWithByteRange.slice(signatureEnd)
    ]);

    return finalPdf;
  }

  _replaceByteRange(pdfBuffer, byteRange) {
    const content = pdfBuffer.toString('latin1');
    const sigIndex = content.indexOf('/Type /Sig');
    if (sigIndex === -1) throw new Error("No se encontró el diccionario de firma.");

    const searchArea = content.slice(sigIndex);
    const match = searchArea.match(/\/ByteRange\s*\[\s*0\s+\d+\s+\d+\s+\d+\s*\]/);
    if (!match) throw new Error("No se pudo inyectar el ByteRange");

    const placeholder = match[0];
    const targetIndex = sigIndex + match.index;

    // Los números del ByteRange deben estar separados por un espacio simple.
    const byteRangeString = `/ByteRange [${byteRange[0]} ${byteRange[1]} ${byteRange[2]} ${byteRange[3]}]`;
    if (byteRangeString.length > placeholder.length) {
      throw new Error('ByteRange excede el espacio reservado del placeholder.');
    }
    const padded = byteRangeString.padEnd(placeholder.length, ' ');
    pdfBuffer.write(padded, targetIndex, 'ascii');

    return pdfBuffer;
  }
}

module.exports = PdfSigner;
