export const NIGERIAN_STATES = [
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "FCT",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Lagos",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
] as const;

const NORTHERN_STATES = new Set<string>([
  "Adamawa",
  "Bauchi",
  "Benue",
  "Borno",
  "FCT",
  "Gombe",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Nasarawa",
  "Niger",
  "Plateau",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
]);

export type ShippingDestination =
  | { method: "pickup" }
  | { method: "delivery"; city: string; state: string };

export function getShippingQuote(destination: ShippingDestination) {
  if (destination.method === "pickup") {
    return { fee: 0, estimate: "Ready in 1-2 business days" };
  }

  if (destination.state === "Edo" && /^benin(?:\s+city)?$/i.test(destination.city.trim())) {
    return { fee: 3000, estimate: "1-2 business days" };
  }

  if (NORTHERN_STATES.has(destination.state)) {
    return { fee: 7000, estimate: "5-7 business days" };
  }

  return { fee: 5000, estimate: "2-5 business days" };
}
