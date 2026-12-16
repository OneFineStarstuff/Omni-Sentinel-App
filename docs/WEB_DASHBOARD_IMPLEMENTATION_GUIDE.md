# Omni-Sentinel Web Dashboard: Concrete Implementation Guide

**Document Version:** 1.0.0
**Classification:** TIER-2 / DEVSECOPS
**Target:** React / TypeScript UI Developers

## 1. Overview
This document provides explicit implementation patterns for the Omni-Sentinel Web Dashboard (React/TypeScript), focusing on systemic-risk telemetry, high-assurance RAG governance, and the integration of native Web APIs for containment signaling.

## 2. Core Architecture & Tech Stack
*   **Framework:** React 18 with TypeScript.
*   **Build Tool:** Vite.
*   **Styling:** Tailwind CSS for rapid, utility-first styling and theme transitions (critical for Emergency UX).
*   **Data Visualization:** D3.js and Recharts (optimized for real-time telemetry streaming).
*   **State Management:** React Context + Custom Hooks (for low-latency sensor decoupling).

## 3. Concrete Implementation Patterns

### 3.1. Systemic-Risk Governance (G-SRI / C-SRI & p(doom))
The dashboard must stream these metrics with zero-tolerance for render-blocking.

**Implementation Details:**
*   Use `Recharts` `<LineChart>` and `<AreaChart>` for rolling time-series data.
*   **p(doom) Index:** Implement a custom D3 gauge or a high-contrast React component that flashes yellow > 15% and pulses red > 25%. 
*   **WebSocket Integration:** Bind risk indices to a WebSocket or Server-Sent Events (SSE) stream. Do *not* use HTTP polling for Tier-1 telemetry.

### 3.2. Web APIs for Containment UX

#### Web Crypto API (Client-Side Hashing)
Before transmitting manual override logs to the `pqc_worm_logger.py`, the payload must be hashed client-side.
```typescript
async function hashAuditLog(message: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
```

#### Web Audio API & Notification API (Emergency Alarms)
When $S_{sys}$ exceeds 0.85, the browser must immediately notify the operator.
*   **Push Notifications:** Request `Notification.requestPermission()` on dashboard load. Trigger persistent alerts on breach.
*   **Web Audio Synth:** Use an `OscillatorNode` to generate a piercing sawtooth wave instead of relying on external MP3 assets (which might fail to load during an outage).
```typescript
function triggerContainmentAlarm(audioCtx: AudioContext) {
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
  
  // Modulate volume for a siren effect
  gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
  gainNode.gain.linearRampToValueAtTime(1, audioCtx.currentTime + 0.1);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
  
  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  oscillator.start();
  oscillator.stop(audioCtx.currentTime + 0.5);
}
```

#### Web Speech API (Hands-Free Overrides)
Implement `SpeechRecognition` (or `webkitSpeechRecognition`) bound to a global hotkey (e.g., Spacebar when 'Ctrl+Shift+K' modal is active) to allow dictated kill-switch commands ("Execute Black Unicorn 7").

### 3.3. Advanced Prompt-Template Editor Tooling
For the high-assurance RAG governance section, operators need to visually inspect the prompt templates.
*   **Implementation:** Use a library like `Monaco Editor` or `CodeMirror` to provide syntax highlighting.
*   **Variable Extraction:** Write a custom Regex parser `/(?<=\{\{)[^}]+(?=\}\})/g` to highlight dynamically injected variables (e.g., `{{USER_DATA}}`).
*   **Injection Linter:** Implement a pre-flight checker that flags un-escaped delimiters or prompt-injection signatures in the template payload before it reaches the LLM router.

### 3.4. Emergency Containment Breach UX
The CSS and React component structure must support instant global state changes.

*   **React Context:** `ContainmentContext` tracking `isBreached: boolean`.
*   **CSS Transformation:** Apply a global `.breach-mode` class to the `<body>`.
*   **Tailwind:** 
    ```css
    .breach-mode {
       @apply bg-red-950 border-4 border-red-500 animate-pulse;
    }
    ```
*   **Navigation Lockdown:** When `isBreached` is true, disable all non-essential `<Link>` components and force focus onto the Containment Dashboard.

### 3.5. High-Assurance RAG Governance
Create a dedicated component `<RagTelemetryGrid />`.
*   **Scatter Plot:** X-axis = Retrieval Accuracy, Y-axis = Hallucination Probability.
*   **Color Coding:** Dots (representing inferences) must shift from green to red based on the cross-encoder validation threshold.
*   **Interactivity:** Hovering over a dot should reveal the exact `PromptID` and the specific document chunk that triggered the anomaly.

## 4. WORM Logger & EAIP Integration
While the Web Dashboard is purely presentational, its API calls must adhere to the Enterprise AI Agent Interoperability Protocol (EAIP). 
*   **Headers:** All `fetch` requests must include an `X-EAIP-Attestation` header (a JWT signed by the operator's local session key).
*   **WORM Sync:** Any configuration changes made in the dashboard must trigger an API call to the backend which subsequently queues the `pqc_worm_logger.py` to write the immutable state to AWS S3 Object Lock.
