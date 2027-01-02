"use client";

import { useState } from "react";
import { fetchFacilities, fetchMembers, fetchProfessionals } from "@/lib/directory/service";
import type {
  AccreditationStatus,
  DirectoryTab,
  HealthcareProfessional,
  HealthFacility,
  PhilHealthMember,
} from "@/types/directory";
import { DirectoryPanel, type PanelDefinition } from "./directory-panel";

const TABS: { id: DirectoryTab; label: string }[] = [
  { id: "facilities", label: "Health Facilities" },
  { id: "professionals", label: "Healthcare Professionals" },
  { id: "members", label: "PhilHealth Members" },
];

const STATUS_STYLE: Record<string, string> = {
  ACCREDITED: "border-green bg-green/30",
  ACTIVE: "border-green bg-green/30",
  EXPIRED: "border-yellow-deep bg-yellow",
  INACTIVE: "border-yellow-deep bg-yellow",
  SUSPENDED: "border-danger bg-danger-wash text-danger",
};

const ACCREDITATION_STATUS_OPTIONS = [
  { value: "ACCREDITED", label: "Accredited" },
  { value: "EXPIRED", label: "Expired" },
  { value: "SUSPENDED", label: "Suspended" },
];

function Badge({ status }: { status: AccreditationStatus | PhilHealthMember["status"] }) {
  return (
    <span className={`inline-block rounded-sm border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

const facilityDefinition: PanelDefinition<HealthFacility> = {
  searchLabel: "Search facilities",
  searchPlaceholder: "Facility name or PAN",
  noun: "facility",
  nounPlural: "facilities",
  filters: [
    {
      id: "type",
      label: "Facility type",
      allLabel: "All types",
      getValue: (f) => f.facilityType,
    },
    {
      id: "region",
      label: "Region",
      allLabel: "All regions",
      getValue: (f) => f.region,
    },
    {
      id: "status",
      label: "Status",
      allLabel: "All statuses",
      getValue: (f) => f.status,
      options: ACCREDITATION_STATUS_OPTIONS,
    },
  ],
  rowKey: (f) => f.id,
  columns: [
    { header: "PAN", cell: (f) => <span className="whitespace-nowrap">{f.pan}</span> },
    { header: "Facility", cell: (f) => <span className="font-semibold">{f.name}</span> },
    { header: "Type", cell: (f) => f.facilityType },
    { header: "Location", cell: (f) => `${f.city}, ${f.province}` },
    { header: "Status", cell: (f) => <Badge status={f.status} /> },
  ],
  detail: (f) => ({
    title: f.name,
    subtitle: `PAN ${f.pan}`,
    fields: [
      { label: "PhilHealth Accreditation Number (PAN)", value: f.pan },
      { label: "Facility type", value: f.facilityType },
      { label: "Address", value: [f.street, f.city, f.province].filter(Boolean).join(", ") },
      { label: "Region", value: f.region },
      { label: "Contact number", value: f.contactNumber },
      { label: "Accreditation status", value: <Badge status={f.status} /> },
      { label: "Accredited until", value: f.accreditedUntil },
    ],
  }),
};

const professionalDefinition: PanelDefinition<HealthcareProfessional> = {
  searchLabel: "Search professionals",
  searchPlaceholder: "Name or accreditation number",
  noun: "professional",
  filters: [
    {
      id: "specialty",
      label: "Specialty",
      allLabel: "All specialties",
      getValue: (p) => p.specialty,
    },
    {
      id: "facility",
      label: "Primary facility",
      allLabel: "All facilities",
      getValue: (p) => p.facilityName,
    },
    {
      id: "status",
      label: "Status",
      allLabel: "All statuses",
      getValue: (p) => p.status,
      options: ACCREDITATION_STATUS_OPTIONS,
    },
  ],
  rowKey: (p) => p.id,
  columns: [
    { header: "Accreditation no.", cell: (p) => <span className="whitespace-nowrap">{p.accreditationNo}</span> },
    { header: "Name", cell: (p) => <span className="font-semibold">{p.name}</span> },
    { header: "Specialty", cell: (p) => p.specialty },
    { header: "Facility", cell: (p) => p.facilityName },
    { header: "Status", cell: (p) => <Badge status={p.status} /> },
  ],
  detail: (p) => ({
    title: p.name,
    subtitle: `Accreditation no. ${p.accreditationNo}`,
    fields: [
      { label: "Accreditation number", value: p.accreditationNo },
      { label: "Specialty", value: p.specialty },
      { label: "Primary facility", value: p.facilityName },
      { label: "Facility PAN", value: p.facilityPan },
      { label: "Contact number", value: p.contactNumber },
      { label: "Accreditation status", value: <Badge status={p.status} /> },
      { label: "Accredited until", value: p.accreditedUntil },
    ],
  }),
};

const memberDefinition: PanelDefinition<PhilHealthMember> = {
  searchLabel: "Search members",
  searchPlaceholder: "Full name or PIN",
  noun: "member",
  filters: [
    {
      id: "category",
      label: "Category",
      allLabel: "All categories",
      getValue: (m) => m.category,
    },
    {
      id: "sex",
      label: "Sex",
      allLabel: "All sexes",
      getValue: (m) => m.sex,
      options: [
        { value: "FEMALE", label: "Female" },
        { value: "MALE", label: "Male" },
      ],
    },
    {
      id: "status",
      label: "Status",
      allLabel: "All statuses",
      getValue: (m) => m.status,
      options: [
        { value: "ACTIVE", label: "Active" },
        { value: "INACTIVE", label: "Inactive" },
      ],
    },
  ],
  rowKey: (m) => m.id,
  columns: [
    { header: "PIN", cell: (m) => <span className="whitespace-nowrap">{m.pin}</span> },
    { header: "Name", cell: (m) => <span className="font-semibold">{m.fullName}</span> },
    { header: "Category", cell: (m) => m.category },
    { header: "Status", cell: (m) => <Badge status={m.status} /> },
  ],
  detail: (m) => ({
    title: m.fullName,
    subtitle: `PIN ${m.pin}`,
    fields: [
      { label: "PhilHealth Identification Number (PIN)", value: m.pin },
      { label: "Last name", value: m.lastName },
      { label: "First name", value: m.firstName },
      { label: "Extension", value: m.extension },
      { label: "Middle name", value: m.middleName },
      { label: "Date of birth", value: m.dateOfBirth },
      { label: "Sex", value: m.sex.charAt(0) + m.sex.slice(1).toLowerCase() },
      { label: "Membership category", value: m.category },
      { label: "Status", value: <Badge status={m.status} /> },
    ],
  }),
};

export function DirectoryBrowser() {
  const [tab, setTab] = useState<DirectoryTab>("facilities");
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Reference directory" className="flex flex-wrap gap-2">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`directory-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="directory-tabpanel"
            onClick={() => setTab(id)}
            className={`btn ${tab === id ? "border-yellow-deep bg-yellow text-ink" : "border-ink/30 bg-paper text-ink hover:border-ink hover:bg-ground"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="directory-tabpanel" aria-labelledby={`directory-tab-${tab}`}>
        {tab === "facilities" && <DirectoryPanel definition={facilityDefinition} fetchRows={fetchFacilities} />}
        {tab === "professionals" && <DirectoryPanel definition={professionalDefinition} fetchRows={fetchProfessionals} />}
        {tab === "members" && <DirectoryPanel definition={memberDefinition} fetchRows={fetchMembers} />}
      </div>
    </div>
  );
}
