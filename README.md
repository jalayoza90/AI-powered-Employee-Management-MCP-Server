# Employee Management MCP Server

A Node.js and TypeScript learning project using the official MCP TypeScript SDK v2. It currently exposes a single `health_check` tool; employee management tools and data are not implemented.

## Requirements

- Node.js 20 or newer
- npm

## Run

```sh
npm install
npm run dev
```

Build TypeScript into `dist/` and run the compiled server with:

```sh
npm run build
npm start
```

The server communicates over stdio. MCP messages use stdout, so startup and error logs are written to stderr.

## Project layout

- `src/index.ts` creates the MCP server, registers `health_check`, and connects the stdio transport.
- `tsconfig.json` configures strict TypeScript compilation from `src/` to `dist/`.
- `package.json` declares the official MCP v2 server SDK and development, build, and start scripts.
- `package-lock.json` records the installed dependency versions.
