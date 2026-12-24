export type StoneColor = "purple" | "pink" | "green" | "slate" | "blue" | "violet" | "lime";

export const team = [
  { name: "Sara", role: "Product", img: 5 },
  { name: "Liam", role: "Growth", img: 12 },
  { name: "Lara", role: "Design", img: 20 },
  { name: "Noah", role: "Sales", img: 33 },
  { name: "Mia", role: "Support", img: 44 },
  { name: "Ethan", role: "Ops", img: 51 },
  { name: "Ava", role: "Finance", img: 57 },
  { name: "Leo", role: "Eng", img: 15 },
];

export type Product = {
  name: string;
  sku: string;
  price: number;
  stock: number;
  color: StoneColor;
  badge?: "Low stock" | "New" | "Best seller";
  rating: number;
  sales: number;
  category: string;
};

export const products: Product[] = [
  { name: "Aura Orb Lamp", sku: "AUR-01", price: 49.0, stock: 58, color: "blue", badge: "New", rating: 4.8, sales: 1240, category: "Lamps" },
  { name: "Pulse Wellness Capsule", sku: "PLS-02", price: 88.0, stock: 3, color: "purple", badge: "Low stock", rating: 4.6, sales: 860, category: "Wellness" },
  { name: "Orb Smartwatch", sku: "ORB-03", price: 129.0, stock: 41, color: "pink", rating: 4.9, sales: 2100, category: "Wearables" },
  { name: "Zenith Trail Mug", sku: "ZEN-04", price: 24.0, stock: 86, color: "green", badge: "Best seller", rating: 4.7, sales: 3120, category: "Mugs" },
  { name: "Echo Lunar Speaker", sku: "ECH-05", price: 96.0, stock: 2, color: "slate", badge: "Low stock", rating: 4.5, sales: 540, category: "Audio" },
  { name: "Orbit Air Diffuser", sku: "ORB-06", price: 39.0, stock: 64, color: "violet", rating: 4.6, sales: 980, category: "Wellness" },
  { name: "Palm Forest Band", sku: "PLM-07", price: 72.0, stock: 1, color: "lime", badge: "Low stock", rating: 4.4, sales: 410, category: "Wearables" },
  { name: "Luxe Halo Handcream", sku: "LUX-08", price: 18.0, stock: 74, color: "purple", rating: 4.8, sales: 1760, category: "Beauty" },
];

export const topProducts = [
  { name: "Luxe Magnetic Charger", sku: "LUX-11", color: "pink" as StoneColor, price: 34 },
  { name: "Zenith Trail Mug", sku: "ZEN-04", color: "green" as StoneColor, price: 24 },
  { name: "Pulse Capsule", sku: "PLS-02", color: "purple" as StoneColor, price: 88 },
];

export const activity = [
  { name: "Louis Carter", text: "purchased a Zenith Trail Mug", img: 12, time: "1m ago", tag: "Purchase" },
  { name: "Aurelia Price", text: "added an amount from the Zendesk app", img: 23, time: "3m ago", tag: "Payment" },
  { name: "Mason Brooks", text: "joined the Growth team", img: 17, time: "9m ago", tag: "Joined" },
  { name: "Isla Reed", text: "left a 5-star review on the Aura Orb Lamp", img: 29, time: "14m ago", tag: "Review" },
  { name: "Theo Grant", text: "updated pricing for Pulse Capsule", img: 41, time: "22m ago", tag: "Update" },
];

export const users = [
  { name: "Olivia Bennett", email: "olivia@aura.io", role: "Admin", status: "Active", plan: "Pro", spend: 1290, joined: "Nov 2", img: 5 },
  { name: "Noah Turner", email: "noah@aura.io", role: "Editor", status: "Active", plan: "Pro", spend: 840, joined: "Nov 4", img: 12 },
  { name: "Lara Collins", email: "lara@aura.io", role: "Editor", status: "Invited", plan: "Free", spend: 0, joined: "Nov 6", img: 20 },
  { name: "Ethan Walker", email: "ethan@aura.io", role: "Viewer", status: "Active", plan: "Team", spend: 420, joined: "Nov 8", img: 33 },
  { name: "Mia Foster", email: "mia@aura.io", role: "Editor", status: "Active", plan: "Pro", spend: 610, joined: "Nov 10", img: 44 },
  { name: "Liam Hayes", email: "liam@aura.io", role: "Viewer", status: "Blocked", plan: "Free", spend: 0, joined: "Nov 12", img: 51 },
  { name: "Ava Morgan", email: "ava@aura.io", role: "Admin", status: "Active", plan: "Team", spend: 1580, joined: "Nov 13", img: 57 },
  { name: "Leo Sanders", email: "leo@aura.io", role: "Editor", status: "Active", plan: "Pro", spend: 390, joined: "Nov 15", img: 15 },
];

export const revenueDaily = [
  { m: "Nov 14", v: 4.2 },
  { m: "Nov 15", v: 6.1 },
  { m: "Nov 16", v: 5.4 },
  { m: "Nov 17", v: 8.2 },
  { m: "Nov 18", v: 7.1 },
  { m: "Nov 19", v: 9.8 },
  { m: "Nov 20", v: 8.9 },
  { m: "Nov 21", v: 11.4 },
  { m: "Nov 22", v: 10.2 },
  { m: "Nov 23", v: 12.3 },
];

export const revenueMonthly = [
  { m: "Jun", v: 28 },
  { m: "Jul", v: 34 },
  { m: "Aug", v: 31 },
  { m: "Sep", v: 39 },
  { m: "Oct", v: 44 },
  { m: "Nov", v: 51 },
];

export const traffic = [
  { name: "Direct", value: 42, color: "#6e5cf2" },
  { name: "Organic", value: 31, color: "#a3e635" },
  { name: "Social", value: 18, color: "#60a5fa" },
  { name: "Referral", value: 9, color: "#f472b6" },
];

export const funnel = [
  { step: "Visits", value: 100, label: "84,120" },
  { step: "Product views", value: 62, label: "52,150" },
  { step: "Add to cart", value: 28, label: "23,550" },
  { step: "Purchase", value: 9, label: "7,570" },
];

export const countries = [
  { name: "United States", flag: "🇺🇸", value: 38 },
  { name: "United Kingdom", flag: "🇬🇧", value: 22 },
  { name: "Germany", flag: "🇩🇪", value: 14 },
  { name: "France", flag: "🇫🇷", value: 11 },
  { name: "Canada", flag: "🇨🇦", value: 9 },
];
