import { useCallback, useEffect, useRef, useState } from "react";

// What a browser can do to protect an exam. It cannot see screenshots taken by the operating
// system or by a phone, or a second device, so everything here is a deterrent and a record.

const FOCUS_CHECK_MS = 300; // ignores focus flickers
const REPEAT_MS = 1000; // one key press can arrive as both keydown and keyup
const MODIFIER_KEYS = ["Control", "Shift", "Alt", "AltGraph", "Meta", "CapsLock"];
const ZOOM_KEYS = ["+", "-", "=", "0"];
const TEXT_EDIT_KEYS = ["a", "z", "y", "backspace", "delete", "arrowleft", "arrowright", "home", "end"];
const BLOCKED_PLAIN_KEYS = ["F1", "F3", "F5", "F6", "F7", "F10", "F11", "ContextMenu", "Escape"];

const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

/** False on iPhone, where Safari allows full screen only for videos. */
export const canUseFullscreen = () =>
  Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);

/** Must be called straight from a click. Resolves to whether the page is now in full screen. */
export async function enterFullscreen() {
  if (!canUseFullscreen()) return false;
  if (fullscreenElement()) return true;
  const root = document.documentElement;
  try {
    await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : root.webkitRequestFullscreen());
    return true;
  } catch (err) {
    console.warn("Full screen was refused:", err);
    return false;
  }
}

/** Chrome and Edge only: in full screen, sends keys such as Esc and Alt+Tab to the page first. */
export async function lockKeyboard() {
  if (!navigator.keyboard?.lock) return;
  try {
    await navigator.keyboard.lock();
  } catch (err) {
    console.warn("Keyboard lock was refused:", err);
  }
}

export function leaveFullscreen() {
  navigator.keyboard?.unlock?.();
  if (!fullscreenElement()) return;
  Promise.resolve(document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen())
    .catch((err) => console.warn("Could not leave full screen:", err));
}

/** The rule a key press breaks: a violation type, "blocked" (stopped, no warning), or null. */
export function classifyKey(e, isTyping) {
  if (e.key === "PrintScreen") return "screenshot";
  if (MODIFIER_KEYS.includes(e.key)) return null;
  if (e.key === "F12") return "devtools";
  if (BLOCKED_PLAIN_KEYS.includes(e.key)) return "blocked";

  const command = e.ctrlKey || e.metaKey;
  // AltGr types ordinary characters on many keyboards and reports itself as Ctrl+Alt
  if ((!command && !e.altKey) || e.getModifierState?.("AltGraph")) return null;

  const key = (e.key || "").toLowerCase();
  const letter = e.code?.startsWith("Key") ? e.code.slice(3).toLowerCase() : key;
  if (e.metaKey && e.shiftKey && (letter === "s" || /^Digit[3-6]$/.test(e.code))) return "screenshot";
  if (command && (e.shiftKey || e.altKey) && ["i", "j", "c"].includes(letter)) return "devtools";
  if (command && letter === "u") return "devtools";
  if (command && letter === "p") return "print";
  if (command && letter === "s") return "save_page";
  if (command && ZOOM_KEYS.includes(key)) return null;
  if (isTyping && TEXT_EDIT_KEYS.includes(e.code?.startsWith("Key") ? letter : key)) return null;
  return "blocked";
}

/**
 * Watches the page while `active`. Nothing is reported until `armed`, so permission prompts at
 * the start are not counted. One absence is one violation, however many events it causes.
 */
export function useExamGuard({ active, armed, onViolation, onBlocked }) {
  const [covered, setCovered] = useState(false); // hide the questions
  const [outsideFullscreen, setOutsideFullscreen] = useState(false);
  const fullscreenRequired = useRef(false);
  const reported = useRef(false);
  const handlers = useRef({});
  handlers.current = { onViolation, onBlocked };
  const armedRef = useRef(armed);
  armedRef.current = armed;
  const checkRef = useRef(() => {});

  const requestFullscreen = useCallback(async () => {
    // If the browser refuses, carry on without it rather than lock the student out
    fullscreenRequired.current = await enterFullscreen();
    checkRef.current();
    return fullscreenRequired.current;
  }, []);

  useEffect(() => {
    if (!active) return;
    // On phones the keyboard and the notification shade also take focus away
    const tracksFocus = window.matchMedia("(pointer: fine)").matches;
    let focusTimer = null;
    let lastKey = { type: null, at: 0 };

    const absence = () => {
      if (document.hidden) return "tab_switch";
      if (fullscreenRequired.current && !fullscreenElement()) return "left_fullscreen";
      if (tracksFocus && !document.hasFocus()) return "window_switch";
      return null;
    };
    const report = () => {
      focusTimer = null;
      const type = absence();
      if (!type || reported.current || !armedRef.current) return;
      reported.current = true;
      handlers.current.onViolation(type);
    };
    const check = () => {
      const type = absence();
      setCovered(Boolean(type));
      setOutsideFullscreen(fullscreenRequired.current && !fullscreenElement());
      if (!type) {
        clearTimeout(focusTimer);
        focusTimer = null;
        reported.current = false;
      } else if (type === "tab_switch") {
        report(); // timers are slowed once the tab is hidden
      } else if (!focusTimer) {
        focusTimer = setTimeout(report, FOCUS_CHECK_MS);
      }
    };
    checkRef.current = check;

    const reportKey = (type) => {
      const now = Date.now();
      const repeated = lastKey.type === type && now - lastKey.at < REPEAT_MS;
      lastKey = { type, at: now };
      if (!repeated && armedRef.current) handlers.current.onViolation(type);
    };
    const onKey = (e) => {
      const isTyping = Boolean(e.target?.closest?.("input, textarea"));
      const type = classifyKey(e, isTyping);
      if (!type) return;
      // Windows sends PrintScreen only as keyup; everything else is handled on keydown
      if (e.type === "keyup" && type !== "screenshot") return;
      e.preventDefault();
      if (type === "screenshot") {
        navigator.clipboard?.writeText("Screenshots are not allowed during the exam.")
          .catch((err) => console.warn("Could not clear the clipboard:", err));
      }
      if (e.repeat) return;
      if (type === "blocked") handlers.current.onBlocked();
      else reportKey(type);
    };
    const onBlockedEvent = (e) => {
      e.preventDefault();
      if (e.type !== "dragstart") handlers.current.onBlocked();
    };
    const onPrint = () => reportKey("print");

    const blockedEvents = ["copy", "cut", "paste", "contextmenu", "dragstart", "drop"];
    document.addEventListener("visibilitychange", check);
    document.addEventListener("fullscreenchange", check);
    document.addEventListener("webkitfullscreenchange", check);
    window.addEventListener("blur", check);
    window.addEventListener("focus", check);
    window.addEventListener("beforeprint", onPrint);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    blockedEvents.forEach((name) => document.addEventListener(name, onBlockedEvent));
    check();

    return () => {
      clearTimeout(focusTimer);
      checkRef.current = () => {};
      reported.current = false;
      setCovered(false);
      setOutsideFullscreen(false);
      document.removeEventListener("visibilitychange", check);
      document.removeEventListener("fullscreenchange", check);
      document.removeEventListener("webkitfullscreenchange", check);
      window.removeEventListener("blur", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("beforeprint", onPrint);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      blockedEvents.forEach((name) => document.removeEventListener(name, onBlockedEvent));
    };
  }, [active]);

  // An absence that began before arming still counts if the student is away now
  useEffect(() => {
    if (armed) checkRef.current();
  }, [armed]);

  return { covered, outsideFullscreen, requestFullscreen };
}
