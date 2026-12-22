const majorVersion = Number(process.versions.node.split(".")[0]);

if (majorVersion < 20) {
  console.error(
    `employee-ai-agent requires Node.js 20 or newer; found ${process.versions.node}. Run nvm use in this project directory, or install and select Node.js 20+.`,
  );
  process.exit(1);
}
