"""Draws the finalized section-by-section ERD of the PhilHealth Claim Form 2 (CF2) system.

Each paper section of PHIC Claim Form 2 (Revised September 2018) is modeled as its
own entity around ClaimForm2, using 90-degree orthogonal lines and explicit
1 / 0..1 / N cardinality labels.

Outputs:
  - docs/erd/cf2-erd-sections.svg
  - docs/erd/cf2-erd-sections.png

Requires only Python stdlib + Pillow.
Run: `python docs/erd/erd-sections.py`
"""

from __future__ import annotations

from dataclasses import dataclass
from html import escape
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT_DIR = Path(__file__).parent
OUT_SVG = OUT_DIR / "cf2-erd-sections.svg"
OUT_PNG = OUT_DIR / "cf2-erd-sections.png"

# Canvas dimensions (rendered at 2x supersampling for crisp PNG)
W, H = 2280, 1605
SCALE = 2

# Semantic palette (kept consistent with docs/erd/erd.py)
SHARED = "#8a5a00"    # read-only table owned by another class group
CURRENT = "#14532d"   # already modeled in prisma/schema.prisma
PROPOSED = "#1d4ed8"  # proposed new table / form section table
BORDER_DEFAULT = "#334155"
LINE_COLOR = "#334155"
TEXT_DARK = "#0f172a"
TEXT_MUTED = "#64748b"
TEXT_TAG = "#b91c1c"
TEXT_NEW = "#1d4ed8"
BG_PAGE = "#ffffff"
BG_SUB_SHARED = "#fef3c7"
BG_SUB_CURRENT = "#dcfce7"
BG_SUB_PROPOSED = "#dbeafe"
BG_CARD = "#f8fafc"
RULE_GREEN = "#14532d"

FONT_REGULAR_PATHS = [
    r"C:\Windows\Fonts\segoeui.ttf",
    r"C:\Windows\Fonts\arial.ttf",
]
FONT_BOLD_PATHS = [
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
]
FONT_ITALIC_PATHS = [
    r"C:\Windows\Fonts\segoeuii.ttf",
    r"C:\Windows\Fonts\ariali.ttf",
]


def _pick_font(paths: list[str]) -> str:
    for p in paths:
        if Path(p).exists():
            return p
    raise FileNotFoundError(f"None of these fonts exist: {paths}")


FONT_REG = _pick_font(FONT_REGULAR_PATHS)
FONT_BOLD = _pick_font(FONT_BOLD_PATHS)
FONT_ITAL = _pick_font(FONT_ITALIC_PATHS)

# Table geometry constants
HEADER_H = 34
SUB_H = 21
ROW_H = 18
PAD_BOTTOM = 8


@dataclass(frozen=True)
class Column:
    name: str
    kind: str
    key: str = ""
    is_new: bool = False  # True for proposed columns inside an existing table


@dataclass(frozen=True)
class Table:
    id: str
    title: str
    subtitle: str
    color: str
    sub_bg: str
    x: int
    y: int
    w: int
    columns: list[Column]

    @property
    def h(self) -> int:
        return HEADER_H + SUB_H + ROW_H * len(self.columns) + PAD_BOTTOM


def c(name: str, kind: str, key: str = "", is_new: bool = False) -> Column:
    return Column(name=name, kind=kind, key=key, is_new=is_new)


# Exact entities and columns, preserving every column from docs/erd/erd.py.
# Distinct boxes separate every paper section of PHIC Claim Form 2:
#   - Part I & Core       -> ClaimForm2 (existing table)
#   - Part II, items 2-6  -> ConfinementDetails (1:0..1 section)
#   - Part II, item 7     -> ClaimDiagnoses + ClaimProcedures (1:N)
#   - Part II, items 8-9  -> SpecialConsiderations (1:0..1 section)
#   - Part II, item 8     -> ClaimServiceDates (1:N)
#   - Part II, item 10    -> ClaimProfessionals (1:N)
#   - Part III-A          -> ClaimCharges (1:0..1 section)
#   - Part III-B          -> MemberConsent (1:0..1 section)
#   - Part IV             -> HciCertification (1:0..1 section)
TABLES: dict[str, Table] = {
    # ---------- Column 0: Secondary Left Tables ----------
    "ClaimProcedures": Table(
        "ClaimProcedures", "ClaimProcedures", "Part II, item 7",
        PROPOSED, BG_SUB_PROPOSED, x=45, y=572, w=315,
        columns=[
            c("id", "int", "PK"),
            c("diagnosisId", "int", "FK"),
            c("lineNo", "int"),
            c("description", "text"),
            c("rvsCode", "text"),
            c("procedureDate", "date"),
            c("laterality", "Laterality"),
        ],
    ),
    "CaseRates": Table(
        "CaseRates", "CaseRates", "Lookup · cf2",
        PROPOSED, BG_SUB_PROPOSED, x=45, y=855, w=315,
        columns=[
            c("code", "text", "PK"),
            c("description", "text"),
            c("kind", "CaseRateKind"),
            c("hciAmount", "decimal"),
            c("pfAmount", "decimal"),
        ],
    ),

    # ---------- Column 1: Part II Sections (in paper order) ----------
    "ConfinementDetails": Table(
        "ConfinementDetails", "ConfinementDetails", "Part II, items 2–6",
        PROPOSED, BG_SUB_PROPOSED, x=465, y=135, w=325,
        columns=[
            c("claimId", "int", "PK,FK"),
            c("isReferred", "boolean"),
            c("referringHciName", "text"),
            c("referringHciStreet", "text"),
            c("referringHciCity", "text"),
            c("referringHciProvince", "text"),
            c("referringHciZip", "text"),
            c("admittedAt", "timestamp"),
            c("dischargedAt", "timestamp"),
            c("disposition", "Disposition"),
            c("expiredAt", "timestamp"),
            c("transferHciName", "text"),
            c("transferHciStreet", "text"),
            c("transferHciCity", "text"),
            c("transferHciProvince", "text"),
            c("transferHciZip", "text"),
            c("transferReason", "text"),
            c("accommodation", "Accommodation"),
            c("admissionDiagnosis", "text"),
        ],
    ),
    "ClaimDiagnoses": Table(
        "ClaimDiagnoses", "ClaimDiagnoses", "Part II, item 7",
        PROPOSED, BG_SUB_PROPOSED, x=465, y=572, w=325,
        columns=[
            c("id", "int", "PK"),
            c("claimId", "int", "FK"),
            c("lineNo", "int"),
            c("description", "text"),
            c("icd10Code", "text"),
        ],
    ),
    "SpecialConsiderations": Table(
        "SpecialConsiderations", "SpecialConsiderations", "Part II, items 8–9",
        PROPOSED, BG_SUB_PROPOSED, x=465, y=755, w=325,
        columns=[
            c("claimId", "int", "PK,FK"),
            c("repetitiveProcedures", "text[]"),
            c("zBenefitCode", "text"),
            c("hasMcpPackage", "boolean"),
            c("tbDotsPhase", "TbDotsPhase"),
            c("hasAnimalBitePackage", "boolean"),
            c("animalBiteOthers", "text"),
            c("hasNewbornPackage", "boolean"),
            c("essentialNewbornCare", "text[]"),
            c("newbornHearingTest", "boolean"),
            c("newbornScreeningTest", "boolean"),
            c("newbornScreeningNo", "text"),
            c("hasHivPackage", "boolean"),
            c("hivLaboratoryNo", "text"),
            c("hivNotes", "text"),
            c("firstCaseRate", "text", "FK"),
            c("secondCaseRate", "text", "FK"),
        ],
    ),
    "ClaimServiceDates": Table(
        "ClaimServiceDates", "ClaimServiceDates", "Part II, item 8",
        PROPOSED, BG_SUB_PROPOSED, x=465, y=1158, w=325,
        columns=[
            c("id", "int", "PK"),
            c("claimId", "int", "FK"),
            c("serviceType", "ServiceType"),
            c("serviceDate", "date"),
            c("cycleNo", "text"),
        ],
    ),

    # ---------- Column 2: Core ClaimForm2 + Shared Top + Item 10 Bottom ----------
    "PhilHealthMember": Table(
        "PhilHealthMember", "PhilHealthMember", "Shared · Read only",
        SHARED, BG_SUB_SHARED, x=835, y=145, w=235,
        columns=[
            c("pin", "text", "PK"),
            c("lastName", "text"),
            c("firstName", "text"),
            c("nameExtension", "text"),
            c("middleName", "text"),
        ],
    ),
    "HealthFacility": Table(
        "HealthFacility", "HealthFacility", "Shared · Read only",
        SHARED, BG_SUB_SHARED, x=1100, y=145, w=220,
        columns=[
            c("id", "text", "PK"),
            c("pan", "text", "UK"),
            c("name", "text"),
            c("street", "text"),
            c("city", "text"),
            c("province", "text"),
        ],
    ),
    "ClaimForm2": Table(
        "ClaimForm2", "ClaimForm2", "Part I & Core record",
        CURRENT, BG_SUB_CURRENT, x=915, y=420, w=350,
        columns=[
            c("id", "int", "PK"),
            c("seriesNo", "text", "UK"),
            c("facilityId", "text", "REF"),
            c("memberId", "text", "REF"),
            c("createdByUserId", "int", "FK"),
            c("status", "ClaimStatus"),
            c("version", "int"),
            c("createdAt", "timestamp"),
            c("updatedAt", "timestamp"),
            c("sentAt", "timestamp"),
            c("approvedAt", "timestamp"),
            c("submittedAt", "timestamp"),
            c("correctionParts", "text[]", is_new=True),
            c("correctionNote", "text", is_new=True),
            c("correctionReportedAt", "timestamp", is_new=True),
            c("patientNotice", "text", is_new=True),
            c("patientNoticeAt", "timestamp", is_new=True),
        ],
    ),
    "ClaimProfessionals": Table(
        "ClaimProfessionals", "ClaimProfessionals", "Part II, item 10",
        PROPOSED, BG_SUB_PROPOSED, x=915, y=940, w=350,
        columns=[
            c("id", "int", "PK"),
            c("claimId", "int", "FK"),
            c("accreditationNo", "text", "REF"),
            c("printedName", "text"),
            c("signaturePath", "text"),
            c("dateSigned", "date"),
            c("coPay", "decimal"),
        ],
    ),
    "HealthcareProfessional": Table(
        "HealthcareProfessional", "HealthcareProfessional", "Shared · Read only",
        SHARED, BG_SUB_SHARED, x=915, y=1205, w=350,
        columns=[
            c("accreditationNo", "text", "PK"),
            c("name", "text"),
        ],
    ),

    # ---------- Column 3: Auth, Audit, Part III-A, Part III-B, Part IV ----------
    "Users": Table(
        "Users", "Users", "Auth · cf2",
        CURRENT, BG_SUB_CURRENT, x=1425, y=145, w=320,
        columns=[
            c("id", "int", "PK"),
            c("authId", "uuid", "UK"),
            c("name", "text"),
            c("role", "Role"),
            c("facilityId", "text", "REF"),
            c("memberId", "text", "REF,UK"),
        ],
    ),
    "AuditLogs": Table(
        "AuditLogs", "AuditLogs", "Audit trail · cf2",
        CURRENT, BG_SUB_CURRENT, x=1425, y=370, w=320,
        columns=[
            c("id", "int", "PK"),
            c("claimId", "int", "REF"),
            c("userId", "int", "FK"),
            c("action", "text"),
            c("role", "Role"),
            c("at", "timestamp"),
        ],
    ),
    "ClaimCharges": Table(
        "ClaimCharges", "ClaimCharges", "Part III-A",
        PROPOSED, BG_SUB_PROPOSED, x=1425, y=566, w=320,
        columns=[
            c("claimId", "int", "PK,FK"),
            c("hciBreakdown", "json"),
            c("hciActualCharges", "decimal"),
            c("hciDiscountType", "DiscountType"),
            c("hciDiscountAmount", "decimal"),
            c("hciBenefitAmount", "decimal"),
            c("hciCoPay", "decimal"),
            c("hciPaidByMember", "boolean"),
            c("hciPaidByHmo", "boolean"),
            c("hciPaidByOthers", "text"),
            c("pfLines", "json"),
            c("pfActualCharges", "decimal"),
            c("pfDiscountType", "DiscountType"),
            c("pfDiscountAmount", "decimal"),
            c("pfBenefitAmount", "decimal"),
            c("pfCoPay", "decimal"),
            c("pfPaidByMember", "boolean"),
            c("pfPaidByHmo", "boolean"),
            c("pfPaidByOthers", "text"),
            c("drugsSuppliesOutside", "decimal"),
            c("diagnosticsOutside", "decimal"),
            c("partIIIOption", "int"),
        ],
    ),
    "MemberConsent": Table(
        "MemberConsent", "MemberConsent", "Part III-B",
        PROPOSED, BG_SUB_PROPOSED, x=1425, y=1054, w=320,
        columns=[
            c("claimId", "int", "PK,FK"),
            c("signedByUserId", "int", "FK"),
            c("signerType", "SignerType"),
            c("signerPrintedName", "text"),
            c("signatureStyle", "SignatureStyle"),
            c("signatureImagePath", "text"),
            c("thumbmarkUsed", "boolean"),
            c("assistingHciRep", "text"),
            c("repRelationship", "Relationship"),
            c("repRelationshipOther", "text"),
            c("repReason", "SignReason"),
            c("repReasonOther", "text"),
            c("signingMethod", "SigningMethod"),
            c("consentScanPath", "text"),
            c("signedAt", "timestamp"),
        ],
    ),
    "HciCertification": Table(
        "HciCertification", "HciCertification", "Part IV",
        PROPOSED, BG_SUB_PROPOSED, x=1425, y=1418, w=320,
        columns=[
            c("claimId", "int", "PK,FK"),
            c("hciRepName", "text"),
            c("hciRepDesignation", "text"),
            c("hciRepDateSigned", "date"),
        ],
    ),

    # ---------- Column 4 (Right Rail): Standalone Settings ----------
    "Settings": Table(
        "Settings", "Settings", "Config · Singleton",
        PROPOSED, BG_SUB_PROPOSED, x=1880, y=545, w=355,
        columns=[
            c("id", "int", "PK"),
            c("seniorDiscountRate", "decimal"),
            c("pwdDiscountRate", "decimal"),
            c("personalDiscountRate", "decimal"),
            c("signatureStyle", "SignatureStyle"),
        ],
    ),
}


@dataclass(frozen=True)
class Relationship:
    points: list[tuple[int, int]]
    start_card: str
    end_card: str
    label: str = ""
    label_pos: tuple[int, int] | None = None
    dashed: bool = False  # True = REF (no DB foreign key)
    start_label_offset: tuple[int, int] | None = None
    end_label_offset: tuple[int, int] | None = None


# Helper for exact box edges so lines never drift inside a box
def _bottom(name: str) -> int:
    t = TABLES[name]
    return t.y + t.h


# Every path below is strictly orthogonal (horizontal/vertical) and non-crossing!
RELATIONSHIPS: list[Relationship] = [
    # --- Shared top band <-> Users ---
    Relationship(
        points=[(952, 145), (952, 114), (1585, 114), (1585, 145)],
        start_card="0..1", end_card="0..1",
        label="signs in as", label_pos=(1268, 108), dashed=True,
        start_label_offset=(930, 130), end_label_offset=(1610, 130),
    ),
    Relationship(
        points=[(1320, 224), (1425, 224)],
        start_card="0..1", end_card="N",
        label="employs", label_pos=(1372, 240), dashed=True,
    ),
    # --- Shared top band <-> ClaimForm2 ---
    Relationship(
        points=[(975, _bottom("PhilHealthMember")), (975, 420)],
        start_card="1", end_card="N",
        label="is patient in", label_pos=(920, 358), dashed=True,
    ),
    Relationship(
        points=[(1180, _bottom("HealthFacility")), (1180, 420)],
        start_card="1", end_card="N",
        label="files", label_pos=(1151, 358), dashed=True,
    ),
    # --- Users <-> ClaimForm2 / AuditLogs / MemberConsent ---
    Relationship(
        points=[(1425, 286), (1368, 286), (1368, 434), (1265, 434)],
        start_card="1", end_card="N",
        label="creates", label_pos=(1318, 419), dashed=False,
    ),
    Relationship(
        points=[(1585, _bottom("Users")), (1585, 370)],
        start_card="1", end_card="N",
        label="performs", label_pos=(1630, 342), dashed=False,
        start_label_offset=(1569, 326), end_label_offset=(1569, 356),
    ),
    Relationship(
        points=[(1425, 474), (1265, 474)],
        start_card="N", end_card="0..1",
        label="is logged in", label_pos=(1345, 492), dashed=True,
    ),
    Relationship(
        points=[(1745, 224), (1808, 224), (1808, 1219), (1745, 1219)],
        start_card="0..1", end_card="N",
        label="records consent", label_pos=(1808, 785), dashed=False,
    ),
    # --- Part II sections & child tables <-> ClaimForm2 ---
    Relationship(
        points=[(790, 458), (915, 458)],
        start_card="0..1", end_card="1",
        label="confinement", label_pos=(852, 474), dashed=False,
    ),
    Relationship(
        points=[(790, 646), (915, 646)],
        start_card="N", end_card="1",
        label="item 7", label_pos=(852, 662), dashed=False,
    ),
    Relationship(
        points=[(790, 780), (855, 780), (855, 710), (915, 710)],
        start_card="0..1", end_card="1",
        label="items 8–9", label_pos=(855, 694), dashed=False,
    ),
    Relationship(
        points=[(790, 1233), (898, 1233), (898, 760), (915, 760)],
        start_card="N", end_card="1",
        label="item 8", label_pos=(848, 1249), dashed=False,
        end_label_offset=(905, 745),
    ),
    # --- Part II nested relationships ---
    Relationship(
        points=[(360, 646), (465, 646)],
        start_card="N", end_card="1",
        label="treated by", label_pos=(412, 662), dashed=False,
    ),
    Relationship(
        points=[(360, 912), (465, 912)],
        start_card="0..1", end_card="N",
        label="1st rate", label_pos=(412, 928), dashed=False,
    ),
    Relationship(
        points=[(360, 968), (465, 968)],
        start_card="0..1", end_card="N",
        label="2nd rate", label_pos=(412, 984), dashed=False,
    ),
    # --- Part II item 10 <-> ClaimForm2 & HealthcareProfessional ---
    Relationship(
        points=[(1090, _bottom("ClaimForm2")), (1090, 940)],
        start_card="1", end_card="N",
        label="item 10", label_pos=(1126, 864), dashed=False,
    ),
    Relationship(
        points=[(1090, _bottom("ClaimProfessionals")), (1090, 1205)],
        start_card="N", end_card="1",
        label="attends as", label_pos=(1134, 1167), dashed=True,
    ),
    # --- Part III-A, III-B, IV <-> ClaimForm2 ---
    Relationship(
        points=[(1265, 608), (1425, 608)],
        start_card="1", end_card="0..1",
        label="Part III-A", label_pos=(1345, 624), dashed=False,
    ),
    Relationship(
        points=[(1265, 682), (1356, 682), (1356, 1219), (1425, 1219)],
        start_card="1", end_card="0..1",
        label="Part III-B", label_pos=(1356, 948), dashed=False,
    ),
    Relationship(
        points=[(1265, 742), (1316, 742), (1316, 1484), (1425, 1484)],
        start_card="1", end_card="0..1",
        label="Part IV", label_pos=(1316, 1345), dashed=False,
    ),
]


def cardinality_anchor(
    p0: tuple[int, int], p1: tuple[int, int], text: str, custom: tuple[int, int] | None
) -> tuple[int, int, str]:
    """Compute neat (x, y, anchor_align) position for a cardinality label near p0."""
    if custom is not None:
        return custom[0], custom[1], "middle"
    x0, y0 = p0
    x1, y1 = p1
    if x0 == x1:  # vertical segment
        dy = 16 if y1 > y0 else -16
        return x0 - 12, y0 + dy, "end"
    # horizontal segment
    dx = 12 if x1 > x0 else -12
    align = "start" if x1 > x0 else "end"
    return x0 + dx, y0 - 10, align


def check_geometry() -> None:
    """Warn if any relationship segment intersects a table box or another segment."""
    def segs(pts: list[tuple[int, int]]):
        return [(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]

    # Check orthogonal & table interior crossings
    for idx, rel in enumerate(RELATIONSHIPS):
        for (x1, y1), (x2, y2) in segs(rel.points):
            if x1 != x2 and y1 != y2:
                raise ValueError(f"Non-orthogonal segment in rel {idx} ({rel.label}): {(x1,y1)}->{(x2,y2)}")
            xmin, xmax = min(x1, x2), max(x1, x2)
            ymin, ymax = min(y1, y2), max(y1, y2)
            for t in TABLES.values():
                # strictly inside table bounds (touching border is allowed)
                if xmin < t.x + t.w and xmax > t.x and ymin < t.y + t.h and ymax > t.y:
                    # allow touching only if horizontal sits on top/bottom or vertical on left/right
                    on_border = (
                        (y1 == y2 and (y1 == t.y or y1 == t.y + t.h))
                        or (x1 == x2 and (x1 == t.x or x1 == t.x + t.w))
                    )
                    if not on_border:
                        print(f"[WARN] Rel {idx} ({rel.label}) crosses inside {t.id}: {(x1,y1)}->{(x2,y2)}")

    # Check pairwise proper segment crossings
    all_segs = [(i, s) for i, r in enumerate(RELATIONSHIPS) for s in segs(r.points)]
    for a_idx in range(len(all_segs)):
        i, ((ax1, ay1), (ax2, ay2)) = all_segs[a_idx]
        for b_idx in range(a_idx + 1, len(all_segs)):
            j, ((bx1, by1), (bx2, by2)) = all_segs[b_idx]
            if i == j:
                continue
            a_hor = ay1 == ay2
            b_hor = by1 == by2
            if a_hor != b_hor:
                hx1, hx2, hy = (min(ax1, ax2), max(ax1, ax2), ay1) if a_hor else (min(bx1, bx2), max(bx1, bx2), by1)
                vx, vy1, vy2 = (bx1, min(by1, by2), max(by1, by2)) if a_hor else (ax1, min(ay1, ay2), max(ay1, ay2))
                if hx1 < vx < hx2 and vy1 < hy < vy2:
                    print(
                        f"[WARN] Crossing between rel {i} ({RELATIONSHIPS[i].label}) "
                        f"and rel {j} ({RELATIONSHIPS[j].label}) at ({vx}, {hy})"
                    )


# -------------------- Side cards (Legend + Section Guide) --------------------

LEGEND_BOX = (1880, 145, 355, 358)
MAPPING_BOX = (1880, 740, 355, 290)


def render_svg() -> None:
    parts: list[str] = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
        f'font-family="Segoe UI, Arial, sans-serif">',
        f'<rect width="{W}" height="{H}" fill="{BG_PAGE}"/>',
        # Title & green divider rule
        f'<text x="45" y="48" font-size="28" font-weight="700" fill="{TEXT_DARK}">'
        'PhilHealth Claim Form 2 (CF2): Entity Relationship Diagram</text>',
        f'<line x1="45" y1="66" x2="{W - 45}" y2="66" stroke="{RULE_GREEN}" stroke-width="2.5"/>',
        f'<text x="45" y="90" font-size="14" fill="{TEXT_MUTED}">'
        'Based on PHIC Claim Form 2 (Revised September 2018). '
        'Solid line = FK · Dashed line = REF (no DB FK) · 1 = one, 0..1 = zero or one, N = many.</text>',
    ]

    # Relationship lines (drawn underneath table borders)
    for rel in RELATIONSHIPS:
        pts_str = " ".join(f"{x},{y}" for x, y in rel.points)
        dash = ' stroke-dasharray="6,5"' if rel.dashed else ""
        parts.append(
            f'<polyline points="{pts_str}" fill="none" stroke="{LINE_COLOR}" '
            f'stroke-width="1.6"{dash}/>'
        )
        # Endpoint dots at table boundaries for crisp visual anchoring
        for px, py in (rel.points[0], rel.points[-1]):
            parts.append(f'<circle cx="{px}" cy="{py}" r="2.6" fill="{LINE_COLOR}"/>')

    # Table boxes
    for t in TABLES.values():
        parts.append(
            f'<rect x="{t.x}" y="{t.y}" width="{t.w}" height="{t.h}" '
            f'fill="white" stroke="{t.color}" stroke-width="1.6"/>'
        )
        parts.append(f'<rect x="{t.x}" y="{t.y}" width="{t.w}" height="{HEADER_H}" fill="{t.color}"/>')
        parts.append(
            f'<text x="{t.x + 10}" y="{t.y + 23}" font-size="14.5" font-weight="700" fill="white">'
            f'{escape(t.title)}</text>'
        )
        parts.append(f'<rect x="{t.x + 1}" y="{t.y + HEADER_H}" width="{t.w - 2}" height="{SUB_H}" fill="{t.sub_bg}"/>')
        parts.append(
            f'<text x="{t.x + 10}" y="{t.y + HEADER_H + 14}" font-size="10.5" font-weight="600" fill="{TEXT_DARK}">'
            f'{escape(t.subtitle)}</text>'
        )
        parts.append(
            f'<line x1="{t.x}" y1="{t.y + HEADER_H + SUB_H}" '
            f'x2="{t.x + t.w}" y2="{t.y + HEADER_H + SUB_H}" stroke="{t.color}" stroke-width="1"/>'
        )

        # Column rows
        name_x = t.x + 62
        type_x = t.x + t.w - 8
        for idx, col in enumerate(t.columns):
            ry = t.y + HEADER_H + SUB_H + idx * ROW_H + 13
            if col.key:
                parts.append(
                    f'<text x="{t.x + 8}" y="{ry}" font-size="9.5" font-weight="700" fill="{TEXT_TAG}">'
                    f'{escape(col.key)}</text>'
                )
            weight = "700" if col.key else "400"
            fill = TEXT_NEW if col.is_new else TEXT_DARK
            style = ' font-style="italic"' if col.is_new else ""
            suffix = " *" if col.is_new else ""
            parts.append(
                f'<text x="{name_x}" y="{ry}" font-size="11.5" font-weight="{weight}"{style} fill="{fill}">'
                f'{escape(col.name + suffix)}</text>'
            )
            parts.append(
                f'<text x="{type_x}" y="{ry}" font-size="10.5" text-anchor="end" fill="{TEXT_MUTED}">'
                f'{escape(col.kind)}</text>'
            )

    # Legend card
    lx, ly, lw, lh = LEGEND_BOX
    parts.append(f'<rect x="{lx}" y="{ly}" width="{lw}" height="{lh}" fill="{BG_CARD}" stroke="#94a3b8" stroke-width="1.3"/>')
    parts.append(f'<rect x="{lx}" y="{ly}" width="{lw}" height="32" fill="{TEXT_DARK}"/>')
    parts.append(f'<text x="{lx + 12}" y="{ly + 21}" font-size="14" font-weight="700" fill="white">Legend</text>')
    legend_swatches = [
        (SHARED, "Shared table (other group, read only)"),
        (CURRENT, "Already in prisma/schema.prisma"),
        (PROPOSED, "Proposed table / form section"),
    ]
    cy = ly + 52
    for color, text in legend_swatches:
        parts.append(f'<rect x="{lx + 12}" y="{cy - 10}" width="20" height="14" fill="{color}"/>')
        parts.append(f'<text x="{lx + 40}" y="{cy + 1}" font-size="11.5" fill="{TEXT_DARK}">{escape(text)}</text>')
        cy += 26
    parts.append(f'<line x1="{lx + 12}" y1="{cy}" x2="{lx + lw - 12}" y2="{cy}" stroke="#cbd5e1" stroke-width="1"/>')
    cy += 20
    legend_notes = [
        ("PK", "Primary key"),
        ("FK", "Database foreign key (same schema)"),
        ("PK,FK", "1:0..1 shared key with ClaimForm2.id"),
        ("UK", "Unique constraint"),
        ("REF", "Logical link (no DB foreign key)"),
        ("blue *", "Proposed column on existing table"),
    ]
    for k, v in legend_notes:
        parts.append(f'<text x="{lx + 12}" y="{cy}" font-size="11" font-weight="700" fill="{TEXT_TAG if k != "blue *" else TEXT_NEW}">{escape(k)}</text>')
        parts.append(f'<text x="{lx + 68}" y="{cy}" font-size="11" fill="{TEXT_DARK}">{escape(v)}</text>')
        cy += 22
    parts.append(f'<line x1="{lx + 12}" y1="{cy}" x2="{lx + lw - 12}" y2="{cy}" stroke="#cbd5e1" stroke-width="1"/>')
    cy += 20
    parts.append(f'<line x1="{lx + 12}" y1="{cy - 4}" x2="{lx + 54}" y2="{cy - 4}" stroke="{LINE_COLOR}" stroke-width="1.8"/>')
    parts.append(f'<text x="{lx + 68}" y="{cy}" font-size="11" fill="{TEXT_DARK}">Foreign key relationship (enforced)</text>')
    cy += 22
    parts.append(f'<line x1="{lx + 12}" y1="{cy - 4}" x2="{lx + 54}" y2="{cy - 4}" stroke="{LINE_COLOR}" stroke-width="1.8" stroke-dasharray="6,4"/>')
    parts.append(f'<text x="{lx + 68}" y="{cy}" font-size="11" fill="{TEXT_DARK}">REF relationship (no DB FK)</text>')
    cy += 22
    parts.append(f'<text x="{lx + 12}" y="{cy}" font-size="11" font-weight="700" fill="{TEXT_DARK}">1 · 0..1 · N</text>')
    parts.append(f'<text x="{lx + 84}" y="{cy}" font-size="11" fill="{TEXT_DARK}">One · Optional one · Many</text>')

    # Form-to-table guide card
    mx, my, mw, mh = MAPPING_BOX
    parts.append(f'<rect x="{mx}" y="{my}" width="{mw}" height="{mh}" fill="{BG_CARD}" stroke="#94a3b8" stroke-width="1.3"/>')
    parts.append(f'<rect x="{mx}" y="{my}" width="{mw}" height="32" fill="{RULE_GREEN}"/>')
    parts.append(f'<text x="{mx + 12}" y="{my + 21}" font-size="13.5" font-weight="700" fill="white">Paper CF2 Section Guide</text>')
    rows = [
        ("Part I", "ClaimForm2, Facility, Member"),
        ("Part II · 2–6", "ConfinementDetails (1:0..1)"),
        ("Part II · 7", "ClaimDiagnoses → ClaimProcedures"),
        ("Part II · 8", "ClaimServiceDates (1:N)"),
        ("Part II · 8–9", "SpecialConsiderations → CaseRates"),
        ("Part II · 10", "ClaimProfessionals → HealthcareProf."),
        ("Part III-A", "ClaimCharges (1:0..1)"),
        ("Part III-B", "MemberConsent (1:0..1)"),
        ("Part IV", "HciCertification (1:0..1)"),
    ]
    my_cur = my + 52
    for part_name, target in rows:
        parts.append(f'<text x="{mx + 12}" y="{my_cur}" font-size="11" font-weight="700" fill="{RULE_GREEN}">{escape(part_name)}</text>')
        parts.append(f'<text x="{mx + 102}" y="{my_cur}" font-size="11" fill="{TEXT_DARK}">{escape(target)}</text>')
        my_cur += 25

    # Cardinality & edge labels (rendered on top with white pill backing)
    for rel in RELATIONSHIPS:
        sx, sy, sa = cardinality_anchor(rel.points[0], rel.points[1], rel.start_card, rel.start_label_offset)
        ex, ey, ea = cardinality_anchor(rel.points[-1], rel.points[-2], rel.end_card, rel.end_label_offset)
        for tx, ty, ta, txt in ((sx, sy, sa, rel.start_card), (ex, ey, ea, rel.end_card)):
            bw = max(14, len(txt) * 7 + 6)
            bx = tx - 2 if ta == "start" else (tx - bw + 2 if ta == "end" else tx - bw / 2)
            parts.append(f'<rect x="{bx:.1f}" y="{ty - 10}" width="{bw}" height="14" rx="2" fill="white" fill-opacity="0.92"/>')
            parts.append(
                f'<text x="{tx}" y="{ty + 1}" font-size="11" font-weight="700" '
                f'text-anchor="{ta}" fill="{TEXT_DARK}">{escape(txt)}</text>'
            )
        if rel.label and rel.label_pos:
            lx_p, ly_p = rel.label_pos
            lw_p = len(rel.label) * 6.0 + 10
            parts.append(
                f'<rect x="{lx_p - lw_p / 2:.1f}" y="{ly_p - 9}" width="{lw_p:.1f}" height="15" '
                f'rx="3" fill="white" fill-opacity="0.94"/>'
            )
            parts.append(
                f'<text x="{lx_p}" y="{ly_p + 2}" font-size="10.5" font-weight="600" '
                f'text-anchor="middle" fill="{TEXT_MUTED}">{escape(rel.label)}</text>'
            )

    parts.append("</svg>")
    OUT_SVG.write_text("\n".join(parts), encoding="utf-8")


def _draw_dashed_polyline(
    draw: ImageDraw.ImageDraw, pts: list[tuple[int, int]], color: str, width: int, dash: int = 12, gap: int = 10
) -> None:
    for i in range(len(pts) - 1):
        x1, y1 = pts[i]
        x2, y2 = pts[i + 1]
        if x1 == x2:
            step = 1 if y2 > y1 else -1
            pos = y1
            while (pos < y2) if step > 0 else (pos > y2):
                end = min(pos + dash, y2) if step > 0 else max(pos - dash, y2)
                draw.line([(x1, pos), (x1, end)], fill=color, width=width)
                pos = end + gap * step
        else:
            step = 1 if x2 > x1 else -1
            pos = x1
            while (pos < x2) if step > 0 else (pos > x2):
                end = min(pos + dash, x2) if step > 0 else max(pos - dash, x2)
                draw.line([(pos, y1), (end, y1)], fill=color, width=width)
                pos = end + gap * step


def _text_pillow(
    draw: ImageDraw.ImageDraw,
    xy: tuple[float, float],
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: str,
    anchor: str = "la",
) -> None:
    draw.text((xy[0] * SCALE, xy[1] * SCALE), text, font=font, fill=fill, anchor=anchor)


def render_png() -> None:
    img = Image.new("RGB", (W * SCALE, H * SCALE), BG_PAGE)
    draw = ImageDraw.Draw(img)

    f_title = ImageFont.truetype(FONT_BOLD, 28 * SCALE)
    f_sub_page = ImageFont.truetype(FONT_REG, 14 * SCALE)
    f_hdr = ImageFont.truetype(FONT_BOLD, 14.5 * SCALE)
    f_sub = ImageFont.truetype(FONT_BOLD, 10.5 * SCALE)
    f_key = ImageFont.truetype(FONT_BOLD, 9.5 * SCALE)
    f_col = ImageFont.truetype(FONT_REG, 11.5 * SCALE)
    f_col_b = ImageFont.truetype(FONT_BOLD, 11.5 * SCALE)
    f_col_i = ImageFont.truetype(FONT_ITAL, 11.5 * SCALE)
    f_type = ImageFont.truetype(FONT_REG, 10.5 * SCALE)
    f_card = ImageFont.truetype(FONT_BOLD, 11 * SCALE)
    f_lbl = ImageFont.truetype(FONT_BOLD, 10.5 * SCALE)
    f_note = ImageFont.truetype(FONT_REG, 11 * SCALE)
    f_note_b = ImageFont.truetype(FONT_BOLD, 11 * SCALE)
    f_card_hdr = ImageFont.truetype(FONT_BOLD, 13.5 * SCALE)

    # Title & divider
    _text_pillow(draw, (45, 22), "PhilHealth Claim Form 2 (CF2): Entity Relationship Diagram", f_title, TEXT_DARK)
    draw.line([(45 * SCALE, 66 * SCALE), ((W - 45) * SCALE, 66 * SCALE)], fill=RULE_GREEN, width=int(2.5 * SCALE))
    _text_pillow(
        draw, (45, 76),
        "Based on PHIC Claim Form 2 (Revised September 2018). "
        "Solid line = FK · Dashed line = REF (no DB FK) · 1 = one, 0..1 = zero or one, N = many.",
        f_sub_page, TEXT_MUTED,
    )

    # Relationships first
    for rel in RELATIONSHIPS:
        spts = [(x * SCALE, y * SCALE) for x, y in rel.points]
        if rel.dashed:
            _draw_dashed_polyline(draw, spts, LINE_COLOR, int(1.6 * SCALE))
        else:
            draw.line(spts, fill=LINE_COLOR, width=int(1.6 * SCALE), joint="curve")
        for px, py in (rel.points[0], rel.points[-1]):
            r = 2.8 * SCALE
            draw.ellipse([px * SCALE - r, py * SCALE - r, px * SCALE + r, py * SCALE + r], fill=LINE_COLOR)

    # Tables
    for t in TABLES.values():
        x0, y0, x1, y1 = t.x * SCALE, t.y * SCALE, (t.x + t.w) * SCALE, (t.y + t.h) * SCALE
        draw.rectangle([x0, y0, x1, y1], fill="white", outline=t.color, width=int(1.6 * SCALE))
        draw.rectangle([x0, y0, x1, (t.y + HEADER_H) * SCALE], fill=t.color)
        _text_pillow(draw, (t.x + 10, t.y + 9), t.title, f_hdr, "white")
        draw.rectangle(
            [x0 + SCALE, (t.y + HEADER_H) * SCALE, x1 - SCALE, (t.y + HEADER_H + SUB_H) * SCALE],
            fill=t.sub_bg,
        )
        _text_pillow(draw, (t.x + 10, t.y + HEADER_H + 4), t.subtitle, f_sub, TEXT_DARK)
        draw.line(
            [x0, (t.y + HEADER_H + SUB_H) * SCALE, x1, (t.y + HEADER_H + SUB_H) * SCALE],
            fill=t.color, width=SCALE,
        )
        name_x = t.x + 62
        type_x = t.x + t.w - 8
        for idx, col in enumerate(t.columns):
            ry = t.y + HEADER_H + SUB_H + idx * ROW_H + 3
            if col.key:
                _text_pillow(draw, (t.x + 8, ry + 1), col.key, f_key, TEXT_TAG)
            font_use = f_col_b if col.key else (f_col_i if col.is_new else f_col)
            fill_use = TEXT_NEW if col.is_new else TEXT_DARK
            suffix = " *" if col.is_new else ""
            _text_pillow(draw, (name_x, ry), col.name + suffix, font_use, fill_use)
            _text_pillow(draw, (type_x, ry + 1), col.kind, f_type, TEXT_MUTED, anchor="ra")

    # Legend card
    lx, ly, lw, lh = LEGEND_BOX
    draw.rectangle([lx * SCALE, ly * SCALE, (lx + lw) * SCALE, (ly + lh) * SCALE], fill=BG_CARD, outline="#94a3b8", width=int(1.3 * SCALE))
    draw.rectangle([lx * SCALE, ly * SCALE, (lx + lw) * SCALE, (ly + 32) * SCALE], fill=TEXT_DARK)
    _text_pillow(draw, (lx + 12, ly + 8), "Legend", f_card_hdr, "white")
    cy = ly + 44
    for color, text in [
        (SHARED, "Shared table (other group, read only)"),
        (CURRENT, "Already in prisma/schema.prisma"),
        (PROPOSED, "Proposed table / form section"),
    ]:
        draw.rectangle([(lx + 12) * SCALE, cy * SCALE, (lx + 32) * SCALE, (cy + 14) * SCALE], fill=color)
        _text_pillow(draw, (lx + 40, cy - 1), text, f_note, TEXT_DARK)
        cy += 26
    draw.line([(lx + 12) * SCALE, (cy + 4) * SCALE, (lx + lw - 12) * SCALE, (cy + 4) * SCALE], fill="#cbd5e1", width=SCALE)
    cy += 15
    for k, v in [
        ("PK", "Primary key"),
        ("FK", "Database foreign key (same schema)"),
        ("PK,FK", "1:0..1 shared key with ClaimForm2.id"),
        ("UK", "Unique constraint"),
        ("REF", "Logical link (no DB foreign key)"),
        ("blue *", "Proposed column on existing table"),
    ]:
        _text_pillow(draw, (lx + 12, cy), k, f_note_b, TEXT_TAG if k != "blue *" else TEXT_NEW)
        _text_pillow(draw, (lx + 68, cy), v, f_note, TEXT_DARK)
        cy += 22
    draw.line([(lx + 12) * SCALE, (cy + 4) * SCALE, (lx + lw - 12) * SCALE, (cy + 4) * SCALE], fill="#cbd5e1", width=SCALE)
    cy += 16
    draw.line([(lx + 12) * SCALE, (cy + 6) * SCALE, (lx + 54) * SCALE, (cy + 6) * SCALE], fill=LINE_COLOR, width=int(1.8 * SCALE))
    _text_pillow(draw, (lx + 68, cy - 1), "Foreign key relationship (enforced)", f_note, TEXT_DARK)
    cy += 22
    _draw_dashed_polyline(draw, [((lx + 12) * SCALE, (cy + 6) * SCALE), ((lx + 54) * SCALE, (cy + 6) * SCALE)], LINE_COLOR, int(1.8 * SCALE))
    _text_pillow(draw, (lx + 68, cy - 1), "REF relationship (no DB FK)", f_note, TEXT_DARK)
    cy += 22
    _text_pillow(draw, (lx + 12, cy - 1), "1 · 0..1 · N", f_note_b, TEXT_DARK)
    _text_pillow(draw, (lx + 84, cy - 1), "One · Optional one · Many", f_note, TEXT_DARK)

    # Form-to-table guide card
    mx, my, mw, mh = MAPPING_BOX
    draw.rectangle([mx * SCALE, my * SCALE, (mx + mw) * SCALE, (my + mh) * SCALE], fill=BG_CARD, outline="#94a3b8", width=int(1.3 * SCALE))
    draw.rectangle([mx * SCALE, my * SCALE, (mx + mw) * SCALE, (my + 32) * SCALE], fill=RULE_GREEN)
    _text_pillow(draw, (mx + 12, my + 8), "Paper CF2 Section Guide", f_card_hdr, "white")
    rows = [
        ("Part I", "ClaimForm2, Facility, Member"),
        ("Part II · 2–6", "ConfinementDetails (1:0..1)"),
        ("Part II · 7", "ClaimDiagnoses → ClaimProcedures"),
        ("Part II · 8", "ClaimServiceDates (1:N)"),
        ("Part II · 8–9", "SpecialConsiderations → CaseRates"),
        ("Part II · 10", "ClaimProfessionals → HealthcareProf."),
        ("Part III-A", "ClaimCharges (1:0..1)"),
        ("Part III-B", "MemberConsent (1:0..1)"),
        ("Part IV", "HciCertification (1:0..1)"),
    ]
    my_cur = my + 44
    for part_name, target in rows:
        _text_pillow(draw, (mx + 12, my_cur), part_name, f_note_b, RULE_GREEN)
        _text_pillow(draw, (mx + 102, my_cur), target, f_note, TEXT_DARK)
        my_cur += 25

    # Cardinality & edge labels
    for rel in RELATIONSHIPS:
        sx, sy, sa = cardinality_anchor(rel.points[0], rel.points[1], rel.start_card, rel.start_label_offset)
        ex, ey, ea = cardinality_anchor(rel.points[-1], rel.points[-2], rel.end_card, rel.end_label_offset)
        for tx, ty, ta, txt in ((sx, sy, sa, rel.start_card), (ex, ey, ea, rel.end_card)):
            bbox = draw.textbbox((0, 0), txt, font=f_card)
            tw = (bbox[2] - bbox[0]) / SCALE
            th = (bbox[3] - bbox[1]) / SCALE
            if ta == "start":
                bx, anc = tx - 2, "lm"
            elif ta == "end":
                bx, anc = tx - tw - 2, "rm"
            else:
                bx, anc = tx - tw / 2 - 2, "mm"
            draw.rectangle(
                [bx * SCALE, (ty - th / 2 - 4) * SCALE, (bx + tw + 4) * SCALE, (ty + th / 2 + 1) * SCALE],
                fill="white",
            )
            _text_pillow(draw, (tx, ty - 2), txt, f_card, TEXT_DARK, anchor=anc)

        if rel.label and rel.label_pos:
            lx_p, ly_p = rel.label_pos
            bbox = draw.textbbox((0, 0), rel.label, font=f_lbl)
            tw = (bbox[2] - bbox[0]) / SCALE
            draw.rectangle(
                [(lx_p - tw / 2 - 4) * SCALE, (ly_p - 8) * SCALE, (lx_p + tw / 2 + 4) * SCALE, (ly_p + 7) * SCALE],
                fill="white",
            )
            _text_pillow(draw, (lx_p, ly_p - 1), rel.label, f_lbl, TEXT_MUTED, anchor="mm")

    final = img.resize((W, H), Image.Resampling.LANCZOS)
    final.save(OUT_PNG, dpi=(150, 150))


def main() -> None:
    check_geometry()
    render_svg()
    render_png()
    print(f"Wrote {OUT_SVG} and {OUT_PNG}")


if __name__ == "__main__":
    main()
