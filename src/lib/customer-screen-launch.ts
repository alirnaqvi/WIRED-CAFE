import { customerWindowFeatures, customerWindowTarget, type ScreenBox } from "@/lib/customer-window";

const WINDOW_NAME = "wired-customer";

type ScreenInfo = {
  availLeft: number;
  availTop: number;
  availWidth: number;
  availHeight: number;
  isPrimary: boolean;
  label?: string;
};

type ScreenDetails = {
  screens: ScreenInfo[];
  currentScreen: ScreenInfo;
};

export type CustomerScreenOpen = "opened" | "opened-unplaced" | "blocked" | "single-screen";

let cachedFeatures = "popup,width=1280,height=800";

export function secondScreenConnected(): boolean {
  return Boolean((window.screen as Screen & { isExtended?: boolean }).isExtended);
}

export async function openCustomerScreenOnHdmi(options?: { allowSingleScreen?: boolean }): Promise<CustomerScreenOpen> {
  const extended = secondScreenConnected();
  if (!extended && !options?.allowSingleScreen) return "single-screen";

  // Open before any await so a tap still counts as the gesture Chrome requires.
  const child = window.open("/customer", WINDOW_NAME, cachedFeatures);
  if (!child) return "blocked";
  if (!extended) {
    window.focus();
    return "opened";
  }

  const placed = await placeOnHdmi(child);
  window.focus();
  return placed ? "opened" : "opened-unplaced";
}

async function placeOnHdmi(child: Window): Promise<boolean> {
  const details = await readScreens();
  if (!details || child.closed) return false;
  const target = customerWindowTarget(screenBoxes(details));
  if (!target) return false;
  cachedFeatures = customerWindowFeatures(target);
  child.moveTo(Math.round(target.left), Math.round(target.top));
  child.resizeTo(Math.max(640, Math.round(target.width)), Math.max(480, Math.round(target.height)));
  return true;
}

async function readScreens(): Promise<ScreenDetails | null> {
  const getScreenDetails = (window as Window & { getScreenDetails?: () => Promise<ScreenDetails> }).getScreenDetails;
  if (!getScreenDetails) return null;
  try {
    return await getScreenDetails();
  } catch {
    return null;
  }
}

function screenBoxes(details: ScreenDetails): ScreenBox[] {
  return details.screens.map((screen) => ({
    left: screen.availLeft,
    top: screen.availTop,
    width: screen.availWidth,
    height: screen.availHeight,
    current: screen === details.currentScreen,
    primary: screen.isPrimary,
    label: screen.label,
  }));
}
