import { createServer } from "./server.ts";

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT ?? 3000);

const server = createServer();

server.on("error", (error: NodeJS.ErrnoException) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Error: port ${PORT} is already in use. Close the other program, or start with another port: PORT=3001 npm start`
      : error,
  );
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(
    `Wikipedia table plotter is running.\nOpen http://127.0.0.1:${PORT} in your browser. Press Ctrl+C to stop.`,
  );
});
