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
];
