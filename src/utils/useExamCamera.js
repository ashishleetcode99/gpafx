import { useCallback, useEffect, useRef, useState } from "react";

// Shows that the student's camera is on and not covered. The picture stays in the browser:
// nothing is recorded or sent.

const CHECK_MS = 2000;
const BAD_CHECKS = 3; // a short hiccup is not a problem
const FLAT_PICTURE = 6; // brightness spread (0 to 255) of a covered lens; a dim room has more

export const CAMERA_MESSAGES = {
  idle: "Camera is off.",
  starting: "Waiting for the camera. If the browser asks, choose Allow.",
  on: "Camera is on.",
  denied: "The camera is blocked. Click the camera or lock icon near the address bar, allow the camera, then try again.",
  missing: "No camera was found. Connect a camera, or open the test on a phone or laptop that has one.",
  failed: "The camera could not start. Close other apps that use it, such as Zoom or Meet, then try again.",
  stopped: "The camera stopped working or was turned off.",
  covered: "The camera is covered or its picture is blank. Uncover it and sit where there is light.",
};

const problemFrom = (err) => {
  if (err?.name === "NotAllowedError" || err?.name === "SecurityError") return "denied";
  if (err?.name === "NotFoundError" || err?.name === "OverconstrainedError") return "missing";
  return "failed";
};

/** Whether the picture is one flat shade, as when a finger, tape or shutter covers the lens. */
function isFlat(video, canvas) {
  if (video.readyState < 2) return false;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const shades = [];
  for (let i = 0; i < data.length; i += 4) shades.push((data[i] + data[i + 1] + data[i + 2]) / 3);
  const mean = shades.reduce((sum, v) => sum + v, 0) / shades.length;
  return Math.sqrt(shades.reduce((sum, v) => sum + (v - mean) ** 2, 0) / shades.length) < FLAT_PICTURE;
}

/** `status` is a key of CAMERA_MESSAGES. The camera is switched off when the page closes. */
export function useExamCamera() {
  const [stream, setStream] = useState(null);
  const [status, setStatus] = useState("idle");
  const streamRef = useRef(null);
  const asking = useRef(false);
  const mounted = useRef(true);

  const startCamera = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    setStatus("starting");
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser gives no access to a camera");
      const next = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: "user" },
        audio: false,
      });
      if (!mounted.current) {
        next.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = next;
      setStream(next);
      setStatus("on");
    } catch (err) {
      console.warn("Camera did not start:", err);
      setStatus(problemFrom(err));
    } finally {
      asking.current = false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!stream) return;
    const [track] = stream.getVideoTracks();
    const video = Object.assign(document.createElement("video"), { muted: true, playsInline: true, srcObject: stream });
    video.play().catch((err) => console.warn("Camera check could not play the picture:", err));
    const canvas = Object.assign(document.createElement("canvas"), { width: 32, height: 24 });
    let badChecks = 0;
    const timer = setInterval(() => {
      if (document.hidden) return; // browsers pause the camera of a hidden tab
      if (track.readyState === "ended") {
        setStatus("stopped");
        return;
      }
      const problem = track.muted ? "stopped" : isFlat(video, canvas) ? "covered" : null;
      badChecks = problem ? badChecks + 1 : 0;
      if (!problem) setStatus("on");
      else if (badChecks >= BAD_CHECKS) setStatus(problem);
    }, CHECK_MS);
    return () => {
      clearInterval(timer);
      video.srcObject = null;
    };
  }, [stream]);

  return { stream, status, startCamera };
}
