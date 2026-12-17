import listData from "@/generated/astra-prompts.json";
import type { AstraCaseSlim, AstraLibrary } from "./astra-prompts-shared";

/**
 * GPT-6.3 Astra 合集数据访问。源：src/content/astra-prompts/gpt-6-3-astra.json → scripts/generate-astra-prompts.mjs
 * 只在服务端组件里引用——客户端组件引了会把整份 JSON 打进 JS 包。
 */
export * from "./astra-prompts-shared";

const library = listData as unknown as AstraLibrary;

export function getAstraLibrary(): AstraLibrary {
  return library;
}

export function getAstraCase(id: string): AstraCaseSlim | undefined {
  return library.cases.find((c) => c.id === id);
}
