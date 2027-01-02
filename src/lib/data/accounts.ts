import type { Facility, Member, User } from "@/lib/domain/types";

// Fictional people and facilities. Never put real patient data in this file.

export const FACILITIES: Facility[] = [
  {
    id: "F1",
    pan: "H00000001",
    name: "Sampaguita General Hospital (Sample)",
    street: "1 Halimbawa Street",
    city: "Manila",
    province: "Metro Manila",
  },
  {
    id: "F2",
    pan: "H00000002",
    name: "Bayanihan Medical Center (Sample)",
    street: "22 Huwaran Avenue",
    city: "Calamba",
    province: "Laguna",
  },
];

export const MEMBERS: Member[] = [
  { id: "00-000000001-1", lastName: "HALIMBAWA", firstName: "ANA", extension: "", middleName: "SUBOK" },
  { id: "00-000000002-2", lastName: "PAGSUBOK", firstName: "BEN", extension: "JR", middleName: "LARAWAN" },
  { id: "00-000000003-3", lastName: "HUWARAN", firstName: "CARLA", extension: "", middleName: "TULAD" },
  { id: "00-000000004-4", lastName: "MODELO", firstName: "DINO", extension: "", middleName: "GAYA" },
];

export const USERS: User[] = [
  { id: 1, name: "Clerk One", role: "CLERK", facilityId: "F1", memberId: null },
  { id: 2, name: "Clerk Two", role: "CLERK", facilityId: "F2", memberId: null },
  { id: 3, name: "Ana Halimbawa", role: "PATIENT", facilityId: null, memberId: "00-000000001-1" },
  { id: 4, name: "Ben Pagsubok Jr.", role: "PATIENT", facilityId: null, memberId: "00-000000002-2" },
  { id: 5, name: "System Administrator", role: "ADMIN", facilityId: null, memberId: null },
  {
    id: 6,
    name: "Dr. Sample Reyes",
    role: "DOCTOR",
    facilityId: "F1",
    memberId: null,
    accreditationNo: "1011-000104729-1",
  },
  {
    id: 7,
    name: "Dr. Sample Cruz",
    role: "DOCTOR",
    facilityId: "F1",
    memberId: null,
    accreditationNo: "1022-000209458-2",
  },
  {
    id: 8,
    name: "Dr. Lourdes Santos",
    role: "DOCTOR",
    facilityId: "F2",
    memberId: null,
    accreditationNo: "1033-000314187-3",
  },
  {
    id: 9,
    name: "Dr. Miguel Bautista",
    role: "DOCTOR",
    facilityId: null,
    memberId: null,
    accreditationNo: "1044-000418916-4",
  },
  {
    id: 10,
    name: "Dr. Rafael Aquino",
    role: "DOCTOR",
    facilityId: null,
    memberId: null,
    accreditationNo: "1066-000628374-6",
  },
  {
    id: 11,
    name: "Dr. Teresita Lim",
    role: "DOCTOR",
    facilityId: null,
    memberId: null,
    accreditationNo: "1077-000733103-7",
  },
  {
    id: 12,
    name: "Dr. Angelica Ramos",
    role: "DOCTOR",
    facilityId: null,
    memberId: null,
    accreditationNo: "1099-000942561-9",
  },
  {
    id: 13,
    name: "Dr. Emmanuel Torres",
    role: "DOCTOR",
    facilityId: null,
    memberId: null,
    accreditationNo: "1110-001047290-0",
  },
];
