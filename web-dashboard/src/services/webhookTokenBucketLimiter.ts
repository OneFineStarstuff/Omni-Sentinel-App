export interface TokenBucketConfig {
  capacity: number;
  refillRatePerSec: number;
}

export interface TokenBucketSnapshot {
  capacity: number;
  refillRatePerSec: number;
  tokens: number;
  allowedCount: number;
  throttledCount: number;
  lastDecision: 'IDLE' | 'ALLOWED' | 'THROTTLED';
  lastDecisionAtUtc: string | null;
  retryAfterMs: number;
}

type Listener = (snapshot: TokenBucketSnapshot) => void;

class WebhookTokenBucketLimiter {
  private capacity = 10;
  private refillRatePerSec = 1.5;
  private tokens = 10;
  private lastRefillMs = Date.now();
  private allowedCount = 0;
  private throttledCount = 0;
  private lastDecision: TokenBucketSnapshot['lastDecision'] = 'IDLE';
  private lastDecisionAtUtc: string | null = null;
  private listeners = new Set<Listener>();

  private refill(): void {
    const now = Date.now();
    const elapsedSec = Math.max(0, (now - this.lastRefillMs) / 1000);
    if (elapsedSec > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillRatePerSec);
      this.lastRefillMs = now;
    }
  }

  public tryConsume(cost = 1): { allowed: boolean; retryAfterMs: number; snapshot: TokenBucketSnapshot } {
    this.refill();
    const safeCost = Math.max(0.1, cost);
    this.lastDecisionAtUtc = new Date().toISOString();

    if (this.tokens >= safeCost) {
      this.tokens -= safeCost;
      this.allowedCount += 1;
      this.lastDecision = 'ALLOWED';
      const snap = this.getSnapshot();
      this.emit(snap);
      return { allowed: true, retryAfterMs: 0, snapshot: snap };
    }

    this.throttledCount += 1;
    this.lastDecision = 'THROTTLED';
    const deficit = safeCost - this.tokens;
    const retryAfterMs = Math.ceil((deficit / Math.max(0.05, this.refillRatePerSec)) * 1000);
    const snap = this.getSnapshot();
    this.emit(snap);
    return { allowed: false, retryAfterMs, snapshot: snap };
  }

  public getSnapshot(): TokenBucketSnapshot {
    this.refill();
    const deficit = Math.max(0, 1 - this.tokens);
    const retryAfterMs =
      deficit > 0 ? Math.ceil((deficit / Math.max(0.05, this.refillRatePerSec)) * 1000) : 0;
    return {
      capacity: this.capacity,
      refillRatePerSec: this.refillRatePerSec,
      tokens: Number(this.tokens.toFixed(2)),
      allowedCount: this.allowedCount,
      throttledCount: this.throttledCount,
      lastDecision: this.lastDecision,
      lastDecisionAtUtc: this.lastDecisionAtUtc,
      retryAfterMs,
    };
  }

  public updateConfig(patch: Partial<TokenBucketConfig>): TokenBucketSnapshot {
    this.refill();
    if (typeof patch.capacity === 'number' && Number.isFinite(patch.capacity)) {
      this.capacity = Math.max(1, Math.min(30, Math.round(patch.capacity)));
      this.tokens = Math.min(this.tokens, this.capacity);
    }
    if (typeof patch.refillRatePerSec === 'number' && Number.isFinite(patch.refillRatePerSec)) {
      this.refillRatePerSec = Math.max(0.2, Math.min(10, Number(patch.refillRatePerSec.toFixed(1))));
    }
    const snap = this.getSnapshot();
    this.emit(snap);
    return snap;
  }

  public reset(): TokenBucketSnapshot {
    this.tokens = this.capacity;
    this.lastRefillMs = Date.now();
    this.allowedCount = 0;
    this.throttledCount = 0;
    this.lastDecision = 'IDLE';
    this.lastDecisionAtUtc = null;
    const snap = this.getSnapshot();
    this.emit(snap);
    return snap;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(snap: TokenBucketSnapshot): void {
    this.listeners.forEach((cb) => cb(snap));
  }
}

export const webhookTokenBucketLimiter = new WebhookTokenBucketLimiter();
