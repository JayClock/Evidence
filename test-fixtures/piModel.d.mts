export type PiModelRequest = {
  prompt: string;
  toolResults: string[];
  tools: string[];
};

type PiModelReply =
  | { text: string | string[]; hold?: boolean }
  | { tool: { name: string; arguments: Record<string, unknown> } }
  | { error: string };

export function startPiModel(
  agentDir: string,
  respond: (request: PiModelRequest) => PiModelReply | Promise<PiModelReply>,
): Promise<{
  config: {
    agentDir: string;
    providerId: string;
    modelId: string;
    apiKey: string;
  };
  env: Record<string, string | undefined>;
  close(): Promise<void>;
}>;
