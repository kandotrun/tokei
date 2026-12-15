export function formatTimeCode(timeCode: string): string {
  const code = timeCode.trim();
  // Calendar year: 2025CY00
  const cy = /^(\d{4})CY00$/i.exec(code);
  if (cy) return `${cy[1]}年`;

  // Fiscal year: 2025FY00
  const fy = /^(\d{4})FY00$/i.exec(code);
  if (fy) return `${fy[1]}年度`;

  // Monthly: 20261000 (YYYYMM00)
  const monthly = /^(\d{4})(0[1-9]|1[0-2])00$/.exec(code);
  if (monthly) return `${monthly[1]}年${Number(monthly[2])}月`;

  // Quarterly: 20261Q00 or 2026Q100
  const q1 = /^(\d{4})([1-4])Q00$/i.exec(code);
  if (q1) return `${q1[1]}年Q${q1[2]}`;
  const q2 = /^(\d{4})Q([1-4])00$/i.exec(code);
  if (q2) return `${q2[1]}年Q${q2[2]}`;

  // Half-year: 20261H00 or 2026H100
  const h1 = /^(\d{4})([12])H00$/i.exec(code);
  if (h1) return `${h1[1]}年${h1[2] === "1" ? "上期" : "下期"}`;
  const h2 = /^(\d{4})H([12])00$/i.exec(code);
  if (h2) return `${h2[1]}年${h2[2] === "1" ? "上期" : "下期"}`;

  return code;
}

export function timeSortKey(timeCode: string): number {
  const code = timeCode.trim();
  const monthly = /^(\d{4})(0[1-9]|1[0-2])00$/.exec(code);
  if (monthly) {
    return Number(monthly[1]) * 10000 + Number(monthly[2]) * 100 + 10;
  }
  const q1 = /^(\d{4})([1-4])Q00$/i.exec(code);
  if (q1) {
    return Number(q1[1]) * 10000 + Number(q1[2]) * 300 + 20;
  }
  const q2 = /^(\d{4})Q([1-4])00$/i.exec(code);
  if (q2) {
    return Number(q2[1]) * 10000 + Number(q2[2]) * 300 + 20;
  }
  const half = /^(\d{4})(?:([12])H|H([12]))00$/i.exec(code);
  if (half) {
    // Sort after the quarter ending in the same month and before the annual total.
    return Number(half[1]) * 10000 + Number(half[2] ?? half[3]) * 600 + 25;
  }
  const cy = /^(\d{4})CY00$/i.exec(code);
  if (cy) {
    return Number(cy[1]) * 10000 + 1230;
  }
  const fy = /^(\d{4})FY00$/i.exec(code);
  if (fy) {
    return Number(fy[1]) * 10000 + 1240;
  }
  const yearOnly = /^(\d{4})/.exec(code);
  if (yearOnly) {
    return Number(yearOnly[1]) * 10000;
  }
  return 0;
}

export function formatCycle(cycle?: string): string {
  switch (cycle) {
    case "1":
      return "月次";
    case "2":
      return "四半期";
    case "3":
      return "年次";
    case "4":
      return "年度";
    default:
      return cycle ?? "";
  }
}

export function formatSeasonal(seasonal?: string): string {
  switch (seasonal) {
    case "1":
      return "原数値";
    case "2":
      return "季節調整値";
    default:
      return seasonal ?? "";
  }
}

export function formatValueWithUnit(rawValue: string, unit: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return "-";
  const num = Number(trimmed);
  let formatted = trimmed;
  if (!Number.isNaN(num) && /^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
    const parts = trimmed.split(".");
    const intPart = parts[0]!;
    const decPart = parts[1];
    const sign = intPart.match(/^[+-]/)?.[0] ?? "";
    const digits = sign ? intPart.slice(1) : intPart;
    const withCommas = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    formatted = decPart !== undefined ? `${sign}${withCommas}.${decPart}` : `${sign}${withCommas}`;
  }
  if (!unit) return formatted;
  return unit === "%" ? `${formatted}%` : `${formatted} ${unit}`;
}
