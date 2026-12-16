# Omni-Sentinel Mobile Executive Dashboard: Concrete Implementation Guide

**Document Version:** 1.0.0
**Classification:** TIER-2 / DEVSECOPS
**Target:** Kotlin / Android UI Developers

## 1. Overview
This document outlines the explicit implementation patterns for the Omni-Sentinel Mobile Executive Dashboard, a secure Kotlin/Jetpack Compose application designed for real-time mobile oversight of the GIEN telemetry streams and emergency containment protocols.

## 2. Core Architecture & Tech Stack
*   **Language:** Kotlin.
*   **UI Framework:** Jetpack Compose (Material Design 3).
*   **Architecture:** Clean Architecture + MVVM (Model-View-ViewModel).
*   **Concurrency:** Kotlin Coroutines & `StateFlow` for unidirectional, asynchronous state management.
*   **Data Visualization:** Vico (Compose Charts) for performance-optimized, hardware-accelerated telemetry rendering.
*   **Persistence:** Room Database (for encrypted offline caching of telemetry trails).

## 3. Concrete Implementation Patterns

### 3.1. Systemic-Risk Governance (G-SRI / C-SRI & p(doom))
The mobile dashboard must mirror the web telemetry streams but optimized for compact screens.

**Implementation Details:**
*   **Vico Charts:** Use `CartesianChart` with `LineCartesianLayer` to visualize the 24-hour rolling window of the G-SRI index.
*   **State Observation:** 
    ```kotlin
    val telemetryState by viewModel.telemetryFlow.collectAsStateWithLifecycle()
    // Observe state strictly tied to the component lifecycle to prevent memory leaks during backgrounding.
    ```
*   **Threshold Indicators:** Implement dynamic M3 coloring on cards. When the p(doom) index surpasses the warning threshold, the surrounding `ElevatedCard` should transition its `containerColor` to `MaterialTheme.colorScheme.errorContainer`.

### 3.2. Native Cryptography for Audit Logs (Web Crypto Equivalent)
While the web uses the Web Crypto API, the mobile app uses the Android Keystore system combined with BouncyCastle (or standard `java.security`) to cryptographically sign emergency override commands before dispatching them to the `pqc_worm_logger.py`.

```kotlin
// Android Keystore Signing Pattern
fun signContainmentCommand(command: String, alias: String): ByteArray {
    val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    val entry = keyStore.getEntry(alias, null) as KeyStore.PrivateKeyEntry
    val signature = Signature.getInstance("SHA256withRSA").apply {
        initSign(entry.privateKey)
        update(command.toByteArray(Charsets.UTF_8))
    }
    return signature.sign()
}
```

### 3.3. Advanced Prompt-Template Tooling (Mobile Read-Only View)
Executives do not typically *write* RAG prompt templates on their phones, but they must *approve* them.
*   **Implementation:** Use a `LazyColumn` of `AnnotatedString` blocks to display the Prompt Template.
*   **Syntax Highlighting:** Parse the template strings and apply `SpanStyle(color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)` specifically to the `{{VARIABLE}}` injections for easy visual auditing.

### 3.4. Emergency Containment Breach UX & Push Notifications
When $S_{sys} > 0.85$, the mobile device must command immediate executive attention.

*   **FCM (Firebase Cloud Messaging) / Push Notifications:** Use High-Priority data payloads to wake the device.
*   **Notification Channels:** Create a dedicated "Tier-1 Containment" notification channel that bypasses Do Not Disturb (DND) settings (requires explicit user permission).
*   **Compose UX Response:** 
    *   Transition the top-level `NavHost` to an emergency override screen.
    *   Utilize Compose animations (`animateColorAsState`) to pulse the system bars (Status/Navigation) deep red.
    *   **Crucial Note on Audio:** Do *NOT* use the low-level hardware `ToneGenerator` (as this caused streaming emulator crashes historically). Instead, rely on the standard Android `NotificationManager` audio routing or `MediaPlayer` with a pre-bundled `.ogg` siren asset.

### 3.5. Offline-First Resilience & Immutable Logging
If a containment breach severs network connectivity, the app must retain forensic integrity.
*   **Room Database:** Log all state changes locally in an encrypted Room database using SQLCipher.
*   **Sync Logic:** Use `WorkManager` for guaranteed background execution. When the network is restored, the `SyncWorker` must immediately flush the local cryptographic logs to the AWS S3 Object Lock (via the mesh API).

## 4. Jetpack Compose Best Practices for Omni-Sentinel
*   **Modifier Structuring:** Always apply `Modifier.testTag("tag_name")` to interactive elements to support robust UI testing of the containment interfaces.
*   **Window Insets:** Strictly utilize `enableEdgeToEdge()` and apply `WindowInsets` padding dynamically to ensure the critical telemetry visualizations span edge-to-edge on modern Android devices without being obscured by system navigation.
