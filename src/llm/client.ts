import { resolve } from "node:dns";
import OpenAI from "openai";

import { makeChatCompletionReadableStreamMessageChunk } from "openai/lib/ChatCompletionStream.js";
import { sleep,shouldRetry,getRetryDelay,getRetryAfterMs,withRetry} from "./retry.js";
export type LLMCOMPLETION = {
    content: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    durationMs: number;
}
const MAX_RETRIES = 3;

export function createLLMClient(): OpenAI {
    const apiKey = process.env.OPENROUTER_API_KEY;
    const baseURL = process.env.LLM_BASE_URL;

    if (!apiKey) {
        throw new Error("LLM API key is missing");
    }

    if (!baseURL) {
        throw new Error("LLM base URL is missing");
    }

    return new OpenAI({
        apiKey,
        baseURL,
        timeout:30_000,
        maxRetries:0
    });
}

export async function complete(
    systemPrompt: string,
    userInput: string
): Promise<LLMCOMPLETION> {

    const client = createLLMClient();
    const startTime = Date.now()
    const llm = process.env.LLM_MODEL;

    if (!llm) {
        throw new Error("LLM model is missing");
    }

    const response = await withRetry(
        () => client.chat.completions.create({
            model: llm,
            messages: [
                {
                    role: "system",
                    content: systemPrompt
                },
                {
                    role: "user",
                    content: userInput
                }
            ],
            temperature: 0
        }),
        MAX_RETRIES
    );

    const content = response.choices[0]?.message.content;

    if (!content || !content.trim()) {
        throw new Error("LLM returned empty content");
    }

    return {
    content,
    model: response.model,
    inputTokens: response.usage?.prompt_tokens ?? 0,
    outputTokens: response.usage?.completion_tokens ?? 0,
    durationMs: Date.now() - startTime
}
}