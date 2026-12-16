export class CryptoUtilityService {
  private static keyPair: CryptoKeyPair | null = null;

  static async init() {
    if (!this.keyPair) {
      this.keyPair = await window.crypto.subtle.generateKey(
        {
          name: "ECDSA",
          namedCurve: "P-384",
        },
        true,
        ["sign", "verify"]
      );
    }
  }

  static async signContainmentRecord(record: object): Promise<string> {
    await this.init();
    const encoder = new TextEncoder();
    const data = encoder.encode(JSON.stringify(record));
    
    const signature = await window.crypto.subtle.sign(
      {
        name: "ECDSA",
        hash: { name: "SHA-384" },
      },
      this.keyPair!.privateKey,
      data
    );

    const hashArray = Array.from(new Uint8Array(signature));
    const hex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return `ecdsa_p384_${hex}`;
  }
}
