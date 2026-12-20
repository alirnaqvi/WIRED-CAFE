export type CustomerLine = {
  name: string;
  detail: string | null;
  qty: number;
  amountPaisa: number;
};

export type CustomerPaid = {
  number: number;
  totalPaisa: number;
  changePaisa: number | null;
  method: "cash" | "card";
};

export type CustomerDisplay = {
  at: number;
  open: boolean;
  lines: CustomerLine[];
  totalPaisa: number;
  method: "cash" | "card";
  cashPaisa: number | null;
  changePaisa: number | null;
  shortPaisa: number | null;
  customerName: string | null;
  paid: CustomerPaid | null;
};

const STORAGE_KEY = "wired-customer-display";
const CHANNEL_NAME = "wired-customer-display";
const FRESH_MS = 8000;

export function idleCustomerDisplay(): CustomerDisplay {
  return {
    at: Date.now(),
    open: false,
    lines: [],
    totalPaisa: 0,
    method: "cash",
    cashPaisa: null,
    changePaisa: null,
    shortPaisa: null,
    customerName: null,
    paid: null,
  };
}

export function isCustomerDisplayLive(view: CustomerDisplay | null, now = Date.now()) {
  return !!view && view.open && now - view.at < FRESH_MS;
}

let channel: BroadcastChannel | null = null;

function displayChannel() {
  channel ??= new BroadcastChannel(CHANNEL_NAME);
  return channel;
}

let lastPublished = "";

export function publishCustomerDisplay(view: CustomerDisplay) {
  if (typeof window === "undefined") return;
  const payload = JSON.stringify(view);
  if (payload === lastPublished) return;
  lastPublished = payload;
  window.localStorage.setItem(STORAGE_KEY, payload);
  displayChannel().postMessage(view);
}

export function readCustomerDisplay(): CustomerDisplay | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as CustomerDisplay;
    if (!value || typeof value.at !== "number" || !Array.isArray(value.lines)) return null;
    return {
      ...value,
      customerName: typeof value.customerName === "string" && value.customerName.trim() ? value.customerName : null,
    };
  } catch {
    return null;
  }
}

export function subscribeCustomerDisplay(onChange: () => void) {
  const channel = new BroadcastChannel(CHANNEL_NAME);
  const notify = () => onChange();
  channel.addEventListener("message", notify);
  window.addEventListener("storage", notify);
  const timer = window.setInterval(notify, 2000);
  return () => {
    channel.removeEventListener("message", notify);
    channel.close();
    window.removeEventListener("storage", notify);
    window.clearInterval(timer);
  };
}
