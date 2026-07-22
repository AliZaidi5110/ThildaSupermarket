import { STORE } from "./store";

export type OpenStatus = {
  isOpen: boolean;
  label: string;
  todayLabel: string;
};

function getLondonParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: STORE.timezone,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return {
    weekday: get("weekday"),
    hour: Number(get("hour") === "24" ? "0" : get("hour")),
    minute: Number(get("minute")),
  };
}

export function getOpenStatus(date = new Date()): OpenStatus {
  const { weekday, hour, minute } = getLondonParts(date);
  const today =
    STORE.openingHours.find((h) => h.day === weekday) ??
    STORE.openingHours[6];

  if (today.closed || !today.open || !today.close) {
    return {
      isOpen: false,
      label: "Closed",
      todayLabel: "Closed on Sundays",
    };
  }

  const nowMins = hour * 60 + minute;
  const [oh, om] = today.open.split(":").map(Number);
  const [ch, cm] = today.close.split(":").map(Number);
  const openMins = oh * 60 + om;
  const closeMins = ch * 60 + cm;
  const isOpen = nowMins >= openMins && nowMins < closeMins;

  const fmt = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    const period = h >= 12 ? "pm" : "am";
    const h12 = h % 12 || 12;
    return m === 0 ? `${h12}${period}` : `${h12}:${String(m).padStart(2, "0")}${period}`;
  };

  return {
    isOpen,
    label: isOpen ? "Open Now" : "Closed",
    todayLabel: `${fmt(today.open)}–${fmt(today.close)}`,
  };
}
