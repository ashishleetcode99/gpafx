// Shared by the exam page (what the student is told) and the teacher's timeline (what was logged)
const DEFAULT_MAX_WARNINGS = 3; // tests published before teachers could choose
export const HIGHEST_MAX_WARNINGS = 20;

/** The warning at which this test is submitted automatically. The server applies the same number. */
export const warningLimit = (test) => test?.maxWarnings || DEFAULT_MAX_WARNINGS;

export const EXAM_VIOLATIONS = {
  tab_switch: { label: "Switched tab, minimized or reloaded", message: "You switched tabs, minimized the exam window or reloaded the page." },
  window_switch: { label: "Opened another window or app", message: "Another window or app was opened over the exam." },
  left_fullscreen: { label: "Left full screen", message: "You left full screen. The exam must stay in full screen until you submit it." },
  stayed_away: { label: "Stayed away from the exam", message: "You stayed away from the exam. A warning is added every 20 seconds until you come back." },
  second_screen: { label: "Connected a second screen", message: "A second screen is connected. Only one screen is allowed during the exam." },
  camera_off: { label: "Camera off or covered", message: "Your camera is off or covered. It must stay on until you submit the exam." },
  screenshot: { label: "Screenshot key pressed", message: "A screenshot key was pressed. Screenshots of the exam are not allowed." },
  print: { label: "Tried to print", message: "Printing the exam is not allowed." },
  save_page: { label: "Tried to save the page", message: "Saving the exam page is not allowed." },
  devtools: { label: "Tried to open developer tools", message: "Developer tools are not allowed during the exam." },
};

export const violationLabel = (type) => EXAM_VIOLATIONS[type]?.label || "Exam rule broken";
