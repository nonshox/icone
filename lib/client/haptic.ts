"use client";

type HapticKind = "light" | "success" | "error";

/**
 * Best-effort Telegram haptics. A normal browser (or an old Telegram client)
 * simply does nothing; failures never break an action.
 */
export function haptic(kind: HapticKind = "light"): void {
  try {
    const webapp = (
      window as unknown as {
        Telegram?: {
          WebApp?: {
            HapticFeedback?: {
              impactOccurred: (style: string) => void;
              notificationOccurred: (type: string) => void;
            };
          };
        };
      }
    ).Telegram?.WebApp;

    const feedback = webapp?.HapticFeedback;
    if (!feedback) return;
    if (kind === "light") feedback.impactOccurred("light");
    else feedback.notificationOccurred(kind === "success" ? "success" : "error");
  } catch {
    // Haptics are optional.
  }
}
