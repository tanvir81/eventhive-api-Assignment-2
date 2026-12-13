import app from "./app.js";
import config from "./config/index.js";
import { initDB } from "./db/index.js";

const startServer = async (): Promise<void> => {
  try {
    await initDB();

    app.listen(config.port, () => {
      console.log(`Server is running on port ${config.port}`);
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown startup error";
    console.error("Failed to start server:", message);
    process.exit(1);
  }
};

void startServer();
