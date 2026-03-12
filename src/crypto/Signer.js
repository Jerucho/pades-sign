const forge = require('node-forge');


// jajaja al fin funciona
class Signer {
  static _normalizeDnAttributes(attributes) {
    return attributes.map((attr) => ({
      ...attr,
      value: Signer._normalizePossiblyMojibake(attr.value),
    }));
  }

  static _normalizePossiblyMojibake(value) {
    if (typeof value !== 'string') return value;
    if (!value.includes('Ã') && !value.includes('Â')) return value;
    try {
      return Buffer.from(value, 'latin1').toString('utf8');
    } catch (_) {
      return value;
    }
  }

  static createPkcs7(dataToSign, certificate, privateKey, certChain = []) {
    if (!Buffer.isBuffer(dataToSign)) {
      throw new Error('dataToSign debe ser un Buffer.');
    }

    const p7 = forge.pkcs7.createSignedData();

    // En detached, este contenido no se embebe en CMS final, pero SI se usa
    // para calcular el messageDigest real sobre el ByteRange del PDF.
    p7.content = forge.util.createBuffer(dataToSign.toString('binary'));

    const uniqueCerts = new Map();
    for (const cert of [certificate, ...certChain]) {
      if (!cert) continue;
      const key = `${cert.serialNumber}|${cert.subject.attributes.map((a) => `${a.name}:${a.value}`).join(',')}`;
      if (!uniqueCerts.has(key)) uniqueCerts.set(key, cert);
    }
    for (const cert of uniqueCerts.values()) {
      p7.addCertificate(cert);
    }

    p7.addSigner({
      key: privateKey,
      issuer: Signer._normalizeDnAttributes(certificate.issuer.attributes),
      serialNumber: certificate.serialNumber,
      digestAlgorithm: forge.pki.oids.sha256,
      authenticatedAttributes: [
        {
          type: forge.pki.oids.contentType,
          value: forge.pki.oids.data
        },
        {
          type: forge.pki.oids.messageDigest
        },
        {
          type: forge.pki.oids.signingTime,
          // El formato de la fecha debe ser un objeto Date o un string UTCTime
          value: new Date()
        }
      ]
    });

    // Se firma sin contenido (detached)
    p7.sign({ detached: true });

    // Convertir el ASN.1 a binario (DER)
    const rawDer = forge.asn1.toDer(p7.toAsn1()).getBytes();
    return Buffer.from(rawDer, 'binary');
  }
}

module.exports = Signer;
