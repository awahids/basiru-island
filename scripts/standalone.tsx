import "pixi.js/unsafe-eval";
import { createRoot } from "react-dom/client";
import IslandGame from "../src/ui/IslandGame";

createRoot(document.getElementById("root")!).render(<IslandGame />);
