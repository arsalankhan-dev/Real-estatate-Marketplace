export type LoginActionState = Readonly<{
  status: "idle" | "error" | "rate-limited" | "unavailable";
  message?: string;
  retryAfterSeconds?: number;
}>;
