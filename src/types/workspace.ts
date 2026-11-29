export interface Account {
  id: string;
  name: string;
  email: string;
  created_at: number;
}
export interface SourceRecord {
  record_id: string;
  source: string;
  summary: string;
  fields: Record<string, string | number>;
}
export interface SampleOrder {
  external_order_id: string;
  status: string;
  customer: string;
  value_cents: number;
  created_at: string;
  promised_dispatch_at: string;
  records: SourceRecord[];
}
export interface AIResponse {
  answer: string;
  status:
    | "answered"
    | "insufficient_evidence"
    | "partial"
    | "limit_exceeded"
    | "unavailable"
    | "error"
    | "timeout";
  evidence: {
    call_id: string;
    tool: string;
    result: Record<string, unknown>;
  }[];
  tool_activity: {
    call_id: string;
    tool: string;
    status: string;
    executed: boolean;
    error_code: string | null;
  }[];
  limitations: string[];
  usage: {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  } | null;
}
export interface Investigation {
  id: string;
  question: string;
  created_at: number;
  bookmarked: boolean;
  result: AIResponse | null;
  state: "complete" | "running" | "interrupted";
}
export interface Overview {
  business: { name: string; slug: string };
  snapshot_at: string;
  ai_available: boolean;
  remaining_questions: number;
  metrics: {
    orders: number;
    fulfilled: number;
    needs_attention: number;
    order_value_cents: number;
  };
  recent: Investigation[];
}
