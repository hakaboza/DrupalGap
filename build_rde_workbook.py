from datetime import date, timedelta
from pathlib import Path
from statistics import mean

from openpyxl import Workbook
from openpyxl.chart import LineChart, Reference
from openpyxl.drawing.image import Image as XLImage
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo

OUTPUT_FILE = "IQRM_RDE_Workbook_Rebuilt_Unlocked.xlsx"
LOGO_FILE = "IQRM Logo (200 x 100 px).png"

IQRM_LIME = "00CEDC00"
IQRM_DARK = "000B5350"
HEADER_GRAY = "00F2F4F5"
INPUT_FILL = "00EAF7EA"
BORDER_COLOR = "00D0D5D8"

PERFORMANCE_PARAMS = [
    ("RDE-001", "Welding progress duration"),
    ("RDE-002", "Excavation progress duration"),
    ("RDE-003", "Lowering progress duration"),
    ("RDE-004", "Engineering review cycle time"),
    ("RDE-005", "Vendor document approval cycle time"),
    ("RDE-006", "Hydrotest execution duration"),
]
DISRUPTION_PARAMS = [
    ("RDE-007", "Inspection hold downtime"),
    ("RDE-008", "Equipment breakdown downtime"),
    ("RDE-009", "ROW access restriction downtime"),
    ("RDE-010", "Permit stop work downtime"),
    ("RDE-011", "Weather downtime"),
    ("RDE-012", "NDT repair downtime"),
]
ALL_PARAMS = PERFORMANCE_PARAMS + DISRUPTION_PARAMS

THIN = Side(style="thin", color=BORDER_COLOR)


def style_header(ws, row, cols):
    for c in range(1, cols + 1):
        cell = ws.cell(row=row, column=c)
        cell.fill = PatternFill("solid", fgColor=HEADER_GRAY)
        cell.font = Font(bold=True, color=IQRM_DARK)
        cell.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
        cell.alignment = Alignment(horizontal="center", vertical="center")


def add_table(ws, name, ref):
    table = Table(displayName=name, ref=ref)
    table.tableStyleInfo = TableStyleInfo(
        name="TableStyleMedium2",
        showFirstColumn=False,
        showLastColumn=False,
        showRowStripes=True,
        showColumnStripes=False,
    )
    ws.add_table(table)


def format_sheet(ws):
    ws.sheet_view.showGridLines = False
    ws.protection.sheet = False


def setup_readme(ws):
    ws["A1"] = "IQRM RDE Workbook (Unlocked)"
    ws["A1"].font = Font(size=16, bold=True, color=IQRM_DARK)
    ws["A3"] = "This workbook supports monthly updates for Programs and Projects."
    ws["A4"] = "All time units are in DAYS and numeric inputs are whole numbers only."
    ws["A5"] = "Use ADMIN to select project context and DASHBOARD for executive view."
    ws.column_dimensions["A"].width = 95


def setup_setup_sheet(ws):
    ws["A1"] = "SETUP"
    ws["A1"].font = Font(size=14, bold=True, color=IQRM_DARK)

    program_headers = ["ProgramID", "ProgramName", "Sponsor", "StartDate", "EndDate", "Status"]
    project_headers = ["ProjectID", "ProgramID", "ProjectName", "Location", "Contractor", "StartDate", "EndDate", "Status"]

    ws.append([])
    ws.append(program_headers)
    ws.append(["PGM-001", "Northern Pipeline Reliability", "IQRM Energy", date(2025, 1, 1), date(2026, 12, 31), "Active"])
    style_header(ws, 3, len(program_headers))
    add_table(ws, "TblPrograms", "A3:F4")

    ws["A7"] = "Projects"
    ws["A7"].font = Font(bold=True, color=IQRM_DARK)
    for i, h in enumerate(project_headers, start=1):
        ws.cell(row=8, column=i, value=h)
    projects = [
        ["PRJ-001", "PGM-001", "North Segment Spread A", "Alberta", "Atlas Civil", date(2025, 1, 15), date(2025, 12, 15), "Active"],
        ["PRJ-002", "PGM-001", "Central Segment Spread B", "Saskatchewan", "Prairie Build", date(2025, 2, 1), date(2025, 12, 31), "Active"],
        ["PRJ-003", "PGM-001", "South Segment Spread C", "Manitoba", "Frontier Works", date(2025, 3, 1), date(2026, 1, 31), "Active"],
    ]
    r = 9
    for row in projects:
        for c, v in enumerate(row, start=1):
            ws.cell(row=r, column=c, value=v)
        r += 1
    style_header(ws, 8, len(project_headers))
    add_table(ws, "TblProjects", "A8:H11")
    for c in "ABCDEFGH":
        ws.column_dimensions[c].width = 18


def setup_library(ws):
    headers = ["TemplateID", "ParameterName", "Category", "Type", "Unit", "UpdateFrequency", "DataSource", "OwnerRole", "Notes"]
    for i, h in enumerate(headers, start=1):
        ws.cell(row=1, column=i, value=h)
    style_header(ws, 1, len(headers))
    rows = []
    for pid, name in PERFORMANCE_PARAMS:
        rows.append([pid, name, "Performance", "Performance", "days", "Monthly", "Site Reporting", "Construction Lead", "Duration KPI"])
    for pid, name in DISRUPTION_PARAMS:
        rows.append([pid, name, "Disruption", "Work Stoppage", "days", "Monthly", "Site Reporting", "Operations", "Downtime KPI"])
    for ridx, row in enumerate(rows, start=2):
        for c, v in enumerate(row, start=1):
            ws.cell(row=ridx, column=c, value=v)
    add_table(ws, "TblLibrary", f"A1:I{1+len(rows)}")
    for c in "ABCDEFGHI":
        ws.column_dimensions[c].width = 20


def setup_project_parameters(ws):
    headers = ["ProjectID", "TemplateID", "Status"]
    for i, h in enumerate(headers, start=1):
        ws.cell(row=1, column=i, value=h)
    style_header(ws, 1, 3)
    projects = ["PRJ-001", "PRJ-002", "PRJ-003"]
    r = 2
    for p in projects:
        for tid, _ in ALL_PARAMS:
            ws.cell(row=r, column=1, value=p)
            ws.cell(row=r, column=2, value=tid)
            ws.cell(row=r, column=3, value="Active")
            r += 1
    add_table(ws, "TblProjectParameters", f"A1:C{r-1}")
    dv = DataValidation(type="list", formula1='"Active,Disabled"')
    ws.add_data_validation(dv)
    dv.add(f"C2:C{r-1}")
    for c in "ABC":
        ws.column_dimensions[c].width = 18


def setup_periods(ws):
    headers = ["PeriodID", "PeriodType", "StartDate", "EndDate", "Label", "Seq"]
    for i, h in enumerate(headers, start=1):
        ws.cell(row=1, column=i, value=h)
    style_header(ws, 1, 6)
    start = date(2025, 1, 1)
    for i in range(12):
        s = date(start.year + (start.month - 1 + i) // 12, ((start.month - 1 + i) % 12) + 1, 1)
        e = date(s.year + (s.month // 12), (s.month % 12) + 1, 1) - timedelta(days=1)
        r = i + 2
        ws.cell(r, 1, f"2025M{(i+1):02d}")
        ws.cell(r, 2, "Monthly")
        ws.cell(r, 3, s)
        ws.cell(r, 4, e)
        ws.cell(r, 5, s.strftime("%b-%Y"))
        ws.cell(r, 6, i + 1)
    add_table(ws, "TblPeriods", "A1:F13")
    ws.column_dimensions["A"].width = 12
    for c in "BCDEF":
        ws.column_dimensions[c].width = 16


def fill_dummy_db_rows(performance=True):
    rows = []
    projects = ["PRJ-001", "PRJ-002", "PRJ-003"]
    for p_i, p in enumerate(projects, start=1):
        for m in range(1, 9):
            period = f"2025M{m:02d}"
            if performance:
                planned = 8 + (m % 4) + p_i
                actual = planned + ((m + p_i) % 3) - 1
                exe = 120 + m * 9 + p_i * 7
                rem = max(0, 1200 - m * exe // 2)
                crews = 2 + (m + p_i) % 3
                rows.append([p, period, planned, max(1, actual), exe, rem, crews, "Monthly update"])
            else:
                count = (m + p_i) % 4
                downtime = count * (1 + (m % 3))
                rows.append([p, period, count, downtime, "Logged event"])
    return rows


def setup_db_sheet(ws, pid, is_performance):
    ws["A1"] = f"Database sheet for {pid}"
    ws["A2"] = "Instructions: Update monthly rows only. Use whole numbers for all numeric inputs."
    ws["A3"] = "Selected Project"
    ws["B3"] = "=ADMIN!B2"

    if is_performance:
        headers = ["ProjectID", "PeriodID", "PlannedDays", "ActualDays", "ExecutedQty", "RemainingQty", "Crews", "Notes", "ProductivityQtyPerDay"]
        start_row = 5
        for i, h in enumerate(headers, start=1):
            ws.cell(start_row, i, h)
        data = fill_dummy_db_rows(True)
        for i, row in enumerate(data, start=start_row + 1):
            for c, v in enumerate(row, start=1):
                ws.cell(i, c, v)
            ws.cell(i, 9, f'=IF(D{i}=0,"",ROUND(E{i}/D{i},0))')
        end = start_row + len(data)
        add_table(ws, f"Tbl_DB_{pid.replace('-', '_')}", f"A{start_row}:I{end}")
        input_cols = [3, 4, 5, 6, 7]
    else:
        headers = ["ProjectID", "PeriodID", "StoppageCount", "DowntimeDaysTotal", "Notes"]
        start_row = 5
        for i, h in enumerate(headers, start=1):
            ws.cell(start_row, i, h)
        data = fill_dummy_db_rows(False)
        for i, row in enumerate(data, start=start_row + 1):
            for c, v in enumerate(row, start=1):
                ws.cell(i, c, v)
        end = start_row + len(data)
        add_table(ws, f"Tbl_DB_{pid.replace('-', '_')}", f"A{start_row}:E{end}")
        input_cols = [3, 4]

    style_header(ws, start_row, len(headers))
    integer_dv = DataValidation(type="whole", operator="greaterThanOrEqual", formula1="0")
    ws.add_data_validation(integer_dv)
    for col in input_cols:
        rng = f"{ws.cell(start_row+1,col).coordinate}:{ws.cell(500,col).coordinate}"
        integer_dv.add(rng)
        for r in range(start_row + 1, end + 1):
            cell = ws.cell(r, col)
            cell.fill = PatternFill("solid", fgColor=INPUT_FILL)
            cell.number_format = "0"

    ws["F3"] = "Days Stats"
    stats = ["Min", "Mode", "Max", "Mean", "StdDev"]
    for idx, s in enumerate(stats, start=6):
        ws.cell(idx, 6, s)
    tbl = f"Tbl_DB_{pid.replace('-', '_')}"
    day_col = "ActualDays" if is_performance else "DowntimeDaysTotal"
    ws["G6"] = f'=IFERROR(MINIFS({tbl}[{day_col}],{tbl}[ProjectID],$B$3),"")'
    ws["G7"] = "=IFERROR(INDEX(N6:N66,MATCH(MAX(O6:O66),O6:O66,0)),"")"
    ws["G8"] = f'=IFERROR(MAXIFS({tbl}[{day_col}],{tbl}[ProjectID],$B$3),"")'
    ws["G9"] = f'=IFERROR(ROUND(AVERAGEIFS({tbl}[{day_col}],{tbl}[ProjectID],$B$3),0),"")'
    ws["G10"] = f'=IFERROR(ROUND(STDEV.S(FILTER({tbl}[{day_col}],{tbl}[ProjectID]=$B$3)),0),"")'

    for i in range(61):
        rr = 6 + i
        ws.cell(rr, 14, i)
        ws.cell(rr, 15, f"=COUNTIFS({tbl}[ProjectID],$B$3,{tbl}[{day_col}],N{rr})")

    if is_performance:
        ws["H3"] = "Productivity Stats"
        for idx, s in enumerate(stats, start=6):
            ws.cell(idx, 8, s)
        ws["I6"] = f'=IFERROR(MINIFS({tbl}[ProductivityQtyPerDay],{tbl}[ProjectID],$B$3),"")'
        ws["I7"] = "=IFERROR(INDEX(Q6:Q206,MATCH(MAX(R6:R206),R6:R206,0)),"")"
        ws["I8"] = f'=IFERROR(MAXIFS({tbl}[ProductivityQtyPerDay],{tbl}[ProjectID],$B$3),"")'
        ws["I9"] = f'=IFERROR(ROUND(AVERAGEIFS({tbl}[ProductivityQtyPerDay],{tbl}[ProjectID],$B$3),0),"")'
        ws["I10"] = f'=IFERROR(ROUND(STDEV.S(FILTER({tbl}[ProductivityQtyPerDay],{tbl}[ProjectID]=$B$3)),0),"")'
        for i in range(201):
            rr = 6 + i
            ws.cell(rr, 17, i)
            ws.cell(rr, 18, f"=COUNTIFS({tbl}[ProjectID],$B$3,{tbl}[ProductivityQtyPerDay],Q{rr})")
        ws.column_dimensions["Q"].hidden = True
        ws.column_dimensions["R"].hidden = True

    ws.column_dimensions["N"].hidden = True
    ws.column_dimensions["O"].hidden = True
    ws.freeze_panes = "A6"
    for c in "ABCDEFGHI":
        ws.column_dimensions[c].width = 16


def setup_admin(ws):
    ws["A1"] = "ADMIN"
    ws["A3"] = "SelectedProject"
    ws["B3"] = "PRJ-001"
    ws["A4"] = "DisplayCurrency"
    ws["B4"] = "USD"
    dv_project = DataValidation(type="list", formula1="=TblProjects[ProjectID]")
    dv_curr = DataValidation(type="list", formula1='"USD,CAD,EUR,SAR"')
    ws.add_data_validation(dv_project)
    dv_project.add("B3")
    ws.add_data_validation(dv_curr)
    dv_curr.add("B4")

    ws["A6"] = "FX Table"
    fx_headers = ["Currency", "RateToUSD"]
    ws.append([])
    ws.append(fx_headers)
    fx_rows = [["USD", 1], ["CAD", 0.74], ["EUR", 1.08], ["SAR", 0.27]]
    for row in fx_rows:
        ws.append(row)
    style_header(ws, 8, 2)
    add_table(ws, "TblFX", "A8:B12")

    ws["D6"] = "RAG Thresholds"
    rag_headers = ["Metric", "OnTrackMax", "WatchMax"]
    for i, h in enumerate(rag_headers, start=4):
        ws.cell(8, i, h)
    rag_rows = [
        ["Downtime days per month", 2, 5],
        ["Procurement slip days", 5, 12],
        ["Cost over baseline percent", 3, 8],
    ]
    for i, row in enumerate(rag_rows, start=9):
        for c, v in enumerate(row, start=4):
            ws.cell(i, c, v)
    style_header(ws, 8, 6)
    add_table(ws, "TblRAG", "D8:F11")
    ws.column_dimensions["A"].width = 22
    ws.column_dimensions["B"].width = 15
    ws.column_dimensions["D"].width = 30


def setup_model_inputs(ws):
    ws["A1"] = "MODEL INPUTS"
    ws["A3"] = "SelectedProject"
    ws["B3"] = "=ADMIN!B3"
    ws["A4"] = "SelectedParameter"
    ws["B4"] = "RDE-001"
    dv = DataValidation(type="list", formula1="=TblLibrary[TemplateID]")
    ws.add_data_validation(dv)
    dv.add("B4")

    ws["A6"] = "Type"
    ws["B6"] = "=XLOOKUP(B4,TblLibrary[TemplateID],TblLibrary[Type],\"\")"
    ws["A7"] = "Unit"
    ws["B7"] = "days"
    labels = ["Min", "Mode", "Max", "Mean", "StdDev"]
    for i, l in enumerate(labels, start=8):
        ws.cell(i, 1, l)
        ws.cell(i, 2, f"=INDIRECT(\"'DB_\"&SUBSTITUTE($B$4,\"-\",\"_\")&\"'!G{i-2}\")")

    ws["D6"] = "Productivity Stats"
    for i, l in enumerate(labels, start=8):
        ws.cell(i, 4, l)
        ws.cell(i, 5, f"=IF($B$6=\"Performance\",INDIRECT(\"'DB_\"&SUBSTITUTE($B$4,\"-\",\"_\")&\"'!I{i-2}\"),\"\")")


def setup_quantities(ws):
    ws["A1"] = "QUANTITIES CONTROL"
    ws["A3"] = "SelectedProject"
    ws["B3"] = "=ADMIN!B3"
    ws["A4"] = "StartDate"
    ws["B4"] = date(2025, 9, 1)
    headers = [
        "ActivityName", "LinkedParameterID", "TotalQty", "ExecutedQtyToDate", "RemainingQty",
        "MinProd", "ModeProd", "MaxProd", "EarliestDaysRemaining", "MostLikelyDaysRemaining",
        "LatestDaysRemaining", "EarliestFinishDate", "MostLikelyFinishDate", "LatestFinishDate"
    ]
    for i, h in enumerate(headers, start=1):
        ws.cell(6, i, h)
    style_header(ws, 6, len(headers))

    activities = [
        ["Mainline Welding", "RDE-001", 3500, 1200],
        ["Mainline Excavation", "RDE-002", 2800, 1450],
        ["Mainline Lowering", "RDE-003", 2400, 900],
        ["Hydrotest Scope", "RDE-006", 900, 310],
    ]
    for i, (act, pid, total, exe) in enumerate(activities, start=7):
        ws.cell(i, 1, act)
        ws.cell(i, 2, pid)
        ws.cell(i, 3, total)
        ws.cell(i, 4, exe)
        ws.cell(i, 5, f"=MAX(0,C{i}-D{i})")
        ws.cell(i, 6, f"=INDIRECT(\"'DB_\"&SUBSTITUTE(B{i},\"-\",\"_\")&\"'!I6\")")
        ws.cell(i, 7, f"=INDIRECT(\"'DB_\"&SUBSTITUTE(B{i},\"-\",\"_\")&\"'!I7\")")
        ws.cell(i, 8, f"=INDIRECT(\"'DB_\"&SUBSTITUTE(B{i},\"-\",\"_\")&\"'!I8\")")
        ws.cell(i, 9, f"=IFERROR(CEILING(E{i}/H{i},1),\"\")")
        ws.cell(i, 10, f"=IFERROR(CEILING(E{i}/G{i},1),\"\")")
        ws.cell(i, 11, f"=IFERROR(CEILING(E{i}/F{i},1),\"\")")
        ws.cell(i, 12, f"=$B$4+I{i}")
        ws.cell(i, 13, f"=$B$4+J{i}")
        ws.cell(i, 14, f"=$B$4+K{i}")
    add_table(ws, "TblQuantities", "A6:N10")
    dv = DataValidation(type="list", formula1="=TblLibrary[TemplateID]")
    ws.add_data_validation(dv)
    dv.add("B7:B200")
    dvi = DataValidation(type="whole", operator="greaterThanOrEqual", formula1="0")
    ws.add_data_validation(dvi)
    dvi.add("C7:D200")
    for c in [3, 4, 5, 6, 7, 8, 9, 10, 11]:
        for r in range(7, 11):
            ws.cell(r, c).number_format = "0"
    for c in [12, 13, 14]:
        for r in range(7, 11):
            ws.cell(r, c).number_format = "yyyy-mm-dd"
    for col in "ABCDEFGHIJKLMN":
        ws.column_dimensions[col].width = 17


def setup_procurement(ws):
    ws["A1"] = "Procurement Items Register"
    headers1 = ["ProjectID", "ItemCode", "ItemName", "Vendor", "Package", "BaselineDeliveryDate", "NeedByDate", "IsCritical", "Status"]
    for i, h in enumerate(headers1, start=1):
        ws.cell(2, i, h)
    style_header(ws, 2, len(headers1))
    items = []
    for i in range(1, 11):
        items.append([
            f"PRJ-00{((i-1)%3)+1}", f"ITM-{i:03d}", f"Valve Package {i}", "Nova Supplies", f"PKG-{(i%4)+1}",
            date(2025, (i%8)+1, 15), date(2025, (i%8)+1, 25), "Yes" if i % 3 == 0 else "No", "Open" if i < 8 else "Closed"
        ])
    rr = 3
    for row in items:
        for c, v in enumerate(row, start=1):
            ws.cell(rr, c, v)
        rr += 1
    add_table(ws, "TblProcItems", "A2:I12")

    ws["A15"] = "Procurement Updates Log"
    headers2 = ["ProjectID", "PeriodID", "ItemCode", "ForecastDeliveryDate", "Status", "ExpeditingStatus", "OpenIssues", "KeyActions", "SlipDays"]
    for i, h in enumerate(headers2, start=1):
        ws.cell(16, i, h)
    style_header(ws, 16, len(headers2))
    r = 17
    for m in range(1, 9):
        for i in range(1, 11):
            ws.cell(r, 1, f"PRJ-00{((i-1)%3)+1}")
            ws.cell(r, 2, f"2025M{m:02d}")
            ws.cell(r, 3, f"ITM-{i:03d}")
            ws.cell(r, 4, date(2025, min(12, (i % 8) + m // 2 + 1), 15))
            ws.cell(r, 5, "Open" if m < 7 else "Closed")
            ws.cell(r, 6, "Expedite" if (i + m) % 2 == 0 else "Monitor")
            ws.cell(r, 7, "Vendor capacity" if i % 4 == 0 else "-")
            ws.cell(r, 8, "Weekly follow-up")
            ws.cell(r, 9, f"=MAX(0,D{r}-XLOOKUP(C{r},TblProcItems[ItemCode],TblProcItems[BaselineDeliveryDate],D{r}))")
            r += 1
    add_table(ws, "TblProcUpdates", f"A16:I{r-1}")


def setup_cost(ws):
    ws["A1"] = "Cost Baseline"
    h1 = ["ProjectID", "CostElement", "BaselineBudget", "Currency"]
    for i, h in enumerate(h1, start=1):
        ws.cell(2, i, h)
    style_header(ws, 2, 4)
    rows = [
        ["PRJ-001", "Construction", 22000000, "USD"],
        ["PRJ-002", "Construction", 18000000, "USD"],
        ["PRJ-003", "Construction", 19500000, "USD"],
        ["PRJ-001", "Procurement", 6500000, "USD"],
        ["PRJ-002", "Procurement", 5900000, "USD"],
        ["PRJ-003", "Procurement", 6200000, "USD"],
    ]
    for r, row in enumerate(rows, start=3):
        for c, v in enumerate(row, start=1):
            ws.cell(r, c, v)
    add_table(ws, "TblCostBaseline", "A2:D8")

    ws["A11"] = "Cost Updates Log"
    h2 = ["ProjectID", "PeriodID", "ActualCostToDate", "ForecastAtCompletion", "Currency", "Notes"]
    for i, h in enumerate(h2, start=1):
        ws.cell(12, i, h)
    style_header(ws, 12, len(h2))
    r = 13
    for m in range(1, 9):
        for p in ["PRJ-001", "PRJ-002", "PRJ-003"]:
            ws.cell(r, 1, p)
            ws.cell(r, 2, f"2025M{m:02d}")
            base = {"PRJ-001": 28500000, "PRJ-002": 23900000, "PRJ-003": 25700000}[p]
            ws.cell(r, 3, 1500000 * m + (100000 if p == "PRJ-003" else 0))
            ws.cell(r, 4, int(base * (1 + m * 0.004 + (0.005 if p == "PRJ-002" else 0))))
            ws.cell(r, 5, "USD")
            ws.cell(r, 6, "Monthly cost review")
            r += 1
    add_table(ws, "TblCostUpdates", f"A12:F{r-1}")


def setup_dashboard(ws):
    ws["A1"] = "IQRM Executive Dashboard"
    ws["A1"].font = Font(size=18, bold=True, color=IQRM_DARK)
    ws["A2"] = "Monthly program and project performance overview"

    if Path(LOGO_FILE).exists():
        img = XLImage(LOGO_FILE)
        img.width = 160
        img.height = 80
        ws.add_image(img, "H1")

    filters = ["Program", "Project", "Month", "Parameter", "DisplayCurrency"]
    for i, f in enumerate(filters, start=4):
        ws.cell(i, 1, f)
    ws["B4"] = "PGM-001"
    ws["B5"] = "=ADMIN!B3"
    ws["B6"] = "2025M08"
    ws["B7"] = "RDE-001"
    ws["B8"] = "=ADMIN!B4"

    ws["D4"] = "Parameters updated"
    ws["E4"] = "=COUNTIFS(TblProjectParameters[ProjectID],B5,TblProjectParameters[Status],\"Active\")"
    ws["D5"] = "Total downtime days"
    ws["E5"] = "=SUMPRODUCT((Tbl_DB_RDE_007[ProjectID]=B5)*Tbl_DB_RDE_007[DowntimeDaysTotal]) + SUMPRODUCT((Tbl_DB_RDE_008[ProjectID]=B5)*Tbl_DB_RDE_008[DowntimeDaysTotal]) + SUMPRODUCT((Tbl_DB_RDE_009[ProjectID]=B5)*Tbl_DB_RDE_009[DowntimeDaysTotal]) + SUMPRODUCT((Tbl_DB_RDE_010[ProjectID]=B5)*Tbl_DB_RDE_010[DowntimeDaysTotal]) + SUMPRODUCT((Tbl_DB_RDE_011[ProjectID]=B5)*Tbl_DB_RDE_011[DowntimeDaysTotal]) + SUMPRODUCT((Tbl_DB_RDE_012[ProjectID]=B5)*Tbl_DB_RDE_012[DowntimeDaysTotal])"
    ws["D6"] = "Delayed procurement items"
    ws["E6"] = "=COUNTIFS(TblProcUpdates[ProjectID],B5,TblProcUpdates[SlipDays],\">0\")"
    ws["D7"] = "Cost forecast variance"
    ws["E7"] = "=ROUND((MAXIFS(TblCostUpdates[ForecastAtCompletion],TblCostUpdates[ProjectID],B5)-SUMIFS(TblCostBaseline[BaselineBudget],TblCostBaseline[ProjectID],B5))/XLOOKUP(B8,TblFX[Currency],TblFX[RateToUSD]),0)"

    ws["A11"] = "Month"
    ws["B11"] = "ParamDays"
    ws["C11"] = "DowntimeDays"
    ws["D11"] = "ProcSlipAvg"
    ws["E11"] = "CostForecast"
    style_header(ws, 11, 5)
    for m in range(1, 9):
        r = 11 + m
        pid = f"2025M{m:02d}"
        ws.cell(r, 1, pid)
        ws.cell(r, 2, f"=IFERROR(AVERAGEIFS(Tbl_DB_RDE_001[ActualDays],Tbl_DB_RDE_001[ProjectID],$B$5,Tbl_DB_RDE_001[PeriodID],A{r}),0)")
        ws.cell(r, 3, f"=IFERROR(AVERAGEIFS(Tbl_DB_RDE_011[DowntimeDaysTotal],Tbl_DB_RDE_011[ProjectID],$B$5,Tbl_DB_RDE_011[PeriodID],A{r}),0)")
        ws.cell(r, 4, f"=IFERROR(AVERAGEIFS(TblProcUpdates[SlipDays],TblProcUpdates[ProjectID],$B$5,TblProcUpdates[PeriodID],A{r}),0)")
        ws.cell(r, 5, f"=IFERROR(MAXIFS(TblCostUpdates[ForecastAtCompletion],TblCostUpdates[ProjectID],$B$5,TblCostUpdates[PeriodID],A{r})/XLOOKUP($B$8,TblFX[Currency],TblFX[RateToUSD]),0)")

    for idx, title in enumerate(["Selected parameter trend (days)", "Total downtime trend (days)", "Average procurement slip trend (days)", "Cost baseline vs forecast trend"], start=0):
        chart = LineChart()
        chart.title = title
        chart.height = 5
        chart.width = 7
        data_col = 2 + idx if idx < 3 else 5
        data = Reference(ws, min_col=data_col, min_row=11, max_row=19)
        cats = Reference(ws, min_col=1, min_row=12, max_row=19)
        chart.add_data(data, titles_from_data=True)
        chart.set_categories(cats)
        anchor = ["A21", "I21", "A36", "I36"][idx]
        ws.add_chart(chart, anchor)


def apply_global_format(wb):
    for ws in wb.worksheets:
        format_sheet(ws)
        ws.freeze_panes = ws.freeze_panes or "A2"
        for row in ws.iter_rows(min_row=1, max_row=1):
            for cell in row:
                if cell.value:
                    cell.font = Font(bold=True, color=IQRM_DARK)


def build_workbook():
    wb = Workbook()
    ws = wb.active
    ws.title = "README"
    setup_readme(ws)

    sheet_names = [
        "SETUP", "LIBRARY", "PROJECT PARAMETERS", "PERIODS", "QUANTITIES",
        "PROCUREMENT", "COST", "MODEL INPUTS", "DASHBOARD", "ADMIN"
    ]
    for name in sheet_names:
        wb.create_sheet(name)

    setup_setup_sheet(wb["SETUP"])
    setup_library(wb["LIBRARY"])
    setup_project_parameters(wb["PROJECT PARAMETERS"])
    setup_periods(wb["PERIODS"])

    for i in range(1, 13):
        pid = f"RDE-{i:03d}"
        db_name = f"DB_{pid.replace('-', '_')}"
        wb.create_sheet(db_name)
        setup_db_sheet(wb[db_name], pid, i <= 6)

    setup_quantities(wb["QUANTITIES"])
    setup_procurement(wb["PROCUREMENT"])
    setup_cost(wb["COST"])
    setup_model_inputs(wb["MODEL INPUTS"])
    setup_dashboard(wb["DASHBOARD"])
    setup_admin(wb["ADMIN"])

    wb.security.lockStructure = False
    wb.security.lockWindows = False
    apply_global_format(wb)
    wb.save(OUTPUT_FILE)


def quick_check():
    from openpyxl import load_workbook

    path = Path(OUTPUT_FILE)
    assert path.exists(), f"Missing file: {OUTPUT_FILE}"
    loaded = load_workbook(path)
    required = [
        "README", "SETUP", "LIBRARY", "PROJECT PARAMETERS", "PERIODS", "QUANTITIES",
        "PROCUREMENT", "COST", "MODEL INPUTS", "DASHBOARD", "ADMIN"
    ] + [f"DB_RDE_{i:03d}" for i in range(1, 13)]
    missing = [s for s in required if s not in loaded.sheetnames]
    assert not missing, f"Missing sheets: {missing}"
    print("Quick check passed: file exists, opens, and all required sheets are present.")


if __name__ == "__main__":
    build_workbook()
    quick_check()
