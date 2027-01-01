import type { HealthcareProfessional, HealthFacility, PhilHealthMember } from "@/types/directory";

// Fictional people and facilities for the HI 191 class project. Never put real data here.

function facility(
  n: number,
  name: string,
  facilityType: string,
  street: string,
  city: string,
  province: string,
  region: string,
  status: HealthFacility["status"] = "ACCREDITED",
  accreditedUntil = "2027-12-31",
): HealthFacility {
  return {
    id: `F${n}`,
    pan: `H${String(n).padStart(8, "0")}`,
    name,
    facilityType,
    street,
    city,
    province,
    region,
    contactNumber: `(02) 8555-${String(1000 + n * 37).slice(-4)}`,
    status,
    accreditedUntil,
  };
}

export const MOCK_FACILITIES: HealthFacility[] = [
  facility(1, "Sampaguita General Hospital (Sample)", "Level 3 Hospital", "1 Halimbawa Street", "Manila", "Metro Manila", "NCR"),
  facility(2, "Bayanihan Medical Center (Sample)", "Level 2 Hospital", "22 Huwaran Avenue", "Calamba", "Laguna", "Region IV-A"),
  facility(3, "Mayon Community Hospital (Sample)", "Level 1 Hospital", "5 Bulkan Road", "Legazpi", "Albay", "Region V"),
  facility(4, "Kalayaan Doctors Hospital (Sample)", "Level 2 Hospital", "88 Rizal Boulevard", "Quezon City", "Metro Manila", "NCR"),
  facility(5, "Bagong Silang Lying-In Clinic (Sample)", "Birthing Home", "12 Dahlia Lane", "Caloocan", "Metro Manila", "NCR", "EXPIRED", "2025-06-30"),
  facility(6, "Davao Gulf Medical Center (Sample)", "Level 3 Hospital", "300 Lanang Highway", "Davao City", "Davao del Sur", "Region XI"),
  facility(7, "Cebu Harbor Health Center (Sample)", "Primary Care Facility", "7 Pier Street", "Cebu City", "Cebu", "Region VII"),
  facility(8, "Tarlac Heartland Hospital (Sample)", "Level 1 Hospital", "45 Palay Avenue", "Tarlac City", "Tarlac", "Region III"),
  facility(9, "Iloilo Pag-asa Dialysis Center (Sample)", "Dialysis Clinic", "9 Hablon Street", "Iloilo City", "Iloilo", "Region VI", "SUSPENDED", "2026-03-31"),
  facility(10, "Baguio Pine View Hospital (Sample)", "Level 2 Hospital", "16 Session Road", "Baguio", "Benguet", "CAR"),
];

function professional(
  n: number,
  name: string,
  specialty: string,
  facilityIndex: number,
  status: HealthcareProfessional["status"] = "ACCREDITED",
  accreditedUntil = "2027-12-31",
): HealthcareProfessional {
  const home = MOCK_FACILITIES[facilityIndex];
  return {
    id: `P${n}`,
    accreditationNo: `${String(1000 + n * 11)}-${String(n * 104729).padStart(9, "0")}-${n % 10}`,
    name,
    specialty,
    facilityName: home.name,
    facilityPan: home.pan,
    contactNumber: `0917-555-${String(2000 + n * 53).slice(-4)}`,
    status,
    accreditedUntil,
  };
}

export const MOCK_PROFESSIONALS: HealthcareProfessional[] = [
  professional(1, "Dr. Sample Reyes", "Internal Medicine", 0),
  professional(2, "Dr. Sample Cruz", "Pediatrics", 0),
  professional(3, "Dr. Lourdes Santos", "Obstetrics and Gynecology", 1),
  professional(4, "Dr. Miguel Bautista", "General Surgery", 3),
  professional(5, "Dr. Corazon Dela Pena", "Nephrology", 8, "SUSPENDED", "2026-03-31"),
  professional(6, "Dr. Rafael Aquino", "Cardiology", 5),
  professional(7, "Dr. Teresita Lim", "Anesthesiology", 2),
  professional(8, "Dr. Jose Villanueva", "Family Medicine", 6, "EXPIRED", "2025-09-30"),
  professional(9, "Dr. Angelica Ramos", "Pulmonology", 9),
  professional(10, "Dr. Emmanuel Torres", "Orthopedics", 7),
];

function member(
  n: number,
  lastName: string,
  firstName: string,
  extension: string,
  middleName: string,
  dateOfBirth: string,
  sex: PhilHealthMember["sex"],
  category: string,
  status: PhilHealthMember["status"] = "ACTIVE",
): PhilHealthMember {
  const given = [firstName, extension].filter(Boolean).join(" ");
  return {
    id: `M${n}`,
    pin: `00-${String(n).padStart(9, "0")}-${n % 10}`,
    lastName,
    firstName,
    extension,
    middleName,
    fullName: `${lastName}, ${[given, middleName].filter(Boolean).join(" ")}`,
    dateOfBirth,
    sex,
    category,
    status,
  };
}

export const MOCK_MEMBERS: PhilHealthMember[] = [
  member(1, "HALIMBAWA", "ANA", "", "SUBOK", "1990-04-12", "FEMALE", "Employed Private"),
  member(2, "PAGSUBOK", "BEN", "JR", "LARAWAN", "1985-11-03", "MALE", "Self-Earning Individual"),
  member(3, "HUWARAN", "CARLA", "", "TULAD", "1978-07-21", "FEMALE", "Employed Government"),
  member(4, "MODELO", "DINO", "", "GAYA", "1969-01-30", "MALE", "Senior Citizen"),
  member(5, "PAMPLONA", "ELENA", "", "DIWA", "2001-09-15", "FEMALE", "Indirect Contributor"),
  member(6, "BUENAVENTURA", "FELIX", "III", "SAMPLE", "1994-02-28", "MALE", "Overseas Worker", "INACTIVE"),
  member(7, "MAGSAYSAY", "GRACE", "", "LUZ", "1982-12-05", "FEMALE", "Employed Private"),
  member(8, "DELA CRUZ", "HENRY", "SR", "BAYANI", "1955-06-17", "MALE", "Lifetime Member"),
  member(9, "SANTOS", "IRIS", "", "MARIA", "2010-03-09", "FEMALE", "Dependent"),
  member(10, "RAMOS", "JOEL", "", "DIAMANTE", "1988-08-24", "MALE", "Self-Earning Individual", "INACTIVE"),
];
