const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function formatINR(value: unknown, currency?: string) {
  if (currency && currency.toUpperCase() !== "INR") return "";
  const text = String(value ?? "").trim();
  if (!currency && !/^(₹|INR\s*)/i.test(text)) return "";
  const amount = text.replace(/^(₹|INR)\s*/i, "").replaceAll(",", "");
  return /^\d+(\.\d+)?$/.test(amount) && Number(amount) > 0 ? rupees.format(Number(amount)) : "";
}
