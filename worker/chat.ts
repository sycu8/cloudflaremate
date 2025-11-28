import OpenAI from 'openai';
import type { Message, ToolCall } from './types';
import { getToolDefinitions, executeTool } from './tools';
import { ChatCompletionMessageFunctionToolCall } from 'openai/resources/index.mjs';
/**
 * ChatHandler - Handles all chat-related operations
 *
 * This class encapsulates the OpenAI integration and tool execution logic,
 * making it easy for AI developers to understand and extend the functionality.
 */
export class ChatHandler {
  private client: OpenAI;
  private model: string;
  private aiGatewayUrl: string;
  constructor(aiGatewayUrl: string, apiKey: string, model: string) {
    this.aiGatewayUrl = aiGatewayUrl;
    this.model = model;
    this.client = new OpenAI({
      baseURL: this.aiGatewayUrl, // Always use the AI Gateway URL
      apiKey: apiKey
    });
  }
  private getBaseUrlForModel(modelId: string): string {
    // The Cloudflare AI Gateway's OpenAI-compatible endpoint can handle various providers.
    // We don't need to change the base URL. The model ID itself routes the request.
    return this.aiGatewayUrl;
  }
  private getModelIdentifier(modelId: string): string {
    if (modelId.startsWith('openai/')) {
      return modelId.substring('openai/'.length);
    }
    return modelId;
  }
  /**
   * Process a user message and generate AI response with optional tool usage
   */
  async processMessage(
    message: string,
    conversationHistory: Message[],
    onChunk?: (chunk: string) => void
  ): Promise<{
    content: string;
    toolCalls?: ToolCall[];
  }> {
    try {
      const messages = this.buildConversationMessages(message, conversationHistory);
      const toolDefinitions = await getToolDefinitions();
      const modelIdentifier = this.getModelIdentifier(this.model);
      if (onChunk) {
        // Use streaming with callback
        const stream = await this.client.chat.completions.create({
          model: modelIdentifier,
          messages,
          tools: toolDefinitions,
          tool_choice: 'auto',
          max_tokens: 4096,
          stream: true,
        });
        return this.handleStreamResponse(stream, message, conversationHistory, onChunk);
      }
      // Non-streaming response
      const completion = await this.client.chat.completions.create({
        model: modelIdentifier,
        messages,
        tools: toolDefinitions,
        tool_choice: 'auto',
        max_tokens: 4096,
        stream: false
      });
      return this.handleNonStreamResponse(completion, message, conversationHistory);
    } catch (error) {
      console.error('Error processing message with AI Gateway:', error);
      let errorMessage = "Sorry, I encountered an issue processing your request. Please try again.";
      if (error instanceof OpenAI.APIError) {
        if (error.status === 401 || error.status === 403) {
          errorMessage = "AI Gateway authentication failed. Please check your Cloudflare setup and API keys.";
        } else if (error.status >= 500) {
          errorMessage = "The AI service is currently unavailable. Please try again later.";
        }
      }
      return { content: errorMessage };
    }
  }
  private async handleStreamResponse(
    stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>,
    message: string,
    conversationHistory: Message[],
    onChunk: (chunk: string) => void
  ) {
    let fullContent = '';
    const accumulatedToolCalls: ChatCompletionMessageFunctionToolCall[] = [];
    try {
      for await (const chunk of stream) {
        // Gracefully handle cases where the stream might start with no choices (e.g., auth error)
        if (!chunk.choices || chunk.choices.length === 0) {
          console.warn("Streaming chunk received without choices array.");
          continue;
        }
        const delta = chunk.choices[0]?.delta;
        if (delta?.content) {
          fullContent += delta.content;
          onChunk(delta.content);
        }
        // Accumulate tool calls from streaming chunks
        if (delta?.tool_calls) {
          for (let i = 0; i < delta.tool_calls.length; i++) {
            const deltaToolCall = delta.tool_calls[i];
            if (!accumulatedToolCalls[i]) {
              accumulatedToolCalls[i] = {
                id: deltaToolCall.id || `tool_${Date.now()}_${i}`,
                type: 'function',
                function: {
                  name: deltaToolCall.function?.name || '',
                  arguments: deltaToolCall.function?.arguments || ''
                }
              };
            } else {
              // Append to existing tool call
              if (deltaToolCall.function?.name && !accumulatedToolCalls[i].function.name) {
                accumulatedToolCalls[i].function.name = deltaToolCall.function.name;
              }
              if (deltaToolCall.function?.arguments) {
                accumulatedToolCalls[i].function.arguments += deltaToolCall.function.arguments;
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Stream processing error:', error);
      // If we have partial content, return it with a warning. Otherwise, throw a more specific error.
      if (fullContent) {
        return { content: fullContent + "\n\n[Note: The response was interrupted.]" };
      }
      throw new Error('Stream processing failed');
    }
    if (accumulatedToolCalls.length > 0) {
      const executedTools = await this.executeToolCalls(accumulatedToolCalls);
      const finalResponse = await this.generateToolResponse(message, conversationHistory, accumulatedToolCalls, executedTools);
      return { content: finalResponse, toolCalls: executedTools };
    }
    return { content: fullContent };
  }
  private async handleNonStreamResponse(
    completion: OpenAI.Chat.Completions.ChatCompletion,
    message: string,
    conversationHistory: Message[]
  ) {
    try {
      const responseMessage = completion.choices[0]?.message;
      if (!responseMessage) {
        return { content: 'I apologize, but I encountered an issue processing your request.' };
      }
      if (!responseMessage.tool_calls) {
        return {
          content: responseMessage.content || 'I apologize, but I encountered an issue.'
        };
      }
      const toolCalls = await this.executeToolCalls(responseMessage.tool_calls as ChatCompletionMessageFunctionToolCall[]);
      const finalResponse = await this.generateToolResponse(
        message,
        conversationHistory,
        responseMessage.tool_calls,
        toolCalls
      );
      return { content: finalResponse, toolCalls };
    } catch (error) {
      console.error('Error parsing non-stream response:', error);
      return { content: 'There was an error processing the AI response.' };
    }
  }
  /**
   * Execute all tool calls from OpenAI response
   */
  private async executeToolCalls(openAiToolCalls: ChatCompletionMessageFunctionToolCall[]): Promise<ToolCall[]> {
    try {
      return await Promise.all(
        openAiToolCalls.map(async (tc) => {
          try {
            const args = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
            const result = await executeTool(tc.function.name, args);
            return {
              id: tc.id,
              name: tc.function.name,
              arguments: args,
              result
            };
          } catch (error) {
            console.error(`Tool execution failed for ${tc.function.name}:`, error);
            return {
              id: tc.id,
              name: tc.function.name,
              arguments: {},
              result: { error: `Failed to execute ${tc.function.name}: ${error instanceof Error ? error.message : 'Unknown error'}` }
            };
          }
        })
      );
    } catch (error) {
      console.error('Failed to execute tool calls:', error);
      return openAiToolCalls.map(tc => ({
        id: tc.id,
        name: tc.function.name,
        arguments: {},
        result: { error: 'Overall tool execution failed.' }
      }));
    }
  }
  /**
   * Generate final response after tool execution
   */
  private async generateToolResponse(
    userMessage: string,
    history: Message[],
    openAiToolCalls: OpenAI.Chat.Completions.ChatCompletionMessageToolCall[],
    toolResults: ToolCall[]
  ): Promise<string> {
    try {
      const modelIdentifier = this.getModelIdentifier(this.model);
      const followUpCompletion = await this.client.chat.completions.create({
        model: modelIdentifier,
        messages: [
          { role: 'system', content: 'You are a helpful AI assistant. Respond naturally to the tool results.' },
          ...history.slice(-3).map(m => ({ role: m.role, content: m.content })),
          { role: 'user', content: userMessage },
          {
            role: 'assistant',
            content: null,
            tool_calls: openAiToolCalls
          },
          ...toolResults.map((result, index) => ({
            role: 'tool' as const,
            content: JSON.stringify(result.result),
            tool_call_id: openAiToolCalls[index]?.id || result.id
          }))
        ],
        max_tokens: 4096
      });
      return followUpCompletion.choices[0]?.message?.content || 'Tool results processed successfully.';
    } catch (error) {
      console.error('Error generating tool response:', error);
      return "I've processed the tool results, but encountered an issue generating a summary.";
    }
  }
  /**
   * Build conversation messages for OpenAI API
   */
  private buildConversationMessages(userMessage: string, history: Message[]) {
    return [
      {
        role: 'system' as const,
        content: 'You are a helpful AI assistant that helps users build and deploy web applications. You provide clear, concise guidance on development, deployment, and troubleshooting. Keep responses practical and actionable.'
      },
      ...history.slice(-5).map(m => ({
        role: m.role,
        content: m.content
      })),
      { role: 'user' as const, content: userMessage }
    ];
  }
  /**
   * Update the model for this chat handler
   */
  updateModel(newModel: string): void {
    this.model = newModel;
    // No need to recreate the client, as the base URL is the same.
    // The model identifier is handled per-request.
  }
}