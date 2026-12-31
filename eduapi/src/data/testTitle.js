/**
 * Titles pasted from file names carry "_" where the name could not hold ":" or "|".
 * "UPSC Maths _ Percentage - Easy" becomes "UPSC Maths - Percentage - Easy", and "Mock_Test_1" becomes "Mock Test 1".
 */
export const cleanTitle = (title) =>
  String(title ?? '')
    .replace(/^[\s_]+|[\s_]+$/g, '')
    .replace(/\s+_+\s*|_+\s+/g, ' - ')
    .replace(/_+/g, ' ');

/** Cleans the titles of tests saved before this rule, also where results and notifications repeat them. Runs while the data loads, so a damaged entry is passed over. */
export function cleanSavedTitles(data) {
  const renamed = [];
  for (const test of data.mockTests || []) {
    if (!test) continue;
    const title = cleanTitle(test.title);
    if (!title || title === test.title) continue;
    renamed.push([test.title, title]);
    test.title = title;
  }
  for (const attempt of data.testAttempts || []) {
    if (attempt?.testTitle) attempt.testTitle = cleanTitle(attempt.testTitle) || attempt.testTitle;
  }
  for (const notification of data.notifications || []) {
    if (!notification) continue;
    for (const [before, after] of renamed) {
      for (const field of ['title', 'message']) {
        if (typeof notification[field] === 'string') notification[field] = notification[field].replaceAll(before, after);
      }
    }
  }
}
