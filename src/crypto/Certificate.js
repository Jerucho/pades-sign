const forge = require('node-forge');
const fs = require('fs');

class CertificateManager {
  constructor() {
    this.privateKey = null;
    this.certificate = null;
    this.certificateChain = [];
  }

  /**
   * Carga un certificado P12/PFX desde el sistema de archivos
   * @param {string} path Ruta al archivo .p12
   * @param {string} password Contraseña del certificado
   */
  loadFromP12(path, password) {
    const p12Buffer = fs.readFileSync(path);
    const p12Der = forge.util.createBuffer(p12Buffer.toString('binary'));
    const p12Asn1 = forge.asn1.fromDer(p12Der);
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, password);

    // Buscamos la clave privada y el certificado dentro del contenedor P12
    const bags = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag });
    const keyBag = (bags[forge.pki.oids.pkcs8ShroudedKeyBag] || [])[0];
    if (!keyBag || !keyBag.key) {
      throw new Error('El archivo P12 no contiene clave privada.');
    }

    const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
    const allCertBags = certBags[forge.pki.oids.certBag] || [];
    if (!allCertBags.length) {
      throw new Error('El archivo P12 no contiene certificados.');
    }
    const certBag = allCertBags[0];

    this.privateKey = keyBag.key;
    this.certificate = certBag.cert;
    this.certificateChain = allCertBags.map((bag) => bag.cert);

    return {
      key: this.privateKey,
      cert: this.certificate,
      certChain: this.certificateChain
    };
  }

  /**
   * Método útil para generar un certificado de prueba si el usuario no tiene uno
   */
  static generateSelfSigned() {
    // Aquí iría la lógica para crear un certificado "falso" para desarrollo
    // Es útil para que tu librería sea fácil de probar desde el día 1
  }
}

module.exports = CertificateManager;
