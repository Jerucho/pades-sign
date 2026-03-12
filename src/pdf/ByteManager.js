class ByteManager {
  static findPlaceholderOffsets(pdfBuffer) {
    // El marcador "START_SIG" en caracteres hexadecimales es "53544152545f534947"
    const hexMarker = Buffer.from('53544152545f534947');
    const start = pdfBuffer.indexOf(hexMarker);

    if (start === -1) {
      // Fallback robusto: busca el diccionario de firma y luego su /Contents
      const sigIndex = pdfBuffer.indexOf(Buffer.from('/Type /Sig'));
      const contentsIndex = sigIndex === -1
        ? pdfBuffer.indexOf(Buffer.from('/Contents <'))
        : pdfBuffer.indexOf(Buffer.from('/Contents <'), sigIndex);
      if (contentsIndex === -1) throw new Error('No se encontró el diccionario de firma (/Contents)');

      const actualStart = pdfBuffer.indexOf('<', contentsIndex) + 1;
      const actualEnd = pdfBuffer.indexOf('>', actualStart);

      console.log('Marcador no encontrado; se usará búsqueda por /Contents.');
      return { signatureStart: actualStart, signatureEnd: actualEnd };
    }

    const end = pdfBuffer.indexOf('>', start);

    console.log(`Espacio de firma encontrado entre bytes: ${start} y ${end}`);
    return {
      signatureStart: start,
      signatureEnd: end
    };
  }

  static calculateByteRange(pdfBuffer, start, end) {
    // El estándar PDF requiere: [0, <antes de la firma>, <después de la firma>, <largo restante>]
    // start apunta al primer byte de la firma (después del '<')
    // end apunta al '>'
    return [
      0,
      start - 1,
      end + 1,
      pdfBuffer.length - (end + 1)
    ];
  }
}

module.exports = ByteManager;
