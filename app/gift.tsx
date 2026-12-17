import React from "react";
import { createRoot } from "react-dom/client";
import { Story } from "./render";
const root = createRoot(document.getElementById("root")!);
const doc = JSON.parse(document.querySelector("#data")!.textContent!);
const mq = matchMedia("(min-width: 700px)");
function paint() {
  root.render(<Story doc={doc} wide={mq.matches} />);
}
paint();
mq.addEventListener("change", paint);
