export type ScreenBox = {
  left: number;
  top: number;
  width: number;
  height: number;
  current: boolean;
  primary: boolean;
  label?: string;
};

export function customerWindowTarget(screens: ScreenBox[]): ScreenBox | null {
  const others = screens.filter((screen) => !screen.current);
  if (others.length === 0) return null;
  return others.find((screen) => isHdmiScreen(screen)) ?? others.find((screen) => !screen.primary) ?? others[0];
}

export function customerWindowFeatures(target: ScreenBox | null): string {
  if (!target) return "popup,width=1280,height=800";
  const left = Math.round(target.left);
  const top = Math.round(target.top);
  const width = Math.max(640, Math.round(target.width));
  const height = Math.max(480, Math.round(target.height));
  return `popup,left=${left},top=${top},width=${width},height=${height}`;
}

function isHdmiScreen(screen: ScreenBox): boolean {
  return /hdmi|display\s*2|\bscreen\s*2\b/i.test(screen.label ?? "");
}
