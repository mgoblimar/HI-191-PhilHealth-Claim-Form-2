/** Normalized, read-only shapes for the Reference Directory. The UI only ever sees these. */

export type DirectoryTab = "facilities" | "professionals" | "members";

export type AccreditationStatus = "ACCREDITED" | "EXPIRED" | "SUSPENDED";

export interface HealthFacility {
  readonly id: string;
  /** PhilHealth Accreditation Number (PAN) */
  readonly pan: string;
  readonly name: string;
  readonly facilityType: string;
  readonly street: string;
  readonly city: string;
  readonly province: string;
  readonly region: string;
  readonly contactNumber: string;
  readonly status: AccreditationStatus;
  /** "YYYY-MM-DD" */
  readonly accreditedUntil: string;
}

export interface HealthcareProfessional {
  readonly id: string;
  /** Accreditation number, "####-#########-#" */
  readonly accreditationNo: string;
  readonly name: string;
  readonly specialty: string;
  readonly facilityName: string;
  readonly facilityPan: string;
  readonly contactNumber: string;
  readonly status: AccreditationStatus;
  /** "YYYY-MM-DD" */
  readonly accreditedUntil: string;
}

export interface PhilHealthMember {
  readonly id: string;
  /** PhilHealth Identification Number (PIN) */
  readonly pin: string;
  readonly lastName: string;
  readonly firstName: string;
  readonly extension: string;
  readonly middleName: string;
  /** "LAST, FIRST EXT MIDDLE", built by the mapper so search and display agree. */
  readonly fullName: string;
  /** "YYYY-MM-DD" */
  readonly dateOfBirth: string;
  readonly sex: "MALE" | "FEMALE";
  readonly category: string;
  readonly status: "ACTIVE" | "INACTIVE";
}

export interface DirectoryResultMap {
  facilities: HealthFacility;
  professionals: HealthcareProfessional;
  members: PhilHealthMember;
}
