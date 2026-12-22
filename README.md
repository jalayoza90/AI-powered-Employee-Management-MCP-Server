# Employee Management MCP Server

A learning project for building an MCP server with Node.js and TypeScript. This repository currently contains only the project scaffold; it does not implement employee management functionality yet.

## Requirements

- Node.js 20 or newer
- npm

The current environment was checked with Node.js 14.17.3 and npm 6.14.13. Upgrade Node.js before running this project because the official MCP server package requires Node.js 20 or newer.

## Setup

Install dependencies:

```sh
npm install
```

Run the placeholder entry point in watch mode:

```sh
npm run dev
```

Compile TypeScript into `dist/`:

```sh
npm run build
```

Run the compiled entry point:

```sh
npm start
```

## Project layout

```text
src/        TypeScript source code
dist/       Compiled output (generated)
```

The project uses the official `@modelcontextprotocol/server` TypeScript server package and Zod for schemas when MCP tools are added.
