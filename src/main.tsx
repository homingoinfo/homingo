import { createRoot } from "react-dom/client";
import "./index.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The app root element was not found.");
}

const root = createRoot(rootElement);
const missingConfig = [
  ["VITE_SUPABASE_URL", import.meta.env.VITE_SUPABASE_URL],
  ["VITE_SUPABASE_PUBLISHABLE_KEY", import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY],
]
  .filter(([, value]) => !value)
  .map(([name]) => name);

if (missingConfig.length > 0) {
  root.render(
    <main style={{ maxWidth: 640, margin: "10vh auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <h1>App configuration is missing</h1>
      <p>
        Add these environment variables to your deployment and redeploy:
        {" "}
        <strong>{missingConfig.join(", ")}</strong>
      </p>
    </main>,
  );
} else {
  void import("./App.tsx")
    .then(({ default: App }) => root.render(<App />))
    .catch((error: unknown) => {
      console.error("Failed to start the app:", error);
      root.render(
        <main style={{ maxWidth: 640, margin: "10vh auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
          <h1>App failed to start</h1>
          <p>Check the browser console for details, then refresh the page.</p>
        </main>,
      );
    });
}
