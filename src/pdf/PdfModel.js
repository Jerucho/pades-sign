const { PDFDocument, PDFName, PDFString, PDFArray, PDFNumber, PDFHexString } = require('pdf-lib'); // Añade PDFHexString

class PdfModel {
  async prepareForSignature(pdfBuffer) {
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pages = pdfDoc.getPages();
    const firstPage = pages[0];

    // El marcador en hexadecimal: "START_SIG" + muchos ceros
    // START_SIG es 53544152545f534947
    // Dentro de prepareForSignature en PdfModel.js
    const placeholderHex = '53544152545f534947'.padEnd(24000, '0'); // 12KB de espacio (24k caracteres hex)

    const signatureDict = pdfDoc.context.obj({
      Type: 'Sig',
      Filter: 'Adobe.PPKLite',
      SubFilter: 'ETSI.CAdES.detached',
      Contents: PDFHexString.of(placeholderHex),
      M: PDFString.fromDate(new Date()),
    });    // Configuramos el ByteRange con espacio suficiente
    const byteRange = PDFArray.withContext(pdfDoc.context);
    byteRange.push(PDFNumber.of(0));
    byteRange.push(PDFNumber.of(1000000000));
    byteRange.push(PDFNumber.of(1000000000));
    byteRange.push(PDFNumber.of(1000000000));
    signatureDict.set(PDFName.of('ByteRange'), byteRange);

    const sigRef = pdfDoc.context.register(signatureDict);

    // ... (resto del código del Widget y Catálogo igual que antes)

    // 2. Crear el Widget de la firma
    const widgetDict = pdfDoc.context.obj({
      Type: 'Annot',
      Subtype: 'Widget',
      FT: 'Sig',
      Rect: [0, 0, 0, 0],
      V: sigRef,
      T: PDFString.of('Signature1'),
      P: firstPage.ref,
    });
    const widgetRef = pdfDoc.context.register(widgetDict);
    const annotations = firstPage.node.get(PDFName.of('Annots')) || pdfDoc.context.obj([]);
    annotations.push(widgetRef);
    firstPage.node.set(PDFName.of('Annots'), annotations);

    pdfDoc.catalog.set(
      PDFName.of('AcroForm'),
      pdfDoc.context.obj({
        Fields: [widgetRef],
        SigFlags: 3,
      })
    );

    const preparedPdfBytes = await pdfDoc.save({
      useObjectStreams: false,
      updateFieldAppearances: false
    });

    return { preparedPdf: Buffer.from(preparedPdfBytes) }; // Aseguramos que sea un Buffer de Node
  }
}

module.exports = PdfModel;
