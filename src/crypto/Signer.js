const forge = require('node-forge');

class Signer {
  static SIGNING_CERTIFICATE_V2_OID = '1.2.840.113549.1.9.16.2.47';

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

    const p7Asn1 = p7.toAsn1();
    Signer._upgradeToCadesBes(p7Asn1, certificate, privateKey);

    // Convertir el ASN.1 a binario (DER)
    const rawDer = forge.asn1.toDer(p7Asn1).getBytes();
    return Buffer.from(rawDer, 'binary');
  }

  static _upgradeToCadesBes(p7Asn1, certificate, privateKey) {
    const signerInfo = Signer._findFirstSignerInfo(p7Asn1);
    const authenticatedAttributes = Signer._findAuthenticatedAttributes(signerInfo);
    const signingCertificateV2 = Signer._createSigningCertificateV2Attribute(certificate);

    const attrs = authenticatedAttributes.value.filter(
      (attr) => Signer._attributeOid(attr) !== Signer.SIGNING_CERTIFICATE_V2_OID
    );
    attrs.push(signingCertificateV2);

    const sortedAttrs = attrs.sort((left, right) => {
      const leftDer = forge.asn1.toDer(left).getBytes();
      const rightDer = forge.asn1.toDer(right).getBytes();
      return leftDer.localeCompare(rightDer);
    });

    authenticatedAttributes.value = sortedAttrs;

    const attrsToSign = forge.asn1.create(
      forge.asn1.Class.UNIVERSAL,
      forge.asn1.Type.SET,
      true,
      sortedAttrs
    );

    const md = forge.md.sha256.create();
    md.update(forge.asn1.toDer(attrsToSign).getBytes(), 'raw');
    const signature = privateKey.sign(md, 'RSASSA-PKCS1-V1_5');

    signerInfo.value[5] = forge.asn1.create(
      forge.asn1.Class.UNIVERSAL,
      forge.asn1.Type.OCTETSTRING,
      false,
      signature
    );
  }

  static _findFirstSignerInfo(p7Asn1) {
    const signedData = p7Asn1?.value?.[1]?.value?.[0];
    const signerInfos = signedData?.value?.[4];

    if (!signerInfos || !Array.isArray(signerInfos.value) || signerInfos.value.length === 0) {
      throw new Error('No se encontró SignerInfo en el CMS generado.');
    }

    return signerInfos.value[0];
  }

  static _findAuthenticatedAttributes(signerInfo) {
    const authenticatedAttributes = signerInfo?.value?.[3];
    if (!authenticatedAttributes || authenticatedAttributes.tagClass !== forge.asn1.Class.CONTEXT_SPECIFIC) {
      throw new Error('No se encontraron signed attributes en el CMS generado.');
    }
    return authenticatedAttributes;
  }

  static _attributeOid(attributeAsn1) {
    return forge.asn1.derToOid(attributeAsn1.value[0].value);
  }

  static _createSigningCertificateV2Attribute(certificate) {
    const certDer = forge.asn1.toDer(forge.pki.certificateToAsn1(certificate)).getBytes();
    const certHash = forge.md.sha256.create().update(certDer, 'raw').digest().getBytes();

    const issuerName = forge.pki.distinguishedNameToAsn1({
      attributes: Signer._normalizeDnAttributes(certificate.issuer.attributes),
    });

    const issuerSerial = forge.asn1.create(
      forge.asn1.Class.UNIVERSAL,
      forge.asn1.Type.SEQUENCE,
      true,
      [
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.SEQUENCE,
          true,
          [
            forge.asn1.create(
              forge.asn1.Class.CONTEXT_SPECIFIC,
              4,
              true,
              [issuerName]
            ),
          ]
        ),
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.INTEGER,
          false,
          forge.util.hexToBytes(certificate.serialNumber)
        ),
      ]
    );

    const essCertIdV2 = forge.asn1.create(
      forge.asn1.Class.UNIVERSAL,
      forge.asn1.Type.SEQUENCE,
      true,
      [
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.OCTETSTRING,
          false,
          certHash
        ),
        issuerSerial,
      ]
    );

    const signingCertificateV2 = forge.asn1.create(
      forge.asn1.Class.UNIVERSAL,
      forge.asn1.Type.SEQUENCE,
      true,
      [
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.SEQUENCE,
          true,
          [essCertIdV2]
        ),
      ]
    );

    return forge.asn1.create(
      forge.asn1.Class.UNIVERSAL,
      forge.asn1.Type.SEQUENCE,
      true,
      [
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.OID,
          false,
          forge.asn1.oidToDer(Signer.SIGNING_CERTIFICATE_V2_OID).getBytes()
        ),
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.SET,
          true,
          [signingCertificateV2]
        ),
      ]
    );
  }
}

module.exports = Signer;
