const MAX_PERSIST_AGE_MS = 4 * 60 * 60 * 1000; // 4 hours

export function loadApplySession(storageKey) {
  try {
    const raw =
      sessionStorage.getItem(storageKey) || localStorage.getItem(storageKey);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;

    if (parsed.savedAt && Date.now() - parsed.savedAt > MAX_PERSIST_AGE_MS) {
      clearApplySession(storageKey);
      return null;
    }

    const step = Number(parsed.step);
    const mobile = typeof parsed.mobile === "string" ? parsed.mobile.trim() : "";

    // Never restore past Step 1 without an active mobile identifier
    if (!Number.isInteger(step) || step < 2 || step > 8 || !mobile) {
      return null;
    }

    return {
      ...parsed,
      step,
      mobile,
    };
  } catch {
    return null;
  }
}

export function saveApplySession(storageKey, sessionData) {
  try {
    if (!sessionData || !sessionData.mobile || Number(sessionData.step) < 2) {
      return;
    }
    const serialized = JSON.stringify({
      ...sessionData,
      savedAt: Date.now(),
    });
    sessionStorage.setItem(storageKey, serialized);
    localStorage.setItem(storageKey, serialized);
  } catch {
    // Ignore storage quota or private-mode access errors
  }
}

export function clearApplySession(storageKey) {
  try {
    sessionStorage.removeItem(storageKey);
    localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage access errors
  }
}
