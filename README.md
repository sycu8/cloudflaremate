# WhisperMate
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/cloudflare/workers-sdk/tree/main/templates/vite-cf-agents-runner)
WhisperMate is a polished, minimal AI assistant designed for users to ask questions about the owner's ChatGPT knowledge, Cloudflare-specific expertise, and other integrated knowledge sources. It features a single-page, mobile-first React application built with Vite, running on Cloudflare Workers and Agents, with Durable Objects for conversation persistence. The app leverages existing ChatAgent and AppController endpoints to deliver a visually exceptional, accessible, and delightful user interface using shadcn/ui components and Tailwind CSS.
## Key Features
- **Elegant Conversational Interface**: A beautiful, responsive single-page application with a hero section, session sidebar, main chat column, and composer.
- **Advanced Session Management**: Create, switch, rename, and delete chat sessions.
- **Data Portability**: Export individual sessions or all sessions as a JSON file. Import sessions from a file with conflict resolution.
- **Session Tagging**: Organize conversations with customizable tags (e.g., 'Cloudflare', 'Development').
- **Streaming Responses**: Real-time AI replies with a live typing effect for a dynamic user experience.
- **Tool Integration**: Displays results from tools like web search and weather with expandable, inspectable details.
- **User Preferences**: Customize the default AI model, toggle streaming, and manage custom tags.
- **Usage Awareness**: A clear notice in the footer regarding shared AI request limits to manage user expectations.
- **Responsive & Accessible**: Designed mobile-first, ensuring a seamless experience on any device, with a focus on accessibility.
## Technology Stack
- **Frontend**: React 18.x, Vite, Tailwind CSS v3, shadcn/ui, Framer Motion, Lucide React, Sonner (toasts), Zustand.
- **Backend**: Cloudflare Workers, Hono, Cloudflare Agents SDK (Durable Objects), OpenAI SDK (via Cloudflare AI Gateway), MCP SDK.
- **Development**: TypeScript, ESLint, Bun.
## Quick Start
### Prerequisites
- [Bun](https://bun.sh/) installed.
- A Cloudflare account with Workers enabled.
- Environment variables configured for your Cloudflare account.
### Installation
1.  **Clone the repository:**
    ```bash
    git clone <repository-url>
    cd whispermate
    ```
2.  **Install dependencies:**
    ```bash
    bun install
    ```
3.  **Configure Environment Variables:**
    Create a `.dev.vars` file in the root directory or configure secrets in your Cloudflare dashboard.
    ```ini
    # .dev.vars
    CF_AI_BASE_URL="https://gateway.ai.cloudflare.com/v1/YOUR_ACCOUNT_ID/YOUR_GATEWAY_ID/openai"
    CF_AI_API_KEY="YOUR_CLOUDFLARE_API_KEY"
    # Optional, for web_search tool
    SERPAPI_KEY="YOUR_SERPAPI_KEY"
    ```
4.  **Generate TypeScript types for Cloudflare bindings:**
    ```bash
    bun run cf-typegen
    ```
## Usage
### Running Locally
Start the development server, which includes the Vite frontend and the local Wrangler server for the worker:
```bash
bun run dev
```
The application will be available at `http://localhost:3000`.
### Key Interactions
- **Start Chatting**: Type a message in the composer. A new session is automatically created.
- **Manage Sessions**: Use the sidebar to create, switch, rename, delete, import, or export sessions.
- **Inspect Tools**: When the AI uses a tool, a badge will appear. Click it to open the Tool Inspector and view detailed inputs and outputs.
- **Customize Settings**: Click the settings icon in the composer to change the default model, toggle streaming, and manage your custom tags.
## Development
### Project Structure
-   `src/`: React frontend application.
    -   `pages/HomePage.tsx`: The main single-page application component.
    -   `components/chat/`: Core components for the chat interface (`ChatShell`, `ChatWindow`, etc.).
    -   `lib/assistant.ts`: High-level client service for managing sessions, preferences, and API calls.
-   `worker/`: Cloudflare Worker backend.
    -   `agent.ts`: The `ChatAgent` Durable Object for managing conversation state.
    -   `app-controller.ts`: The `AppController` Durable Object for managing session metadata.
    -   `userRoutes.ts`: API routes for session management.
### Troubleshooting
-   **Rate Limiting**: The footer contains a notice about shared AI request capacity. If you encounter throttling, please wait and retry your request later.
-   **Session Persistence**: Sessions are stored in Cloudflare Durable Objects. If you clear your browser's local storage, you will lose session tags, but the conversation history will remain on the server.
-   **Tool Failures**: The `web_search` tool requires a `SERPAPI_KEY`. If not provided, it will fall back to providing a Google search link.
## Deployment
1.  **Build the project:**
    ```bash
    bun run build
    ```
2.  **Deploy to Cloudflare Workers:**
    ```bash
    bun run deploy
    ```
This command bundles the worker and static assets, binds the Durable Objects, and deploys them to your Cloudflare account. Ensure your environment variables are set as secrets in the production environment.