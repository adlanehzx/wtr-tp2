import { createRoot } from "react-dom/client";
import Animateur from "./Animateur";
import App from "./App";

const page = window.location.pathname.startsWith("/admin") ? <Animateur /> : <App />;

createRoot(document.getElementById("root")!).render(page);
