import type {
  AccreditationStatus,
  HealthcareProfessional,
  HealthFacility,
  PhilHealthMember,
} from "@/types/directory";

/**
 * The only place that knows the database's table and column names.
 * When the other groups finalize their schema, edit this file and nothing else.
 */

// TODO: replace the placeholder table names with the real ones.
export const DIRECTORY_TABLES = {
  facilities: "facilities",
  professionals: "professionals",
  members: "members",
} as const;

/** Mock data is on unless NEXT_PUBLIC_USE_MOCK_DIRECTORY is exactly "false". */
export const USE_MOCK_DATA = process.env.NEXT_PUBLIC_USE_MOCK_DIRECTORY !== "false";

// TODO: adjust these column names. Every search word must match at least one of them.
export const DIRECTORY_SEARCH_COLUMNS = {
  facilities: ["name", "pan"],
  professionals: ["name", "accreditation_no"],
  members: ["last_name", "first_name", "middle_name", "pin"],
} as const;

// TODO: adjust the ordering columns.
export const DIRECTORY_ORDER_COLUMN = {
  facilities: "name",
  professionals: "name",
  members: "last_name",
} as const;

export type DirectoryTableKey = keyof typeof DIRECTORY_TABLES;

type Row = Record<string, unknown>;

function text(row: Row, column: string): string {
  const value = row[column];
  return value === null || value === undefined ? "" : String(value);
}

function status(row: Row, column: string): AccreditationStatus {
  const value = text(row, column).toUpperCase();
  return value === "EXPIRED" || value === "SUSPENDED" ? value : "ACCREDITED";
}

export function mapFacilityRow(row: Row): HealthFacility {
  // TODO: adjust column names once the facilities table is final.
  return {
    id: text(row, "id"),
    pan: text(row, "pan"),
    name: text(row, "name"),
    facilityType: text(row, "facility_type"),
    street: text(row, "street"),
    city: text(row, "city"),
    province: text(row, "province"),
    region: text(row, "region"),
    contactNumber: text(row, "contact_number"),
    status: status(row, "status"),
    accreditedUntil: text(row, "accredited_until"),
  };
}

export function mapProfessionalRow(row: Row): HealthcareProfessional {
  // TODO: adjust column names once the professionals table is final.
  return {
    id: text(row, "id"),
    accreditationNo: text(row, "accreditation_no"),
    name: text(row, "name"),
    specialty: text(row, "specialty"),
    facilityName: text(row, "facility_name"),
    facilityPan: text(row, "facility_pan"),
    contactNumber: text(row, "contact_number"),
    status: status(row, "status"),
    accreditedUntil: text(row, "accredited_until"),
  };
}

export function mapMemberRow(row: Row): PhilHealthMember {
  // TODO: adjust column names once the members table is final.
  const lastName = text(row, "last_name");
  const firstName = text(row, "first_name");
  const extension = text(row, "extension");
  const middleName = text(row, "middle_name");
  const given = [firstName, extension].filter(Boolean).join(" ");
  return {
    id: text(row, "id") || text(row, "pin"),
    pin: text(row, "pin"),
    lastName,
    firstName,
    extension,
    middleName,
    fullName: [lastName, [given, middleName].filter(Boolean).join(" ")].filter(Boolean).join(", "),
    dateOfBirth: text(row, "date_of_birth"),
    sex: text(row, "sex").toUpperCase() === "MALE" ? "MALE" : "FEMALE",
    category: text(row, "category"),
    status: text(row, "status").toUpperCase() === "INACTIVE" ? "INACTIVE" : "ACTIVE",
  };
}
