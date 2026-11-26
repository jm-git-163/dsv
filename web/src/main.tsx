import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { store } from "./lib/store";
import { initInstall } from "./lib/install";
import { startAutoSteps } from "./lib/pedometer";

initInstall();
// 만보기: 처음에 한 번 동의했으면 앱을 열 때마다 저절로 걸음을 센다(누를 것 없음)
if (store.get<boolean | null>("steps_ok", null) === true) startAutoSteps();

document.documentElement.style.setProperty("--zoom", String(store.get("zoom", 1)));
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
