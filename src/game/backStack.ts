/**
 * Open popovers and dialogs, the newest last: Escape (App) and Android's Back button (nativeBackButton)
 * close the newest one before they mean anything to the screen behind it.
 */
const handlers: (() => void)[] = [];

/** `close` answers the next Back / Escape, until the returned undo runs */
export function pushBackHandler(close: () => void): () => void {
  handlers.push(close);
  return () => {
    const i = handlers.lastIndexOf(close);
    if (i >= 0) handlers.splice(i, 1);
  };
}

/** Closes the newest open popover; false when there is none, so Back is the screen's to answer */
export function closeNewestPopover(): boolean {
  const close = handlers[handlers.length - 1];
  close?.();
  return close !== undefined;
}
