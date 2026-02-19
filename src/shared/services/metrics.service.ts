import { Registry, Counter, Histogram } from "prom-client";

export class MetricsService {
  private readonly registry: Registry;
  private readonly messageCounter: Counter;
  private readonly processingDuration: Histogram;

  constructor() {
    this.registry = new Registry();

    this.messageCounter = new Counter({
      name: "message_processing_total",
      help: "Total messages processed",
      labelNames: ["method", "status"],
    });

    this.processingDuration = new Histogram({
      name: "message_processing_duration_seconds",
      help: "Message processing duration",
      labelNames: ["method"],
    });

    this.registry.registerMetric(this.messageCounter);
    this.registry.registerMetric(this.processingDuration);
  }

  public incrementMessageCount(method: string, status: string): void {
    this.messageCounter.labels(method, status).inc();
  }

  public observeProcessingDuration(method: string, durationMs: number): void {
    this.processingDuration.labels(method).observe(durationMs / 1000);
  }

  public getMetrics(): Promise<string> {
    return this.registry.metrics();
  }
}
