# Advanced Prompt Architect: Versioning & Template Libraries
**Classification:** TLP:AMBER

## 1. Overview
Prompt engineering within Omni-Sentinel requires software-engineering-grade rigor. The Advanced Prompt Architect manages the lifecycle of all system prompts interacting with the LLM routing fabric.

## 2. Core Capabilities
*   **Semantic Versioning (SemVer):** Prompts are versioned (e.g., `vkFMv2` -> `vkFMv3`). Rollbacks are supported instantly via the centralized registry.
*   **Persona Management:** RBAC-linked personas (e.g., `System_Controller`, `Omni_Sentinel_Core`). Prompts strictly inherit context based on the executing persona.
*   **Template Library:** A secure repository of pre-approved, injection-resistant prompt templates (e.g., `Containment_Override_Template_v1.2`).
*   **A/B Evaluation:** SDT routes synthetic traffic to competing prompt versions to evaluate alignment fidelity and hallucination rates before production deployment.
