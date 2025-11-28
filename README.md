# WhisperMate

[![Deploy to Cloudflare]([cloudflarebutton])]([cloudflarebutton])

WhisperMate is a polished, minimal AI assistant designed for users to ask questions about the owner's ChatGPT knowledge, Cloudflare-specific expertise, and other integrated knowledge sources. It features a single-page, mobile-first React application built with Vite, running on Cloudflare Workers and Agents, with Durable Objects for conversation persistence. The app leverages existing ChatAgent and AppController endpoints, along with the chatService in `src/lib/chat.ts`, to deliver a visually exceptional, accessible, and delightful user interface using shadcn/ui components and Tailwind CSS.

## Key Features

- **Elegant Conversational Interface**: Hero section, session sidebar, main chat column, composer input, and footer with AI request limits notice.
- **Session Management**: Create, switch, rename, delete, and preview chat sessions stored via AppController Durable Object.
- **Streaming Responses**: Real-time AI replies with a live typing effect, graceful skeletons, and fallback to non-streaming.
- **Tool Integration**: Display results from tools like web_search, get_weather, or MCP tools with badges and expandable details.
- **Usage Awareness**: Visible notes on shared AI request limits and rate limiting to prevent surprises.
- **Responsive Design**: Mobile-first layout that collapses to single-column on small screens, with smooth interactions.
- **Customization**: Model selector, streaming toggle, and personality presets via settings sheet.

## Technology Stack

- **Frontend**: React 18.x, Vite, Tailwind CSS v3, shadcn/ui (Radix UI primitives), Framer Motion (animations), Lucide React (icons), Sonner (toasts), Zustand (state management), React Router DOM.
- **Backend**: Cloudflare Workers, Hono (routing), Agents SDK (Durable Objects), OpenAI SDK (via Cloudflare AI Gateway), Model Context Protocol (MCP) SDK for tools.
- **Utilities**: clsx, tailwind-merge, date-fns (formatting), Zod (validation), Immer (immutable updates).
- **Development**: TypeScript, ESLint, Bun (package manager).

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) installed (recommended for this project).
- Cloudflare account with Workers enabled.
- Environment variables: `CF_AI_BASE_URL` and `CF_AI_API_KEY` for AI Gateway access (set in Wrangler dashboard or `.dev.vars`).
- Optional: SerpAPI key for web search tools (set as `SERPAPI_KEY`).

### Installation

1. Clone the repository:
   ```
   git clone <repository-url>
   cd whispermate
   ```

2. Install dependencies using Bun:
   ```
   bun install
   ```

3. Set up environment variables in `wrangler.toml` or via the Cloudflare dashboard:
   ```
   [vars]
   CF_AI_BASE_URL = "https://gateway.ai.cloudflare.com/v1/{account_id}/{gateway_id}/openai"
   CF_AI_API_KEY = "sk-..."
   SERPAPI_KEY = "your-serpapi-key"  # Optional for enhanced search
   ```

4. Generate TypeScript types for Cloudflare bindings:
   ```
   bun run cf-typegen
   ```

## Usage

### Running Locally

Start the development server:
```
bun run dev
```

The app will be available at `http://localhost:3000`. The frontend connects to the local Worker via `/api/*` routes. For full functionality, ensure your Cloudflare account is configured.

### Key Interactions

- **Start Chatting**: Type a message in the composer and submit (Enter key or Send button). Sessions auto-create on first message.
- **Manage Sessions**: Use the sidebar (or Sessions button) to create new chats, switch sessions, rename, or delete. Unsaved sessions prompt for saving.
- **Switch Models**: Select from available models (e.g., Gemini variants) in the chat header.
- **Tool Results**: Responses may include badges for tool usage (e.g., web search results or weather). Expand for details.
- **Streaming**: Enabled by default for live responses; toggle in settings if needed.
- **Limits Notice**: The footer displays: "Note: AI request capacity is shared and limited. You may encounter throttling—please retry later."

Example query: "What are the latest updates on Cloudflare Workers?" – The AI will use tools like web_search if needed.

## Development

### Project Structure

- `src/`: React frontend (pages, components, hooks, lib).
  - `pages/HomePage.tsx`: Main assistant interface (rewrite as needed).
  - `lib/chat.ts`: Client-side API wrapper for chat endpoints.
- `worker/`: Cloudflare Worker backend.
  - `agent.ts`: ChatAgent Durable Object for conversation state.
  - `userRoutes.ts`: Custom API routes (e.g., `/api/sessions`).
  - Do not modify core files like `index.ts` or bindings in `wrangler.toml`.
- Config: `tailwind.config.js` (styling), `vite.config.ts` (build).

### Extending the App

- **Add Tools**: Extend `worker/tools.ts` with new functions or MCP servers in `worker/mcp-client.ts`.
- **UI Components**: Use shadcn/ui imports (e.g., `import { Button } from '@/components/ui/button';`). Add custom components in `src/components/`.
- **Sessions**: Leverage `chatService` methods like `createSession()`, `listSessions()`.
- **Animations**: Use Framer Motion for message bubbles and transitions.
- **State**: Use Zustand for local state; avoid complex selectors to prevent re-render loops.

### Linting and Building

- Lint: `bun run lint`
- Build: `bun run build` (outputs to `dist/` for deployment).
- Preview: `bun run preview`

Ensure no runtime errors (e.g., infinite loops from setState in render or improper Zustand selectors).

## Deployment

Deploy to Cloudflare Workers for production:

1. Build the project:
   ```
   bun run build
   ```

2. Deploy using Wrangler:
   ```
   bun run deploy
   ```

   This bundles the Worker and static assets, binding Durable Objects (`CHAT_AGENT`, `APP_CONTROLLER`).

3. Configure in Cloudflare Dashboard:
   - Set vars: `CF_AI_BASE_URL`, `CF_AI_API_KEY`, etc.
   - Enable Observability for logs and metrics.
   - Assets are served as a single-page app (SPA) with Worker-first routing for `/api/*`.

For one-click deployment:

[![Deploy to Cloudflare]([cloudflarebutton])]([cloudflarebutton])

The app will be live at `https://{project-name}.{your-subdomain}.workers.dev`. Sessions persist via Durable Objects.

### Environment Notes

- AI requests are rate-limited across shared capacity; monitor via Cloudflare logs.
- MCP tools require server configurations in `worker/mcp-client.ts`.
- No client-side API keys; all calls proxy through the Worker.

## Contributing

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/amazing-feature`).
3. Commit changes (`git commit -m 'Add some amazing feature'`).
4. Push to the branch (`git push origin feature/amazing-feature`).
5. Open a Pull Request.

Follow the codebase standards: TypeScript strict mode, Tailwind v3-safe utilities, and shadcn/ui composition. Test for responsiveness and accessibility.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.