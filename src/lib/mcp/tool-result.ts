import type { CallToolResult } from "@modelcontextprotocol/server";

export const text = (value: unknown): CallToolResult => ({
  content: [
    {
      type: "text",
      text: typeof value === "string" ? value : JSON.stringify(value),
    },
  ],
});

export const failure = (value: unknown): CallToolResult => ({
  ...text(value),
  isError: true,
});
