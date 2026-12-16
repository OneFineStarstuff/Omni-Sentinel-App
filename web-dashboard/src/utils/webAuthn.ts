export const authenticateBiometrics = async (): Promise<boolean> => {
  if (!window.PublicKeyCredential) {
    console.warn("WebAuthn not supported, falling back to bypass for dev.");
    return true; 
  }
  
  try {
    // Generate a secure random challenge
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    
    // Attempt biometric / local authenticator sign in
    await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        userVerification: "required",
        timeout: 60000
      }
    });
    
    return true;
  } catch (e) {
    console.error("WebAuthn verification failed", e);
    // Note: in a real environment with proper RP IDs, we wouldn't fallback,
    // but on some localhosts or untrusted domains this might throw a NotAllowedError immediately.
    // We will return false to simulate a denied/failed biometric check.
    return false;
  }
};
