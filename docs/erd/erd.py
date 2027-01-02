"""Draws the ERD of the PhilHealth Claim Form 2 system (crow's foot notation).

Requires Graphviz (`scoop install graphviz`) and `pip install diagrams`.
Run `python docs/erd/erd.py` to rewrite cf2-erd.png and cf2-erd.svg beside this file.
"""

from html import escape
from pathlib import Path

from diagrams import Diagram, Edge, Node

OUTPUT = Path(__file__).with_name("cf2-erd")
FONT = "Arial"

SHARED = "#8a5a00"  # owned by other class groups, read only
CURRENT = "#14532d"  # already a model in prisma/schema.prisma
PROPOSED = "#1d4ed8"  # still to be added to prisma/schema.prisma

# Crow's foot ends. Graphviz draws the first shape nearest the table.
ONE = "teetee"
ZERO_OR_ONE = "teeodot"
ZERO_OR_MANY = "crowodot"

# Each column is "name type [PK|FK|UK|REF]". REF is a link without a database foreign key.
SHARED_TABLES = {
    "HealthFacility": ["id text PK", "pan text UK", "name text", "street text", "city text", "province text"],
    "PhilHealthMember": ["pin text PK", "lastName text", "firstName text", "nameExtension text", "middleName text"],
    "HealthcareProfessional": ["accreditationNo text PK", "name text"],
}

CURRENT_TABLES = {
    "Users": [
        "id int PK",
        "authId uuid UK",
        "name text",
        "role Role",
        "facilityId text REF",
        "memberId text REF",
    ],
    "AuditLogs": [
        "id int PK",
        "claimId int REF",
        "userId int FK",
        "action text",
        "role Role",
        "at timestamp",
    ],
    "ClaimCharges": [
        "claimId int PK,FK",
        "hciBreakdown json",
        "hciActualCharges decimal",
        "hciDiscountType DiscountType",
        "hciDiscountAmount decimal",
        "hciBenefitAmount decimal",
        "hciCoPay decimal",
        "hciPaidByMember boolean",
        "hciPaidByHmo boolean",
        "hciPaidByOthers text",
        "pfLines json",
        "pfActualCharges decimal",
        "pfDiscountType DiscountType",
        "pfDiscountAmount decimal",
        "pfBenefitAmount decimal",
        "pfCoPay decimal",
        "pfPaidByMember boolean",
        "pfPaidByHmo boolean",
        "pfPaidByOthers text",
        "drugsSuppliesOutside decimal",
        "diagnosticsOutside decimal",
        "partIIIOption int",
    ],
    "MemberConsent": [
        "claimId int PK,FK",
        "signedByUserId int FK",
        "signerType SignerType",
        "signerPrintedName text",
        "signatureStyle SignatureStyle",
        "signatureImagePath text",
        "thumbmarkUsed boolean",
        "assistingHciRep text",
        "repRelationship Relationship",
        "repRelationshipOther text",
        "repReason SignReason",
        "repReasonOther text",
        "signingMethod SigningMethod",
        "consentScanPath text",
        "signedAt timestamp",
    ],
}

PROPOSED_TABLES = {
    "ClaimDiagnoses": [
        "id int PK",
        "claimId int FK",
        "lineNo int",
        "description text",
        "icd10Code text",
    ],
    "ClaimProcedures": [
        "id int PK",
        "diagnosisId int FK",
        "lineNo int",
        "description text",
        "rvsCode text",
        "procedureDate date",
        "laterality Laterality",
    ],
    "ClaimServiceDates": [
        "id int PK",
        "claimId int FK",
        "serviceType ServiceType",
        "serviceDate date",
        "cycleNo text",
    ],
    "ClaimProfessionals": [
        "id int PK",
        "claimId int FK",
        "accreditationNo text REF",
        "printedName text",
        "signaturePath text",
        "dateSigned date",
        "coPay decimal",
    ],
    "CaseRates": [
        "code text PK",
        "description text",
        "kind CaseRateKind",
        "hciAmount decimal",
        "pfAmount decimal",
    ],
    "Settings": [
        "id int PK",
        "seniorDiscountRate decimal",
        "pwdDiscountRate decimal",
        "personalDiscountRate decimal",
        "signatureStyle SignatureStyle",
    ],
}

# ClaimForm2 is one table, drawn in side-by-side sections that follow the paper form.
CLAIM_SECTIONS = {
    "Claim record and Part I": [
        "id int PK",
        "seriesNo text UK",
        "facilityId text REF",
        "memberId text REF",
        "createdByUserId int FK",
        "status ClaimStatus",
        "version int",
        "createdAt timestamp",
        "updatedAt timestamp",
        "sentAt timestamp",
        "approvedAt timestamp",
        "submittedAt timestamp",
        "correctionParts text[]",
        "correctionNote text",
        "correctionReportedAt timestamp",
        "patientNotice text",
        "patientNoticeAt timestamp",
    ],
    "Part II, items 2 to 6": [
        "isReferred boolean",
        "referringHciName text",
        "referringHciStreet text",
        "referringHciCity text",
        "referringHciProvince text",
        "referringHciZip text",
        "admittedAt timestamp",
        "dischargedAt timestamp",
        "disposition Disposition",
        "expiredAt timestamp",
        "transferHciName text",
        "transferHciStreet text",
        "transferHciCity text",
        "transferHciProvince text",
        "transferHciZip text",
        "transferReason text",
        "accommodation Accommodation",
        "admissionDiagnosis text",
    ],
    "Part II, items 8 and 9": [
        "repetitiveProcedures text[]",
        "zBenefitCode text",
        "hasMcpPackage boolean",
        "tbDotsPhase TbDotsPhase",
        "hasAnimalBitePackage boolean",
        "animalBiteOthers text",
        "hasNewbornPackage boolean",
        "essentialNewbornCare text[]",
        "newbornHearingTest boolean",
        "newbornScreeningTest boolean",
        "newbornScreeningNo text",
        "hasHivPackage boolean",
        "hivLaboratoryNo text",
        "hivNotes text",
        "firstCaseRate text REF",
        "secondCaseRate text REF",
    ],
    "Part IV": [
        "hciRepName text",
        "hciRepDesignation text",
        "hciRepDateSigned date",
    ],
}

# (parent, parent end, child, child end, label, has a database foreign key)
RELATIONSHIPS = [
    ("HealthFacility", ZERO_OR_ONE, "Users", ZERO_OR_MANY, "employs clerk", False),
    ("PhilHealthMember", ZERO_OR_ONE, "Users", ZERO_OR_ONE, "signs in as", False),
    ("HealthFacility", ONE, "ClaimForm2", ZERO_OR_MANY, "files", False),
    ("PhilHealthMember", ONE, "ClaimForm2", ZERO_OR_MANY, "is patient in", False),
    ("Users", ONE, "ClaimForm2", ZERO_OR_MANY, "creates", True),
    ("Users", ONE, "MemberConsent", ZERO_OR_MANY, "records consent", True),
    ("ClaimForm2", ONE, "ClaimCharges", ZERO_OR_ONE, "has (Part III-A)", True),
    ("ClaimForm2", ONE, "MemberConsent", ZERO_OR_ONE, "has (Part III-B)", True),
    ("CaseRates", ZERO_OR_ONE, "ClaimForm2", ZERO_OR_MANY, "first rate", False),
    ("CaseRates", ZERO_OR_ONE, "ClaimForm2", ZERO_OR_MANY, "second rate", False),
    ("Users", ONE, "AuditLogs", ZERO_OR_MANY, "performs", True),
    ("ClaimForm2", ZERO_OR_ONE, "AuditLogs", ZERO_OR_MANY, "is logged in", False),
    ("ClaimForm2", ONE, "ClaimDiagnoses", ZERO_OR_MANY, "has (item 7)", True),
    ("ClaimDiagnoses", ONE, "ClaimProcedures", ZERO_OR_MANY, "is treated by", True),
    ("ClaimForm2", ONE, "ClaimServiceDates", ZERO_OR_MANY, "has (item 8)", True),
    ("ClaimForm2", ONE, "ClaimProfessionals", ZERO_OR_MANY, "has (item 10)", True),
    ("HealthcareProfessional", ONE, "ClaimProfessionals", ZERO_OR_MANY, "attends as", False),
]


def column_rows(columns: list[str]) -> str:
    rows = []
    for column in columns:
        name, kind, *key = column.split()
        tag = key[0] if key else ""
        shown = f"<b>{escape(name)}</b>" if tag else escape(name)
        rows.append(
            f'<tr><td align="left"><font color="#b91c1c" point-size="10"><b>{tag or " "}</b></font></td>'
            f'<td align="left">{shown}</td>'
            f'<td align="left"><font color="#64748b">{escape(kind)}</font></td></tr>'
        )
    return "".join(rows)


def grid(columns: list[str]) -> str:
    return f'<table border="0" cellborder="0" cellspacing="0" cellpadding="3">{column_rows(columns)}</table>'


def header(title: str, color: str, span: int = 1) -> str:
    return (
        f'<tr><td colspan="{span}" bgcolor="{color}" cellpadding="7">'
        f'<font color="white" point-size="16"><b>{escape(title)}</b></font></td></tr>'
    )


def frame(rows: str, color: str) -> str:
    return f'<<table border="1" cellborder="1" cellspacing="0" color="{color}" bgcolor="white">{rows}</table>>'


def table_label(title: str, columns: list[str], color: str) -> str:
    return frame(header(title, color) + f"<tr><td>{grid(columns)}</td></tr>", color)


def claim_label() -> str:
    titles = "".join(f'<td bgcolor="#dcfce7"><b>{escape(t)}</b></td>' for t in CLAIM_SECTIONS)
    grids = "".join(f'<td valign="top">{grid(c)}</td>' for c in CLAIM_SECTIONS.values())
    rows = header("ClaimForm2", CURRENT, len(CLAIM_SECTIONS)) + f"<tr>{titles}</tr><tr>{grids}</tr>"
    return frame(rows, CURRENT)


def legend_label() -> str:
    def swatch(color: str, text: str) -> str:
        return f'<tr><td bgcolor="{color}" width="26"> </td><td align="left">{escape(text)}</td></tr>'

    def note(key: str, text: str) -> str:
        return f'<tr><td><b>{escape(key)}</b></td><td align="left">{escape(text)}</td></tr>'

    return (
        '<<table border="1" cellborder="0" cellspacing="3" cellpadding="3" color="#94a3b8">'
        '<tr><td colspan="2"><b>Legend</b></td></tr>'
        + swatch(SHARED, "Shared table of another group, read only")
        + swatch(CURRENT, "cf2 table already in the Prisma schema")
        + swatch(PROPOSED, "cf2 table still to be added")
        + note("PK / FK", "Primary key / database foreign key")
        + note("UK", "Unique")
        + note("REF", "Link without a database foreign key")
        + note("——", "Foreign key relationship")
        + note("- - -", "REF relationship")
        + "</table>>"
    )


def connect(nodes: dict[str, Node], relationship: tuple[str, str, str, str, str, bool]) -> None:
    parent, parent_end, child, child_end, label, is_enforced = relationship
    nodes[parent] >> Edge(
        label=f" {label} ",
        forward=True,
        reverse=True,
        arrowtail=parent_end,
        arrowhead=child_end,
        style="solid" if is_enforced else "dashed",
        color="#334155",
    ) >> nodes[child]


def draw() -> None:
    groups = [(SHARED_TABLES, SHARED), (CURRENT_TABLES, CURRENT), (PROPOSED_TABLES, PROPOSED)]
    labels = {
        "ClaimForm2": claim_label(),
        **{name: table_label(name, cols, color) for tables, color in groups for name, cols in tables.items()},
    }
    with Diagram(
        "PhilHealth Claim Form 2 (CF2) System: Entity Relationship Diagram",
        filename=str(OUTPUT),
        outformat=["png", "svg"],
        direction="TB",
        show=False,
        graph_attr={
            "fontname": FONT, "fontsize": "26", "labelloc": "t", "splines": "spline",
            "nodesep": "0.7", "ranksep": "1.1", "pad": "0.4", "dpi": "130",
        },
        node_attr={"fontname": FONT, "fontsize": "12", "fontcolor": "#0f172a", "shape": "plain", "fixedsize": "false"},
        edge_attr={"fontname": FONT, "fontsize": "13", "fontcolor": "#0f172a", "arrowsize": "1.2", "penwidth": "1.4"},
    ):
        nodes = {name: Node(label) for name, label in labels.items()}
        Node(legend_label())
        for relationship in RELATIONSHIPS:
            connect(nodes, relationship)


if __name__ == "__main__":
    draw()
