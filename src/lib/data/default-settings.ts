import type { Settings } from "@/lib/domain/types";

/** Round sample amounts, not real PhilHealth rates. Medical rates split 70% hospital, 30% doctors. */
export const DEFAULT_SETTINGS: Settings = {
  discountRates: { SENIOR: 20, PWD: 20, PERSONAL: 5 },
  signatureStyle: "TYPED",
  caseRates: [
    { code: "J18.9", description: "Pneumonia, unspecified organism", kind: "MEDICAL", hci: 10500, pf: 4500 },
    { code: "I10", description: "Essential hypertension", kind: "MEDICAL", hci: 6300, pf: 2700 },
    { code: "A09", description: "Infectious gastroenteritis", kind: "MEDICAL", hci: 4200, pf: 1800 },
    { code: "A97.9", description: "Dengue fever", kind: "MEDICAL", hci: 7000, pf: 3000 },
    { code: "59400", description: "Normal delivery", kind: "PROCEDURE", hci: 5000, pf: 3000 },
    { code: "66983", description: "Cataract extraction", kind: "PROCEDURE", hci: 9600, pf: 6400 },
    { code: "90935", description: "Hemodialysis", kind: "PROCEDURE", hci: 3500, pf: 500 },
  ],
};
