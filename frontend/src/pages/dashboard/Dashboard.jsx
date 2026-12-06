/* eslint-disable no-unused-vars */
import { Fragment, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";

import useUser from "../../hooks/useUser";
import useSessionExpire from "../../hooks/useSessionExpire";
import { getPermissions } from "../../lib/accessControl";
import withAuth from "../../lib/withAuth";
import { roles } from "../../constants/roles.constant";

import BackPress from "../../components/BackPress";
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import VirtualizedAutocomplete from "../../components/Autocomplete";

import {
  Box,
  Grid,
  Typography,
  Button,
  Backdrop,
  Chip,
  IconButton,
  CircularProgress,
  Collapse,
  Divider,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Tooltip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from "@mui/material";

import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import DownloadIcon from "@mui/icons-material/Download";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import RequestQuoteOutlinedIcon from "@mui/icons-material/RequestQuoteOutlined";
import InventoryOutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import TaskAltRoundedIcon from "@mui/icons-material/TaskAltRounded";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import CancelRoundedIcon from "@mui/icons-material/CancelRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";

// ── constants (mirrors the original demo harness 1:1) ───────────────────────
const POLL_MS = 800;
const BUCKET_ORDER_FALLBACK = ["match", "uncertain", "mismatch"];
const BUCKET_LABEL = { match: "Matched", uncertain: "Uncertain", mismatch: "Mismatched" };

// ── design tokens ─────────────────────────────────────────────────────────
// Cool, quiet neutrals with a single ink-indigo accent. Status colors are
// desaturated so they read as information, not as alarm.
const INK = "#0D0F14";
const INK_MUTED = "#585F6E";
const INK_FAINT = "#8A91A0";
const SURFACE = "#FFFFFF";
const HAIRLINE = "#E7E8EC";
const HAIRLINE_SOFT = "#F0F1F4";
const CANVAS_TINT = "#FAFAFB";
const ACCENT = "#3F3FF2";
const ACCENT_SOFT = "#EEEEFE";
const ACCENT_SOFT_BORDER = "#DCDCFB";

const CARD_SX = {
  border: `1px solid ${HAIRLINE}`,
  borderRadius: "14px",
  background: SURFACE,
  // two shadows rather than one: a hairline that reads as an edge at any zoom,
  // and a soft drop that separates the card from the page without a heavy border
  boxShadow: "0 1px 1px rgba(16,18,26,0.03), 0 4px 12px -6px rgba(16,18,26,0.10)",
};

const EYEBROW_SX = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  fontSize: "15px",
  fontWeight: 650,
  letterSpacing: "-0.01em",
  color: INK,
};

// small colored dot used as the structural marker in front of every
// section eyebrow — the one recurring signature element of this screen
// One elevation and one radius for every interactive surface, so the page reads
// as a single system rather than a collection of differently-styled boxes.
const FOCUS_RING = {
  "&:focus-visible": { outline: `2px solid ${ACCENT}`, outlineOffset: "2px" },
};

const Eyebrow = ({ children, dot = ACCENT, trailing }) => (
  <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
    <Box sx={EYEBROW_SX}>
      <Box sx={{ width: "7px", height: "7px", borderRadius: "50%", background: dot, flex: "none" }} />
      {children}
    </Box>
    {trailing}
  </Box>
);

// The API reports which grain a document prices at; these are only the words
// for it. A grain nobody has taught this screen about still renders, with
// generic headings, instead of the table vanishing.
// A specification and a bundle are the same idea wearing different words: the
// group of lines the document attaches one price to. The screen calls both a
// product group, so a purchase order and a contract read identically.

const BUCKET_ICON = {
  match: TaskAltRoundedIcon,
  uncertain: HelpOutlineRoundedIcon,
  mismatch: CancelRoundedIcon,
};

const BUCKET_COLORS = {
  match: { fg: "#0E7C4F", bg: "#EBF8F1", border: "#D2ECDE" },
  uncertain: { fg: "#A56A0A", bg: "#FCF4E4", border: "#F0E0BE" },
  mismatch: { fg: "#B93A31", bg: "#FBEBEA", border: "#F2D0CD" },
};

const CHIP_COLORS = {
  pass: { fg: "#0E7C4F", bg: "#EBF8F1" },
  YES: { fg: "#0E7C4F", bg: "#EBF8F1" },
  fail: { fg: "#B93A31", bg: "#FBEBEA" },
  NO: { fg: "#B93A31", bg: "#FBEBEA" },
  REVIEW: { fg: "#A56A0A", bg: "#FCF4E4" },
  INCLUDED: { fg: "#3143B4", bg: "#EAEDFB" },
};

const SHOWN_FIELDS = [
  "part_number",
  "description",
  "quantity",
  "matched_csv_part",
  "desc_score",
  "pdf_price",
  "quote_price",
  "status_reason",
  "status",
  "group_id",
];

// ── small helpers ────────────────────────────────────────────────────────────
const money = (v) => {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  return Number.isNaN(n) ? String(v) : n.toLocaleString(undefined, { maximumFractionDigits: 2 });
};

// "order_number" -> "Order Number", "indonesia" -> "Indonesia". Field names and
// country codes arrive machine-shaped; nothing on screen should look that way.
const figure = (v) =>
  v === null || v === undefined ? <span style={{ color: INK_FAINT }}>—</span> : money(v);

const titleCase = (s) =>
  !s ? "—" : String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// The Price and Catalogue checks answer YES / NO / REVIEW / INCLUDED. On screen
// they read as plain verdicts instead.
//
// INCLUDED is the case where the quotation prices a line but the document does
// not — the row sits inside a bundle that was priced once on its head row. There
// is no disagreement to report, so the cell stays empty rather than showing a
// word that implies a judgement was made.
const CHECK_DISPLAY = {
  YES: { text: "Match", fg: "#0E7C4F", bg: "#EBF8F1" },
  NO: { text: "Mismatch", fg: "#B93A31", bg: "#FBEBEA" },
  REVIEW: { text: "Review", fg: "#A56A0A", bg: "#FCF4E4" },
  INCLUDED: null,
};

// Why a line is not a clean match, in the only two forms this screen reports:
// how well the descriptions agreed, and how well the OCR read the row. Anything
// else the pipeline says is dropped — the remaining clauses ("matched via
// ocr_part", "quantity not machine-readable") only ever appear alongside a poor
// confidence score, which is the same story told twice.
const CONF_LOW = 0.6;   // matches pipeline/config.py CONF_LOW
const CONF_HIGH = 0.8;  // …and CONF_HIGH

// A quantity that is not a number was misread — the Indonesia PO has a row whose
// "1" came back as "i". It looks harmless in a table of 1s, so it is called out
// in the cell itself rather than left for someone to notice.
const isBadQuantity = (q) => {
  if (q === null || q === undefined || String(q).trim() === "") return false;
  return !Number.isFinite(Number(String(q).trim().replace(",", ".")));
};

const whyText = (l) => issuesOf(l).map((i) => i.text).join(" · ");

// How much of a group came out clean, as one glanceable ratio. Colour carries
// the answer so a full column of these reads without arithmetic.
// The only arithmetic this screen performs. Quoted prices are stated per item;
// multiplying by the quantity ordered gives the figure that actually sums to the
// product-group total, which is what the money check compares.
const extended = (l) => {
  const each = Number(l.quote_price);
  const qty = Number(String(l.quantity ?? "").trim().replace(",", "."));
  return Number.isFinite(each) && Number.isFinite(qty) && qty > 0 ? each * qty : null;
};


// A reviewer settling an uncertain line. The pipeline stops short of a verdict
// on purpose; this is where a person supplies the one it could not.
//
// Two rules hold it together. A decision NEVER disguises itself as a machine
// verdict — the line carries "Accepted by reviewer" wherever it lands, so the
// counts stay honest about how they were arrived at. And it is always one click
// back, because a reviewer who cannot undo will hesitate over every row.
const DecisionCell = ({ line, decision, onDecide }) => {
  if (decision) {
    const accepted = decision === "match";
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <Chip
          size="small"
          icon={accepted
            ? <TaskAltRoundedIcon sx={{ fontSize: 14 }} />
            : <CancelRoundedIcon sx={{ fontSize: 14 }} />}
          label={accepted ? "Accepted" : "Declined"}
          sx={{
            height: "24px", fontSize: "11.5px", fontWeight: 650, borderRadius: "7px",
            whiteSpace: "nowrap",
            color: accepted ? "#0E7C4F" : "#B93A31",
            bgcolor: accepted ? "#EBF8F1" : "#FBEBEA",
            "& .MuiChip-icon": { color: "inherit", ml: "6px" },
            "& .MuiChip-label": { px: "6px" },
          }}
        />
        <Tooltip title="Undo this decision">
          <IconButton
            size="small"
            aria-label="Undo this decision"
            onClick={(e) => { e.stopPropagation(); onDecide(null); }}
            sx={{ color: INK_FAINT, "&:hover": { color: INK } }}
          >
            <RestartAltIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      </Box>
    );
  }
  if (line.status !== "uncertain") return null;
  return (
    <Box sx={{ display: "flex", gap: "6px" }}>
      {[["Accept", "match", "#0E7C4F", "#D2ECDE", "#EBF8F1"],
        ["Decline", "mismatch", "#B93A31", "#F2D0CD", "#FBEBEA"]].map(
        ([label, verdict, fg, border, bg]) => (
          <Button
            key={verdict}
            size="small"
            variant="outlined"
            aria-label={`${label} this line`}
            onClick={(e) => { e.stopPropagation(); onDecide(verdict); }}
            sx={{
              minWidth: "76px", px: "12px", py: "3px", fontSize: "12px", fontWeight: 650,
              textTransform: "none", borderRadius: "7px", lineHeight: 1.7,
              whiteSpace: "nowrap",
              color: fg, borderColor: border, background: SURFACE,
              transition: "background 120ms ease, border-color 120ms ease",
              "&:hover": { background: bg, borderColor: fg },
              "&:focus-visible": { outline: `2px solid ${fg}`, outlineOffset: "1px" },
            }}
          >
            {label}
          </Button>
        ))}
    </Box>
  );
};

// Once a reviewer has settled a line it leaves Uncertain, and the Accept /
// Decline buttons leave with it — a decided line has nothing left to decide.
// But it must not then be indistinguishable from a line the pipeline was sure
// about, so it keeps a mark.
//
// The badge only states; it does not act. A label that quietly doubles as a
// button is a trap — you cannot tell by looking, and a reader who hovers to
// read it discovers it was clickable by clicking it. The undo sits beside it as
// its own control, which is the only thing on the row that looks pressable.
const ReviewedMark = ({ decision, onUndo }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: "2px", flex: "none" }}>
    <Tooltip title={`${decision === "match" ? "Accepted" : "Declined"} by a reviewer`} arrow>
      <Box
        component="span"
        sx={{
          display: "inline-flex", alignItems: "center", gap: "4px",
          px: "6px", height: "20px", lineHeight: 1, boxSizing: "border-box",
          border: `1px solid ${ACCENT_SOFT_BORDER}`, borderRadius: "6px",
          background: ACCENT_SOFT, color: ACCENT,
          fontSize: "10.5px", fontWeight: 700, letterSpacing: "0.02em",
          whiteSpace: "nowrap", cursor: "default",
        }}
      >
        <PersonOutlineRoundedIcon sx={{ fontSize: 13 }} />
        REVIEWED
      </Box>
    </Tooltip>
    <Tooltip title="Undo this decision" arrow>
      <IconButton
        size="small"
        aria-label="Undo this decision"
        onClick={(e) => { e.stopPropagation(); onUndo(); }}
        sx={{
          p: "3px", ml: "2px", color: INK_FAINT, display: "flex",
          "&:hover": { color: ACCENT, background: ACCENT_SOFT },
          "&:focus-visible": { outline: `2px solid ${ACCENT}`, outlineOffset: "1px" },
        }}
      >
        <RestartAltIcon sx={{ fontSize: 15 }} />
      </IconButton>
    </Tooltip>
  </Box>
);

const MoneyCell = ({ value, currency, strong }) => (
  <TableCell
    align="right"
    sx={{
      fontSize: "14px",
      fontWeight: strong ? 600 : 450,
      color: value ? INK : INK_FAINT,
      borderColor: HAIRLINE_SOFT,
      fontVariantNumeric: "tabular-nums",
      whiteSpace: "nowrap",
    }}
  >
    {value ? (
      <>
        {money(value)}
        {currency ? (
          // the unit sits with the number, quietly — a header cannot carry it,
          // because two documents on one screen may be priced differently
          <Box component="span" sx={{ ml: "5px", fontSize: "11.5px", fontWeight: 500, color: INK_FAINT }}>
            {currency}
          </Box>
        ) : null}
      </>
    ) : "—"}
  </TableCell>
);

const GroupScore = ({ matched, total }) => {
  if (!total) return <span style={{ color: INK_FAINT }}>—</span>;
  const all = matched === total;
  const none = !matched;
  const tone = all
    ? { fg: "#0E7C4F", bg: "#EBF8F1", border: "#D2ECDE" }
    : none
      ? { fg: "#B93A31", bg: "#FBEBEA", border: "#F2D0CD" }
      : { fg: "#A56A0A", bg: "#FCF4E4", border: "#F0E0BE" };
  return (
    <Box
      component="span"
      sx={{
        display: "inline-block", px: "10px", py: "3px", borderRadius: "999px",
        fontSize: "13px", fontWeight: 700, fontVariantNumeric: "tabular-nums",
        color: tone.fg, background: tone.bg, border: `1px solid ${tone.border}`,
      }}
    >
      {matched} / {total}
    </Box>
  );
};

const CheckChip = ({ value }) => {
  const d = value ? CHECK_DISPLAY[value] : null;
  if (!d) return null;
  return (
    <Chip
      label={d.text}
      size="small"
      sx={{
        color: d.fg,
        bgcolor: d.bg,
        fontWeight: 650,
        fontSize: "12px",
        letterSpacing: "-0.005em",
        height: "24px",
        borderRadius: "7px",
        "& .MuiChip-label": { px: "9px" },
      }}
    />
  );
};

const NEUTRAL_CHIP = {
  color: INK_MUTED, bgcolor: HAIRLINE_SOFT, fontWeight: 600, fontSize: "12px",
  height: "24px", borderRadius: "7px", "& .MuiChip-label": { px: "9px" },
};

const WARN_CHIP = {
  color: "#A56A0A", bgcolor: "#FCF4E4", fontWeight: 600, fontSize: "12px",
  height: "24px", borderRadius: "7px", "& .MuiChip-label": { px: "9px" },
};

const StatusChip = ({ value }) => {
  if (!value) return <span style={{ color: INK_FAINT }}>—</span>;
  const c = CHIP_COLORS[value] || { fg: "#475569", bg: "#F1F2F5" };
  return (
    <Chip
      label={value}
      size="small"
      sx={{
        color: c.fg,
        bgcolor: c.bg,
        fontWeight: 650,
        fontSize: "12px",
        letterSpacing: "-0.005em",
        height: "24px",
        borderRadius: "7px",
        "& .MuiChip-label": { px: "9px" },
      }}
    />
  );
};

// ── the panel behind a line ──────────────────────────────────────────────────
// Someone opens a row to settle one question: what is different between the two
// documents, and can I accept it? So the panel leads with the two documents side
// by side and marks what disagrees. Everything else is supporting context, and
// nothing is shown under its internal name — "ocr_part" and "check_fits" mean
// something to the pipeline, not to a person approving an order.

const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
const blank = (v) => v === null || v === undefined || String(v).trim() === "";

const CompareRow = ({ label, doc, quote, differs, mono, hint, docNote, chip }) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "1fr", sm: "158px 1fr 1fr" },
      gap: "4px 24px",
      py: 1.4,
      borderTop: `1px solid ${HAIRLINE_SOFT}`,
      alignItems: "baseline",
    }}
  >
    <Typography sx={{ fontSize: "13px", fontWeight: 500, color: INK_MUTED }}>
      {label}
    </Typography>
    {[doc, quote].map((v, i) => (
      <Box key={i} sx={{ display: "flex", alignItems: "baseline", gap: "10px", flexWrap: "wrap" }}>
        <Typography
          sx={{
            // one typeface across both columns. A monospace stack fell back to
            // Courier here, so the same part number looked like two different
            // fonts side by side; tracking does the "this is a code" job instead.
            fontSize: "14px",
            letterSpacing: mono ? "0.04em" : "-0.005em",
            color: differs ? "#B3261E" : INK,
            fontWeight: differs ? 700 : mono ? 600 : 500,
            fontVariantNumeric: "tabular-nums",
            overflowWrap: "anywhere",
          }}
        >
          {blank(v) ? <span style={{ color: INK_FAINT, fontWeight: 400 }}>—</span> : String(v)}
        </Typography>
        {i === 0 && docNote && !blank(v) && (
          <Typography sx={{ fontSize: "12.5px", color: INK_FAINT }}>({docNote})</Typography>
        )}
        {/* the hint explains the document's dash, so it belongs beside it */}
        {i === 0 && hint && (
          <Typography sx={{ fontSize: "12.5px", color: INK_MUTED }}>{hint}</Typography>
        )}
        {i === 1 && chip && <CheckChip value={chip} />}
      </Box>
    ))}
  </Box>
);

// Everything standing between this line and a clean match, worst first.
//
// A part number that disagrees on a badly-scanned row is almost always the scan,
// not the order — so the two findings are shown together and the first one says
// so. That pairing is the point: separately they mislead, together they explain.
const issuesOf = (l) => {
  const out = [];
  const conf = l.min_confidence;
  const poorScan = typeof conf === "number" && conf < CONF_HIGH;
  const partDiffers = !blank(l.part_number) && !blank(l.matched_csv_part)
    && !same(l.part_number, l.matched_csv_part);

  if (blank(l.matched_csv_part) && blank(l.quote_description)) {
    out.push({ text: "No matching line in the quotation", bad: true });
  }
  if (partDiffers) {
    // not a hard conflict when the scan is poor — the two findings sit together
    // and the reader draws the conclusion
    out.push({ text: "Part number differs from the quotation", bad: !poorScan });
  }
  if (poorScan) {
    out.push({
      text: `${conf < CONF_LOW ? "Low" : "Moderate"} OCR confidence — ${Math.round(conf * 100)}%`,
      bad: conf < CONF_LOW,
    });
  }
  if (l.desc_score != null && l.desc_score < 80) {
    out.push({ text: `Descriptions only ${Math.round(l.desc_score)}% alike` });
  }
  if (isBadQuantity(l.quantity)) {
    out.push({ text: "Quantity is not a number", bad: true });
  }
  if (l.check_price === "NO") {
    out.push({ text: "Price differs from the quotation", bad: true });
  }
  if (l.check_real === "NO") {
    out.push({ text: "Not found in master data", bad: true });
  }
  if (l.check_real === "REVIEW") {
    // The product ID was not in the master; a close enough name was accepted
    // instead. The name and score are on the line if this ever needs expanding.
    out.push({ text: "Catalogue missing product ID" });
  }
  if (l.check_department === "NO") {
    out.push({ text: "Modality does not match master data" });
  }
  if (l.check_fits === "NO") {
    out.push({ text: "Different modality from the rest of this order" });
  }
  // Nothing above recognised it, but the pipeline still refused to call it a
  // match — say what the pipeline said rather than showing an empty banner.
  if (!out.length && l.status !== "match" && l.status_reason) {
    out.push({
      text: l.status_reason.charAt(0).toUpperCase() + l.status_reason.slice(1),
      bad: l.status === "mismatch",
    });
  }
  return out;
};

const IssueRow = ({ issue }) => (
  <Box sx={{ display: "flex", alignItems: "baseline", gap: "10px", py: 0.5 }}>
    <Box
      sx={{
        width: "6px", height: "6px", borderRadius: "50%", flex: "none",
        transform: "translateY(-2px)",
        background: issue.bad ? "#B93A31" : "#A56A0A",
      }}
    />
    <Typography sx={{ fontSize: "14px", color: INK, fontWeight: 500 }}>{issue.text}</Typography>
  </Box>
);

const SubHead = ({ children }) => (
  <Typography
    sx={{
      fontSize: "15px", fontWeight: 700, color: INK,
      letterSpacing: "-0.015em", mb: 1.5,
    }}
  >
    {children}
  </Typography>
);


const LineDetail = ({ l, docLabel = "Document" }) => {
  const partDiffers = !blank(l.part_number) && !blank(l.matched_csv_part)
    && !same(l.part_number, l.matched_csv_part);
  const descDiffers = l.desc_score != null && l.desc_score < 100;
  const qtyDiffers = !blank(l.quote_quantity) && !same(l.quantity, l.quote_quantity);
  const issues = issuesOf(l);
  const cur = (c) => (c ? ` ${c}` : "");
  // The banner takes its colour from the VERDICT, not from the issues. An
  // uncertain line can carry a hard-looking finding — a quantity that is not a
  // number — but the pipeline still stopped short of calling it a mismatch, and
  // a red banner over an amber section contradicts that.
  const worst = l.status === "mismatch";

  const rows = [
    { label: "Part number", doc: l.part_number, quote: l.matched_csv_part, differs: partDiffers, code: true },
    { label: "Description", doc: l.description, quote: l.quote_description, differs: descDiffers },
    { label: "Quantity", doc: l.quantity, quote: l.quote_quantity, differs: qtyDiffers },
    {
      label: "Base Price",
      doc: l.unit_price ? money(l.unit_price) + cur(l.currency) : "",
      quote: l.quote_price ? money(l.quote_price) + cur(l.quote_currency) : "",
      figure: true,
    },
    {
      label: "Base Price × Quantity",
      doc: l.pdf_price ? money(l.pdf_price) + cur(l.currency) : "",
      quote: extended(l) ? money(extended(l)) + cur(l.quote_currency) : "",
      figure: true,
    },
  ];
  if (l.master_product || l.bundle) {
    rows.push({ label: "Product family", doc: l.master_product, docNote: true, quote: l.bundle, code: true, master: true });
  }
  if (l.master_department || l.quote_modality) {
    rows.push({ label: "Modality", doc: l.master_department, docNote: true, quote: l.quote_modality, master: true });
  }

  const Value = ({ v, r, side }) => (
    <Box sx={{ display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" }}>
      <Typography
        sx={{
          fontSize: r.figure ? "14.5px" : "14px",
          fontWeight: r.differs ? 700 : r.code || r.figure ? 600 : 500,
          letterSpacing: r.code ? "0.04em" : "-0.005em",
          fontVariantNumeric: "tabular-nums",
          color: r.differs ? "#B3261E" : INK,
          overflowWrap: "anywhere",
        }}
      >
        {blank(v) ? <Box component="span" sx={{ color: INK_FAINT, fontWeight: 400 }}>—</Box> : String(v)}
      </Typography>
      {side === "doc" && r.docNote && !blank(v) && (
        <Chip label="from master data" size="small" sx={{
          height: "20px", fontSize: "11px", fontWeight: 600, borderRadius: "6px",
          color: "#3143B4", bgcolor: "#EEF1FD", "& .MuiChip-label": { px: "7px" },
        }} />
      )}
      {side === "doc" && r.hint && (
        <Typography sx={{ fontSize: "12.5px", color: INK_MUTED }}>{r.hint}</Typography>
      )}
      {side === "quote" && r.note && (
        <Typography sx={{ fontSize: "12.5px", color: INK_FAINT }}>{r.note}</Typography>
      )}
    </Box>
  );

  return (
    <Box sx={{ px: 3, py: 3, background: CANVAS_TINT }}>
      {/* the actionable thing first — an alert, not a list at the bottom */}
      {!!issues.length && (
        <Box
          sx={{
            display: "flex", gap: "14px", p: "16px 18px", mb: 2.5,
            borderRadius: "12px",
            background: worst ? "#FDF2F1" : "#FEF8EC",
            border: `1px solid ${worst ? "#F3CFCB" : "#F2E1BC"}`,
          }}
        >
          <Box sx={{ color: worst ? "#B3261E" : "#9A6400", display: "flex", pt: "1px" }}>
            <WarningAmberRoundedIcon sx={{ fontSize: 20 }} />
          </Box>
          <Box>
            <Typography sx={{
              fontSize: "13.5px", fontWeight: 700, letterSpacing: "-0.01em", mb: 0.75,
              color: worst ? "#8F1D17" : "#7A4F00",
            }}>
              {l.status === "mismatch" ? "Does not match the quotation" : "Needs a human review"}
            </Typography>
            {issues.map((issue, i) => (
              <Box key={i} sx={{ display: "flex", alignItems: "baseline", gap: "9px", py: 0.3 }}>
                <Box sx={{
                  width: "5px", height: "5px", borderRadius: "50%", flex: "none",
                  transform: "translateY(-3px)",
                  background: issue.bad ? "#B3261E" : "#9A6400",
                }} />
                <Typography sx={{ fontSize: "13.5px", fontWeight: 500, color: INK }}>
                  {issue.text}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* the comparison, as one surface with a header band */}
      <Box sx={{
        border: `1px solid ${HAIRLINE}`, borderRadius: "12px",
        background: SURFACE, overflow: "hidden",
      }}>
        <Box sx={{
          display: "grid", gridTemplateColumns: { xs: "1fr", sm: "150px 1fr 1fr" },
          gap: "0 24px", px: 2.25, py: 1.5,
          background: CANVAS_TINT, borderBottom: `1px solid ${HAIRLINE}`,
        }}>
          <span />
          {[[DescriptionOutlinedIcon, `${docLabel}${l.page ? ` · page ${l.page}` : ""}`],
            [RequestQuoteOutlinedIcon, "Quotation"]].map(([Icon, text]) => (
            <Box key={text} sx={{ display: "flex", alignItems: "center", gap: "7px", color: INK_MUTED }}>
              <Icon sx={{ fontSize: 15 }} />
              <Typography sx={{ fontSize: "12.5px", fontWeight: 650, letterSpacing: "-0.005em" }}>
                {text}
              </Typography>
            </Box>
          ))}
        </Box>

        {rows.map((r, i) => (
          <Box
            key={r.label}
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "150px 1fr 1fr" },
              gap: "4px 24px", px: 2.25, py: 1.6, alignItems: "baseline",
              borderTop: i === 0 ? "none" : `1px solid ${HAIRLINE_SOFT}`,
              // a disagreement is shown, not left to be spotted
              ...(r.differs && {
                background: "#FDF4F3",
                boxShadow: "inset 3px 0 0 #E4A19B",
              }),
            }}
          >
            <Typography sx={{
              fontSize: "13px", fontWeight: 500,
              color: r.differs ? "#8F1D17" : INK_MUTED,
            }}>
              {r.label}
            </Typography>
            <Value v={r.doc} r={r} side="doc" />
            <Value v={r.quote} r={r} side="quote" />
          </Box>
        ))}
      </Box>
    </Box>
  );
};

const StepMark = ({ state }) => {
  const map = {
    ok: { icon: <CheckCircleIcon sx={{ fontSize: 16 }} />, color: "#0E7C4F", label: "Done" },
    running: { icon: <CircularProgress size={13} thickness={6} />, color: ACCENT, label: "Running" },
    error: { icon: <ErrorOutlineIcon sx={{ fontSize: 16 }} />, color: "#B93A31", label: "Failed" },
    skipped: { icon: <RemoveCircleOutlineIcon sx={{ fontSize: 16 }} />, color: INK_FAINT, label: "Skipped" },
  };
  const m = map[state] || { icon: <RadioButtonUncheckedIcon sx={{ fontSize: 16 }} />, color: INK_FAINT, label: state };
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "7px", color: m.color, minWidth: "78px" }}>
      {m.icon}
      <Typography sx={{ fontSize: "11px", fontWeight: 600, letterSpacing: "0.02em" }}>{m.label}</Typography>
    </Box>
  );
};

// upload tile — quiet by default, picks up the accent only on hover/focus
const UploadBox = ({ label, hint, file, onChange, onRemove, accept, inputRef }) => (
  <Box
    sx={{
      border: "2px dashed #cbd5e0",
      borderRadius: "10px",
      p: 2,
      textAlign: "center",
      background: "#f9fafb",
      transition: "all 0.2s ease",
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      height: "108px",
      gap: "6px",
      "&:hover": { borderColor: "#3B73B9", background: "#E6F4F1" },
    }}
  >
    <Typography sx={{ fontSize: "13px" }}>{label}</Typography>

    {file ? (
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          p: 1,
          bgcolor: "#E6F4F1",
          borderRadius: "6px",
          width: "100%",
          maxWidth: "260px",
          height: "26px",
        }}
      >
        <Typography sx={{ fontSize: "12px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {file.name}
        </Typography>
        <IconButton size="small" onClick={onRemove}>
          <CloseIcon sx={{ fontSize: 12, color: "red" }} />
        </IconButton>
      </Box>
    ) : (
      <Button
        variant="outlined"
        component="label"
        startIcon={<CloudUploadIcon sx={{ fontSize: 16 }} />}
        sx={{
          height: "26px",
          fontSize: "12px !important",
          color: "#3B73B9 !important",
          borderColor: "#3B73B9 !important",
          padding: "0 12px",
        }}
      >
        Choose file
        <input ref={inputRef} type="file" hidden accept={accept} onChange={onChange} />
      </Button>
    )}
    <Typography color="text.secondary" sx={{ fontSize: "10px", textAlign: "center", m: "0 !important" }}>
      {hint}
    </Typography>
  </Box>
);

// ── main component ───────────────────────────────────────────────────────────
const Dashboard = ({ logOut = () => { } }) => {
  const { pathname } = useLocation();
  const currentUser = useUser();
  const { isWritable = false } = getPermissions(currentUser?.role, pathname);
  const triggerSessionExpire = useSessionExpire();

  // form / upload state
  const [countries, setCountries] = useState([]);
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [country, setCountry] = useState(null);
  const [documentFile, setDocumentFile] = useState(null);
  const [quotationFile, setQuotationFile] = useState(null);
  const [masterFile, setMasterFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const docInputRef = useRef(null);
  const quoteInputRef = useRef(null);
  const masterInputRef = useRef(null);

  // job / progress state
  const [jobId, setJobId] = useState(null);
  const [events, setEvents] = useState([]);
  const [jobStatus, setJobStatus] = useState(null);
  const [jobElapsed, setJobElapsed] = useState(0);
  const pollRef = useRef(null);

  // results state
  const [results, setResults] = useState(null);
  const [expandedRows, setExpandedRows] = useState({});
  // Reviewer overrides, by line. Held on the page: the run itself is in memory
  // on the server, so persisting these would need an endpoint of their own.
  const [decisions, setDecisions] = useState({});
  const decide = (key, verdict) =>
    setDecisions((d) => {
      const next = { ...d };
      if (verdict) next[key] = verdict; else delete next[key];
      return next;
    });
  const resultsRef = useRef(null);

  // top-level alert (matches Alert usage in Refferece / MatchingTool)
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState("");

  const showAlertMsg = (msg, type = "error") => {
    setAlertMessage(msg);
    setAlertType(type);
    setShowAlert(true);
  };

  // ── load countries: GET /api/countries ─────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await axios.get("/api/countries");
        // VirtualizedAutocomplete ignores the getOptionLabel prop passed below and
        // reads option.value for the text and option.id for equality, so every row
        // rendered as "undefined". Give it the two keys it actually looks for and
        // keep the API's own fields alongside them (country is what /process wants).
        if (!cancelled) setCountries((res.data || []).map((c) => ({
          ...c,
          id: c.country,
          value: c.label,
        })));
      } catch (error) {
        if (!cancelled) {
          showAlertMsg(error?.response?.data?.error || error.message || "Could not reach the API", "error");
          if (error?.response?.status === 403) triggerSessionExpire();
        }
      } finally {
        if (!cancelled) setCountriesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // stop polling on unmount
  useEffect(() => () => clearInterval(pollRef.current), []);

  // Before a country is chosen the form cannot know which it will be, so it
  // offers both; the moment one is picked it asks for that thing by name.
  const uploadLabel = country?.doc_type_label || "Sales Contract / Purchase Order";
  const readyToProcess = !!country?.country && documentFile && quotationFile && !submitting;

  // ── file handlers ────────────────────────────────────────────────────────
  // SWAPPING one document for another clears the country; choosing the first one
  // does not. The country decides which template is applied and no classifier
  // catches a wrong one — a contract read as a purchase order produces a
  // complete, plausible, wrong report — and a country left over from the
  // previous document is how that happens. But people pick the country first and
  // the files second, so clearing it on the first choice would undo a selection
  // made seconds earlier, every single time.
  const handleDocumentChange = (e) => {
    const next = e.target.files?.[0] || null;
    if (documentFile && next && documentFile.name !== next.name) setCountry(null);
    setDocumentFile(next);
  };
  const handleQuotationChange = (e) => setQuotationFile(e.target.files?.[0] || null);
  const handleMasterChange = (e) => setMasterFile(e.target.files?.[0] || null);

  const removeDocument = () => {
    setDocumentFile(null);
    if (docInputRef.current) docInputRef.current.value = "";
  };
  const removeQuotation = () => {
    setQuotationFile(null);
    if (quoteInputRef.current) quoteInputRef.current.value = "";
  };
  const removeMaster = () => {
    setMasterFile(null);
    if (masterInputRef.current) masterInputRef.current.value = "";
  };

  // ── start a run: POST /api/process ──────────────────────────────────────
  const handleProcess = async () => {
    if (!readyToProcess) {
      showAlertMsg("Select a country, a document, and a quotation before processing.", "warning");
      return;
    }

    setResults(null);
    setEvents([]);
    setJobStatus(null);
    setSubmitting(true);

    const data = new FormData();
    data.append("country", country.country);
    data.append("document", documentFile);
    data.append("quotation", quotationFile);
    if (masterFile) data.append("master", masterFile);

    try {
      const res = await axios.post("/api/process", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const startedJobId = res.data?.job_id;
      setJobId(startedJobId);
      pollJob(startedJobId);
    } catch (error) {
      if (error?.response?.status === 403) triggerSessionExpire();
      showAlertMsg(error?.response?.data?.error || error.message || "Could not start the run", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // ── poll: GET /api/jobs/<id>, once per POLL_MS ──────────────────────────
  const pollJob = (id) => {
    clearInterval(pollRef.current);

    const tick = async () => {
      try {
        const res = await axios.get(`/api/jobs/${id}`);
        const job = res.data;
        setEvents(job.events || []);
        setJobStatus(job.status);
        setJobElapsed(job.elapsed);

        if (job.status === "done") {
          clearInterval(pollRef.current);
          fetchResults(id);
        } else if (job.status === "error") {
          clearInterval(pollRef.current);
          showAlertMsg(job.error || "The run failed", "error");
        }
      } catch (error) {
        clearInterval(pollRef.current);
        if (error?.response?.status === 403) triggerSessionExpire();
        showAlertMsg(error?.response?.data?.error || error.message || "Lost contact with the job", "error");
      }
    };

    tick();
    pollRef.current = setInterval(tick, POLL_MS);
  };

  // ── fetch the answers: GET /api/jobs/<id>/results ───────────────────────
  const fetchResults = async (id) => {
    try {
      const res = await axios.get(`/api/jobs/${id}/results`);
      setResults(res.data);
      showAlertMsg("Run completed successfully!", "success");
      // give the results panel a tick to mount before scrolling to it,
      // matching the demo harness's results.scrollIntoView() on completion
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    } catch (error) {
      if (error?.response?.status === 403) triggerSessionExpire();
      showAlertMsg(error?.response?.data?.error || error.message || "Could not load results", "error");
    }
  };

  const resetAll = () => {
    clearInterval(pollRef.current);
    setCountry(null);
    setDocumentFile(null);
    setQuotationFile(null);
    setMasterFile(null);
    if (docInputRef.current) docInputRef.current.value = "";
    if (quoteInputRef.current) quoteInputRef.current.value = "";
    if (masterInputRef.current) masterInputRef.current.value = "";
    setJobId(null);
    setEvents([]);
    setJobStatus(null);
    setResults(null);
    setExpandedRows({});
  };

  const toggleRow = (key) => setExpandedRows((prev) => ({ ...prev, [key]: !prev[key] }));

  // ── derived: bucket order + multi-group flag for results tables ─────────
  const bucketOrder = results?.bucket_order || BUCKET_ORDER_FALLBACK;
  const multiGroup = (results?.groups || []).length > 1;
  // Everything on screen names the thing that was actually uploaded. "Document"
  // is what the code calls it; nobody reviewing an order calls it that.
  const docLabel = results?.document?.doc_type_label || "Document";
  const bundleTotals = Object.fromEntries(
    (results?.bundle_prices || []).map((b) => [b.bundle, b]));
  const groupOf = (bundle) => (bundle ? bundleTotals[bundle] : null);

  // Every line, tagged with a stable key, then re-bucketed by the reviewer's
  // decision where one has been made. The tiles and the section counts read
  // from this rather than from the API payload, so a decision moves the line
  // and updates every number that mentions it in one step.
  const tagged = [];
  Object.entries(results?.buckets || {}).forEach(([bucket, rows]) =>
    (rows || []).forEach((l, i) => tagged.push({ ...l, __key: `${bucket}:${i}` })));
  const verdictOf = (l) => decisions[l.__key] || l.status;
  const view = {};
  tagged.forEach((l) => { (view[verdictOf(l)] ||= []).push(l); });
  const counts = { lines: tagged.length };
  (results?.bucket_order || BUCKET_ORDER_FALLBACK).forEach((b) => {
    counts[b] = (view[b] || []).length;
  });
  const decidedCount = Object.keys(decisions).length;
  // The API canonicalises every document type's header fields to one set of
  // names so two document types can be read side by side. On screen those
  // generic names take the name of the paper in front of the reader.
  //
  // Spelled out rather than patched with a regex: the previous version
  // carried an invisible control character where a word boundary was meant
  // to be, so it matched nothing and failed silently.
  const META_LABELS = {
    document_number: `${docLabel} Number`,
    document_date: `${docLabel} Date`,
    buyer: "Buyer",
    seller: "Seller",
    payment_terms: "Payment Terms",
    delivery_time: "Delivery Time",
  };
  const metaLabel = (k) => META_LABELS[k] || titleCase(k);
  // which price table to draw is the API's answer, not a guess from the type

  return (
    <div className="content_container !gap-[0px]">
      <Alert show={showAlert} message={alertMessage} type={alertType} setShow={setShowAlert} />

      <Backdrop
        sx={{ color: "#fff", position: "absolute", borderRadius: "inherit", zIndex: (theme) => theme.zIndex.drawer + 1 }}
        open={submitting}
      >
        <Loader />
      </Backdrop>

      {/* header */}
      <div className="responsive_mobile">
        <Box className="flex items-center justify-center md:justify-start sm:w-auto md:w-[50%] gap-[10px]">
          {/* <BackPress /> */}
          <Box>
            <h2 className="page-heading m-0" style={{ letterSpacing: "-0.01em" }}>
              Document Reconciliation Engine
            </h2>
          </Box>
        </Box>
      </div>

      <Box
        sx={{ height: { xs: "calc(100vh - 140px)", md: "calc(100vh - 105px)" }, overflowY: "auto", background: CANVAS_TINT }}
        className="w-full flex flex-col gap-[18px] p-[5px]"
      >
        {/* ── 1. upload panel ─────────────────────────────────────────────── */}
        <Box sx={{ ...CARD_SX, p: "20px" }}>
          <Eyebrow>Upload</Eyebrow>

          <Grid container spacing={1.5}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <VirtualizedAutocomplete
                isLoading={countriesLoading}
                isMultiple={false}
                isObject={true}
                isWritable={true}
                isRequired={true}
                filterOn="Select Country"
                options={countries}
                selectedOptions={country}
                handleSelectChange={(_, v) => setCountry(v)}
                getOptionLabel={(opt) => (opt ? opt.label : "")}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <UploadBox
                label={uploadLabel}
                hint="PO / SC · .pdf"
                file={documentFile}
                onChange={handleDocumentChange}
                onRemove={removeDocument}
                accept=".pdf"
                inputRef={docInputRef}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <UploadBox
                label="Quotation"
                hint=".csv, .xlsx, .xls"
                file={quotationFile}
                onChange={handleQuotationChange}
                onRemove={removeQuotation}
                accept=".csv,.xlsx,.xls"
                inputRef={quoteInputRef}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <UploadBox
                label="Master data (optional)"
                hint=".xls, .xlsx"
                file={masterFile}
                onChange={handleMasterChange}
                onRemove={removeMaster}
                accept=".xls,.xlsx"
                inputRef={masterInputRef}
              />
            </Grid>
          </Grid>

          <Box sx={{ display: "flex", alignItems: "center", gap: "12px", mt: 2, justifyContent: "end" }}>
            <Button
              variant="contained"
              size="small"
              className="custom_btn btn_primary"
              startIcon={
                submitting ? <CircularProgress size={14} thickness={6} color="inherit" /> : <PlayArrowIcon sx={{ fontSize: 16 }} />
              }
              onClick={handleProcess}
              disabled={!readyToProcess}
            >
              {submitting ? "Processing…" : "Process"}
            </Button>

            {jobId && (
              <Button
                variant="outlined"
                size="small"
                className="custom_btn btn_outlined"
                startIcon={<RestartAltIcon sx={{ fontSize: 16 }} />}
                onClick={resetAll}
                sx={{ color: "#475569 !important", borderColor: "#cbd5e0 !important" }}
              >
                Start over
              </Button>
            )}
          </Box>
        </Box>

        {/* ── 2. live progress ─────────────────────────────────────────────── */}
        {jobId && (
          <Box sx={{ ...CARD_SX, p: "20px" }}>
            <Eyebrow dot={jobStatus === "done" ? "#0E7C4F" : jobStatus === "error" ? "#B93A31" : ACCENT}>
              Processing
              <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500, color: INK_FAINT }}>· {jobId}</span>
            </Eyebrow>

            <Box>
              {events.map((e, i) => (
                <Box
                  key={i}
                  sx={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "10px",
                    py: 0.85,
                    borderTop: i === 0 ? 0 : `1px solid ${HAIRLINE_SOFT}`,
                  }}
                >
                  <Typography sx={{ fontSize: "12px", color: INK_FAINT, width: "18px", textAlign: "right" }}>
                    {e.step}.
                  </Typography>
                  <StepMark state={e.state} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: "13px", color: INK }}>
                      {e.text}
                      {e.detail && <span style={{ color: INK_MUTED }}> — {e.detail}</span>}
                    </Typography>
                    {!!e.notes?.length && (
                      <Box sx={{ mt: 0.25 }}>
                        {e.notes.map((n, ni) => (
                          <Typography key={ni} sx={{ fontSize: "12px", color: INK_FAINT }}>
                            · {n}
                          </Typography>
                        ))}
                      </Box>
                    )}
                  </Box>
                  <Typography sx={{ fontSize: "12px", color: INK_FAINT, flex: "none", fontVariantNumeric: "tabular-nums" }}>
                    {e.seconds === null || e.seconds === undefined ? "" : `${e.seconds}s`}
                  </Typography>
                </Box>
              ))}
              <Box sx={{ display: "flex", alignItems: "center", gap: "10px", py: 0.85, borderTop: `1px solid ${HAIRLINE_SOFT}` }}>
                <Typography sx={{ width: "18px" }} />
                <Box sx={{ minWidth: "78px" }} />
                <Typography sx={{ flex: 1, fontSize: "13px", color: INK_MUTED, fontWeight: 500 }}>
                  {jobStatus === "done" ? "Finished" : jobStatus || "Starting…"}
                </Typography>
                <Typography sx={{ fontSize: "12px", color: INK_FAINT, fontVariantNumeric: "tabular-nums" }}>
                  {jobElapsed}s total
                </Typography>
              </Box>
            </Box>
          </Box>
        )}

        {/* ── 3. results ───────────────────────────────────────────────────── */}
        <div ref={resultsRef} />
        {results && !results.buckets && (
          <Box sx={{ ...CARD_SX, p: "20px" }}>
            <Eyebrow>Entitlement report</Eyebrow>
            <Typography sx={{ fontSize: "13px", color: INK_MUTED, mb: 1.5 }}>
              This document type is checked for entitlement, not reconciled, so it has no line-by-line verdicts.
            </Typography>
            <Box
              component="pre"
              sx={{
                fontSize: "12px",
                background: CANVAS_TINT,
                border: `1px solid ${HAIRLINE_SOFT}`,
                p: 1.5,
                borderRadius: "10px",
                overflow: "auto",
                m: 0,
              }}
            >
              {JSON.stringify(results.entitlement, null, 2)}
            </Box>
          </Box>
        )}

        {results && results.buckets && (
          <>
            {/* document meta */}
            <Box sx={{ ...CARD_SX, p: "20px" }}>
              <Eyebrow>{docLabel} Metadata</Eyebrow>
              <Grid container spacing={2}>
                <MetaField label="File" value={results.document?.name} />
                <MetaField label="Country" value={titleCase(results.document?.country)} />
                {Object.entries(results.document?.metadata || {}).flatMap(([k, v]) => {
                  // `parties` arrives as {issuer, addressee} (or {seller, buyer} on a
                  // contract). Give each side its own labelled field rather than
                  // cramming both into one line.
                  if (v && typeof v === "object" && !Array.isArray(v)) {
                    return Object.entries(v)
                      .filter(([, who]) => who)
                      .map(([role, who]) => (
                        <MetaField key={`${k}-${role}`} label={titleCase(role)} value={who} />
                      ));
                  }
                  return [<MetaField key={k} label={metaLabel(k)} value={v} />];
                })}
                <MetaField
                  label="OCR confidence"
                  value={
                    results.extraction?.confidence?.mean === undefined
                      ? "—"
                      : `mean ${results.extraction.confidence.mean} · ${results.extraction.confidence.low_confidence} low row(s)`
                  }
                />
                <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                  <Typography sx={{ fontSize: "11px", color: INK_FAINT, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    Excel report
                  </Typography>
                  <Button
                    href={`/api/jobs/${jobId}/report`}
                    size="small"
                    startIcon={<DownloadIcon sx={{ fontSize: 15 }} />}
                    sx={{
                      pl: 0,
                      mt: 0.25,
                      color: `${ACCENT} !important`,
                      fontWeight: 600,
                      fontSize: "13px",
                      textTransform: "none",
                    }}
                  >
                    Download .xlsx
                  </Button>
                </Grid>
              </Grid>
            </Box>

            {/* outcome tiles + price checks */}
            <Box sx={{ ...CARD_SX, p: "20px" }}>
              <Eyebrow>Outcome</Eyebrow>

              <Grid container spacing={1.5}>
                {["match", "uncertain", "mismatch"].map((b) => (
                  <Grid key={b} size={{ xs: 6, sm: 3 }}>
                    <Box
                      sx={{
                        border: `1px solid ${BUCKET_COLORS[b].border}`,
                        background: BUCKET_COLORS[b].bg,
                        color: BUCKET_COLORS[b].fg,
                        borderRadius: "12px",
                        px: 2,
                        py: 1.75,
                      }}
                    >
                      {(() => {
                        const Icon = BUCKET_ICON[b];
                        return <Icon sx={{ fontSize: 18, opacity: 0.85, mb: 0.75 }} />;
                      })()}
                      <Typography sx={{ fontSize: "34px", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>
                        {counts[b] ?? 0}
                      </Typography>
                      <Typography sx={{ fontSize: "13px", fontWeight: 600, letterSpacing: "-0.005em", mt: 0.3 }}>
                        {BUCKET_LABEL[b]}
                      </Typography>
                    </Box>
                  </Grid>
                ))}
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Box sx={{ border: `1px solid ${HAIRLINE}`, borderRadius: "12px", px: 2, py: 1.75, background: CANVAS_TINT }}>
                    <Typography sx={{ fontSize: "34px", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-0.03em", color: INK, fontVariantNumeric: "tabular-nums" }}>
                      {counts.lines}
                    </Typography>
                    <Typography sx={{ fontSize: "13px", fontWeight: 600, color: INK_MUTED, letterSpacing: "-0.005em", mt: 0.3 }}>
                      Lines in total
                    </Typography>
                  </Box>
                </Grid>
              </Grid>

              {/* DEMO ONLY — the price-check table was removed from this card by
                  request, and the "Also worth knowing" panel that repeated it
                  below is gone too. Both checks still run; the API still returns
                  results.price_checks and results.totals if they are wanted back. */}
            </Box>

            {/* per-bucket line sections */}
            {bucketOrder.map((bucket) => {
              const lines = view[bucket] || [];
              const isMatched = bucket === "match";
              const isUncertain = bucket === "uncertain";
              // expand toggle + part + description + qty + desc% + both prices
              // + catalogue check, plus Section and Why when they apply
              const colCount = 11 + (isMatched ? 0 : 1) + (isUncertain ? 1 : 0);
              return (
                <Accordion
                  key={bucket}
                  // closed on arrival: the counts above already say how the
                  // order went, and three open tables bury them
                  defaultExpanded={false}
                  disableGutters
                  sx={{
                    // The page body is `display:flex; flex-direction:column` with a
                    // fixed height, so a flex child SHRINKS by default. These panels
                    // are the tallest thing here, so they were being crushed to a
                    // few pixels — three empty bars with the tables invisible
                    // inside them. This one line is what makes them show up.
                    flexShrink: 0,
                    border: `1px solid ${HAIRLINE}`,
                    borderLeft: `3px solid ${BUCKET_COLORS[bucket]?.fg || "#cbd5e0"}`,
                    borderRadius: "14px !important",
                    // muiStyles.css paints EVERY accordion --customPrimaryLight
                    // (#EBF8F7, a mint green) with !important, which turned the
                    // mismatched section green on any screen. Only !important
                    // beats !important.
                    background: `${SURFACE} !important`,
                    "&:before": { display: "none" },
                    boxShadow: "0 1px 2px rgba(18,20,28,0.03)",
                    overflow: "hidden",
                    background: SURFACE,
                  }}
                >
                  <AccordionSummary
                    expandIcon={<ExpandMoreIcon sx={{ fontSize: 22 }} />}
                    sx={{
                      cursor: "pointer",
                      minHeight: "58px",
                      transition: "background 140ms ease",
                      "&:focus-visible": {
                        outline: `2px solid ${ACCENT}`,
                        outlineOffset: "-2px",
                        borderRadius: "12px",
                      },
                      // solid, not translucent: a tint composited over that
                      // mint ground read as the wrong colour entirely
                      background: `${lines.length ? BUCKET_COLORS[bucket]?.bg : SURFACE} !important`,
                      "&:hover": { background: `${lines.length ? BUCKET_COLORS[bucket]?.border : CANVAS_TINT} !important` },
                      // spelled out so nothing global can hide or freeze the
                      // chevron — it is the only cue that these open and close
                      "& .MuiAccordionSummary-expandIconWrapper": {
                        color: INK_MUTED,
                        display: "flex",
                        transition: "transform 0.2s ease",
                      },
                      "& .MuiAccordionSummary-expandIconWrapper.Mui-expanded": {
                        transform: "rotate(180deg)",
                      },
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: "11px" }}>
                      {(() => {
                        const Icon = BUCKET_ICON[bucket];
                        return Icon ? (
                          <Icon sx={{ fontSize: 19, color: BUCKET_COLORS[bucket]?.fg }} />
                        ) : null;
                      })()}
                      <Typography sx={{ fontWeight: 700, fontSize: "15.5px", color: INK, letterSpacing: "-0.015em" }}>
                        {BUCKET_LABEL[bucket] || bucket}
                      </Typography>
                      <Box sx={{
                        px: "9px", py: "1px", borderRadius: "999px",
                        fontSize: "12.5px", fontWeight: 700,
                        color: lines.length ? BUCKET_COLORS[bucket]?.fg : INK_FAINT,
                        background: lines.length ? BUCKET_COLORS[bucket]?.bg : HAIRLINE_SOFT,
                        border: `1px solid ${lines.length ? BUCKET_COLORS[bucket]?.border : HAIRLINE}`,
                      }}>
                        {lines.length}
                      </Box>
                    </Box>
                  </AccordionSummary>
                  <AccordionDetails sx={{ p: 0 }}>
                    {lines.length === 0 ? (
                      <Typography sx={{ px: 2, pb: 2, fontSize: "13px", color: INK_MUTED }}>
                        Nothing in this section
                      </Typography>
                    ) : (
                      <Box sx={{ overflowX: "auto" }}>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <HeadCell> </HeadCell>
                              {/* the decision comes first: on an uncertain line it is
                                  the reason the reviewer is here at all. Elsewhere
                                  there is nothing left to decide, so the column goes
                                  and the row carries a badge instead. */}
                              {isUncertain && (
                                <HeadCell sx={{ minWidth: "178px" }}>Review</HeadCell>
                              )}
                              <HeadCell sx={{ minWidth: "150px" }}>Product group</HeadCell>
                              <HeadCell align="right">Page</HeadCell>
                              <HeadCell sx={{ minWidth: "130px" }}>Part number</HeadCell>
                              <HeadCell sx={{ minWidth: "230px" }}>Description</HeadCell>
                              <HeadCell align="right">Qty</HeadCell>
                              {/* the quotation's part number lives in the panel
                                  behind the row now, beside the document's, where
                                  the two can actually be compared */}
                              <HeadCell align="right">Desc %</HeadCell>
                              <HeadCell align="right">{docLabel} price</HeadCell>
                              <HeadCell align="right">Quoted Base Price</HeadCell>
                              <HeadCell align="right">Quoted Base Price × Quantity</HeadCell>
                              <HeadCell>Catalogue</HeadCell>
                              {!isMatched && (
                                <HeadCell sx={{ minWidth: "300px" }}>Why</HeadCell>
                              )}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {lines.map((l, i) => {
                              const key = `${bucket}-${i}`;
                              return (
                                <Fragment key={key}>
                                  <TableRow
                                    hover
                                    onClick={() => toggleRow(key)}
                                    sx={{
                                      cursor: "pointer",
                                      transition: "background 120ms ease",
                                      "&:hover": { background: ACCENT_SOFT },
                                      ...(expandedRows[key] && { background: ACCENT_SOFT }),
                                      // a human put this line here — say so down the
                                      // whole row, not just in one cell
                                      ...(decisions[l.__key] && {
                                        boxShadow: `inset 3px 0 0 ${ACCENT}`,
                                      }),
                                    }}
                                  >
                                    <TableCell sx={{ borderColor: HAIRLINE_SOFT }}>
                                      <IconButton
                                        size="small"
                                        aria-label={expandedRows[key] ? "Hide detail" : "Show detail"}
                                        onClick={(e) => { e.stopPropagation(); toggleRow(key); }}
                                      >
                                        <ExpandMoreIcon
                                          sx={{
                                            fontSize: 16,
                                            color: INK_MUTED,
                                            transform: expandedRows[key] ? "rotate(180deg)" : "none",
                                            transition: "transform 0.15s ease",
                                          }}
                                        />
                                      </IconButton>
                                    </TableCell>
                                    {isUncertain && (
                                      <TableCell sx={{ borderColor: HAIRLINE_SOFT, py: 1.4 }}>
                                        <DecisionCell
                                          line={l}
                                          decision={decisions[l.__key]}
                                          onDecide={(v) => decide(l.__key, v)}
                                        />
                                      </TableCell>
                                    )}
                                    {/* the group this line is priced within: a bundle on
                                        a purchase order, a specification on a contract */}
                                    <TableCell sx={{
                                      fontSize: "13px", color: INK_MUTED, fontWeight: 500,
                                      borderColor: HAIRLINE_SOFT, whiteSpace: "nowrap",
                                      py: 1.4,
                                    }}>
                                      <Box sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                        <Box component="span">{l.bundle || l.group_id}</Box>
                                        {decisions[l.__key] ? (
                                          <ReviewedMark
                                            decision={decisions[l.__key]}
                                            onUndo={() => decide(l.__key, null)}
                                          />
                                        ) : null}
                                      </Box>
                                    </TableCell>
                                    <TableCell align="right" sx={{
                                      fontSize: "13px", color: INK_MUTED,
                                      borderColor: HAIRLINE_SOFT, fontVariantNumeric: "tabular-nums",
                                    }}>
                                      {l.page ?? ""}
                                    </TableCell>
                                    <TableCell sx={{
                                      fontSize: "13.5px",
                                      fontWeight: 600, letterSpacing: "0.04em",
                                      color: INK, borderColor: HAIRLINE_SOFT, py: 1.6,
                                      whiteSpace: "nowrap",
                                    }}>
                                      {l.part_number ?? ""}
                                    </TableCell>
                                    <TableCell sx={{ fontSize: "14px", color: INK, fontWeight: 500, borderColor: HAIRLINE_SOFT, py: 1.6, minWidth: "230px" }}>{l.description ?? ""}</TableCell>
                                    <TableCell
                                      align="right"
                                      title={isBadQuantity(l.quantity)
                                        ? "Quantity is not a number — misread by OCR"
                                        : undefined}
                                      sx={{
                                        fontSize: "14px",
                                        fontWeight: 500,
                                        borderColor: HAIRLINE_SOFT,
                                        fontVariantNumeric: "tabular-nums",
                                        ...(isBadQuantity(l.quantity)
                                          ? {
                                              color: "#B93A31",
                                              fontWeight: 700,
                                              background: "#FBEBEA",
                                              outline: "1px solid #F2D0CD",
                                            }
                                          : { color: INK }),
                                      }}
                                    >
                                      {l.quantity ?? ""}
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontSize: "14px", color: INK, fontWeight: 500, borderColor: HAIRLINE_SOFT, fontVariantNumeric: "tabular-nums" }}>
                                      {l.desc_score === null || l.desc_score === undefined
                                        ? "—"
                                        : Math.round(l.desc_score)}
                                    </TableCell>
                                    {/* what the document says, what one costs, and
                                        what that comes to for the quantity ordered */}
                                    <MoneyCell value={l.pdf_price} currency={l.currency} strong />
                                    <MoneyCell value={l.quote_price} currency={l.quote_currency} />
                                    <MoneyCell value={extended(l)} currency={l.quote_currency} strong />
                                    <TableCell sx={{ borderColor: HAIRLINE_SOFT }}>
                                      <CheckChip value={l.check_real} />
                                    </TableCell>
                                    {!isMatched && (
                                      <TableCell
                                        sx={{
                                          fontSize: "13px",
                                          color: INK_MUTED,
                                          borderColor: HAIRLINE_SOFT,
                                          // it was being squeezed to a sliver by the
                                          // columns to its left; give it room and let
                                          // it wrap rather than truncate
                                          minWidth: "300px",
                                          whiteSpace: "normal",
                                          lineHeight: 1.45,
                                        }}
                                      >
                                        {whyText(l)}
                                      </TableCell>
                                    )}
                                  </TableRow>
                                  <TableRow>
                                    <TableCell
                                      colSpan={colCount}
                                      sx={{ p: 0, border: 0, background: CANVAS_TINT }}
                                    >
                                      <Collapse in={!!expandedRows[key]} timeout="auto" unmountOnExit>
                                        <LineDetail l={l} docLabel={docLabel} />
                                      </Collapse>
                                    </TableCell>
                                  </TableRow>
                                </Fragment>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </Box>
                    )}
                  </AccordionDetails>
                </Accordion>
              );
            })}

            {/* ── how much of each product came through cleanly? ────────────── */}
            {!!results.pricing?.products?.length && (
              <Box sx={{ ...CARD_SX, p: "20px", flexShrink: 0 }}>
                <Eyebrow>Products in this {docLabel.toLowerCase()}</Eyebrow>
                <Box sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  {results.pricing.products.map((pr, i) => {
                    const pct = pr.lines ? Math.round((pr.matched / pr.lines) * 100) : 0;
                    const all = pr.lines && pr.matched === pr.lines;
                    const none = !pr.matched;
                    const tone = all ? "#0E7C4F" : none ? "#B93A31" : "#A56A0A";
                    return (
                      <Box key={i} sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", sm: "1fr 130px 108px 132px" },
                        alignItems: "center", gap: "8px 18px",
                        py: 1.5, px: 1.5, mb: "4px",
                        borderRadius: "10px",
                        // a product in trouble is tinted and bar-marked, so it is
                        // found by looking rather than by reading
                        background: all ? "transparent" : none ? "#FDF4F3" : "#FEFAF0",
                        boxShadow: all ? "none" : `inset 3px 0 0 ${tone}`,
                        "&:hover": { background: all ? CANVAS_TINT : undefined },
                      }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                          <InventoryOutlinedIcon sx={{ fontSize: 17, color: all ? INK_FAINT : tone, flex: "none" }} />
                          <Typography sx={{ fontSize: "14px", fontWeight: 600, color: INK, letterSpacing: "-0.01em", overflowWrap: "anywhere" }}>
                            {pr.name}
                          </Typography>
                        </Box>
                        <Box sx={{ height: "7px", borderRadius: "999px", background: all ? HAIRLINE_SOFT : "#FFFFFF", overflow: "hidden", border: `1px solid ${HAIRLINE_SOFT}` }}>
                          <Box sx={{ width: `${pct}%`, height: "100%", background: tone, borderRadius: "999px" }} />
                        </Box>
                        <Typography sx={{ fontSize: "13.5px", fontWeight: 700, color: tone, fontVariantNumeric: "tabular-nums", textAlign: { sm: "right" } }}>
                          {pr.matched} of {pr.lines}
                        </Typography>
                        <Box sx={{ display: "flex", justifyContent: { sm: "flex-end" } }}>
                          <Chip
                            size="small"
                            label={all ? "All matched" : none ? "None matched" : `${pr.lines - pr.matched} to review`}
                            sx={{
                              color: tone,
                              bgcolor: all ? "#EBF8F1" : none ? "#FBEBEA" : "#FCF4E4",
                              fontWeight: 650, fontSize: "12px", height: "24px",
                              borderRadius: "7px", "& .MuiChip-label": { px: "9px" },
                            }}
                          />
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            )}

          </>
        )}
      </Box>
    </div>
  );
};

// small helpers used inside JSX above
const MetaField = ({ label, value }) => (
  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
    <Typography sx={{ fontSize: "12.5px", fontWeight: 500, color: INK_MUTED }}>
      {label}
    </Typography>
    <Typography sx={{ fontSize: "15px", fontWeight: 600, color: INK, overflowWrap: "anywhere", mt: 0.4, letterSpacing: "-0.011em" }}>
      {value === undefined || value === null || value === "" ? "—" : value}
    </Typography>
  </Grid>
);

const HeadCell = ({ children, align, sx }) => (
  <TableCell
    align={align}
    sx={{
      fontSize: "11.5px",
      letterSpacing: "0.01em",
      color: INK_FAINT,
      fontWeight: 600,
      py: 1.25,
      background: CANVAS_TINT,
      borderColor: HAIRLINE_SOFT,
      whiteSpace: "nowrap",
      ...sx,
    }}
  >
    {children}
  </TableCell>
);

export default Dashboard;