export type Facility = {
  pan: string; // PhilHealth Accreditation Number
  name: string;
  street: string;
  city: string;
  province: string;
};

export type PartFourData = {
  representativeName: string;
  designation: string;
  dateSigned: string; // yyyy-mm-dd
};

// SAMPLE ONLY: replace with the logged-in clerk's facility from the shared table.
export const sampleFacility: Facility = {
  pan: "000000000",
  name: "SAMPLE GENERAL HOSPITAL",
  street: "123 SAMPLE STREET",
  city: "CALOOCAN CITY",
  province: "METRO MANILA",
};

// Run this when the clerk finalizes, not when saving a draft.
export function validatePartFour(data: PartFourData): string[] {
  const errors: string[] = [];
  if (!data.representativeName.trim()) errors.push("Enter the HCI representative's name.");
  if (!data.designation.trim()) errors.push("Enter the official capacity or designation.");
  if (!data.dateSigned) errors.push("Enter the date signed.");
  return errors;
}
