import { describe, expect, it } from "vite-plus/test";
import { isFrame, isIcon, isText } from "../src/index";
import type { DiagramNode } from "../src/index";
import { frame, icon, text } from "./fixtures/build";

describe("schema: ノードの種類", () => {
  const table: Array<[string, DiagramNode, [boolean, boolean, boolean]]> = [
    ["icon", icon("a", 0, 0), [false, true, false]],
    ["text", text("t", 0, 0), [false, false, true]],
    ["frame", frame("f", 0, 0, 96, 64), [true, false, false]],
  ];
  it.each(table)(
    "%s は isFrame / isIcon / isText のどれか1つだけが true",
    (_, n, expected) => {
      expect([isFrame(n), isIcon(n), isText(n)]).toEqual(expected);
    },
  );
});
