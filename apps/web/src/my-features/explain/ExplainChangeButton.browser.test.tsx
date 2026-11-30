import { EnvironmentId, MessageId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../../index.css";
import { render } from "../../../test/render";
import {
  TimelineRowCtx,
  type TimelineRowSharedState,
} from "../../components/chat/timelineRowContext";
import type { ChatMessage } from "../../types";
import { ExplainChangeButton } from "./ExplainChangeButton";

const STORAGE_KEY = "t3code:my-features";
const threadRef = {
  environmentId: EnvironmentId.make("environment-test"),
  threadId: ThreadId.make("thread-test"),
};
const message: ChatMessage = {
  id: MessageId.make("message-test"),
  role: "assistant",
  text: "Done.",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  runId: null,
  streaming: false,
};

// Starts each test with empty storage and clears it again when the test ends.
function cleanStorage(saved?: string): Disposable {
  localStorage.clear();
  if (saved !== undefined) localStorage.setItem(STORAGE_KEY, saved);
  return { [Symbol.dispose]: () => localStorage.clear() };
}

// Only `threadRef` is read by the button.
const rowContext = { threadRef } as TimelineRowSharedState;
const button = () => page.getByTestId("my-features-explain-button");

describe("ExplainChangeButton", () => {
  it("renders nothing while its switch is off", async () => {
    using _storage = cleanStorage();
    await using screen = await render(
      <TimelineRowCtx value={rowContext}>
        <ExplainChangeButton message={message} />
      </TimelineRowCtx>,
    );

    await expect.element(button()).not.toBeInTheDocument();
    expect(screen.container).toBeEmptyDOMElement();
  });

  it("renders nothing with the switch on when the reply has no changed files", async () => {
    using _storage = cleanStorage('{"explain-change":true}');
    await using screen = await render(
      <TimelineRowCtx value={rowContext}>
        <ExplainChangeButton message={message} />
      </TimelineRowCtx>,
    );

    await expect.element(button()).not.toBeInTheDocument();
    expect(screen.container).toBeEmptyDOMElement();
  });
});
