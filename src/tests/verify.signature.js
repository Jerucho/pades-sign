const fs = require('fs');
const path = require('path');
const forge = require('node-forge');

const SIGNING_CERTIFICATE_V2_OID = '1.2.840.113549.1.9.16.2.47';

function extractSignatureDer(pdfBuffer) {
  const pdfText = pdfBuffer.toString('latin1');
  const match = pdfText.match(/\/Contents\s*<([0-9A-Fa-f\s]+)>/);
  if (!match) {
    throw new Error('No se encontró /Contents en el PDF firmado.');
  }

  const hex = match[1].replace(/\s+/g, '');
  const signature = Buffer.from(hex, 'hex');

  if (signature[0] !== 0x30) {
    throw new Error('La firma extraída no inicia con una secuencia DER válida.');
  }

  const lengthByte = signature[1];
  const headerLength = (lengthByte & 0x80) === 0 ? 2 : 2 + (lengthByte & 0x7f);
  const bodyLength = (lengthByte & 0x80) === 0
    ? lengthByte
    : signature.readUIntBE(2, lengthByte & 0x7f);

  return signature.subarray(0, headerLength + bodyLength);
}

function findSigningCertificateV2(asn1) {
  const signedData = asn1?.value?.[1]?.value?.[0];
  const signerInfos = signedData?.value?.[4];
  const signerInfo = signerInfos?.value?.[0];
  const authenticatedAttributes = signerInfo?.value?.[3];

  if (!authenticatedAttributes || !Array.isArray(authenticatedAttributes.value)) {
    return false;
  }

  return authenticatedAttributes.value.some((attribute) => {
    const oid = forge.asn1.derToOid(attribute.value[0].value);
    return oid === SIGNING_CERTIFICATE_V2_OID;
  });
}

function main() {
  const input = process.argv[2] || path.join(__dirname, '../../data/documento-firmado-nodered.pdf');
  const pdfBuffer = fs.readFileSync(input);
  const der = extractSignatureDer(pdfBuffer);
  const asn1 = forge.asn1.fromDer(forge.util.createBuffer(der.toString('binary')));

  if (!findSigningCertificateV2(asn1)) {
    throw new Error('La firma no contiene el atributo SigningCertificateV2.');
  }

  console.log('La firma contiene SigningCertificateV2.');
}

main();
